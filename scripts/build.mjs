#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const checkOnly = process.argv.includes("--check");
const repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const srcDir = path.join(repoRoot, "src");
const manifestPath = path.join(srcDir, "manifest.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

const sha = (text) => crypto.createHash("sha256").update(text, "utf8").digest("hex").slice(0, 12);
const readLf = (file) => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");

const assemble = (entries) => {
  let out = "";
  for (const rel of entries) {
    const full = path.join(srcDir, rel);
    if (!fs.existsSync(full)) {
      console.error(`[build] Missing source module: src/${rel}`);
      process.exit(1);
    }
    const chunk = readLf(full);
    if (out.length > 0 && !out.endsWith("\n")) out += "\n";
    out += chunk;
  }
  return out;
};

const targets = [
  { label: "theme/custom.css", outPath: path.join(repoRoot, "theme", "custom.css"), content: assemble(manifest.css) },
  { label: "theme/custom.js", outPath: path.join(repoRoot, "theme", "custom.js"), content: assemble(manifest.js) }
];

let outOfSync = false;
for (const t of targets) {
  const existing = fs.existsSync(t.outPath) ? readLf(t.outPath) : null;
  if (checkOnly) {
    if (existing !== t.content) {
      console.error(`[build] OUT OF SYNC: ${t.label} does not match src/. Run "npm run build".`);
      outOfSync = true;
    } else {
      console.log(`[build] OK ${t.label} (${Buffer.byteLength(t.content, "utf8")} bytes, sha256:${sha(t.content)})`);
    }
  } else {
    fs.mkdirSync(path.dirname(t.outPath), { recursive: true });
    fs.writeFileSync(t.outPath, t.content, "utf8");
    console.log(`[build] Wrote ${t.label} (${Buffer.byteLength(t.content, "utf8")} bytes, sha256:${sha(t.content)})`);
  }
}

if (outOfSync) process.exit(1);
