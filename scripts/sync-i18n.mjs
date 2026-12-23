#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const overridesPath = path.join(repoRoot, "src", "i18n", "overrides.zh-CN.json");
const outPath = path.join(repoRoot, "theme", "i18n.zh-CN.json");

const CHUANBAN_URL = "https://raw.githubusercontent.com/Anarcadia/chuanban-antigravity-theme-patch/main/core/i18n.json";
const ACL_URL = "https://raw.githubusercontent.com/antigravity-cn-community/Antigravity-Chinese-Localization/master/src/dictionary.js";

const args = process.argv.slice(2);
const readOption = (name) => {
  const idx = args.indexOf(name);
  if (idx < 0) return null;
  const next = args[idx + 1];
  return next && !next.startsWith("-") ? next : null;
};

if (args.includes("--help") || args.includes("-h")) {
  console.log(
    [
      "Usage: node scripts/sync-i18n.mjs [options]",
      "",
      "Sync, filter, and merge MIT-licensed upstream Simplified Chinese UI dictionaries",
      "with src/i18n/overrides.zh-CN.json into theme/i18n.zh-CN.json.",
      "",
      "Options:",
      "  --chuanban <file>   Use local chuanban core/i18n.json instead of fetching",
      "  --acl <file>        Use local Antigravity-Chinese-Localization src/dictionary.js",
      "  --check             Verify theme/i18n.zh-CN.json is valid JSON with clean keys",
      "  -h, --help          Show this help message"
    ].join("\n")
  );
  process.exit(0);
}

const BRAND_KEEP_SET = new Set([
  "antigravity",
  "gemini",
  "claude",
  "gpt",
  "openai",
  "anthropic",
  "google",
  "chrome",
  "github",
  "git",
  "wsl",
  "ssh",
  "mcp",
  "json",
  "html",
  "css",
  "svg",
  "csv",
  "tsv",
  "cli",
  "ide",
  "api",
  "url",
  "http",
  "https",
  "oauth",
  "ofl",
  "ultra",
  "pro",
  "plus",
  "sonnet",
  "opus",
  "haiku",
  "neon",
  "carbon",
  "helium",
  "hydrogen",
  "orchestrator",
  "markdown",
  "python",
  "node.js",
  "typescript",
  "javascript",
  "powershell",
  "bash",
  "docker",
  "linux",
  "macos",
  "windows",
  "ios",
  "android",
  "graphite",
  "suzhe",
  "suzhe-graphite"
]);

const LOWERCASE_ALLOW = new Set([
  "just now",
  "optional",
  "required",
  "default",
  "enabled",
  "disabled",
  "loading...",
  "loading…",
  "thinking...",
  "thinking…",
  "none",
  "all",
  "off",
  "on",
  "new",
  "beta",
  "alpha",
  "preview",
  "local",
  "remote",
  "global",
  "workspace",
  "project",
  "folder",
  "file",
  "files",
  "copied",
  "saved",
  "done",
  "failed",
  "running",
  "pending",
  "paused",
  "queued",
  "active",
  "idle",
  "write-in"
]);

const NOISE_KEY_RE = /chuanban|船板|powertools|capsule|wax\s*seal|ag-ui-widgets|aabbwei|godsp|suzhe\.ai|academicgate|duskyr|theme-patch|chuanban-antigravity|localization\s+control\s+center|汉化控制中心/i;
const SHORTCUT_RE = /^(?:Ctrl|Cmd|Command|Alt|Option|Shift|Meta|Esc|Enter|Tab|Space)(?:\s*\+\s*[A-Za-z0-9/\\[\],.;'`-]+)+$/i;
const PATH_OR_URL_RE = /^(?:https?:\/\/|file:\/\/|[A-Za-z]:\\|\/[a-z0-9._-]+\/|~\/|\.{1,2}\/)/i;
const HAS_CJK_RE = /[\u3400-\u9FFF]/;

const isCleanEntry = (rawKey, rawVal) => {
  if (typeof rawKey !== "string" || typeof rawVal !== "string") return false;
  const key = rawKey.trim();
  const val = rawVal.trim();
  if (!key || !val || key === val) return false;
  if (key.length < 2 || key.length > 260 || val.length > 420) return false;
  if (key.includes("\uFFFD") || val.includes("\uFFFD")) return false;
  if (/[\r\n\t]/.test(key) || /[\r\n]/.test(val)) return false;
  if (HAS_CJK_RE.test(key)) return false;
  if (!/[A-Za-z]/.test(key)) return false;
  if (NOISE_KEY_RE.test(key) || NOISE_KEY_RE.test(val)) return false;
  if (SHORTCUT_RE.test(key) || PATH_OR_URL_RE.test(key)) return false;
  const low = key.toLowerCase();
  if (BRAND_KEEP_SET.has(low)) return false;
  if (/^[a-z0-9_.-]+$/.test(key) && !LOWERCASE_ALLOW.has(low)) {
    if (key.includes("_") || key.includes(".") || key.includes("-") || !key.includes(" ")) return false;
  }
  if (/^[A-Z0-9_]{2,}$/.test(key) && key.length <= 5 && key !== "OK" && key !== "ON" && key !== "OFF") return false;
  if (/^--[a-z0-9-]+$/i.test(key)) return false;
  return true;
};

const fetchText = async (url) => {
  const res = await fetch(url, {
    headers: { "User-Agent": "suzhe-graphite-i18n-sync" },
    redirect: "follow"
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return await res.text();
};

const loadJsonSource = async (localPath, url) => {
  const raw = localPath ? fs.readFileSync(path.resolve(localPath), "utf8") : await fetchText(url);
  return JSON.parse(raw);
};

const loadAclDictionary = async (localPath, url) => {
  const raw = localPath ? fs.readFileSync(path.resolve(localPath), "utf8") : await fetchText(url);
  const sandbox = { module: { exports: {} }, exports: {} };
  vm.runInNewContext(raw, sandbox, { filename: "acl-dictionary.js", timeout: 3000 });
  const dict = sandbox.module.exports && sandbox.module.exports.dictionary;
  if (!dict || typeof dict !== "object") throw new Error("Failed to extract dictionary from ACL source");
  return dict;
};

if (args.includes("--check")) {
  if (!fs.existsSync(outPath)) {
    console.error("[sync-i18n] Missing theme/i18n.zh-CN.json");
    process.exit(1);
  }
  const parsed = JSON.parse(fs.readFileSync(outPath, "utf8"));
  const keys = Object.keys(parsed);
  let bad = 0;
  for (const k of keys) {
    if (!isCleanEntry(k, parsed[k])) {
      console.error(`[sync-i18n] Dirty entry: ${JSON.stringify(k)} -> ${JSON.stringify(parsed[k])}`);
      bad++;
    }
  }
  if (bad > 0 || keys.length < 1000) {
    console.error(`[sync-i18n] Check failed (entries=${keys.length}, dirty=${bad})`);
    process.exit(1);
  }
  console.log(`[sync-i18n] OK theme/i18n.zh-CN.json (${keys.length} clean entries)`);
  process.exit(0);
}

const chuanbanRaw = await loadJsonSource(readOption("--chuanban"), CHUANBAN_URL);
const aclRaw = await loadAclDictionary(readOption("--acl"), ACL_URL);
const overrides = JSON.parse(fs.readFileSync(overridesPath, "utf8"));

const merged = new Map();
let fromChuanban = 0;
let fromAcl = 0;
let fromOverrides = 0;
let rejected = 0;

for (const [k, v] of Object.entries(chuanbanRaw)) {
  if (isCleanEntry(k, v)) {
    merged.set(k.trim(), v.trim());
    fromChuanban++;
  } else {
    rejected++;
  }
}

for (const [k, v] of Object.entries(aclRaw)) {
  const kt = typeof k === "string" ? k.trim() : "";
  if (!kt || merged.has(kt)) continue;
  if (isCleanEntry(kt, v)) {
    merged.set(kt, v.trim());
    fromAcl++;
  } else {
    rejected++;
  }
}

for (const [k, v] of Object.entries(overrides)) {
  if (isCleanEntry(k, v)) {
    merged.set(k.trim(), v.trim());
    fromOverrides++;
  }
}

const sortedObj = {};
for (const k of [...merged.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))) {
  sortedObj[k] = merged.get(k);
}

const jsonText = JSON.stringify(sortedObj) + "\n";
fs.writeFileSync(outPath, jsonText, "utf8");
console.log(
  `[sync-i18n] Wrote theme/i18n.zh-CN.json: ${merged.size} entries (${Buffer.byteLength(jsonText, "utf8")} bytes) [chuanban=${fromChuanban}, acl_added=${fromAcl}, overrides=${fromOverrides}, rejected=${rejected}]`
);
