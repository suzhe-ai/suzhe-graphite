#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};

if (flag("--help") || flag("-h")) {
  console.log(
    [
      "Usage: node scripts/install.mjs [options]",
      "",
      "Options:",
      "  --with-prompt   Also install prompts/GEMINI.md to ~/.gemini/config/GEMINI.md (backs up existing file)",
      "  --skip-prompt   Explicitly skip GEMINI.md installation (default behaviour)",
      "  --dry-run       Preview merged config and target paths without writing any files",
      "  --home <dir>    Target a custom home directory (useful for testing)",
      "  -h, --help      Show this help message"
    ].join("\n")
  );
  process.exit(0);
}

const home = path.resolve(option("--home") || os.homedir());
const dryRun = flag("--dry-run");
const withPrompt = flag("--with-prompt") && !flag("--skip-prompt");
const repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));

const patchDir = path.join(home, ".gemini", "antigravity", "theme-patch");
const userDir = path.join(patchDir, "user");
const backupRoot = path.join(home, ".gemini", "antigravity", "theme-backups");
const markerFile = path.join(userDir, ".graphite.json");
const promptSource = path.join(repoRoot, "prompts", "GEMINI.md");
const promptConfigDir = path.join(home, ".gemini", "config");
const promptTarget = path.join(promptConfigDir, "GEMINI.md");
const installPrompt = withPrompt && fs.existsSync(promptSource);

const log = (message) => console.log(message);
const fail = (message) => {
  console.error(`\n[graphite] ${message}\n`);
  process.exit(1);
};

if (!fs.existsSync(path.join(patchDir, "core"))) {
  fail(
    [
      "The chuanban Antigravity theme patch was not found.",
      `Expected it at: ${patchDir}`,
      "Install it first: https://github.com/Anarcadia/chuanban-antigravity-theme-patch",
      "Then run this installer again."
    ].join("\n")
  );
}

const nodeMajor = Number(process.versions.node.split(".")[0]);
if (nodeMajor < 22) fail(`Node.js 22 or newer is required (found ${process.versions.node}).`);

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
if (!recommended) fail("theme/config.recommended.json is missing or invalid.");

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

log(`[graphite] Installing Graphite ${pkg.version}`);
log(`[graphite] Theme patch user folder: ${userDir}`);
log(`[graphite] Global prompt: ${installPrompt ? promptTarget : "not touched (pass --with-prompt to install prompts/GEMINI.md)"}`);
log(`[graphite] Backup folder: ${backupDir}`);

if (dryRun) {
  log("[graphite] Dry run: no files were changed.");
  log(
    JSON.stringify(
      {
        preset: nextConfig.preset,
        darkPreset: nextConfig.darkPreset,
        metricsMode: nextConfig.metricsMode,
        modules: nextConfig.modules,
        installPrompt,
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

fs.writeFileSync(
  path.join(backupDir, "manifest.json"),
  JSON.stringify(
    {
      tool: "suzhe-graphite",
      version: pkg.version,
      createdAt: new Date().toISOString(),
      files: backedUp,
      promptInstalled: installPrompt,
      hadPrompt
    },
    null,
    2
  ) + "\n"
);

fs.copyFileSync(path.join(repoRoot, "theme", "custom.css"), path.join(userDir, "custom.css"));
fs.copyFileSync(path.join(repoRoot, "theme", "custom.js"), path.join(userDir, "custom.js"));
fs.writeFileSync(currentConfigPath, JSON.stringify(nextConfig, null, 2) + "\n");

if (installPrompt) {
  fs.mkdirSync(promptConfigDir, { recursive: true });
  fs.copyFileSync(promptSource, promptTarget);
}

fs.writeFileSync(
  markerFile,
  JSON.stringify({ version: pkg.version, installedAt: new Date().toISOString(), backup: backupDir }, null, 2) + "\n"
);

log("[graphite] Done. The theme patch reloads user files within a few seconds; no restart needed.");
log("[graphite] Next steps:");
log("  1. In Antigravity: Settings > Appearance, choose Dark and turn off Follow System (Light is also styled).");
log("  2. Optional (exact 1080p proportions): drag the left sidebar to ~268px wide.");
log("  3. Right-side usage rail toggle: Ctrl+Shift+U (or the chart icon in the top-right bar).");
if (!installPrompt) {
  log("  4. Optional: re-run with --with-prompt to also install our companion prompts/GEMINI.md (backs up yours first).");
}
log(`  ${installPrompt ? "4" : "5"}. To roll back at any time: node scripts/uninstall.mjs${home !== os.homedir() ? ` --home "${home}"` : ""}`);
