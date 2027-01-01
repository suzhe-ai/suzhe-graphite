import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const css = fs.readFileSync(path.join(repoRoot, "theme", "custom.css"), "utf8");
const js = fs.readFileSync(path.join(repoRoot, "theme", "custom.js"), "utf8");

test("browser-hole transparency guards protect html, body, macOS shell, and sidebar", () => {
  const darkRootBlock = css.match(/html:is\(#cd#cd#cd,\s*\*\)\[data-ag-theme-mode="dark"\][\s\S]*?\n\}/);
  assert.ok(darkRootBlock, "dark token root block should exist");
  assert.doesNotMatch(darkRootBlock[0], /^\s*background-color\s*:/m, "html dark token block must not paint opaque background-color");

  const lightRootBlock = css.match(/html:is\(#cd#cd#cd,\s*\*\)\s*body:not\(\.dark\)\s*\{[\s\S]*?\n\}/);
  assert.ok(lightRootBlock, "light token root block should exist");
  assert.doesNotMatch(lightRootBlock[0], /^\s*background-color\s*:/m, "unconditional light body block must not paint opaque background-color");

  assert.match(
    css,
    /body\.dark:not\(\[data-has-browser-hole="true"\]\):not\(\[data-has-drawer-browser-hole="true"\]\):not\(\[data-has-three-layer-browser-hole="true"\]\)\s*\{[^}]*background-color:\s*#191919\s*!important/
  );
  assert.match(
    css,
    /body:not\(\.dark\):not\(\[data-has-browser-hole="true"\]\):not\(\[data-has-drawer-browser-hole="true"\]\):not\(\[data-has-three-layer-browser-hole="true"\]\)\s*\{[^}]*background-color:\s*var\(--cd-surface-0\)\s*!important/
  );
  assert.match(
    css,
    /body\[data-has-browser-hole="true"\][\s\S]*?--body-background:\s*transparent\s*!important[\s\S]*?background-color:\s*transparent\s*!important/
  );
  assert.match(
    css,
    /html\[data-cd-os="mac"\]:is\(#cd#cd#cd#cd,\s*\*\)\s*body:not\(\[data-has-browser-hole="true"\]\)[\s\S]*?\.agy-shell:not\(\[data-has-browser-hole="true"\]\)/
  );
  assert.match(
    css,
    /body\.dark\s+\.bg-sidebar:not\(\[data-has-browser-hole="true"\]\)[\s\S]*?:not\(\.browser-hole-ancestor\)\s*\{[^}]*background-color:\s*#1F1F1F\s*!important/
  );
  assert.match(
    css,
    /body:not\(\.dark\)\s+\.bg-sidebar:not\(\[data-has-browser-hole="true"\]\)[\s\S]*?:not\(\.browser-hole-ancestor\)\s*\{[^}]*background-color:\s*#FAFAFA\s*!important/
  );
});

test("floating composer host mirrors overview-panel-reserve and preserves conversation-nav-reserve", () => {
  assert.match(
    css,
    /\[data-testid="conversation-view"\]\s*>\s*\.flex-shrink-0\.pb-4\.gap-2\s*\{[^}]*box-sizing:\s*border-box\s*!important[^}]*padding-right:\s*calc\(var\(--overview-panel-reserve,\s*0px\)\s*\+\s*1rem\)\s*!important/
  );
  assert.match(
    css,
    /\[data-testid="conversation-view"\]\[data-cd-odd-w="1"\]\s+\[data-testid="autoscroll-viewport"\]\s*\{[^}]*padding-left:\s*calc\(var\(--conversation-nav-reserve,\s*0px\)\s*\+\s*15px\)\s*!important/
  );
  assert.match(
    css,
    /\[data-testid="conversation-view"\]\[data-cd-odd-w="1"\]\s*>\s*\.flex-shrink-0\.pb-4\.gap-2\s*\{[^}]*padding-left:\s*calc\(var\(--conversation-nav-reserve,\s*0px\)\s*\+\s*15px\)\s*!important/
  );
});

test("Powertools composer overlays are excluded from attachment tagging and escaped rings stay hidden", () => {
  assert.match(css, /\.surface-composer\s+\[data-agy-powertools-root="ring"\]/);
  assert.match(css, /\[id="antigravity\.agentSidePanelInputBox"\]\s+\[data-agy-powertools-root="ring"\]/);
  assert.match(js, /ch\.hasAttribute\("data-agy-powertools-root"\)/);
  assert.match(js, /ch\.classList\.contains\("agy-quota-halo-root"\)/);
  assert.match(js, /ch\.classList\.contains\("voice-glow-ring"\)/);
});

test("status dots use leak-free CSS keyframes with zero infinite WAAPI animations", () => {
  assert.doesNotMatch(js, /iterations\s*:\s*Infinity/);
  assert.match(css, /@keyframes cd-wm-play-a/);
  assert.match(css, /@keyframes cd-wm-play-b/);
  assert.match(css, /steps\(110,\s*jump-none\)/);
  assert.match(js, /graphite-25-stage-sheets/);
});

test("cross-platform typography stack isolates Win32 fonts and avoids optimizeLegibility", () => {
  assert.match(css, /:root\s*\{[^}]*--cd-sans:\s*"GraphiteCircled",\s*-apple-system,\s*BlinkMacSystemFont/);
  assert.match(css, /html\[data-ag-os="win32"\][^{]*\{[^}]*--cd-sans:\s*"GraphiteCircled",\s*"Inter"/);
  assert.doesNotMatch(css, /text-rendering\s*:\s*optimizeLegibility/i);
  assert.doesNotMatch(css, /\.bg-sidebar\s*\{[^}]*Segoe UI/);
  assert.doesNotMatch(js, /getClientRects\s*\(\)/);
});

test("240Hz tactile responsiveness removes sidebar/menu hover trails and keeps 0ms active press", () => {
  assert.match(css, /html body button:active/);
  assert.match(css, /\[data-testid="conversation-row-sidebar"\][^{]*\{[^}]*transition:\s*none\s*!important/);
  assert.match(css, /\[role="menuitem"\],[^{]*\[role="option"\][^{]*\{[^}]*transition:\s*none\s*!important/);
  assert.doesNotMatch(css, /\[data-testid="conversation-list-sidebar"\]\s*\{[^}]*contain:\s*layout/);
});

test("scroll hot-paths avoid forced win-controls reflow and menus enforce 12px/8px/4px concentric radii", () => {
  assert.doesNotMatch(js, /const scan = \(\) => \{[\s\S]{0,120}_syncWinControls\(\)/);
  assert.match(js, /cur\.hasAttribute\("data-ag-plugin-ui"\)\s*\|\|\s*cur\.getAttribute\("data-lexical-editor"\)\s*===\s*"true"/);
  assert.match(css, /body\.dark \[role="menu"\],\s*html:is\(#cd#cd#cd, \*\) body\.dark \[role="listbox"\]:not\(:empty\):not\(\[data-base-ui-inert\]\)\s*\{[^}]*border-radius:\s*12px\s*!important;\s*padding:\s*4px\s*!important/);
  assert.match(css, /body\.dark \[role="menuitem"\],\s*html:is\(#cd#cd#cd, \*\) body\.dark \[role="option"\]\s*\{[^}]*border-radius:\s*8px\s*!important/);
  assert.match(css, /transform:\s*scale\(0\.97\)\s*!important/);
});

test("top scroll fade skirt, directional popover anchor, Graphite blue selection, and empty listbox guard", () => {
  assert.match(css, /\[data-testid="conversation-view"\] > \.relative\.self-stretch\.flex-grow::before/);
  assert.match(css, /\.agy-overlay\[data-side="top"\]\[data-align="start"\]\s*\{[^}]*transform-origin:\s*bottom left/);
  assert.match(css, /::selection\s*\{[^}]*var\(--cd-selection\)/);
  assert.match(css, /--cd-selection:\s*rgba\(37,\s*125,\s*224,\s*0\.35\)/);
  assert.match(css, /\[role="listbox"\]:is\(:empty, \[data-base-ui-inert\]\)/);
  assert.match(css, /\[data-testid="user-message-content"\] :not\(pre\):not\(\.code-block\) > code/);
});

test("cold-boot sidebar overlap guard, adaptive missing-Turbo composer grid, and 0ms rigid menus", () => {
  assert.match(css, /\[data-testid="conversation-row-sidebar"\]\s*\{[^}]*max-height:\s*34px\s*!important;[^}]*overflow:\s*hidden\s*!important/);
  assert.match(css, /\[data-testid="conversation-row-sidebar"\] \.flex-col > :nth-child\(n\+2\)\s*\{[^}]*display:\s*none\s*!important/);
  assert.match(css, /\[data-cd-comp-perm="0"\] \[data-cd-comp-model="1"\]/);
  assert.match(css, /\.agy-overlay,\s*\.agy-overlay\[data-starting-style\]\s*\{[^}]*opacity:\s*1\s*!important;[^}]*transition:\s*none\s*!important/);
  assert.match(js, /nudgeSidebarVirtualizer/);
});

test("Graphite surface palette, split-pane top-right header reserve, and right-anchored in-place bubble enter", () => {
  assert.match(css, /body\.dark \.agy-user-bubble\s*\{[^}]*background-color:\s*#252525\s*!important;[^}]*border:\s*0\s*!important;[^}]*border-radius:\s*12px\s*!important/);
  assert.match(css, /body\.dark \[data-testid="user-message-content"\]\s*\{[^}]*background-color:\s*#252525\s*!important/);
  assert.match(css, /body\.dark \[data-testid="step-plan"\]\s*\{[^}]*background-color:\s*transparent\s*!important/);
  assert.match(css, /body\.dark \.surface-composer-card\[data-cd-comp-card="1"\]::before\s*\{[^}]*background-color:\s*#303030/);
  assert.match(css, /body\.dark \.surface-composer-card \[data-lexical-editor="true"\]\s*\{[^}]*background-color:\s*#303030\s*!important/);
  assert.match(css, /body\.dark \[data-testid="send-button"\]\s*\{[^}]*background-color:\s*#C6613F\s*!important/);
  assert.match(css, /body\.dark \[data-markdown-root\][\s\S]*?color:\s*#EFEFEF\s*!important/);
  assert.match(css, /body\.dark \[data-testid="conversation-row-sidebar"\] \.truncate\s*\{[^}]*color:\s*#EFEFEF\s*!important/);
  assert.match(css, /body\.dark \.bg-sidebar[\s\S]*?font-variation-settings:\s*"wght" 435\s*!important/);
  assert.match(css, /\[data-tiling-pane="top"\]\[data-edge-right\]\) \[data-testid="pane-titlebar-toolbar"\]/);
  assert.match(css, /\[data-markdown-root\] :is\(td, th\) :not\(pre\):not\(\.code-block\) > code/);
  assert.match(css, /--cd-overshoot-ease:\s*cubic-bezier\(0\.34,\s*1\.3,\s*0\.64,\s*1\)/);
  assert.match(css, /@keyframes cd-bubble-enter\s*\{\s*0%\s*\{\s*opacity:\s*0\.92;\s*\}\s*100%\s*\{\s*opacity:\s*1;\s*\}\s*\}/);
  assert.doesNotMatch(css, /cd-imessage/);
  assert.match(css, /\[data-testid="agent-embed-iframe"\]/);
  assert.match(css, /body\.dark \[data-markdown-root\] :not\(pre\):not\(\.code-block\) > code[\s\S]*?border:\s*0\s*!important/);
  assert.match(js, /cd-bubble-enter/);
  assert.match(js, /cd-turn-launched/);
  assert.doesNotMatch(js, /cd-imessage|cd-composer-fired/);
});

test("28-dimension Graphite desktop visual craft preserves colorful Gemini icon and 240Hz invariants", () => {
  assert.match(css, /\[data-testid="model-selector-icon"\][\s\S]*?filter:\s*none\s*!important;[\s\S]*?opacity:\s*1\s*!important/);
  assert.match(css, /\[data-pane-unfocused\] \[data-testid="model-selector-icon"\]\s*\{[^}]*opacity:\s*1\s*!important;[^}]*filter:\s*none\s*!important/);
  assert.match(css, /body\.dark \[data-testid="changed-files-card"\]/);
  assert.match(css, /body\.dark \[data-testid="changed-files-card-review"\]\s*\{[^}]*background-color:\s*rgba\(255,\s*255,\s*255,\s*0\.075\)\s*!important/);
  assert.match(css, /\[data-testid="user-message-media-scroll"\] img[\s\S]*?outline:\s*1px solid rgba\(255,\s*255,\s*255,\s*0\.10\)\s*!important/);
  assert.match(css, /body\.dark \.agy-takeover-card,[\s\S]*?background-color:\s*#242424\s*!important/);
  assert.match(css, /body\.dark :is\(\[data-testid="ask-question-option"\],\s*\[data-cd-ask-writein-row="1"\]\)\s*\{[^}]*background-color:\s*transparent\s*!important/);
  assert.match(css, /animation:\s*cd-shimmer-band 3000ms linear infinite !important/);
  assert.match(css, /--syntax-keyword:\s*#C678DD\s*!important/);
  assert.match(css, /--syntax-string:\s*#98C379\s*!important/);
  assert.match(css, /--syntax-function:\s*#61AEEE\s*!important/);
  assert.match(css, /body\.dark \[data-markdown-root\] a\s*\{[^}]*color:\s*#6AABF1\s*!important;[^}]*text-decoration-color:\s*rgba\(106,\s*171,\s*241,\s*0\.38\)\s*!important/);
  assert.match(css, /body\.dark kbd\s*\{[^}]*border-color:\s*#3A3A3A\s*!important/);
  assert.match(css, /\.markdown-alert\.markdown-alert-note/);
  assert.match(css, /\[data-markdown-root\] details\s*\{/);
  assert.match(css, /\[data-markdown-root\] :is\(\.katex-display,\s*\.md-math-display\)/);
  assert.match(css, /group-data-\\\[pane-unfocused\\\]\\\/pane\\:opacity-75/);
  assert.match(css, /--cdr-accent:\s*#C6613F;/);
  assert.match(css, /height:\s*28px;\s*z-index:\s*12;/);
  assert.match(css, /top:\s*-28px;\s*height:\s*28px;/);
  assert.match(css, /\.cd-drag-over\) \.surface-composer-card\[data-cd-comp-card="1"\]::before/);
  assert.match(css, /body \[role="switch"\]\[aria-checked="true"\][\s\S]*?background-color:\s*#257DE0\s*!important/);
  assert.match(css, /body\.dark \[data-testid="status-unread-dot"\] > div:last-child\s*\{[^}]*background-color:\s*#519CED\s*!important/);
  assert.match(js, /cd-scroll-flash/);
  assert.match(js, /cd-drag-over/);
  assert.match(js, /__cdPatchGen/);
  assert.match(js, /data-cd-legacy-parked/);
  assert.match(js, /bottom-terminal-panel/);
  assert.match(js, /agy-live-dock-slot:has\(\+ \.surface-composer\)/);
  assert.match(js, /div:has\(> \[data-lexical-editor="true"\]\)/);
  assert.match(css, /\.cd-rail:not\(\[data-cd-gen\]\)/);
});

test("narrow-viewport composer keeps 16px safe gutters and attachment strip spans full row flush-left", () => {
  assert.doesNotMatch(css, /width:\s*calc\(100%\s*\+\s*3[28]px\)\s*!important/);
  assert.doesNotMatch(css, /margin-left:\s*-1[89]px\s*!important/);
  assert.match(css, /max-width:\s*calc\(max\(30vw,\s*var\(--max-conversation-width,\s*48rem\)\)\s*\+\s*32px\)\s*!important/);
  assert.match(css, /\.surface-composer-card\[data-cd-comp-card="1"\] > \[data-cd-comp-editor="1"\]\s*\{\s*display:\s*contents\s*!important/);
  assert.match(css, /\[data-testid="input-attachment-remove"\][\s\S]*?backdrop-filter:\s*none\s*!important/);
  assert.doesNotMatch(css, /body:not\(\.dark\)\s+\.surface-composer\s+\.rounded-lg/);
  assert.match(css, /\[data-cd-comp-editor="1"\] > \.rounded-lg\s*\{[^}]*background-color:\s*transparent\s*!important/);
  assert.match(
    css,
    /body:not\(\[data-cd-page="home"\]\) \.surface-composer-card\[data-cd-comp-card="1"\] \[data-cd-comp-add="1"\]\s*\{[^}]*align-self:\s*center\s*!important;[^}]*margin:\s*0 0 0 10px\s*!important/
  );
  assert.doesNotMatch(
    css,
    /body:not\(\[data-cd-page="home"\]\) \.surface-composer-card\[data-cd-comp-card="1"\] \[data-cd-comp-add="1"\]\s*\{[^}]*margin:\s*0 0 [79]px/
  );
  assert.match(
    css,
    /html\[data-cd-win-controls="1"\][\s\S]*?\.agy-inset-shell \[data-side-panel-strip\]\s*\{[^}]*padding-right:\s*calc\(max\(72px,\s*var\(--right-cluster-width,\s*76px\)\)\s*\+\s*var\(--cd-win-reserve,\s*104px\)\)\s*!important/
  );
  assert.match(
    css,
    /html\[data-cd-win-controls="native"\][\s\S]*?\.agy-inset-shell \[data-side-panel-strip\]\s*\{[^}]*padding-right:\s*max\(140px,\s*var\(--right-cluster-width,\s*144px\)\)\s*!important/
  );
  assert.match(css, /\[data-testid="custom-window-controls"\]\s*\{[^}]*z-index:\s*100000\s*!important/);
  assert.match(js, /windowControlsOverlay/);
  assert.match(js, /setTitleBarOverlay/);
  assert.match(css, /body \[data-side-panel-strip\]\s*\{[^}]*height:\s*44px\s*!important/);
  assert.match(css, /\[data-testid="side-panel-drag-spacer"\]\s*\{[^}]*min-width:\s*0\s*!important/);
  assert.match(js, /data-cd-comp-lex/);
});

test("companion global prompts enforce 4-section cadence, autonomous skill routing, and privacy cleanliness", () => {
  const promptZh = fs.readFileSync(path.join(repoRoot, "prompts", "GEMINI.md"), "utf8");
  const promptEn = fs.readFileSync(path.join(repoRoot, "prompts", "GEMINI.en.md"), "utf8");

  assert.ok(Buffer.byteLength(promptZh, "utf8") < 24000, "prompts/GEMINI.md must stay below 24,000-byte single-rule budget");
  assert.ok(Buffer.byteLength(promptEn, "utf8") < 24000, "prompts/GEMINI.en.md must stay below 24,000-byte single-rule budget");

  assert.match(promptZh, /## 4\. Antigravity 官方技能与原生工具全自动智能调度/);
  assert.match(promptZh, /### 动态发现原则/);
  assert.match(promptZh, /run-workflow/);
  assert.match(promptZh, /generative_ui/);
  assert.match(promptZh, /search_marketplace/);

  assert.match(promptEn, /## 4\. Autonomous Official Skill & Native Tool Orchestration/);
  assert.match(promptEn, /### Dynamic Discovery Principle/);
  assert.match(promptEn, /run-workflow/);
  assert.match(promptEn, /generative_ui/);
  assert.match(promptEn, /search_marketplace/);

  const forbidden = /(?:站主|3D 图标|suzhe\.ai|(?!127\.0\.0\.1\b)(?:\d{1,3}\.){3}\d{1,3}|[A-Za-z]:\\Users\\[A-Za-z0-9_-]+)/i;
  assert.doesNotMatch(promptZh, forbidden, "prompts/GEMINI.md must remain 100% universal and privacy-clean");
  assert.doesNotMatch(promptEn, forbidden, "prompts/GEMINI.en.md must remain 100% universal and privacy-clean");
});

test("large composer text anti-jank guards and auto-collapsed .txt document card preserve 5-locale parity and hot-reload cleanup", () => {
  assert.match(
    css,
    /\.surface-composer-card\[data-cd-comp-card="1"\] \[data-lexical-editor="true"\]\s*\{[^}]*contain:\s*layout style\s*!important/
  );
  assert.match(
    css,
    /\[data-lexical-editor="true"\]:focus\s*\{[^}]*transition:\s*none\s*!important/
  );
  assert.match(
    css,
    /\.surface-composer-card\[data-cd-comp-card="1"\] \[data-cd-comp-lex="1"\] div\s*\{[^}]*transition:\s*none\s*!important/
  );
  assert.match(
    css,
    /\[data-cd-txt-host="1"\]\[data-cd-txt-collapsed="1"\] > \[data-testid="user-message-content"\]\s*\{\s*display:\s*none\s*!important/
  );
  assert.match(
    css,
    /body\.dark \.cd-txt-doc-icon\s*\{[^}]*background-color:\s*#1D1D1D\s*!important;[^}]*color:\s*#D97757\s*!important/
  );
  assert.match(js, /patchLexicalComposer/);
  assert.match(js, /input-draft-sync/);
  assert.match(js, /history-merge/);
  assert.match(js, /onComposerPasteCapture/);
  assert.match(js, /commitPastedDocsToEditor/);
  assert.match(js, /cd-paste-doc-tile/);
  assert.match(css, /\.cd-paste-doc-tile\s*\{[^}]*width:\s*120px\s*!important;[^}]*height:\s*104px\s*!important;[^}]*border-radius:\s*12px\s*!important/);
  assert.match(js, /upgradeLargeUserMessages/);
  assert.match(js, /extractBlockAwareText/);
  assert.match(js, /cd-um-fold-btn/);
  assert.doesNotMatch(css, /\[data-testid="user-message-content"\]\s*\{[^}]*max-height:\s*360px/);
  assert.match(css, /\[data-cd-um-host="1"\]\[data-cd-um-folded="1"\] > \[data-testid="user-message-content"\]\s*\{[^}]*max-height:\s*200px\s*!important;[^}]*overflow:\s*hidden\s*!important/);
  assert.match(js, /TXT_DOC_LABELS/);
  assert.match(js, /data-cd-txt-collapsed/);
  assert.match(js, /fillPlainTextIntoLexical/);
  assert.match(js, /computeMultiCardComposerFill/);
  assert.match(js, /composerCardSlotsByCid/);
  assert.match(js, /startInNewConversation/);
  assert.match(js, /STEP_PLAN_LABELS/);
  assert.match(js, /syncStepPlans/);
  assert.match(js, /onStepPlanItemClick/);
  assert.match(js, /data-cd-sp-running/);
  assert.match(css, /\[data-testid="step-plan"\]\s*\{[^}]*border-radius:\s*12px\s*!important;[^}]*box-shadow:\s*none\s*!important/);
  assert.doesNotMatch(css, /\.cd-sp-dismiss\b/);
  assert.doesNotMatch(js, /\.cd-sp-dismiss\b/);
  assert.doesNotMatch(css, /\.cd-sp-led\b/);
  assert.doesNotMatch(css, /\.cd-sp-meter\b/);
  assert.match(css, /\[data-testid="step-plan-item"\]\[data-status="done"\] > span:nth-child\(2\)\s*\{[^}]*text-decoration:\s*none/);
  assert.match(css, /\[data-markdown-root\] \.md-table-scroll\s*\{[^}]*mask-image:\s*none\s*!important/);
  assert.match(css, /\.md-table-bleed \[data-markdown-root\] \.md-table-host\[data-width-mode="column"\][\s\S]*?transform:\s*none\s*!important/);
  assert.match(css, /\[data-markdown-root\] \[data-md-table\]\s*\{[^}]*border:\s*0\s*!important/);
  assert.match(css, /\[data-lexical-editor="true"\] \[data-lexical-decorator="true"\] \.inline-pill[\s\S]*?height:\s*20px\s*!important/);
  assert.match(css, /@layer base\s*\{\s*\[data-testid="conversation-row-sidebar"\][\s\S]*?--row-bg:\s*var\(--cd-row-fill\)\s*!important/);
  assert.match(css, /\[data-markdown-root\] \.md-table-host table :is\(th,\s*td\):last-child\s*\{\s*padding-right:\s*68px\s*!important/);
  assert.match(css, /\[data-markdown-root\] \[data-testid="markdown-table-expand"\],/);
  assert.match(css, /\[data-markdown-root\] \[data-testid="markdown-table-menu"\]\s*\{/);
  assert.match(js, /onEmbedFillMessage/);
  assert.match(js, /cd-fill-composer-ack/);
  assert.match(js, /removeEventListener\("message",\s*onEmbedFillMessage,\s*true\)/);
});

test("scroll-to-bottom button preserves translate(-50%) center lock on press and low-spec GPU/reflow guards stay active", () => {
  assert.match(
    css,
    /\.agy-scroll-bottom[\s\S]*?transform-origin:\s*0% 50%\s*!important/
  );
  assert.match(
    css,
    /\[data-autoscroll-overlay-host\] > button:not\(:disabled\):not\(\[aria-disabled="true"\]\):active\s*\{\s*scale:\s*0\.94\s*!important/
  );
  assert.doesNotMatch(
    css,
    /\[data-autoscroll-overlay-host\] > button[^}]*:active[^}]*transform:\s*scale/
  );
  assert.match(
    css,
    /html\[data-cd-rail="closed"\] body \.cd-rail \.cd-dot\.cd-live[\s\S]*?animation:\s*none\s*!important/
  );
  assert.match(
    css,
    /\[data-testid="overlay-scrollbar"\]\s*\{[^}]*contain:\s*layout style paint\s*!important/
  );
  assert.match(
    css,
    /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\[data-testid="status-loading-spinner"\]::before\s*\{[^}]*transform:\s*scale\(0\.5\)\s*!important/
  );
  assert.doesNotMatch(js, /data-cd-win-idle/);
  assert.match(js, /cd\.rail\.open\.v2/);
  assert.match(js, /buildQuotaSection/);
  assert.match(js, /cd-rail-ring-svg/);
  assert.match(css, /\.surface-composer-card\[data-cd-comp-card="1"\] \[data-testid="context-usage-indicator"\]\s*\{\s*display:\s*none\s*!important/);
});

test("drag-safe sidebar task switching, micro-3D keycap/bubble craft, and bottom horizontal quota bars", () => {
  assert.match(js, /onInstantPointerDown/);
  assert.match(js, /onSidebarPressUp/);
  assert.match(js, /data-cd-pressing/);
  assert.match(js, /pendingNavRaf/);
  assert.match(js, /onSuppressDuplicateInstantClick/);
  assert.match(js, /data-cd-opt-sel/);
  assert.match(js, /data-cd-opt-desel/);
  assert.match(js, /cd-sec-quota-bottom/);
  assert.match(js, /cd-q-bar/);
  assert.doesNotMatch(js, /quotaRingSvg/);
  assert.doesNotMatch(css, /\.cd-q-ring\b/);
  assert.doesNotMatch(css, /conversation-row-sidebar[\s\S]{0,220}#3B3B3B/);
  assert.match(
    css,
    /body\.dark \[data-testid="conversation-row-sidebar"\]\[data-cd-opt-sel="1"\]\s*\{[^}]*background-color:\s*#343434\s*!important;[^}]*font-weight:\s*400\s*!important;[^}]*border:\s*0\s*!important;[^}]*box-shadow:\s*none\s*!important/
  );
  assert.match(
    css,
    /body\.dark \[data-testid="conversation-row-sidebar"\]\[data-cd-opt-sel="1"\]:hover\s*\{[^}]*background-color:\s*#343434\s*!important;[^}]*font-weight:\s*400\s*!important;[^}]*border:\s*0\s*!important;[^}]*box-shadow:\s*none\s*!important/
  );
  assert.match(
    css,
    /body \[data-testid="conversation-row-sidebar"\]\s*\{[^}]*min-height:\s*34px\s*!important;[^}]*height:\s*34px\s*!important/
  );
  assert.doesNotMatch(
    css,
    /conversation-row-sidebar"\] span\.truncate[\s\S]{0,160}mask-image:\s*linear-gradient/
  );
  assert.doesNotMatch(css, /-electron-corner-smoothing/);
  assert.doesNotMatch(
    css,
    /\[data-testid="overlay-scrollbar-thumb"\][\s\S]{0,220}transition:[^;}]*transform/
  );
  assert.match(
    css,
    /\[data-testid="conversation-row-sidebar"\] span\.truncate::after[\s\S]*?linear-gradient\(90deg,\s*transparent 0%,\s*var\(--cd-row-fill/
  );
  assert.match(
    css,
    /body\.dark \.agy-user-bubble\s*\{[^}]*background-color:\s*#252525\s*!important;[^}]*border:\s*0\s*!important;[^}]*box-shadow:\s*none\s*!important/
  );
  assert.match(
    css,
    /\[data-testid="changed-files-card-header"\][\s\S]*?border:\s*0\s*!important/
  );
  assert.match(
    css,
    /body\.dark \.surface-composer-card\[data-cd-comp-card="1"\]::before\s*\{[^}]*border:\s*1px solid rgba\(255,\s*255,\s*255,\s*0\.08\)/
  );
  assert.match(
    css,
    /body \[data-testid="conversation-view"\],\s*html:is\(#cd#cd#cd, \*\) body \[data-testid="autoscroll-viewport"\]/
  );
});

test("pure-JS hot-path and GC optimizations avoid full-DOM textContent and folded template parsing", () => {
  assert.match(js, /headNormText/);
  assert.match(js, /scheduleActiveSnap/);
  assert.match(js, /classifyTargetZone/);
  assert.match(js, /readFoldedCtxPct/);
  assert.match(js, /compTaggedThisTurn/);
  assert.match(js, /fastPctCache\.clear\(\)/);
});

test("navigator dot jump guards, 25-sheet multi-state WorkingMark, zero main-thread shimmer paint, and unfocused-window GPU pause", () => {
  assert.match(js, /onNavPointerDownCapture/);
  assert.match(js, /onNavClickCapture/);
  assert.match(js, /_cdNavDetached/);
  assert.match(js, /_cdNavGuardUntil/);
  assert.match(js, /tryFlashLandedTurn/);
  assert.match(js, /HANDOVER_MS\s*=\s*900/);
  assert.match(js, /"think\.loop":\{"frames":110/);
  assert.match(js, /"code\.loop":\{"frames":75/);
  assert.match(js, /"compose\.loop":\{"frames":62/);
  assert.match(js, /"read\.loop":\{"frames":60/);
  assert.match(js, /"search\.loop":\{"frames":20/);
  assert.match(js, /"write\.loop":\{"frames":60/);
  assert.match(js, /data-cd-win-unfocused/);
  assert.match(js, /markAsyncImages/);
  assert.match(js, /snapAnimToFrameGrid/);
  assert.match(js, /snapshotMetaForHandover/);
  assert.match(js, /prewarmStandbySlot/);
  assert.match(css, /@keyframes cd-wm-play-a/);
  assert.match(css, /@keyframes cd-wm-crossfade/);
  assert.match(css, /@keyframes cd-mark-depart/);
  assert.match(css, /@keyframes cd-shimmer-band/);
  assert.doesNotMatch(css, /@keyframes cd-shimmer-ltr-soft/);
  assert.doesNotMatch(css, /@keyframes cd-shimmer-mask-ltr/);
  assert.doesNotMatch(css, /@keyframes cd-shimmer-track-ltr/);
  assert.doesNotMatch(js, /\.animate-shimmer-text:first-child/);
  assert.match(
    css,
    /\.animate-shimmer-text \.shimmer-text-mask,\s*\[data-testid="conversation-view"\] \.animate-shimmer-text \.shimmer-text-track,[\s\S]*?display:\s*contents\s*!important;[\s\S]*?animation:\s*none\s*!important;[\s\S]*?transform:\s*none\s*!important/
  );
  assert.match(
    css,
    /\.animate-shimmer-text \.shimmer-text-content,\s*\[data-testid="conversation-view"\] \[data-cd-shimmer-host="1"\] \.shimmer-text-content\s*\{[\s\S]*?max-width:\s*100%\s*!important;[\s\S]*?white-space:\s*nowrap\s*!important;[\s\S]*?animation:\s*none\s*!important/
  );
  assert.match(
    css,
    /\.cd-shimmer-clone\s*\{[\s\S]*?-webkit-mask-clip:\s*text\s*!important;[\s\S]*?\.cd-shimmer-clone::after\s*\{[\s\S]*?right:\s*-300%\s*!important;[\s\S]*?120deg in srgb,\s*transparent 37\.5%,[\s\S]*?animation:\s*cd-shimmer-band 3000ms linear infinite\s*!important/
  );
  assert.match(js, /syncShimmerClone/);
  assert.match(js, /observeShimmerText/);
  assert.match(css, /@keyframes cd-status-morph-a/);
  assert.match(js, /hasLiveApprovalInView/);
  assert.match(js, /data-cd-shimmer-host/);
  assert.doesNotMatch(css, /\.shimmer-text-track > \.shimmer-text-content/);
  assert.match(css, /\[data-testid="thinking-collapsible-trigger"\]/);
  assert.match(js, /thinking-collapsible-trigger/);
  assert.match(css, /html\[data-cd-win-unfocused="1"\]\)/);
});

test("Graphite surface locks, hover preview card clipping fix, zero-jump thread switch, and single-shell AskUserQuestion card", () => {
  const promptZh = fs.readFileSync(path.join(repoRoot, "prompts", "GEMINI.md"), "utf8");
  const promptEn = fs.readFileSync(path.join(repoRoot, "prompts", "GEMINI.en.md"), "utf8");

  assert.match(
    css,
    /\.surface-composer-card\[data-cd-comp-card="1"\]::before\s*\{[^}]*border-radius:\s*14px;[^}]*border:\s*1px solid rgba\(20,\s*20,\s*20,\s*0\.12\)/
  );
  assert.match(
    css,
    /body:not\(\.dark\) \.surface-composer\[data-cd-comp-shell="1"\]:focus-within \.surface-composer-card\[data-cd-comp-card="1"\]::before\s*\{[^}]*border:\s*1px solid rgba\(20,\s*20,\s*20,\s*0\.12\)/
  );
  assert.match(
    css,
    /body\.dark \.surface-composer\[data-cd-comp-shell="1"\]:focus-within \.surface-composer-card\[data-cd-comp-card="1"\]::before\s*\{[^}]*background-color:\s*#303030;[^}]*border:\s*1px solid rgba\(255,\s*255,\s*255,\s*0\.08\)/
  );
  assert.match(css, /\[data-cd-hover-shell="1"\]\s*\{[^}]*background-color:\s*transparent\s*!important/);
  assert.match(css, /body\.dark \[data-cd-hover-card="1"\]\s*\{[^}]*background-color:\s*#303030\s*!important/);
  assert.match(css, /\[data-cd-hover-card="1"\]\s*\{[^}]*border-radius:\s*12px\s*!important;[^}]*overflow:\s*hidden\s*!important/);
  assert.match(
    css,
    /\[data-testid="autoscroll-viewport"\]\[data-cd-vp-hydrating="1"\]\s*\{[^}]*opacity:\s*0\s*!important;[^}]*transition:\s*none\s*!important/
  );
  assert.match(css, /\[data-testid="conversation-view"\]\[data-cd-switching="1"\]/);
  assert.doesNotMatch(css, /#2E2522/);
  assert.match(css, /\[data-cd-ask-frame="1"\]\s*\{[^}]*background-color:\s*transparent\s*!important;[^}]*border:\s*0\s*!important/);
  assert.match(css, /\[data-testid="ask-question-writein"\]\s*\{[^}]*background-color:\s*transparent\s*!important;[^}]*border:\s*0\s*!important/);
  assert.match(css, /\[data-cd-ask-footer="1"\]\s*\{[^}]*justify-content:\s*space-between\s*!important/);
  assert.match(css, /\[data-cd-ask-bottom="1"\]\s*\{[^}]*flex-direction:\s*row\s*!important;[^}]*min-height:\s*44px\s*!important/);
  assert.doesNotMatch(css, /\[data-cd-ask-bottom="1"\]:is\(:hover,\s*:focus-within\)/);
  assert.match(css, /\[data-cd-ask-writein-row="1"\]:hover:not\(\.cursor-not-allowed\)/);
  assert.match(css, /\[data-testid="ask-question-option"\]\s*\{[^}]*min-height:\s*44px\s*!important;[^}]*border-radius:\s*10px\s*!important/);
  assert.match(css, /\[data-testid="ask-question-shortcut-badge"\],\s*\[data-testid="ask-question-writein-shortcut-badge"\]\)\s*\{[^}]*width:\s*28px\s*!important;[^}]*height:\s*28px\s*!important/);
  assert.match(css, /\[data-testid="ask-question-writein-shortcut-badge"\]::before/);
  assert.doesNotMatch(css, /ask-question-shortcut-badge[\s\S]{0,120}#D97757/);
  assert.match(js, /data-cd-ask-opt-item/);
  assert.match(js, /beginCascadeSwitch/);
  assert.match(js, /pinAndRevealSwitch/);
  assert.match(js, /tagPortalCards/);
  assert.match(promptZh, /已完成登录 \/ 验证，继续执行/);
  assert.match(promptZh, /禁悬空点选引导语/);
  assert.match(promptEn, /Logged in \/ verified, continue/);
  assert.match(promptEn, /never dangle "choose below:" text/);
});

test("Antigravity 2.39.0 project-header-container, input-box-bottom-toolbar, window-controls-reserve, and NUX variable guards", () => {
  assert.match(css, /\[data-project-card="true"\] \[data-testid="project-header-label"\]\s*\{\s*flex:\s*0 1 auto\s*!important/);
  assert.match(css, /\[data-testid="project-header-container"\]:is\(:hover,\s*:focus-within\) \[data-project-card="true"\]\s*\{\s*padding-right:\s*58px\s*!important/);
  assert.match(css, /\[data-testid="project-header-actions"\] :is\(button,\s*a\)/);
  assert.match(css, /\[data-testid="sidecar-workspace-overlay"\]/);
  assert.match(css, /\[data-testid="window-controls-reserve"\]/);
  assert.match(css, /\[data-testid="app-logo-menu-trigger"\]/);
  assert.match(css, /--shell-canvas:\s*#191919\s*!important/);
  assert.match(css, /--font-weight-medium:\s*500\s*!important/);
  assert.match(css, /\[data-testid="input-box-bottom-toolbar"\] \.flex-wrap\s*\{\s*flex-wrap:\s*nowrap\s*!important/);
  assert.match(js, /data-cd-comp-toolbar/);
  assert.match(js, /conversation-navigator-group-card/);
  assert.match(js, /jetski\.seasonalTouches\.enabled/);
  assert.match(js, /graphite\.seasonalTouches\.defaultOffSeeded/);
  assert.match(css, /\[data-testid="holiday-frost-overlay"\]\s*\{\s*display:\s*none\s*!important/);
  assert.match(
    css,
    /\.surface-composer-card:is\(\[data-cd-has-paste-docs="1"\],\s*\[data-cd-has-unrecognized-text="1"\]\) \[data-testid="voice-start-button"\]/
  );
  assert.match(js, /applyTextViaLexicalState/);
  assert.match(js, /ensureComposerSendReady/);
  assert.match(js, /cd-embed-align-v1/);
  assert.match(js, /cd-embed-lifecycle-v1/);
  assert.match(js, /cd-embed-visibility/);
  assert.match(js, /cd-embed-preclick/);
  assert.match(js, /cd-embed-row-handled/);
  assert.match(js, /computeMultiCardComposerFill/);
  assert.match(js, /graphite\.handledEmbedActions\.v1/);
  assert.match(js, /user-input-step/);
  assert.match(js, /user-message-bubble/);
  assert.match(js, /data-cd-turn-wrapup/);
  assert.match(css, /\[data-testid="agent-embed"\]\[data-cd-embed-hidden="1"\]/);
  assert.match(js, /data-cd-has-unrecognized-text/);
  const pZh = fs.readFileSync(path.join(repoRoot, "prompts", "GEMINI.md"), "utf8");
  const pEn = fs.readFileSync(path.join(repoRoot, "prompts", "GEMINI.en.md"), "utf8");
  assert.doesNotMatch(pZh, /max-w-\[480px\]/);
  assert.doesNotMatch(pEn, /max-w-\[480px\]/);
  assert.doesNotMatch(pZh, /次级胶囊按钮/);
  assert.doesNotMatch(pEn, /secondary pills/);
  assert.match(js, /if \(!sendBtn && !isBusy\)/);
  assert.doesNotMatch(js, /if \(!sendBtn && cancelBtn && !isBusy\)/);
  assert.match(css, /\[data-testid="home-greeting"\]\s*\{[^}]*animation:\s*none\s*!important;[^}]*transition:\s*none\s*!important/);
  assert.doesNotMatch(css, /\[data-testid="home-greeting"\][\s\S]{0,200}cd-rise/);
  assert.doesNotMatch(css, /\.home-greeting-title\s*\{[^}]*font-size:\s*32px/);
  assert.match(css, /body\.dark \[data-project-card="true"\]\s*\{[^}]*height:\s*32px\s*!important;[^}]*padding:\s*6px 58px 6px 10px\s*!important/);
  assert.match(css, /\[data-testid="ask-question-writein-mic"\]\s*\{\s*display:\s*none\s*!important/);
  assert.doesNotMatch(css, /\[data-cd-ask-writein-row="1"\] > div:not/);
});

test("v1.6.15 multi-card multi-select, Graphite Turn Wrap-Up & Suggested Tasks lifecycle, 2.39.0 historical card auto-hide, and Invalid embed governance", () => {
  const pZh = fs.readFileSync(path.join(repoRoot, "prompts", "GEMINI.md"), "utf8");
  const pEn = fs.readFileSync(path.join(repoRoot, "prompts", "GEMINI.en.md"), "utf8");

  assert.match(js, /const fnv1aHex = \(str\) => \{\s*const s = String\(str == null \? "" : str\);/);
  assert.match(js, /computeMultiCardComposerFill/);
  assert.match(js, /composerCardSlotsByCid/);
  assert.match(js, /extractLexicalNodeText/);
  assert.match(js, /clearLexicalComposer/);
  assert.match(js, /extractCardIdentityTokens/);
  assert.match(js, /getFollowingUserTurns/);
  assert.match(js, /data-cd-task-row/);
  assert.match(js, /\[data-cd-turn-chip="1"\]\{height:28px!important;min-height:28px!important;padding:0 10px!important;border-radius:8px!important/);
  assert.match(js, /syncInvalidEmbeds/);
  assert.match(js, /INVALID_EMBED_LABELS/);
  assert.match(css, /\[data-cd-invalid-embed-hidden="1"\]/);
  assert.match(css, /div\.p-2\.border\.border-red-500\.text-red-500\.rounded:not\(\[data-cd-invalid-embed-hidden="1"\]\)/);
  assert.match(css, /\.cd-inv-file/);
  assert.match(css, /\.cd-inv-x/);
  assert.match(pZh, /Invalid embed/);
  assert.match(pEn, /Invalid embed/);
});

test("v1.6.16 Antigravity 2.40.0 text-box trim reset and http loopback bench compatibility", () => {
  const bench = fs.readFileSync(path.join(repoRoot, "tools", "perf", "bench.mjs"), "utf8");
  assert.match(
    css,
    /\[data-testid="model-selector-trigger"\] > span\s*\{[^}]*overflow-x:\s*clip\s*!important;[^}]*overflow-y:\s*visible\s*!important;[^}]*text-box:\s*normal\s*!important/
  );
  assert.match(
    css,
    /\.surface-composer :is\(\[data-testid="model-selector-trigger"\], \[data-testid="permissions-selector-trigger"\], \[data-testid="input-box-bottom-toolbar"\]\) span\s*\{[^}]*text-box:\s*normal\s*!important;[^}]*text-box-trim:\s*none\s*!important/
  );
  assert.match(bench, /\^https\?:\\\/\\\/127\\\.0\\\.0\\\.1:/);
});

test("single-card multi-section multi-select coexistence, switch-back persistence, and zero-recalc settled thread switch", () => {
  assert.match(js, /graphite\.handledEmbedActions\.v2/);
  assert.match(js, /stripMarkupNoiseForCardDetect/);
  assert.match(js, /isDecisionOrPatrolCardHtml/);
  assert.doesNotMatch(js, /document\.body\.getBoundingClientRect\(\)\.height<=6/);
  assert.match(js, /reconcileMultiSelectDOM/);
  assert.match(js, /matchBtnForSlot/);
  assert.match(js, /activeSubGroups/);
  assert.match(js, /activeSlots/);
  assert.match(js, /mutateLexicalViaUpdate/);
  assert.match(js, /cardComposerDraftsByCid/);
  assert.match(js, /stepSwitchSettle/);
  assert.doesNotMatch(css, /\[data-cd-switching="1"\] \[data-testid="autoscroll-viewport"\] \*/);
  assert.doesNotMatch(css, /\[data-cd-switching="1"\] \[data-testid="autoscroll-viewport"\] :not/);
});

test("pure white caret & send arrow, unified Graphite hover cards, pure white step-plan spinner, and zero third-party author mentions", () => {
  assert.match(
    css,
    /body\.dark \.surface-composer-card \[data-lexical-editor="true"\]\s*\{[^}]*caret-color:\s*#FFFFFF\s*!important/
  );
  assert.match(
    css,
    /body:not\(\.dark\) \.surface-composer-card \[data-lexical-editor="true"\]\s*\{[^}]*caret-color:\s*#191919\s*!important/
  );
  assert.match(
    css,
    /body\.dark \[data-testid="send-button"\]:not\(:disabled\):not\(\[aria-disabled="true"\]\) :is\(svg,\s*path,\s*span\)/
  );
  assert.match(
    css,
    /body:not\(\.dark\) \[data-testid="send-button"\]:not\(:disabled\):not\(\[aria-disabled="true"\]\) :is\(svg,\s*path,\s*span\)/
  );
  assert.match(css, /body\.dark \[data-hover-card-popup\]\s*\{[^}]*background-color:\s*#303030\s*!important/);
  assert.match(css, /body \[data-hover-card-popup\]\s*\{[^}]*border-radius:\s*12px\s*!important/);
  assert.match(js, /tagSingleHoverPopup/);
  assert.doesNotMatch(css, /\.cd-rail \.cd-kpi-grid/);
  assert.doesNotMatch(css, /\.cd-rail \.cd-q-card\b/);
  assert.match(
    css,
    /body\.dark \[data-testid="step-plan-item"\]\[data-status="in_progress"\] \[data-testid="status-loading-spinner"\]\s*\{[^}]*--cd-ring-head:\s*#FFFFFF\s*!important/
  );
  assert.match(
    css,
    /body \[data-lexical-placeholder="true"\],[\s\S]*?padding-left:\s*3px\s*!important/
  );
  assert.match(
    css,
    /body\.dark :is\(\[data-testid="agent-embed"\],\s*\[data-testid="agent-embed-iframe"\],\s*\[data-testid="artifact-dynamic-ui-iframe"\]\)\s*\{\s*color-scheme:\s*dark\s*!important/
  );
  assert.match(
    css,
    /iframe\[data-testid="agent-embed-iframe"\]:not\(\[srcdoc\]\):not\(\[src\]\)/
  );
  assert.match(js, /hadTransientCard/);
  assert.match(js, /hasVisibleCardNodes/);
  assert.match(js, /postHideToParent/);
  assert.match(js, /data-cd-turn-outer/);
  assert.match(js, /const EMBED_ALIGN_REV = "19";/);
  assert.doesNotMatch(js, /data-cd-align-rev="\d+"/);
  assert.match(js, /"srcdoc"/);
  assert.match(js, /EMBED_ACTION_TYPE_RE/);
  assert.match(js, /executeEmbedComposerAction/);
  assert.match(js, /extractFallbackAction/);
  assert.match(js, /knownEmbedFramesByWin/);
  assert.match(js, /upgradeDecisionCustomInputs/);
  assert.match(js, /locateSlotBlockInText/);
  assert.match(js, /cd-cust-row/);
  assert.match(js, /cd-clear-sel-btn/);
});

test("standalone zero-dependency CDP runtime, native agentStateProvider telemetry, and zero third-party prerequisites", () => {
  const daemonSrc = fs.readFileSync(path.join(repoRoot, "scripts", "daemon.mjs"), "utf8");
  const installSrc = fs.readFileSync(path.join(repoRoot, "scripts", "install.mjs"), "utf8");
  const readmeEn = fs.readFileSync(path.join(repoRoot, "README.md"), "utf8");
  const readmeZh = fs.readFileSync(path.join(repoRoot, "README.zh-CN.md"), "utf8");

  assert.match(daemonSrc, /suzhe-graphite-style/);
  assert.match(daemonSrc, /u\.hostname !== "127\.0\.0\.1"/);
  assert.match(daemonSrc, /Page\.addScriptToEvaluateOnNewDocument/);
  assert.match(js, /suzhe-graphite-style\$/);
  assert.match(js, /resolveAgentStateProvider/);
  assert.match(js, /extractNativeMetrics/);
  assert.match(js, /contextWindowUsage/);
  assert.match(js, /_syncHostThemeMode/);
  assert.match(js, /_syncHostHiddenAttr/);
  assert.match(js, /setAttribute\("data-ag-os"/);
  const tpCoreRe = new RegExp("theme-patch/" + "core");
  const legacyAuthorRe = new RegExp("chu" + "an", "i");
  assert.doesNotMatch(installSrc, /theme-patch runtime/);
  assert.doesNotMatch(readmeEn, tpCoreRe);
  assert.doesNotMatch(readmeZh, tpCoreRe);
  assert.doesNotMatch(readmeEn, legacyAuthorRe);
  assert.doesNotMatch(readmeZh, legacyAuthorRe);
});

test("turn-tail card docking below changed-files-card, afterAnswer recap deduplication, and 0ms auto-dismiss on next send", () => {
  assert.match(css, /\[data-testid="agent-response"\]\[data-cd-has-tail-slot="1"\]\s*\{[^}]*display:\s*flex\s*!important;[^}]*flex-direction:\s*column\s*!important/);
  assert.match(css, /\[data-testid="agent-response"\] > \.cd-turn-tail-slot\s*\{[^}]*order:\s*99\s*!important/);
  assert.match(css, /\[data-testid="agent-embed"\]\[data-cd-embed-docked="1"\]/);
  assert.match(css, /\.cd-turn-tail-embed\[data-cd-embed-hidden="1"\]/);
  assert.match(css, /\.cd-turn-tail-slot\[data-cd-slot-hidden="1"\]/);
  assert.match(js, /ensureDockedTailEmbed/);
  assert.match(js, /detectPrecedingProse/);
  assert.match(js, /data-cd-after-answer/);
  assert.match(js, /dismissTransientTailCards/);
  assert.match(js, /if \(isTurnWrapUpOnlyHtml\(raw\) \|\| hasProposedTasksHtml\(raw\)\) \{\s*if \(followingTurn\)/);
});

test("completed-turn Thinking placeholder veto, sidebar spinner wakeup bridge, and self-healing instant-loading watchdog", () => {
  assert.match(js, /const isLatestTurnCompleted = \(view\) =>/);
  assert.match(js, /cascade-system-message-toolbar/);
  assert.match(js, /hasSettledIdleComposer/);
  assert.match(js, /armInstantWatch/);
  assert.match(js, /if \(\(changedSpin \|\| document\.querySelector\("\[data-cd-instant-loading\]"\)\) && _bus\.statusKick\)/);
  assert.match(js, /patchPassiveFrameSrcdoc/);
  assert.match(js, /cd-embed-scheme-v1/);
  assert.match(js, /__CLEAR_SUBGROUP__/);
  assert.match(css, /\[data-testid="agent-embed"\]:not\(\[data-cd-embed-ready="1"\]\) iframe\[data-testid="agent-embed-iframe"\]:not\(\[src\]\)/);
  assert.match(css, /\[data-testid="agent-embed"\]\[data-cd-embed-sized="1"\]\[data-cd-embed-ready="1"\] iframe\[data-testid="agent-embed-iframe"\]:not\(\[src\]\)[\s\S]*?height:\s*var\(--cd-embed-h\)\s*!important/);
  assert.match(js, /applyEmbedMeasuredHeight/);
  assert.match(js, /cd-embed-size/);
  assert.match(js, /cd-embed-ping-size/);
  assert.match(js, /if\(d\.hasFollowingTurn&&!isDecisionCardDom\(\)\)/);
  assert.match(js, /handleUserComposerMutation/);
  assert.match(js, /fill-batch-slots/);
  assert.match(js, /wRoot\.selectEnd\(\)/);
});

test("Antigravity 2.41.0 update auto-heal daemon guards, multi-card Overview overlay, inline selection pill, and auxiliary composer buttons", () => {
  const daemonSrc = fs.readFileSync(path.join(repoRoot, "scripts", "daemon.mjs"), "utf8");
  assert.match(daemonSrc, /healWindowsShortcutsIfChanged/);
  assert.match(daemonSrc, /healFreshUpdatedProcessIfNeeded/);
  assert.match(daemonSrc, /ageMs >= 25000/);
  assert.match(daemonSrc, /--no-auto-heal/);

  assert.match(css, /\.animate-overview-panel:is\(\.bg-transparent,\s*\[data-cards-overlay="true"\]\)/);
  assert.match(css, /\[data-testid="overview-panel-overview-card"\]/);
  assert.match(css, /button\.agy-send-button/);
  assert.match(css, /button\.agy-stop-button/);
  assert.match(css, /\.agy-selection-pill/);
  assert.match(css, /\[data-testid="ask-question-option-hover-card"\]/);
  assert.match(css, /\[data-testid="model-selector-header-refresh"\]/);
  assert.match(css, /\.agy-inset-shell > \.absolute\.right-0\.z-50\s*\{[^}]*padding-top:\s*0\s*!important/);
  assert.match(js, /\[data-testid="overview-panel"\]/);
  assert.match(js, /ask-question-option-hover-card/);
  assert.match(js, /\.md-bubble-trim/);
  assert.match(js, /ESCAPED_CURRENCY_CODE_RE/);
  assert.match(js, /audio-streaming-sync/);
  assert.match(js, /data\.type === "PROMPT" && data\._cdFallback === true/);
  assert.match(js, /window\.addEventListener\("message", onEmbedFillMessage, true\)/);
  assert.match(js, /findNativeCustomRow/);
  assert.match(js, /extractSubCardHeader/);
  assert.match(js, /_cdLastGroupHeader/);
  assert.match(js, /data-cd-native-cust="1"\]\[data-cd-sel="1"/);
  assert.match(css, /body:not\(\.dark\) \[data-lexical-editor="true"\] p/);
  assert.match(css, /body:not\(\.dark\) \[data-testid="voice-live-pill"\]:not\(\.bg-red-600\)/);
  assert.match(css, /\[data-testid="markdown-table-modal"\]\s*\{[^}]*border-radius:\s*16px\s*!important/);
  assert.match(css, /\[data-testid="markdown-table-modal"\] table\.md-table-modal-el > :is\(thead,\s*tbody\) > tr > :is\(th,\s*td\):first-child\s*\{\s*padding-left:\s*22px\s*!important/);
  assert.match(css, /body \[data-lexical-editor="true"\] \[data-lexical-decorator="true"\]\s*\{[^}]*display:\s*inline\s*!important;[^}]*height:\s*auto\s*!important;[^}]*max-height:\s*none\s*!important/);
  assert.match(css, /body \[data-lexical-editor="true"\] \[data-lexical-decorator="true"\] > span:is\(\[style\*="pointer-events: none"\]/);
});

test("integer-pixel column centering, grayscale font antialiasing, 14/13/12px precision scale, dark optical weight thinning, and 0ms sidebar switch", () => {
  assert.match(css, /--max-conversation-width:\s*736px\s*!important/);
  assert.match(css, /html\[data-ag-os="win32"\][\s\S]{0,600}-webkit-font-smoothing:\s*antialiased\s*!important/);
  assert.match(css, /@font-face\s*\{[^}]*font-family:\s*"GraphiteCircled";[^}]*unicode-range:\s*U\+2460-24FF,\s*U\+2776-2793,\s*U\+3220-32FF/);
  assert.match(css, /--cd-sans:\s*"GraphiteCircled",\s*-apple-system,\s*BlinkMacSystemFont,\s*"SF Pro Text",\s*"Inter",\s*"PingFang SC",\s*"Noto Sans SC"/);
  assert.match(css, /--cd-sans:\s*"GraphiteCircled",\s*"Inter",\s*"Noto Sans SC",\s*ui-sans-serif,\s*system-ui,\s*-apple-system,\s*"Segoe UI",\s*Roboto,\s*Helvetica,\s*Arial,\s*"PingFang SC",\s*"PingFang TC",\s*"Hiragino Sans",\s*"Apple SD Gothic Neo",\s*sans-serif/);
  assert.doesNotMatch(css, /--cd-sans:[^;]*"Microsoft YaHei/);
  assert.match(css, /--cd-mono:\s*"Google Sans Code",\s*"Cascadia Mono",\s*"JetBrains Mono",\s*Consolas,\s*"Noto Sans SC",\s*ui-monospace,\s*monospace/);
  assert.match(css, /font-variation-settings:\s*"wght" 360\s*!important/);
  assert.match(css, /font-variation-settings:\s*"wght" 435\s*!important/);
  assert.match(css, /font-variation-settings:\s*"wght" 460\s*!important/);
  assert.match(css, /font-variation-settings:\s*"wght" 520\s*!important/);
  assert.match(css, /font-variation-settings:\s*"wght" 540\s*!important/);
  assert.match(css, /body \[data-markdown-root\],\s*\n[^{]*\{[^}]*font-size:\s*15px\s*!important;[^}]*line-height:\s*24px\s*!important/);
  assert.match(css, /\[data-testid="conversation-row-sidebar"\]\s*\{[^}]*clip-path:\s*inset\(1px 0 round 8px\)\s*!important;[^}]*cursor:\s*default\s*!important/);
  assert.match(css, /body\.dark \.agy-user-bubble\s*\{[^}]*padding:\s*12px 16px\s*!important/);
  assert.doesNotMatch(js, /\[data-turn-content="latest"\] \.shimmer-text-mask/);
  assert.match(js, /primaryShimmer/);
  assert.match(js, /data-cd-shimmer-muted/);
  assert.match(css, /\.surface-composer-card\[data-cd-comp-card="1"\] \[data-lexical-editor="true"\]\s*\{[^}]*min-height:\s*35px\s*!important;[^}]*padding:\s*7px 6px\s*!important;[^}]*line-height:\s*21px\s*!important;[^}]*font-size:\s*15px\s*!important/);
  assert.match(css, /html:is\(#cd#cd#cd#cd, \*\) body \.cd-rail-btn\.cd-rail-btn-on\s*\{[^}]*background-color:\s*transparent\s*!important/);
  assert.doesNotMatch(css, /html\[data-cd-win-unfocused="1"\]\)\s*\.cd-dot-ind/);
  assert.match(css, /\[data-project-card="true"\]\[data-project-icon="folder"\] \[data-testid="project-header-icon"\]\s*\{\s*display:\s*none\s*!important/);
  assert.match(css, /\.scroll-mt-4:is\(:hover,\s*:focus-within\) :is\(\[data-testid="cascade-system-message-toolbar"\],\s*\[data-testid="message-actions"\]\)/);
  assert.match(js, /const paintOptimisticRow = \(row\) => \{[\s\S]{0,420}row\.setAttribute\("data-cd-opt-sel", "1"\);/);
  assert.match(js, /commitRowNav\(row, anchor, targetCid\);/);
  assert.match(js, /if \(showClock\) segs\.push\(fmtDur\(sec\)\);\s*if \(showTokens\) segs\.push\(fmtTokLabel\(rec\.dispTok\)\);/);
  assert.match(css, /@keyframes cd-step-box-converge\s*\{/);
});

test("zero-jump 15px status rows, timer-immune morph key, write-in mutual exclusion, and Graphite monochrome/blue tokens", () => {
  assert.match(js, /normalizeMorphKey/);
  assert.match(js, /classList\.add\("no-animations"\)/);
  assert.match(js, /gapHoldByCid/);
  assert.match(js, /data-cd-writein-active/);
  assert.match(js, /document\.addEventListener\("input", onAskCardEvent, true\)/);
  assert.match(js, /cd-ask-rec-pill/);
  assert.doesNotMatch(css, /@keyframes cd-status-morph-a\s*\{[^}]*translateY/);
  assert.match(css, /\[data-testid="conversation-view"\] \[data-slot-out\]\s*\{\s*display:\s*none\s*!important/);
  assert.match(css, /\[data-testid="conversation-view"\] \[data-cd-active-step="1"\]\s*\{[^}]*font-size:\s*15px\s*!important;[^}]*line-height:\s*21px\s*!important;[^}]*font-weight:\s*400\s*!important;[^}]*min-height:\s*30px\s*!important/);
  assert.match(css, /\[data-testid="tool-group-collapsible"\]:not\(\[data-cd-active-step="1"\]\)[\s\S]{0,780}font-size:\s*15px\s*!important;[^}]*line-height:\s*21px\s*!important;[^}]*font-weight:\s*400\s*!important;[^}]*min-height:\s*30px\s*!important/);
  assert.match(css, /body\.dark \[data-testid="interaction-continue-button"\]\s*\{[^}]*background-color:\s*#EFEFEF\s*!important;[^}]*color:\s*#191919\s*!important/);
  assert.match(css, /body\.dark \[data-markdown-root\] :not\(pre\):not\(\.code-block\) > code[\s\S]{0,360}box-shadow:\s*none\s*!important/);
});

test("variable-weight monospace isolation, light-mode caret/switch/card parity, and originality hygiene", () => {
  assert.match(css, /\[data-markdown-root\] code,[\s\S]{0,420}font-variation-settings:\s*var\(--cd-prose-code-fvs,\s*normal\)\s*!important/);
  assert.match(css, /\[data-markdown-root\] pre,[\s\S]{0,420}--cd-prose-code-fvs:\s*normal;[\s\S]{0,220}font-variation-settings:\s*normal\s*!important/);
  assert.match(css, /body\.dark \[data-testid="user-message-content"\] strong[\s\S]{0,550}font-variation-settings:\s*"wght" 540\s*!important/);
  assert.match(css, /body:not\(\.dark\) :is\(\[data-lexical-editor="true"\][\s\S]{0,360}\[data-testid="ask-question-writein"\][\s\S]{0,240}caret-color:\s*#191919\s*!important/);
  assert.match(css, /body:not\(\.dark\) \[role="switch"\]\[aria-checked="true"\]:hover[\s\S]{0,160}background-color:\s*#1B64BE\s*!important/);
  assert.match(css, /\[data-cd-ask-card="1"\]:not\(\[data-cd-writein-active="1"\]\) \[data-testid="ask-question-option"\]/);
  assert.doesNotMatch(css, /claude/i);
  assert.doesNotMatch(js, /normalizeClaudeCardEmbed|claude-v18/i);
});

test("conversation-scoped usage provider cache, instant post-compaction context refresh, and arrow currency code unescaping", () => {
  assert.doesNotMatch(js, /providerByView/);
  assert.match(js, /const providerByCid = new Map\(\)/);
  assert.match(js, /getProviderCid\(cached\) === normCid/);
  assert.match(js, /hasPendingCompaction/);
  assert.match(js, /compactedBadge/);
  assert.match(js, /if \(_bus\.railKick\) _bus\.railKick\(\)/);
  const reMatch = js.match(/const ESCAPED_CURRENCY_CODE_RE =\s*(\/\^[\s\S]*?\$\/);/);
  assert.ok(reMatch, "ESCAPED_CURRENCY_CODE_RE should exist in bundle");
  const currencyRe = new Function(`return ${reMatch[1]};`)();
  assert.equal(currencyRe.test("\\$7.84 → \\$9.31"), true);
  assert.equal(currencyRe.test("\\$20 -> \\$100/mo"), true);
  assert.equal(currencyRe.test("awk '{print \\$1}'"), false);
});

test("media-modal secondary click-to-zoom, cursor-anchored wheel zoom without Ctrl, and zoom-in cursor affordance", () => {
  assert.match(css, /\[data-testid="media-modal"\] \[data-testid="media-modal-image"\]:not\(\.cursor-grab\):not\(\.cursor-grabbing\)\s*\{\s*cursor:\s*zoom-in\s*!important/);
  assert.match(js, /findMediaModalZoomHook/);
  assert.match(js, /stepModalImageZoom/);
  assert.match(js, /onModalWheelCapture/);
  assert.match(js, /document\.addEventListener\("wheel", onModalWheelCapture, \{ capture: true, passive: false \}\)/);
  assert.match(js, /document\.removeEventListener\("wheel", onModalWheelCapture, true\)/);
});

test("inline /compact running & completion receipt across 5 locales and estimatedAfterCompaction green badge parity", () => {
  assert.match(js, /COMPACT_RECEIPT_LABELS/);
  assert.match(js, /syncCompactReceipts/);
  assert.match(js, /cd-compact-receipt/);
  assert.match(js, /!!\(cwu && cwu\.estimatedAfterCompaction\) && !postCpGenMu/);
  assert.match(css, /\.cd-compact-receipt\s*\{[^}]*min-height:\s*30px\s*!important;[^}]*font-size:\s*15px\s*!important;[^}]*line-height:\s*21px\s*!important/);
});

test("Antigravity 2.41.1/2.41.2 44px single-axis titlebar zero-padding-top alignment and scrollable hover-card popup parity", () => {
  assert.match(css, /\.agy-inset-shell\s*\{\s*--titlebar-row-top-padding:\s*0px\s*!important;/);
  assert.match(css, /\[data-main-content-header\],[\s\S]{0,120}\[data-testid="pane-title-bar"\]\s*\{[^}]*padding-top:\s*0\s*!important;/);
  assert.match(css, /\[data-side-panel-strip\]\s*\{[^}]*padding-top:\s*0\s*!important;[^}]*--strip-top-padding:\s*0px\s*!important;/);
  assert.match(css, /\[data-testid="custom-window-controls"\]\s*\{[^}]*padding-top:\s*0\s*!important;/);
  assert.match(css, /\[data-testid="custom-window-controls"\] button\s*\{[^}]*margin-top:\s*0\s*!important;/);
  assert.match(css, /\.agy-inset-shell > \.absolute\.right-0\.z-50 > \[data-testid="window-controls-reserve"\]\s*\{[^}]*height:\s*44px\s*!important;[^}]*margin-top:\s*0\s*!important;/);
  assert.match(css, /\[data-hover-card-popup\]\.overflow-y-auto\s*\{[^}]*overflow-y:\s*auto\s*!important;/);
});

test("Antigravity 2.42.0 media-modal ref sync & pinch passthrough, partitioned settings, and new card surfaces", () => {
  assert.match(js, /isV242:\s*typeof ms\.animated === "boolean"/);
  assert.match(js, /applyModalZoomState/);
  assert.match(js, /computeV242NextState/);
  assert.match(js, /clampModalPanAxis/);
  assert.match(js, /if \(ev\.ctrlKey \|\| ev\.metaKey \|\| ev\.altKey \|\| ev\.shiftKey\) return;/);
  assert.match(js, /if \(Math\.abs\(ev\.deltaX\) > 0\) return;/);
  assert.match(js, /settings-nav-item-Appearance"\)\.bg-sidebar-secondary|\[data-testid="settings-nav-item-Appearance"\]\.bg-sidebar-secondary/);
  assert.match(css, /\[data-testid\^="settings-nav-item"\]:not\(\[data-testid="settings-nav-item-Account"\]\)\s*\{[^}]*height:\s*32px\s*!important;/);
  assert.match(css, /\[data-testid="settings-nav-item-Account"\]\s*\{[^}]*min-height:\s*44px\s*!important;/);
  assert.match(css, /body\.dark \.settings-modal-container \[data-testid="settings-sidebar"\] h2\s*\{/);
  assert.match(css, /body:not\(\.dark\) \.settings-modal-container \[data-testid="settings-sidebar"\] h2\s*\{/);
  assert.match(css, /body\.dark \[data-testid="chat-automation-card"\]/);
  assert.match(css, /body:not\(\.dark\) \[data-testid="chat-automation-card"\]/);
  assert.match(css, /body\.dark \[data-testid="media-viewport-toolbar"\]/);
  assert.match(css, /body:not\(\.dark\) \[data-testid="media-viewport-toolbar"\]/);
  assert.match(css, /body\.dark \[data-testid="voice-error-tip"\]/);
  assert.match(css, /body:not\(\.dark\) \[data-testid="voice-error-tip"\]/);
  assert.match(css, /ul\[data-scroll-overflow\]\s*\{[^}]*mask-image:\s*none\s*!important;/);
});

test("single-track thinking shimmer: slot-out exclusion, synchronous microtask clone sync, early instant-row handover, and ellipsis parity", () => {
  assert.match(js, /readVisibleNodeText/);
  assert.match(js, /n\.hasAttribute\("data-slot-out"\)/);
  assert.match(js, /lockShimmerNoAnim/);
  assert.match(js, /retireInstantLoading/);
  assert.match(js, /_bus\.syncShimmerImmediate = syncShimmerImmediate/);
  assert.match(js, /dirtyShimmers\.forEach\(\(sh\) => _bus\.syncShimmerImmediate\(sh\)\)/);
  assert.match(css, /\[data-testid="conversation-view"\] :not\(\.animate-shimmer-text\) > \.cd-shimmer-clone\s*\{\s*display:\s*none\s*!important/);
  assert.match(css, /\[data-testid="conversation-view"\] \[data-slot\],\s*\[data-testid="conversation-view"\] \[data-slot-in\]\s*\{[^}]*width:\s*auto\s*!important;[^}]*opacity:\s*1\s*!important;/);
  assert.match(css, /\[data-testid="conversation-view"\] \.cd-shimmer-clone\s*\{[^}]*overflow:\s*hidden\s*!important;[^}]*text-overflow:\s*ellipsis\s*!important;/);
});

test("first-send shimmer continuity: shared phase clock, immediate microtask promotion, compact row alignment, and no double-fade layer", () => {
  assert.match(css, /animation-delay:\s*var\(--cd-shimmer-delay,\s*0ms\)\s*!important;/);
  assert.match(css, /\[data-testid="conversation-view"\] \[data-cd-status-row="1"\]/);
  assert.doesNotMatch(css, /\.cd-turn-launched \[data-testid="agent-loading"\]/);
  assert.match(js, /shimmerClockByCid/);
  assert.match(js, /resolveShimmerDelayCss/);
  assert.match(js, /--cd-shimmer-delay/);
  assert.match(js, /isInInactiveTurn/);
  assert.match(js, /markCompactStatusRow/);
  assert.match(js, /content\.classList\.add\("no-animations"\)/);
});

test("zero-ghosting single-rasterization shimmer with clone remount and Claude Desktop card/selection/send tactile physics", () => {
  assert.match(
    css,
    /\.animate-shimmer-text\[data-cd-shimmer-ready="1"\]:not\(\[data-cd-shimmer-muted="1"\]\),[\s\S]{0,220}--cd-shimmer-ink:\s*#515151;\s*--cd-shimmer-peak:\s*color-mix\(in srgb,\s*#515151 30%,\s*#FFFFFF\);/
  );
  assert.match(
    css,
    /body\.dark \[data-testid="conversation-view"\] \.animate-shimmer-text\[data-cd-shimmer-ready="1"\]:not\(\[data-cd-shimmer-muted="1"\]\),[\s\S]{0,240}--cd-shimmer-ink:\s*#C2C2C2;\s*--cd-shimmer-peak:\s*color-mix\(in srgb,\s*#C2C2C2 30%,\s*#FFFFFF\);/
  );
  assert.match(css, /\[data-testid="agent-loading"\]\[data-cd-loading-superseded="1"\]\s*\{\s*display:\s*none\s*!important;/);
  assert.match(js, /ensureViewNoAnim/);
  assert.match(js, /readCloneShimmerProgress/);
  assert.match(js, /enforceSingleShimmerInView/);
  assert.match(js, /data-cd-shimmer-text/);
  assert.match(js, /data-cd-shimmer-ready/);
  assert.match(js, /anims\[j\]\.finish\(\)/);
  assert.match(css, /@keyframes cd-dock-card-reveal/);
  assert.match(css, /@keyframes cd-step-card-in/);
  assert.match(css, /@keyframes cd-epitaxy-check-draw/);
  assert.match(css, /@keyframes cd-stop-btn-in/);
  assert.match(css, /\[data-testid="step-plan-item"\]\[data-status="done"\]\[data-cd-check-draw="1"\] > span:first-child::before/);
  assert.match(css, /\[data-testid="ask-question-option"\]\[data-cd-ask-sel="1"\]\s*\{[\s\S]*?box-shadow:\s*inset 0 0 0 1px/);
  assert.match(js, /pulseComposerSend/);
  assert.match(js, /data-cd-sending/);
  assert.match(js, /data-cd-check-draw/);
  assert.match(js, /data-cd-sp-enter/);
  assert.match(js, /data-cd-tail-enter/);
  assert.match(js, /data-cd-ask-receipt/);
  assert.match(css, /\[data-cd-ask-receipt="1"\]\[data-cd-receipt-enter="1"\]/);
  assert.match(js, /"data-status"/);
});

test("voice mode active red live-pill, 24px end button, container-independent error tip, and zero-blur picker parity", () => {
  assert.match(css, /\.agy-composer-footer button:not\(\[data-testid="voice-end-button"\]\)/);
  assert.match(css, /\[data-testid="voice-end-button"\]\s*\{[\s\S]*?width:\s*24px\s*!important;[\s\S]*?height:\s*24px\s*!important;/);
  assert.match(css, /body\.dark \[data-testid="voice-live-pill"\]\.bg-red-600 :is\(span, button, svg\)\s*\{\s*color:\s*#FFFFFF\s*!important;/);
  assert.match(css, /body:not\(\.dark\) \[data-testid="voice-live-pill"\]\.bg-red-600 :is\(span, button, svg\)/);
  assert.match(css, /body\.dark \[data-testid="voice-error-tip"\][\s\S]*?max-width:\s*min\(520px,\s*calc\(100vw - 32px\)\)\s*!important;/);
  assert.match(css, /body:not\(\.dark\) \[data-testid="voice-error-tip"\][\s\S]*?max-width:\s*min\(520px,\s*calc\(100vw - 32px\)\)\s*!important;/);
  assert.match(css, /\[data-testid="voice-picker-use"\]/);
});

test("v2.42.0 live-first Fiber context provider resolution, zero cd-ctx-undefined, data-slot pre whitespace, RTL options, and new review/permission surfaces", () => {
  assert.match(js, /hasLivePayload/);
  assert.match(js, /readContextSummaryObj/);
  assert.match(js, /readStoreQuotaEntry/);
  assert.match(js, /subscribeHostStore/);
  assert.match(js, /const ctxCls = d\.ctxClass \|\|/);
  assert.doesNotMatch(js, /cd-ctx-\$\{d\.ctxClass\}/);
  assert.match(css, /body \[data-slot\],\s*html:is\(#cd#cd#cd, \*\) body \[data-slot-in\]\s*\{\s*white-space:\s*pre\s*!important;/);
  assert.match(css, /\[data-testid="ask-question-option"\]\s*\{[\s\S]{0,420}text-align:\s*start\s*!important;/);
  assert.match(css, /\[data-testid="ask-question-option"\]::after\s*\{[\s\S]{0,160}margin-inline-start:\s*auto\s*!important;/);
  assert.match(css, /body\.dark \[data-testid="customization-needs-review-badge"\]/);
  assert.match(css, /body:not\(\.dark\) \[data-testid="customization-needs-review-badge"\]/);
  assert.match(css, /body\.dark \[data-testid="inline-permission-card"\]/);
  assert.match(css, /body:not\(\.dark\) \[data-testid="inline-permission-card"\]/);
  assert.match(css, /body\.dark \[data-testid="settings-account-refresh-button"\]/);
  assert.match(css, /body:not\(\.dark\) \[data-testid="settings-account-refresh-button"\]/);
});

test("monotonic quota store timestamp guard and in-place usage rail DOM patching prevent streaming quota flicker", () => {
  assert.match(js, /_lastQueriesRef/);
  assert.match(js, /_lastStoreQuotaAt/);
  assert.match(js, /entry\.at <= _localQuotaAt/);
  assert.match(js, /storeEntry\.at > _localQuotaAt/);
  assert.match(js, /morphRailElement/);
  assert.match(js, /patchRailInner/);
  assert.doesNotMatch(js, /state\.inner\.innerHTML = html/);
});

test("live voice mode teleprompter dock aligns flush with composer pill, suppresses ambient WebGL glow bleed, and hugs spoken transcript height", () => {
  assert.match(css, /\[data-testid="voice-speaking-glow"\][\s\S]{0,160}display:\s*none\s*!important;/);
  assert.match(css, /\[data-testid="voice-teleprompter-slot"\][\s\S]{0,180}padding-inline:\s*0\s*!important;/);
  assert.match(css, /body\.dark \[data-testid="live-docked"\][\s\S]{0,160}background-color:\s*#202020\s*!important;/);
  assert.match(css, /\[data-testid="live-docked"\][\s\S]{0,120}border-radius:\s*14px\s*!important;[\s\S]{0,420}backdrop-filter:\s*none\s*!important;/);
  assert.match(css, /\[data-testid="live-docked-scroll"\][\s\S]{0,160}height:\s*auto\s*!important;[\s\S]{0,120}max-height:\s*min\(220px,\s*32vh\)\s*!important;/);
  assert.match(css, /body:not\(\.dark\) \[data-testid="voice-call-controls"\]/);
  assert.match(css, /\.surface-composer-card\[data-cd-comp-card="1"\][\s\S]{0,420}backdrop-filter:\s*none\s*!important;/);
});

test("high-contrast Usage quota progress bars and zero-deadlock inline decision card reveal pipeline", () => {
  assert.match(css, /--cdr-q-track:\s*rgba\(255,\s*255,\s*255,\s*0\.14\);/);
  assert.match(css, /--cdr-good:\s*#3ECF8E;/);
  assert.match(css, /html body:not\(\.dark\) \.cd-rail\s*\{[\s\S]{0,260}--cdr-good:\s*#168A4E;/);
  assert.match(css, /html body \.cd-rail \.cd-q-bar\s*\{[\s\S]{0,180}height:\s*4px;[\s\S]{0,180}background-color:\s*var\(--cdr-q-track\);/);
  assert.match(css, /html body \.cd-rail \.cd-q-pct\.cd-q-warn\s*\{\s*color:\s*var\(--cdr-warn\);/);
  assert.match(css, /data-cd-embed-provisional="1"/);
  assert.match(js, /estimateEmbedFallbackHeight/);
  assert.match(js, /UNREADY_ACTIVE_EMBED_SEL/);
  assert.match(js, /onWinFocusWakeEmbeds/);
  assert.match(js, /armZeroHeightRetry/);
  assert.doesNotMatch(js, /TRANSIENT_EMBED_SRC_RE\s*=[\s\S]{0,160}decision\|patrol/);
});

test("long-turn worked-for collapse blank viewport prevention: unconditional flex agent-response, native keepScrollOnShrink floor, non-opaque mx-auto, and 2-frame paint flush", () => {
  assert.match(
    css,
    /body \[data-testid="agent-response"\],\s*html:is\(#cd#cd#cd#cd, \*\) body \[data-testid="agent-response"\]\[data-cd-has-tail-slot="1"\]\s*\{[^}]*display:\s*flex\s*!important;[^}]*flex-direction:\s*column\s*!important/
  );
  assert.doesNotMatch(
    css,
    /\[data-testid="autoscroll-viewport"\] > \.mx-auto > div\s*\{[^}]*min-height:\s*0\s*!important/
  );
  assert.doesNotMatch(
    css,
    /body \[data-testid="autoscroll-viewport"\],\s*html:is\(#cd#cd#cd, \*\) body \[data-testid="autoscroll-viewport"\] > \.mx-auto/
  );
  assert.match(js, /function flushViewportAfterCollapse\(vp, snapBottom\)/);
  assert.match(js, /flushPendingViewports/);
  assert.match(js, /_bus\.onCollapsibleShrink/);
  assert.match(js, /etid === "worked-for-collapsible"/);
  assert.match(js, /node\.tagName === "FIELDSET"/);
});

test("zero-jump sidebar thread switch: collapse 200px embed placeholders, cache embed heights, catch remounted pke cid changes, and pre-paint pin settling views", () => {
  assert.match(
    css,
    /\[data-testid="conversation-view"\] div\.md-block-card\.flex\.items-center\.justify-center\[style\*="height: 200px"\]:not\(\[data-testid\]\)/
  );
  assert.match(
    css,
    /\[data-testid="conversation-view"\]\[data-cd-switching="1"\]\s*\{\s*transition:\s*none\s*!important;/
  );
  assert.match(js, /embedHeightCacheBySig/);
  assert.match(js, /EMBED_LOADING_PLACEHOLDER_SEL/);
  assert.match(js, /function pinSettlingViews\(\)/);
  assert.match(js, /_bus\.pinSettlingViews = pinSettlingViews/);
  assert.match(js, /onVpMediaLoad/);
  assert.match(js, /detachViewAutoFollow/);
  assert.match(js, /freshMountedSwitch/);
  assert.match(js, /_bus\.pendingSwitchTarget/);
});

test("instant 0ms warm thread switch, 100ms-gated 120ms opacity cold enter, 280ms delayed spinner, Frame-0 tail spacer collapse, HiDPI +8px bottom pin, and microtask rail sync", () => {
  assert.match(
    css,
    /body \[data-testid="conversation-view"\],\s*html:is\(#cd#cd#cd#cd, \*\) body \[data-testid="conversation-view"\] > \.relative\.self-stretch\s*\{[^}]*transition:\s*none\s*!important/
  );
  assert.match(
    css,
    /\[data-testid="conversation-view"\] > \.flex-shrink-0\.pb-4\.gap-2\s*\{[^}]*transition:\s*none\s*!important/
  );
  assert.match(
    css,
    /\[data-quotable-root="true"\] > \.h-px ~ div\[style\*="height: 48px"\]:not\(\[data-testid\]\)/
  );
  assert.match(css, /@keyframes cd-rows-fade-in\s*\{\s*0%\s*\{\s*opacity:\s*0;\s*\}\s*\}/);
  assert.match(
    css,
    /\[data-testid="conversation-view"\]\[data-cd-rows-enter="1"\] \[data-quotable-root="true"\] > \.gap-y-3\s*\{\s*animation:\s*120ms ease-out cd-rows-fade-in !important;/
  );
  assert.match(
    css,
    /animation:\s*150ms ease-out 280ms backwards cd-rows-fade-in !important;/
  );
  assert.match(
    css,
    /\[data-markdown-root\] \[style\*="fade-in"\]\s*\{\s*animation-fill-mode:\s*backwards !important;/
  );
  assert.match(css, /\[data-testid="overview-panel-host"\]\[data-cd-overview-mode="gutter"\] > \.flex-1\s*\{\s*margin-right:\s*320px !important;/);
  assert.match(js, /"overview-panel-host-gutter": "gutter"/);
  assert.match(js, /const pinBottomExact =/);
  assert.match(js, /dprPad = \(window\.devicePixelRatio \|\| 1\) !== 1 \? 8 : 0/);
  assert.match(js, /waitMs >= 100/);
  assert.match(js, /data-cd-rows-enter/);
  assert.match(js, /syncViewComposerReserve/);
  assert.match(js, /const kickMicrotask =/);
  assert.match(js, /_bus\.railSyncOverview = syncOverviewImmediate/);
});

test("hover & pinned UEb trajectory pre-warm, cached artifact image aspect-ratio reservation, zero-bounce explained-shift scroll guard, and viewport-scoped settle pins", () => {
  assert.match(js, /findTrajectoriesPool/);
  assert.match(js, /warmCascade/);
  assert.match(js, /MAX_WARM_SUBS/);
  assert.match(js, /onSidebarHoverPrewarm/);
  assert.match(js, /imgDimCacheBySrc/);
  assert.match(js, /applyImgDimFromCache/);
  assert.match(js, /\[data-overlay-scrollbar-track\]/);
  assert.match(js, /ev\.deltaY < 0/);
  assert.match(js, /hasUpIntent/);
  assert.match(js, /tid === "autoscroll-viewport"\)\s*flags \|= 64/);
});

test("Turn Wrap-Up primary white chip upgrade guard, localStorage bottom-card room-hold, 1:1 RowLabel status morph, and synchronous approval-card handover", () => {
  assert.match(js, /data-cd-tw-upgraded/);
  assert.match(js, /\[data-cd-turn-chip="1"\]\.chip-primary/);
  assert.match(js, /graphite\.embedHeights\.v1/);
  assert.match(js, /tailHeightByCid/);
  assert.match(js, /holdEmbedRoom/);
  assert.match(js, /syncPendingTailRoomHold/);
  assert.match(css, /\.cd-turn-tail-slot\[data-cd-room-hold="1"\]/);
  assert.match(css, /\[data-cd-embed-holding="1"\]:not\(\[data-cd-embed-ready="1"\]\)/);
  assert.match(css, /@keyframes cd-morph-face-in-a/);
  assert.match(css, /@keyframes cd-morph-face-out/);
  assert.match(css, /\.cd-morph-ghost/);
  assert.match(css, /animation:\s*cd-mark-depart 260ms cubic-bezier\(0\.32, 0\.72, 0, 1\) forwards !important/);
  assert.match(js, /const DEPART_MS = 260;/);
  assert.match(js, /lastStatusByCid/);
  assert.match(js, /triggerStatusMorph/);
  assert.match(js, /const willHaveLiveDot = !!primaryShimmer \|\| !!waitRow;/);
  assert.match(js, /_bus\.onApprovalCardMount = onApprovalCardMount;/);
  assert.match(js, /_bus\.onApprovalCardMount && _bus\.onApprovalCardMount\(node\)/);
});

test("zero-oscillation scroll floor alignment, circuit-breaker, non-latching iframe sizing, virtualized embed retention, and wrap-up card guard", () => {
  assert.match(
    css,
    /\[data-testid="autoscroll-viewport"\] > \.mx-auto > div\s*\{[^}]*padding-bottom:\s*0\s*!important/
  );
  assert.match(
    css,
    /\[data-testid="autoscroll-viewport"\] > \.mx-auto > div > div\s*\{[^}]*padding-bottom:\s*calc\(var\(--cd-composer-h,\s*88px\) \+ 64px\)\s*!important/
  );
  assert.match(js, /const getScrollContentEl = \(vp\) =>/);
  assert.match(js, /const isVpScrollCooling = \(vp, now\)/);
  assert.match(js, /const recordVpScrollWrite = \(vp, view, now, isMonotonicGrow\)/);
  assert.match(js, /const recordVpResizeOsc = \(vp, view, dh, now\)/);
  assert.match(js, /dh <= -400/);
  assert.doesNotMatch(
    js,
    /function flushViewportAfterCollapse[\s\S]{0,1200}dispatchEvent\(new Event\("scroll"\)\)/
  );
  assert.match(js, /function measureDocHeight\(\)\{[\s\S]{0,600}getBoundingClientRect/);
  assert.doesNotMatch(js, /function measureDocHeight\(\)\{[\s\S]{0,400}de\.scrollHeight/);
  assert.match(js, /data-markdown-block-index/);
  assert.match(js, /_cdFromVirt/);
  assert.match(js, /upgradeTurnWrapUp\(\);getSubCards\(\);upgradeDecisionCustomInputs\(\);/);
  assert.match(js, /\.chip-primary,\.chip-pri,\.chips/);
  assert.match(js, /cached\.natH > 640 \|\| cached\.natH \/ Math\.max\(1, cached\.natW\) > 1\.8/);
});

test("1:1 Claude Desktop first-visit cold-switch parity: pinned overflow-anchor lock, cold stability gate, persisted image box heights, and expanded visible sidebar pre-warming", () => {
  assert.match(
    css,
    /\[data-testid="autoscroll-viewport"\]\[data-cd-pinned="1"\]\s*\{\s*overflow-anchor:\s*none\s*!important;/
  );
  assert.match(js, /const syncVpPinned = \(vp, pinned\)/);
  assert.match(js, /const IMG_DIM_STORE_KEY = "graphite\.imgDims\.v1";/);
  assert.match(js, /holdImgRenderedHeight/);
  assert.match(js, /releaseImgHold/);
  assert.match(js, /data-cd-img-hold/);
  assert.match(js, /const visitedCids = new Set\(\);/);
  assert.match(js, /const MAX_WARM_SUBS = 64;/);
  assert.match(js, /isCascadeWarmInPool/);
  assert.match(js, /isSwitchFastReady/);
  assert.match(js, /schedulePostSwitchPolish/);
  assert.match(js, /hasRealTurnSteps/);
  assert.match(js, /bindSidebarPrewarmScroll/);
  assert.match(js, /const COLD_SETTLE_STABLE_MS = 24;/);
  assert.match(js, /const COLD_SETTLE_CAP_MS = 120;/);
  assert.match(js, /const COLD_EMBED_CAP_MS = 220;/);
  assert.match(js, /const COLD_OLDER_FILL_CAP_MS = 220;/);
  assert.match(js, /hasPendingColdAssets/);
  assert.match(js, /prepareSwitchSilent/);
  assert.match(js, /!isHome && !view\._cdNavDetached && wasHydrating && waitMs >= 100/);
  assert.doesNotMatch(js, /waitMs >= 100 \|\| hadColdGate/);
  assert.match(js, /if \(fromStyle && sbNudgedOnce\) return;/);
  assert.match(js, /if \(cascadeChanged \|\| layoutChanged \|\| statusChanged \|\| settlePinChanged\) \{\s*if \(_bus\.checkSwitchProgress\) _bus\.checkSwitchProgress\(\);\s*\}/);
});

test("zero-oscillation markdown table inline-pill-wrap icon spacing and native data-md-table-measuring parity", () => {
  assert.match(
    css,
    /\[data-markdown-root\] \.inline-pill\.inline-pill-wrap\[data-quotable-inline="true"\] > span:first-child > span\.inline-block\.shrink-0:first-child/
  );
  assert.doesNotMatch(
    css,
    /\[data-markdown-root\] \.inline-pill\[data-quotable-inline="true"\] > span:first-child:not\(\.whitespace-nowrap\)/
  );
  assert.match(
    css,
    /\[data-markdown-root\] \[data-md-table\]\[data-md-table-measuring\] > table\.md-table-el\s*\{\s*width:\s*auto\s*!important;\s*min-width:\s*0\s*!important;/
  );
  assert.match(
    css,
    /\[data-markdown-root\] \.md-table-frame,\s*html:is\(#cd#cd#cd, \*\) body \[data-markdown-root\] \[data-md-table\]\s*\{\s*width:\s*fit-content\s*!important;\s*min-width:\s*100%\s*!important;/
  );
});

test("media-modal fullscreen header clears 44px Win/Linux window controls and unifies floating pill toolbar in dark & light modes", () => {
  assert.match(
    css,
    /html\[data-cd-win-controls="1"\]:is\(#cd#cd#cd#cd, \*\) body \[data-testid="media-modal"\]\[data-media-side-panel-open="false"\] \[data-testid="media-modal-header"\][\s\S]{0,220}margin-top:\s*44px\s*!important;/
  );
  assert.match(
    css,
    /html\[data-cd-win-controls="native"\]:is\(#cd#cd#cd#cd, \*\) body \[data-testid="media-modal"\]\[data-media-side-panel-open="false"\] \[data-testid="media-modal-header"\][\s\S]{0,120}margin-top:\s*44px\s*!important;/
  );
  assert.match(
    css,
    /body\.dark \[data-testid="media-modal"\]\[data-media-side-panel-open="false"\]\s*\{\s*background-color:\s*rgba\(12,\s*12,\s*12,\s*0\.86\)\s*!important;/
  );
  assert.match(
    css,
    /body:not\(\.dark\) \[data-testid="media-modal"\]\[data-media-side-panel-open="false"\]\s*\{\s*background-color:\s*rgba\(255,\s*255,\s*255,\s*0\.90\)\s*!important;/
  );
  assert.match(
    css,
    /\[data-testid="media-modal"\]\[data-media-side-panel-open="false"\] \[data-testid="media-modal-header"\] > div > button\[data-testid="media-modal-close"\]:not\(:first-child\)::before/
  );
});

test("native sidebar drag-to-mention/split/reorder preservation: zero synchronous pointerdown clicks, rAF+setTimeout press switch with 5px drag cancel/restore, and pill-aligned composer drag highlight", () => {
  const pdMatch = js.match(/const onInstantPointerDown = \(event\) => \{[\s\S]*?\n  \};/);
  assert.ok(pdMatch, "onInstantPointerDown handler must exist in bundle");
  assert.doesNotMatch(
    pdMatch[0],
    /\.click\s*\(/,
    "onInstantPointerDown must NEVER fire synchronous .click() directly on pointerdown"
  );
  assert.doesNotMatch(
    pdMatch[0],
    /beginCascadeSwitch\s*\(/,
    "onInstantPointerDown must yield a paint frame via schedulePressRowNav before beginning cascade switch"
  );
  assert.match(pdMatch[0], /capturePressOrigin\(\);/);
  assert.match(pdMatch[0], /paintOptimisticRow\(row\);/);
  assert.doesNotMatch(pdMatch[0], /commitRowNav\(/, "pointerdown must never trigger premature React navigation before drag intent is ruled out");
  assert.match(js, /const restoreOriginAfterDrag = \(\) =>/);
  assert.match(js, /cancelPendingRowNav\(\);\s*clearSidebarPressState\(\);\s*clearOptimisticOnly\(\);\s*restoreOriginAfterDrag\(\);/);
  assert.match(js, /const DRAG_THRESHOLD_PX = 6;/);
  assert.match(js, /const hasNativeDragShield = \(\) => !!document\.querySelector\('\[data-testid="pointer-drag-shield"\]'\);/);
  assert.match(js, /const isDragThresholdExceeded = \(ev, sx, sy\) =>/);
  assert.match(
    css,
    /\.surface-composer-card\[data-cd-comp-card="1"\] > \[data-testid="input-card-drag-highlight"\]\s*\{[^}]*grid-column:\s*1 \/ -1\s*!important;[^}]*grid-row:\s*1 \/ 3\s*!important;[^}]*border-radius:\s*14px\s*!important;/
  );
  assert.match(
    css,
    /body\.dark \.surface-composer-card\[data-cd-comp-card="1"\] > \[data-testid="input-card-drag-highlight"\]\s*\{[^}]*border-color:\s*#338CED\s*!important;/
  );
  assert.match(
    css,
    /\.agy-home \.surface-composer-card\[data-cd-comp-card="1"\] > \[data-testid="input-card-drag-highlight"\]\s*\{\s*grid-row:\s*1 \/ 4\s*!important;/
  );
});

test("1:1 CDS 19.39161 typography scale (Inter + OS CJK fallback / 15/24px CJK prose & bubble, H1-H6, wght 360/435/460/520/540), desktop cursor & dual-layer press physics, quota ring + popover, and composer bottom-left workspace bar", () => {
  assert.match(css, /body \[data-testid="user-message-content"\] p\s*\{\s*font-size:\s*15px\s*!important;\s*line-height:\s*24px\s*!important;/);
  assert.match(css, /body\.dark \.agy-user-bubble\s*\{[^}]*padding:\s*12px 16px\s*!important;[^}]*font-size:\s*15px\s*!important;[^}]*line-height:\s*24px\s*!important;/);
  assert.match(css, /body \[data-markdown-root\] h1\s*\{\s*font-size:\s*17px\s*!important;\s*line-height:\s*27px\s*!important;/);
  assert.match(css, /body \[data-markdown-root\] h2\s*\{\s*font-size:\s*17px\s*!important;\s*line-height:\s*27px\s*!important;/);
  assert.match(css, /body \[data-markdown-root\] h3\s*\{\s*font-size:\s*15px\s*!important;\s*line-height:\s*24px\s*!important;/);
  assert.match(css, /body \[data-testid="conversation-view"\] \[data-testid="worked-for-collapsible"\]:not\(\[data-cd-active-step="1"\]\)[\s\S]{0,900}font-size:\s*15px\s*!important;\s*line-height:\s*21px\s*!important;/);
  assert.match(css, /body \[data-testid="open-editor-single"\]\s*\{\s*border-radius:\s*8px\s*!important;\s*font-size:\s*13px\s*!important;\s*line-height:\s*18px\s*!important;/);
  assert.match(css, /transition:\s*opacity 120ms cubic-bezier\(0\.32, 0\.72, 0, 1\)\s*!important;/);
  assert.match(css, /\[data-testid="open-editor-single"\]\)\s*\{\s*cursor:\s*default\s*!important;\s*transition:\s*transform 60ms cubic-bezier\(0\.32, 0\.72, 0, 1\)\s*!important;/);
  assert.match(css, /body\.dark \.agy-user-bubble,[\s\S]{0,300}font-variation-settings:\s*"wght" 360\s*!important;/);
  assert.match(css, /body\.dark \[data-testid="conversation-row-sidebar"\]:hover[\s\S]{0,120}background-color:\s*#2A2A2A\s*!important;/);
  assert.match(css, /body\.dark \[data-testid="sidebar-navigation-items"\] svg\s*\{\s*color:\s*inherit\s*!important;/);
  assert.match(css, /body\.dark \.bg-sidebar\[data-cd-sb-host="1"\] > \[data-cd-sb-foot="1"\] :is\(a, button:not\(\.cd-sb-usage-btn\)\) svg\s*\{\s*color:\s*inherit\s*!important;/);
  assert.match(css, /body \[data-testid="custom-window-controls"\] button\s*\{[^}]*color:\s*#EFEFEF\s*!important;/);
  assert.match(css, /body\.dark :is\(\[data-testid="input-cancel-button"\], button\.agy-stop-button\)\s*\{[^}]*background-color:\s*#EFEFEF\s*!important;[^}]*color:\s*#191919\s*!important;/);
  assert.match(css, /body\.dark \.surface-composer-card\[data-cd-comp-card="1"\] \.cd-comp-env-btn,[\s\S]{0,160}color:\s*#EFEFEF\s*!important;/);
  assert.match(css, /html body \.cd-rail \.cd-row-ic\s*\{[^}]*color:\s*var\(--cdr-fg\);/);
  assert.match(css, /body\.dark \[data-testid="voice-live-pill"\]:not\(\.bg-red-600\)\s*\{[^}]*color:\s*#EFEFEF\s*!important;/);
  assert.match(css, /body\.dark \.bg-sidebar\s*\{\s*border-right:\s*1px solid #242424\s*!important;/);
  assert.match(css, /--cdr-q-accent:\s*#338CED;/);
  assert.match(css, /html body:not\(\.dark\) \.cd-rail[\s\S]{0,200}--cdr-q-accent:\s*#257DE0;/);
  assert.match(css, /html body \.cd-rail \.cd-q-rst\s*\{/);
  assert.match(css, /\.bg-sidebar\[data-cd-sb-host="1"\] > \[data-cd-sb-foot="1"\] button:not\(\.cd-sb-usage-btn\)/);
  assert.match(css, /html:is\(#cd#cd#cd#cd, \*\) body \.cd-sb-usage-btn,\s*html:is\(#cd#cd#cd#cd, \*\) body \.bg-sidebar \[data-cd-sb-foot="1"\] \.cd-sb-usage-btn\s*\{[^}]*padding:\s*0\s*!important;/);
  assert.match(css, /\.cd-sb-usage-pop\s*\{/);
  assert.match(css, /body\.dark \.cd-sb-usage-pop\s*\{[^}]*background-color:\s*#303030\s*!important;/);
  assert.match(css, /\.surface-composer-card\[data-cd-comp-card="1"\] > \.cd-comp-env-bar\s*\{[^}]*grid-column:\s*1 \/ 3\s*!important;[^}]*grid-row:\s*3\s*!important;/);
  assert.match(css, /\.surface-composer-card\[data-cd-comp-card="1"\] \.cd-comp-env-btn,[\s\S]{0,600}font-size:\s*13px\s*!important;\s*line-height:\s*17px\s*!important;/);
  assert.match(css, /\.surface-composer-card\[data-cd-comp-card="1"\] \[data-testid="permissions-selector-trigger"\]\[data-cd-perm-turbo="1"\]\s*\{[^}]*background-color:\s*rgba\(251, 179, 21, 0\.11\)\s*!important;[^}]*color:\s*#E2A84B\s*!important;/);
  assert.match(js, /ensureSidebarQuotaRing/);
  assert.match(js, /readHostAccountInfo/);
  assert.match(js, /normalizePlanLabel/);
  assert.match(js, /ensureSidebarAccountFooter/);
  assert.match(js, /data-cd-sb-acc-ui/);
  assert.match(css, /\.bg-sidebar \[data-testid="settings-button"\]\[data-cd-sb-acc="1"\] > :not\(\[data-cd-sb-acc-ui="1"\]\)\s*\{\s*display:\s*none\s*!important;/);
  assert.match(css, /\.cd-sb-acc-av\s*\{[^}]*width:\s*20px\s*!important;[^}]*height:\s*20px\s*!important;[^}]*border-radius:\s*9999px\s*!important;/);
  assert.match(css, /\.cd-sb-acc-name\s*\{[^}]*font-size:\s*14px\s*!important;[^}]*color:\s*#EFEFEF\s*!important;/);
  assert.match(css, /\.cd-sb-acc-plan\s*\{[^}]*font-size:\s*13px\s*!important;[^}]*color:\s*#8C8C8C\s*!important;/);
  assert.match(css, /grid-template-columns:\s*38px minmax\(0, 1fr\) auto auto\s*!important;/);
  assert.match(css, /grid-template-columns:\s*36px minmax\(0, 1fr\) auto auto\s*!important;/);
  assert.doesNotMatch(css, /grid-template-columns:\s*36px minmax\(0, 1fr\) auto 36px\s*!important;/);
  assert.doesNotMatch(css, /permissions-selector-trigger"\]\s*\{\s*margin-right:\s*16px\s*!important;/);
  assert.match(css, /\.bg-sidebar \[data-testid="status-loading-spinner"\]\s*\{[^}]*width:\s*16px\s*!important;[^}]*height:\s*16px\s*!important;/);
  assert.match(css, /@keyframes cd-sb-dot-blink\s*\{[\s\S]*?opacity:\s*0\.317;[\s\S]*?opacity:\s*0\.983;/);
  assert.match(css, /\.bg-sidebar \[data-testid="status-loading-spinner"\]::before\s*\{[^}]*width:\s*6px;[^}]*height:\s*6px;[^}]*animation:\s*cd-sb-dot-blink 1\.2s ease-in-out infinite;/);
  assert.match(css, /\.bg-sidebar \[data-testid="status-task-running"\]\s*\{[^}]*width:\s*6px\s*!important;[^}]*height:\s*6px\s*!important;[^}]*animation:\s*cd-sb-dot-blink 1\.2s ease-in-out infinite\s*!important;/);
  assert.match(css, /\.bg-sidebar \[data-testid="status-unread-dot"\] > div:first-child\s*\{\s*display:\s*none\s*!important;/);
  assert.match(js, /syncSidebarDotPhase/);
  assert.match(js, /onSidebarDotAnimStart/);
  assert.match(css, /body\.dark :is\(\[data-testid="input-cancel-button"\], button\.agy-stop-button\)\s*\{[^}]*width:\s*28px\s*!important;[^}]*height:\s*28px\s*!important;[^}]*border-radius:\s*8px\s*!important;/);
  assert.match(css, /body\.dark \[data-markdown-root\] :not\(pre\):not\(\.code-block\) > code[\s\S]{0,180}background-color:\s*rgba\(255,\s*255,\s*255,\s*0\.055\)\s*!important;\s*color:\s*#EFEFEF\s*!important;/);
  assert.match(css, /body \[data-markdown-root\] li::marker\s*\{\s*color:\s*currentColor\s*!important;/);
  assert.match(css, /body \[data-markdown-root\] ul,\s*\n[^{]*\{[^}]*padding-inline-start:\s*30px\s*!important;/);
  assert.doesNotMatch(css, /\[data-main-content-header\][^{]*\{[^}]*height:\s*45px\s*!important;/);
  assert.doesNotMatch(css, /padding-left:\s*4\.5px\s*!important;/);
  assert.doesNotMatch(css, /line-height:\s*19\.5px\s*!important;/);
  assert.doesNotMatch(css, /150ms cubic-bezier\(0\.4, 0, 0\.2, 1\)/);
  assert.doesNotMatch(css, /\[data-markdown-root\] hr \+ h3,\s*\n\s*\[data-markdown-root\] hr \+ h4,\s*\n\s*\[data-markdown-root\] blockquote > :first-child\s*\{\s*margin-top:\s*0\s*!important;/);
  assert.match(css, /\[data-markdown-root\] :is\(p, h1, h2, h3, h4, h5, h6, ul, ol, dl\)\s*\{\s*padding-right:\s*clamp\(0px,\s*\(100% - 384px\) \* 0\.175,\s*56px\)\s*!important;/);
  assert.match(css, /\[data-testid="conversation-view"\] > \.relative\.self-stretch\.flex-grow::before\s*\{[^}]*background:\s*linear-gradient\(to bottom,\s*#FFFFFF 0%,[^;]*rgba\(255,\s*255,\s*255,\s*0\) 100%\)/);
  assert.match(css, /body\.dark[^{]*\[data-testid="conversation-view"\] > \.relative\.self-stretch\.flex-grow::before\s*\{\s*background:\s*linear-gradient\(to bottom,\s*#191919 0%,[^;]*rgba\(25,\s*25,\s*25,\s*0\) 100%\)/);
  assert.match(css, /body\.dark \[data-markdown-root\] blockquote\s*\{[^}]*border-inline-start:\s*4px solid rgba\(255,\s*255,\s*255,\s*0\.16\)\s*!important;/);
  assert.match(js, /renderSidebarQuotaPopover/);
  assert.match(js, /fmtQuotaResetClock/);
  assert.match(js, /syncComposerEnvBar/);
  assert.match(js, /readComposerWorkspaceMeta/);
  assert.match(js, /data-cd-sb-usage-btn/);
  assert.match(js, /data-cd-sb-usage-pop/);
  assert.match(js, /data-cd-comp-env/);
  assert.match(js, /data-cd-perm-turbo/);
  assert.match(js, /cd-q-rst/);
});

test("zero :last-child descendant table/receipt invalidation, partial selector-optimizer expansion with dummy fast-path, batched scan reads, and non-blocking animation snap", () => {
  assert.doesNotMatch(css, /table tbody tr:last-child td/);
  assert.doesNotMatch(css, /table\.md-table-modal-el > tbody > tr:last-child > td/);
  assert.doesNotMatch(css, /\[data-testid="ask-question-entry-readonly"\] > div:last-child \.text-secondary-foreground/);
  assert.match(css, /\[data-markdown-root\] table tbody tr \+ tr > td\s*\{\s*border-top:\s*1px solid rgba\(0,\s*0,\s*0,\s*0\.08\)\s*!important;/);
  assert.match(css, /body\.dark \[data-markdown-root\] table tbody tr \+ tr > td\s*\{\s*border-top:\s*1px solid rgba\(255,\s*255,\s*255,\s*0\.08\)\s*!important;/);
  assert.match(css, /\[data-testid="markdown-table-modal"\] table\.md-table-modal-el > tbody > tr \+ tr > td/);
  assert.match(css, /\[data-testid="ask-question-entry-readonly"\] > div \+ div \.text-secondary-foreground/);
  assert.match(js, /const MAX_VARIANTS = 36;/);
  assert.match(js, /if \(aborted\) return anyChanged \? \{ list, onlyDummy \} : null;/);
  assert.match(js, /if \(!allDummy && !sameMatches\(sel, newSel\)\)/);
  assert.match(js, /img\._cdDimRecorded = src;/);
  assert.match(js, /const contentH = meta && content \? Math\.round\(content\.offsetHeight\)/);
  assert.match(js, /if \(needTurnCheck && _bus\.turnCheck\) _bus\.turnCheck\(\);/);
  assert.match(js, /const bindViewportTracker = \(vp, view, meta, initScrollTop\) =>/);
  assert.doesNotMatch(js, /lexEl\.innerText/);
  assert.match(js, /const snapAnimToFrameGrid = \(strip, seekMs\) => \{\s*if \(!strip \|\| typeof strip\.getAnimations !== "function"\) return;\s*const armedAt = performance\.now\(\);\s*window\.requestAnimationFrame/);
  assert.match(js, /const preOvList = \[\];/);
  assert.match(js, /const ovChanged = _bus\.railSyncOverview \? !!_bus\.railSyncOverview\(\) : false;/);
  assert.match(js, /const normChunk = \(val, maxLen, out, pendingSpace\) =>/);
  assert.match(js, /node\.getElementsByClassName\("md-block-card"\)\.length > 0/);
});

test("v1.7.28-v1.7.29 Claude parity finish: O(1) sync run-meta, OS-aware folder menu, zero-jank native attachment bar, and 220ms crisp bubble enter", () => {
  assert.match(js, /const stepTokCache = new WeakMap\(\);/);
  assert.match(js, /_bus\.runMetaAttach = attachForHost;/);
  assert.match(js, /animShownKeyByCid\.get\(cid\) !== res\.key/);
  assert.match(js, /meta\.setAttribute\("data-cd-run-meta-in", "1"\)/);
  assert.match(js, /if \(_bus\.runMetaAttach\) _bus\.runMetaAttach\(host, dot\);/);
  assert.doesNotMatch(js, /host\.offsetParent !== null/);
  assert.match(js, /revealMac:\s*"Reveal in Finder"/);
  assert.match(js, /revealLinux:\s*"Show in File Manager"/);
  assert.match(css, /\.cd-env-menu-item\s*\{[^}]*cursor:\s*default;/);
  assert.doesNotMatch(css, /interpolate-size:\s*allow-keywords/);
  assert.doesNotMatch(css, /@starting-style\s*\{[\s\S]{0,420}\[data-testid="input-attachment"\]/);
  assert.match(css, /animation:\s*cd-bubble-enter 90ms ease-out both\s*!important;/);
  assert.match(css, /\.cd-run-meta\[data-cd-run-meta-in="1"\]\s*\{\s*animation:\s*cd-run-meta-in 180ms/);
});

test("v1.7.28-v1.7.29 craftsmanship: calm #EFEFEF bold, atomic pre-reveal wavy New divider, 150ms/240ms status handover, O(1) rail cache, zero :is(* universal selectors, and zero-jump pre-pin sync", () => {
  assert.doesNotMatch(css, /:is\(\s*\*/);
  assert.doesNotMatch(css, /\[class\*="antialiased"\]/);
  assert.match(css, /body\.dark \[data-markdown-root\] strong[\s\S]{0,280}color:\s*#EFEFEF\s*!important;[\s\S]{0,120}font-variation-settings:\s*"wght" 540\s*!important/);
  assert.match(css, /\.cd-new-divider > \.cd-new-line\s*\{[^}]*height:\s*6px;[^}]*Q4 1\.1 8 3 T16 3/);
  assert.doesNotMatch(css, /@keyframes cd-new-line-draw/);
  assert.doesNotMatch(css, /@keyframes cd-new-label-in/);
  assert.match(js, /_bus\.syncNewDividerImmediate = syncDividerNow;/);
  assert.match(js, /if \(_bus\.syncNewDividerImmediate\) _bus\.syncNewDividerImmediate\(view\);/);
  assert.match(js, /if \(firstForCid && _bus\.railSyncOverview\) _bus\.railSyncOverview\(\);/);
  assert.doesNotMatch(js, /if \(view\.hasAttribute\("data-cd-switching"\) \|\| view\.hasAttribute\("data-cd-hydrating"\)\) \{\s*if \(now < pendingCheck\.deadline\) scheduleRecheck\(60\);/);
  assert.match(css, /animation:\s*cd-morph-face-in-a 240ms cubic-bezier\(0\.165, 0\.84, 0\.44, 1\) 40ms backwards\s*!important/);
  assert.match(css, /animation:\s*cd-morph-face-out 150ms ease-out forwards\s*!important/);
  assert.match(css, /\[data-testid="overview-panel-host"\]:is\(\[data-cd-overview-mode="gutter"\],\s*\[data-cd-overview-mode="sibling"\]\) > \.animate-overview-panel\s*\{[^}]*animation:\s*none\s*!important;[^}]*transition:\s*none\s*!important;[^}]*transform:\s*none\s*!important/);
  assert.match(js, /const resolveAgentStateProvider = \(scope, cid\) => \{\s*const normCid = cid \? String\(cid\)\.trim\(\)\.toLowerCase\(\) : "";\s*if \(normCid\) \{\s*const cached = providerByCid\.get\(normCid\);/);
  assert.match(js, /if \(curCid && curCid === lastCascadeCid\) \{\s*kick\(\);/);
  assert.match(css, /\[data-testid="step-plan"\]\[data-cd-sp-done="1"\]/);
  const pZh = fs.readFileSync(path.join(repoRoot, "prompts", "GEMINI.md"), "utf8");
  const pEn = fs.readFileSync(path.join(repoRoot, "prompts", "GEMINI.en.md"), "utf8");
  assert.match(pZh, /克制加粗/);
  assert.match(pZh, /克制行内代码胶囊/);
  assert.match(pEn, /Restrained bolding/);
  assert.match(pEn, /Restrained inline code pills/);
  assert.match(css, /\[data-testid="user-message-content"\] \.context-scope-mention \.inline-pill\[data-uri\^="conversation:"\]/);
  assert.match(css, /\[data-testid="user-message-content"\] \.context-scope-mention \.inline-pill > span:not\(\.select-text\)/);
  assert.match(js, /paintOptimisticRow\(row\);/);
  assert.match(js, /if \(pendingSw && performance\.now\(\) - pendingSw\.at < 600\) \{/);
  assert.match(js, /const createTokenSmoother = \(\) =>/);
  assert.match(js, /const bindProviderLive = \(cid, prov\) =>/);
  assert.match(js, /SHIMMER_GAP_CLS_RE/);
});

test("v1.7.29 zero-reappear tail-embed moveBefore pooling and permanent 1:1 Claude Desktop Code-tab typography lock", () => {
  assert.match(js, /const HAS_MOVE_BEFORE = typeof Element !== "undefined" && typeof Element\.prototype\.moveBefore === "function";/);
  assert.match(js, /const tailPoolBySig = new Map\(\);/);
  assert.match(js, /const tailPoolByCid = new Map\(\);/);
  assert.match(js, /const seenTailSigs = new Set\(\);/);
  assert.match(js, /const parkTailEmbeds = \(scopeView\) =>/);
  assert.match(js, /_bus\.parkTailEmbeds = parkTailEmbeds;/);
  assert.match(js, /parent\.moveBefore\(node, null\);/);
  assert.match(js, /takePooledTailBySig/);
  assert.match(js, /takePooledTailByCid/);
  assert.doesNotMatch(js, /tailHost\.setAttribute\("data-cd-tail-fade", "1"\)/);
  assert.doesNotMatch(css, /\.cd-turn-tail-embed\[data-cd-tail-fade="1"\]/);
  const coldCheck = js.match(/const hasPendingColdAssets = \(view, vp\) => \{[\s\S]*?\n  \};/);
  assert.ok(coldCheck, "hasPendingColdAssets must exist");
  assert.doesNotMatch(coldCheck[0], /data-cd-embed-holding/, "hasPendingColdAssets must wait for holding tail embeds instead of revealing blank gap");
  assert.match(css, /body \[data-markdown-root\] h1\s*\{\s*font-size:\s*17px\s*!important;\s*line-height:\s*27px\s*!important;\s*margin:\s*34px 0 7px\s*!important;/);
  assert.match(css, /body \[data-markdown-root\] h2\s*\{\s*font-size:\s*17px\s*!important;\s*line-height:\s*27px\s*!important;\s*margin:\s*28px 0 7px\s*!important;/);
  assert.match(css, /body \[data-markdown-root\] h3\s*\{\s*font-size:\s*15px\s*!important;\s*line-height:\s*24px\s*!important;\s*margin:\s*22px 0 7px\s*!important;/);
  assert.match(css, /body \[data-markdown-root\] h4,[\s\S]{0,160}font-size:\s*15px\s*!important;\s*line-height:\s*24px\s*!important;\s*margin:\s*18px 0 7px\s*!important;/);
  assert.match(css, /body \[data-markdown-root\] li\s*\{[^}]*padding-inline-start:\s*7px\s*!important;/);
  assert.match(css, /body \[data-markdown-root\] li \+ li\s*\{\s*margin-top:\s*4px\s*!important;/);
  assert.match(css, /body \[data-markdown-root\] > :not\(style\) \+ p,[\s\S]{0,600}margin-top:\s*11px\s*!important;/);
  assert.match(css, /body \[data-markdown-root\] :not\(pre\):not\(\.code-block\) > code,[\s\S]{0,360}border-radius:\s*4px\s*!important;\s*padding:\s*1px 4px\s*!important;[^}]*font-size:\s*0\.9em\s*!important;\s*font-weight:\s*inherit\s*!important;\s*line-height:\s*1\s*!important;/);
  assert.match(css, /body \[data-markdown-root\] blockquote\s*\{[^}]*padding:\s*0 0 0 15px\s*!important;\s*margin:\s*11px 0 0 7px\s*!important;/);
  assert.match(css, /body \[data-markdown-root\] table th\s*\{[^}]*font-size:\s*15px\s*!important;\s*line-height:\s*24px\s*!important;[^}]*padding:\s*8px 22px 8px 0\s*!important;/);
  assert.match(css, /body \[data-markdown-root\] table td\s*\{[^}]*font-size:\s*15px\s*!important;\s*line-height:\s*24px\s*!important;[^}]*padding:\s*8px 22px 8px 0\s*!important;/);
  assert.match(css, /body \[data-markdown-root\] pre\s*\{[^}]*margin:\s*11px 0 0\s*!important;[^}]*line-height:\s*19px\s*!important;/);
  assert.match(css, /body:not\(\.dark\) \.agy-user-bubble[^{]*\{[^}]*line-height:\s*24px/);
  assert.match(css, /body\.dark \.agy-user-bubble[^{]*\{[^}]*line-height:\s*24px/);
  assert.match(js, /const READ_STAY_MS = 800;/);
  assert.match(js, /const HIDDEN_RETURN_MS = 15000;/);
  assert.match(js, /const extractProseText = \(el\) =>/);
  assert.match(js, /const resolveDividerAnchor = \(cur, firstNew, prevSeen, base\) =>/);
  assert.match(js, /const snapshotBeforeLeave = \(scopeView\) =>/);
  assert.match(js, /const captureTargetUnread = \(rawCid\) =>/);
  assert.match(js, /_bus\.snapshotNewDividerBeforeLeave = snapshotBeforeLeave;/);
  assert.match(js, /_bus\.captureTargetUnread = captureTargetUnread;/);
  assert.match(css, /\[data-quotable-root="true"\] > \.gap-y-3 > \.cd-new-divider\s*\{\s*margin:\s*2px 0 2px 8px;/);
});

test("zero-jank composer image paste (contain:strict leaf floor spacer, zero --cd-composer-h ancestor invalidation, isolated composerChanged) and zero double-border wrap-up cards", () => {
  assert.doesNotMatch(js, /style\.setProperty\("--cd-composer-h"/);
  assert.match(js, /const applyComposerReserve = \(view, st, h(?:, holdFloorShrink)?\) =>/);
  assert.match(js, /floor\.className = "cd-composer-floor";/);
  assert.match(css, /\.cd-composer-floor\s*\{[^}]*contain:\s*strict;/);
  assert.match(css, /\[data-cd-floor="1"\]\s*\{\s*padding-bottom:\s*0\s*!important;/);
  assert.match(js, /ch\.style\.setProperty\("margin-bottom", mb, "important"\)/);
  assert.match(js, /let composerChanged = false;/);
  assert.match(js, /const inComp = \(zone & 16\) !== 0;/);
  assert.match(js, /if \(!composerChanged && inComp\) composerChanged = true;/);
  assert.match(js, /else if \(composerChanged\) \{\s*if \(_bus\.tagComposers\) _bus\.tagComposers\(\);/);
  assert.match(js, /const floorHost = mx \|\| content;/);
  assert.match(js, /img\.closest\('\.surface-composer, \[data-testid="input-attachment"\]'\)/);
  assert.match(js, /const isCharCodeAt0Fn = \(fn\) =>/);
  assert.match(js, /patchedUint8From\._cdOrigFrom = origUint8From;/);
  assert.match(js, /Array\.prototype\.indexOf\.call\(dt\.types, "text\/plain"\) === -1/);
  assert.match(js, /bar\._cdFastKey === ws0 \+ "\|" \+ loc0/);
  assert.match(css, /@keyframes cd-attach-in\s*\{\s*0%\s*\{\s*opacity:\s*0;\s*transform:\s*translateY\(5px\) scale\(0\.90\);/);
  assert.match(css, /\[data-testid="input-attachment"\][\s\S]{0,240}animation:\s*cd-attach-in 180ms cubic-bezier\(0\.215, 0\.61, 0\.355, 1\) both\s*!important;/);
  assert.match(css, /\[data-cd-comp-att="1"\] \[role="status"\]\s*\{\s*height:\s*44px\s*!important;\s*min-height:\s*44px\s*!important;/);
  assert.match(css, /\[data-testid="artifact-card"\]\s*\{[^}]*padding:\s*12px 16px\s*!important;[^}]*border-radius:\s*12px\s*!important;/);
  assert.match(css, /\[data-cd-ask-receipt="1"\]\s*\{[^}]*border-radius:\s*12px\s*!important;\s*margin:\s*12px 0\s*!important;/);
  assert.match(css, /\[data-testid="ask-question-entry-readonly"\] > div:first-child \[data-markdown-root\] p\s*\{\s*font-size:\s*13px\s*!important;\s*line-height:\s*18px\s*!important;/);
  assert.match(css, /\[data-testid="ask-question-entry-readonly"\] > div \+ div \[data-markdown-root\] p\s*\{\s*font-size:\s*14px\s*!important;\s*line-height:\s*20px\s*!important;/);
  assert.match(js, /\[data-cd-turn-wrapup="1"\]:not\(\[data-cd-turn-outer="1"\]\)/);
  assert.match(js, /tw\.removeAttribute\('data-cd-turn-wrapup'\);[\s\S]{0,40}tw\.setAttribute\('data-cd-turn-outer','1'\)/);
  assert.match(js, /anc\.removeAttribute\('data-cd-turn-wrapup'\);if\(visKids\(anc\)\.length===1\)anc\.setAttribute\('data-cd-turn-outer','1'\)/);
});

test("zero tail-card reload while typing (generation-guarded listeners, decision-only typing sync, monotonic srcdoc downgrade guard) and variable Inter + Google Sans Code + YaHei UI font stack", () => {
  assert.match(js, /const installEmbedSrcdocGuard = \(frame\) =>/);
  assert.match(js, /if \(m && Number\(m\[1\]\) < minRev\) return;/);
  assert.match(js, /const hasDecisionEmbedInView = \(view\) =>/);
  assert.match(js, /if \(view && \(hadSlots \|\| hasDecisionEmbedInView\(view\)\)\)/);
  assert.match(js, /if \(view && \(pruned \|\| hasDecisionEmbedInView\(view\)\)\)/);
  assert.match(js, /if \(lexEl\._cdDraftTrackGen !== _bus\.gen\)/);
  assert.match(js, /lexEl\._cdLexDraftGen !== _bus\.gen/);
  assert.match(js, /const bindFrameLoadAlign = \(frame, handler\) =>/);
  assert.match(js, /Number\(curRevM\[1\]\) >= Number\(EMBED_ALIGN_REV\)/);
  assert.match(js, /const isStaleDraftTrackerFn = \(fn\) =>/);
  assert.match(js, /wrapped\._cdOrigFn = baseFn;/);
  assert.doesNotMatch(js, /font-family:[^;]*Microsoft YaHei/);
  assert.match(js, /font-family:"GraphiteCircled","Inter",-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Noto Sans SC",ui-sans-serif,system-ui,"Segoe UI",Roboto,Helvetica,Arial,"PingFang TC","Hiragino Sans","Apple SD Gothic Neo",sans-serif!important/);
  assert.match(js, /window\.__suzheGraphiteFontCss/);
  assert.match(js, /html\[data-cd-theme="dark"\] body\{font-variation-settings:"wght" 360!important;\}/);
  assert.match(js, /font-synthesis:none!important;/);
  assert.match(css, /\[data-testid="model-selector-trigger"\],\s*\n[^{]*\[data-testid="permissions-selector-trigger"\]\s*\{\s*font-variation-settings:\s*"wght" 460\s*!important;/);
  assert.match(css, /\[data-quotable-root="true"\] > \.gap-y-3\s*\{\s*row-gap:\s*20px\s*!important;/);
  assert.match(css, /\[data-testid="conversation-view"\] > \.flex-shrink-0\.pb-4\.gap-2\s*\{\s*padding-bottom:\s*12px\s*!important;/);
  assert.match(css, /\[data-testid="turn-cards-container"\]:not\(:empty\)\s*\{\s*padding-top:\s*12px\s*!important;\s*padding-bottom:\s*8px\s*!important;\s*gap:\s*8px\s*!important;/);
  assert.match(css, /\[data-testid="turn-cards-container"\]:empty\s*\{\s*padding-top:\s*0\s*!important;\s*padding-bottom:\s*0\s*!important;/);
  assert.match(css, /\[data-testid="cascade-system-message-toolbar"\] > div\s*\{\s*padding-top:\s*6px\s*!important;/);
  assert.match(css, /\[data-testid="user-input-step"\]\s*\{\s*padding-top:\s*12px\s*!important;\s*gap:\s*2px\s*!important;/);
  assert.match(css, /\[data-testid="agent-response"\] > \.cd-turn-tail-slot\s*\{[^}]*margin:\s*14px 0 2px 0\s*!important;/);
  assert.match(css, /\[data-testid="agent-response"\] > \.cd-turn-tail-slot\[data-cd-after-cards="1"\]\s*\{\s*margin-top:\s*10px\s*!important;/);
  assert.match(css, /\[data-testid="step-plan"\]\s*\{[^}]*margin:\s*12px 0 8px;/);
  assert.match(css, /\[data-testid="step-plan-item"\]\s*\{[^}]*font-size:\s*14px\s*!important;\s*line-height:\s*20px\s*!important;/);
});

test("100% color/brightness parity, borderless hover on active/settled status rows, cubic bottom scroll scrim, elevation shadows, and zero-reflow sidebar switch", () => {
  assert.match(css, /body\.dark\s*\{[^}]*--cd-surface-2:\s*#1F1F1F;[^}]*--cd-ink-1:\s*#EFEFEF;[^}]*--cd-ink-2:\s*#EFEFEF;[^}]*--cd-ink-3:\s*#9C9C9C;[^}]*--cd-ink-4:\s*#828282;/);
  assert.match(css, /body:not\(\.dark\)\s*\{[^}]*--cd-ink-1:\s*#191919;[^}]*--cd-ink-2:\s*#191919;[^}]*--cd-ink-3:\s*#666666;[^}]*--cd-ink-4:\s*#767676;/);
  assert.match(css, /body\.dark \[data-lexical-placeholder="true"\][\s\S]{0,120}color:\s*#8E8E8E\s*!important;/);
  assert.match(css, /\[data-testid="progress-updates-collapsible"\],\s*\[data-cd-active-step="1"\],\s*\[data-testid="ephemeral-tool-status"\],\s*\[data-testid="agent-loading"\]\):is\(:hover,\s*:active,\s*:focus\)\s*\{\s*background-color:\s*transparent\s*!important;/);
  assert.match(css, /\[data-testid="conversation-view"\] > \.self-stretch > \.absolute\.bottom-0\.pointer-events-none\s*\{[^}]*z-index:\s*12\s*!important;[^}]*contain:\s*strict;/);
  assert.doesNotMatch(css, /\[data-autoscroll-overlay-host\]\s*\{\s*z-index:/);
  assert.match(css, /body\.dark \[data-autoscroll-overlay-host\] > button\s*\{\s*background-color:\s*#303030\s*!important;[^}]*box-shadow:\s*0 1px 2px rgba\(0,\s*0,\s*0,\s*0\.18\),\s*0 2px 8px rgba\(0,\s*0,\s*0,\s*0\.24\)\s*!important;/);
  assert.match(js, /let lastKnownComposerH = 88;/);
  assert.match(js, /const MAX_WARM_SUBS = 64;/);
  assert.match(js, /let navMsgCh = typeof MessageChannel === "function"/);
  assert.match(js, /let switchDeferTimer = 0;/);
  assert.match(js, /meta\.standbyRaf = requestAnimationFrame/);
});

test("staggered step-plan convergence, live execution phase transitions, flush ask-receipt/artifact/option alignment, and Deliver-Before-Decide prompt architecture", () => {
  assert.doesNotMatch(css, /sibling-index\(\)/);
  assert.doesNotMatch(css, /@keyframes cd-step-card-grow/);
  assert.match(css, /@keyframes cd-step-box-converge\s*\{/);
  assert.match(css, /@keyframes cd-step-box-converge-dark\s*\{/);
  assert.match(css, /\[data-testid="step-plan"\]\s*\{[^}]*border-color:\s*rgba\(20, 20, 19, 0\.09\);/);
  assert.match(css, /body\.dark \[data-testid="step-plan"\]\s*\{[^}]*border-color:\s*rgba\(255, 255, 255, 0\.09\);/);
  assert.match(css, /\[data-turn-content="latest"\] :is\(\[data-testid="cascade-system-message-toolbar"\],\s*\[data-testid="message-actions"\]\)/);
  assert.match(css, /\[data-testid="step-plan"\]\[data-cd-sp-enter="1"\] \[data-testid="step-plan-item"\]:nth-child\(2\)\s*\{\s*animation-delay:\s*var\(--cd-sp-delay,\s*520ms\)\s*!important;/);
  assert.match(css, /\[data-testid="turn-cards-container"\]:not\(:empty\)\s*\{[^}]*padding-bottom:\s*8px\s*!important;/);
  assert.match(css, /\[data-testid="step-plan-chip"\]\s*\{[^}]*margin-left:\s*8px\s*!important;/);
  assert.match(css, /\[data-testid="idle-status-text"\]\s*\{[^}]*margin-top:\s*4px\s*!important;/);
  assert.match(js, /const stepMs = cappedN <= 5 \? 520/);
  assert.match(js, /--cd-sp-box-dur/);
  assert.match(css, /\[data-testid="step-plan-item"\]\[data-cd-sp-item-in="1"\]/);
  assert.match(js, /--cd-sp-count/);
  assert.match(js, /_cdSpHeightAnim/);
  assert.match(js, /data-cd-sp-item-in/);
  assert.match(js, /tid === "step-plan" \|\| tid === "step-plan-item"\) \{\s*layoutChanged = true;\s*_bus\.syncStepPlans && _bus\.syncStepPlans/);

  assert.match(css, /@keyframes cd-timeline-block-in\s*\{[\s\S]{0,220}filter:\s*blur\(4px\)/);
  assert.match(css, /@keyframes cd-prose-enter\s*\{/);
  assert.match(css, /@keyframes cd-stream-chunk-in\s*\{/);
  assert.match(css, /@keyframes cd-status-after-spark\s*\{/);
  assert.match(css, /\[data-cd-live-in="prose"\]\s*\{\s*animation:\s*cd-prose-enter 280ms cubic-bezier\(0\.22, 1, 0\.36, 1\) backwards\s*!important;/);
  assert.match(css, /\[data-cd-live-in="block"\]\s*\{[^}]*animation:\s*cd-timeline-block-in 430ms backwards\s*!important;/);
  assert.match(js, /height:\s*"0px",\s*paddingTop:\s*"0px"/);
  assert.match(css, /\[data-cd-live-in="settle"\],[\s\S]{0,220}\[data-cd-live-in="settle-children"\] > :not\(\.cd-dot-ind\)\s*\{\s*animation:\s*cd-status-after-spark 250ms ease-in-out 140ms both\s*!important;/);
  assert.match(js, /_bus\.onLiveTurnNode = onLiveTurnNode;/);
  assert.match(js, /_bus\.onLiveMdChunk = onLiveMdChunk;/);
  assert.match(js, /view\._cdSwitchSettledAt = now;/);

  assert.match(css, /\[data-testid="ask-question-option"\]\s*\{[^}]*align-items:\s*flex-start\s*!important;[^}]*padding:\s*8px 10px\s*!important;/);
  assert.match(css, /\[data-testid="ask-question-option-text"\]\s*\{[^}]*padding-top:\s*4px\s*!important;/);
  assert.match(css, /\[data-cd-ask-receipt="1"\]\[data-cd-ask-receipt-inline="1"\]\s*\{\s*margin:\s*4px 0 8px\s*!important;/);
  assert.match(css, /\[data-cd-ask-receipt-wrap="1"\]\s*\{\s*padding-left:\s*0\s*!important;/);
  assert.match(css, /\[data-cd-ask-toggle="1"\]\s*\{[^}]*padding:\s*4px 6px 4px 0\s*!important;/);
  assert.match(css, /\[data-testid="ask-question-entry-readonly"\] > div \+ div \.text-muted-foreground p\s*\{[^}]*color:\s*#767676\s*!important;/);
  assert.match(css, /body\.dark \[data-testid="ask-question-entry-readonly"\] > div \+ div \.text-muted-foreground p\s*\{[^}]*color:\s*#828282\s*!important;/);
  assert.match(css, /\[data-testid="artifact-card"\]\s*\{[^}]*margin:\s*8px 0\s*!important;[^}]*padding:\s*12px 16px\s*!important;/);
  assert.match(css, /\[data-testid="artifact-card-header"\] > :first-child\s*\{[^}]*gap:\s*8px\s*!important;[^}]*transform:\s*none\s*!important;/);
  assert.match(js, /data-cd-ask-receipt-inline/);
  assert.match(js, /data-cd-ask-receipt-wrap/);
  assert.match(js, /data-cd-ask-toggle/);

  const pZh = fs.readFileSync(path.join(repoRoot, "prompts", "GEMINI.md"), "utf8");
  const pEn = fs.readFileSync(path.join(repoRoot, "prompts", "GEMINI.en.md"), "utf8");
  assert.match(pZh, /先读证，再下口/);
  assert.match(pZh, /修根因，拒补丁/);
  assert.match(pZh, /最小改动与反过度工程/);
  assert.match(pZh, /先交物，再问策/);
  assert.match(pZh, /真诚直给，绝不迎合/);
  assert.match(pEn, /Read Before Acting/);
  assert.match(pEn, /Root Cause Over Band-Aids/);
  assert.match(pEn, /Minimal Scope & Anti-Overengineering/);
  assert.match(pEn, /Deliver Before Deciding/);
  assert.match(pEn, /Direct & Anti-Sycophancy/);
});

test("zero-flash dual step-plan switch, cold-switch liveReady gate, constant-velocity single shimmer, drag-safe pointerup switch, and silky split-pane resize/close", () => {
  assert.match(css, /\[data-testid="step-plan"\] \[data-testid="step-plan-item"\]\[data-status="pending"\] > span:nth-child\(2\)\s*\{\s*color:\s*rgba\(0, 0, 0, 0\.56\)\s*!important;/);
  assert.match(css, /body\.dark \[data-testid="step-plan"\]\[data-cd-sp-running="0"\] \[data-testid="step-plan-item"\]\[data-status="pending"\] > span:nth-child\(2\)\s*\{\s*color:\s*#EFEFEF\s*!important;/);
  assert.match(css, /\[data-testid="step-plan"\]\[data-cd-sp-snap="1"\] \[data-testid="step-plan-item"\] > span:nth-child\(2\)\s*\{\s*transition:\s*none\s*!important;/);
  assert.match(js, /const isViewReadyForLiveAnims = \(view\) =>/);
  assert.match(js, /_bus\.isViewReadyForLiveAnims = isViewReadyForLiveAnims;/);
  assert.match(js, /plan\._cdSpCid !== curCid/);
  assert.match(js, /const SHIMMER_PERIOD_MS = 3000;/);
  assert.match(js, /enforceSingleShimmerInView\(view, el\)/);
  assert.match(css, /html:is\(#cd#cd#cd#cd, \*\) body \.animate-shimmer-text \.shimmer-text-mask,/);
  assert.match(css, /body \.agy-layout-vars,\s*html:is\(#cd#cd#cd, \*\) body \[data-testid="overview-panel-host"\]\s*\{\s*transition:\s*none\s*!important;/);
  assert.match(js, /scheduleVpResizePolish/);
  assert.match(js, /vp\._cdWidthResizingUntil = now \+ 240;/);
  assert.match(js, /if \(rtid === "conversation-view" \|\| rtid === "overview-panel-host"\)/);
  assert.match(js, /const flushNarrowUpdates = \(\) =>/);
  assert.match(js, /const MAX_WARM_SUBS = 64;/);
});

test("run-meta isolates queued-turn timers from previous-turn wait and sums active executionId segments", () => {
  assert.match(js, /const queuedAnchorByKey = new Map\(\);/);
  assert.match(js, /const idleKeyByCid = new Map\(\);/);
  assert.match(js, /const sliceHasTurnStart = firstSliceIdx >= 0 && firstSliceIdx <= startIdx;/);
  assert.match(js, /segStart = prevEndMs > 0 && es\.cMs < prevEndMs \? prevEndMs : es\.cMs;/);
  assert.match(js, /priorWorkMs \+= Math\.max\(0, segEnd - segStart\);/);
  assert.match(js, /queuedAnchorByKey\.clear\(\);/);
  assert.match(js, /idleKeyByCid\.clear\(\);/);
});

test("home/toolbar composer prevents left-right overlap and fills empty Orchestrator/Gemini model menu icon slots", () => {
  assert.match(css, /\[data-testid="model-selector-orchestrator"\],\s*\[data-testid="orchestrator-picker-default"[\s\S]{0,420}span\[data-icon\]:empty\s*\{[\s\S]{0,360}background-image:\s*url\("data:image\/svg\+xml,/);
  assert.match(js, /\/gemini\|orchestrator\/i\.test\(label\)/);
  assert.match(css, /body\[data-cd-page="home"\] \.surface-composer-card\[data-cd-comp-card="1"\] \[data-cd-comp-model="1"\]\s*\{[\s\S]{0,260}grid-column:\s*1 \/ 3\s*!important;[\s\S]{0,260}max-width:\s*calc\(51% - 44px\)\s*!important;/);
  assert.match(css, /\[data-cd-comp-toolbar="1"\][\s\S]{0,420}max-width:\s*47%\s*!important;\s*min-width:\s*0\s*!important;\s*overflow:\s*hidden\s*!important;/);
  assert.match(css, /\[data-cd-comp-toolbar="1"\] a\s*\{[\s\S]{0,650}background-color:\s*transparent\s*!important;/);
  assert.match(js, /shell && shell\.getAttribute\("data-cd-has-toolbar"\) === "1"/);
  assert.match(js, /shell0 && shell0\.getAttribute\("data-cd-has-toolbar"\) === "1"/);
});

test("continuous shimmer phase across 1Hz mutations, single active thinking timer without duplicate duration, idle-gap run-meta split, and flush home placeholder alignment", () => {
  assert.match(js, /const readCloneShimmerState = \(clone\) =>/);
  assert.match(js, /a\.effect\.getComputedTiming\(\)/);
  assert.match(js, /const active = ct - delay;/);
  assert.doesNotMatch(js, /clone\.style\.setProperty\("--cd-shimmer-delay", delayCss\);\s*el\.appendChild\(clone\);/);
  assert.match(js, /const formatActiveShimmerText = \(rawTxt, hostEl\) =>/);
  assert.match(js, /ACTIVE_THINK_EN_RE\.test\(t\)\) return WORKING_LABELS\[loc\] \|\| "Thinking…";/);
  assert.match(js, /ACTIVE_THINK_ZH_RE\.test\(t\)\) return "思考中…";/);
  assert.match(css, /\[data-cd-shimmer-ready="1"\]\[data-cd-shimmer-compact="1"\]:not\(\[data-cd-shimmer-muted="1"\]\) \.shimmer-text-content\s*\{[\s\S]{0,180}position:\s*absolute\s*!important;[\s\S]{0,180}width:\s*0\s*!important;/);
  assert.match(css, /\[data-testid="conversation-view"\] \.cd-shimmer-base\s*\{\s*display:\s*block\s*!important;/);
  assert.match(js, /eid === segExecId && es\.cMs <= segEnd \+ 5000/);
  assert.match(js, /const turnAnchorByKey = new Map\(\);/);
  assert.match(js, /const blockedPauseByCid = new Map\(\);/);
  assert.match(js, /data-cd-wm-held="1"/);
  assert.match(css, /body\[data-cd-page="home"\] \.surface-composer-card\[data-cd-comp-card="1"\] \[data-lexical-placeholder="true"\][\s\S]{0,260}margin:\s*0\s*!important;\s*padding:\s*0\s*!important;/);
  assert.match(css, /body\[data-cd-page="home"\] \.surface-composer-card\[data-cd-comp-card="1"\] > \[data-cd-comp-editor="1"\] > :is\(\[data-cd-comp-lex="1"\], \.rounded-lg\) > \[data-lexical-placeholder="true"\]\s*\{\s*top:\s*14px\s*!important;\s*left:\s*16px\s*!important;\s*right:\s*16px\s*!important;/);
});

test("1:1 Graphite S-curve 3000ms composited shimmer parity and zero-blink active status row handovers", () => {
  assert.match(
    css,
    /@keyframes cd-shimmer-band\s*\{\s*0%,\s*15%\s*\{\s*animation-timing-function:\s*cubic-bezier\(0\.714, 0\.121, 0\.211, 0\.888\);\s*transform:\s*translate3d\(-62\.5%, 0, 0\);\s*\}\s*85%,\s*100%\s*\{\s*transform:\s*translate3d\(-12\.5%, 0, 0\);/
  );
  assert.match(js, /const findCloneBandAnim = \(clone\) =>/);
  assert.match(js, /nextAnim\.startTime = savedStart;/);
  assert.match(js, /cd-shimmer-base/);
  assert.match(js, /t\.querySelector && t\.querySelector\("\.animate-shimmer-text, \[data-cd-shimmer-host\], \.cd-dot-ind"\)/);
  assert.match(js, /if \(now - gapStart < 48\)/);
  assert.match(js, /const makeInstantEl = \(cid, now, isHandover\) =>/);
  assert.match(js, /if \(iRow && iDot && _bus\.runMetaAttach\) _bus\.runMetaAttach\(iRow, iDot\);/);
  assert.match(js, /gapHoldByCid\.size > 0/);
});

test("zero-jump paginated underfill anchoring, nested 75cqh & inline patrol tail-hold guards, overflow-free status rows, and single-unfold step-plan per turn", () => {
  assert.match(css, /\[data-quotable-root="true"\] div\[style\*="cqh"\]:not\(\[data-testid="hidden-slice-loading"\]\)/);
  assert.match(css, /\.bleed-contain\.overflow-y-auto\s*\{\s*overflow-x:\s*hidden\s*!important;/);
  assert.match(css, /\[data-testid="conversation-view"\] \.animate-shimmer-text,[\s\S]{0,700}min-width:\s*0\s*!important;\s*flex:\s*0 1 auto\s*!important;/);
  assert.match(css, /\[data-testid="conversation-view"\] \[data-testid="ephemeral-tool-status"\],\s*html:is\(#cd#cd#cd, \*\) body \[data-testid="conversation-view"\] \[data-testid="agent-loading"\]/);
  assert.match(js, /isPlaceholderAtAgentRespTail/);
  assert.match(js, /tailHost &&\s*tailHost\.closest/);
  assert.match(js, /clamped <= 420/);
  assert.match(js, /measureVpNaturalContentH/);
  assert.match(js, /syncOlderUnderfillPad/);
  assert.match(js, /pendingOlderFill/);
  assert.match(js, /refG\.style\.minHeight = ""/);
  assert.match(js, /stepPlanTurnByCid/);
  assert.match(js, /doneCount === 0/);
  assert.match(js, /canInitialUnfold/);
});

test("zero subpixel shimmer bottom bar leak and live step-plan resume spinner after ask_question", () => {
  assert.match(css, /\[data-testid="conversation-view"\] \.cd-shimmer-clone::after\s*\{[\s\S]{0,140}top:\s*1px\s*!important;\s*bottom:\s*1px\s*!important;/);
  assert.match(css, /\[data-testid="step-plan-item"\]\[data-status="pending"\]\[data-cd-sp-resumed="1"\] > span:first-child::before/);
  assert.match(css, /\[data-testid="step-plan-item"\]\[data-status="skipped"\] > span:nth-child\(2\)/);
  assert.match(js, /isStepPlanViewActivelyRunning/);
  assert.match(js, /data-cd-sp-resumed/);
  assert.match(js, /lastU\._cdTurnUid/);
  assert.match(js, /!\(statusChanged && layoutChanged && railChanged\) && r\.removedNodes/);
  assert.match(js, /\(statusChanged \|\| cascadeChanged\) && !layoutChanged && _bus\.syncStepPlans/);
});

test("terminal keep-as-is ask_question auto-stop with queue flush, Turn Wrap-Up local dismiss, user-wait timer isolation, and turn-end card routing", () => {
  assert.match(js, /const isTerminalNoOpChoice = \(rawText\) =>/);
  assert.match(js, /_bus\.isTerminalNoOpChoice = isTerminalNoOpChoice;/);
  assert.match(js, /data\.mode === "send" && hostEmbed && isTurnWrapUpOnlyHtml\(rawDoc\) && isTerminalNoOpChoice\(cleanPrompt\)/);
  assert.match(js, /mode:\s*"dismissed"/);
  assert.match(js, /const armTerminalAskStop = \(view\) =>/);
  assert.match(js, /isSingleQuestionAskCard/);
  assert.match(js, /document\.addEventListener\("keydown", onAskCardKeydown, true\)/);
  assert.match(js, /document\.removeEventListener\("keydown", onAskCardKeydown, true\)/);
  assert.match(js, /const isUserWaitStepInSlice = \(steps, idx\) =>/);
  assert.match(js, /!es\.afterUserWait && eid === segExecId && es\.cMs <= segEnd \+ 5000/);

  const pZh = fs.readFileSync(path.join(repoRoot, "prompts", "GEMINI.md"), "utf8");
  const pEn = fs.readFileSync(path.join(repoRoot, "prompts", "GEMINI.en.md"), "utf8");
  assert.match(pZh, /仅限回合中段挂起续跑/);
  assert.match(pZh, /仅发 `\{type:"cd-embed-visibility",hidden:true\}` 本地收起/);
  assert.match(pEn, /mid-turn blocking pause only/);
  assert.match(pEn, /only dismiss locally via `\{type:"cd-embed-visibility",hidden:true\}`/);
});

test("1:1 Claude 19.39161.4.0 prose parity: 0.9em inline code with bold wght 540 inheritance, strong wght 540, Windows mono Noto Sans SC fallback, and 24px CJK prose leading", () => {
  assert.match(css, /--cd-mono:\s*"Google Sans Code",\s*"SF Mono",[^;]+"PingFang SC",\s*"Noto Sans SC"/);
  assert.match(css, /--cd-mono:\s*"Google Sans Code",\s*"Cascadia Mono",\s*"JetBrains Mono",\s*Consolas,\s*"Noto Sans SC",\s*ui-monospace,\s*monospace/);
  assert.match(css, /body \[data-markdown-root\] code,[\s\S]{0,240}font-variation-settings:\s*var\(--cd-prose-code-fvs,\s*normal\)\s*!important;/);
  assert.match(css, /body \[data-markdown-root\] pre,[\s\S]{0,460}--cd-prose-code-fvs:\s*normal;[\s\S]{0,180}font-variation-settings:\s*normal\s*!important;/);
  assert.match(css, /body\.dark \[data-markdown-root\] strong,[\s\S]{0,220}--cd-prose-code-fvs:\s*"wght" 540;[\s\S]{0,120}font-variation-settings:\s*"wght" 540\s*!important;/);
  assert.match(css, /body\.dark \[data-markdown-root\] h1,[\s\S]{0,450}--cd-prose-code-fvs:\s*"wght" 540;/);
  assert.match(css, /body \[data-markdown-root\] :not\(pre\):not\(\.code-block\) > code,[\s\S]{0,320}font-size:\s*0\.9em\s*!important;\s*font-weight:\s*inherit\s*!important;/);
  assert.match(css, /body \[data-markdown-root\] :is\(td, th\) :not\(pre\):not\(\.code-block\) > code\s*\{[\s\S]{0,220}font-size:\s*0\.9em\s*!important;/);
  assert.match(css, /body \[data-markdown-root\] pre code,[\s\S]{0,280}font-size:\s*13px\s*!important;\s*font-weight:\s*400\s*!important;\s*font-variation-settings:\s*normal\s*!important;/);
  assert.match(css, /body \[data-markdown-root\] \.inline-pill\[data-quotable-inline="true"\]\s*\{[\s\S]{0,220}font-size:\s*0\.9em\s*!important;/);
  assert.doesNotMatch(css, /font-variation-settings:\s*"wght" 560/);
});

test("Antigravity 2.43.0 surfaces: neutral click-to-load external-image placeholder and opaque workspace-trust banner/modal in dark & light modes", () => {
  assert.match(css, /body\.dark \[data-testid="external-image-placeholder"\]:not\(\[data-inline="true"\]\)\s*\{[^}]*background-color:\s*#202020\s*!important;[^}]*border:\s*1px solid #303030\s*!important;[^}]*border-radius:\s*12px\s*!important;/);
  assert.match(css, /body:not\(\.dark\) \[data-testid="external-image-placeholder"\]:not\(\[data-inline="true"\]\)\s*\{[^}]*background-color:\s*#FAFAFA\s*!important;[^}]*border-radius:\s*12px\s*!important;/);
  assert.match(css, /\[data-testid="external-image-placeholder"\]:not\(\[data-inline="true"\]\) > span:first-child > span\.blur-md\s*\{\s*display:\s*none\s*!important;/);
  assert.match(css, /body\.dark \[data-testid="external-image-placeholder"\]\[data-inline="true"\]\s*\{[^}]*background-color:\s*#242424\s*!important;[^}]*border-radius:\s*6px\s*!important;/);
  assert.match(css, /body:not\(\.dark\) \[data-testid="external-image-placeholder"\]\[data-inline="true"\]\s*\{[^}]*background-color:\s*#F4F4F4\s*!important;[^}]*border-radius:\s*6px\s*!important;/);
  assert.match(css, /body\.dark \[data-testid="workspace-trust-restricted-banner"\]\s*\{[^}]*background-color:\s*#222222\s*!important;[^}]*border-radius:\s*12px\s*!important;/);
  assert.match(css, /body:not\(\.dark\) \[data-testid="workspace-trust-restricted-banner"\]\s*\{[^}]*background-color:\s*#FAFAFA\s*!important;[^}]*border-radius:\s*12px\s*!important;/);
  assert.match(css, /body\.dark \[data-testid="workspace-trust-folder-list"\]\s*\{[^}]*background-color:\s*#1E1E1E\s*!important;[^}]*border-radius:\s*10px\s*!important;/);
  assert.match(css, /body:not\(\.dark\) \[data-testid="workspace-trust-folder-list"\]\s*\{[^}]*background-color:\s*#F5F5F5\s*!important;[^}]*border-radius:\s*10px\s*!important;/);
  assert.match(css, /body\.dark \[data-testid="workspace-trust-confirm-btn"\]\s*\{[^}]*background-color:\s*#EFEFEF\s*!important;[^}]*color:\s*#191919\s*!important;/);
  assert.match(css, /body:not\(\.dark\) \[data-testid="workspace-trust-confirm-btn"\]\s*\{[^}]*background-color:\s*#191919\s*!important;[^}]*color:\s*#FFFFFF\s*!important;/);
});

test("zero-flash invalid-embed pre-classification gate & stationary press-switch zero-reflow pipeline", () => {
  assert.match(
    css,
    /\[data-testid="conversation-view"\] div\.md-block-card\.p-2\.border\.border-red-500\.text-red-500\.rounded:not\(\[data-cd-invalid-embed\]\)/
  );
  assert.match(
    css,
    /\[data-testid="conversation-view"\] \[data-testid="agent-embed-fallback"\]:not\(\[data-cd-invalid-embed\]\)/
  );
  assert.match(
    css,
    /div\.p-2\.border\.border-red-500\.text-red-500\.rounded:not\(\[data-cd-invalid-embed-hidden="1"\]\)\[data-cd-invalid-embed="1"\]/
  );
  assert.match(js, /const INV_ERR_SUFFIX_RE =/);
  assert.match(js, /tgt\.classList\.contains\("border-red-500"\) && tgt\.classList\.contains\("text-red-500"\)/);
  assert.match(js, /const schedulePressRowNav = \(row, anchor, targetCid\) =>/);
  assert.match(js, /schedulePressRowNav\(row, anchor, targetCid\);/);
  assert.match(js, /const isProviderCidMounted = \(pCid\) =>/);
  assert.match(js, /const isCidMountedInView = \(targetCid\) =>/);
  assert.match(js, /const fullH = canInitialUnfold \? Math\.round\(plan\.offsetHeight\) : 0;/);
  const cancelMatch = js.match(/const cancelSwitchBounceAnims = \(view\) => \{[\s\S]*?\n  \};/);
  assert.ok(cancelMatch, "cancelSwitchBounceAnims must exist");
  assert.doesNotMatch(cancelMatch[0], /subtree:\s*true/);
});

test("skin removes redundant DOM localization engine and language switcher while auto-following Antigravity official UI language", () => {
  assert.equal(fs.existsSync(path.join(repoRoot, "theme", "i18n.zh-CN.json")), false, "theme/i18n.zh-CN.json must be removed");
  assert.equal(fs.existsSync(path.join(repoRoot, "src", "js", "65-ui-i18n.js")), false, "src/js/65-ui-i18n.js must be removed");
  assert.equal(fs.existsSync(path.join(repoRoot, "scripts", "sync-i18n.mjs")), false, "scripts/sync-i18n.mjs must be removed");

  assert.doesNotMatch(js, /\(function initUiI18n\(\)/);
  assert.doesNotMatch(js, /_bus\.i18nActive|_bus\.setUiLang|_bus\.translateStatusText|cd-lang-seg|cd-lang-bar|cd-lang-opt|cd-lang-btn|cd-lang-lbl/);
  assert.doesNotMatch(css, /\.cd-lang-seg|\.cd-lang-bar|\.cd-lang-opt|\.cd-lang-lbl/);
  assert.match(js, /chrome\.i18n\.getUILanguage/);

  const moMatches = js.match(/\bnew\s+MutationObserver\s*\(/g) || [];
  assert.equal(moMatches.length, 1, "must keep a single rootObserver");
  const ivMatches = js.match(/\bsetInterval\s*\(/g) || [];
  assert.equal(ivMatches.length, 1, "must keep a single slowTicks timer");

  const recCfg = JSON.parse(fs.readFileSync(path.join(repoRoot, "theme", "config.recommended.json"), "utf8"));
  assert.equal("uiLang" in recCfg, false);
  assert.equal(recCfg.modules.i18n, false);
});

test("media-modal conversation gallery supports wheel up/down, full 4-way arrow navigation, copy/download sync, and dark/light controls", () => {
  assert.match(js, /MEDIA_GALLERY_LABELS/);
  assert.match(js, /collectConversationMediaItems/);
  assert.match(js, /findNativeGalleryNav/);
  assert.match(js, /applyGalleryItemToModal/);
  assert.match(js, /stepGalleryFromWheel/);
  assert.match(js, /onModalGalleryKeyDownCapture/);
  assert.match(js, /onModalActionClickCapture/);
  assert.match(js, /onConversationImgTriggerCapture/);
  assert.match(js, /key !== "ArrowLeft" &&[\s\S]{0,80}key !== "ArrowRight" &&[\s\S]{0,80}key !== "ArrowUp" &&[\s\S]{0,80}key !== "ArrowDown"/);
  assert.match(js, /modalZoomResetLatchUntil = performance\.now\(\) \+ 340/);
  assert.match(js, /document\.addEventListener\("keydown", onModalGalleryKeyDownCapture, true\)/);
  assert.match(js, /document\.removeEventListener\("keydown", onModalGalleryKeyDownCapture, true\)/);
  assert.match(js, /clearActiveGalleryUi\(\)/);
  assert.match(js, /_bus\.syncMediaModalGallery = queueMediaModalGallerySync/);
  assert.match(css, /body\.dark \[data-testid="media-modal"\] \.cd-gal-arrow,\s*html:is\(#cd#cd#cd#cd, \*\) body\.dark \[data-testid="media-modal"\] \.cd-gal-pill/);
  assert.match(css, /body:not\(\.dark\) \[data-testid="media-modal"\] \.cd-gal-arrow,\s*html:is\(#cd#cd#cd#cd, \*\) body:not\(\.dark\) \[data-testid="media-modal"\] \.cd-gal-pill/);
  assert.match(css, /\[data-testid="media-modal"\] \.cd-gal-arrow\.cd-gal-prev/);
  assert.match(css, /\[data-testid="media-modal"\] \.cd-gal-arrow\.cd-gal-next/);
  assert.match(css, /\[data-testid="media-modal"\]\[data-cd-gallery="1"\] \[data-testid="media-modal-title"\]\[data-cd-gal-title-empty="1"\]/);
});

test("zero whole-subtree invalidation on conversation-view switching/hydrating and body[data-cd-page=home], warm fast-reveal, and daemon preview filter", () => {
  assert.doesNotMatch(css, /:not\(\[data-cd-switching/);
  assert.doesNotMatch(css, /:not\(\[data-cd-hydrating/);
  assert.doesNotMatch(css, /\[data-testid="conversation-view"\]\[data-cd-hydrating/);
  assert.doesNotMatch(css, /\[data-testid="conversation-view"\]\[data-cd-switching="1"\]\s+[^\s{,]/);
  assert.doesNotMatch(css, /body\[data-cd-page="home"\][^\n{]*> :not\(/);
  assert.doesNotMatch(css, /body(?:\.dark)?(?::not\(\[data-cd-page="home"\]\)|\[data-cd-page="home"\])[^\n{]*\[data-testid="/);
  assert.doesNotMatch(css, /\[data-testid="autoscroll-viewport"\]\[data-cd-vp-hydrating="1"\]\s*\{[^}]*pointer-events:\s*none/);
  assert.match(css, /\[data-testid="autoscroll-viewport"\]\[data-cd-vp-hydrating="1"\]/);
  assert.match(css, /\[data-testid="step-plan"\]\[data-cd-sp-snap="1"\] \[data-testid="step-plan-item"\] > span:nth-child\(2\)/);
  assert.match(css, /\[data-testid="conversation-view"\] \[data-cd-dock-enter="1"\]/);
  assert.match(css, /\[data-testid="conversation-view"\] \[data-cd-stop-enter="1"\]/);
  assert.match(js, /const setViewHydrating = \(view, on\) =>/);
  assert.match(js, /data-cd-vp-hydrating/);
  assert.match(js, /data-cd-sp-snap/);
  assert.match(js, /data-cd-dock-enter/);
  assert.match(js, /data-cd-stop-enter/);
  assert.match(js, /leaveAlreadyDone/);
  const daemonSrc = fs.readFileSync(path.join(repoRoot, "scripts", "daemon.mjs"), "utf8");
  assert.match(daemonSrc, /const isAntigravityTarget = \(target\) =>/);
  assert.match(daemonSrc, /const checkIsAgyApp = \(\) =>/);
  assert.match(daemonSrc, /skipped:\s*"non-antigravity"/);
});

test("zero-flash Frame-0 TXT card upgrade on send & switch without layout reads or switching-guard stall", () => {
  assert.match(js, /upgradeLargeUserMessagesImmediate:\s*null/);
  assert.match(js, /_bus\.upgradeLargeUserMessagesImmediate = \(root\) => upgradeLargeUserMessages\(root, true\)/);
  assert.match(js, /const upgradeLargeUserMessages = \(root, txtOnlyArg\) =>/);
  assert.match(js, /if \(txtOnly\) continue;/);
  assert.match(js, /if \(firstForCid\) \{\s*upgradeLargeUserMessages\(view, true\);/);
  assert.match(js, /syncEmbedLifecycleForView\(view\);\s*scheduleIdleUmSweep\(\);/);
  assert.match(js, /_bus\.upgradeLargeUserMessagesImmediate && _bus\.upgradeLargeUserMessagesImmediate\(node\)/);
  assert.match(js, /data-cd-paste-committing/);
  assert.match(css, /\.surface-composer-card\[data-cd-paste-committing="1"\] \[data-lexical-editor="true"\]\s*\{[^}]*opacity:\s*0\s*!important;/);
});

test("Claude 19.39161.4.0 crisp Enter-send zero-bounce, monotonic send cushion, and direct card send without composer prefill flash", () => {
  assert.match(css, /@keyframes cd-bubble-enter\s*\{\s*0%\s*\{\s*opacity:\s*0\.92;\s*\}\s*100%\s*\{\s*opacity:\s*1;\s*\}\s*\}/);
  assert.match(css, /\.agy-user-bubble-frame\.cd-bubble-enter\s*\{\s*animation:\s*cd-bubble-enter 90ms ease-out both\s*!important;\s*\}/);
  assert.match(css, /\[data-testid="pending-bubble-pulse"\]\s*\{\s*display:\s*none\s*!important;\s*animation:\s*none\s*!important;\s*\}/);
  assert.match(css, /\[data-testid="conversation-view"\] \[data-testid="pending-user-messages"\]\s*\{\s*margin-top:\s*20px\s*!important;\s*\}/);
  assert.match(css, /\[data-testid="autoscroll-viewport"\]\[data-cd-pinned="1"\] > \.mx-auto > div\s*\{\s*min-height:\s*0\s*!important;\s*\}/);
  assert.match(css, /:is\(\[data-testid="agent-embed"\], \.cd-turn-tail-embed\)\[data-cd-embed-dismissing="1"\]\s*\{\s*pointer-events:\s*none\s*!important;\s*\}/);
  assert.match(js, /const markSendIntent = \(hostView, opts\) =>/);
  assert.match(js, /const holdSendFloor = \(view\) =>/);
  assert.match(js, /const flushSendFloor = \(view\) =>/);
  assert.match(js, /const clearSendCushion = \(view\) =>/);
  assert.match(js, /vst\.sendCushionPx = deficit/);
  assert.match(js, /absorbedDh = Math\.min\(vst\.sendCushionPx, dh\)/);
  assert.match(js, /behavior:\s*"instant"/);
  assert.match(js, /const wasPendingSwap =/);
  assert.match(js, /if \(_bus\.statusSyncNow\) _bus\.statusSyncNow\(hostView\);/);
  assert.match(js, /const armTailCardSendDismiss = \(scope, targetEmbed\) =>/);
  assert.match(js, /const flushTailCardSendDismiss = \(scope\) =>/);
  assert.match(js, /const pinViewportBottomOnSend = \(view, message\) =>/);
  assert.doesNotMatch(js, /message\.scrollIntoView\(\{\s*block:\s*"nearest",\s*behavior:\s*"instant"\s*\}\)/);
  assert.match(js, /const findFiberSendContext = \(el\) =>/);
  assert.match(js, /const sendPromptDirectly = \(viewEl, cleanPrompt, fallbackEl\) =>/);
  assert.match(js, /source:\s*"inlineCard"/);
  assert.match(js, /\$typeName:\s*"exa\.codeium_common_pb\.TextOrScopeItem"/);
  assert.match(js, /visEmbed\._cdPendingSendDismissUntil && performance\.now\(\) < visEmbed\._cdPendingSendDismissUntil/);
});

test("1:1 Claude Desktop 19.39161.4.0 running-status, 2s quiet threshold, ut() adaptive token smoother, Fq/uB/nW formatters, and all states parity", () => {
  assert.match(css, /\.cd-dot-ind\s*\{\s*order:\s*-2;/);
  assert.match(css, /\.cd-run-meta\[data-cd-meta-pos="after"\]\s*\{\s*order:\s*1;/);
  assert.match(css, /\[data-cd-run-meta="1"\] > svg:last-of-type\s*\{\s*order:\s*2;/);
  assert.match(js, /const CLOCK_SHOW_MIN_SEC = 2;/);
  assert.match(js, /const COMPACT_HOOK_MIN_MS = 5000;/);
  assert.match(js, /activeHookName === "context_summary" && hookStartMs > 0 && now - hookStartMs >= COMPACT_HOOK_MIN_MS/);
  assert.match(js, /status === 9 \|\| status === "WAITING"/);
  assert.match(js, /lastStep\.step\.case === "checkpoint"/);
  assert.match(js, /if \(host\.closest && host\.closest\("\[data-cd-instant-loading\]"\)\) return "";/);
  const readHostMatch = js.match(/const readHostLabelText = \(host\) => \{[\s\S]*?\n  \};/);
  assert.ok(readHostMatch, "readHostLabelText must exist");
  assert.doesNotMatch(readHostMatch[0], /cd-shimmer-base|cd-shimmer-clone|cd-instant-text/);
  assert.match(js, /const isPluginUiNode = \(n\) =>/);
  assert.match(js, /const readNativeChildText = \(root\) =>/);
  assert.match(js, /const SMOOTH_FIRST_RAMP_MS = 1200;/);
  assert.match(js, /const SMOOTH_MIN_WINDOW_MS = 300;/);
  assert.match(js, /const SMOOTH_MAX_WINDOW_MS = 3000;/);
  assert.match(js, /const SMOOTH_SNAP_AGE_MS = 5000;/);
  assert.match(js, /const SMOOTH_TICK_MS = 100;/);
  assert.match(js, /const STALL_STILL_SEC = 30;/);
  assert.match(js, /const STALL_COMPLEX_SEC = 60;/);
  assert.match(js, /const FINISHED_HOLD_MS = 1500;/);
  assert.match(js, /const quantizeTok = \(n\) => \{\s*const step = n < 999\.5 \? 1 : n < 999950 \? 100 : n < 999950000 \? 1e5 : 1e8;/);
  assert.match(js, /q === 1 \? "1 token" : fmtTokNum\(q\) \+ " tokens"/);
  assert.match(js, /style:\s*"unit"/);
  assert.match(js, /unitDisplay:\s*"narrow"/);
  assert.match(js, /Stopping…/);
  assert.match(js, /Compacting session…/);
  assert.match(js, /Still thinking…/);
  assert.match(js, /Working through a complex response…/);
  assert.match(js, /1 task running/);
  assert.match(js, /1 task finished/);
  assert.match(js, /nextAlignedSecondDelay/);
  assert.match(js, /setTextDirect/);
  assert.match(js, /_bus\.runMetaState = getViewRunState;/);
  assert.match(js, /rm && rm\.overrideLabel/);
});

test("single-navigation sync srcdoc interception, anti-throttle loading viewport, safe last-</head> cascade order, and unloaded-frame reveal guard (anti-#121212 black embed box)", () => {
  assert.match(js, /window\.__cdNativeSrcdocDesc/);
  assert.match(js, /const installProtoSrcdocHook = \(\) =>/);
  assert.match(js, /Object\.defineProperty\(HTMLIFrameElement\.prototype, "srcdoc"/);
  assert.match(js, /window\.__cdProtoSrcdocHookGen === _bus\.gen[\s\S]*?Object\.defineProperty\(HTMLIFrameElement\.prototype, "srcdoc", SRC_DOC_DESC\)/);
  assert.match(js, /const findSafeCloseHeadIndex = \(html\) =>/);
  assert.match(js, /const buildPatchedCardSrcdoc = \(baseRaw, ownerEmbed, frame, afterAnswer\) =>/);
  assert.match(js, /const buildPatchedPassiveSrcdoc = \(baseRaw, ownerEmbed, frame\) =>/);
  assert.match(js, /interceptEmbedSrcdocSet = \(frame, rawVal\) =>/);
  assert.match(js, /const isOfflineSandboxFrame = \(frame\) =>/);
  assert.match(js, /frame\._cdLoaded = true;/);
  assert.match(js, /if \(!isProvisional\) frame\._cdHasMeasured = true;/);
  assert.match(js, /const unwrapSrcdocValue = \(val\) =>/);
  assert.match(js, /tt\.isHTML\(val\)/);
  assert.match(js, /const writeNativeSrcdoc = \(frame, nextVal, origVal\) =>/);
  assert.match(js, /const isPatchedWithOwnSizer = \(html\) =>/);
  assert.match(js, /const deadOrUnloaded = !frame\._cdLoaded \|\| \(hasOwnSizerScript && !frame\._cdHasOwnSizer\);/);
  assert.match(js, /deadOrUnloaded &&[\s\S]*?!frame\._cdHasMeasured &&[\s\S]*?\(frame\._cdHealCount \|\| 0\) < 2/);
  assert.match(js, /frame\._cdHealing = true;[\s\S]*?frame\.removeAttribute\("srcdoc"\);[\s\S]*?writeNativeSrcdoc\(frame, curSrcdoc\);/);
  assert.match(js, /if \(nativeH >= 40 && ms >= 280 && \(!hasOwnSizerScript \|\| frame\._cdHealCount >= 1\)\)/);
  assert.match(js, /else if \(frame\._cdLoaded && ms >= 650 && !hasOwnSizerScript\)/);
  assert.match(js, /'html\[data-cd-theme="dark"\],html\.dark,html\[data-cd-theme="dark"\] body\{'\s*\+\s*"color-scheme:dark!important;"/);
  assert.match(js, /root\.classList\.toggle\('dark',d\.theme==='dark'\)/);
  assert.match(css, /:is\(\[data-testid="agent-embed"\], \.cd-turn-tail-embed\):not\(\[data-cd-embed-ready="1"\]\):not\(\[data-cd-embed-hidden="1"\]\):not\(\[data-cd-embed-docked="1"\]\)\s*\{\s*position:\s*relative\s*!important;\s*overflow:\s*visible\s*!important;\s*\}/);
  assert.match(css, /\[srcdoc\]:not\(\[srcdoc=""\]\):not\(\[src\]\)\s*\{[\s\S]*?height:\s*2px\s*!important;[\s\S]*?opacity:\s*0\.001\s*!important;/);
  assert.match(css, /\[data-testid="agent-embed"\]:not\(\[data-cd-embed-ready="1"\]\) \[data-testid="agent-embed-open-button"\]\s*\{\s*opacity:\s*0\s*!important;\s*pointer-events:\s*none\s*!important;\s*\}/);
});

test("zero-bounce long-conversation switch: native AutoScroll/V4b handover, 88px floor parity, causal up-intent anti-detach, open-anchor window, and latest turn-cards-container height hold", () => {
  assert.match(css, /--cd-composer-h:\s*88px;/);
  assert.match(css, /padding-bottom:\s*calc\(var\(--cd-composer-h,\s*88px\)\s*\+\s*64px\)\s*!important;/);
  assert.match(css, /\[data-testid="conversation-view"\] \[data-testid="turn-cards-container"\]\[data-cd-tcc-hold="1"\]\s*\{[\s\S]*?min-height:\s*var\(--cd-tcc-h,\s*0px\)\s*!important;/);
  assert.match(js, /snapshotLeaveScrollState:\s*null/);
  assert.match(js, /const findAutoScrollHandle = \(viewOrVp\) =>/);
  assert.match(js, /typeof curVal\.forceScrollToBottom === "function"/);
  assert.match(js, /const handOverNativeAutoScrollToBottom = \(view, vp\) =>/);
  assert.match(js, /handle\.forceScrollToBottom\(\);/);
  assert.match(js, /const leaveScrollIntentByCid = new Map\(\);/);
  assert.match(js, /const snapshotLeaveScrollState = \(viewArg\) =>/);
  assert.match(js, /const isTargetRestoreMidScroll = \(rawCid\) =>/);
  assert.match(js, /const turnCardHeightByKey = new Map\(\);/);
  assert.match(js, /const syncLatestTurnCardHold = \(view\) =>/);
  assert.match(js, /const recordLatestTurnCardHeight = \(view\) =>/);
  assert.match(js, /const schedulePrePaintRepin = \(view, vp\) =>/);
  assert.match(js, /const hasUpIntent = now - \(vp\._cdLastUpIntentAt \|\| 0\) < 450;/);
  assert.match(js, /const inOpenAnchor = now < \(view\._cdOpenAnchorUntil \|\| 0\);/);
  assert.match(js, /view\._cdOpenAnchorUntil = now \+ 3500;/);
  assert.match(js, /const restoreMid = isTargetRestoreMidScroll\(normTarget \|\| curCid\);/);
  assert.match(js, /if \(view\.querySelector\('\[data-testid="hidden-slice-loading"\]'\)\) return false;/);
  assert.match(js, /const isMonoGrow = curSh > \(vp\._cdLastWriteSh \|\| 0\) && maxTop > vp\.scrollTop;/);
});

test("detached upload canvas fast-path accelerates PNG/JPEG/WebP compression and restores native prototypes on cleanup", () => {
  assert.match(js, /const UPLOAD_MAIN_B64_MAX = 5242880;/);
  assert.match(js, /const UPLOAD_THUMB_B64_MAX = 13650;/);
  assert.match(js, /const uploadCanvasMeta = new WeakMap\(\);/);
  assert.match(js, /patchedCanvasDrawImage\._cdOrigDraw = origCanvasDrawImage;/);
  assert.match(js, /patchedCanvasToDataURL\._cdOrigToDataURL = origCanvasToDataURL;/);
  assert.match(js, /const meta = !this\.isConnected \? uploadCanvasMeta\.get\(this\) : null;/);
  assert.match(js, /if \(maxSide === 320 && origMax > 320 && t !== "image\/svg\+xml"\)/);
  assert.match(js, /if \(maxSide === 2000 && origMax > 2000\)/);
  assert.match(js, /canvasCtxProto\.drawImage === patchedCanvasDrawImage[\s\S]*?canvasCtxProto\.drawImage = origCanvasDrawImage/);
  assert.match(js, /canvasElProto\.toDataURL === patchedCanvasToDataURL[\s\S]*?canvasElProto\.toDataURL = origCanvasToDataURL/);
});















