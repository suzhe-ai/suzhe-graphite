#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const portFile = (() => {
  if (process.env.ANTIGRAVITY_DEVTOOLS_PORT_FILE) return process.env.ANTIGRAVITY_DEVTOOLS_PORT_FILE;
  if (process.platform === "win32") return path.join(process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"), "Antigravity", "DevToolsActivePort");
  if (process.platform === "darwin") return path.join(os.homedir(), "Library", "Application Support", "Antigravity", "DevToolsActivePort");
  return path.join(os.homedir(), ".config", "Antigravity", "DevToolsActivePort");
})();

if (!fs.existsSync(portFile)) {
  console.error(`DevToolsActivePort not found at ${portFile}. Start Antigravity with --remote-debugging-port=0 (the theme patch does this for you).`);
  process.exit(1);
}

const port = fs.readFileSync(portFile, "utf8").split("\n")[0].trim();
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const target =
  targets.find((t) => t.type === "page" && /^https?:\/\/127\.0\.0\.1:/.test(t.url) && t.title && t.title.includes("Antigravity")) ||
  targets.find((t) => t.type === "page" && /^https?:\/\/127\.0\.0\.1:/.test(t.url));
if (!target) {
  console.error("No Antigravity window found.");
  process.exit(1);
}

const ws = new WebSocket(target.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const traceEvents = [];
let traceDone;
ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
  if (msg.method === "Tracing.dataCollected") traceEvents.push(...msg.params.value);
  if (msg.method === "Tracing.tracingComplete") traceDone();
};
const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })); });
const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result.result.value;
await new Promise((resolve) => { ws.onopen = resolve; });

const insertion = await evaluate(`(() => {
  const run = (parent) => {
    if (!parent) return null;
    const samples = [];
    for (let i = 0; i < 7; i++) {
      const node = document.createElement("div");
      const start = performance.now();
      parent.appendChild(node);
      void getComputedStyle(node).color;
      samples.push(performance.now() - start);
      node.remove();
      void getComputedStyle(document.body).color;
    }
    samples.sort((a, b) => a - b);
    return +samples[3].toFixed(2);
  };
  const q = (s) => document.querySelector(s);
  const turns = document.querySelectorAll("[data-turn-content]");
  return {
    body: run(document.body),
    sidebar: run(q('[data-sidebar-scroll-container="true"]')),
    mainContent: run(q("[data-main-content-body]")),
    conversation: run(q('[data-testid="conversation-view"]')),
    turnList: run(turns.length ? turns[turns.length - 1].parentElement : null),
    markdown: run([...document.querySelectorAll("[data-markdown-root]")].pop() || null),
    composer: run(q(".agy-composer-footer"))
  };
})()`);

const audit = await evaluate(`(() => {
  let invalidators = 0;
  const walk = (rules) => {
    for (const rule of rules) {
      const s = rule.selectorText || "";
      if (s.includes(":not(:has(") || s.includes("data-ag-metrics-active") || (s.includes(":has(") && (s.includes(":empty") || s.includes(":dir(")))) invalidators++;
      if (rule.cssRules) walk(rule.cssRules);
    }
  };
  for (const sheet of document.styleSheets) { try { walk(sheet.cssRules); } catch {} }
  const mdCopies = [...document.querySelectorAll("style")].filter((s) => !s.id && s.textContent.includes(".markdown-alert")).length;
  return {
    elements: document.getElementsByTagName("*").length,
    styleSheets: document.styleSheets.length,
    globalInvalidatorRules: invalidators,
    activeMarkdownStyleCopies: mdCopies,
    bodyInlineVariables: [...document.body.style].filter((p) => p.startsWith("--")).length,
    visibility: document.visibilityState
  };
})()`);

const traceDurationMs = 2500;
const finished = new Promise((resolve) => { traceDone = resolve; });
await send("Tracing.start", { transferMode: "ReportEvents", traceConfig: { includedCategories: ["toplevel", "devtools.timeline"] } });
await new Promise((resolve) => setTimeout(resolve, traceDurationMs));
await send("Tracing.end");
await finished;
const recalcs = traceEvents.filter((e) => e.name === "UpdateLayoutTree" && e.ph === "X");
const idle = {
  windowMs: traceDurationMs,
  recalcCount: recalcs.length,
  recalcTotalMs: +(recalcs.reduce((a, e) => a + e.dur, 0) / 1000).toFixed(1),
  largestRecalcElements: Math.max(0, ...recalcs.map((e) => e.args?.elementCount || 0))
};

const report = { capturedAt: new Date().toISOString(), insertionMs: insertion, audit, idle };
console.log(JSON.stringify(report, null, 2));

const budget = [];
for (const [where, ms] of Object.entries(insertion)) if (ms !== null && ms > 4) budget.push(`insertion into ${where} took ${ms}ms (budget 4ms)`);
if (audit.globalInvalidatorRules > 0) budget.push(`${audit.globalInvalidatorRules} global-invalidating CSS rules are active`);
if (audit.activeMarkdownStyleCopies > 0) budget.push(`${audit.activeMarkdownStyleCopies} duplicated markdown style sheets are active`);
if (idle.largestRecalcElements > 500) budget.push(`idle recalc touched ${idle.largestRecalcElements} elements`);
console.log(budget.length ? `\nBudget warnings:\n- ${budget.join("\n- ")}` : "\nAll performance budgets met.");

ws.close();
process.exit(budget.length ? 2 : 0);
