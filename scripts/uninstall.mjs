#!/usr/bin/env node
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
const promptTarget = path.join(home, ".gemini", "config", "GEMINI.md");
const markerFile = path.join(userDir, ".graphite.json");
const managedFiles = ["custom.css", "custom.js", "config.json"];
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

for (const name of managedFiles) {
  const target = path.join(userDir, name);
  const saved = path.join(backupDir, name);
  if (fs.existsSync(saved)) {
    fs.copyFileSync(saved, target);
    console.log(`[graphite] Restored ${name}`);
  } else if (!manifest.files.includes(name) && name !== "config.json" && fs.existsSync(target)) {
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
console.log(`[graphite] Restored from ${backupDir}. The theme patch reloads within a few seconds.`);
