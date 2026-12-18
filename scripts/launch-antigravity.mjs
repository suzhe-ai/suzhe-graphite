#!/usr/bin/env node
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CDP_ARGS = ["--remote-debugging-port=0", "--remote-debugging-address=127.0.0.1"];
const SAFE_PROXY_RE = /^--(?:proxy-server|proxy-bypass-list|proxy-pac-url|no-proxy-server|proxy-auto-detect)(?:=[^\s"]+|="[^"]*")?$/i;
const SAFE_PROXY_URL_RE = /^(?:https?|socks4a?|socks5h?):\/\/[^\s"'`;]+$/i;
const SAFE_NO_PROXY_VAL_RE = /^[A-Za-z0-9.*,:\-_[\]/]+$/;
const PROXY_URL_KEYS = ["HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "http_proxy", "https_proxy", "all_proxy"];
const PROXY_BYPASS_KEYS = ["NO_PROXY", "no_proxy"];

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

const normalizeProxyEndpointUrl = (raw) => {
  if (typeof raw !== "string") return "";
  let v = raw.trim().replace(/^["']|["']$/g, "");
  if (!v) return "";
  if (!/^[A-Za-z][A-Za-z0-9+.-]*:\/\//.test(v) && /^[A-Za-z0-9.-]+:\d+$/.test(v)) {
    v = `http://${v}`;
  }
  return SAFE_PROXY_URL_RE.test(v) ? v : "";
};

const normalizeNoProxyList = (raw) => {
  if (typeof raw !== "string" || !raw.trim()) return "";
  const items = [];
  const seen = new Set();
  const push = (tok) => {
    const t = String(tok || "").trim();
    if (!t || !SAFE_NO_PROXY_VAL_RE.test(t)) return;
    const low = t.toLowerCase();
    if (seen.has(low)) return;
    seen.add(low);
    items.push(t);
  };
  for (const part of raw.split(/[;,]/)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (/^<local>$/i.test(trimmed)) {
      push("localhost");
      push("127.0.0.1");
      push("::1");
      continue;
    }
    push(trimmed);
  }
  return items.join(",");
};

const sanitizeProxyEnvMap = (rawObj) => {
  const out = {};
  if (!rawObj || typeof rawObj !== "object") return out;
  for (const k of PROXY_URL_KEYS) {
    const u = normalizeProxyEndpointUrl(rawObj[k]);
    if (u) out[k] = u;
  }
  for (const k of PROXY_BYPASS_KEYS) {
    const np = normalizeNoProxyList(rawObj[k]);
    if (np) out[k] = np;
  }
  const anyUrl = out.HTTPS_PROXY || out.https_proxy || out.HTTP_PROXY || out.http_proxy || out.ALL_PROXY || out.all_proxy || "";
  if (anyUrl) {
    const httpUrl = out.HTTP_PROXY || out.http_proxy || anyUrl;
    const httpsUrl = out.HTTPS_PROXY || out.https_proxy || anyUrl;
    const allUrl = out.ALL_PROXY || out.all_proxy || httpsUrl;
    out.HTTP_PROXY = httpUrl;
    out.http_proxy = httpUrl;
    out.HTTPS_PROXY = httpsUrl;
    out.https_proxy = httpsUrl;
    out.ALL_PROXY = allUrl;
    out.all_proxy = allUrl;
  }
  const anyBypass = out.NO_PROXY || out.no_proxy || (anyUrl ? "localhost,127.0.0.1,::1" : "");
  if (anyBypass) {
    out.NO_PROXY = anyBypass;
    out.no_proxy = anyBypass;
  }
  return out;
};

const deriveProxyEnvFromArgs = (proxyArgs) => {
  if (!Array.isArray(proxyArgs) || !proxyArgs.length) return {};
  const raw = {};
  for (const arg of proxyArgs) {
    if (typeof arg !== "string") continue;
    const eq = arg.indexOf("=");
    if (eq < 0) continue;
    const flagKey = arg.slice(0, eq).toLowerCase();
    const val = arg.slice(eq + 1).trim().replace(/^"|"$/g, "");
    if (flagKey === "--proxy-server" && val) {
      if (val.includes("=")) {
        for (const seg of val.split(";")) {
          const kv = seg.split("=");
          if (kv.length !== 2) continue;
          const scheme = kv[0].trim().toLowerCase();
          const url = normalizeProxyEndpointUrl(kv[1]);
          if (!url) continue;
          if (scheme === "http") raw.HTTP_PROXY = url;
          else if (scheme === "https") raw.HTTPS_PROXY = url;
          else if (scheme === "socks" || scheme === "all") raw.ALL_PROXY = url;
        }
      } else {
        const url = normalizeProxyEndpointUrl(val);
        if (url) {
          raw.HTTP_PROXY = url;
          raw.HTTPS_PROXY = url;
          raw.ALL_PROXY = url;
        }
      }
    } else if (flagKey === "--proxy-bypass-list" && val) {
      const np = normalizeNoProxyList(val);
      if (np) raw.NO_PROXY = np;
    } else if (flagKey === "--no-proxy-server") {
      return {};
    }
  }
  return sanitizeProxyEnvMap(raw);
};

const discoverWindowsLauncherProxy = () => {
  if (process.platform !== "win32" || explicitHome) return { proxyArgs: [], proxyEnv: {} };
  const localAppData = process.env.LOCALAPPDATA || path.join(home, "AppData", "Local");
  const cmdPath = path.join(localAppData, "AntigravityProxyLauncher", "Start-Antigravity.cmd");
  if (!fs.existsSync(cmdPath)) return { proxyArgs: [], proxyEnv: {} };
  try {
    const raw = fs.readFileSync(cmdPath, "utf8");
    const envVars = {};
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^\s*set\s+"?([A-Za-z0-9_]+)=([^"\r\n]*)"?/i);
      if (m) {
        const rhs = m[2].trim().replace(/%([A-Za-z0-9_]+)%/g, (_, k) => envVars[k] || process.env[k] || "");
        envVars[m[1]] = rhs;
      }
    }
    const expanded = raw.replace(/%([A-Za-z0-9_]+)%/g, (_, k) => envVars[k] || process.env[k] || "");
    const proxyArgs = extractSafeProxyArgs(expanded);
    const proxyEnv = sanitizeProxyEnvMap({ ...deriveProxyEnvFromArgs(proxyArgs), ...envVars });
    return { proxyArgs, proxyEnv };
  } catch {
    return { proxyArgs: [], proxyEnv: {} };
  }
};

const discoverWinInetProxy = () => {
  if (process.platform !== "win32" || explicitHome) return { proxyArgs: [], proxyEnv: {} };
  try {
    const ps = [
      "$k = Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings' -ErrorAction SilentlyContinue",
      "if ($k -and $k.ProxyEnable -eq 1 -and $k.ProxyServer) {",
      "  ConvertTo-Json -InputObject @{ server = [string]$k.ProxyServer; bypass = [string]$k.ProxyOverride } -Compress",
      "}"
    ].join("\n");
    const out = execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 4000
    }).trim();
    if (!out) return { proxyArgs: [], proxyEnv: {} };
    const parsed = JSON.parse(out);
    const url = normalizeProxyEndpointUrl(parsed && parsed.server);
    if (!url) return { proxyArgs: [], proxyEnv: {} };
    const bypassRaw = String((parsed && parsed.bypass) || "localhost;127.0.0.1;<local>").replace(/\s+/g, "");
    const proxyArgs = extractSafeProxyArgs(`--proxy-server=${url} --proxy-bypass-list=${bypassRaw}`);
    return { proxyArgs, proxyEnv: deriveProxyEnvFromArgs(proxyArgs) };
  } catch {
    return { proxyArgs: [], proxyEnv: {} };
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
    const localAppData = process.env.LOCALAPPDATA || path.join(home, "AppData", "Local");
    const proxyLauncherCmd = path.join(localAppData, "AntigravityProxyLauncher", "Start-Antigravity.cmd");
    if (fs.existsSync(proxyLauncherCmd)) {
      try {
        const cmdBody = fs.readFileSync(proxyLauncherCmd, "utf8");
        if (!/--remote-debugging-port/i.test(cmdBody) && /Antigravity\.exe/i.test(cmdBody)) {
          const patchedBody = cmdBody.replace(
            /(Antigravity\.exe"[^\r\n]*)/i,
            "$1 --remote-debugging-port=0 --remote-debugging-address=127.0.0.1"
          );
          if (patchedBody !== cmdBody) fs.writeFileSync(proxyLauncherCmd, patchedBody, "utf8");
        }
      } catch {}
    }
    const ps = [
      "$sh = New-Object -ComObject WScript.Shell",
      "$origBackup = Join-Path $env:LOCALAPPDATA 'AntigravityProxyLauncher\\Antigravity.original.lnk'",
      "$defaultExe = Join-Path $env:LOCALAPPDATA 'Programs\\antigravity\\Antigravity.exe'",
      "$hubCmd = Join-Path $env:LOCALAPPDATA 'AntigravityProxyLauncher\\Start-Antigravity.cmd'",
      "$extraProxy = ''",
      "if (Test-Path -LiteralPath $hubCmd) {",
      "  $rawCmd = Get-Content -Raw -LiteralPath $hubCmd -ErrorAction SilentlyContinue",
      "  if ($rawCmd -match '(--proxy-server=[^\\s`\"]+)') {",
      "    $pSrv = $Matches[1]",
      "    if ($pSrv -match '%HTTP_PROXY%' -and $rawCmd -match 'HTTP_PROXY=([^`\"\\r\\n]+)') { $pSrv = '--proxy-server=' + $Matches[1].Trim() }",
      "    if ($pSrv -notmatch '%') { $extraProxy = $pSrv }",
      "  }",
      "  if ($rawCmd -match '(--proxy-bypass-list=(?:`\"[^`\"]*`\"|[^\\s`\"]+))') { $extraProxy = ($extraProxy + ' ' + $Matches[1]).Trim() }",
      "}",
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
      "    $lnkPath = $_.FullName",
      "    $s = $sh.CreateShortcut($lnkPath)",
      "    $wasCmdWrapper = ($s.TargetPath -match '\\\\cmd\\.exe$') -and ($s.Arguments -match 'Start-Antigravity\\.cmd')",
      "    if ($wasCmdWrapper -and (Test-Path -LiteralPath $defaultExe)) {",
      "      if ((Test-Path -LiteralPath $origBackup) -and ($_.Name -ieq 'Antigravity.lnk')) {",
      "        Copy-Item -LiteralPath $origBackup -Destination $lnkPath -Force",
      "        $s = $sh.CreateShortcut($lnkPath)",
      "      }",
      "      $s.TargetPath = $defaultExe",
      "      $s.WorkingDirectory = Split-Path -Parent $defaultExe",
      "      $s.WindowStyle = 1",
      '      $s.IconLocation = "$defaultExe,0"',
      "      $s.Arguments = (($extraProxy + ' --remote-debugging-port=0 --remote-debugging-address=127.0.0.1').Trim())",
      "      $s.Save()",
      "      $n++",
      "    } elseif ($s.TargetPath -and ($s.TargetPath -match '\\\\Antigravity\\.exe$')) {",
      "      $prev = [string]$s.Arguments",
      "      $next = $prev",
      "      if ($extraProxy -and ($next -notmatch '--proxy-server')) { $next = ($extraProxy + ' ' + $next).Trim() }",
      "      if ($next -notmatch '--remote-debugging-port') { $next = ($next + ' --remote-debugging-port=0 --remote-debugging-address=127.0.0.1').Trim() }",
      "      if ($next -ne $prev) {",
      "        $s.Arguments = $next",
      '        if (-not $s.IconLocation -or $s.IconLocation -eq ",0") { $s.IconLocation = "$($s.TargetPath),0" }',
      "        $s.Save()",
      "        $n++",
      "      }",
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

const launcherProxy = discoverWindowsLauncherProxy();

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
if (!proxyArgs.length && launcherProxy.proxyArgs.length) {
  proxyArgs = launcherProxy.proxyArgs;
}

let proxyEnv = sanitizeProxyEnvMap({
  ...deriveProxyEnvFromArgs(proxyArgs),
  ...(saved && typeof saved.proxyEnv === "object" ? saved.proxyEnv : {}),
  ...launcherProxy.proxyEnv,
  ...(!explicitHome ? sanitizeProxyEnvMap(process.env) : {})
});

if (!proxyArgs.length && !Object.keys(proxyEnv).length) {
  const winInet = discoverWinInetProxy();
  if (winInet.proxyArgs.length) proxyArgs = winInet.proxyArgs;
  if (Object.keys(winInet.proxyEnv).length) proxyEnv = winInet.proxyEnv;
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
        proxyEnv,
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

try {
  fs.mkdirSync(runtimeDir, { recursive: true });
  fs.writeFileSync(
    profilePath,
    JSON.stringify(
      {
        exePath,
        proxyArgs,
        proxyEnv,
        updatedAt: new Date().toISOString()
      },
      null,
      2
    ) + "\n",
    "utf8"
  );
} catch {}

log(`Launching ${exePath} ${launchArgs.join(" ")}`);
const child = spawn(exePath, launchArgs, {
  detached: true,
  stdio: "ignore",
  windowsHide: false,
  env: { ...process.env, ...proxyEnv }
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
