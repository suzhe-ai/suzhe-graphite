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
    /body:not\(\.dark\)\s+\.bg-sidebar:not\(\[data-has-browser-hole="true"\]\)[\s\S]*?:not\(\.browser-hole-ancestor\)\s*\{[^}]*background-color:\s*#F2F0EA\s*!important/
  );
});

test("floating composer host mirrors overview-panel-reserve and preserves conversation-nav-reserve", () => {
  assert.match(
    css,
    /\[data-testid="conversation-view"\]\s*>\s*\.flex-shrink-0\.pb-4\.gap-2\s*\{[^}]*box-sizing:\s*border-box\s*!important[^}]*padding-right:\s*calc\(var\(--overview-panel-reserve,\s*0px\)\s*\+\s*1rem\)\s*!important/
  );
  assert.match(
    css,
    /\[data-testid="conversation-view"\]\[data-cd-odd-w="1"\]\s+\[data-testid="autoscroll-viewport"\]\s*\{[^}]*padding-left:\s*calc\(var\(--conversation-nav-reserve,\s*0px\)\s*\+\s*17px\)\s*!important/
  );
  assert.match(
    css,
    /\[data-testid="conversation-view"\]\[data-cd-odd-w="1"\]\s*>\s*\.flex-shrink-0\.pb-4\.gap-2\s*\{[^}]*padding-left:\s*calc\(var\(--conversation-nav-reserve,\s*0px\)\s*\+\s*17px\)\s*!important/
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
  assert.match(css, /@keyframes cd-mdot-wave/);
  assert.match(css, /@keyframes cd-mdot-spin/);
  assert.match(css, /\.cd-dot-ind\[data-cd-dot-state="thinking"\]/);
  assert.match(js, /data-cd-dot-state/);
});

test("cross-platform typography stack isolates Win32 fonts and avoids optimizeLegibility", () => {
  assert.match(css, /:root\s*\{[^}]*--cd-sans:\s*-apple-system,\s*BlinkMacSystemFont/);
  assert.match(css, /html\[data-ag-os="win32"\][^{]*\{[^}]*--cd-sans:\s*"Segoe UI Variable"/);
  assert.doesNotMatch(css, /text-rendering\s*:\s*optimizeLegibility/i);
  assert.doesNotMatch(css, /\.bg-sidebar\s*\{[^}]*Segoe UI/);
  assert.doesNotMatch(js, /getClientRects\s*\(\)/);
});

test("240Hz tactile responsiveness removes sidebar/menu hover trails and keeps 0ms active press", () => {
  assert.match(css, /html body button:active/);
  assert.match(css, /\[data-testid="conversation-row-sidebar"\][^{]*\{[^}]*transition:\s*none\s*!important/);
  assert.match(css, /\[role="menuitem"\],[^{]*\[role="option"\][^{]*\{[^}]*transition:\s*none\s*!important/);
  assert.match(css, /\[data-testid="conversation-list-sidebar"\]\s*\{[^}]*contain:\s*layout style/);
});

test("scroll hot-paths avoid forced win-controls reflow and menus enforce 12px/8px/4px concentric radii", () => {
  assert.doesNotMatch(js, /const scan = \(\) => \{[\s\S]{0,120}_syncWinControls\(\)/);
  assert.match(js, /tgt\.closest\('\[data-ag-plugin-ui\], \[data-lexical-editor="true"\]'\)/);
  assert.match(css, /body\.dark \[role="menu"\],\s*html:is\(#cd#cd#cd, \*\) body\.dark \[role="listbox"\]:not\(:empty\):not\(\[data-base-ui-inert\]\)\s*\{[^}]*border-radius:\s*12px\s*!important;\s*padding:\s*4px\s*!important/);
  assert.match(css, /body\.dark \[role="menuitem"\],\s*html:is\(#cd#cd#cd, \*\) body\.dark \[role="option"\]\s*\{[^}]*border-radius:\s*8px\s*!important/);
  assert.match(css, /transform:\s*scale\(0\.95\)\s*!important/);
});

test("top scroll fade skirt, directional popover anchor, warm terracotta selection, and empty listbox guard", () => {
  assert.match(css, /\[data-testid="conversation-view"\] > \.relative\.self-stretch\.flex-grow::before/);
  assert.match(css, /\.agy-overlay\[data-side="top"\]\[data-align="start"\]\s*\{[^}]*transform-origin:\s*bottom left/);
  assert.match(css, /body\.dark ::selection\s*\{[^}]*rgba\(217,\s*119,\s*87,\s*0\.28\)/);
  assert.match(css, /\[role="listbox"\]:is\(:empty, \[data-base-ui-inert\]\)/);
  assert.match(css, /\[data-testid="user-message-content"\] :not\(pre\):not\(\.code-block\) > code/);
});
