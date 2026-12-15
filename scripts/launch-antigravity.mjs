#!/usr/bin/env node
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CDP_ARGS = ["--remote-debugging-port=0", "--remote-debugging-address=127.0.0.1"];
const SAFE_PROXY_RE = /^--(?:proxy-server|proxy-bypass-list|proxy-pac-url|no-proxy-server|proxy-auto-detect)(?:=[^\s"]+|="[^"]*")?$/i;

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const readOption = (name) => {
  const idx = args.indexOf(name);
  if (idx < 0) return undefined;
  const next = args[idx + 1];
  return next && !next.startsWith("-") ? next : undefined;
};

if (flag("--help") || flag("-h")) {
  console.log(
    [
      "Usage: node scripts/launch-antigravity.mjs [options]",
      "",
      "Launch or seamlessly restart Antigravity with loopback DevTools enabled",
      "so suzhe-graphite hot-injects automatically (including after client updates).",
      "",
      "Options:",
      "  --restart             Restart Antigravity if it is running without loopback CDP",
      "  --force-restart       Always restart running Antigravity and re-inject Graphite",
      "  --dry-run             Print resolved executable and arguments as JSON without launching",
      "  --home <dir>          Override home directory",
      "  --exe <path>          Override Antigravity executable path",
      "  --quiet               Suppress informational logs",
      "  -h, --help            Show this help message"
    ].join("\n")
  );
  process.exit(0);
}

const quiet = flag("--quiet");
const dryRun = flag("--dry-run");
const restartIfUnflagged = flag("--restart");
const forceRestart = flag("--force-restart");
const homeOpt = readOption("--home");
const explicitHome = homeOpt !== undefined;
const home = path.resolve(homeOpt || os.homedir());
const runtimeDir = path.join(home, ".gemini", "antigravity", "graphite");
const profilePath = path.join(runtimeDir, "launch-profile.json");
const repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

const log = (msg) => {
  if (!quiet && !dryRun) console.log(`[graphite-launcher] ${msg}`);
};

const resolvePortFile = (homeDir, useExplicitHome) => {
  if (process.env.ANTIGRAVITY_DEVTOOLS_PORT_FILE && !useExplicitHome) {
    return path.resolve(process.env.ANTIGRAVITY_DEVTOOLS_PORT_FILE);
  }
  if (process.platform === "win32") {
    const roaming = !useExplicitHome && process.env.APPDATA ? process.env.APPDATA : path.join(homeDir, "AppData", "Roaming");
    return path.join(roaming, "Antigravity", "DevToolsActivePort");
  }
  if (process.platform === "darwin") {
    return path.join(homeDir, "Library", "Application Support", "Antigravity", "DevToolsActivePort");
  }
  const cfgRoot = !useExplicitHome && process.env.XDG_CONFIG_HOME ? process.env.XDG_CONFIG_HOME : path.join(homeDir, ".config");
  return path.join(cfgRoot, "Antigravity", "DevToolsActivePort");
};

const portFile = resolvePortFile(home, explicitHome);

const readSavedProfile = () => {
  try {
    if (!fs.existsSync(profilePath)) return {};
    const parsed = JSON.parse(fs.readFileSync(profilePath, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

const extractSafeProxyArgs = (rawText) => {
  if (typeof rawText !== "string" || !rawText) return [];
  const tokens = rawText.match(/--[A-Za-z0-9-]+(?:="[^"]*"|=[^\s"]+)?/g) || [];
  const out = [];
  const seen = new Set();
  for (let tok of tokens) {
    if (/%[A-Za-z0-9_]+%/.test(tok)) {
      tok = tok.replace(/%([A-Za-z0-9_]+)%/g, (_, envName) => process.env[envName] || "");
    }
    if (/=--/.test(tok) || /=$/.test(tok)) continue;
    const unquoted = tok.replace(/="([^"]*)"/, "=$1");
    if (!SAFE_PROXY_RE.test(unquoted)) continue;
    const key = unquoted.split("=")[0].toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(unquoted);
  }
  return out;
};

const discoverWindowsLauncherProxyArgs = () => {
  if (process.platform !== "win32" || explicitHome) return [];
  const localAppData = process.env.LOCALAPPDATA || path.join(home, "AppData", "Local");
  const cmdPath = path.join(localAppData, "AntigravityProxyLauncher", "Start-Antigravity.cmd");
  if (!fs.existsSync(cmdPath)) return [];
  try {
    const raw = fs.readFileSync(cmdPath, "utf8");
    const envVars = {};
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^\s*set\s+"?([A-Za-z0-9_]+)=([^"\r\n]*)"?/i);
      if (m) envVars[m[1]] = m[2].trim();
    }
    const expanded = raw.replace(/%([A-Za-z0-9_]+)%/g, (_, k) => envVars[k] || process.env[k] || "");
    return extractSafeProxyArgs(expanded);
  } catch {
    return [];
  }
};

const resolveAntigravityBinary = (savedExe) => {
  const overrideExe = readOption("--exe") || (!explicitHome ? process.env.ANTIGRAVITY_BIN : undefined);
  if (overrideExe) return path.resolve(overrideExe);
  if (savedExe && typeof savedExe === "string" && fs.existsSync(savedExe)) return savedExe;

  if (process.platform === "win32") {
    const localAppData = !explicitHome && process.env.LOCALAPPDATA ? process.env.LOCALAPPDATA : path.join(home, "AppData", "Local");
    const candidates = [
      path.join(localAppData, "Programs", "antigravity", "Antigravity.exe"),
      path.join(localAppData, "Programs", "Antigravity", "Antigravity.exe"),
      process.env.ProgramFiles ? path.join(process.env.ProgramFiles, "Antigravity", "Antigravity.exe") : ""
    ].filter(Boolean);
    for (const c of candidates) {
      if (fs.existsSync(c)) return c;
    }
    return candidates[0];
  }
  if (process.platform === "darwin") {
    const candidates = [
      "/Applications/Antigravity.app/Contents/MacOS/Antigravity",
      path.join(home, "Applications", "Antigravity.app", "Contents/MacOS/Antigravity")
    ];
    for (const c of candidates) {
      if (fs.existsSync(c)) return c;
    }
    return candidates[0];
  }
  const candidates = ["/usr/bin/antigravity", "/usr/local/bin/antigravity", "/opt/Antigravity/antigravity"];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return "antigravity";
};

const inspectRunningProcesses = () => {
  if (explicitHome) return [];
  if (process.platform === "win32") {
    try {
      const ps = [
        "$procs = Get-CimInstance Win32_Process -Filter \"Name='Antigravity.exe'\" -ErrorAction SilentlyContinue |",
        "  Where-Object { $_.CommandLine -notmatch '--type=|--crashpad-handler|--import=|sidecar_sdk|\\.mjs(?:\\s|\"|$)' } |",
        "  ForEach-Object { @{ pid = [int]$_.ProcessId; exe = [string]$_.ExecutablePath; cmd = [string]$_.CommandLine } }",
        "ConvertTo-Json -InputObject @($procs) -Compress"
      ].join("\n");
      const raw = execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        timeout: 6000
      }).trim();
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  try {
    const raw = execFileSync("ps", ["-axo", "pid=,command="], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 4000
    });
    const out = [];
    for (const line of raw.split(/\r?\n/)) {
      const m = line.trim().match(/^(\d+)\s+(.+)$/);
      if (!m) continue;
      const cmd = m[2];
      if (!/Antigravity|\/antigravity(?:\s|$)/i.test(cmd)) continue;
      if (/--type=|--crashpad-handler|--import=|sidecar_sdk|\.mjs(?:\s|"|$)|launch-antigravity\.mjs|daemon\.mjs/i.test(cmd)) continue;
      out.push({ pid: Number(m[1]), exe: "", cmd });
    }
    return out;
  } catch {
    return [];
  }
};

const healWindowsShortcuts = () => {
  if (process.platform !== "win32" || explicitHome || dryRun) return 0;
  try {
    const ps = [
      "$sh = New-Object -ComObject WScript.Shell",
      "$dirs = @(",
      "  [Environment]::GetFolderPath('Programs'),",
      "  (Join-Path ([Environment]::GetFolderPath('Programs')) 'Antigravity'),",
      "  [Environment]::GetFolderPath('Desktop'),",
      '  (Join-Path $env:APPDATA "Microsoft\\Internet Explorer\\Quick Launch\\User Pinned\\TaskBar")',
      ")",
      "$n = 0",
      "foreach ($d in $dirs) {",
      "  if (-not (Test-Path -LiteralPath $d)) { continue }",
      "  Get-ChildItem -LiteralPath $d -Filter '*Antigravity*.lnk' -File -ErrorAction SilentlyContinue | ForEach-Object {",
      "    $s = $sh.CreateShortcut($_.FullName)",
      "    if ($s.TargetPath -and ($s.TargetPath -match '\\\\Antigravity\\.exe$') -and ($s.Arguments -notmatch '--remote-debugging-port')) {",
      "      $s.Arguments = (($s.Arguments + ' --remote-debugging-port=0 --remote-debugging-address=127.0.0.1').Trim())",
      "      $s.Save()",
      "      $n++",
      "    }",
      "  }",
      "}",
      "Write-Output $n"
    ].join("\n");
    const out = execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 6000
    }).trim();
    return Number(out) || 0;
  } catch {
    return 0;
  }
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const stopRunningRoots = async (roots) => {
  for (const proc of roots) {
    if (!proc || !Number.isInteger(proc.pid) || proc.pid <= 0 || proc.pid === process.pid) continue;
    if (process.platform === "win32") {
      try {
        execFileSync("taskkill.exe", ["/PID", String(proc.pid), "/T"], { stdio: "ignore", timeout: 4000 });
      } catch {}
    } else {
      try {
        process.kill(proc.pid, "SIGTERM");
      } catch {}
    }
  }
  for (let i = 0; i < 16; i++) {
    await sleep(250);
    if (inspectRunningProcesses().length === 0) return;
  }
  for (const proc of inspectRunningProcesses()) {
    if (!proc || !Number.isInteger(proc.pid) || proc.pid <= 0 || proc.pid === process.pid) continue;
    if (process.platform === "win32") {
      try {
        execFileSync("taskkill.exe", ["/F", "/PID", String(proc.pid), "/T"], { stdio: "ignore", timeout: 4000 });
      } catch {}
    } else {
      try {
        process.kill(proc.pid, "SIGKILL");
      } catch {}
    }
  }
  await sleep(300);
};

const saved = readSavedProfile();
const running = inspectRunningProcesses();
const runningWithCdp = running.some((p) => /--remote-debugging-port/i.test(String(p.cmd || "")));
const hasPortFile = fs.existsSync(portFile);

let proxyArgs = [];
for (const p of running) {
  const found = extractSafeProxyArgs(p.cmd);
  if (found.length) {
    proxyArgs = found;
    break;
  }
}
if (!proxyArgs.length && Array.isArray(saved.proxyArgs)) {
  proxyArgs = saved.proxyArgs.filter((a) => typeof a === "string" && SAFE_PROXY_RE.test(a));
}
if (!proxyArgs.length) {
  proxyArgs = discoverWindowsLauncherProxyArgs();
}

const runningExe = (running.find((p) => p.exe && fs.existsSync(p.exe)) || {}).exe;
const exePath = resolveAntigravityBinary(runningExe || saved.exePath);
const launchArgs = [...proxyArgs, ...CDP_ARGS];

if (dryRun) {
  console.log(
    JSON.stringify(
      {
        exePath,
        args: launchArgs,
        portFile,
        hasPortFile,
        runningRootCount: running.length,
        runningWithCdp
      },
      null,
      2
    )
  );
  process.exit(0);
}

const healedCount = healWindowsShortcuts();
if (healedCount > 0) log(`Healed ${healedCount} shortcut(s) with loopback CDP arguments.`);

const daemonCandidates = [
  path.join(runtimeDir, "daemon.mjs"),
  path.join(repoRoot, "scripts", "daemon.mjs")
];
const daemonScript = daemonCandidates.find((p) => fs.existsSync(p));

if (running.length > 0 && runningWithCdp && hasPortFile && !forceRestart) {
  if (daemonScript) {
    try {
      execFileSync(process.execPath, [daemonScript, "--once", ...(quiet ? ["--quiet"] : [])], {
        stdio: quiet ? "ignore" : "inherit",
        timeout: 8000
      });
    } catch {}
  }
  log("Antigravity is already running with loopback CDP; Graphite injection verified.");
  process.exit(0);
}

if (running.length > 0) {
  if (!restartIfUnflagged && !forceRestart) {
    log("Antigravity is currently running without loopback CDP. Re-run with --restart to relaunch seamlessly.");
    process.exit(2);
  }
  log("Stopping unflagged Antigravity instance to relaunch with loopback CDP...");
  await stopRunningRoots(running);
  try {
    if (fs.existsSync(portFile)) fs.rmSync(portFile, { force: true });
  } catch {}
}

log(`Launching ${exePath} ${launchArgs.join(" ")}`);
const child = spawn(exePath, launchArgs, {
  detached: true,
  stdio: "ignore",
  windowsHide: false
});
child.unref();

for (let i = 0; i < 40; i++) {
  await sleep(350);
  if (fs.existsSync(portFile)) {
    if (daemonScript) {
      try {
        execFileSync(process.execPath, [daemonScript, "--once", ...(quiet ? ["--quiet"] : [])], {
          stdio: quiet ? "ignore" : "inherit",
          timeout: 8000
        });
      } catch {}
    }
    log("Loopback CDP active and Graphite mounted.");
    process.exit(0);
  }
}

log("Antigravity launched; background daemon will complete injection once the window finishes booting.");
