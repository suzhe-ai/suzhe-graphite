#!/usr/bin/env node
import { execFileSync, spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const readOption = (name) => {
  const index = args.indexOf(name);
  if (index < 0) return { present: false, value: undefined };
  const next = args[index + 1];
  if (next === undefined || next.startsWith("-")) {
    return { present: true, missing: true, value: undefined };
  }
  return { present: true, missing: false, value: next };
};

const cliLangOpt = readOption("--lang");
const rawCliLang = (cliLangOpt.value || "en").toLowerCase();
if (cliLangOpt.missing || !["en", "zh", "zh-cn"].includes(rawCliLang)) {
  console.error("\n[graphite] Invalid or missing value for --lang (expected: en | zh).\n");
  process.exit(1);
}
const isZh = rawCliLang.startsWith("zh");

const MSG = isZh
  ? {
      help: [
        "用法: node scripts/install.mjs [选项]",
        "",
        "选项:",
        "  --with-prompt           同时安装配套全局提示词至 ~/.gemini/config/GEMINI.md（先自动备份原文件）",
        "  --prompt-lang <zh|en>   选择配套提示词语言：zh = prompts/GEMINI.md（默认），en = prompts/GEMINI.en.md",
        "  --skip-prompt           显式跳过 GEMINI.md 安装（默认行为，向后兼容别名）",
        "  --skip-fonts            跳过自动配齐开源可变字体（Inter / Noto Sans SC / Google Sans Code）",
        "  --font-dir <dir>        指定本地可变字体目录（离线安装或沙箱测试）",
        "  --ui-lang <auto|zh|en>  设置界面汉化默认策略：auto（按系统语言，默认）、zh（简体中文）或 en（英文）",
        "  --lang <en|zh>          设置安装器命令行输出语言（默认: en）",
        "  --dry-run               演练模式：仅预览合并配置与目标路径，零磁盘写入",
        "  --home <dir>            指定自定义用户主目录（用于沙箱测试）",
        "  -h, --help              显示此帮助信息"
      ].join("\n"),
      badHome: "缺少 --home 参数值（请提供目标目录路径）。",
      badFontDir: "缺少 --font-dir 参数值（请提供本地字体目录路径）。",
      badUiLang: "--ui-lang 参数无效或缺失（仅支持: auto | zh | en）。",
      badPromptLang: "--prompt-lang 参数无效或缺失（仅支持: zh | en）。",
      badNode: (ver) => `需要 Node.js 22 或更高版本（当前检测到 ${ver}）。`,
      badRec: "theme/config.recommended.json 缺失或 JSON 格式无效。",
      badPromptFile: (rel) => `配套提示词文件缺失: ${rel}`,
      installing: (ver) => `[graphite] 正在安装 Graphite ${ver}（内置自研零依赖热注入引擎）`,
      runtimeDir: (dir) => `[graphite] 自研守护进程目录: ${dir}`,
      userDir: (dir) => `[graphite] 主题扩展目录: ${dir}`,
      fontsLine: (summary) => `[graphite] 可变字体套件: ${summary}`,
      fontsFetching: (name) => `[graphite] 正在获取开源可变字体 ${name}（SIL OFL-1.1，含 SHA-256 校验）...`,
      fontsWarn: (name) => `[graphite] 提示: 未能自动获取 ${name}（已跳过，不影响主题安装；联网后重跑安装器即可补齐）。`,
      promptLine: (ok, target, rel) =>
        `[graphite] 全局提示词: ${ok ? `${target}（来源 ${rel}）` : "未改动（如需安装请追加 --with-prompt）"}`,
      backupDir: (dir) => `[graphite] 备份目录: ${dir}`,
      dryRun: "[graphite] 演练模式：未写入任何文件。",
      doneLive: "[graphite] 安装完成。自研守护进程已实时热注入生效，无需重启。",
      doneFirstBoot:
        "[graphite] 安装完成。自研后台守护进程与快捷方式已就绪；若客户端当前未带回环参数（如刚完成官方应用内更新），重开一次 Antigravity 或运行 node scripts/launch-antigravity.mjs --restart 即可立即生效（后续官方更新将自动补参自愈）。",
      doneSandbox: "[graphite] 安装完成。主题文件与内置加载器已写入目标目录。",
      next: "[graphite] 后续提示:",
      s1: "  1. 在 Antigravity 打开「设置 > 外观」，选择深色主题并关闭「跟随系统」（也完整适配浅色）。",
      s2: "  2. 界面语言默认按系统语言自动启停简体中文汉化（右侧用量栏底角「中文 / EN」按钮可一键全界面切换，也可在 config.json 设 uiLang）。",
      s3: "  3. 可选（1080p 基准比例）：将左侧栏宽度拖到约 268px；用量栏快捷键 Ctrl+Shift+U（Overview 卡片弹出时会自动折叠让位）。",
      s4Opt: "  4. 可选：追加 --with-prompt（中文）或 --with-prompt --prompt-lang en（英文）同步安装配套 GEMINI.md（先自动备份）。",
      rollback: (n, suffix) => `  ${n}. 随时回滚还原: node scripts/uninstall.mjs${suffix}`
    }
  : {
      help: [
        "Usage: node scripts/install.mjs [options]",
        "",
        "Options:",
        "  --with-prompt           Also install companion prompt to ~/.gemini/config/GEMINI.md (backs up existing file)",
        "  --prompt-lang <zh|en>   Companion prompt language: zh = prompts/GEMINI.md (default), en = prompts/GEMINI.en.md",
        "  --skip-prompt           Explicitly skip GEMINI.md installation (default behaviour; compat alias)",
        "  --skip-fonts            Skip automatic SIL-OFL variable font provisioning (Inter / Noto Sans SC / Google Sans Code)",
        "  --font-dir <dir>        Load variable .ttf fonts from a local directory (offline install / sandbox tests)",
        "  --ui-lang <auto|zh|en>  Set UI localization mode: auto (follow OS locale, default), zh (Chinese), or en (English)",
        "  --lang <en|zh>          Installer CLI output language (default: en)",
        "  --dry-run               Preview merged config and target paths without writing any files",
        "  --home <dir>            Target a custom home directory (useful for testing)",
        "  -h, --help              Show this help message"
      ].join("\n"),
      badHome: "Missing value for --home (expected a directory path).",
      badFontDir: "Missing value for --font-dir (expected a local directory path).",
      badUiLang: "Invalid or missing value for --ui-lang (expected: auto | zh | en).",
      badPromptLang: "Invalid or missing value for --prompt-lang (expected: zh | en).",
      badNode: (ver) => `Node.js 22 or newer is required (found ${ver}).`,
      badRec: "theme/config.recommended.json is missing or invalid.",
      badPromptFile: (rel) => `Companion prompt file is missing: ${rel}`,
      installing: (ver) => `[graphite] Installing Graphite ${ver} (standalone zero-dependency CDP runtime)`,
      runtimeDir: (dir) => `[graphite] Standalone runtime folder: ${dir}`,
      userDir: (dir) => `[graphite] Theme user folder: ${dir}`,
      fontsLine: (summary) => `[graphite] Variable font suite: ${summary}`,
      fontsFetching: (name) => `[graphite] Fetching SIL-OFL variable font ${name} (SHA-256 verified)...`,
      fontsWarn: (name) => `[graphite] Note: could not fetch ${name} right now (continuing theme install; re-run when online to complete).`,
      promptLine: (ok, target, rel) =>
        `[graphite] Global prompt: ${ok ? `${target} (from ${rel})` : "not touched (pass --with-prompt to install companion prompt)"}`,
      backupDir: (dir) => `[graphite] Backup folder: ${dir}`,
      dryRun: "[graphite] Dry run: no files were changed.",
      doneLive: "[graphite] Done. Standalone loader hot-injected changes immediately; no restart needed.",
      doneFirstBoot:
        "[graphite] Done. Background loader & launcher shortcuts are ready — reopen Antigravity once (or run: node scripts/launch-antigravity.mjs --restart) so loopback DevTools activates (future client updates auto-heal seamlessly).",
      doneSandbox: "[graphite] Done. Theme files and standalone loader written to target home.",
      next: "[graphite] Next steps:",
      s1: "  1. In Antigravity: Settings > Appearance, choose Dark and turn off Follow System (Light is also styled).",
      s2: "  2. UI localization auto-enables Simplified Chinese on zh systems (click the bottom-right EN/中文 toggle in the usage rail or set uiLang in config.json anytime).",
      s3: "  3. Optional (exact 1080p proportions): drag the left sidebar to ~268px. Toggle usage rail via Ctrl+Shift+U (auto-folds when native Overview opens).",
      s4Opt: "  4. Optional: re-run with --with-prompt (Chinese) or --with-prompt --prompt-lang en (English) to install companion GEMINI.md (backs up yours first).",
      rollback: (n, suffix) => `  ${n}. To roll back at any time: node scripts/uninstall.mjs${suffix}`
    };

const log = (message) => console.log(message);
const fail = (message) => {
  console.error(`\n[graphite] ${message}\n`);
  process.exit(1);
};

if (flag("--help") || flag("-h")) {
  log(MSG.help);
  process.exit(0);
}

const homeOpt = readOption("--home");
if (homeOpt.missing) fail(MSG.badHome);

const fontDirOpt = readOption("--font-dir");
if (fontDirOpt.missing) fail(MSG.badFontDir);
const customFontDir = fontDirOpt.present ? path.resolve(fontDirOpt.value) : null;
const skipFonts = flag("--skip-fonts");

const promptLangOpt = readOption("--prompt-lang");
const rawPromptLang = (promptLangOpt.value || "zh").toLowerCase();
if (promptLangOpt.missing || !["zh", "zh-cn", "en"].includes(rawPromptLang)) {
  fail(MSG.badPromptLang);
}
const promptLang = rawPromptLang === "en" ? "en" : "zh";
const promptRel = promptLang === "en" ? "prompts/GEMINI.en.md" : "prompts/GEMINI.md";

const uiLangOpt = readOption("--ui-lang");
let explicitUiLang = null;
if (uiLangOpt.present) {
  const rawUi = (uiLangOpt.value || "").toLowerCase();
  if (uiLangOpt.missing || !["auto", "zh", "zh-cn", "en"].includes(rawUi)) {
    fail(MSG.badUiLang);
  }
  explicitUiLang = rawUi === "en" ? "en" : rawUi === "auto" ? "auto" : "zh-CN";
}

const home = path.resolve(homeOpt.value || os.homedir());
const explicitHome = homeOpt.present;
const dryRun = flag("--dry-run");
const withPrompt = flag("--with-prompt") && !flag("--skip-prompt");
const repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));

const resolveUserDataDir = (homeDir, useExplicitHome) => {
  if (process.platform === "win32") {
    const roaming = !useExplicitHome && process.env.APPDATA ? process.env.APPDATA : path.join(homeDir, "AppData", "Roaming");
    return path.join(roaming, "Antigravity");
  }
  if (process.platform === "darwin") {
    return path.join(homeDir, "Library", "Application Support", "Antigravity");
  }
  const cfgRoot = !useExplicitHome && process.env.XDG_CONFIG_HOME ? process.env.XDG_CONFIG_HOME : path.join(homeDir, ".config");
  return path.join(cfgRoot, "Antigravity");
};

const SEASONAL_KEY = "jetski.seasonalTouches.enabled";
const SEASONAL_SEED_KEY = "graphite.seasonalTouches.defaultOffSeeded";
const userDataDir = resolveUserDataDir(home, explicitHome);
const appStoragePath = path.join(userDataDir, "app_storage.json");
const activePortPath = path.join(userDataDir, "DevToolsActivePort");

const patchDir = path.join(home, ".gemini", "antigravity", "theme-patch");
const userDir = path.join(patchDir, "user");
const runtimeDir = path.join(home, ".gemini", "antigravity", "graphite");
const fontsRuntimeDir = path.join(runtimeDir, "fonts");
const daemonSource = path.join(repoRoot, "scripts", "daemon.mjs");
const daemonTarget = path.join(runtimeDir, "daemon.mjs");
const daemonPidFile = path.join(runtimeDir, "daemon.pid");
const launcherSource = path.join(repoRoot, "scripts", "launch-antigravity.mjs");
const launcherTarget = path.join(runtimeDir, "launch-antigravity.mjs");
const backupRoot = path.join(home, ".gemini", "antigravity", "theme-backups");
const markerFile = path.join(userDir, ".graphite.json");
const promptSource = path.join(repoRoot, promptRel);
const promptConfigDir = path.join(home, ".gemini", "config");
const promptTarget = path.join(promptConfigDir, "GEMINI.md");

const GF_COMMIT = "ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9";
const VARIABLE_FONT_SPECS = [
  {
    file: "InterVariable.ttf",
    family: "Inter",
    winRegName: "Inter Variable (TrueType)",
    platforms: ["win32", "darwin", "linux"],
    sha256: ["29160a80ff49ddcab2c97711247e08b1fab27a484a329ce8b813d820dc559031"],
    localNames: ["InterVariable.ttf", "Inter[opsz,wght].ttf"],
    urls: [
      `https://cdn.jsdelivr.net/gh/google/fonts@${GF_COMMIT}/ofl/inter/Inter%5Bopsz%2Cwght%5D.ttf`,
      `https://fastly.jsdelivr.net/gh/google/fonts@${GF_COMMIT}/ofl/inter/Inter%5Bopsz%2Cwght%5D.ttf`,
      `https://raw.githubusercontent.com/google/fonts/${GF_COMMIT}/ofl/inter/Inter%5Bopsz%2Cwght%5D.ttf`
    ]
  },
  {
    file: "GoogleSansCode-VF.ttf",
    family: "Google Sans Code",
    winRegName: "Google Sans Code (TrueType)",
    platforms: ["win32", "darwin", "linux"],
    sha256: ["c9649573afcd966f61096b1e9c3c3115e7b54315ca2adf9839c6f8b17d5f8e1f"],
    localNames: ["GoogleSansCode-VF.ttf", "GoogleSansCode[wght].ttf"],
    urls: [
      `https://cdn.jsdelivr.net/gh/google/fonts@${GF_COMMIT}/ofl/googlesanscode/GoogleSansCode%5Bwght%5D.ttf`,
      `https://fastly.jsdelivr.net/gh/google/fonts@${GF_COMMIT}/ofl/googlesanscode/GoogleSansCode%5Bwght%5D.ttf`,
      `https://raw.githubusercontent.com/google/fonts/${GF_COMMIT}/ofl/googlesanscode/GoogleSansCode%5Bwght%5D.ttf`
    ]
  },
  {
    file: "NotoSansSC-VF.ttf",
    family: "Noto Sans SC",
    winRegName: "Noto Sans SC (TrueType)",
    platforms: ["win32", "linux"],
    sha256: [
      "a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da",
      "763146584cf0710223441356b4395e279021b0806c196614377a7a0174ae074a"
    ],
    localNames: ["NotoSansSC-VF.ttf", "NotoSansSC[wght].ttf", "NotoSansCJKsc-VF.ttf"],
    urls: [
      `https://cdn.jsdelivr.net/gh/google/fonts@${GF_COMMIT}/ofl/notosanssc/NotoSansSC%5Bwght%5D.ttf`,
      `https://fastly.jsdelivr.net/gh/google/fonts@${GF_COMMIT}/ofl/notosanssc/NotoSansSC%5Bwght%5D.ttf`,
      `https://raw.githubusercontent.com/google/fonts/${GF_COMMIT}/ofl/notosanssc/NotoSansSC%5Bwght%5D.ttf`
    ]
  }
];
const OFL_NOTICE_TEXT = [
  "SIL Open Font License 1.1 (OFL-1.1) Font Attribution",
  "",
  "This directory caches unmodified upstream open-source variable fonts provisioned locally",
  "during installation for offline high-DPI & ClearType rendering parity:",
  "",
  "- Inter (Copyright 2020 The Inter Project Authors) - https://github.com/rsms/inter",
  "- Noto Sans SC (Copyright 2014-2024 Adobe / Google LLC) - https://github.com/googlefonts/noto-cjk",
  "- Google Sans Code (Copyright 2024 Google LLC) - https://github.com/googlefonts/googlesans-code",
  "",
  `Pinned upstream commit: google/fonts@${GF_COMMIT}`,
  "Full license text: https://openfontlicense.org/open-font-license-official-text/",
  ""
].join("\n");
const shouldProvisionFonts = !skipFonts && (!explicitHome || !!customFontDir);

if (withPrompt && !fs.existsSync(promptSource)) fail(MSG.badPromptFile(promptRel));
const installPrompt = withPrompt;

const nodeMajor = Number(process.versions.node.split(".")[0]);
if (nodeMajor < 22) fail(MSG.badNode(process.versions.node));

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupDir = path.join(backupRoot, `graphite-${stamp}`);
const managedFiles = ["custom.css", "custom.js", "i18n.zh-CN.json", "config.json"];

const readJson = (file, fallback) => {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
};

const recommended = readJson(path.join(repoRoot, "theme", "config.recommended.json"), null);
if (!recommended) fail(MSG.badRec);

const currentConfigPath = path.join(userDir, "config.json");
const currentConfig = readJson(currentConfigPath, {});
const resolvedUiLang =
  explicitUiLang ||
  (typeof currentConfig.uiLang === "string" && currentConfig.uiLang.trim() ? currentConfig.uiLang.trim() : recommended.uiLang || "auto");
const nextConfig = {
  ...currentConfig,
  ...(recommended.preset !== undefined ? { preset: recommended.preset } : {}),
  darkPreset: recommended.darkPreset,
  ...(recommended.metricsMode !== undefined ? { metricsMode: recommended.metricsMode } : {}),
  uiLang: resolvedUiLang,
  ...(recommended.themeVars !== undefined ? { themeVars: recommended.themeVars } : {}),
  darkThemeVars: recommended.darkThemeVars,
  modules: { ...(currentConfig.modules || {}), ...recommended.modules }
};

log(MSG.installing(pkg.version));
log(MSG.runtimeDir(runtimeDir));
log(MSG.userDir(userDir));
log(MSG.promptLine(installPrompt, promptTarget, promptRel));
log(MSG.backupDir(backupDir));

if (dryRun) {
  const existingAppStorage = fs.existsSync(appStoragePath) ? readJson(appStoragePath, null) : null;
  const willDisableSeasonal = !!(
    existingAppStorage &&
    typeof existingAppStorage === "object" &&
    !Array.isArray(existingAppStorage) &&
    existingAppStorage[SEASONAL_SEED_KEY] !== "1"
  );
  log(MSG.dryRun);
  log(
    JSON.stringify(
      {
        standaloneRuntime: true,
        runtimeTarget: daemonTarget,
        preset: nextConfig.preset,
        darkPreset: nextConfig.darkPreset,
        metricsMode: nextConfig.metricsMode,
        uiLang: nextConfig.uiLang,
        modules: nextConfig.modules,
        seasonalTouchesDefaultOff: true,
        appStorageWillUpdate: willDisableSeasonal,
        provisionFonts: !skipFonts,
        installPrompt,
        promptLang: installPrompt ? promptLang : null,
        promptSource: installPrompt ? promptRel : null,
        promptTarget: installPrompt ? promptTarget : null
      },
      null,
      2
    )
  );
  process.exit(0);
}

fs.mkdirSync(userDir, { recursive: true });
fs.mkdirSync(runtimeDir, { recursive: true });
fs.mkdirSync(backupDir, { recursive: true });

const backedUp = [];
for (const name of managedFiles) {
  const source = path.join(userDir, name);
  if (fs.existsSync(source)) {
    fs.copyFileSync(source, path.join(backupDir, name));
    backedUp.push(name);
  }
}

const hadPrompt = fs.existsSync(promptTarget);
if (installPrompt && hadPrompt) {
  fs.copyFileSync(promptTarget, path.join(backupDir, "GEMINI.md"));
}

let seasonalStorageTouched = false;
let hadSeasonalKey = false;
let prevSeasonalValue = null;
let hadSeasonalSeed = false;
let pendingAppStorage = null;
if (fs.existsSync(appStoragePath)) {
  const parsedStorage = readJson(appStoragePath, null);
  if (parsedStorage && typeof parsedStorage === "object" && !Array.isArray(parsedStorage)) {
    hadSeasonalKey = Object.prototype.hasOwnProperty.call(parsedStorage, SEASONAL_KEY);
    prevSeasonalValue = hadSeasonalKey ? parsedStorage[SEASONAL_KEY] : null;
    hadSeasonalSeed = Object.prototype.hasOwnProperty.call(parsedStorage, SEASONAL_SEED_KEY);
    if (parsedStorage[SEASONAL_SEED_KEY] !== "1") {
      seasonalStorageTouched = true;
      pendingAppStorage = {
        ...parsedStorage,
        [SEASONAL_KEY]: "false",
        [SEASONAL_SEED_KEY]: "1"
      };
    }
  }
}

const hasDaemonSource = fs.existsSync(daemonSource);
if (hasDaemonSource) {
  fs.copyFileSync(daemonSource, daemonTarget);
}
if (fs.existsSync(launcherSource)) {
  fs.copyFileSync(launcherSource, launcherTarget);
}

let hadLegacyWinStartup = false;
const patchedShortcuts = [];
const installedOsFonts = [];

const hasValidVariableTtfHeader = (buf) => {
  if (!Buffer.isBuffer(buf) || buf.length < 28) return false;
  const sig = buf.readUInt32BE(0);
  const isTtf = sig === 0x00010000 || sig === 0x4f54544f || sig === 0x74727565;
  if (!isTtf) return false;
  const numTables = buf.readUInt16BE(4);
  if (numTables < 1 || 12 + numTables * 16 > buf.length) return false;
  for (let i = 0; i < numTables; i++) {
    const tag = buf.toString("ascii", 12 + i * 16, 16 + i * 16);
    if (tag === "fvar") return true;
  }
  return false;
};

const isTrustedFontFile = (filePath, spec, allowAnyValidVf) => {
  try {
    if (!fs.existsSync(filePath)) return false;
    const buf = fs.readFileSync(filePath);
    if (!hasValidVariableTtfHeader(buf)) return false;
    if (allowAnyValidVf) return true;
    const digest = crypto.createHash("sha256").update(buf).digest("hex");
    return spec.sha256.includes(digest);
  } catch {
    return false;
  }
};

const detectLocalProxyUrl = () => {
  for (const k of ["HTTPS_PROXY", "https_proxy", "HTTP_PROXY", "http_proxy", "ALL_PROXY", "all_proxy"]) {
    const v = String(process.env[k] || "").trim();
    if (/^(?:https?|socks4a?|socks5h?):\/\/[^\s"'`;]+$/i.test(v)) return v;
  }
  try {
    const profPath = path.join(runtimeDir, "launch-profile.json");
    if (fs.existsSync(profPath)) {
      const prof = JSON.parse(fs.readFileSync(profPath, "utf8"));
      const pe = prof && prof.proxyEnv;
      if (pe && typeof pe === "object") {
        const u = pe.HTTPS_PROXY || pe.HTTP_PROXY || pe.ALL_PROXY || "";
        if (/^(?:https?|socks4a?|socks5h?):\/\/[^\s"'`;]+$/i.test(u)) return u;
      }
    }
  } catch {}
  if (process.platform === "win32") {
    try {
      const localAppData = process.env.LOCALAPPDATA || path.join(home, "AppData", "Local");
      const cmdPath = path.join(localAppData, "AntigravityProxyLauncher", "Start-Antigravity.cmd");
      if (fs.existsSync(cmdPath)) {
        const raw = fs.readFileSync(cmdPath, "utf8");
        const m = raw.match(/(?:HTTPS_PROXY|HTTP_PROXY)=([^\r\n"']+)/i) || raw.match(/--proxy-server=([^\s"']+)/i);
        if (m && m[1]) {
          let v = m[1].trim();
          if (/^[A-Za-z0-9.-]+:\d+$/.test(v)) v = `http://${v}`;
          if (/^(?:https?|socks4a?|socks5h?):\/\/[^\s"'`;]+$/i.test(v)) return v;
        }
      }
    } catch {}
  }
  return "";
};

const downloadVerifiedFont = async (spec, destPath) => {
  const curlBin = process.platform === "win32" ? "curl.exe" : "curl";
  const proxyUrl = detectLocalProxyUrl();
  const ua = `suzhe-graphite-installer/${pkg.version}`;
  const tmpPath = `${destPath}.tmp-${process.pid}`;
  const attempts = [];
  for (const url of spec.urls) {
    const isJsDelivr = /jsdelivr\.net/i.test(url);
    if (isJsDelivr) {
      attempts.push({ url, proxy: "" });
      if (proxyUrl) attempts.push({ url, proxy: proxyUrl });
    } else {
      if (proxyUrl) attempts.push({ url, proxy: proxyUrl });
      attempts.push({ url, proxy: "" });
    }
  }
  for (const att of attempts) {
    try {
      if (fs.existsSync(tmpPath)) fs.rmSync(tmpPath, { force: true });
      let curlTried = false;
      try {
        const argv = ["-fsSL", "--max-time", "90", "-H", `User-Agent: ${ua}`, "-o", tmpPath];
        if (att.proxy) argv.push("-x", att.proxy);
        argv.push(att.url);
        execFileSync(curlBin, argv, { stdio: ["ignore", "ignore", "pipe"] });
        curlTried = true;
      } catch (err) {
        if (err && err.code === "ENOENT") {
          curlTried = false;
        } else {
          continue;
        }
      }
      if (!curlTried) {
        const res = await fetch(att.url, {
          headers: { "User-Agent": ua },
          signal: AbortSignal.timeout(90000)
        });
        if (!res.ok) continue;
        fs.writeFileSync(tmpPath, Buffer.from(await res.arrayBuffer()));
      }
      if (isTrustedFontFile(tmpPath, spec, false)) {
        fs.renameSync(tmpPath, destPath);
        return true;
      }
    } catch {
    } finally {
      if (fs.existsSync(tmpPath)) {
        try {
          fs.rmSync(tmpPath, { force: true });
        } catch {}
      }
    }
  }
  return false;
};

const getSystemFontSearchDirs = () => {
  if (explicitHome) return [];
  if (process.platform === "win32") {
    const winDir = process.env.WINDIR || "C:\\Windows";
    const localAppData = process.env.LOCALAPPDATA || path.join(home, "AppData", "Local");
    return [
      path.join(winDir, "Fonts"),
      path.join(localAppData, "Microsoft", "Windows", "Fonts")
    ];
  }
  if (process.platform === "darwin") {
    return ["/Library/Fonts", path.join(home, "Library", "Fonts")];
  }
  return [
    path.join(home, ".local", "share", "fonts", "suzhe-graphite"),
    path.join(home, ".local", "share", "fonts"),
    "/usr/local/share/fonts",
    "/usr/share/fonts"
  ];
};

const registerOsPerUserFonts = (readySpecs) => {
  if (!readySpecs.length) return;
  if (process.platform === "win32") {
    if (explicitHome) return;
    const winDir = process.env.WINDIR || "C:\\Windows";
    const localAppData = process.env.LOCALAPPDATA || path.join(home, "AppData", "Local");
    const sysFontsDir = path.join(winDir, "Fonts");
    const userFontsDir = path.join(localAppData, "Microsoft", "Windows", "Fonts");
    try {
      fs.mkdirSync(userFontsDir, { recursive: true });
    } catch {
      return;
    }
    const toRegister = [];
    for (const spec of readySpecs) {
      const alreadyInOs = spec.localNames.some(
        (n) => fs.existsSync(path.join(sysFontsDir, n)) || fs.existsSync(path.join(userFontsDir, n))
      );
      if (alreadyInOs) continue;
      const src = path.join(fontsRuntimeDir, spec.file);
      const dst = path.join(userFontsDir, spec.file);
      try {
        fs.copyFileSync(src, dst);
        toRegister.push({ dst, regName: spec.winRegName });
      } catch {}
    }
    if (!toRegister.length) return;
    try {
      const ps = [
        "$items = ConvertFrom-Json $env:GRAPHITE_FONT_REG",
        "$regPath = 'HKCU:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts'",
        "if (-not (Test-Path -LiteralPath $regPath)) { New-Item -Path $regPath -Force | Out-Null }",
        "$sig = '[DllImport(\"gdi32.dll\", CharSet = CharSet.Unicode)] public static extern int AddFontResourceW(string lpFileName); [DllImport(\"user32.dll\", CharSet = CharSet.Unicode)] public static extern bool SendNotifyMessageW(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);'",
        "$native = Add-Type -MemberDefinition $sig -Name GraphiteFontApi -Namespace SuzheGraphite -PassThru",
        "$recorded = @()",
        "foreach ($it in $items) {",
        "  $had = $false",
        "  try { $null = Get-ItemPropertyValue -LiteralPath $regPath -Name $it.regName -ErrorAction Stop; $had = $true } catch {}",
        "  if (-not $had) { Set-ItemProperty -LiteralPath $regPath -Name $it.regName -Value $it.dst -Type String }",
        "  $null = $native::AddFontResourceW($it.dst)",
        "  $recorded += @{ path = $it.dst; winRegName = $(if ($had) { $null } else { $it.regName }) }",
        "}",
        "$null = $native::SendNotifyMessageW([IntPtr]0xffff, [uint32]0x001D, [IntPtr]::Zero, [IntPtr]::Zero)",
        "ConvertTo-Json -InputObject @($recorded) -Compress"
      ].join("\n");
      const out = execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], {
        env: { ...process.env, GRAPHITE_FONT_REG: JSON.stringify(toRegister) },
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        timeout: 12000
      }).trim();
      if (out) {
        const parsed = JSON.parse(out);
        if (Array.isArray(parsed)) {
          for (const rec of parsed) {
            if (rec && typeof rec.path === "string") {
              installedOsFonts.push({ path: rec.path, winRegName: rec.winRegName || null });
            }
          }
        }
      }
    } catch {
      for (const it of toRegister) installedOsFonts.push({ path: it.dst, winRegName: null });
    }
    return;
  }
  if (process.platform === "linux") {
    const targetDir = path.join(home, ".local", "share", "fonts", "suzhe-graphite");
    let added = false;
    try {
      fs.mkdirSync(targetDir, { recursive: true });
      for (const spec of readySpecs) {
        const dst = path.join(targetDir, spec.file);
        if (fs.existsSync(dst)) continue;
        fs.copyFileSync(path.join(fontsRuntimeDir, spec.file), dst);
        installedOsFonts.push({ path: dst, winRegName: null });
        added = true;
      }
      if (added && !explicitHome) {
        try {
          execFileSync("fc-cache", ["-f", targetDir], { stdio: "ignore", timeout: 5000 });
        } catch {}
      }
    } catch {}
    return;
  }
  if (process.platform === "darwin" && !explicitHome) {
    const userFontsDir = path.join(home, "Library", "Fonts");
    try {
      fs.mkdirSync(userFontsDir, { recursive: true });
      for (const spec of readySpecs) {
        const already = spec.localNames.some(
          (n) => fs.existsSync(path.join("/Library/Fonts", n)) || fs.existsSync(path.join(userFontsDir, n))
        );
        if (already) continue;
        const dst = path.join(userFontsDir, spec.file);
        fs.copyFileSync(path.join(fontsRuntimeDir, spec.file), dst);
        installedOsFonts.push({ path: dst, winRegName: null });
      }
    } catch {}
  }
};

const provisionVariableFonts = async () => {
  if (!shouldProvisionFonts) return { ready: [], skipped: true };
  fs.mkdirSync(fontsRuntimeDir, { recursive: true });
  try {
    fs.writeFileSync(path.join(fontsRuntimeDir, "OFL-1.1.txt"), OFL_NOTICE_TEXT, "utf8");
  } catch {}
  const activeSpecs = customFontDir
    ? VARIABLE_FONT_SPECS
    : VARIABLE_FONT_SPECS.filter((s) => s.platforms.includes(process.platform));
  const osDirs = getSystemFontSearchDirs();
  const ready = [];
  for (const spec of activeSpecs) {
    const destPath = path.join(fontsRuntimeDir, spec.file);
    if (isTrustedFontFile(destPath, spec, !!customFontDir)) {
      ready.push(spec);
      continue;
    }
    if (customFontDir) {
      let copied = false;
      for (const name of spec.localNames) {
        const cand = path.join(customFontDir, name);
        if (isTrustedFontFile(cand, spec, true)) {
          fs.copyFileSync(cand, destPath);
          copied = true;
          break;
        }
      }
      if (copied) ready.push(spec);
      continue;
    }
    let reused = false;
    for (const dir of osDirs) {
      for (const name of spec.localNames) {
        const cand = path.join(dir, name);
        if (isTrustedFontFile(cand, spec, false)) {
          try {
            fs.copyFileSync(cand, destPath);
            reused = true;
            break;
          } catch {}
        }
      }
      if (reused) break;
    }
    if (reused) {
      ready.push(spec);
      continue;
    }
    log(MSG.fontsFetching(spec.family));
    const ok = await downloadVerifiedFont(spec, destPath);
    if (ok) {
      ready.push(spec);
    } else {
      log(MSG.fontsWarn(spec.family));
    }
  }
  registerOsPerUserFonts(ready);
  if (ready.length > 0) {
    log(MSG.fontsLine(ready.map((s) => s.family).join(" / ")));
  }
  return { ready, skipped: false };
};

const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));

const waitForDaemonFontPort = async (timeoutMs = 1000) => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      if (fs.existsSync(daemonPidFile)) {
        const data = JSON.parse(fs.readFileSync(daemonPidFile, "utf8"));
        if (Number.isInteger(data && data.fontPort) && data.fontPort > 0) return data.fontPort;
      }
    } catch {}
    await sleepMs(60);
  }
  return 0;
};

const provisionHostRuntime = async (hasFonts) => {
  if (explicitHome || !hasDaemonSource) return { liveInjected: false };

  if (process.platform === "win32") {
    const roaming = process.env.APPDATA || path.join(home, "AppData", "Roaming");
    const startupDir = path.join(roaming, "Microsoft", "Windows", "Start Menu", "Programs", "Startup");
    const legacyVbs = path.join(startupDir, "AntigravityThemeDaemon.vbs");
    if (fs.existsSync(legacyVbs)) {
      try {
        fs.copyFileSync(legacyVbs, path.join(backupDir, "AntigravityThemeDaemon.vbs"));
        fs.rmSync(legacyVbs, { force: true });
        hadLegacyWinStartup = true;
      } catch {}
    }
    try {
      execFileSync(
        "powershell.exe",
        [
          "-NoProfile",
          "-NonInteractive",
          "-Command",
          "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { $_.CommandLine -like '*antigravity-font-daemon.mjs*' -or ($_.CommandLine -like '*theme-patch*daemon.mjs*' -and $_.CommandLine -notlike '*graphite*daemon.mjs*') } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"
        ],
        { stdio: "ignore" }
      );
    } catch {}

    if (fs.existsSync(startupDir)) {
      const vbsPath = path.join(startupDir, "SuzheGraphiteDaemon.vbs");
      const vbsBody = [
        'Set sh = CreateObject("WScript.Shell")',
        `sh.Run """${process.execPath}"" ""${daemonTarget}"" --keep-alive --quiet", 0, False`,
        ""
      ].join("\r\n");
      try {
        fs.writeFileSync(vbsPath, vbsBody, "utf8");
      } catch {}
    }
    if (fs.existsSync(launcherTarget)) {
      const restartCmdPath = path.join(runtimeDir, "Restart-Antigravity-Graphite.cmd");
      const restartCmdBody = [
        "@echo off",
        `"${process.execPath}" "${launcherTarget}" --restart`,
        ""
      ].join("\r\n");
      try {
        fs.writeFileSync(restartCmdPath, restartCmdBody, "utf8");
      } catch {}
    }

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
      const psShortcutScript = [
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
        "$changed = @()",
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
        "      $changed += @{ path = $lnkPath; prevArgs = '' }",
        "    } elseif ($s.TargetPath -and ($s.TargetPath -match '\\\\Antigravity\\.exe$')) {",
        "      $prev = [string]$s.Arguments",
        "      $next = $prev",
        "      if ($extraProxy -and ($next -notmatch '--proxy-server')) { $next = ($extraProxy + ' ' + $next).Trim() }",
        "      if ($next -notmatch '--remote-debugging-port') { $next = ($next + ' --remote-debugging-port=0 --remote-debugging-address=127.0.0.1').Trim() }",
        "      if ($next -ne $prev) {",
        "        $s.Arguments = $next",
        '        if (-not $s.IconLocation -or $s.IconLocation -eq ",0") { $s.IconLocation = "$($s.TargetPath),0" }',
        "        $s.Save()",
        "        $changed += @{ path = $lnkPath; prevArgs = $prev }",
        "      }",
        "    }",
        "  }",
        "}",
        "ConvertTo-Json -InputObject @($changed) -Compress"
      ].join("\n");
      const rawOut = execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", psShortcutScript], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"]
      }).trim();
      if (rawOut) {
        const parsed = JSON.parse(rawOut);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (item && typeof item.path === "string") {
              patchedShortcuts.push({ path: item.path, prevArgs: String(item.prevArgs || "") });
            }
          }
        }
      }
    } catch {}
  } else if (process.platform === "darwin") {
    try {
      execFileSync("pkill", ["-f", "antigravity-font-daemon.mjs"], { stdio: "ignore" });
    } catch {}
    try {
      execFileSync("pkill", ["-f", "theme-patch/core/daemon.mjs"], { stdio: "ignore" });
    } catch {}
    const launchAgentsDir = path.join(home, "Library", "LaunchAgents");
    const plistPath = path.join(launchAgentsDir, "ai.suzhe.graphite.plist");
    const launcherCmd = path.join(runtimeDir, "Launch Antigravity.command");
    try {
      fs.mkdirSync(launchAgentsDir, { recursive: true });
      const plist = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
        '<plist version="1.0">',
        "<dict>",
        "  <key>Label</key>",
        "  <string>ai.suzhe.graphite</string>",
        "  <key>ProgramArguments</key>",
        "  <array>",
        `    <string>${process.execPath}</string>`,
        `    <string>${daemonTarget}</string>`,
        "    <string>--keep-alive</string>",
        "    <string>--quiet</string>",
        "  </array>",
        "  <key>RunAtLoad</key>",
        "  <true/>",
        "  <key>KeepAlive</key>",
        "  <true/>",
        "</dict>",
        "</plist>",
        ""
      ].join("\n");
      fs.writeFileSync(plistPath, plist, "utf8");
      fs.writeFileSync(
        launcherCmd,
        '#!/bin/sh\nexec open -a "Antigravity" --args --remote-debugging-port=0 --remote-debugging-address=127.0.0.1 "$@"\n',
        { mode: 0o755 }
      );
      try {
        execFileSync("launchctl", ["unload", plistPath], { stdio: "ignore" });
      } catch {}
      try {
        execFileSync("launchctl", ["load", plistPath], { stdio: "ignore" });
      } catch {}
    } catch {}
  } else {
    try {
      execFileSync("pkill", ["-f", "antigravity-font-daemon.mjs"], { stdio: "ignore" });
    } catch {}
    try {
      execFileSync("pkill", ["-f", "theme-patch/core/daemon.mjs"], { stdio: "ignore" });
    } catch {}
    const autostartDir = path.join(
      process.env.XDG_CONFIG_HOME || path.join(home, ".config"),
      "autostart"
    );
    const desktopPath = path.join(autostartDir, "suzhe-graphite.desktop");
    const launcherSh = path.join(runtimeDir, "launch-antigravity.sh");
    try {
      fs.mkdirSync(autostartDir, { recursive: true });
      const desktopBody = [
        "[Desktop Entry]",
        "Type=Application",
        "Name=Suzhe Graphite Loader",
        `Exec="${process.execPath}" "${daemonTarget}" --keep-alive --quiet`,
        "X-GNOME-Autostart-enabled=true",
        "NoDisplay=true",
        ""
      ].join("\n");
      fs.writeFileSync(desktopPath, desktopBody, "utf8");
      fs.writeFileSync(
        launcherSh,
        '#!/bin/sh\nexec antigravity --remote-debugging-port=0 --remote-debugging-address=127.0.0.1 "$@"\n',
        { mode: 0o755 }
      );
    } catch {}
  }

  let daemonStarted = false;
  if (process.platform === "win32") {
    const roaming = process.env.APPDATA || path.join(home, "AppData", "Roaming");
    const vbsPath = path.join(roaming, "Microsoft", "Windows", "Start Menu", "Programs", "Startup", "SuzheGraphiteDaemon.vbs");
    if (fs.existsSync(vbsPath)) {
      try {
        execFileSync(
          "powershell.exe",
          [
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            "Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = ('wscript.exe \"' + $env:GRAPHITE_VBS + '\"') } | Out-Null"
          ],
          { env: { ...process.env, GRAPHITE_VBS: vbsPath }, stdio: "ignore" }
        );
        daemonStarted = true;
      } catch {}
    }
  } else if (process.platform === "darwin") {
    const plistPath = path.join(home, "Library", "LaunchAgents", "ai.suzhe.graphite.plist");
    if (fs.existsSync(plistPath)) daemonStarted = true;
  }
  if (!daemonStarted) {
    try {
      const child = spawn(process.execPath, [daemonTarget, "--keep-alive", "--quiet"], {
        detached: true,
        stdio: "ignore",
        windowsHide: true
      });
      child.unref();
    } catch {}
  }

  if (hasFonts) {
    await waitForDaemonFontPort(1000);
  }
  let liveInjected = false;
  if (fs.existsSync(activePortPath)) {
    try {
      const out = execFileSync(process.execPath, [daemonTarget, "--once"], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        timeout: 12000
      });
      liveInjected = /connected=true,\s*pages=[1-9]/.test(out);
    } catch {}
  }
  return { liveInjected };
};

fs.copyFileSync(path.join(repoRoot, "theme", "custom.css"), path.join(userDir, "custom.css"));
fs.copyFileSync(path.join(repoRoot, "theme", "custom.js"), path.join(userDir, "custom.js"));
const i18nZhSrc = path.join(repoRoot, "theme", "i18n.zh-CN.json");
if (fs.existsSync(i18nZhSrc)) {
  fs.copyFileSync(i18nZhSrc, path.join(userDir, "i18n.zh-CN.json"));
}
fs.writeFileSync(currentConfigPath, JSON.stringify(nextConfig, null, 2) + "\n");

if (pendingAppStorage) {
  try {
    const tmpStorage = `${appStoragePath}.graphite-${process.pid}.tmp`;
    fs.writeFileSync(tmpStorage, JSON.stringify(pendingAppStorage, null, 2));
    fs.renameSync(tmpStorage, appStoragePath);
  } catch {}
}

if (installPrompt) {
  fs.mkdirSync(promptConfigDir, { recursive: true });
  fs.copyFileSync(promptSource, promptTarget);
}

const fontResult = await provisionVariableFonts();
const { liveInjected } = await provisionHostRuntime(fontResult.ready.length > 0);

fs.writeFileSync(
  path.join(backupDir, "manifest.json"),
  JSON.stringify(
    {
      tool: "suzhe-graphite",
      version: pkg.version,
      createdAt: new Date().toISOString(),
      files: backedUp,
      runtimeInstalled: hasDaemonSource,
      hadLegacyWinStartup,
      patchedShortcuts,
      installedOsFonts,
      promptInstalled: installPrompt,
      promptLang: installPrompt ? promptLang : null,
      hadPrompt,
      seasonalStorageTouched,
      hadSeasonalKey,
      prevSeasonalValue,
      hadSeasonalSeed
    },
    null,
    2
  ) + "\n"
);

fs.writeFileSync(
  markerFile,
  JSON.stringify(
    {
      version: pkg.version,
      standaloneRuntime: hasDaemonSource,
      installedAt: new Date().toISOString(),
      backup: backupDir
    },
    null,
    2
  ) + "\n"
);

log(explicitHome ? MSG.doneSandbox : liveInjected ? MSG.doneLive : MSG.doneFirstBoot);
log(MSG.next);
log(MSG.s1);
log(MSG.s2);
log(MSG.s3);
if (!installPrompt) log(MSG.s4Opt);
const homeSuffix = home !== os.homedir() ? ` --home "${home}"` : "";
log(MSG.rollback(installPrompt ? 4 : 5, homeSuffix));
