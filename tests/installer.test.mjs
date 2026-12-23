import assert from "node:assert/strict";
import { execFile, execFileSync, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const installScript = path.join(repoRoot, "scripts", "install.mjs");
const daemonScript = path.join(repoRoot, "scripts", "daemon.mjs");
const updateScript = path.join(repoRoot, "scripts", "update.mjs");
const uninstallScript = path.join(repoRoot, "scripts", "uninstall.mjs");
const buildScript = path.join(repoRoot, "scripts", "build.mjs");
const lintScript = path.join(repoRoot, "scripts", "lint.mjs");

const withSandbox = async (fn) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "suzhe-graphite-test-"));
  const patchDir = path.join(dir, ".gemini", "antigravity", "theme-patch");
  const userDir = path.join(patchDir, "user");
  const coreDir = path.join(patchDir, "core");
  const promptDir = path.join(dir, ".gemini", "config");
  fs.mkdirSync(coreDir, { recursive: true });
  fs.mkdirSync(userDir, { recursive: true });
  try {
    return await fn({ home: dir, patchDir, userDir, coreDir, promptDir, promptPath: path.join(promptDir, "GEMINI.md") });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

const runNode = (script, args = []) =>
  execFileSync(process.execPath, [script, ...args], { encoding: "utf8" });

const runNodeAsync = (script, args = []) =>
  new Promise((resolve) => {
    execFile(process.execPath, [script, ...args], { encoding: "utf8" }, (err, stdout, stderr) => {
      resolve({ status: err ? (typeof err.code === "number" ? err.code : 1) : 0, stdout, stderr });
    });
  });

const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[i] = c >>> 0;
}
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const buildStoreZip = (files) => {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const [name, content] of files) {
    const nameBuf = Buffer.from(name, "utf8");
    const dataBuf = Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8");
    const crc = crc32(dataBuf);

    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0x0800, 6);
    lh.writeUInt16LE(0, 8);
    lh.writeUInt16LE(0x0000, 10);
    lh.writeUInt16LE(0x5d87, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(dataBuf.length, 18);
    lh.writeUInt32LE(dataBuf.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    localParts.push(lh, nameBuf, dataBuf);

    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(0, 10);
    ch.writeUInt16LE(0x0000, 12);
    ch.writeUInt16LE(0x5d87, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(dataBuf.length, 20);
    ch.writeUInt32LE(dataBuf.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt32LE(offset, 42);
    centralParts.push(ch, nameBuf);

    offset += lh.length + nameBuf.length + dataBuf.length;
  }
  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, centralBuf, eocd]);
};

const sha12 = (buf) => crypto.createHash("sha256").update(buf).digest("hex").slice(0, 12);

const startMockReleaseServer = async ({ tag, cssContent, jsContent, tamperHash = false }) => {
  const recCfg = fs.readFileSync(path.join(repoRoot, "theme", "config.recommended.json"));
  const installerBuf = fs.readFileSync(installScript);
  const daemonBuf = fs.readFileSync(daemonScript);
  const promptZh = fs.readFileSync(path.join(repoRoot, "prompts", "GEMINI.md"));
  const promptEn = fs.readFileSync(path.join(repoRoot, "prompts", "GEMINI.en.md"));
  const ver = tag.replace(/^v/, "");
  const pkgJson = JSON.stringify({ name: "suzhe-graphite", version: ver, type: "module" }, null, 2) + "\n";
  const prefix = `suzhe-graphite-${ver}/`;
  const zipBuf = buildStoreZip([
    [`${prefix}package.json`, pkgJson],
    [`${prefix}scripts/install.mjs`, installerBuf],
    [`${prefix}scripts/daemon.mjs`, daemonBuf],
    [`${prefix}theme/custom.css`, cssContent],
    [`${prefix}theme/custom.js`, jsContent],
    [`${prefix}theme/config.recommended.json`, recCfg],
    [`${prefix}prompts/GEMINI.md`, promptZh],
    [`${prefix}prompts/GEMINI.en.md`, promptEn]
  ]);
  const cssHash = tamperHash ? "000000000000" : sha12(Buffer.from(cssContent, "utf8"));
  const jsHash = sha12(Buffer.from(jsContent, "utf8"));
  const cfgHash = sha12(recCfg);
  const daemonHash = sha12(daemonBuf);
  const body = [
    "### Artifact Checksums",
    "| File | Size | SHA-256 (first 12) |",
    "|---|---|---|",
    `| \`theme/custom.css\` | 10 B | \`${cssHash}\` |`,
    `| \`theme/custom.js\` | 10 B | \`${jsHash}\` |`,
    `| \`theme/config.recommended.json\` | 527 B | \`${cfgHash}\` |`,
    `| \`scripts/daemon.mjs\` | 10 KB | \`${daemonHash}\` |`
  ].join("\n");

  const server = http.createServer((req, res) => {
    const addr = server.address();
    if (req.url === "/latest") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          tag_name: tag,
          html_url: `https://github.com/suzhe-ai/suzhe-graphite/releases/tag/${tag}`,
          published_at: "2026-12-07T12:00:00Z",
          zipball_url: `http://127.0.0.1:${addr.port}/archive.zip`,
          body
        })
      );
      return;
    }
    if (req.url === "/archive.zip") {
      res.writeHead(200, { "Content-Type": "application/zip" });
      res.end(zipBuf);
      return;
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  return {
    apiUrl: `http://127.0.0.1:${port}/latest`,
    close: () => new Promise((resolve) => server.close(resolve))
  };
};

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
  assert.equal(spawnSync(process.execPath, [installScript, "--lang", "fr"], { encoding: "utf8" }).status, 1);
  assert.equal(spawnSync(process.execPath, [installScript, "--prompt-lang", "de"], { encoding: "utf8" }).status, 1);
  assert.equal(spawnSync(process.execPath, [installScript, "--home"], { encoding: "utf8" }).status, 1);
  assert.equal(spawnSync(process.execPath, [installScript, "--home", "--dry-run"], { encoding: "utf8" }).status, 1);
});

test("bare-machine install succeeds on empty home with zero external prerequisites and uninstall restores clean state", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "suzhe-graphite-bare-"));
  try {
    const userDir = path.join(dir, ".gemini", "antigravity", "theme-patch", "user");
    const runtimeDaemon = path.join(dir, ".gemini", "antigravity", "graphite", "daemon.mjs");
    const out = runNode(installScript, ["--home", dir]);
    assert.match(out, /standalone zero-dependency CDP runtime/);
    assert.equal(fs.existsSync(runtimeDaemon), true);
    assert.equal(fs.readFileSync(path.join(userDir, "custom.css"), "utf8"), expectedCss);
    assert.equal(fs.readFileSync(path.join(userDir, "custom.js"), "utf8"), expectedJs);
    const marker = JSON.parse(fs.readFileSync(path.join(userDir, ".graphite.json"), "utf8"));
    assert.equal(marker.standaloneRuntime, true);

    runNode(uninstallScript, ["--home", dir]);
    assert.equal(fs.existsSync(runtimeDaemon), false);
    assert.equal(fs.existsSync(path.join(userDir, "custom.css")), false);
    assert.equal(fs.existsSync(path.join(userDir, "custom.js")), false);
    assert.equal(fs.existsSync(path.join(userDir, "config.json")), false);
    assert.equal(fs.existsSync(path.join(userDir, ".graphite.json")), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("standalone daemon.mjs --once injects CSS & JS over loopback CDP and --cleanup unloads cleanly", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "suzhe-graphite-cdp-"));
  const evaluated = [];
  const encodeWsText = (str) => {
    const payload = Buffer.from(str, "utf8");
    if (payload.length < 126) {
      return Buffer.concat([Buffer.from([0x81, payload.length]), payload]);
    }
    if (payload.length < 65536) {
      const hdr = Buffer.alloc(4);
      hdr[0] = 0x81;
      hdr[1] = 126;
      hdr.writeUInt16BE(payload.length, 2);
      return Buffer.concat([hdr, payload]);
    }
    const hdr = Buffer.alloc(10);
    hdr[0] = 0x81;
    hdr[1] = 127;
    hdr.writeBigUInt64BE(BigInt(payload.length), 2);
    return Buffer.concat([hdr, payload]);
  };
  const cdpServer = http.createServer((_req, res) => {
    res.writeHead(404);
    res.end();
  });
  const openSockets = new Set();
  cdpServer.on("upgrade", (req, socket) => {
    openSockets.add(socket);
    socket.on("error", () => {});
    socket.on("close", () => openSockets.delete(socket));
    const key = req.headers["sec-websocket-key"];
    const accept = crypto
      .createHash("sha1")
      .update(String(key) + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11")
      .digest("base64");
    socket.write(
      [
        "HTTP/1.1 101 Switching Protocols",
        "Upgrade: websocket",
        "Connection: Upgrade",
        `Sec-WebSocket-Accept: ${accept}`,
        "\r\n"
      ].join("\r\n")
    );
    let rx = Buffer.alloc(0);
    socket.on("data", (chunk) => {
      rx = Buffer.concat([rx, chunk]);
      while (rx.length >= 2) {
        const opcode = rx[0] & 0x0f;
        const masked = (rx[1] & 0x80) !== 0;
        let len = rx[1] & 0x7f;
        let off = 2;
        if (len === 126) {
          if (rx.length < 4) return;
          len = rx.readUInt16BE(2);
          off = 4;
        } else if (len === 127) {
          if (rx.length < 10) return;
          len = Number(rx.readBigUInt64BE(2));
          off = 10;
        }
        const maskLen = masked ? 4 : 0;
        if (rx.length < off + maskLen + len) return;
        const body = Buffer.from(rx.subarray(off + maskLen, off + maskLen + len));
        if (masked) {
          const mask = rx.subarray(off, off + 4);
          for (let i = 0; i < body.length; i++) body[i] ^= mask[i & 3];
        }
        rx = rx.subarray(off + maskLen + len);
        if (opcode === 0x08) {
          socket.end();
          return;
        }
        if (opcode !== 0x01) continue;
        const msg = JSON.parse(body.toString("utf8"));
        let result = {};
        if (msg.method === "Target.getTargets") {
          result = {
            targetInfos: [
              { targetId: "page-1", type: "page", url: "http://127.0.0.1:52172/index.html", title: "Antigravity" },
              { targetId: "preview-1", type: "page", url: "http://127.0.0.1:3919/", title: "Local Preview App" },
              { targetId: "ext-1", type: "webview", url: "https://example.com/" }
            ]
          };
        } else if (msg.method === "Target.attachToTarget") {
          result = { sessionId: `sess-${msg.params.targetId}` };
        } else if (msg.method === "Runtime.evaluate") {
          evaluated.push({ sessionId: msg.sessionId, expression: msg.params.expression });
          result = { result: { type: "object", value: { ok: true } } };
        }
        const reply = msg.sessionId
          ? { id: msg.id, sessionId: msg.sessionId, result }
          : { id: msg.id, result };
        socket.write(encodeWsText(JSON.stringify(reply)));
      }
    });
  });
  await new Promise((resolve) => cdpServer.listen(0, "127.0.0.1", resolve));
  const { port } = cdpServer.address();
  try {
    const userDir = path.join(dir, ".gemini", "antigravity", "theme-patch", "user");
    fs.mkdirSync(userDir, { recursive: true });
    fs.writeFileSync(path.join(userDir, "custom.css"), "body.dark{background:#191919}\n");
    fs.writeFileSync(path.join(userDir, "custom.js"), "window.__graphiteTestLoaded = 1;\n");
    fs.writeFileSync(path.join(userDir, "config.json"), JSON.stringify({ modules: { customCss: true, customJs: true } }));
    const portFile = path.join(dir, "DevToolsActivePort");
    fs.writeFileSync(portFile, `${port}\n/devtools/browser/mock-ag\n`);

    const injOut = await runNodeAsync(daemonScript, ["--home", dir, "--port-file", portFile, "--once"]);
    assert.equal(injOut.status, 0, injOut.stderr);
    assert.match(injOut.stdout, /connected=true, pages=1/);
    assert.equal(evaluated.length, 1);
    assert.equal(evaluated[0].sessionId, "sess-page-1");
    assert.match(evaluated[0].expression, /suzhe-graphite-style/);
    assert.match(evaluated[0].expression, /__graphiteTestLoaded/);

    const cleanOut = await runNodeAsync(daemonScript, ["--home", dir, "--port-file", portFile, "--cleanup"]);
    assert.equal(cleanOut.status, 0, cleanOut.stderr);
    assert.equal(evaluated.length, 3);
    assert.equal(evaluated[1].sessionId, "sess-page-1");
    assert.equal(evaluated[2].sessionId, "sess-preview-1");
    assert.match(evaluated[1].expression, /__cdSelfClean/);
  } finally {
    for (const s of openSockets) {
      try {
        s.destroy();
      } catch {}
    }
    await new Promise((resolve) => cdpServer.close(resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("--dry-run writes zero files (default, zh prompt, en prompt)", async () => {
  await withSandbox(({ home, userDir, promptPath }) => {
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

test("default install leaves user GEMINI.md untouched (safe opt-in) and merges config", async () => {
  await withSandbox(({ home, userDir, promptDir, promptPath }) => {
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

test("--with-prompt installs Chinese GEMINI.md by default and uninstall removes it", async () => {
  await withSandbox(({ home, promptPath }) => {
    runNode(installScript, ["--home", home, "--with-prompt"]);
    assert.equal(fs.readFileSync(promptPath, "utf8"), expectedPromptZh);

    runNode(uninstallScript, ["--home", home]);
    assert.equal(fs.existsSync(promptPath), false);
  });
});

test("--with-prompt --prompt-lang en installs English GEMINI.en.md and uninstall removes it", async () => {
  await withSandbox(({ home, userDir, promptPath }) => {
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

test("--lang zh runs full Chinese CLI flow cleanly", async () => {
  await withSandbox(({ home, userDir }) => {
    const out = runNode(installScript, ["--home", home, "--lang", "zh"]);
    assert.match(out, /正在安装 Graphite/);
    assert.match(out, /安装完成/);
    assert.equal(fs.existsSync(path.join(userDir, "custom.css")), true);
    runNode(uninstallScript, ["--home", home]);
  });
});

test("--with-prompt backs up and restores pre-existing theme files and GEMINI.md byte-for-byte", async () => {
  await withSandbox(({ home, userDir, promptDir, promptPath }) => {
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

test("legacy --skip-prompt overrides --with-prompt and uninstall preserves v1.0.x backup compat", async () => {
  await withSandbox(({ home, userDir, promptDir, promptPath }) => {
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

test("updater --help prints en/zh options and rejects untrusted --api-url hosts", () => {
  const en = runNode(updateScript, ["--help"]);
  assert.match(en, /--check/);
  assert.match(en, /--json/);
  const zh = runNode(updateScript, ["--lang", "zh", "--help"]);
  assert.match(zh, /用法:/);

  const evil = spawnSync(process.execPath, [updateScript, "--api-url", "https://evil.example.com/latest"], { encoding: "utf8" });
  assert.equal(evil.status, 1);
  assert.match(evil.stderr, /Security policy/);
});

test("updater --check --json reports updateAvailable accurately (offline mock)", async () => {
  const srv = await startMockReleaseServer({ tag: "v9.9.9", cssContent: "body{}\n", jsContent: "void 0;\n" });
  try {
    await withSandbox(async ({ home, userDir }) => {
      fs.writeFileSync(path.join(userDir, ".graphite.json"), JSON.stringify({ version: "1.3.0" }));
      const r1 = await runNodeAsync(updateScript, ["--home", home, "--api-url", srv.apiUrl, "--check", "--json"]);
      assert.equal(r1.status, 0);
      const d1 = JSON.parse(r1.stdout);
      assert.equal(d1.installed, "1.3.0");
      assert.equal(d1.latest, "9.9.9");
      assert.equal(d1.updateAvailable, true);

      fs.writeFileSync(path.join(userDir, ".graphite.json"), JSON.stringify({ version: "9.9.9" }));
      const r2 = await runNodeAsync(updateScript, ["--home", home, "--api-url", srv.apiUrl, "--check", "--json"]);
      assert.equal(r2.status, 0);
      const d2 = JSON.parse(r2.stdout);
      assert.equal(d2.updateAvailable, false);
    });
  } finally {
    await srv.close();
  }
});

test("updater --dry-run verifies SHA-256 without modifying installed files", async () => {
  const srv = await startMockReleaseServer({ tag: "v9.9.9", cssContent: "body{color:#fff}\n", jsContent: "window.__ok=1;\n" });
  try {
    await withSandbox(async ({ home, userDir }) => {
      fs.writeFileSync(path.join(userDir, ".graphite.json"), JSON.stringify({ version: "1.3.0" }));
      fs.writeFileSync(path.join(userDir, "custom.css"), "/* OLD */\n");
      const r = await runNodeAsync(updateScript, ["--home", home, "--api-url", srv.apiUrl, "--dry-run"]);
      assert.equal(r.status, 0, r.stderr);
      assert.match(r.stdout, /Verified SHA-256 checksums for 4 artifact/);
      assert.equal(fs.readFileSync(path.join(userDir, "custom.css"), "utf8"), "/* OLD */\n");
    });
  } finally {
    await srv.close();
  }
});

test("updater upgrades cleanly with SHA-256 verification and supports byte-exact rollback", async () => {
  const nextCss = "body{background:#191919}\n";
  const nextJs = "window.__v999=true;\n";
  const srv = await startMockReleaseServer({ tag: "v9.9.9", cssContent: nextCss, jsContent: nextJs });
  try {
    await withSandbox(async ({ home, userDir, promptDir, promptPath }) => {
      fs.mkdirSync(promptDir, { recursive: true });
      fs.writeFileSync(promptPath, "KEEP USER PROMPT\n");
      fs.writeFileSync(path.join(userDir, ".graphite.json"), JSON.stringify({ version: "1.3.0" }));
      fs.writeFileSync(path.join(userDir, "custom.css"), "/* V130 */\n");
      fs.writeFileSync(path.join(userDir, "custom.js"), "// V130\n");

      const r = await runNodeAsync(updateScript, ["--home", home, "--api-url", srv.apiUrl]);
      assert.equal(r.status, 0, r.stderr);
      assert.match(r.stdout, /Verified SHA-256 checksums for 4 artifact/);
      assert.equal(fs.readFileSync(path.join(userDir, "custom.css"), "utf8"), nextCss);
      assert.equal(fs.readFileSync(path.join(userDir, "custom.js"), "utf8"), nextJs);
      assert.equal(fs.readFileSync(promptPath, "utf8"), "KEEP USER PROMPT\n");
      assert.equal(JSON.parse(fs.readFileSync(path.join(userDir, ".graphite.json"), "utf8")).version, "9.9.9");

      runNode(uninstallScript, ["--home", home]);
      assert.equal(fs.readFileSync(path.join(userDir, "custom.css"), "utf8"), "/* V130 */\n");
      assert.equal(fs.readFileSync(path.join(userDir, "custom.js"), "utf8"), "// V130\n");
    });
  } finally {
    await srv.close();
  }
});

test("updater aborts on tampered SHA-256 checksum leaving user/ untouched", async () => {
  const srv = await startMockReleaseServer({ tag: "v9.9.9", cssContent: "body{color:red}\n", jsContent: "void 0;\n", tamperHash: true });
  try {
    await withSandbox(async ({ home, userDir }) => {
      fs.writeFileSync(path.join(userDir, ".graphite.json"), JSON.stringify({ version: "1.3.0" }));
      fs.writeFileSync(path.join(userDir, "custom.css"), "/* SAFE */\n");

      const r = await runNodeAsync(updateScript, ["--home", home, "--api-url", srv.apiUrl]);
      assert.equal(r.status, 1);
      assert.match(r.stderr, /Checksum mismatch for theme\/custom\.css/);
      assert.equal(fs.readFileSync(path.join(userDir, "custom.css"), "utf8"), "/* SAFE */\n");
    });
  } finally {
    await srv.close();
  }
});

test("installer disables official seasonal snow animation by default, respects manual user re-enable, and uninstall restores prior state", async () => {
  await withSandbox(async ({ home }) => {
    const appStoragePath =
      process.platform === "win32"
        ? path.join(home, "AppData", "Roaming", "Antigravity", "app_storage.json")
        : process.platform === "darwin"
        ? path.join(home, "Library", "Application Support", "Antigravity", "app_storage.json")
        : path.join(home, ".config", "Antigravity", "app_storage.json");
    fs.mkdirSync(path.dirname(appStoragePath), { recursive: true });
    fs.writeFileSync(appStoragePath, JSON.stringify({ "jetski.typeface": "google-sans" }, null, 2));

    runNode(installScript, ["--home", home]);
    const afterFirstInstall = JSON.parse(fs.readFileSync(appStoragePath, "utf8"));
    assert.equal(afterFirstInstall["jetski.seasonalTouches.enabled"], "false");
    assert.equal(afterFirstInstall["graphite.seasonalTouches.defaultOffSeeded"], "1");
    assert.equal(afterFirstInstall["jetski.typeface"], "google-sans");

    const firstBackup = JSON.parse(
      fs.readFileSync(path.join(home, ".gemini", "antigravity", "theme-patch", "user", ".graphite.json"), "utf8")
    ).backup;

    afterFirstInstall["jetski.seasonalTouches.enabled"] = "true";
    fs.writeFileSync(appStoragePath, JSON.stringify(afterFirstInstall, null, 2));
    runNode(installScript, ["--home", home]);
    const afterSecondInstall = JSON.parse(fs.readFileSync(appStoragePath, "utf8"));
    assert.equal(afterSecondInstall["jetski.seasonalTouches.enabled"], "true");

    runNode(uninstallScript, ["--home", home, "--backup", firstBackup]);
    const afterUninstall = JSON.parse(fs.readFileSync(appStoragePath, "utf8"));
    assert.equal("jetski.seasonalTouches.enabled" in afterUninstall, false);
    assert.equal("graphite.seasonalTouches.defaultOffSeeded" in afterUninstall, false);
    assert.equal(afterUninstall["jetski.typeface"], "google-sans");
  });
});

test("launch-antigravity.mjs --dry-run preserves saved proxy flags, appends loopback CDP args, and copies into runtimeDir", async () => {
  const launcherScript = path.join(repoRoot, "scripts", "launch-antigravity.mjs");
  await withSandbox(async ({ home }) => {
    runNode(installScript, ["--home", home]);
    const runtimeLauncher = path.join(home, ".gemini", "antigravity", "graphite", "launch-antigravity.mjs");
    assert.equal(fs.existsSync(runtimeLauncher), true);

    const profilePath = path.join(home, ".gemini", "antigravity", "graphite", "launch-profile.json");
    const fakeExe = path.join(home, "FakeAntigravity.exe");
    fs.writeFileSync(fakeExe, "stub");
    fs.writeFileSync(
      profilePath,
      JSON.stringify({
        exePath: fakeExe,
        proxyArgs: ["--proxy-server=http://127.0.0.1:7890", "--proxy-bypass-list=localhost;127.0.0.1;<local>", "--unsafe-secret=123"],
        proxyEnv: { HTTPS_PROXY: "http://127.0.0.1:7890; rm -rf /" }
      })
    );

    const stdout = runNode(launcherScript, ["--home", home, "--dry-run"]);
    const plan = JSON.parse(stdout);
    assert.equal(plan.exePath, fakeExe);
    assert.deepEqual(plan.args, [
      "--proxy-server=http://127.0.0.1:7890",
      "--proxy-bypass-list=localhost;127.0.0.1;<local>",
      "--remote-debugging-port=0",
      "--remote-debugging-address=127.0.0.1"
    ]);
    assert.deepEqual(plan.proxyEnv, {
      HTTP_PROXY: "http://127.0.0.1:7890",
      http_proxy: "http://127.0.0.1:7890",
      HTTPS_PROXY: "http://127.0.0.1:7890",
      https_proxy: "http://127.0.0.1:7890",
      ALL_PROXY: "http://127.0.0.1:7890",
      all_proxy: "http://127.0.0.1:7890",
      NO_PROXY: "localhost,127.0.0.1,::1",
      no_proxy: "localhost,127.0.0.1,::1"
    });
  });

  for (const rel of ["scripts/install.mjs", "scripts/launch-antigravity.mjs", "scripts/daemon.mjs"]) {
    const src = fs.readFileSync(path.join(repoRoot, rel), "utf8");
    assert.equal(/TargetPath\s*=\s*"\$env:WINDIR\\\\System32\\\\cmd\.exe"/i.test(src), false, `${rel} must never set shortcut TargetPath to cmd.exe`);
  }
});

test("installer auto-provisions SIL-OFL variable fonts via --font-dir, daemon serves loopback @font-face hot-load, --skip-fonts opts out, and uninstall restores clean state", async () => {
  const buildFakeVariableTtf = (tag) => {
    const buf = Buffer.alloc(64);
    buf.writeUInt32BE(0x00010000, 0);
    buf.writeUInt16BE(2, 4);
    buf.write("head", 12, 4, "ascii");
    buf.write("fvar", 28, 4, "ascii");
    buf.write(tag, 44, Math.min(20, tag.length), "ascii");
    return buf;
  };
  const encodeWsText = (str) => {
    const payload = Buffer.from(str, "utf8");
    if (payload.length < 126) return Buffer.concat([Buffer.from([0x81, payload.length]), payload]);
    if (payload.length < 65536) {
      const hdr = Buffer.alloc(4);
      hdr[0] = 0x81;
      hdr[1] = 126;
      hdr.writeUInt16BE(payload.length, 2);
      return Buffer.concat([hdr, payload]);
    }
    const hdr = Buffer.alloc(10);
    hdr[0] = 0x81;
    hdr[1] = 127;
    hdr.writeBigUInt64BE(BigInt(payload.length), 2);
    return Buffer.concat([hdr, payload]);
  };

  await withSandbox(async ({ home }) => {
    const fontSrcDir = path.join(home, "mock-vf-src");
    fs.mkdirSync(fontSrcDir, { recursive: true });
    fs.writeFileSync(path.join(fontSrcDir, "InterVariable.ttf"), buildFakeVariableTtf("INTER-VF"));
    fs.writeFileSync(path.join(fontSrcDir, "NotoSansSC-VF.ttf"), buildFakeVariableTtf("NOTOSC-VF"));
    fs.writeFileSync(path.join(fontSrcDir, "GoogleSansCode-VF.ttf"), buildFakeVariableTtf("GSCODE-VF"));

    const skipOut = runNode(installScript, ["--home", home, "--font-dir", fontSrcDir, "--skip-fonts"]);
    const fontsRuntime = path.join(home, ".gemini", "antigravity", "graphite", "fonts");
    assert.equal(fs.existsSync(path.join(fontsRuntime, "NotoSansSC-VF.ttf")), false, "--skip-fonts must skip font provisioning");
    assert.match(skipOut, /Theme user folder/);

    const instOut = runNode(installScript, ["--home", home, "--font-dir", fontSrcDir]);
    assert.match(instOut, /Variable font suite: Inter \/ Google Sans Code \/ Noto Sans SC/);
    assert.equal(fs.existsSync(path.join(fontsRuntime, "InterVariable.ttf")), true);
    assert.equal(fs.existsSync(path.join(fontsRuntime, "NotoSansSC-VF.ttf")), true);
    assert.equal(fs.existsSync(path.join(fontsRuntime, "GoogleSansCode-VF.ttf")), true);
    assert.equal(fs.existsSync(path.join(fontsRuntime, "OFL-1.1.txt")), true);

    const evaluated = [];
    let fetchedStatus = 0;
    const cdpServer = http.createServer((_req, res) => {
      res.writeHead(404);
      res.end();
    });
    const openSockets = new Set();
    cdpServer.on("upgrade", (req, socket) => {
      openSockets.add(socket);
      socket.on("error", () => {});
      socket.on("close", () => openSockets.delete(socket));
      const accept = crypto
        .createHash("sha1")
        .update(String(req.headers["sec-websocket-key"]) + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11")
        .digest("base64");
      socket.write(
        [
          "HTTP/1.1 101 Switching Protocols",
          "Upgrade: websocket",
          "Connection: Upgrade",
          `Sec-WebSocket-Accept: ${accept}`,
          "\r\n"
        ].join("\r\n")
      );
      let rx = Buffer.alloc(0);
      socket.on("data", async (chunk) => {
        rx = Buffer.concat([rx, chunk]);
        while (rx.length >= 2) {
          const opcode = rx[0] & 0x0f;
          const masked = (rx[1] & 0x80) !== 0;
          let len = rx[1] & 0x7f;
          let off = 2;
          if (len === 126) {
            if (rx.length < 4) return;
            len = rx.readUInt16BE(2);
            off = 4;
          } else if (len === 127) {
            if (rx.length < 10) return;
            len = Number(rx.readBigUInt64BE(2));
            off = 10;
          }
          const maskLen = masked ? 4 : 0;
          if (rx.length < off + maskLen + len) return;
          const body = Buffer.from(rx.subarray(off + maskLen, off + maskLen + len));
          if (masked) {
            const mask = rx.subarray(off, off + 4);
            for (let i = 0; i < body.length; i++) body[i] ^= mask[i & 3];
          }
          rx = rx.subarray(off + maskLen + len);
          if (opcode === 0x08) {
            socket.end();
            return;
          }
          if (opcode !== 0x01) continue;
          const msg = JSON.parse(body.toString("utf8"));
          let result = {};
          if (msg.method === "Target.getTargets") {
            result = { targetInfos: [{ targetId: "page-f1", type: "page", url: "http://127.0.0.1:52172/index.html" }] };
          } else if (msg.method === "Target.attachToTarget") {
            result = { sessionId: "sess-page-f1" };
          } else if (msg.method === "Runtime.evaluate") {
            evaluated.push(msg.params.expression);
            const urlMatch = msg.params.expression.match(/http:\/\/127\.0\.0\.1:(\d+)\/NotoSansSC-VF\.ttf/);
            if (urlMatch && !fetchedStatus) {
              try {
                const r = await fetch(`http://127.0.0.1:${urlMatch[1]}/NotoSansSC-VF.ttf`);
                fetchedStatus = r.status;
              } catch {}
            }
            result = { result: { type: "object", value: { ok: true } } };
          }
          const reply = msg.sessionId ? { id: msg.id, sessionId: msg.sessionId, result } : { id: msg.id, result };
          socket.write(encodeWsText(JSON.stringify(reply)));
        }
      });
    });
    await new Promise((resolve) => cdpServer.listen(0, "127.0.0.1", resolve));
    const { port } = cdpServer.address();
    try {
      const portFile = path.join(home, "DevToolsActivePort");
      fs.writeFileSync(portFile, `${port}\n/devtools/browser/mock-font-ag\n`);
      const injOut = await runNodeAsync(daemonScript, ["--home", home, "--port-file", portFile, "--once"]);
      assert.equal(injOut.status, 0, injOut.stderr);
      assert.equal(evaluated.length, 1);
      assert.match(evaluated[0], /suzhe-graphite-fonts/);
      assert.match(evaluated[0], /NotoSansSC-VF\.ttf/);
      assert.match(evaluated[0], /InterVariable\.ttf/);
      assert.match(evaluated[0], /GoogleSansCode-VF\.ttf/);
      assert.match(evaluated[0], /GraphiteCircled/);
      assert.match(evaluated[0], /U\+0000-245F,U\+2500-2775,U\+2794-10FFFF/);
      assert.equal(fetchedStatus, 200, "loopback font server must serve NotoSansSC-VF.ttf with HTTP 200");

      const cleanOut = await runNodeAsync(daemonScript, ["--home", home, "--port-file", portFile, "--cleanup"]);
      assert.equal(cleanOut.status, 0, cleanOut.stderr);
      assert.match(evaluated[1], /suzhe-graphite-fonts/);
    } finally {
      for (const s of openSockets) {
        try {
          s.destroy();
        } catch {}
      }
      await new Promise((resolve) => cdpServer.close(resolve));
    }

    runNode(uninstallScript, ["--home", home]);
    assert.equal(fs.existsSync(fontsRuntime), false);
    if (process.platform === "linux") {
      assert.equal(fs.existsSync(path.join(home, ".local", "share", "fonts", "suzhe-graphite", "NotoSansSC-VF.ttf")), false);
    }
  });
});

test("installer deploys i18n.zh-CN.json, honors --ui-lang auto|zh|en, daemon injects i18nZhRaw & osLocale, and uninstall cleans up", async () => {
  await withSandbox(async ({ home, userDir }) => {
    const i18nTarget = path.join(userDir, "i18n.zh-CN.json");
    const cfgPath = path.join(userDir, "config.json");
    const expectedDict = fs.readFileSync(path.join(repoRoot, "theme", "i18n.zh-CN.json"), "utf8");

    runNode(installScript, ["--home", home, "--skip-fonts", "--ui-lang", "zh"]);
    assert.equal(fs.existsSync(i18nTarget), true);
    assert.equal(fs.readFileSync(i18nTarget, "utf8"), expectedDict);
    assert.equal(JSON.parse(fs.readFileSync(cfgPath, "utf8")).uiLang, "zh-CN");
    assert.equal(JSON.parse(fs.readFileSync(cfgPath, "utf8")).modules.i18n, false);

    const evaluated = [];
    const openSockets = new Set();
    const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
    const encodeWsText = (str) => {
      const payload = Buffer.from(str, "utf8");
      if (payload.length < 126) return Buffer.concat([Buffer.from([0x81, payload.length]), payload]);
      const hdr = Buffer.alloc(4);
      hdr[0] = 0x81;
      hdr[1] = 126;
      hdr.writeUInt16BE(payload.length, 2);
      return Buffer.concat([hdr, payload]);
    };
    const cdpServer = http.createServer((req, res) => {
      res.writeHead(404);
      res.end();
    });
    cdpServer.on("upgrade", (req, socket) => {
      openSockets.add(socket);
      socket.on("error", () => {});
      socket.on("close", () => openSockets.delete(socket));
      const key = req.headers["sec-websocket-key"];
      const accept = crypto.createHash("sha1").update(key + WS_GUID).digest("base64");
      socket.write(
        "HTTP/1.1 101 Switching Protocols\r\n" +
          "Upgrade: websocket\r\n" +
          "Connection: Upgrade\r\n" +
          `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
      );
      let rx = Buffer.alloc(0);
      socket.on("data", (chunk) => {
        rx = Buffer.concat([rx, chunk]);
        while (rx.length >= 2) {
          const opcode = rx[0] & 0x0f;
          const masked = (rx[1] & 0x80) !== 0;
          let len = rx[1] & 0x7f;
          let off = 2;
          if (len === 126) {
            if (rx.length < 4) return;
            len = rx.readUInt16BE(2);
            off = 4;
          } else if (len === 127) {
            if (rx.length < 10) return;
            len = Number(rx.readBigUInt64BE(2));
            off = 10;
          }
          const maskLen = masked ? 4 : 0;
          if (rx.length < off + maskLen + len) return;
          const body = Buffer.from(rx.subarray(off + maskLen, off + maskLen + len));
          if (masked) {
            const mask = rx.subarray(off, off + 4);
            for (let i = 0; i < body.length; i++) body[i] ^= mask[i & 3];
          }
          rx = rx.subarray(off + maskLen + len);
          if (opcode === 0x08) {
            socket.end();
            return;
          }
          if (opcode !== 0x01) continue;
          const msg = JSON.parse(body.toString("utf8"));
          let result = {};
          if (msg.method === "Target.getTargets") {
            result = { targetInfos: [{ targetId: "page-i1", type: "page", url: "http://127.0.0.1:52172/index.html" }] };
          } else if (msg.method === "Target.attachToTarget") {
            result = { sessionId: "sess-page-i1" };
          } else if (msg.method === "Runtime.evaluate") {
            evaluated.push(msg.params.expression);
            result = { result: { type: "object", value: { ok: true } } };
          }
          const reply = msg.sessionId ? { id: msg.id, sessionId: msg.sessionId, result } : { id: msg.id, result };
          socket.write(encodeWsText(JSON.stringify(reply)));
        }
      });
    });
    await new Promise((resolve) => cdpServer.listen(0, "127.0.0.1", resolve));
    const { port } = cdpServer.address();
    try {
      const portFile = path.join(home, "DevToolsActivePort");
      fs.writeFileSync(portFile, `${port}\n/devtools/browser/mock-i18n-ag\n`);
      const injOut = await runNodeAsync(daemonScript, ["--home", home, "--port-file", portFile, "--once"]);
      assert.equal(injOut.status, 0, injOut.stderr);
      assert.equal(evaluated.length, 1);
      assert.match(evaluated[0], /I18N_ZH_RAW/);
      assert.match(evaluated[0], /OS_LOCALE/);
      assert.match(evaluated[0], /New Conversation/);
      assert.match(evaluated[0], /新建对话/);
    } finally {
      for (const s of openSockets) {
        try {
          s.destroy();
        } catch {}
      }
      await new Promise((resolve) => cdpServer.close(resolve));
    }

    runNode(installScript, ["--home", home, "--skip-fonts", "--ui-lang", "en"]);
    assert.equal(JSON.parse(fs.readFileSync(cfgPath, "utf8")).uiLang, "en");

    runNode(uninstallScript, ["--home", home]);
    assert.equal(fs.existsSync(i18nTarget), true, "uninstall from second install restores prior i18n.zh-CN.json");
  });

  await withSandbox(({ home, userDir }) => {
    const i18nTarget = path.join(userDir, "i18n.zh-CN.json");
    runNode(installScript, ["--home", home, "--skip-fonts"]);
    assert.equal(fs.existsSync(i18nTarget), true);
    runNode(uninstallScript, ["--home", home]);
    assert.equal(fs.existsSync(i18nTarget), false, "uninstall from fresh install removes i18n.zh-CN.json");
  });
});
