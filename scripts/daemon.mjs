#!/usr/bin/env node
import { execFileSync, spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";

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
      "Usage: node scripts/daemon.mjs [options]",
      "",
      "Standalone zero-dependency loopback CDP loader for suzhe-graphite.",
      "",
      "Options:",
      "  --keep-alive          Watch DevToolsActivePort & user/ files continuously (default)",
      "  --once                Inject once into currently running Antigravity windows and exit",
      "  --cleanup             Unload Graphite CSS/JS from running Antigravity windows and exit",
      "  --home <dir>          Override home directory",
      "  --user-dir <dir>      Override user theme directory",
      "  --port-file <file>    Override Antigravity DevToolsActivePort file path",
      "  --no-auto-heal        Disable shortcut & post-update splash auto-healing",
      "  --quiet               Suppress informational logs",
      "  -h, --help            Show this help message"
    ].join("\n")
  );
  process.exit(0);
}

const quiet = flag("--quiet");
const onceMode = flag("--once");
const cleanupMode = flag("--cleanup");
const homeOpt = readOption("--home");
const explicitHome = homeOpt !== undefined;
const home = path.resolve(homeOpt || os.homedir());

const resolveDefaultPortFile = (homeDir, useExplicitHome) => {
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

const portFileOpt = readOption("--port-file");
const portFile = path.resolve(portFileOpt || resolveDefaultPortFile(home, explicitHome));
const userDirOpt = readOption("--user-dir");
const userDir = path.resolve(
  userDirOpt || path.join(home, ".gemini", "antigravity", "theme-patch", "user")
);
const runtimeDir = path.join(home, ".gemini", "antigravity", "graphite");
const fontsDir = path.join(runtimeDir, "fonts");
const pidFile = path.join(runtimeDir, "daemon.pid");
const launchProfilePath = path.join(runtimeDir, "launch-profile.json");
const hostAutoHealEnabled = !explicitHome && !portFileOpt && !userDirOpt && !flag("--no-auto-heal");

const LOCAL_FONT_SPECS = [
  {
    file: "InterVariable.ttf",
    family: "Inter",
    weight: "100 900",
    locals: ["Inter", "Inter Variable"],
    unicodeRange: "U+0000-245F,U+2500-2775,U+2794-10FFFF"
  },
  { file: "NotoSansSC-VF.ttf", family: "Noto Sans SC", weight: "100 900", locals: ["Noto Sans SC"] },
  { file: "GoogleSansCode-VF.ttf", family: "Google Sans Code", weight: "300 800", locals: ["Google Sans Code"] }
];
const ALLOWED_FONT_FILES = new Map(LOCAL_FONT_SPECS.map((s) => [s.file, s]));
let fontServer = null;
let fontServerPort = 0;

const listAvailableLocalFonts = () => {
  const out = [];
  if (!fs.existsSync(fontsDir)) return out;
  for (const spec of LOCAL_FONT_SPECS) {
    const full = path.join(fontsDir, spec.file);
    try {
      const st = fs.statSync(full);
      if (st.isFile() && st.size >= 28) {
        out.push({ ...spec, full, size: st.size, mtimeMs: st.mtimeMs });
      }
    } catch {}
  }
  return out;
};

const ensureFontServer = async () => {
  if (fontServer && fontServerPort > 0) return fontServerPort;
  const srv = http.createServer((req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405);
      res.end();
      return;
    }
    const cleanPath = String(req.url || "/").split("?")[0];
    const base = cleanPath.startsWith("/") ? cleanPath.slice(1) : cleanPath;
    if (!ALLOWED_FONT_FILES.has(base)) {
      res.writeHead(404);
      res.end();
      return;
    }
    const full = path.join(fontsDir, base);
    try {
      const st = fs.statSync(full);
      if (!st.isFile()) {
        res.writeHead(404);
        res.end();
        return;
      }
      res.writeHead(200, {
        "Content-Type": "font/ttf",
        "Content-Length": String(st.size),
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=31536000, immutable"
      });
      if (req.method === "HEAD") {
        res.end();
        return;
      }
      fs.createReadStream(full).pipe(res);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((resolve, reject) => {
    srv.once("error", reject);
    srv.listen(0, "127.0.0.1", resolve);
  });
  fontServer = srv;
  const addr = srv.address();
  fontServerPort = addr && typeof addr === "object" ? addr.port : 0;
  return fontServerPort;
};

const closeFontServer = () => {
  if (!fontServer) return;
  try {
    fontServer.close();
  } catch {}
  fontServer = null;
  fontServerPort = 0;
};

const probeRunningFontPort = (sampleFile) =>
  new Promise((resolve) => {
    try {
      if (!fs.existsSync(pidFile)) return resolve(0);
      const data = JSON.parse(fs.readFileSync(pidFile, "utf8"));
      const port = Number(data && data.fontPort);
      if (!Number.isInteger(port) || port < 1 || port > 65535) return resolve(0);
      const req = http.request(
        { host: "127.0.0.1", port, method: "HEAD", path: `/${sampleFile}`, timeout: 400 },
        (res) => {
          res.resume();
          resolve(res.statusCode === 200 ? port : 0);
        }
      );
      req.on("timeout", () => {
        req.destroy();
        resolve(0);
      });
      req.on("error", () => resolve(0));
      req.end();
    } catch {
      resolve(0);
    }
  });

const buildFontFaceCss = (fonts, port) => {
  if (!fonts.length) return "";
  const rules = [];
  for (const f of fonts) {
    const srcParts = f.locals.map((loc) => `local(${JSON.stringify(loc)})`);
    if (port > 0) {
      srcParts.push(`url("http://127.0.0.1:${port}/${f.file}") format("truetype")`);
    }
    const ur = f.unicodeRange ? `unicode-range:${f.unicodeRange};` : "";
    rules.push(
      `@font-face{font-family:${JSON.stringify(f.family)};font-style:normal;font-weight:${f.weight};font-display:swap;src:${srcParts.join(",")};${ur}}`
    );
    if (f.file === "NotoSansSC-VF.ttf") {
      const cSrc = ['local("PingFang SC")', ...srcParts].join(",");
      rules.push(
        `@font-face{font-family:"GraphiteCircled";font-style:normal;font-weight:100 900;font-display:swap;src:${cSrc};unicode-range:U+2460-24FF,U+2776-2793,U+3220-32FF;}`
      );
    }
  }
  return rules.join("");
};

const CDP_ARGS = ["--remote-debugging-port=0", "--remote-debugging-address=127.0.0.1"];
const SAFE_PROXY_RE = /^--(?:proxy-server|proxy-bypass-list|proxy-pac-url|no-proxy-server|proxy-auto-detect)(?:=[^\s"]+|="[^"]*")?$/i;
const SAFE_PROXY_URL_RE = /^(?:https?|socks4a?|socks5h?):\/\/[^\s"'`;]+$/i;
const SAFE_NO_PROXY_VAL_RE = /^[A-Za-z0-9.*,:\-_[\]/]+$/;
const PROXY_URL_KEYS = ["HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "http_proxy", "https_proxy", "all_proxy"];
const PROXY_BYPASS_KEYS = ["NO_PROXY", "no_proxy"];
const shortcutMtimes = new Map();
const handledUpdatedPids = new Set();
let relaunchCooldownUntil = 0;
let profileRecordedForKey = "";

const extractSafeProxyArgs = (rawText) => {
  if (typeof rawText !== "string" || !rawText) return [];
  const tokens = rawText.match(/--[A-Za-z0-9-]+(?:="[^"]*"|=[^\s"]+)?/g) || [];
  const out = [];
  const seen = new Set();
  for (let tok of tokens) {
    if (/%[A-Za-z0-9_]+%/.test(tok)) {
      tok = tok.replace(/%([A-Za-z0-9_]+)%/g, (_, k) => process.env[k] || "");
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

const readLaunchProfile = () => {
  try {
    if (!fs.existsSync(launchProfilePath)) return {};
    const parsed = JSON.parse(fs.readFileSync(launchProfilePath, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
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

const discoverProxyLauncherConfig = () => {
  if (process.platform !== "win32" || !hostAutoHealEnabled) return { proxyArgs: [], proxyEnv: {} };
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

const recordHealthyLaunchProfile = (portKey) => {
  if (!hostAutoHealEnabled || !portKey || profileRecordedForKey === portKey) return;
  profileRecordedForKey = portKey;
  if (process.platform !== "win32") return;
  try {
    const ps = [
      "$p = Get-CimInstance Win32_Process -Filter \"Name='Antigravity.exe'\" -ErrorAction SilentlyContinue |",
      "  Where-Object { $_.CommandLine -notmatch '--type=|--crashpad-handler|--import=|sidecar_sdk|\\.mjs(?:\\s|\"|$)' -and $_.CommandLine -match '--remote-debugging-port' } |",
      "  Select-Object -First 1",
      "if ($p) { ConvertTo-Json -InputObject @{ exe = [string]$p.ExecutablePath; cmd = [string]$p.CommandLine } -Compress }"
    ].join("\n");
    const raw = execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 5000
    }).trim();
    if (!raw) return;
    const parsed = JSON.parse(raw);
    const exePath = parsed && typeof parsed.exe === "string" && fs.existsSync(parsed.exe) ? parsed.exe : "";
    const proxyArgs = extractSafeProxyArgs(parsed && parsed.cmd);
    const prev = readLaunchProfile();
    const discovered = discoverProxyLauncherConfig();
    const finalProxyArgs = proxyArgs.length
      ? proxyArgs
      : Array.isArray(prev.proxyArgs) && prev.proxyArgs.length
      ? prev.proxyArgs
      : discovered.proxyArgs;
    const finalProxyEnv = sanitizeProxyEnvMap({
      ...deriveProxyEnvFromArgs(finalProxyArgs),
      ...(prev && typeof prev.proxyEnv === "object" ? prev.proxyEnv : {}),
      ...discovered.proxyEnv,
      ...sanitizeProxyEnvMap(process.env)
    });
    const next = {
      exePath: exePath || prev.exePath || "",
      proxyArgs: finalProxyArgs,
      proxyEnv: finalProxyEnv,
      updatedAt: new Date().toISOString()
    };
    fs.mkdirSync(runtimeDir, { recursive: true });
    fs.writeFileSync(launchProfilePath, JSON.stringify(next, null, 2) + "\n", "utf8");
  } catch {}
};

const getWindowsShortcutDirs = () => {
  const roaming = process.env.APPDATA || path.join(home, "AppData", "Roaming");
  const programs = path.join(roaming, "Microsoft", "Windows", "Start Menu", "Programs");
  return [
    programs,
    path.join(programs, "Antigravity"),
    path.join(home, "Desktop"),
    path.join(roaming, "Microsoft", "Internet Explorer", "Quick Launch", "User Pinned", "TaskBar")
  ];
};

const healWindowsShortcutsIfChanged = () => {
  if (process.platform !== "win32" || !hostAutoHealEnabled) return;
  const changedPaths = [];
  for (const dir of getWindowsShortcutDirs()) {
    let entries;
    try {
      if (!fs.existsSync(dir)) continue;
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const ent of entries) {
      if (!ent.isFile() || !/antigravity.*\.lnk$/i.test(ent.name)) continue;
      const full = path.join(dir, ent.name);
      try {
        const st = fs.statSync(full);
        if (shortcutMtimes.get(full) !== st.mtimeMs) {
          shortcutMtimes.set(full, st.mtimeMs);
          changedPaths.push(full);
        }
      } catch {}
    }
  }
  if (!changedPaths.length) return;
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
      "$paths = $env:GRAPHITE_LNKS -split '\\|'",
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
      "$fixed = @()",
      "foreach ($p in $paths) {",
      "  if (-not $p -or -not (Test-Path -LiteralPath $p)) { continue }",
      "  $s = $sh.CreateShortcut($p)",
      "  $wasCmdWrapper = ($s.TargetPath -match '\\\\cmd\\.exe$') -and ($s.Arguments -match 'Start-Antigravity\\.cmd')",
      "  if ($wasCmdWrapper -and (Test-Path -LiteralPath $defaultExe)) {",
      "    $leaf = Split-Path -Leaf $p",
      "    if ((Test-Path -LiteralPath $origBackup) -and ($leaf -ieq 'Antigravity.lnk')) {",
      "      Copy-Item -LiteralPath $origBackup -Destination $p -Force",
      "      $s = $sh.CreateShortcut($p)",
      "    }",
      "    $s.TargetPath = $defaultExe",
      "    $s.WorkingDirectory = Split-Path -Parent $defaultExe",
      "    $s.WindowStyle = 1",
      '    $s.IconLocation = "$defaultExe,0"',
      "    $s.Arguments = (($extraProxy + ' --remote-debugging-port=0 --remote-debugging-address=127.0.0.1').Trim())",
      "    $s.Save()",
      "    $fixed += $p",
      "  } elseif ($s.TargetPath -and ($s.TargetPath -match '\\\\Antigravity\\.exe$')) {",
      "    $prev = [string]$s.Arguments",
      "    $next = $prev",
      "    if ($extraProxy -and ($next -notmatch '--proxy-server')) { $next = ($extraProxy + ' ' + $next).Trim() }",
      "    if ($next -notmatch '--remote-debugging-port') { $next = ($next + ' --remote-debugging-port=0 --remote-debugging-address=127.0.0.1').Trim() }",
      "    if ($next -ne $prev) {",
      "      $s.Arguments = $next",
      '      if (-not $s.IconLocation -or $s.IconLocation -eq ",0") { $s.IconLocation = "$($s.TargetPath),0" }',
      "      $s.Save()",
      "      $fixed += $p",
      "    }",
      "  }",
      "}",
      "ConvertTo-Json -InputObject @($fixed) -Compress"
    ].join("\n");
    const out = execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], {
      env: { ...process.env, GRAPHITE_LNKS: changedPaths.join("|") },
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 5000
    }).trim();
    if (out) {
      const fixed = JSON.parse(out);
      if (Array.isArray(fixed) && fixed.length > 0) {
        for (const fp of fixed) {
          try {
            shortcutMtimes.set(fp, fs.statSync(fp).mtimeMs);
          } catch {}
        }
        log(`Auto-healed ${fixed.length} shortcut(s) overwritten by client installer.`);
      }
    }
  } catch {}
};

const healFreshUpdatedProcessIfNeeded = () => {
  if (process.platform !== "win32" || !hostAutoHealEnabled) return;
  const now = Date.now();
  if (now < relaunchCooldownUntil) return;
  try {
    const ps = [
      "$now = (Get-Date).ToUniversalTime()",
      "$p = Get-CimInstance Win32_Process -Filter \"Name='Antigravity.exe'\" -ErrorAction SilentlyContinue |",
      "  Where-Object { $_.CommandLine -notmatch '--type=|--crashpad-handler|--import=|sidecar_sdk|\\.mjs(?:\\s|\"|$)' -and $_.CommandLine -match '--updated' -and $_.CommandLine -notmatch '--remote-debugging-port' } |",
      "  Select-Object -First 1",
      "if ($p -and $p.CreationDate) {",
      "  $ageMs = [int64](($now - $p.CreationDate.ToUniversalTime()).TotalMilliseconds)",
      "  ConvertTo-Json -InputObject @{ pid = [int]$p.ProcessId; ageMs = $ageMs; exe = [string]$p.ExecutablePath; cmd = [string]$p.CommandLine } -Compress",
      "}"
    ].join("\n");
    const raw = execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 5000
    }).trim();
    if (!raw) return;
    const cand = JSON.parse(raw);
    const pid = Number(cand && cand.pid);
    const ageMs = Number(cand && cand.ageMs);
    if (!Number.isInteger(pid) || pid <= 0 || handledUpdatedPids.has(pid)) return;
    handledUpdatedPids.add(pid);
    if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs >= 25000) return;
    const profile = readLaunchProfile();
    const exePath = (cand.exe && fs.existsSync(cand.exe) && cand.exe) || (profile.exePath && fs.existsSync(profile.exePath) && profile.exePath) || "";
    if (!exePath) return;
    const discovered = discoverProxyLauncherConfig();
    let proxyArgs = extractSafeProxyArgs(cand.cmd);
    if (!proxyArgs.length && Array.isArray(profile.proxyArgs)) {
      proxyArgs = profile.proxyArgs.filter((a) => typeof a === "string" && SAFE_PROXY_RE.test(a));
    }
    if (!proxyArgs.length) {
      proxyArgs = discovered.proxyArgs;
    }
    const proxyEnv = sanitizeProxyEnvMap({
      ...deriveProxyEnvFromArgs(proxyArgs),
      ...(profile && typeof profile.proxyEnv === "object" ? profile.proxyEnv : {}),
      ...discovered.proxyEnv,
      ...sanitizeProxyEnvMap(process.env)
    });
    relaunchCooldownUntil = now + 30000;
    log(`Detected fresh post-update Antigravity boot (--updated, age=${ageMs}ms); relaunching with loopback CDP...`);
    try {
      execFileSync("taskkill.exe", ["/PID", String(pid), "/T"], { stdio: "ignore", timeout: 4000 });
    } catch {}
    try {
      execFileSync("taskkill.exe", ["/F", "/PID", String(pid), "/T"], { stdio: "ignore", timeout: 3000 });
    } catch {}
    const child = spawn(exePath, [...proxyArgs, ...CDP_ARGS], {
      detached: true,
      stdio: "ignore",
      windowsHide: false,
      env: { ...process.env, ...proxyEnv }
    });
    child.unref();
  } catch {}
};

const log = (msg) => {
  if (!quiet) console.log(`[graphite-daemon] ${msg}`);
};

const isAntigravityPageUrl = (rawUrl) => {
  const u = String(rawUrl || "");
  if (!u || /^devtools:\/\//i.test(u)) return false;
  return /^https?:\/\/127\.0\.0\.1:\d+(?:\/|$)/i.test(u) || /^(?:app|vscode-file):\/\//i.test(u);
};

const isAntigravityTarget = (target) => {
  if (!target || target.type !== "page" || !isAntigravityPageUrl(target.url)) return false;
  if (typeof target.title === "string") {
    const title = target.title.trim();
    if (
      title &&
      !/\bAntigravity\b/i.test(title) &&
      !/^https?:\/\/127\.0\.0\.1:\d+/i.test(title) &&
      !/^127\.0\.0\.1:\d+/i.test(title)
    ) {
      return false;
    }
  }
  return true;
};

const readPortInfo = () => {
  let raw;
  try {
    raw = fs.readFileSync(portFile, "utf8");
  } catch {
    return null;
  }
  const lines = raw
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!lines.length) return null;
  const port = Number(lines[0]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  const wsPath = lines[1] && lines[1].startsWith("/") ? lines[1] : "";
  return { port, wsPath, key: `${port}:${wsPath}` };
};

const readUserBundle = (overrideFontPort = 0) => {
  const cfgPath = path.join(userDir, "config.json");
  const cssPath = path.join(userDir, "custom.css");
  const jsPath = path.join(userDir, "custom.js");
  const i18nZhPath = path.join(userDir, "i18n.zh-CN.json");
  const i18nOverridePath = path.join(userDir, "i18n.override.json");
  let config = {};
  try {
    if (fs.existsSync(cfgPath)) config = JSON.parse(fs.readFileSync(cfgPath, "utf8")) || {};
  } catch {}
  if (config && config.enabled === false) {
    return { enabled: false, css: "", js: "", fontCss: "", fontFamilies: [], i18nZhRaw: "", osLocale: "", config, rev: "disabled" };
  }
  const modules = (config && typeof config.modules === "object" && config.modules) || {};
  const cssEnabled = modules.customCss !== false;
  const jsEnabled = modules.customJs !== false;
  let css = "";
  let js = "";
  let i18nZhRaw = "";
  try {
    if (cssEnabled && fs.existsSync(cssPath)) css = fs.readFileSync(cssPath, "utf8");
  } catch {}
  try {
    if (jsEnabled && fs.existsSync(jsPath)) {
      const candidate = fs.readFileSync(jsPath, "utf8");
      new vm.Script(candidate, { filename: "custom.js" });
      js = candidate;
    }
  } catch (err) {
    log(`Skipped invalid custom.js syntax: ${err.message}`);
  }
  try {
    let dictObj = null;
    if (fs.existsSync(i18nZhPath)) {
      const parsed = JSON.parse(fs.readFileSync(i18nZhPath, "utf8"));
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) dictObj = parsed;
    }
    if (fs.existsSync(i18nOverridePath)) {
      const ov = JSON.parse(fs.readFileSync(i18nOverridePath, "utf8"));
      if (ov && typeof ov === "object" && !Array.isArray(ov)) {
        dictObj = { ...(dictObj || {}), ...ov };
      }
    }
    if (dictObj) i18nZhRaw = JSON.stringify(dictObj);
  } catch (err) {
    log(`Skipped invalid i18n JSON: ${err.message}`);
  }
  let osLocale = "";
  try {
    osLocale = Intl.DateTimeFormat().resolvedOptions().locale || "";
  } catch {}
  const availFonts = listAvailableLocalFonts();
  const activeFontPort = overrideFontPort > 0 ? overrideFontPort : fontServerPort;
  const fontCss = buildFontFaceCss(availFonts, activeFontPort);
  const fontFamilies = availFonts.map((f) => f.family);
  const rev = crypto
    .createHash("sha256")
    .update(css)
    .update("\0")
    .update(js)
    .update("\0")
    .update(fontCss)
    .update("\0")
    .update(i18nZhRaw)
    .update("\0")
    .update(JSON.stringify(config))
    .digest("hex")
    .slice(0, 16);
  return { enabled: true, css, js, fontCss, fontFamilies, i18nZhRaw, osLocale, config, rev };
};

const buildCleanupExpression = () => `(() => {
  if (typeof window.__cdSelfClean === "function") {
    try { window.__cdSelfClean(); } catch {}
  }
  if (Array.isArray(window.__ag_cleanup_fns)) {
    while (window.__ag_cleanup_fns.length) {
      const fn = window.__ag_cleanup_fns.pop();
      if (typeof fn === "function") {
        try { fn(); } catch {}
      }
    }
  }
  if (Array.isArray(window.__suzheGraphiteCleanups)) {
    while (window.__suzheGraphiteCleanups.length) {
      const fn = window.__suzheGraphiteCleanups.pop();
      try { fn(); } catch {}
    }
  }
  window.__suzheGraphiteRev = "";
  window.__suzheGraphiteFontCss = "";
  window.__suzheGraphiteI18nZhRaw = "";
  const ids = ["suzhe-graphite-fonts", "suzhe-graphite-style", "antigravity-user-custom-style", "cd-md-shared"];
  for (let i = 0; i < ids.length; i++) {
    const el = document.getElementById(ids[i]);
    if (el) el.remove();
  }
  const root = document.documentElement;
  if (root) {
    root.removeAttribute("data-ag-os");
    root.removeAttribute("data-ag-theme-mode");
    root.removeAttribute("data-ag-window-hidden");
  }
  return { cleaned: true };
})()`;

const buildInjectExpression = (bundle, waitForFonts = false) => {
  if (!bundle.enabled) return buildCleanupExpression();
  const cssLit = JSON.stringify(bundle.css);
  const fontCssLit = JSON.stringify(bundle.fontCss || "");
  const fontFamsLit = JSON.stringify(bundle.fontFamilies || []);
  const i18nZhRawLit = JSON.stringify(bundle.i18nZhRaw || "");
  const osLocaleLit = JSON.stringify(bundle.osLocale || "");
  const cfgLit = JSON.stringify(bundle.config || {});
  const revLit = JSON.stringify(bundle.rev);
  const hasJs = Boolean(bundle.js && bundle.js.trim());
  const jsRunner = hasJs
    ? `const runJs = () => {
    if (!checkIsAgyApp()) {
      clearNonAgy();
      return;
    }
    if (window.__suzheGraphiteJsRev === REV) return;
    window.__suzheGraphiteJsRev = REV;
    window.__suzheGraphiteI18nZhRaw = I18N_ZH_RAW;
    const ctx = {
      config: CFG,
      modules: (CFG && CFG.modules) || {},
      i18nZhRaw: I18N_ZH_RAW,
      osLocale: OS_LOCALE,
      onCleanup: (fn) => {
        if (typeof fn === "function") window.__suzheGraphiteCleanups.push(fn);
      }
    };
    try {
      (function (ctx) {
${bundle.js}
      })(ctx);
    } catch (err) {
      console.error("[suzhe-graphite] runtime error:", err);
    }
  };
  if (document.body) {
    runJs();
  } else {
    document.addEventListener("DOMContentLoaded", runJs, { once: true });
  }`
    : `window.__suzheGraphiteJsRev = REV;`;
  const fontWarmBlock = waitForFonts
    ? `const waitFonts = () => {
    if (!FONT_CSS || !FONT_FAMS.length || !document.fonts || !document.fonts.load) return Promise.resolve({ ok: true, rev: REV, cached: false });
    const reqs = FONT_FAMS.map((fam) => document.fonts.load('400 15px "' + fam + '"').catch(() => null));
    const cap = new Promise((r) => setTimeout(r, 1200));
    return Promise.race([Promise.all(reqs), cap]).then(() => ({ ok: true, rev: REV, cached: false }));
  };
  return waitFonts();`
    : `if (FONT_CSS && FONT_FAMS.length && document.fonts && document.fonts.load) {
    for (let i = 0; i < FONT_FAMS.length; i++) {
      document.fonts.load('400 15px "' + FONT_FAMS[i] + '"').catch(() => {});
    }
  }
  return { ok: true, rev: REV, cached: false };`;

  return `(() => {
  const REV = ${revLit};
  const CSS_TEXT = ${cssLit};
  const FONT_CSS = ${fontCssLit};
  const FONT_FAMS = ${fontFamsLit};
  const I18N_ZH_RAW = ${i18nZhRawLit};
  const OS_LOCALE = ${osLocaleLit};
  const CFG = ${cfgLit};
  const STYLE_ID = "suzhe-graphite-style";
  const FONT_STYLE_ID = "suzhe-graphite-fonts";
  const LEGACY_IDS = [
    "antigravity-user-custom-style",
    "ag-font-faces",
    "ag-custom-fonts",
    "ag-ui-widgets",
    "ag-ui-widgets-settings",
    "ag-ui-widgets-ctxmenu",
    "ag-theme-bridge-vars"
  ];
  for (let i = 0; i < LEGACY_IDS.length; i++) {
    const oldEl = document.getElementById(LEGACY_IDS[i]);
    if (oldEl) oldEl.remove();
  }
  const legacyObs = [
    "__ag_wcv_hole_obs",
    "__ag_theme_mode_observer",
    "__ag_appearance_btn_attr_observer",
    "__ag_appearance_toggle_observer",
    "__ag_i18n_observer"
  ];
  for (let i = 0; i < legacyObs.length; i++) {
    const o = window[legacyObs[i]];
    if (o && typeof o.disconnect === "function") {
      try { o.disconnect(); } catch {}
      window[legacyObs[i]] = null;
    }
  }
  if (window.__ag_metrics_route_watcher) {
    try { clearInterval(window.__ag_metrics_route_watcher); } catch {}
    window.__ag_metrics_route_watcher = 0;
  }
  if (window.__ag_appearance_scan_timer) {
    try { clearTimeout(window.__ag_appearance_scan_timer); } catch {}
    window.__ag_appearance_scan_timer = 0;
  }
  if (typeof window.__ag_clear_v620_bridge === "function") {
    try { window.__ag_clear_v620_bridge(); } catch {}
  }
  if (typeof window.__ag_mql_cleanup === "function") {
    try { window.__ag_mql_cleanup(); } catch {}
    window.__ag_mql_cleanup = null;
  }
  if (window.__ag_tt_guard_interval) {
    try { clearInterval(window.__ag_tt_guard_interval); } catch {}
    window.__ag_tt_guard_interval = null;
  }
  if (window.__ag_mode_obs_timer) {
    try { clearTimeout(window.__ag_mode_obs_timer); } catch {}
    window.__ag_mode_obs_timer = null;
  }
  if (window.__ag_mode_obs_raf) {
    try { cancelAnimationFrame(window.__ag_mode_obs_raf); } catch {}
    window.__ag_mode_obs_raf = null;
  }
  if (window.__ag_sidecar_req_handler) {
    try { window.removeEventListener("message", window.__ag_sidecar_req_handler); } catch {}
    window.__ag_sidecar_req_handler = null;
  }
  if (Array.isArray(window.__ag_cleanup_fns)) {
    while (window.__ag_cleanup_fns.length) {
      const fn = window.__ag_cleanup_fns.pop();
      if (typeof fn === "function") {
        try { fn(); } catch {}
      }
    }
  }
  const root = document.documentElement;
  if (root) {
    const staleAttrs = [
      "data-ag-v7-mode",
      "data-ag-v7-theme",
      "data-ag-preset",
      "data-ag-dark-preset",
      "data-ag-prose",
      "data-ag-flat-surface",
      "data-ag-zero-ink-bleed",
      "data-ag-wax-seal",
      "data-ag-perf-shield",
      "data-ag-metrics-active"
    ];
    for (let i = 0; i < staleAttrs.length; i++) root.removeAttribute(staleAttrs[i]);
  }
  if (document.querySelectorAll) {
    document.querySelectorAll(".ag-metrics-pill, #ag-quota-tooltip, #ag-titlebar-quota-pill").forEach((n) => n.remove());
  }
  window.__ag_metrics_by_id = undefined;
  window.__ag_patch_version = undefined;

  const mountTarget = document.head || document.documentElement;
  if (!mountTarget) return { ok: false, reason: "no-root" };
  const checkIsAgyApp = () =>
    /^(?:app|vscode-file):$/i.test(location.protocol) ||
    /\\bAntigravity\\b/i.test(document.title || "") ||
    !!document.querySelector('.agy-shell, [data-testid="conversation-list-sidebar"], [data-testid="conversation-view"], [data-testid="home-greeting"], [id="antigravity.agentSidePanelInputBox"]');
  const clearNonAgy = () => {
    if (typeof window.__cdSelfClean === "function") {
      try { window.__cdSelfClean(); } catch {}
    }
    if (Array.isArray(window.__suzheGraphiteCleanups)) {
      while (window.__suzheGraphiteCleanups.length) {
        const fn = window.__suzheGraphiteCleanups.pop();
        try { fn(); } catch {}
      }
    }
    [STYLE_ID, FONT_STYLE_ID, "cd-md-shared"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.remove();
    });
    window.__suzheGraphiteCssRev = "";
    window.__suzheGraphiteJsRev = "";
  };
  if (!checkIsAgyApp() && document.readyState !== "loading") {
    clearNonAgy();
    return { ok: false, skipped: "non-antigravity" };
  }
  if (window.__suzheGraphiteCssRev === REV && window.__suzheGraphiteJsRev === REV && document.getElementById(STYLE_ID)) {
    return { ok: true, rev: REV, cached: true };
  }
  if (Array.isArray(window.__suzheGraphiteCleanups)) {
    while (window.__suzheGraphiteCleanups.length) {
      const fn = window.__suzheGraphiteCleanups.pop();
      try { fn(); } catch {}
    }
  }
  window.__suzheGraphiteCleanups = [];

  window.__suzheGraphiteFontCss = FONT_CSS;
  let fontEl = document.getElementById(FONT_STYLE_ID);
  if (FONT_CSS) {
    if (!fontEl) {
      fontEl = document.createElement("style");
      fontEl.id = FONT_STYLE_ID;
      mountTarget.appendChild(fontEl);
    }
    if (fontEl.textContent !== FONT_CSS) fontEl.textContent = FONT_CSS;
  } else if (fontEl) {
    fontEl.remove();
  }

  let styleEl = document.getElementById(STYLE_ID);
  if (CSS_TEXT) {
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = STYLE_ID;
      mountTarget.appendChild(styleEl);
    }
    if (styleEl.textContent !== CSS_TEXT) styleEl.textContent = CSS_TEXT;
  } else if (styleEl) {
    styleEl.remove();
  }
  window.__suzheGraphiteCssRev = REV;
  ${jsRunner}
  ${fontWarmBlock}
})()`;
};

const fetchLoopbackJson = (port, pathname) =>
  new Promise((resolve, reject) => {
    const req = http.get(
      { host: "127.0.0.1", port, path: pathname, timeout: 2500 },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          reject(new Error(`HTTP ${res.statusCode}`));
          return;
        }
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          try {
            resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
          } catch (err) {
            reject(err);
          }
        });
      }
    );
    req.on("timeout", () => {
      req.destroy(new Error("timeout"));
    });
    req.on("error", reject);
  });

const openCdpSocket = (wsUrl, timeoutMs = 3000) =>
  new Promise((resolve, reject) => {
    let u;
    try {
      u = new URL(wsUrl);
    } catch (err) {
      reject(err);
      return;
    }
    if (u.protocol !== "ws:" || u.hostname !== "127.0.0.1") {
      reject(new Error(`Blocked non-loopback CDP URL: ${wsUrl}`));
      return;
    }
    const ws = new WebSocket(wsUrl);
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        ws.close();
      } catch {}
      reject(new Error("CDP WebSocket connect timeout"));
    }, timeoutMs);
    ws.addEventListener("open", () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(ws);
    });
    ws.addEventListener("error", (ev) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(ev && ev.error ? ev.error : new Error("CDP WebSocket error"));
    });
  });

class CdpRpc {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.eventHandlers = new Set();
    ws.addEventListener("message", (ev) => {
      let msg;
      try {
        const raw = typeof ev.data === "string" ? ev.data : Buffer.from(ev.data).toString("utf8");
        msg = JSON.parse(raw);
      } catch {
        return;
      }
      if (msg && msg.id && this.pending.has(msg.id)) {
        const entry = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        clearTimeout(entry.timer);
        if (msg.error) entry.reject(new Error(msg.error.message || "CDP RPC error"));
        else entry.resolve(msg.result || {});
        return;
      }
      if (msg && msg.method) {
        for (const fn of this.eventHandlers) {
          try {
            fn(msg);
          } catch {}
        }
      }
    });
    const failAll = () => {
      for (const [, entry] of this.pending) {
        clearTimeout(entry.timer);
        entry.reject(new Error("CDP socket closed"));
      }
      this.pending.clear();
    };
    ws.addEventListener("close", failAll);
    ws.addEventListener("error", failAll);
  }

  call(method, params = {}, sessionId = undefined, timeoutMs = 5000) {
    return new Promise((resolve, reject) => {
      if (this.ws.readyState !== WebSocket.OPEN) {
        reject(new Error("CDP socket not open"));
        return;
      }
      const id = this.nextId++;
      const timer = setTimeout(() => {
        if (!this.pending.has(id)) return;
        this.pending.delete(id);
        reject(new Error(`CDP timeout: ${method}`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
      this.ws.send(JSON.stringify(payload));
    });
  }

  onEvent(fn) {
    this.eventHandlers.add(fn);
    return () => this.eventHandlers.delete(fn);
  }

  close() {
    try {
      this.ws.close();
    } catch {}
  }
}

const runOneShot = async (mode) => {
  const info = readPortInfo();
  if (!info) return { connected: false, touched: 0 };
  let tempServerStarted = false;
  let oneShotFontPort = 0;
  if (mode !== "cleanup") {
    const availFonts = listAvailableLocalFonts();
    if (availFonts.length > 0) {
      oneShotFontPort = await probeRunningFontPort(availFonts[0].file);
      if (!oneShotFontPort) {
        try {
          oneShotFontPort = await ensureFontServer();
          tempServerStarted = true;
        } catch {}
      }
    }
  }
  const bundle = mode === "cleanup" ? null : readUserBundle(oneShotFontPort);
  const expression = mode === "cleanup" ? buildCleanupExpression() : buildInjectExpression(bundle, tempServerStarted);
  const evalParams = tempServerStarted ? { expression, returnByValue: true, awaitPromise: true } : { expression, returnByValue: true };
  let touched = 0;

  try {
    if (info.wsPath) {
      let rpc = null;
      try {
        const ws = await openCdpSocket(`ws://127.0.0.1:${info.port}${info.wsPath}`);
        rpc = new CdpRpc(ws);
        const { targetInfos = [] } = await rpc.call("Target.getTargets", {});
        const pages = targetInfos.filter((t) =>
          mode === "cleanup" ? t && t.type === "page" && isAntigravityPageUrl(t.url) : isAntigravityTarget(t)
        );
        for (const page of pages) {
          try {
            const { sessionId } = await rpc.call("Target.attachToTarget", {
              targetId: page.targetId,
              flatten: true
            });
            const evRes = await rpc.call("Runtime.evaluate", evalParams, sessionId);
            if (!(evRes && evRes.result && evRes.result.value && evRes.result.value.skipped)) touched++;
          } catch {}
        }
        rpc.close();
        return { connected: true, touched };
      } catch {
        if (rpc) rpc.close();
      }
    }

    try {
      const list = await fetchLoopbackJson(info.port, "/json/list");
      const pages = Array.isArray(list)
        ? list.filter(
            (t) =>
              t &&
              t.webSocketDebuggerUrl &&
              (mode === "cleanup" ? t.type === "page" && isAntigravityPageUrl(t.url) : isAntigravityTarget(t))
          )
        : [];
      for (const page of pages) {
        let rpc = null;
        try {
          const u = new URL(page.webSocketDebuggerUrl);
          const safeWs = `ws://127.0.0.1:${info.port}${u.pathname}${u.search}`;
          const ws = await openCdpSocket(safeWs);
          rpc = new CdpRpc(ws);
          const evRes = await rpc.call("Runtime.evaluate", evalParams);
          if (!(evRes && evRes.result && evRes.result.value && evRes.result.value.skipped)) touched++;
        } catch {
        } finally {
          if (rpc) rpc.close();
        }
      }
      return { connected: true, touched };
    } catch {
      return { connected: false, touched: 0 };
    }
  } finally {
    if (tempServerStarted) closeFontServer();
  }
};

if (onceMode || cleanupMode) {
  const res = await runOneShot(cleanupMode ? "cleanup" : "inject");
  if (!quiet) {
    log(`${cleanupMode ? "Cleanup" : "One-shot inject"} complete (connected=${res.connected}, pages=${res.touched}).`);
  }
  process.exit(0);
}

const writePidMetadata = () => {
  try {
    fs.mkdirSync(runtimeDir, { recursive: true });
    fs.writeFileSync(
      pidFile,
      JSON.stringify({ pid: process.pid, fontPort: fontServerPort || 0, startedAt: new Date().toISOString() }, null, 2) + "\n"
    );
  } catch {}
};

const claimPidLock = () => {
  try {
    fs.mkdirSync(runtimeDir, { recursive: true });
    if (fs.existsSync(pidFile)) {
      const prev = JSON.parse(fs.readFileSync(pidFile, "utf8"));
      const oldPid = Number(prev && prev.pid);
      if (Number.isInteger(oldPid) && oldPid > 0 && oldPid !== process.pid) {
        try {
          process.kill(oldPid, "SIGTERM");
        } catch {}
      }
    }
    writePidMetadata();
  } catch {}
};

const releasePidLock = () => {
  closeFontServer();
  try {
    if (fs.existsSync(pidFile)) {
      const cur = JSON.parse(fs.readFileSync(pidFile, "utf8"));
      if (Number(cur && cur.pid) === process.pid) fs.rmSync(pidFile, { force: true });
    }
  } catch {}
};

if (listAvailableLocalFonts().length > 0) {
  try {
    await ensureFontServer();
  } catch {}
}
claimPidLock();
process.on("exit", releasePidLock);
process.on("SIGINT", () => {
  releasePidLock();
  process.exit(0);
});
process.on("SIGTERM", () => {
  releasePidLock();
  process.exit(0);
});

let activeRpc = null;
let activePortKey = "";
const sessionsByTarget = new Map();
let currentBundle = readUserBundle();
let currentExpr = buildInjectExpression(currentBundle);

const syncSession = async (rpc, targetId, sessionEntry) => {
  if (!rpc || !sessionEntry || !sessionEntry.sessionId) return;
  const sid = sessionEntry.sessionId;
  try {
    if (sessionEntry.docScriptId && sessionEntry.rev !== currentBundle.rev) {
      await rpc.call("Page.removeScriptToEvaluateOnNewDocument", { identifier: sessionEntry.docScriptId }, sid).catch(() => {});
      sessionEntry.docScriptId = "";
    }
    if (!sessionEntry.pageEnabled) {
      await rpc.call("Page.enable", {}, sid).catch(() => {});
      sessionEntry.pageEnabled = true;
    }
    if (!sessionEntry.docScriptId && currentBundle.enabled) {
      const added = await rpc
        .call("Page.addScriptToEvaluateOnNewDocument", { source: currentExpr }, sid)
        .catch(() => null);
      if (added && added.identifier) sessionEntry.docScriptId = added.identifier;
    }
    await rpc.call("Runtime.evaluate", { expression: currentExpr, returnByValue: true }, sid);
    sessionEntry.rev = currentBundle.rev;
  } catch {
    sessionsByTarget.delete(targetId);
  }
};

const attachPageTarget = async (rpc, targetInfo) => {
  if (!rpc || !isAntigravityTarget(targetInfo)) return;
  const tid = targetInfo.targetId;
  if (!tid) return;
  let entry = sessionsByTarget.get(tid);
  if (!entry) {
    entry = { sessionId: "", docScriptId: "", pageEnabled: false, rev: "", attaching: true };
    sessionsByTarget.set(tid, entry);
    try {
      const { sessionId } = await rpc.call("Target.attachToTarget", { targetId: tid, flatten: true });
      entry.sessionId = sessionId;
      entry.attaching = false;
    } catch {
      sessionsByTarget.delete(tid);
      return;
    }
  } else if (entry.attaching) {
    return;
  }
  await syncSession(rpc, tid, entry);
};

const connectBrowserSession = async (info) => {
  if (!info.wsPath) {
    await runOneShot("inject");
    return;
  }
  let ws;
  try {
    ws = await openCdpSocket(`ws://127.0.0.1:${info.port}${info.wsPath}`);
  } catch {
    return;
  }
  const rpc = new CdpRpc(ws);
  activeRpc = rpc;
  activePortKey = info.key;
  sessionsByTarget.clear();
  log(`Connected to Antigravity CDP (127.0.0.1:${info.port}).`);
  recordHealthyLaunchProfile(info.key);

  ws.addEventListener("close", () => {
    if (activeRpc === rpc) {
      activeRpc = null;
      activePortKey = "";
      sessionsByTarget.clear();
    }
  });

  rpc.onEvent((msg) => {
    if (msg.method === "Target.targetCreated" || msg.method === "Target.targetInfoChanged") {
      const ti = msg.params && msg.params.targetInfo;
      if (isAntigravityTarget(ti)) {
        void attachPageTarget(rpc, ti);
      } else if (ti && ti.targetId && sessionsByTarget.has(ti.targetId)) {
        sessionsByTarget.delete(ti.targetId);
      }
    } else if (msg.method === "Target.targetDestroyed") {
      const tid = msg.params && msg.params.targetId;
      if (tid) sessionsByTarget.delete(tid);
    } else if (msg.method === "Target.detachedFromTarget") {
      const sid = msg.params && msg.params.sessionId;
      if (sid) {
        for (const [tid, ent] of sessionsByTarget) {
          if (ent.sessionId === sid) sessionsByTarget.delete(tid);
        }
      }
    } else if (msg.method === "Page.frameNavigated" && msg.sessionId) {
      const frame = msg.params && msg.params.frame;
      if (frame && !frame.parentId && isAntigravityPageUrl(frame.url)) {
        for (const [tid, ent] of sessionsByTarget) {
          if (ent.sessionId === msg.sessionId) {
            void syncSession(rpc, tid, ent);
          }
        }
      }
    }
  });

  try {
    await rpc.call("Target.setDiscoverTargets", { discover: true });
    const { targetInfos = [] } = await rpc.call("Target.getTargets", {});
    for (const ti of targetInfos) {
      await attachPageTarget(rpc, ti);
    }
  } catch {
    rpc.close();
  }
};

const reloadUserBundleAndPush = async () => {
  if (!fontServer && listAvailableLocalFonts().length > 0) {
    try {
      await ensureFontServer();
      writePidMetadata();
    } catch {}
  }
  const next = readUserBundle();
  if (next.rev === currentBundle.rev) return;
  currentBundle = next;
  currentExpr = buildInjectExpression(currentBundle);
  log(`Hot-reloading user bundle (rev=${currentBundle.rev}).`);
  if (activeRpc) {
    for (const [tid, ent] of [...sessionsByTarget.entries()]) {
      await syncSession(activeRpc, tid, ent);
    }
  } else {
    await runOneShot("inject");
  }
};

let watchDebounce = null;
let dirWatcher = null;
const ensureUserWatcher = () => {
  if (dirWatcher || !fs.existsSync(userDir)) return;
  try {
    dirWatcher = fs.watch(userDir, (_eventType, filename) => {
      const f = String(filename || "");
      if (f && !/^(custom\.css|custom\.js|config\.json|i18n\.zh-CN\.json|i18n\.override\.json)$/i.test(f)) return;
      if (watchDebounce) clearTimeout(watchDebounce);
      watchDebounce = setTimeout(() => {
        watchDebounce = null;
        void reloadUserBundleAndPush();
      }, 120);
    });
    dirWatcher.on("error", () => {
      try {
        dirWatcher.close();
      } catch {}
      dirWatcher = null;
    });
  } catch {}
};

let polling = false;
const pollTick = async () => {
  if (polling) return;
  polling = true;
  try {
    ensureUserWatcher();
    await reloadUserBundleAndPush();
    const info = readPortInfo();
    if (!info) {
      if (activeRpc) {
        activeRpc.close();
        activeRpc = null;
        activePortKey = "";
        sessionsByTarget.clear();
      }
      healWindowsShortcutsIfChanged();
      healFreshUpdatedProcessIfNeeded();
      return;
    }
    if (!activeRpc || activePortKey !== info.key) {
      if (activeRpc) activeRpc.close();
      activeRpc = null;
      activePortKey = "";
      await connectBrowserSession(info);
    }
  } finally {
    polling = false;
  }
};

await pollTick();
setInterval(() => {
  void pollTick();
}, 2500);
