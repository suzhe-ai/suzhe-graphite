#!/usr/bin/env node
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
        "  --lang <en|zh>          设置安装器命令行输出语言（默认: en）",
        "  --dry-run               演练模式：仅预览合并配置与目标路径，零磁盘写入",
        "  --home <dir>            指定自定义用户主目录（用于沙箱测试）",
        "  -h, --help              显示此帮助信息"
      ].join("\n"),
      badHome: "缺少 --home 参数值（请提供目标目录路径）。",
      badPromptLang: "--prompt-lang 参数无效或缺失（仅支持: zh | en）。",
      noCore: (dir) =>
        [
          "未检测到上游 chuanban Antigravity 主题补丁。",
          `期望路径: ${dir}`,
          "请先安装上游补丁: https://github.com/Anarcadia/chuanban-antigravity-theme-patch",
          "安装完成后重新运行本脚本。"
        ].join("\n"),
      badNode: (ver) => `需要 Node.js 22 或更高版本（当前检测到 ${ver}）。`,
      badRec: "theme/config.recommended.json 缺失或 JSON 格式无效。",
      badPromptFile: (rel) => `配套提示词文件缺失: ${rel}`,
      installing: (ver) => `[graphite] 正在安装 Graphite ${ver}`,
      userDir: (dir) => `[graphite] 主题补丁用户目录: ${dir}`,
      promptLine: (ok, target, rel) =>
        `[graphite] 全局提示词: ${ok ? `${target}（来源 ${rel}）` : "未改动（如需安装请追加 --with-prompt）"}`,
      backupDir: (dir) => `[graphite] 备份目录: ${dir}`,
      dryRun: "[graphite] 演练模式：未写入任何文件。",
      done: "[graphite] 安装完成。上游补丁会在 2–3 秒内自动热重载，无需重启。",
      next: "[graphite] 后续提示:",
      s1: "  1. 在 Antigravity 打开「设置 > 外观」，选择深色主题并关闭「跟随系统」（也完整适配浅色）。",
      s2: "  2. 界面语言默认跟随 Antigravity 原生设置（右侧用量栏底部按钮仅切换用量栏语言；如需上游汉化补丁，可在 user/config.json 手动开启 modules.i18n: true）。",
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
        "  --lang <en|zh>          Installer CLI output language (default: en)",
        "  --dry-run               Preview merged config and target paths without writing any files",
        "  --home <dir>            Target a custom home directory (useful for testing)",
        "  -h, --help              Show this help message"
      ].join("\n"),
      badHome: "Missing value for --home (expected a directory path).",
      badPromptLang: "Invalid or missing value for --prompt-lang (expected: zh | en).",
      noCore: (dir) =>
        [
          "The chuanban Antigravity theme patch was not found.",
          `Expected it at: ${dir}`,
          "Install it first: https://github.com/Anarcadia/chuanban-antigravity-theme-patch",
          "Then run this installer again."
        ].join("\n"),
      badNode: (ver) => `Node.js 22 or newer is required (found ${ver}).`,
      badRec: "theme/config.recommended.json is missing or invalid.",
      badPromptFile: (rel) => `Companion prompt file is missing: ${rel}`,
      installing: (ver) => `[graphite] Installing Graphite ${ver}`,
      userDir: (dir) => `[graphite] Theme patch user folder: ${dir}`,
      promptLine: (ok, target, rel) =>
        `[graphite] Global prompt: ${ok ? `${target} (from ${rel})` : "not touched (pass --with-prompt to install companion prompt)"}`,
      backupDir: (dir) => `[graphite] Backup folder: ${dir}`,
      dryRun: "[graphite] Dry run: no files were changed.",
      done: "[graphite] Done. The theme patch reloads user files within a few seconds; no restart needed.",
      next: "[graphite] Next steps:",
      s1: "  1. In Antigravity: Settings > Appearance, choose Dark and turn off Follow System (Light is also styled).",
      s2: "  2. UI language follows Antigravity's native language setting (the usage rail footer toggle changes only the rail; set modules.i18n: true in user/config.json only if you want upstream's optional zh-CN patch).",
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

const promptLangOpt = readOption("--prompt-lang");
const rawPromptLang = (promptLangOpt.value || "zh").toLowerCase();
if (promptLangOpt.missing || !["zh", "zh-cn", "en"].includes(rawPromptLang)) {
  fail(MSG.badPromptLang);
}
const promptLang = rawPromptLang === "en" ? "en" : "zh";
const promptRel = promptLang === "en" ? "prompts/GEMINI.en.md" : "prompts/GEMINI.md";

const home = path.resolve(homeOpt.value || os.homedir());
const explicitHome = homeOpt.present;
const dryRun = flag("--dry-run");
const withPrompt = flag("--with-prompt") && !flag("--skip-prompt");
const repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));

const resolveAppStoragePath = (homeDir, useExplicitHome) => {
  if (process.platform === "win32") {
    const roaming = !useExplicitHome && process.env.APPDATA ? process.env.APPDATA : path.join(homeDir, "AppData", "Roaming");
    return path.join(roaming, "Antigravity", "app_storage.json");
  }
  if (process.platform === "darwin") {
    return path.join(homeDir, "Library", "Application Support", "Antigravity", "app_storage.json");
  }
  const cfgRoot = !useExplicitHome && process.env.XDG_CONFIG_HOME ? process.env.XDG_CONFIG_HOME : path.join(homeDir, ".config");
  return path.join(cfgRoot, "Antigravity", "app_storage.json");
};
const SEASONAL_KEY = "jetski.seasonalTouches.enabled";
const SEASONAL_SEED_KEY = "graphite.seasonalTouches.defaultOffSeeded";
const appStoragePath = resolveAppStoragePath(home, explicitHome);

const patchDir = path.join(home, ".gemini", "antigravity", "theme-patch");
const userDir = path.join(patchDir, "user");
const backupRoot = path.join(home, ".gemini", "antigravity", "theme-backups");
const markerFile = path.join(userDir, ".graphite.json");
const promptSource = path.join(repoRoot, promptRel);
const promptConfigDir = path.join(home, ".gemini", "config");
const promptTarget = path.join(promptConfigDir, "GEMINI.md");

if (withPrompt && !fs.existsSync(promptSource)) fail(MSG.badPromptFile(promptRel));
const installPrompt = withPrompt;

if (!fs.existsSync(path.join(patchDir, "core"))) {
  fail(MSG.noCore(patchDir));
}

const nodeMajor = Number(process.versions.node.split(".")[0]);
if (nodeMajor < 22) fail(MSG.badNode(process.versions.node));

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupDir = path.join(backupRoot, `graphite-${stamp}`);
const managedFiles = ["custom.css", "custom.js", "config.json"];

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
const nextConfig = {
  ...currentConfig,
  ...(recommended.preset !== undefined ? { preset: recommended.preset } : {}),
  darkPreset: recommended.darkPreset,
  ...(recommended.metricsMode !== undefined ? { metricsMode: recommended.metricsMode } : {}),
  ...(recommended.themeVars !== undefined ? { themeVars: recommended.themeVars } : {}),
  darkThemeVars: recommended.darkThemeVars,
  modules: { ...(currentConfig.modules || {}), ...recommended.modules }
};

log(MSG.installing(pkg.version));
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
        preset: nextConfig.preset,
        darkPreset: nextConfig.darkPreset,
        metricsMode: nextConfig.metricsMode,
        modules: nextConfig.modules,
        seasonalTouchesDefaultOff: true,
        appStorageWillUpdate: willDisableSeasonal,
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

fs.writeFileSync(
  path.join(backupDir, "manifest.json"),
  JSON.stringify(
    {
      tool: "suzhe-graphite",
      version: pkg.version,
      createdAt: new Date().toISOString(),
      files: backedUp,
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

fs.copyFileSync(path.join(repoRoot, "theme", "custom.css"), path.join(userDir, "custom.css"));
fs.copyFileSync(path.join(repoRoot, "theme", "custom.js"), path.join(userDir, "custom.js"));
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

fs.writeFileSync(
  markerFile,
  JSON.stringify({ version: pkg.version, installedAt: new Date().toISOString(), backup: backupDir }, null, 2) + "\n"
);

log(MSG.done);
log(MSG.next);
log(MSG.s1);
log(MSG.s2);
log(MSG.s3);
if (!installPrompt) log(MSG.s4Opt);
const homeSuffix = home !== os.homedir() ? ` --home "${home}"` : "";
log(MSG.rollback(installPrompt ? 4 : 5, homeSuffix));
