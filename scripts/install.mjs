#!/usr/bin/env node
import { execFileSync, spawn } from "node:child_process";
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
      badNode: (ver) => `需要 Node.js 22 或更高版本（当前检测到 ${ver}）。`,
      badRec: "theme/config.recommended.json 缺失或 JSON 格式无效。",
      badPromptFile: (rel) => `配套提示词文件缺失: ${rel}`,
      installing: (ver) => `[graphite] 正在安装 Graphite ${ver}（内置自研零依赖热注入引擎）`,
      runtimeDir: (dir) => `[graphite] 自研守护进程目录: ${dir}`,
      userDir: (dir) => `[graphite] 主题扩展目录: ${dir}`,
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
      s2: "  2. 界面语言默认跟随 Antigravity 原生设置（右侧用量栏底部按钮可单独切换用量栏语言）。",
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
      badNode: (ver) => `Node.js 22 or newer is required (found ${ver}).`,
      badRec: "theme/config.recommended.json is missing or invalid.",
      badPromptFile: (rel) => `Companion prompt file is missing: ${rel}`,
      installing: (ver) => `[graphite] Installing Graphite ${ver} (standalone zero-dependency CDP runtime)`,
      runtimeDir: (dir) => `[graphite] Standalone runtime folder: ${dir}`,
      userDir: (dir) => `[graphite] Theme user folder: ${dir}`,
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
      s2: "  2. UI language follows Antigravity's native language setting (the usage rail footer toggle changes only the rail).",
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
const daemonSource = path.join(repoRoot, "scripts", "daemon.mjs");
const daemonTarget = path.join(runtimeDir, "daemon.mjs");
const launcherSource = path.join(repoRoot, "scripts", "launch-antigravity.mjs");
const launcherTarget = path.join(runtimeDir, "launch-antigravity.mjs");
const backupRoot = path.join(home, ".gemini", "antigravity", "theme-backups");
const markerFile = path.join(userDir, ".graphite.json");
const promptSource = path.join(repoRoot, promptRel);
const promptConfigDir = path.join(home, ".gemini", "config");
const promptTarget = path.join(promptConfigDir, "GEMINI.md");

if (withPrompt && !fs.existsSync(promptSource)) fail(MSG.badPromptFile(promptRel));
const installPrompt = withPrompt;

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

const provisionHostRuntime = () => {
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
          "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { $_.CommandLine -like '*antigravity-font-daemon.mjs*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"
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

  let liveInjected = false;
  if (fs.existsSync(activePortPath)) {
    try {
      const out = execFileSync(process.execPath, [daemonTarget, "--once"], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        timeout: 8000
      });
      liveInjected = /connected=true,\s*pages=[1-9]/.test(out);
    } catch {}
  }
  return { liveInjected };
};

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

const { liveInjected } = provisionHostRuntime();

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
