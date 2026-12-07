#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const errors = [];
const fail = (msg) => errors.push(msg);

const readUtf8 = (rel) => fs.readFileSync(path.join(repoRoot, rel), "utf8");

// 1. Validate JSON files
for (const rel of ["package.json", "src/manifest.json", "theme/config.recommended.json"]) {
  try {
    JSON.parse(readUtf8(rel));
  } catch (err) {
    fail(`${rel}: invalid JSON (${err.message})`);
  }
}

// 2. Verify build artifacts match src/
try {
  execFileSync(process.execPath, [path.join(repoRoot, "scripts", "build.mjs"), "--check"], {
    stdio: "pipe",
    encoding: "utf8"
  });
} catch (err) {
  fail(`build sync failed: ${(err.stderr || err.stdout || err.message).trim()}`);
}

// 3. Syntax-check JS / MJS files
const jsTargets = [
  "theme/custom.js",
  "scripts/build.mjs",
  "scripts/lint.mjs",
  "scripts/install.mjs",
  "scripts/uninstall.mjs",
  "tools/perf/bench.mjs"
];
const testDir = path.join(repoRoot, "tests");
if (fs.existsSync(testDir)) {
  for (const name of fs.readdirSync(testDir)) {
    if (name.endsWith(".mjs")) jsTargets.push(`tests/${name}`);
  }
}
for (const rel of jsTargets) {
  try {
    execFileSync(process.execPath, ["--check", path.join(repoRoot, rel)], { stdio: "pipe" });
  } catch (err) {
    fail(`${rel}: JS syntax error (${(err.stderr || err.message).toString().trim()})`);
  }
}

// 4. Static CSS architectural invariants
const cssRaw = readUtf8("theme/custom.css");
const cssNoComments = cssRaw.replace(/\/\*[\s\S]*?\*\//g, "");

const hasCount = (cssNoComments.match(/:has\s*\(/g) || []).length;
const activeBlurCount = (cssNoComments.match(/backdrop-filter\s*:[^;]*blur\s*\(/gi) || []).length;
const halfPxFontCount = (cssNoComments.match(/font-size\s*:\s*\d+\.5px\b/gi) || []).length;
const fw450Count = (cssNoComments.match(/font-weight\s*:\s*450\b/gi) || []).length;

let braceDepth = 0;
let minBraceDepth = 0;
for (let i = 0; i < cssNoComments.length; i++) {
  const ch = cssNoComments[i];
  if (ch === "{") braceDepth++;
  else if (ch === "}") {
    braceDepth--;
    if (braceDepth < minBraceDepth) minBraceDepth = braceDepth;
  }
}

if (hasCount > 0) fail(`theme/custom.css: found ${hasCount} :has() selector(s) (budget: 0)`);
if (activeBlurCount > 0) fail(`theme/custom.css: found ${activeBlurCount} active backdrop-filter: blur() (budget: 0)`);
if (halfPxFontCount > 0) fail(`theme/custom.css: found ${halfPxFontCount} fractional .5px font-size(s) (budget: 0)`);
if (fw450Count > 0) fail(`theme/custom.css: found ${fw450Count} font-weight: 450 declaration(s) (budget: 0)`);
if (braceDepth !== 0 || minBraceDepth < 0) {
  fail(`theme/custom.css: unbalanced braces (depth=${braceDepth}, min=${minBraceDepth})`);
}

// 5. Static JS runtime budgets
const jsRaw = readUtf8("theme/custom.js");
const moCount = (jsRaw.match(/\bnew\s+MutationObserver\s*\(/g) || []).length;
const ivCount = (jsRaw.match(/\bsetInterval\s*\(/g) || []).length;
if (moCount > 1) fail(`theme/custom.js: found ${moCount} MutationObserver instances (budget: <= 1)`);
if (ivCount > 1) fail(`theme/custom.js: found ${ivCount} setInterval calls (budget: <= 1)`);

// 6. Verify every src/css and src/js file is listed in src/manifest.json
const manifest = JSON.parse(readUtf8("src/manifest.json"));
for (const sub of ["css", "js"]) {
  const diskFiles = fs.readdirSync(path.join(repoRoot, "src", sub)).sort();
  const listed = manifest[sub].map((p) => p.replace(`${sub}/`, "")).sort();
  for (const f of diskFiles) {
    if (!listed.includes(f)) fail(`src/${sub}/${f}: orphan module not referenced in src/manifest.json`);
  }
}

// 7. Markdown link existence check
for (const mdRel of ["README.md", "README.zh-CN.md", "CHANGELOG.md", "docs/ARCHITECTURE.md", "docs/DESIGN.md", "docs/PERFORMANCE.md"]) {
  const full = path.join(repoRoot, mdRel);
  if (!fs.existsSync(full)) continue;
  const txt = fs.readFileSync(full, "utf8");
  const baseDir = path.dirname(full);
  const refs = [
    ...[...txt.matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)].map((m) => m[1].trim()),
    ...[...txt.matchAll(/(?:src|href)="([^"#]+)(?:#[^"]*)?"/g)].map((m) => m[1].trim())
  ];
  for (const ref of refs) {
    if (!ref || /^(https?:|mailto:|data:)/i.test(ref)) continue;
    const resolved = path.resolve(baseDir, ref);
    if (!fs.existsSync(resolved)) fail(`${mdRel}: broken relative link "${ref}"`);
  }
}

// 8. Line endings & privacy scan across all repository text files
const binaryExt = /\.(png|jpe?g|webp|gif|ico|woff2?|ttf|otf|zip|gz)$/i;
const privacyRules = [
  ["user-home-win", /C:[\\/]Users[\\/][A-Za-z0-9._-]+/i],
  ["user-home-mac", /\/Users\/[A-Za-z0-9._-]+\//],
  ["token", /\b(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|gho_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,})\b/],
  ["private-ip-pub", /\b(5\.78\.\d+\.\d+|138\.128\.\d+\.\d+)\b/]
];
const walk = (dir) => {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === ".git" || ent.name === "node_modules") continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      walk(full);
      continue;
    }
    if (binaryExt.test(ent.name)) continue;
    const rel = path.relative(repoRoot, full).replace(/\\/g, "/");
    const raw = fs.readFileSync(full, "utf8");
    if (!ent.name.endsWith(".bat") && raw.includes("\r")) {
      fail(`${rel}: contains CRLF line endings (expected LF per .gitattributes)`);
    }
    if (rel !== "scripts/lint.mjs") {
      for (const [label, re] of privacyRules) {
        if (re.test(raw)) fail(`${rel}: privacy pattern matched (${label})`);
      }
    }
  }
};
walk(repoRoot);

// 9. Print honest static health summary
const nonFontHalfPx = (cssNoComments.match(/\b\d+\.5px\b/g) || []).length - halfPxFontCount;
const importantCount = (cssNoComments.match(/!important\b/g) || []).length;
const cdSpec3 = (cssNoComments.match(/#cd#cd#cd(?!#cd)/g) || []).length;
const cdSpec4 = (cssNoComments.match(/#cd#cd#cd#cd/g) || []).length;
const lightRuleCount = (cssNoComments.match(/body:not\(\.dark\)/g) || []).length;

console.log(
  JSON.stringify(
    {
      cssModules: manifest.css.length,
      jsModules: manifest.js.length,
      cssLines: cssRaw.split("\n").length,
      cssBytes: Buffer.byteLength(cssRaw, "utf8"),
      jsLines: jsRaw.split("\n").length,
      jsBytes: Buffer.byteLength(jsRaw, "utf8"),
      invariants: {
        hasSelectors: hasCount,
        activeBackdropBlur: activeBlurCount,
        halfPxFontSize: halfPxFontCount,
        fontWeight450: fw450Count,
        braceDepth,
        mutationObservers: moCount,
        setIntervals: ivCount
      },
      transparency: {
        nonFontHalfPxValues: nonFontHalfPx,
        importantDeclarations: importantCount,
        specificity3Tier: cdSpec3,
        specificity4Tier: cdSpec4,
        lightModeRules: lightRuleCount
      }
    },
    null,
    2
  )
);

if (errors.length > 0) {
  console.error(`\n[lint] FAILED (${errors.length} issue${errors.length === 1 ? "" : "s"}):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log("\n[lint] All checks passed.");
