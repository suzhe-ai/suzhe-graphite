#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { findOverriddenDeclarations } from "./css-parse.mjs";

const repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const errors = [];
const fail = (msg) => errors.push(msg);

const readUtf8 = (rel) => fs.readFileSync(path.join(repoRoot, rel), "utf8");

for (const rel of ["package.json", "src/manifest.json", "theme/config.recommended.json", "theme/i18n.zh-CN.json", "src/i18n/overrides.zh-CN.json"]) {
  try {
    JSON.parse(readUtf8(rel));
  } catch (err) {
    fail(`${rel}: invalid JSON (${err.message})`);
  }
}

try {
  execFileSync(process.execPath, [path.join(repoRoot, "scripts", "build.mjs"), "--check"], {
    stdio: "pipe",
    encoding: "utf8"
  });
} catch (err) {
  fail(`build sync failed: ${(err.stderr || err.stdout || err.message).trim()}`);
}

const jsTargets = [
  "theme/custom.js",
  "scripts/build.mjs",
  "scripts/lint.mjs",
  "scripts/sync-i18n.mjs",
  "scripts/daemon.mjs",
  "scripts/launch-antigravity.mjs",
  "scripts/install.mjs",
  "scripts/update.mjs",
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

const jsRaw = readUtf8("theme/custom.js");
const moCount = (jsRaw.match(/\bnew\s+MutationObserver\s*\(/g) || []).length;
const ivCount = (jsRaw.match(/\bsetInterval\s*\(/g) || []).length;
if (moCount > 1) fail(`theme/custom.js: found ${moCount} MutationObserver instances (budget: <= 1)`);
if (ivCount > 1) fail(`theme/custom.js: found ${ivCount} setInterval calls (budget: <= 1)`);

const manifest = JSON.parse(readUtf8("src/manifest.json"));
for (const sub of ["css", "js"]) {
  const diskFiles = fs.readdirSync(path.join(repoRoot, "src", sub)).sort();
  const listed = manifest[sub].map((p) => p.replace(`${sub}/`, "")).sort();
  for (const f of diskFiles) {
    if (!listed.includes(f)) fail(`src/${sub}/${f}: orphan module not referenced in src/manifest.json`);
  }
}

const extractConstObj = (src, varName) => {
  const marker = `const ${varName} = {`;
  const start = src.indexOf(marker);
  if (start < 0) return null;
  let i = src.indexOf("{", start);
  let depth = 0;
  let quote = null;
  for (; i < src.length; i++) {
    const ch = src[i];
    if (quote) {
      if (ch === "\\") { i++; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") { quote = ch; continue; }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) {
        const body = src.slice(src.indexOf("{", start), i + 1);
        return vm.runInNewContext(`(${body})`, Object.create(null), { timeout: 200 });
      }
    }
  }
  return null;
};

let locales = [];
let dictKeysPerLocale = 0;
try {
  const railSrc = JSON.parse(readUtf8("src/manifest.json")).js.filter((p) => /^js\/2\d-usage-rail-/.test(p)).map((p) => readUtf8("src/" + p)).join("\n");
  const dict = extractConstObj(railSrc, "DICT");
  const subTerms = extractConstObj(railSrc, "SUB_TERMS");
  const expectedLocales = ["en", "zh-CN", "zh-TW", "ja", "ko"];
  if (!dict || !subTerms) {
    fail("src/js/2x-usage-rail-*.js: failed to extract DICT or SUB_TERMS for L10n parity check");
  } else {
    locales = Object.keys(dict);
    const baseKeys = Object.keys(dict.en || {}).sort();
    dictKeysPerLocale = baseKeys.length;
    const baseSubKeys = Object.keys(subTerms.en || {}).sort();
    for (const loc of expectedLocales) {
      if (!dict[loc]) {
        fail(`src/js/2x-usage-rail-*.js: DICT missing locale "${loc}"`);
        continue;
      }
      const curKeys = Object.keys(dict[loc]).sort();
      const missing = baseKeys.filter((k) => !curKeys.includes(k));
      const extra = curKeys.filter((k) => !baseKeys.includes(k));
      if (missing.length) fail(`DICT.${loc}: missing key(s): ${missing.join(", ")}`);
      if (extra.length) fail(`DICT.${loc}: extra key(s): ${extra.join(", ")}`);
      for (const k of curKeys) {
        if (typeof dict[loc][k] !== "string" || !dict[loc][k].trim()) {
          fail(`DICT.${loc}.${k}: must be a non-empty string`);
        }
      }
      if (!dict[loc].gen.includes("{n}")) fail(`DICT.${loc}.gen: must include "{n}" placeholder`);
      if (!subTerms[loc]) {
        fail(`src/js/2x-usage-rail-*.js: SUB_TERMS missing locale "${loc}"`);
      } else {
        const curSub = Object.keys(subTerms[loc]).sort();
        const ms = baseSubKeys.filter((k) => !curSub.includes(k));
        if (ms.length) fail(`SUB_TERMS.${loc}: missing key(s): ${ms.join(", ")}`);
      }
    }
  }
  const statusSrc = readUtf8("src/js/60-status-stages.js");
  const wk = extractConstObj(statusSrc, "WORKING_LABELS");
  const divSrc = readUtf8("src/js/80-new-divider.js");
  const dv = extractConstObj(divSrc, "DIVIDER_LABELS");
  const layoutSrc = JSON.parse(readUtf8("src/manifest.json")).js.filter((p) => /^js\/3\d-layout-/.test(p)).map((p) => readUtf8("src/" + p)).join("\n");
  const txtLabels = extractConstObj(layoutSrc, "TXT_DOC_LABELS");
  const spLabels = extractConstObj(layoutSrc, "STEP_PLAN_LABELS");
  const invLabels = extractConstObj(layoutSrc, "INVALID_EMBED_LABELS");
  for (const loc of expectedLocales) {
    if (!wk || !wk[loc]) fail(`WORKING_LABELS: missing locale "${loc}"`);
    if (!dv || !dv[loc] || !dv[loc].text || !dv[loc].aria) fail(`DIVIDER_LABELS: missing locale/fields for "${loc}"`);
    if (!invLabels || !invLabels[loc]) {
      fail(`INVALID_EMBED_LABELS: missing locale "${loc}"`);
    } else {
      for (const k of ["unavailable", "dismiss"]) {
        if (typeof invLabels[loc][k] !== "string" || !invLabels[loc][k].trim()) {
          fail(`INVALID_EMBED_LABELS.${loc}.${k}: must be a non-empty string`);
        }
      }
    }
    if (!spLabels || !spLabels[loc]) {
      fail(`STEP_PLAN_LABELS: missing locale "${loc}"`);
    } else {
      for (const k of ["running", "remaining", "complete", "cta", "filled", "promptPrefix"]) {
        if (typeof spLabels[loc][k] !== "string" || !spLabels[loc][k].trim()) {
          fail(`STEP_PLAN_LABELS.${loc}.${k}: must be a non-empty string`);
        }
      }
      if (!spLabels[loc].running.includes("{rem}") || !spLabels[loc].remaining.includes("{rem}")) {
        fail(`STEP_PLAN_LABELS.${loc}: running/remaining must include "{rem}" placeholder`);
      }
      if (!spLabels[loc].complete.includes("{total}")) {
        fail(`STEP_PLAN_LABELS.${loc}.complete: must include "{total}" placeholder`);
      }
    }
    if (!txtLabels || !txtLabels[loc]) {
      fail(`TXT_DOC_LABELS: missing locale "${loc}"`);
    } else {
      for (const k of ["untitled", "meta", "tileLines", "removeDoc", "restoreEdit", "closePreview", "expand", "collapse", "showMore", "showLess", "copy", "copied", "download"]) {
        if (typeof txtLabels[loc][k] !== "string" || !txtLabels[loc][k].trim()) {
          fail(`TXT_DOC_LABELS.${loc}.${k}: must be a non-empty string`);
        }
      }
      if (!txtLabels[loc].meta.includes("{lines}") || !txtLabels[loc].meta.includes("{size}")) {
        fail(`TXT_DOC_LABELS.${loc}.meta: must include "{lines}" and "{size}" placeholders`);
      }
      if (!txtLabels[loc].tileLines.includes("{lines}")) {
        fail(`TXT_DOC_LABELS.${loc}.tileLines: must include "{lines}" placeholder`);
      }
    }
  }
} catch (err) {
  fail(`L10n parity check error: ${err.message}`);
}

let i18nZhEntries = 0;
try {
  const zhDict = JSON.parse(readUtf8("theme/i18n.zh-CN.json"));
  const zhKeys = Object.keys(zhDict);
  i18nZhEntries = zhKeys.length;
  if (i18nZhEntries < 1000) fail(`theme/i18n.zh-CN.json: expected >= 1000 UI entries (found ${i18nZhEntries})`);
  const noticesPath = path.join(repoRoot, "THIRD_PARTY_NOTICES.md");
  if (!fs.existsSync(noticesPath)) {
    fail("THIRD_PARTY_NOTICES.md: missing MIT attribution file for theme/i18n.zh-CN.json");
  } else {
    const notices = readUtf8("THIRD_PARTY_NOTICES.md");
    if (!notices.includes("Anarcadia/chuanban-antigravity-theme-patch") || !notices.includes("antigravity-cn-community/Antigravity-Chinese-Localization")) {
      fail("THIRD_PARTY_NOTICES.md: must retain MIT attribution for both upstream dictionary sources");
    }
  }
} catch (err) {
  fail(`i18n dictionary check error: ${err.message}`);
}

const binaryExt = /\.(png|jpe?g|webp|gif|ico|woff2?|ttf|otf|zip|gz)$/i;
const privacyRules = [
  ["user-home-win", /C:[\\/]Users[\\/][A-Za-z0-9._-]+/i],
  ["user-home-mac", /\/Users\/[A-Za-z0-9._-]+\//],
  ["token", /\b(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|gho_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16})\b/],
  ["private-key", /-----BEGIN (?:RSA |OPENSSH |EC |DSA )?PRIVATE KEY-----/]
];
const mdFiles = [];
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
    if (ent.name.endsWith(".md")) mdFiles.push(rel);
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

for (const mdRel of mdFiles) {
  const full = path.join(repoRoot, mdRel);
  const txt = fs.readFileSync(full, "utf8");
  const baseDir = path.dirname(full);
  const refs = [
    ...[...txt.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)].map((m) => m[1].trim()),
    ...[...txt.matchAll(/(?:src|href)="([^"#]+)(?:#[^"]*)?"/g)].map((m) => m[1].trim())
  ];
  for (const ref of refs) {
    if (!ref || /^(https?:|mailto:|data:)/i.test(ref)) continue;
    const resolved = path.resolve(baseDir, ref);
    if (!fs.existsSync(resolved)) fail(`${mdRel}: broken relative link "${ref}"`);
  }
}

const overridden = findOverriddenDeclarations(manifest.css.map((rel) => ({ file: "src/" + rel, text: readUtf8("src/" + rel) })));
for (const o of overridden.slice(0, 20)) fail(`${o.file}:${o.line}: "${o.prop}" is always overridden by ${o.by} (dead declaration, budget: 0)`);
if (overridden.length > 20) fail(`...and ${overridden.length - 20} more overridden declaration(s)`);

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
      l10n: {
        locales,
        dictKeysPerLocale,
        i18nZhEntries
      },
      invariants: {
        hasSelectors: hasCount,
        activeBackdropBlur: activeBlurCount,
        halfPxFontSize: halfPxFontCount,
        fontWeight450: fw450Count,
        braceDepth,
        mutationObservers: moCount,
        setIntervals: ivCount,
        overriddenDeclarations: overridden.length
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
