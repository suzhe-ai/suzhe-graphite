#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};

const homeOptVal = option("--home");
const home = path.resolve(homeOptVal || os.homedir());
const explicitHome = homeOptVal !== undefined;
const userDir = path.join(home, ".gemini", "antigravity", "theme-patch", "user");
const runtimeDir = path.join(home, ".gemini", "antigravity", "graphite");
const daemonPath = path.join(runtimeDir, "daemon.mjs");
const pidFile = path.join(runtimeDir, "daemon.pid");
const promptTarget = path.join(home, ".gemini", "config", "GEMINI.md");
const markerFile = path.join(userDir, ".graphite.json");
const managedFiles = ["custom.css", "custom.js", "i18n.zh-CN.json", "config.json"];
const SEASONAL_KEY = "jetski.seasonalTouches.enabled";
const SEASONAL_SEED_KEY = "graphite.seasonalTouches.defaultOffSeeded";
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
const appStoragePath = resolveAppStoragePath(home, explicitHome);

const fail = (message) => {
  console.error(`\n[graphite] ${message}\n`);
  process.exit(1);
};

let backupDir = option("--backup");
if (!backupDir) {
  try {
    backupDir = JSON.parse(fs.readFileSync(markerFile, "utf8")).backup;
  } catch {
    fail("Graphite does not look installed (no .graphite.json marker). Pass --backup <folder> to restore a specific backup.");
  }
}
if (!backupDir || !fs.existsSync(backupDir)) fail(`Backup folder not found: ${backupDir}`);

let manifest = { files: [] };
try {
  manifest = JSON.parse(fs.readFileSync(path.join(backupDir, "manifest.json"), "utf8"));
} catch {}

if (!explicitHome) {
  if (fs.existsSync(pidFile)) {
    try {
      const pidData = JSON.parse(fs.readFileSync(pidFile, "utf8"));
      const pid = Number(pidData && pidData.pid);
      if (Number.isInteger(pid) && pid > 0) process.kill(pid, "SIGTERM");
    } catch {}
  }
  if (fs.existsSync(daemonPath)) {
    try {
      execFileSync(process.execPath, [daemonPath, "--cleanup", "--quiet"], {
        stdio: "ignore",
        timeout: 6000
      });
    } catch {}
  }
  if (process.platform === "win32") {
    const roaming = process.env.APPDATA || path.join(home, "AppData", "Roaming");
    const startupDir = path.join(roaming, "Microsoft", "Windows", "Start Menu", "Programs", "Startup");
    const vbsPath = path.join(startupDir, "SuzheGraphiteDaemon.vbs");
    if (fs.existsSync(vbsPath)) {
      try {
        fs.rmSync(vbsPath, { force: true });
      } catch {}
    }
    const savedLegacyVbs = path.join(backupDir, "AntigravityThemeDaemon.vbs");
    if (manifest.hadLegacyWinStartup && fs.existsSync(savedLegacyVbs) && fs.existsSync(startupDir)) {
      try {
        fs.copyFileSync(savedLegacyVbs, path.join(startupDir, "AntigravityThemeDaemon.vbs"));
      } catch {}
    }
    if (Array.isArray(manifest.patchedShortcuts) && manifest.patchedShortcuts.length > 0) {
      for (const item of manifest.patchedShortcuts) {
        if (!item || typeof item.path !== "string" || !fs.existsSync(item.path)) continue;
        try {
          execFileSync(
            "powershell.exe",
            [
              "-NoProfile",
              "-NonInteractive",
              "-Command",
              "$sh = New-Object -ComObject WScript.Shell; $s = $sh.CreateShortcut($env:GRAPHITE_LNK); $s.Arguments = [string]$env:GRAPHITE_ARGS; $s.Save()"
            ],
            {
              env: { ...process.env, GRAPHITE_LNK: item.path, GRAPHITE_ARGS: String(item.prevArgs || "") },
              stdio: "ignore"
            }
          );
        } catch {}
      }
    }
  } else if (process.platform === "darwin") {
    const plistPath = path.join(home, "Library", "LaunchAgents", "ai.suzhe.graphite.plist");
    if (fs.existsSync(plistPath)) {
      try {
        execFileSync("launchctl", ["unload", plistPath], { stdio: "ignore" });
      } catch {}
      try {
        fs.rmSync(plistPath, { force: true });
      } catch {}
    }
  } else {
    const autostartPath = path.join(
      process.env.XDG_CONFIG_HOME || path.join(home, ".config"),
      "autostart",
      "suzhe-graphite.desktop"
    );
    if (fs.existsSync(autostartPath)) {
      try {
        fs.rmSync(autostartPath, { force: true });
      } catch {}
    }
  }
}

if (fs.existsSync(runtimeDir)) {
  try {
    fs.rmSync(runtimeDir, { recursive: true, force: true });
  } catch {}
}

if (Array.isArray(manifest.installedOsFonts) && manifest.installedOsFonts.length > 0) {
  const winRemoved = [];
  for (const item of manifest.installedOsFonts) {
    if (!item || typeof item.path !== "string") continue;
    if (process.platform === "win32" && !explicitHome) {
      winRemoved.push({ path: item.path, regName: item.winRegName || null });
    } else if (fs.existsSync(item.path)) {
      try {
        fs.rmSync(item.path, { force: true });
      } catch {}
    }
  }
  if (winRemoved.length > 0) {
    try {
      const ps = [
        "$items = ConvertFrom-Json $env:GRAPHITE_FONT_REM",
        "$regPath = 'HKCU:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts'",
        "$sig = '[DllImport(\"gdi32.dll\", CharSet = CharSet.Unicode)] public static extern bool RemoveFontResourceW(string lpFileName); [DllImport(\"user32.dll\", CharSet = CharSet.Unicode)] public static extern bool SendNotifyMessageW(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);'",
        "$native = Add-Type -MemberDefinition $sig -Name GraphiteFontRemApi -Namespace SuzheGraphite -PassThru",
        "foreach ($it in $items) {",
        "  if ($it.path) { $null = $native::RemoveFontResourceW($it.path) }",
        "  if ($it.regName) { Remove-ItemProperty -LiteralPath $regPath -Name $it.regName -ErrorAction SilentlyContinue }",
        "  if ($it.path -and (Test-Path -LiteralPath $it.path)) { Remove-Item -LiteralPath $it.path -Force -ErrorAction SilentlyContinue }",
        "}",
        "$null = $native::SendNotifyMessageW([IntPtr]0xffff, [uint32]0x001D, [IntPtr]::Zero, [IntPtr]::Zero)"
      ].join("\n");
      execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], {
        env: { ...process.env, GRAPHITE_FONT_REM: JSON.stringify(winRemoved) },
        stdio: "ignore",
        timeout: 10000
      });
    } catch {}
  }
  if (process.platform === "linux") {
    const linuxFontDir = path.join(home, ".local", "share", "fonts", "suzhe-graphite");
    try {
      if (fs.existsSync(linuxFontDir) && fs.readdirSync(linuxFontDir).length === 0) {
        fs.rmdirSync(linuxFontDir);
      }
      if (!explicitHome) execFileSync("fc-cache", ["-f"], { stdio: "ignore", timeout: 5000 });
    } catch {}
  }
}

for (const name of managedFiles) {
  const target = path.join(userDir, name);
  const saved = path.join(backupDir, name);
  if (fs.existsSync(saved)) {
    fs.mkdirSync(userDir, { recursive: true });
    fs.copyFileSync(saved, target);
    console.log(`[graphite] Restored ${name}`);
  } else if (!manifest.files.includes(name) && !(name === "config.json" && manifest.files.length > 0) && fs.existsSync(target)) {
    if (name === "config.json" && !("runtimeInstalled" in manifest)) continue;
    fs.rmSync(target);
    console.log(`[graphite] Removed ${name} (it did not exist before Graphite was installed)`);
  }
}

if (manifest.promptInstalled === true) {
  const savedPrompt = path.join(backupDir, "GEMINI.md");
  if (fs.existsSync(savedPrompt)) {
    fs.mkdirSync(path.dirname(promptTarget), { recursive: true });
    fs.copyFileSync(savedPrompt, promptTarget);
    console.log("[graphite] Restored GEMINI.md");
  } else if (!manifest.hadPrompt && fs.existsSync(promptTarget)) {
    fs.rmSync(promptTarget);
    console.log("[graphite] Removed GEMINI.md (it did not exist before Graphite was installed)");
  }
}

if (fs.existsSync(appStoragePath) && (manifest.seasonalStorageTouched === true || !("seasonalStorageTouched" in manifest))) {
  try {
    const parsed = JSON.parse(fs.readFileSync(appStoragePath, "utf8"));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      let changed = false;
      if (!manifest.hadSeasonalSeed && Object.prototype.hasOwnProperty.call(parsed, SEASONAL_SEED_KEY)) {
        delete parsed[SEASONAL_SEED_KEY];
        changed = true;
      }
      if (manifest.seasonalStorageTouched === true) {
        if (manifest.hadSeasonalKey) {
          parsed[SEASONAL_KEY] = manifest.prevSeasonalValue;
        } else {
          delete parsed[SEASONAL_KEY];
        }
        changed = true;
      }
      if (changed) {
        const tmpStorage = `${appStoragePath}.graphite-${process.pid}.tmp`;
        fs.writeFileSync(tmpStorage, JSON.stringify(parsed, null, 2));
        fs.renameSync(tmpStorage, appStoragePath);
      }
    }
  } catch {}
}

if (fs.existsSync(markerFile)) fs.rmSync(markerFile);
console.log(`[graphite] Restored from ${backupDir}.`);
