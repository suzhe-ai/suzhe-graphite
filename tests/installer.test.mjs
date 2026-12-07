import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const installScript = path.join(repoRoot, "scripts", "install.mjs");
const uninstallScript = path.join(repoRoot, "scripts", "uninstall.mjs");
const buildScript = path.join(repoRoot, "scripts", "build.mjs");
const lintScript = path.join(repoRoot, "scripts", "lint.mjs");

const withSandbox = (fn) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "suzhe-graphite-test-"));
  const patchDir = path.join(dir, ".gemini", "antigravity", "theme-patch");
  const userDir = path.join(patchDir, "user");
  const coreDir = path.join(patchDir, "core");
  const promptDir = path.join(dir, ".gemini", "config");
  fs.mkdirSync(coreDir, { recursive: true });
  fs.mkdirSync(userDir, { recursive: true });
  try {
    fn({ home: dir, patchDir, userDir, coreDir, promptDir, promptPath: path.join(promptDir, "GEMINI.md") });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

const runNode = (script, args = []) =>
  execFileSync(process.execPath, [script, ...args], { encoding: "utf8" });

const expectedCss = fs.readFileSync(path.join(repoRoot, "theme", "custom.css"), "utf8");
const expectedJs = fs.readFileSync(path.join(repoRoot, "theme", "custom.js"), "utf8");
const expectedPrompt = fs.readFileSync(path.join(repoRoot, "prompts", "GEMINI.md"), "utf8");

test("build --check passes (src/ matches theme/)", () => {
  const out = runNode(buildScript, ["--check"]);
  assert.match(out, /OK theme\/custom\.css/);
  assert.match(out, /OK theme\/custom\.js/);
});

test("static lint gate passes", () => {
  const out = runNode(lintScript);
  assert.match(out, /All checks passed/);
});

test("installer --help prints options and exits 0", () => {
  const out = runNode(installScript, ["--help"]);
  assert.match(out, /--with-prompt/);
  assert.match(out, /--dry-run/);
});

test("installer fails cleanly when upstream core/ is missing", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "suzhe-graphite-nocore-"));
  try {
    const res = spawnSync(process.execPath, [installScript, "--home", dir], { encoding: "utf8" });
    assert.equal(res.status, 1);
    assert.match(res.stderr, /chuanban Antigravity theme patch was not found/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("--dry-run writes zero files (default & --with-prompt)", () => {
  withSandbox(({ home, userDir, promptPath }) => {
    const out1 = runNode(installScript, ["--home", home, "--dry-run"]);
    assert.match(out1, /"installPrompt": false/);
    assert.equal(fs.existsSync(path.join(userDir, "custom.css")), false);
    assert.equal(fs.existsSync(promptPath), false);

    const out2 = runNode(installScript, ["--home", home, "--dry-run", "--with-prompt"]);
    assert.match(out2, /"installPrompt": true/);
    assert.equal(fs.existsSync(promptPath), false);
  });
});

test("default install leaves user GEMINI.md untouched (safe opt-in) and merges config", () => {
  withSandbox(({ home, userDir, promptDir, promptPath }) => {
    fs.mkdirSync(promptDir, { recursive: true });
    fs.writeFileSync(promptPath, "MY CUSTOM PROMPT\n");
    const cfgPath = path.join(userDir, "config.json");
    fs.writeFileSync(cfgPath, JSON.stringify({ enabled: true, customFlag: 42, modules: { userMod: true } }, null, 2));

    const out = runNode(installScript, ["--home", home]);
    assert.match(out, /--with-prompt/);

    assert.equal(fs.readFileSync(path.join(userDir, "custom.css"), "utf8"), expectedCss);
    assert.equal(fs.readFileSync(path.join(userDir, "custom.js"), "utf8"), expectedJs);
    assert.equal(fs.readFileSync(promptPath, "utf8"), "MY CUSTOM PROMPT\n");

    const merged = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    assert.equal(merged.customFlag, 42);
    assert.equal(merged.modules.userMod, true);
    assert.equal(merged.preset, "absolutely");
    assert.equal(merged.darkPreset, "forest-night");
    assert.equal(merged.metricsMode, "full");
    assert.equal(merged.modules.metrics, true);
    assert.equal(merged.modules.i18n, false);

    runNode(uninstallScript, ["--home", home]);
    assert.equal(fs.readFileSync(promptPath, "utf8"), "MY CUSTOM PROMPT\n");
    assert.equal(fs.existsSync(path.join(userDir, "custom.css")), false);
    assert.equal(fs.existsSync(path.join(userDir, "custom.js")), false);
    const restored = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    assert.equal(restored.customFlag, 42);
    assert.equal(restored.metricsMode, undefined);
  });
});

test("--with-prompt installs GEMINI.md on fresh home and uninstall removes it", () => {
  withSandbox(({ home, promptPath }) => {
    runNode(installScript, ["--home", home, "--with-prompt"]);
    assert.equal(fs.readFileSync(promptPath, "utf8"), expectedPrompt);

    runNode(uninstallScript, ["--home", home]);
    assert.equal(fs.existsSync(promptPath), false);
  });
});

test("--with-prompt backs up and restores pre-existing theme files and GEMINI.md byte-for-byte", () => {
  withSandbox(({ home, userDir, promptDir, promptPath }) => {
    fs.mkdirSync(promptDir, { recursive: true });
    fs.writeFileSync(promptPath, "ORIGINAL PROMPT\n");
    fs.writeFileSync(path.join(userDir, "custom.css"), "/* ORIGINAL CSS */\n");
    fs.writeFileSync(path.join(userDir, "custom.js"), "// ORIGINAL JS\n");
    fs.writeFileSync(path.join(userDir, "config.json"), JSON.stringify({ darkPreset: "onyx" }));

    runNode(installScript, ["--home", home, "--with-prompt"]);
    assert.equal(fs.readFileSync(promptPath, "utf8"), expectedPrompt);

    runNode(uninstallScript, ["--home", home]);
    assert.equal(fs.readFileSync(promptPath, "utf8"), "ORIGINAL PROMPT\n");
    assert.equal(fs.readFileSync(path.join(userDir, "custom.css"), "utf8"), "/* ORIGINAL CSS */\n");
    assert.equal(fs.readFileSync(path.join(userDir, "custom.js"), "utf8"), "// ORIGINAL JS\n");
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(userDir, "config.json"), "utf8")), { darkPreset: "onyx" });
  });
});

test("legacy --skip-prompt overrides --with-prompt and uninstall preserves v1.0.x backup compat", () => {
  withSandbox(({ home, userDir, promptDir, promptPath }) => {
    fs.mkdirSync(promptDir, { recursive: true });
    fs.writeFileSync(promptPath, "KEEP\n");

    runNode(installScript, ["--home", home, "--with-prompt", "--skip-prompt"]);
    assert.equal(fs.readFileSync(promptPath, "utf8"), "KEEP\n");

    // Simulate legacy v1.0.x manifest lacking promptInstalled / hadPrompt fields
    const marker = JSON.parse(fs.readFileSync(path.join(userDir, ".graphite.json"), "utf8"));
    const mfPath = path.join(marker.backup, "manifest.json");
    const mf = JSON.parse(fs.readFileSync(mfPath, "utf8"));
    delete mf.promptInstalled;
    delete mf.hadPrompt;
    fs.writeFileSync(mfPath, JSON.stringify(mf, null, 2));

    runNode(uninstallScript, ["--home", home]);
    assert.equal(fs.readFileSync(promptPath, "utf8"), "KEEP\n");
  });
});
