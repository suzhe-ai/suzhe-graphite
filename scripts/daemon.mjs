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
const pidFile = path.join(runtimeDir, "daemon.pid");
const launchProfilePath = path.join(runtimeDir, "launch-profile.json");
const hostAutoHealEnabled = !explicitHome && !portFileOpt && !userDirOpt && !flag("--no-auto-heal");

const CDP_ARGS = ["--remote-debugging-port=0", "--remote-debugging-address=127.0.0.1"];
const SAFE_PROXY_RE = /^--(?:proxy-server|proxy-bypass-list|proxy-pac-url|no-proxy-server|proxy-auto-detect)(?:=[^\s"]+|="[^"]*")?$/i;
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

const discoverProxyLauncherArgs = () => {
  if (process.platform !== "win32" || !hostAutoHealEnabled) return [];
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
    const next = {
      exePath: exePath || prev.exePath || "",
      proxyArgs: proxyArgs.length ? proxyArgs : Array.isArray(prev.proxyArgs) ? prev.proxyArgs : discoverProxyLauncherArgs(),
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
    const ps = [
      "$paths = $env:GRAPHITE_LNKS -split '\\|'",
      "$sh = New-Object -ComObject WScript.Shell",
      "$fixed = @()",
      "foreach ($p in $paths) {",
      "  if (-not $p -or -not (Test-Path -LiteralPath $p)) { continue }",
      "  $s = $sh.CreateShortcut($p)",
      "  if ($s.TargetPath -and ($s.TargetPath -match '\\\\Antigravity\\.exe$') -and ($s.Arguments -notmatch '--remote-debugging-port')) {",
      "    $s.Arguments = (($s.Arguments + ' --remote-debugging-port=0 --remote-debugging-address=127.0.0.1').Trim())",
      "    $s.Save()",
      "    $fixed += $p",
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
    let proxyArgs = extractSafeProxyArgs(cand.cmd);
    if (!proxyArgs.length && Array.isArray(profile.proxyArgs)) {
      proxyArgs = profile.proxyArgs.filter((a) => typeof a === "string" && SAFE_PROXY_RE.test(a));
    }
    if (!proxyArgs.length) {
      proxyArgs = discoverProxyLauncherArgs();
    }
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
      windowsHide: false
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

const readUserBundle = () => {
  const cfgPath = path.join(userDir, "config.json");
  const cssPath = path.join(userDir, "custom.css");
  const jsPath = path.join(userDir, "custom.js");
  let config = {};
  try {
    if (fs.existsSync(cfgPath)) config = JSON.parse(fs.readFileSync(cfgPath, "utf8")) || {};
  } catch {}
  if (config && config.enabled === false) {
    return { enabled: false, css: "", js: "", config, rev: "disabled" };
  }
  const modules = (config && typeof config.modules === "object" && config.modules) || {};
  const cssEnabled = modules.customCss !== false;
  const jsEnabled = modules.customJs !== false;
  let css = "";
  let js = "";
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
  const rev = crypto
    .createHash("sha256")
    .update(css)
    .update("\0")
    .update(js)
    .update("\0")
    .update(JSON.stringify(config))
    .digest("hex")
    .slice(0, 16);
  return { enabled: true, css, js, config, rev };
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
  const ids = ["suzhe-graphite-style", "antigravity-user-custom-style", "cd-md-shared"];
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

const buildInjectExpression = (bundle) => {
  if (!bundle.enabled) return buildCleanupExpression();
  const cssLit = JSON.stringify(bundle.css);
  const cfgLit = JSON.stringify(bundle.config || {});
  const revLit = JSON.stringify(bundle.rev);
  const hasJs = Boolean(bundle.js && bundle.js.trim());
  const jsRunner = hasJs
    ? `const runJs = () => {
    if (window.__suzheGraphiteJsRev === REV) return;
    window.__suzheGraphiteJsRev = REV;
    const ctx = {
      config: CFG,
      modules: (CFG && CFG.modules) || {},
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

  return `(() => {
  const REV = ${revLit};
  const CSS_TEXT = ${cssLit};
  const CFG = ${cfgLit};
  const STYLE_ID = "suzhe-graphite-style";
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
  return { ok: true, rev: REV, cached: false };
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
  const expression = mode === "cleanup" ? buildCleanupExpression() : buildInjectExpression(readUserBundle());
  let touched = 0;

  if (info.wsPath) {
    let rpc = null;
    try {
      const ws = await openCdpSocket(`ws://127.0.0.1:${info.port}${info.wsPath}`);
      rpc = new CdpRpc(ws);
      const { targetInfos = [] } = await rpc.call("Target.getTargets", {});
      const pages = targetInfos.filter((t) => t && t.type === "page" && isAntigravityPageUrl(t.url));
      for (const page of pages) {
        try {
          const { sessionId } = await rpc.call("Target.attachToTarget", {
            targetId: page.targetId,
            flatten: true
          });
          await rpc.call("Runtime.evaluate", { expression, returnByValue: true }, sessionId);
          touched++;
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
      ? list.filter((t) => t && t.type === "page" && isAntigravityPageUrl(t.url) && t.webSocketDebuggerUrl)
      : [];
    for (const page of pages) {
      let rpc = null;
      try {
        const u = new URL(page.webSocketDebuggerUrl);
        const safeWs = `ws://127.0.0.1:${info.port}${u.pathname}${u.search}`;
        const ws = await openCdpSocket(safeWs);
        rpc = new CdpRpc(ws);
        await rpc.call("Runtime.evaluate", { expression, returnByValue: true });
        touched++;
      } catch {
      } finally {
        if (rpc) rpc.close();
      }
    }
    return { connected: true, touched };
  } catch {
    return { connected: false, touched: 0 };
  }
};

if (onceMode || cleanupMode) {
  const res = await runOneShot(cleanupMode ? "cleanup" : "inject");
  if (!quiet) {
    log(`${cleanupMode ? "Cleanup" : "One-shot inject"} complete (connected=${res.connected}, pages=${res.touched}).`);
  }
  process.exit(0);
}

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
    fs.writeFileSync(pidFile, JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }, null, 2) + "\n");
  } catch {}
};

const releasePidLock = () => {
  try {
    if (fs.existsSync(pidFile)) {
      const cur = JSON.parse(fs.readFileSync(pidFile, "utf8"));
      if (Number(cur && cur.pid) === process.pid) fs.rmSync(pidFile, { force: true });
    }
  } catch {}
};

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
  if (!rpc || !targetInfo || targetInfo.type !== "page" || !isAntigravityPageUrl(targetInfo.url)) return;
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
      if (ti && ti.type === "page" && isAntigravityPageUrl(ti.url)) {
        void attachPageTarget(rpc, ti);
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
      if (f && !/^(custom\.css|custom\.js|config\.json)$/i.test(f)) return;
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
