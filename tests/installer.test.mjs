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
const expectedPromptZh = fs.readFileSync(path.join(repoRoot, "prompts", "GEMINI.md"), "utf8");
const expectedPromptEn = fs.readFileSync(path.join(repoRoot, "prompts", "GEMINI.en.md"), "utf8");

test("build --check passes (src/ matches theme/)", () => {
  const out = runNode(buildScript, ["--check"]);
  assert.match(out, /OK theme\/custom\.css/);
  assert.match(out, /OK theme\/custom\.js/);
});

test("static lint gate & 5-locale parity pass", () => {
  const out = runNode(lintScript);
  assert.match(out, /All checks passed/);
  assert.match(out, /"zh-TW"/);
  assert.match(out, /"ja"/);
  assert.match(out, /"ko"/);
});

test("installer --help prints options in en and zh", () => {
  const enOut = runNode(installScript, ["--help"]);
  assert.match(enOut, /--with-prompt/);
  assert.match(enOut, /--prompt-lang/);
  assert.match(enOut, /--lang/);
  assert.match(enOut, /--dry-run/);

  const zhOut = runNode(installScript, ["--lang", "zh", "--help"]);
  assert.match(zhOut, /用法:/);
  assert.match(zhOut, /--prompt-lang/);
});

test("installer rejects invalid or missing option values cleanly", () => {
  const badLang = spawnSync(process.execPath, [installScript, "--lang", "fr"], { encoding: "utf8" });
  assert.equal(badLang.status, 1);

  const badPromptLang = spawnSync(process.execPath, [installScript, "--prompt-lang", "de"], { encoding: "utf8" });
  assert.equal(badPromptLang.status, 1);

  const missingHome = spawnSync(process.execPath, [installScript, "--home"], { encoding: "utf8" });
  assert.equal(missingHome.status, 1);

  const flagAsHome = spawnSync(process.execPath, [installScript, "--home", "--dry-run"], { encoding: "utf8" });
  assert.equal(flagAsHome.status, 1);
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

test("--dry-run writes zero files (default, zh prompt, en prompt)", () => {
  withSandbox(({ home, userDir, promptPath }) => {
    const out1 = runNode(installScript, ["--home", home, "--dry-run"]);
    assert.match(out1, /"installPrompt": false/);
    assert.equal(fs.existsSync(path.join(userDir, "custom.css")), false);
    assert.equal(fs.existsSync(promptPath), false);

    const out2 = runNode(installScript, ["--home", home, "--dry-run", "--with-prompt"]);
    assert.match(out2, /"installPrompt": true/);
    assert.match(out2, /"promptLang": "zh"/);
    assert.equal(fs.existsSync(promptPath), false);

    const out3 = runNode(installScript, ["--home", home, "--dry-run", "--with-prompt", "--prompt-lang", "en"]);
    assert.match(out3, /"promptLang": "en"/);
    assert.match(out3, /prompts\/GEMINI\.en\.md/);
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

test("--with-prompt installs Chinese GEMINI.md by default and uninstall removes it", () => {
  withSandbox(({ home, promptPath }) => {
    runNode(installScript, ["--home", home, "--with-prompt"]);
    assert.equal(fs.readFileSync(promptPath, "utf8"), expectedPromptZh);

    runNode(uninstallScript, ["--home", home]);
    assert.equal(fs.existsSync(promptPath), false);
  });
});

test("--with-prompt --prompt-lang en installs English GEMINI.en.md and uninstall removes it", () => {
  withSandbox(({ home, userDir, promptPath }) => {
    runNode(installScript, ["--home", home, "--with-prompt", "--prompt-lang", "en"]);
    assert.equal(fs.readFileSync(promptPath, "utf8"), expectedPromptEn);

    const marker = JSON.parse(fs.readFileSync(path.join(userDir, ".graphite.json"), "utf8"));
    const mf = JSON.parse(fs.readFileSync(path.join(marker.backup, "manifest.json"), "utf8"));
    assert.equal(mf.promptInstalled, true);
    assert.equal(mf.promptLang, "en");

    runNode(uninstallScript, ["--home", home]);
    assert.equal(fs.existsSync(promptPath), false);
  });
});

test("--lang zh runs full Chinese CLI flow cleanly", () => {
  withSandbox(({ home, userDir }) => {
    const out = runNode(installScript, ["--home", home, "--lang", "zh"]);
    assert.match(out, /正在安装 Graphite/);
    assert.match(out, /安装完成/);
    assert.equal(fs.existsSync(path.join(userDir, "custom.css")), true);
    runNode(uninstallScript, ["--home", home]);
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
    assert.equal(fs.readFileSync(promptPath, "utf8"), expectedPromptZh);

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

    runNode(installScript, ["--home", home, "--with-prompt", "--prompt-lang", "en", "--skip-prompt"]);
    assert.equal(fs.readFileSync(promptPath, "utf8"), "KEEP\n");

    const marker = JSON.parse(fs.readFileSync(path.join(userDir, ".graphite.json"), "utf8"));
    const mfPath = path.join(marker.backup, "manifest.json");
    const mf = JSON.parse(fs.readFileSync(mfPath, "utf8"));
    delete mf.promptInstalled;
    delete mf.promptLang;
    delete mf.hadPrompt;
    fs.writeFileSync(mfPath, JSON.stringify(mf, null, 2));

    runNode(uninstallScript, ["--home", home]);
    assert.equal(fs.readFileSync(promptPath, "utf8"), "KEEP\n");
  });
});
