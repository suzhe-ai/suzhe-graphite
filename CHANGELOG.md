# Changelog

**English** · [简体中文](CHANGELOG.zh-CN.md)

All notable changes to `suzhe-graphite` are documented in this file.  
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.7.46] - 2026-12-31

Eliminates **first-click `#121212` black `<agent-embed>` OOPIF cards** under Antigravity `2.43.1`'s `TrustedHTML` CSP (`unwrapSrcdocValue` + `writeNativeSrcdoc` + 2-rAF `removeAttribute("srcdoc")` auto-heal), accelerates **image upload / paste / drop main-thread encoding by up to 10.1×** (detached upload canvas fast-path cutting 4× 4K PNG batch stalls by `60.5%`), and upgrades the companion **`<agent-embed>` card protocol to Desktop / Mobile Web / Native iOS App tri-surface compatibility** (`105 / 105` tests passing).

### Fixed
- **First-click `#121212` solid black `<agent-embed>` cards under `TrustedHTML` (`src/js/30-layout-embed-cards.js`, `src/js/31-layout-embed-lifecycle.js`, `src/js/36-layout-card-actions.js`, `tests/theme-invariants.test.mjs`)**:
  - Antigravity `2.43.1` assigns a `TrustedHTML` object (not a primitive `string`) to `iframe.srcdoc`, causing `typeof val === "string"` inside `installProtoSrcdocHook` to miss the initial synchronous assignment and fall back to a post-mount double-`srcdoc` rewrite that poisoned Chromium's OOPIF paint until re-entering the conversation. Added `unwrapSrcdocValue` (`window.trustedTypes.isHTML(val)` / `TrustedHTML` constructor guard) and `writeNativeSrcdoc` fallback so the single-navigation interceptor catches every initial assignment synchronously.
  - Hardened `armEmbedSizeWatch` with `isPatchedWithOwnSizer` and a two-rAF `removeAttribute("srcdoc")` → `writeNativeSrcdoc` auto-heal sequence (`_cdHealing`, up to `2` attempts) plus deduplicated watch keys (`_cdSizeWatchKey`) so any genuinely stalled opaque-origin `about:srcdoc` commit self-recovers cleanly without ever revealing an unloaded black box (`35 / 35` headless stress trials passing).
- **Intermittent image upload / paste / drop main-thread stalls (`src/js/35-layout-paste-docs.js`, `src/js/39-layout-media-modal-and-scan.js`, `tests/theme-invariants.test.mjs`)**:
  - Added a surgical detached-canvas (`!this.isConnected`) upload encoder fast-path (`patchedCanvasDrawImage` + `patchedCanvasToDataURL` tracked via `uploadCanvasMeta` `WeakMap`, cleanly restored on reload/uninstall in `onClean`) targeting Antigravity's synchronous `e5b` / `g5b` main-thread compression loop:
    - Zero-loss `0ms` passthrough for `<= 2000px` &amp; `<= 3.93 MB` `1:1` JPEG/WebP images (skipping redundant canvas re-encode).
    - Single-encode `320px` JPEG thumbnail fast-path (eliminating the doomed `toDataURL("image/png")` + 6-round JPEG binary-search loop run on every attachment).
    - Direct high-quality JPEG encoding for `> 2000px` noisy PNG (`> 3.93 MB`) and slow software-encoded WebP uploads while preserving lossless PNG for crisp UI screenshots.
  - Verified on live Antigravity Electron: `1920×1080` UI PNG `4ms → 2ms` (lossless PNG kept), `1600×1000` JPEG `31ms → 6ms` (`5.2×`), `2560×1440` WebP `292ms → 29ms` (`10.1×`), `3840×2160` noisy PNG `322ms → 104ms` (`3.1×`), and `4× 4K` PNG batch `860ms → 340ms` (`-60.5%`).

### Improved
- **Desktop / Mobile Web / Native iOS App tri-surface `<agent-embed>` card protocol (`prompts/GEMINI.md`, `prompts/GEMINI.en.md`)**:
  - Documented the Google Antigravity native iOS/Android App `WKWebView` isolation boundary (`PROMPT` / `cd-fill-composer` messages are not bridged into the native mobile composer) and upgraded the companion prompt card contract: non-desktop embeds now run synchronous-gesture clipboard copy inside the `click` stack (fixing iOS `setTimeout` activation loss), reveal an inline status bar + selectable readonly command tray + explicit Copy button directly inside the card (replacing off-screen `fixed bottom` toasts), collapse no-op Card C dismiss chips in place, and add `cursor: pointer; -webkit-tap-highlight-color: transparent` alongside `touch-action: manipulation` (`105 / 105` tests passing).

## [1.7.45] - 2026-12-29

Eliminates **long-conversation sidebar switch rebound / content bounce** by handing over Antigravity's native `AutoScroll` / `V4b` scroll-restoration state machine via React Fiber (`forceScrollToBottom`), aligning the baseline composer floor to `88px` (`0px` initial delta), caching and pre-holding latest-turn `turn-cards-container` height on Frame 0, and upgrading scroll tracking to causal up-intent anti-detach with a `3.5s` open-anchor window and double-microtask pre-paint repin (`104 / 104` tests passing).

### Fixed
- **Long-conversation switch rebound, `V4b` tug-of-war, and `2000ms` delayed snap-back (`src/js/00-bus.js`, `src/js/10-graphite-core.js`, `src/js/32-layout-viewport-and-images.js`, `src/js/38-layout-view-switch.js`, `src/js/39-layout-media-modal-and-scan.js`, `src/css/20-composer-and-scroll.css`, `src/css/40-typography-and-markdown.css`, `tests/theme-invariants.test.mjs`)**:
  - **Native `AutoScroll` / `V4b` handover &amp; reading-intent preservation**: Records accurate leave-time scroll intent (`leaveScrollIntentByCid`) before sidebar/history navigation. Returning to a thread left at the bottom (including active running threads or threads that gained background steps while away) invokes Antigravity's native `AutoScroll.forceScrollToBottom()` handle (`findAutoScrollHandle` / `handOverNativeAutoScrollToBottom`) in the pre-paint microtask — atomically terminating `V4b`'s `setInterval`, `ResizeObserver`, `scroll` rebound listener, and `2000ms` fallback timer while clearing `EAd` floor and re-enabling native bottom follow. Returning to a thread intentionally scrolled up mid-history enters `_cdRestoreMode` and respects the user's reading position with zero tug-of-war.
  - **Zero-delta `88px` baseline floor**: Aligned `:root` `--cd-composer-h` and the `20-composer-and-scroll.css` fallback from `82px` to the measured single-row `88px` (`152px` total reserve), eliminating the universal `+6px` first-mount `scrollHeight` shift that previously re-triggered `V4b` and extra `ResizeObserver` writes on every thread switch.
  - **Frame-0 latest-turn `changed-files-card` room-hold**: Added `turnCardHeightByKey` (`localStorage["graphite.turnCardH.v1"]`) and `syncLatestTurnCardHold` / `recordLatestTurnCardHeight` (`data-cd-tcc-hold="1"`) keyed by `cid + latest-turn fingerprint` so empty `[data-testid="turn-cards-container"]` slots pre-reserve their exact height before async `getTurnDiff` mounts, eliminating `-66px` to `-198px` upward prose jumps after reveal.
  - **Causal up-intent anti-detach, `3.5s` open-anchor window, and cold/underfill gating**: Separated genuine user upward gestures (`vp._cdLastUpIntentAt`: negative wheel, downward touch drag, scrollbar/middle-click, `PageUp`/`Home`/`ArrowUp`/`Shift+Space`, navigator jump) from programmatic/layout shifts (TanStack Virtual block re-measurement, top pagination slice insertion, async card/image load) so non-user height changes never falsely detach follow mode. Added double-microtask `schedulePrePaintRepin`, monotonic-growth write-budget tolerance, `hidden-slice-loading` / underfill-older / uncached-image gating in `isSwitchFastReady`, and verified `0` visual jumps across `11` live long-thread scenarios (`104 / 104` tests passing).

## [1.7.44] - 2026-12-25

Eliminates intermittent **solid `#121212` black-box rendering on inline `<agent-embed>` decision &amp; patrol cards** in Antigravity `2.43.1` (Chrome 152 / Electron 44) via **synchronous single-navigation `srcdoc` interception**, an **anti-throttle non-empty loading viewport**, **unloaded-frame reveal guards with self-healing retry**, and **safe last-`</head>` style cascade alignment** (`103 / 103` tests passing).

### Fixed
- **Solid `#121212` black `<agent-embed>` iframe box on live/streaming decision cards (`src/js/30-layout-embed-cards.js`, `src/js/31-layout-embed-lifecycle.js`, `src/js/39-layout-media-modal-and-scan.js`, `src/css/00-base-and-settings.css`, `tests/theme-invariants.test.mjs`)**:
  - Installed a generation-guarded, cleanly restorable `HTMLIFrameElement.prototype.srcdoc` synchronous interceptor (`installProtoSrcdocHook` / `interceptEmbedSrcdocSet`) so Antigravity `B9b`'s `srcdoc` assignment transforms directly into the patched Graphite card document on the **single** initial navigation (`loads = 1`, verified `20 / 20` on live Electron Chrome 152, median `32ms` ready) — eliminating the Chromium double-`srcdoc` navigation race that previously dropped patches or stalled paint and triggered Antigravity's `H.state.navigated = true` bridge lockout (while safely bypassing `offlineSandbox` frames).
  - Replaced zero-height loading collapse on actively loading `[srcdoc]` iframes with a zero-flow-impact, non-empty anti-throttle viewport (`position: absolute; height: 2px; opacity: 0.001; pointer-events: none`) and hid `[data-testid="agent-embed-open-button"]` until `data-cd-embed-ready="1"`, preventing Blink cross-origin `IsRenderThrottled()` stalls on opaque-origin `sandbox="allow-scripts"` frames.
  - Hardened `armEmbedSizeWatch` to stop blindly revealing unloaded iframes at `280ms` with estimated provisional height: now reveals only upon real `cd-embed-size` / `RESIZE` (`>= 40px`) or confirmed `load` (`>= 650ms`), with up to `2` single-navigation self-healing retries at `1300ms` / `2400ms` if an `about:srcdoc` commit genuinely stalls.
  - Bumped `EMBED_ALIGN_REV` to `19` (`EMBED_SCHEME_REV` to `5`), moved `<style id="cd-embed-align-v1">` / `<style id="cd-embed-scheme-v1">` insertion to `findSafeCloseHeadIndex` (last `</head>` outside `<script>`, landing after both Antigravity's `data-host-theme` and the artifact's own `<style>`), and synchronized `html`/`body` `color-scheme` and `dark`/`light` classes on theme switches (`103 / 103` tests passing).

## [1.7.43] - 2026-12-24

Removes the redundant **DOM Chinese localization engine, `547 KB` UI dictionary, and bottom-right `UI Language` switcher** now that Google Antigravity officially supports all UI languages natively — cutting `572.6 KB` of runtime/bundle weight while keeping Graphite's own widgets auto-synced to Antigravity's official locale across 5 languages (`102 / 102` tests passing).

### Removed
- **Redundant DOM UI localization engine &amp; manual language switcher (`src/js/65-ui-i18n.js`, `theme/i18n.zh-CN.json`, `src/i18n/overrides.zh-CN.json`, `scripts/sync-i18n.mjs`, `src/js/23-usage-rail-render.js`, `src/js/20-usage-rail-locale-and-format.js`, `src/css/10-usage-rail.css`, `src/js/70-tooltip-and-observer.js`)**:
  - Deleted the `472`-line DOM translation module, `547.4 KB` `theme/i18n.zh-CN.json` dictionary (`7,801` entries), override table, dictionary sync script, and every `rootObserver` DOM-translation hook (`25` → `24` JS modules; `1,029.7 KB` → `1,006.5 KB` JS; `497.9 KB` → `495.8 KB` CSS; `572.6 KB` total weight removed).
  - Removed the bottom-right `UI Language [中文 | EN]` segmented switcher from the Usage Rail footer so the footer renders only the clean single-line timestamp.
  - Removed `--ui-lang` from `scripts/install.mjs` / `scripts/update.mjs`, removed `i18n.zh-CN.json` loading from `scripts/daemon.mjs`, stripped `uiLang` from `theme/config.recommended.json`, and cleaned legacy MIT dictionary sections from `THIRD_PARTY_NOTICES.md`. Upgrading automatically backs up and removes any leftover `user/i18n.zh-CN.json` and `uiLang` config key.

### Improved
- **Direct native official locale following (`src/js/00-bus.js`, `src/js/24-usage-rail-toolbar-and-loop.js`, `src/js/60-status-stages.js`, `src/js/61-run-meta.js`)**:
  - `_bus.getLocale()` now reads Antigravity's official `chrome.i18n.getUILanguage()` and `<html lang>` directly (cleaning any stale `data-cd-ui-lang` attribute on hot-reload), so Graphite's own Usage Rail (`69` keys × 5 locales), running status labels, `.txt` cards, `/compact` receipt, and `New` divider stay automatically aligned with Antigravity's official language with zero extra UI controls (`102 / 102` tests passing).

## [1.7.42] - 2026-12-24

Hotfix for **`v1.7.41` false `Compacting session…` status lock-in** on normal turns: aligns `context_summary` hook detection with Antigravity's native `5s` quiet gate, eliminates self-poisoning feedback loops in `readHostLabelText`, fixes `CortexStepStatus.WAITING` (`9`), and restores `before`-slot alignment for pure `Thinking` rows inside `tool-group-collapsible` (`102 / 102` tests passing).

### Fixed
- **False `Compacting session…` lock-in on every normal message (`src/js/61-run-meta.js`, `tests/theme-invariants.test.mjs`)**:
  - Added the `5s` quiet threshold (`COMPACT_HOOK_MIN_MS = 5000`) on `activeHook.hookName === "context_summary"` matching Antigravity's native `Xsd()` logic (Antigravity briefly runs `context_summary` at the start of every normal turn for a few hundred milliseconds to evaluate context size), plus active `checkpoint` step detection (`PENDING`/`RUNNING`/`GENERATING`/`WAITING`).
  - Fixed a self-poisoning feedback loop in `readHostLabelText(host)` where reading back Graphite's own overridden `.cd-shimmer-base` / `.cd-instant-text` permanently locked the entire turn onto `Compacting session…` (masking real thinking/tool labels and hiding live tokens even after the hook cleared). `readHostLabelText` now strictly reads Antigravity's untouched `.shimmer-text-content` / native child nodes via `isPluginUiNode` + `readNativeChildText` and returns `""` inside `[data-cd-instant-loading]`.
  - Corrected `isStepWaitingStatus` to `CortexStepStatus.WAITING` (`9`, previously `5` / `CLEARED`), guarded stale pre-send turn steps during optimistic handoff, and included `tool-group-collapsible` in `isPureThinkingHost` when its native label is pure `Thinking` (`102 / 102` tests passing).

## [1.7.41] - 2026-12-23

Delivers **zero-flash Frame-0 `.txt` paste-card upgrade**, **zero-bounce crisp Enter/card sending** (native React Fiber direct send without composer prefill flash, monotonic send-floor cushion, optimistic-to-committed `20px` spacing parity, zero bubble overshoot, and atomic Frame-0 working-row mount), and a **complete live execution status, elapsed timer, adaptive token smoother, and multi-state display engine** (`102 / 102` tests passing).

### Added
- **Full live execution timer, adaptive token smoother &amp; all-states status engine (`src/js/61-run-meta.js`, `src/js/60-status-stages.js`, `src/js/65-ui-i18n.js`, `src/css/30-motion-and-indicators.css`, `src/js/00-bus.js`, `tests/theme-invariants.test.mjs`)**:
  - Enforces a **`2s` quiet threshold** (`elapsed < 2s` hides both elapsed clock and token count while keeping native host `0s/1s` counters suppressed) so fast turns never flicker noisy `0s · 1 token` text.
  - Ports **adaptive-window linear token smoothing** (`1200ms` initial ramp from `0`, subsequent updates ramped over `clamp(300, 3000, arrivalDeltaMs)` at `100ms` ticks; remounting a session already running `> 5s` snaps cleanly without recounting; `prefers-reduced-motion` snaps on `1s` ticks), **`Fq` quantization** (`1` / `100` / `1e5` / `1e8` steps), compact **`Intl.NumberFormat` token formatting** (`1 token`, `420 tokens`, `1.0K tokens`, `34.3K tokens`, `1.2M tokens`), **turn-origin second-boundary aligned duration formatting** (`2s`, `1m 0s`, `7m 6s`, `1h 2m 5s`), and zero-churn direct `firstChild.nodeValue` updates.
  - Aligns **context-aware slot ordering &amp; full execution states**: pure thinking renders `[mark] 7m 6s · 34.3K tokens · Thinking… >`, while active tools/compaction/retry/long-wait states place metadata cleanly after the label (`[mark] Label · 12s · 1.4K tokens >`); `stopping` hides clock &amp; tokens (`Stopping…` / `正在停止…`), `blocked` holds the mark still and hides live clock &amp; tokens while excluding user-wait time, `compacting` (`context_summary`) and `retrying` keep elapsed time while hiding tokens, silent zero-token waits transition at `30s` (`Still thinking…` / `仍在思考中…`) and `60s` (`Working through a complex response…` / `正在处理复杂回复…`), and active subagents/background tasks append `N task(s) running` with a `1500ms` `finished` hold.

### Fixed
- **Zero-flash Frame-0 `.txt` document card upgrade on send &amp; thread switch (`src/js/00-bus.js`, `src/js/35-layout-paste-docs.js`, `src/js/38-layout-view-switch.js`, `src/js/39-layout-media-modal-and-scan.js`, `src/js/70-tooltip-and-observer.js`, `src/css/60-timeline-and-step-plan.css`)**:
  - Upgraded long pasted text bubbles synchronously inside the `MutationObserver` microtask (`upgradeLargeUserMessagesImmediate`) and during Frame-0 switch hydration (`txtOnly` mode without `offsetHeight` reads or `data-cd-switching` deferral) while masking the composer during commit (`data-cd-paste-committing="1"`), eliminating the `1–2s` raw-text flash before collapsing into the `.txt` card.
- **Zero-bounce Enter/image send &amp; direct card execution without composer flash (`src/css/30-motion-and-indicators.css`, `src/css/60-timeline-and-step-plan.css`, `src/css/20-composer-and-scroll.css`, `src/css/00-base-and-settings.css`, `src/js/10-graphite-core.js`, `src/js/31-layout-embed-lifecycle.js`, `src/js/32-layout-viewport-and-images.js`, `src/js/36-layout-card-actions.js`, `src/js/38-layout-view-switch.js`, `src/js/60-status-stages.js`)**:
  - Direct card actions (`Turn Wrap-Up` / `Suggested tasks`) now dispatch straight to Antigravity's native React Fiber `sendMessage` (`source: "inlineCard"`) without filling or resizing the composer, holding transient tail-card dismissal until the new user turn mounts atomically.
  - Eliminated all remaining normal/image send bounces: removed the `450ms` `scale(0.92) translateY(6px)` spring overshoot on `.agy-user-bubble-frame.cd-bubble-enter`, hid optimistic `[data-testid="pending-bubble-pulse"]`, matched `[data-testid="pending-user-messages"]` `margin-top: 20px` to committed `.gap-y-3` spacing, added monotonic `sendCushionPx` floor compensation absorbed by incoming reply growth, rewrote `autoscroll-viewport.scrollTo({ behavior: "smooth" })` to `"instant"` while pinned/sending, and mounted `.cd-instant-wrap` synchronously on Frame 0 (`102 / 102` tests passing).

## [1.7.40] - 2026-12-23

Eliminates **Blink whole-subtree style invalidation during sidebar conversation &amp; Home switching** — slashing live `conversation-view[data-cd-switching]` reflow from **`91.9ms` → `0.1ms` (`-99.9%`)**, hydrating hide/reveal from **`85.5ms` → `0.2ms` (`-99.8%`)**, and `body[data-cd-page="home"]` full-page reflow from **`377.2ms` → `7.9ms` (`-97.9%`)** — paired with **zero-blindfold warm-thread Frame-0 reveal** and **strict Antigravity target filtering in `daemon.mjs`** (`99 / 99` tests passing).

### Fixed
- **Zero whole-subtree Blink invalidation on thread &amp; Home switches (`src/css/00-base-and-settings.css`, `src/css/20-composer-and-scroll.css`, `src/css/30-motion-and-indicators.css`, `src/css/40-typography-and-markdown.css`, `src/css/60-timeline-and-step-plan.css`, `src/css/70-composer-pill-and-home.css`, `src/css/80-titlebar-and-calibration.css`, `src/js/36-layout-card-actions.js`, `src/js/37-layout-hover-and-ask-cards.js`, `src/js/38-layout-view-switch.js`, `src/js/39-layout-media-modal-and-scan.js`, `src/js/70-tooltip-and-observer.js`)**:
  - Removed all 24 ancestor `:not([data-cd-switching="1"])` / `:not([data-cd-hydrating="1"])` descendant rules (including universal negation `> :not(.cd-dot-ind)` and unexpanded `:is(...)`) that triggered Chromium Blink `whole_subtree_invalid_` on every sidebar click; kept element-only `transition: none` on `conversation-view[data-cd-switching="1"]` (`0.1ms`), moved cold-switch hiding onto the leaf `[data-testid="autoscroll-viewport"][data-cd-vp-hydrating="1"]` without inherited `pointer-events: none` (`0.1ms / 0.1ms`), and scoped step-plan snap / takeover dock / cancel button entrance to local leaf flags (`data-cd-sp-snap`, `data-cd-dock-enter`, `data-cd-stop-enter`).
  - Removed universal `:not(...)` selectors under `body[data-cd-page="home"]` and migrated `[data-testid="..."]` and generic utility-class (`.w-full`, `.mx-auto`, `.relative`, `.flex-shrink-0`) rules off `body[data-cd-page="home"]` onto `.agy-home` and `[data-testid="conversation-view"]` directly — shrinking `body[data-cd-page="home"]` toggle cost from `193.2ms / 184.0ms` down to `3.8ms / 4.1ms` while also keeping split-pane conversation views styled cleanly alongside Home.
- **Standalone `daemon.mjs` Antigravity-only target isolation (`scripts/daemon.mjs`, `tests/installer.test.mjs`)**:
  - Added `isAntigravityTarget(target)` title screening alongside an in-page `checkIsAgyApp()` DOM/title guard (with automatic cleanup if a non-Antigravity localhost page was previously injected), preventing `daemon.mjs` from injecting Graphite CSS/JS into user localhost preview tabs opened inside Antigravity's built-in browser.

### Improved
- **Zero-blindfold Frame-0 reveal for warm conversations (`src/js/38-layout-view-switch.js`, `src/js/10-graphite-core.js`, `tests/theme-invariants.test.mjs`)**:
  - Updated `isSwitchFastReady` so conversations already warm in the trajectory pool reveal immediately on Frame 0 instead of waiting `90–240ms` behind `data-cd-hydrating` for `pendingOlderFill` or uncached images (still guarding active un-pooled embed loading placeholders); tightened cold-switch settle caps to `64ms` / `110ms` / `120ms`, deduplicated double `parkTailEmbeds` &amp; `snapshotNewDividerBeforeLeave` calls via `leavePrepared`, and added static regression guards forbidding whole-subtree switching/home selectors (`99 / 99` tests passing).

## [1.7.39] - 2026-12-23

Adds **seamless multi-image conversation gallery browsing inside `[data-testid="media-modal"]`** (mouse wheel up/down + trackpad swipe + full 4-way arrow/`PageUp`/`PageDown`/`Home`/`End` navigation with `340ms` zoom-reset overshoot latch and synchronized Copy/Download/title) and upgrades **sidebar session indicators to unified `6×6px` phase-locked breathing dots &amp; halo-free solid unread blue dots** (`98 / 98` tests passing).

### Added
- **Multi-image conversation gallery preview (`src/js/39-layout-media-modal-and-scan.js`, `src/js/34-layout-labels-and-invalid-embeds.js`, `src/js/70-tooltip-and-observer.js`, `src/js/00-bus.js`, `src/css/00-base-and-settings.css`, `tests/theme-invariants.test.mjs`)**:
  - Automatically collects all previewable images in the active conversation (Markdown framed images and user-uploaded attachments including `24×24px` compact thumbnails, filtering tiny UI icons) when opening `[data-testid="media-modal"]`, while coexisting cleanly with native carousel/lightbox modals without mounting duplicate controls.
  - Supports **mouse wheel up/down** and horizontal trackpad swipe at `1×` fit-to-screen zoom (`<= 1.02`) with discrete-wheel vs smooth-trackpad inertia throttling and a `340ms` latch when zooming back down to `1×` so zooming out never overshoots into the next image (`Ctrl/Cmd + Wheel`, pinch zoom, zoomed-in wheel zoom, and single-image wheel zoom all preserved).
  - Supports **full keyboard navigation** (`ArrowLeft`/`ArrowUp`/`PageUp`, `ArrowRight`/`ArrowDown`/`PageDown`, `Home`, `End`) that cleanly resets zoom to `1×` and preloads neighbor images (`-1`, `+1`, `+2`); synchronizes Copy &amp; Download buttons and native `[data-testid="media-modal-title"]` on every switch, paired with floating side arrows, a `38px`-matched bottom counter pill (`N / Total`), and opaque Dark &amp; Light surface parity (`0` `backdrop-filter: blur()`).

### Improved
- **Unified `6×6px` phase-locked sidebar breathing dots &amp; halo-free unread dots (`src/css/30-motion-and-indicators.css`, `src/js/10-graphite-core.js`, `src/js/70-tooltip-and-observer.js`, `tests/theme-invariants.test.mjs`)**:
  - Replaced noisy multi-task sidebar spinning rings (`status-loading-spinner`) and mismatched background-task terminal icons (`status-task-running`) inside `.bg-sidebar` with unified `6×6px` centered breathing dots (`cd-sb-dot-blink`, `1.2s`, `0.317 ↔ 0.983` with `cubic-bezier(0.393, 0.145, 0.607, 0.855)`), keeping `#C2C2C2` / `#EFEFEF` (Dark) and `#797979` / `#525252` (Light) contrast while leaving conversation-view and hover-card terracotta rings untouched.
  - Added capture-phase `animationstart` &amp; `syncSidebarDotPhase` lockstep alignment (`anim.startTime = -(performance.timeOrigin % 1200)`) with `0` extra `MutationObserver`s or timers so concurrently running and late-mounted background tasks breathe in `0ms`-drift unison, pausing cleanly when hidden or under `prefers-reduced-motion: reduce`.
  - Removed the diffuse `14×14px` outer halo from sidebar `[data-testid="status-unread-dot"]` for a crisp `6×6px` solid blue dot (`#338CED` Dark / `#257DE0` Light, pixel-centered `0px` offset from running/background dots) while preserving `error`, `amber`, and `muted` tones (`98 / 98` tests passing).

## [1.7.38] - 2026-12-23

Adds a **single-observer, zero-reflow Simplified Chinese UI localization engine** (`7,801` curated MIT UI entries, zero `app.asar` modification, auto-enabled on `zh` systems via `uiLang: "auto"`, `1.9ms` lossless restore to English) and redesigns the bottom-right Usage Rail footer with an unmistakable **`UI Language [中文 | EN]` dual-state segmented switcher** (`97 / 97` tests passing).

### Added
- **Single-observer zero-reflow Simplified Chinese UI localization (`src/js/65-ui-i18n.js`, `src/js/00-bus.js`, `src/js/70-tooltip-and-observer.js`, `src/js/60-status-stages.js`, `theme/i18n.zh-CN.json`, `src/i18n/overrides.zh-CN.json`, `scripts/sync-i18n.mjs`, `THIRD_PARTY_NOTICES.md`)**:
  - Merged and filtered MIT-licensed UI dictionaries from `Anarcadia/chuanban-antigravity-theme-patch` (`4,562` entries) and `antigravity-cn-community/Antigravity-Chinese-Localization` (`+3,191` entries) plus `203` Antigravity `2.43.0` curated overrides into `theme/i18n.zh-CN.json` (`7,801` clean entries; `4.04ms` lazy parse only when `zh-CN` is active; full MIT attributions in `THIRD_PARTY_NOTICES.md`).
  - Reuses the single `rootObserver` (`1` `MutationObserver`, `1` `setInterval`) with pure `WeakMap` original-text/attribute tracking (zero detached DOM leaks), strict exclusion guards protecting `[data-markdown-root]`, code blocks, user prompts, project folder names, sidebar conversation titles, breadcrumbs, and model labels, `data-cd-switching="1"` switch-frame deferral, and non-invasive GPU shimmer status verb translation (`formatActiveShimmerText`).
  - Measured steady-state 7-region DOM insertion latency remains `0.1 – 0.6ms` with Chinese UI active, while full-window lossless switching takes `1.9ms` (zh → en) / `3.6ms` (en → zh).
- **Dedicated bottom-right `UI Language [中文 | EN]` segmented switcher &amp; CLI/daemon plumbing (`src/js/20-usage-rail-locale-and-format.js`, `src/js/23-usage-rail-render.js`, `src/css/10-usage-rail.css`, `src/css/80-titlebar-and-calibration.css`, `scripts/daemon.mjs`, `scripts/install.mjs`, `scripts/update.mjs`, `scripts/uninstall.mjs`, `scripts/lint.mjs`, `theme/config.recommended.json`, `tests/*.test.mjs`)**:
  - Separated Usage Rail metadata (`Updated … · Call #N`) from a dedicated global `UI Language [中文 | EN]` segmented control with globe icon, elevated active pill in Dark &amp; Light modes, and 5-locale `71`-key parity so users immediately recognize it controls the entire interface language.
  - Added `uiLang: "auto"` (preserving legacy `modules.i18n: false`), `--ui-lang <auto|zh|en>` in `install.mjs` / `update.mjs`, hot-reload of `i18n.zh-CN.json` + optional `i18n.override.json` + `osLocale` in `daemon.mjs`, byte-exact backup/restore in `uninstall.mjs`, and 2 new regression tests (`97 / 97` tests passing).

## [1.7.37] - 2026-12-23

Restores **instant Claude-grade sidebar conversation switching across heavy multi-agent sessions** via stationary press-hold pre-navigation, strict FastDOM zero-reflow switch preparation, and background `onDidChange` mounted-view gating, while **eliminating the 1–2 frame red `Invalid embed:` flash** when React transitions an `<agent-embed>` container in place (`95 / 95` tests passing).

### Improved
- **Stationary press-switch acceleration, FastDOM zero-reflow switch pipeline & background agent isolation (`src/js/10-graphite-core.js`, `src/js/38-layout-view-switch.js`, `src/js/32-layout-viewport-and-images.js`, `src/js/36-layout-card-actions.js`, `src/js/31-layout-embed-lifecycle.js`, `src/js/80-new-divider.js`, `src/js/21-usage-rail-data.js`, `src/js/61-run-meta.js`)**:
  - Added `schedulePressRowNav` (`requestAnimationFrame` optimistic highlight paint + `18ms` stationary `<= 2px` drift guard) so React mounts the target conversation while the pointer button is still held down (`75–120ms` lower perceived switch latency), while fast flicks (`> 2px`) and `>= 6px` drag-to-split / `@` composer mention / sidebar reorder gestures remain completely undisturbed.
  - Reordered `prepareSwitchSilent(view)` into a strict FastDOM write-before-read pass (batching all DOM attribute/slot/step-plan writes before a single `syncOlderUnderfillPad` + `pinBottomExact` layout read), cached `view._cdLastNaturalH` across `hasPendingColdAssets`, skipped redundant `offsetHeight` / `getBoundingClientRect` / `readLexicalPlainText` reads during `data-cd-switching="1"`, scoped `cancelSwitchBounceAnims` to direct `gap.children`, and deduplicated `snapshotBeforeLeave` within `400ms`.
  - Gated background `provider.onDidChange` callbacks in `21-usage-rail-data.js` (`isProviderCidMounted`) and `61-run-meta.js` (`isCidMountedInView`, pruning unmounted subscriptions beyond 6) so concurrently streaming background agents generate `0` foreground `rAF` wakeups during sidebar navigation.

### Fixed
- **Frame-0 zero-flash `Invalid embed` & `agent-embed-fallback` CSS pre-classification gate (`src/css/00-base-and-settings.css`, `src/js/34-layout-labels-and-invalid-embeds.js`, `src/js/70-tooltip-and-observer.js`, `tests/theme-invariants.test.mjs`)**:
  - Added Frame-0 CSS pre-classification hiding for unclassified `div.md-block-card.p-2.border.border-red-500.text-red-500.rounded:not([data-cd-invalid-embed])` and `[data-testid="agent-embed-fallback"]:not([data-cd-invalid-embed])`, and hooked `MutationObserver` `class` attribute mutations so React's in-place `<div>` reuse (from `200px` loading skeleton to red error box) is classified in the same microtask with zero visible flash.
  - Hardened `INV_ERR_SUFFIX_RE` to strip nested error parentheses (`([unknown] failed to stat file ... (error ID: ...))`) cleanly down to the file basename (`95 / 95` tests passing).

## [1.7.36] - 2026-12-22

Adds **full Dark & Light surface parity for Antigravity `2.43.0`** — styling Markdown click-to-load external-image confirmation cards/pills and opaque Workspace Trust restricted-mode banners & modals, updating compatibility docs to `2.34–2.43+` (`94 / 94` tests passing).

### Added
- **Antigravity `2.43.0` Dark & Light surface parity (`src/css/00-base-and-settings.css`, `src/css/50-light-theme.css`, `tests/theme-invariants.test.mjs`)**:
  - Styled `[data-testid="external-image-placeholder"]` block cards (`#202020` dark / `#FAFAFA` light, `12px` radius, crisp monochrome `8px` icon tile suppressing native rainbow `blur-md` blobs, calibrated `14px` host title & `12px` monospace path) and inline `[data-inline="true"]` chips (`#242424` / `#F4F4F4`, `6px` radius, `13px / 18px`).
  - Styled `[data-testid="workspace-trust-restricted-banner"]` with opaque `#222222` / `#FAFAFA` surfaces (`12px` radius, crisp `1px` border, high-contrast `[data-testid="workspace-trust-banner-trust-btn"]` CTA) and `[data-testid="workspace-trust-modal"]` (`[data-testid="workspace-trust-folder-list"]` `10px`-radius monospace path box plus balanced `stay-restricted` / `confirm` buttons).
  - Updated bilingual README badges and requirements to `Antigravity 2.34–2.43+` with a clear coexistence note for built-in `/theme` plugins (`94 / 94` tests passing).

## [1.7.35] - 2026-12-22

Aligns **prose typography parity across inline code, dark-mode bold optical weight, Windows monospace CJK fallback, and `1.6×` CJK prose line-height**, eliminating visual size unevenness between prose, bold sentences, and inline code pills (`93 / 93` tests passing).

### Improved
- **`0.9em` inline code & bold weight-axis inheritance (`src/css/40-typography-and-markdown.css`, `tests/theme-invariants.test.mjs`)**:
  - Updated inline `code`, table cell `code`, and `.inline-pill[data-quotable-inline="true"]` from hardcoded `13px` to `font-size: 0.9em` (`13.5px` inside `15px` prose, `15.3px` inside `17px` headings) and changed inline `code` `font-weight` from forced `400` to `inherit`.
  - Introduced `--cd-prose-code-fvs` so inline `code` nested inside dark-mode `strong`, `b`, `h1`–`h6`, `th`, `summary`, and `dt` automatically tracks `"wght" 540` instead of collapsing back to thin regular strokes, while fenced `pre` / `.md-code-surface` code blocks stay strictly isolated at `13px / 19px / 400 / normal`.
- **Calibrated dark-mode bold weight, Windows monospace CJK fallback & `24px` (`1.6×`) CJK prose leading (`src/css/40-typography-and-markdown.css`, `src/css/80-titlebar-and-calibration.css`, `src/css/00-base-and-settings.css`, `src/css/50-light-theme.css`)**:
  - Tuned dark-mode prose `strong` / `b` from `"wght" 560` to `"wght" 540` for a calmer optical step above `"wght" 360` body copy.
  - Added `"Noto Sans SC"` to `--cd-mono` (after `Consolas` on Windows and after `"PingFang SC"` on `:root`) so Chinese text inside inline code pills and code-block comments always renders with variable `Noto Sans SC` instead of falling back to Windows `NSimSun`.
  - Raised `15px` prose, lists, table cells, user bubbles, and `h3`–`h6` leading from `21px` to `24px` (`1.6×` CJK rhythm; `h1`/`h2` at `17px / 27px`), while keeping the composer input and single-line status rows at their exact compact heights (`93 / 93` tests passing).

## [1.7.34] - 2026-12-22

Fixes **oversized enclosed circled numbers & letters (`①②…⑳`, `Ⓐ`, `❶`) caused by full `InterVariable.ttf` glyph hijacking**, restoring exact `1:1` `15 × 15 px` CJK em-box alignment across main UI, embed cards, and loopback hot-load (`92 / 92` tests passing).

### Fixed
- **Enclosed circled symbol `unicode-range` isolation (`src/css/40-typography-and-markdown.css`, `src/js/30-layout-embed-cards.js`, `scripts/daemon.mjs`, `tests/theme-invariants.test.mjs`, `tests/installer.test.mjs`)**:
  - Added a dedicated `GraphiteCircled` `@font-face` scoped strictly to `U+2460-24FF, U+2776-2793, U+3220-32FF` ahead of `"Inter"` in `--cd-sans` and `<agent-embed>` cards, routing circled numerals (`①②…`) to `PingFang SC` / `Noto Sans SC` (`15 × 15 px`, `wght 360`) instead of full `InterVariable.ttf`'s oversized `20.85 × 21 px` glyphs.
  - Restricted the loopback `Inter` `@font-face` in `scripts/daemon.mjs` to `unicode-range: U+0000-245F, U+2500-2775, U+2794-10FFFF` and emitted a loopback `GraphiteCircled` fallback backed by `NotoSansSC-VF.ttf`, keeping all Latin letters and digits `100%` on `Inter` (`92 / 92` tests passing).

## [1.7.33] - 2026-12-22

Delivers **out-of-the-box SIL OFL-1.1 variable font suite auto-provisioning (`Inter`, `Noto Sans SC`, `Google Sans Code`) with SHA-256 verification**, **zero-restart `127.0.0.1` loopback `@font-face` hot-loading**, **deterministic cross-platform `"Inter", "Noto Sans SC"` variable typography across every Windows/Linux locale**, and **clean uninstall font rollback & conflicting legacy loader cleanup** (`92 / 92` tests passing).

### Added
- **Automatic SIL OFL-1.1 variable font provisioning (`scripts/install.mjs`, `scripts/update.mjs`, `scripts/uninstall.mjs`)**:
  - Automatically provisions SHA-256 verified upstream variable fonts pinned to `google/fonts@ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9` (`InterVariable.ttf`, `GoogleSansCode-VF.ttf`, plus `NotoSansSC-VF.ttf` on Windows/Linux while keeping native `PingFang SC` on macOS) into `~/.gemini/antigravity/graphite/fonts/` alongside `OFL-1.1.txt` attribution — keeping zero font binaries committed to git.
  - Reuses matching local OS fonts at `0 B` download when already present, falls back cleanly across jsDelivr / Fastly / GitHub Raw mirrors with automatic local proxy discovery, registers per-user OS fonts with zero UAC/admin prompts (`%LOCALAPPDATA%\Microsoft\Windows\Fonts` + `HKCU` registry + non-blocking `SendNotifyMessageW(WM_FONTCHANGE)` on Windows, `~/.local/share/fonts/suzhe-graphite` on Linux, `~/Library/Fonts` on macOS), and adds `--skip-fonts` opt-out plus `--font-dir <dir>` offline loading.
  - Records newly installed per-user OS font files in `manifest.json` (`installedOsFonts`) so `scripts/uninstall.mjs` cleanly removes only Graphite-installed fonts and registry entries, and stops conflicting legacy loader daemons during `install.mjs` without touching native user plugins.
- **Zero-restart loopback `@font-face` hot-serve (`scripts/daemon.mjs`)**:
  - Starts a lightweight read-only `127.0.0.1` allowlisted font server serving the cached `.ttf` files and injects `<style id="suzhe-graphite-fonts">` (`local(...)` first, loopback `http://127.0.0.1:<port>/*.ttf` fallback) + `window.__suzheGraphiteFontCss` with eager `document.fonts.load(...)` warmup. Even live Antigravity windows upgraded via an in-app AI Agent switch immediately to variable `wght 360 / 435 / 460 / 500 / 560` without restarting, while future startups hit OS DirectWrite/FreeType `local(...)` at `0ms` with `100%` offline runtime.

### Improved
- **Deterministic `"Inter", "Noto Sans SC"` stack across main UI & `<agent-embed>` cards (`src/css/40-typography-and-markdown.css`, `src/js/30-layout-embed-cards.js`, `tests/theme-invariants.test.mjs`, `tests/installer.test.mjs`)**:
  - Placed `"Noto Sans SC"` explicitly after `"Inter"` on Windows (and after `"PingFang SC"` on `:root` / `<agent-embed>` iframes) and propagated `window.__suzheGraphiteFontCss` into embed card stylesheets so Chinese prose and UI labels never fall back to static `Microsoft YaHei` ignoring `font-variation-settings: "wght" 360`.
  - Expanded automated regression suite to `92 / 92` passing tests covering offline `--font-dir` provisioning, loopback HTTP 200 `@font-face` serving, `--skip-fonts`, and clean uninstall rollback.

## [1.7.32] - 2026-12-22

Delivers **3000ms S-curve dual-layer composited GPU shimmer with zero subpixel bottom-edge leak & 48ms zero-blink status handover**, **post-receipt `"Keep as-is"` auto-stop with queued-message flush, local Turn Wrap-Up dismiss & user-wait timer isolation**, and **paginated underfill bottom-anchoring, nested `75cqh` / inline-chip tail-hold guards, overflow-free status rows & single-unfold resumed step-plan** (`91 / 91` tests passing).

### Improved
- **3000ms S-curve dual-layer composited shimmer & zero-blink status handover (`src/css/30-motion-and-indicators.css`, `src/css/50-light-theme.css`, `src/js/60-status-stages.js`)**:
  - Upgraded the shimmer sweep to a `3000ms` cycle moving from `0%, 15%` (`translate3d(-62.5%, 0, 0)`) to `85%, 100%` (`translate3d(-12.5%, 0, 0)`) along `cubic-bezier(0.714, 0.121, 0.211, 0.888)` with a `900ms` resting breath.
  - Separated rendering into an unmasked base ink layer (`#C2C2C2` dark / `#515151` light via `.cd-shimmer-base` for compact `"Thinking…"` rows and `.shimmer-text-content` for long rows, guarded by 4-tier `#cd` specificity over `.shimmer-text-mask` and light-mode `.text-muted-foreground`) plus a masked `.cd-shimmer-clone::after` sheen (`top: 1px; bottom: 1px; right: -300%; left: 0`, `120deg in srgb`, `transparent 37.5% → var(--cd-shimmer-peak) 50% → transparent 62.5%`, peaking at `#EDEDED` dark / `#CBCBCB` light with `0.000` bottom-edge subpixel mask bleed across fractional DPR).
  - Flushed Blink/Skia `-webkit-mask-clip: text` cache cleanly on real text mutations via `findCloneBandAnim` + `el.appendChild(clone)` while preserving `nextAnim.startTime = savedStart` (leaving 1Hz `"Thinking for Ns"` mutations untouched), tightened `gapHold` from `380ms` to `48ms`, attached `.cd-run-meta` at Frame-0 on `.cd-instant-row`, and excluded active status rows from `data-cd-live-in="block"` opacity/blur entrance.
- **Terminal `"Keep as-is"` auto-stop, Turn Wrap-Up local dismiss, user-wait timer isolation & prompt routing (`src/js/36-layout-card-actions.js`, `src/js/37-layout-hover-and-ask-cards.js`, `src/js/39-layout-media-modal-and-scan.js`, `src/js/61-run-meta.js`, `prompts/GEMINI.md`, `prompts/GEMINI.en.md`)**:
  - Added `isTerminalNoOpChoice` & `armTerminalAskStop` to recognize pure no-op/stop single-question selections (`Keep as-is`, `Do nothing`, `保持现状`, `先不改`, `暂不修改`, etc., strictly excluding action choices and `write-in`), wait for `[data-testid="ask-question-entry-readonly"]` receipt commit (`+65ms`), click `[data-testid="input-cancel-button"]` once to abort redundant throwaway LLM turns, and flush `[data-testid="queued-messages-card"]` send-now after `180ms`.
  - Updated Turn Wrap-Up cards (`isTurnWrapUpOnlyHtml`) to dismiss no-op chips locally (`mode: "dismissed"`, `0` composer sends) and updated companion prompts to keep blocking `ask_question` strictly for mid-turn continuations while routing turn-end `"Fix now vs Keep as-is"` choices to idle Turn Wrap-Up cards.
  - Added `stepHasUserWaitToolCall` & `isUserWaitStepInSlice` in `src/js/61-run-meta.js` so `ask_question` and user-approval wait steps are excluded from active elapsed runtime with clean `afterUserWait` segment boundaries.

### Fixed
- **Paginated underfill bottom-anchoring & nested `75cqh` / inline-chip blank tail gaps (`src/js/31-layout-embed-lifecycle.js`, `src/js/32-layout-viewport-and-images.js`, `src/js/38-layout-view-switch.js`, `src/js/39-layout-media-modal-and-scan.js`, `src/css/20-composer-and-scroll.css`)**:
  - Added `measureVpNaturalContentH` & `syncOlderUnderfillPad` (`data-cd-older-underfill="1"`) to anchor underfilled paginated views (`[data-testid="older-steps-ScrollAnchor"]`) near the bottom with `0px` jump when older slices prepend, and cleared `refG.style.minHeight` on conversation switch.
  - Collapsed nested `div[style*="cqh"]:not([data-testid="hidden-slice-loading"])`, capped `tailHeightByCid` at `<= 420px`, and added `isPlaceholderAtAgentRespTail` so inline `{}` JSON chips inside patrol turns never trigger `868px` blank tail-room holds.
- **Overflow-free transparent status rows & single-unfold resumed `step-plan` (`src/css/60-timeline-and-step-plan.css`, `src/css/30-motion-and-indicators.css`, `src/js/36-layout-card-actions.js`, `src/js/70-tooltip-and-observer.js`, `tests/theme-invariants.test.mjs`)**:
  - Locked `.bleed-contain.overflow-y-auto` to `overflow-x: hidden !important`, stripped pill borders from status rows, and set `min-width: 0; flex: 0 1 auto; text-overflow: ellipsis` to eliminate horizontal scrollbar flashes on long command status lines.
  - Scoped step-plan unfold playback per turn (`stepPlanTurnByCid` + `doneCount === 0` gate) so mid-task updates never replay initial unfold animations, and added `isStepPlanViewActivelyRunning` + `data-cd-sp-resumed="1"` to render the rotating spinner on the first `pending` step when execution resumes after `ask_question` (with muted `skipped` styling and observer sync on `statusChanged` / `removedNodes`; `91 / 91` tests passing).

## [1.7.31] - 2026-12-21

Fixes **continuous GPU shimmer phase across 1Hz status text mutations**, **single authoritative active thinking timer & intra-`executionId` idle-gap hardening**, **non-overlapping Home/Toolbar composer budgets & flush `"Ask anything…"` placeholder alignment**, and **pure-CSS 4-color star icons for `Orchestrator` and Gemini model menu rows** (`87 / 87` tests passing).

### Fixed
- **Continuous shimmer phase across 1Hz status mutations (`src/js/60-status-stages.js`)**:
  - Updated `readCloneShimmerState` / `readCloneShimmerProgress` to read `effect.getComputedTiming().progress` (with `ct - delay` fallback accounting for negative `--cd-shimmer-delay`), eliminating the 1s phase reset that teleported the light band past `"Thinking for Ns"` on every tick.
  - Updated `.cd-shimmer-clone` text in place without re-inserting `el.appendChild(clone)`, gated `--cd-sh-w` (`>= 8px`) and `--cd-sh-dur` (`>= 48ms`) updates so minor digit changes never restart compositor animations, and snapshotted sweep phase (`snapshotShimmerPhase`) across retiring shimmer hosts.
- **Single authoritative active thinking timer & idle-gap run-meta hardening (`src/js/60-status-stages.js`, `src/css/30-motion-and-indicators.css`, `src/js/61-run-meta.js`)**:
  - Attached `.cd-run-meta` via `ensureDot` before formatting active shimmer labels, normalizing active `"Thinking for Ns"` / `"思考了 N 秒"` to `"Thinking…"` / `"思考中…"` using `[data-cd-shimmer-compact="1"]` flow swap whenever `data-cd-run-meta="1"` is active (leaving React's text node untouched and preserving settled historical `"Thought for Ns"` rows).
  - Split `> 5s` intra-`executionId` approval/idle gaps out of active runtime, froze ticking while `.cd-dot-ind` is held (`data-cd-wm-held="1"` / `blockedPauseByCid`), persisted long-turn initial anchors via `turnAnchorByKey`, and passed `view.parentElement || document` to `resolveAgentState` so Frame-0 run-meta attaches reliably even when the right rail is closed.
- **Home/Toolbar bottom-bar non-overlap budgets, flush Ask placeholder & `Orchestrator` model icon (`src/css/70-composer-pill-and-home.css`, `src/css/80-titlebar-and-calibration.css`, `src/js/33-layout-composer.js`, `src/js/37-layout-hover-and-ask-cards.js`, `tests/theme-invariants.test.mjs`)**:
  - Established mutually-exclusive horizontal budgets between `[data-cd-comp-toolbar="1"]` (`47%`) and `[data-cd-comp-model="1"]` (`calc(51% - 44px)`), removed resting toolbar button backgrounds, suppressed duplicate `.cd-comp-env-bar` when the native bottom toolbar is mounted, and aligned Home `[data-lexical-placeholder="true"]` 0px with the editor (`16px, 14px`) plus a direct-child offset safety guard.
  - Added pure-CSS 4-color star SVG fallback for empty `span[data-icon]` slots inside `[data-testid="model-selector-orchestrator"]`, `[data-testid="orchestrator-picker-default"]`, and Gemini menu rows, and extended `syncModelIconFallback` to match `/gemini|orchestrator/i` (`87 / 87` tests passing).

## [1.7.30] - 2026-12-21

Delivers **deliberate non-blocking 520ms stepped step-plan emergence & frame convergence**, **queued-turn & `executionId`-segmented run-meta timer isolation**, **silky split-pane drag/close and consistent sidebar switching**, **strictly single `240 px/s` constant-velocity GPU shimmer**, **zero-jank composer image paste & zero tail-card reload while typing**, **unified variable typography & calibrated elevation/hover craft**, **status & card spacing fixes**, and **upgraded opt-in Deliver-Before-Decide companion prompts** (`85 / 85` tests passing).

### Added
- **Stepped non-blocking step-plan emergence & live execution choreography (`src/js/36-layout-card-actions.js`, `src/js/60-status-stages.js`, `src/css/60-timeline-and-step-plan.css`, `src/css/30-motion-and-indicators.css`)**:
  - Replaced simultaneous 80ms step-plan bursts with measured per-row WAAPI height stepping (`520ms` cadence for up to 5 steps with a `200ms` breathing beat per item, smoothly scaling to `300–430ms` for 6–8 steps) that gently pushes the live thinking row downward row-by-row without ever blocking execution.
  - Removed `!important` from `[data-testid="step-plan"]` `border-color` so `@keyframes cd-step-box-converge` / `cd-step-box-converge-dark` keep emerging rows truly borderless through `78%` before softly converging the `1px` `12px`-radius frame once the final item lands.
  - Added two-phase `430ms` blur-bloom timeline block entrance (`cd-timeline-block-in`), `fade-from-first-paint` / `delta-fade` prose softening, and delayed `Worked for` arrival after working-dot departure.
- **Queued-turn & `executionId`-segmented run-meta timer isolation (`src/js/61-run-meta.js`)**:
  - Replaced raw `now - turn.startTimeMs` wall-clock subtraction with active work-span summation over real execution steps (`idx > startIdx`, grouped by `metadata.executionId`), matching native `Worked for` semantics and clamping step starts against the previous turn's `completedAt` so queued messages never inherit the prior turn's remaining duration and mid-turn user-input waits never inflate the active timer.
  - Added `queuedAnchorByKey` handoff anchoring during the pre-response dequeue window, forward `userInput` slice detection ahead of `turnsUpdate`, and `idleKeyByCid` guards to prevent brief cross-turn bleed when sending right after a turn completes.

### Improved
- **Zero-jank composer image paste & zero tail-card reload while typing (`src/css/20-composer-and-scroll.css`, `src/css/70-composer-pill-and-home.css`, `src/js/30-layout-embed-cards.js`, `src/js/31-layout-embed-lifecycle.js`, `src/js/33-layout-composer.js`, `src/js/35-layout-paste-docs.js`, `src/js/39-layout-media-modal-and-scan.js`)**:
  - Replaced ancestor `--cd-composer-h` invalidation with a `contain: strict` leaf floor spacer and isolated `composerChanged` handling so pasting or attaching images triggers zero full-tree style recalc or frame hitches.
  - Added generation-guarded embed listeners, decision-only typing sync, monotonic `srcdoc` downgrade guards, and single-frame deduplication — eliminating both tail-card reloads while typing and double-bordered wrap-up cards.
- **Variable Inter + Google Sans Code + YaHei UI typography, luminance parity & elevation polish (`src/css/00-base-and-settings.css`, `src/css/40-typography-and-markdown.css`, `src/css/50-light-theme.css`, `src/css/60-timeline-and-step-plan.css`, `src/css/80-titlebar-and-calibration.css`)**:
  - Refined Dark & Light luminance parity, borderless hover brightening on active/settled status rows, cubic bottom scroll scrim, calibrated popover/modal elevation shadows, and flush alignment across ask-receipt, artifact, and option cards.
- **Consistent sidebar switch latency & silky split-pane resize/close (`src/js/10-graphite-core.js`, `src/js/23-usage-rail-render.js`, `src/js/24-usage-rail-toolbar-and-loop.js`, `src/js/32-layout-viewport-and-images.js`, `src/js/38-layout-view-switch.js`, `src/js/70-tooltip-and-observer.js`, `src/css/00-base-and-settings.css`)**:
  - Expanded warm trajectory cache (`MAX_WARM_SUBS = 64`, 42 visible/pinned pre-warm), tightened cold-settle windows (`16ms` stable / `90ms` cap / `220ms` embed cap), scoped `hasPendingColdAssets` strictly to `[data-turn-content="latest"]`, and deferred post-switch aux cleanup to `requestIdleCallback`.
  - Switched sidebar clicks to drag-safe `pointerup` commit (`6px` drag threshold, zero drag-to-split double-remount), stripped `140ms` transitions from `.agy-layout-vars` & `[data-testid="overview-panel-host"]`, debounced viewport resize polish (`160ms`) while skipping width-resize repaint hacks (`_cdWidthResizingUntil`), fast-pathed detached pane removals in the root observer, and batched narrow-rail updates in `requestAnimationFrame`.
- **Upgraded opt-in bilingual companion prompts (`prompts/GEMINI.md`, `prompts/GEMINI.en.md`, `tests/theme-invariants.test.mjs`)**:
  - Strengthened engineering discipline around 5 core principles (Read Before Acting, Root Cause Over Band-Aids, Minimal Scope & Anti-Overengineering, Blast-Radius Discipline, and Deliver-Before-Decide preventing blocking `ask_question` prompts from concealing freshly generated deliverables), direct anti-sycophantic tone, and expanded regression coverage to `85 / 85` passing tests.

### Fixed
- **Zero-flash dual step-plan switching & cold-switch animation replay (`src/css/60-timeline-and-step-plan.css`, `src/js/36-layout-card-actions.js`, `src/js/38-layout-view-switch.js`, `src/js/60-status-stages.js`, `src/js/61-run-meta.js`)**:
  - Defaulted `pending` step items to calm muted gray (brightening only on explicit `[data-cd-sp-running="0"]`), tracked `plan._cdSpCid` across React node reuse, synchronized step-plan state inside `prepareSwitchSilent`, and gated live entrance animations behind `_bus.isViewReadyForLiveAnims(view)` so first-visit switches never replay entrance animations or flash bright white.
- **Strictly single constant-velocity shimmer (`src/css/30-motion-and-indicators.css`, `src/js/60-status-stages.js`)**:
  - Fixed optical light band to `150px` traveling at a constant `240 px/s` regardless of text length (`--cd-sh-w`, `--cd-sh-from`, `--cd-sh-dur`), enforced strictly one active shimmer per conversation view (`enforceSingleShimmerInView`), filtered `readCloneShimmerProgress` to `animationName === "cd-shimmer-band"`, and suppressed native overlapping shimmer tracks.
- **Cramped status & card spacing (`src/css/60-timeline-and-step-plan.css`)**:
  - Restored `8px` bottom padding on `[data-testid="turn-cards-container"]:not(:empty)`, gave `[data-testid="idle-status-text"]` (`1 task running`) `4px` top margin & borderless hover so it never glues onto `[data-testid="changed-files-card"]`, gave `[data-testid="step-plan-chip"]` (`2/3 steps`) `8px` left separation from `Worked for`, and kept `[data-turn-content="latest"]` toolbars and running-task indicators visible without hover.

## [1.7.29] - 2026-12-21

Delivers **zero-reload `moveBefore` tail-card pooling**, a **locked editorial typography & Markdown scale across Dark and Light themes**, a **prose-only `New` unread divider state machine with atomic Frame-0 placement**, **pre-rendered sidebar switching feel**, and **instant native composer image attachments**.

### Added
- **Zero-reload `Element.prototype.moveBefore` tail-card pooling (`src/js/00-bus.js`, `src/js/10-graphite-core.js`, `src/js/30-layout-embed-cards.js`, `src/js/31-layout-embed-lifecycle.js`, `src/js/36-layout-card-actions.js`, `src/js/38-layout-view-switch.js`, `src/js/39-layout-media-modal-and-scan.js`, `src/css/00-base-and-settings.css`)**:
  - Parks live, ready `.cd-turn-tail-embed` cards inside a hidden offscreen pool (`#cd-tail-embed-park`, LRU cap 16, dual-indexed by `tailPoolBySig` + `tailPoolByCid` + `respHead`) right before leaving a conversation, then re-attaches them via atomic DOM `moveBefore` on Frame 0 (even while Antigravity's `200px` async embed loading placeholder is still mounted) and seamlessly adopts them when `[data-testid="agent-embed"]` mounts — keeping sandboxed `srcdoc` iframes alive with `0` reloads on return.
  - Updated cold-switch readiness (`hasPendingColdAssets`) so uncached holding embeds wait behind the cold gate instead of popping in after reveal, and removed repeat `data-cd-tail-fade` re-fade animations on switch.

### Improved
- **Locked neutral editorial typography & Markdown prose scale (`src/css/40-typography-and-markdown.css`, `src/css/00-base-and-settings.css`, `src/css/50-light-theme.css`, `src/css/80-titlebar-and-calibration.css`, `src/js/30-layout-embed-cards.js`)**:
  - Upgraded the Windows sans stack (`--cd-sans`) to `"Noto Sans SC", "Inter", "PingFang SC", "Segoe UI", "Microsoft YaHei", system-ui, sans-serif` (zero bundled proprietary fonts, while macOS keeps `"SF Pro Text"` first) and synced embedded card iframe body fonts to the same stack.
  - Locked unified `15px / 21px` prose, list, and user-bubble sizing across Dark and Light (`"wght" 400` body, `"wght" 580` headings/bold), restrained heading scale (`H1 17/24px` `28px 0 7px`, `H2 17/24px` `24px 0 7px`, `H3 15/21px` `22px 0 7px`, `H4–H6 15/21px` `18px 0 7px` synced across unlayered and `@layer base`), `11px` block rhythm / `22px` section breaks / `18px` turn gap, `30px` top-level / `24px` nested list indentation with `7px` item padding & `4px` item gaps (`circle`/`square`/`lower-alpha`/`lower-roman` nested markers), crisp `13px` / `line-height: 1` / `4px` radius / `1px 4px` / `rgba(255,255,255,0.06)` inline `code` & `.inline-pill`, padded bare `<pre>` blocks (`margin: 11px 0 0`, `padding: 12px 14px`, `line-height: 21px`), `blockquote` (`11px 0 0 7px`, `0 0 0 15px`), `hr` (`22px 6px 0`), and unified `14px / 20px` flat tables (`8px 22px 8px 0`).
- **Pre-rendered sidebar switching feel with full drag protection (`src/js/10-graphite-core.js`, `src/js/38-layout-view-switch.js`)**:
  - Restored `pointerdown` `rAF + setTimeout(0)` press-switch (`commitRowNav`) paired with `>= 5px` drag cancellation + `restoreOriginAfterDrag()` so single clicks feel pre-rendered while drag-to-mention, drag-to-split, and sidebar reorder remain 100% intact.
  - Synchronized `_bus.railSyncOverview()` inside `prepareSwitchSilent` and expanded cold-asset image checks to cover all visible viewport images.
- **Instant native composer image attachment bar (`src/css/70-composer-pill-and-home.css`, `tests/theme-invariants.test.mjs`)**:
  - Removed `interpolate-size: allow-keywords`, `@starting-style` pop-in, and `height` transitions on composer attachment slots so pasting or uploading images stays instantaneous and jank-free; expanded automated regression suite to `79 / 79` passing tests.

### Fixed
- **Accurate `New` unread divider state machine & placement (`src/js/80-new-divider.js`, `src/js/00-bus.js`, `src/js/10-graphite-core.js`, `src/js/38-layout-view-switch.js`, `src/css/30-motion-and-indicators.css`)**:
  - Tracked only real assistant prose blocks containing `[data-markdown-root]` (ignoring `Worked for Xs`, `tool-group-collapsible`, `thought-collapsible`, `step-plan`, `agent-loading`, and `ephemeral-tool-status`).
  - Added `_bus.snapshotNewDividerBeforeLeave` (marking conversations stayed in for `>= 800ms` as read on leave so `New` never repeats endlessly), bottom-already-read guards preventing false positives on virtualized history prepends, native `[data-testid="status-unread-dot"]` first-visit gating (`_bus.captureTargetUnread`), and raised `HIDDEN_RETURN_MS` from `1000ms` to `15000ms`.
  - Inserted `New` atomically on Frame 0 before reveal (`_bus.syncNewDividerImmediate`, removing the delayed draw/fade pop-in and 260ms deferral) and walked `resolveDividerAnchor` cleanly above brand-new turns or preceding `Worked for` / tool groups so the divider never splits a work summary from its unread reply.

## [1.7.28] - 2026-12-21

Delivers a **comprehensive desktop craft, motion choreography, live token telemetry, and hot-selector performance pass** across Dark and Light themes: introduces **real-time progressive elapsed-time & token rolling (`61-run-meta.js`)**, refines **calm bold hierarchy (`#EFEFEF` + `"wght" 580`), 15px/21px unified line rhythm, and pixel-centered conversation mention pills (`0px` tri-axis offset)**, restores the **terracotta wavy `New` curve with cold-switch deferral**, adds an **OS-aware composer folder popup menu (`Show in Explorer` / `Reveal in Finder` / `Copy path` / `Open project`)**, locks **flush 320px Overview docking (`gutter` & `sibling`, zero transition gap)**, fixes **status handover morphing & sibling-span spacing**, restores **0.4ms instant press highlight + 0ms synchronous `pointerup` switching with 100% native drag preservation**, cuts **full-DOM forced style recalc by `-36%`**, and expands the **opt-in bilingual companion prompts** with restrained editorial typography discipline.

### Added
- **Real-time progressive run-meta counter (`src/js/61-run-meta.js`, `src/css/30-motion-and-indicators.css`, `src/manifest.json`)**:
  - Displays live `<duration> · <tokens> tokens ·` next to the active working indicator, subscribing directly to native `provider.onDidChange()` with O(1) incremental per-step caching (`stepTokCache`), synchronous host attachment (`_bus.runMetaAttach`), and a wall-clock-deterministic `60ms` progressive ease-out chase curve so step-completion `modelUsage.outputTokens` bursts roll smoothly instead of jumping instantaneously (`1 → 49 → 90 → … → 300`) while never overshooting real totals.
- **OS-aware composer folder popup menu (`src/js/33-layout-composer.js`, `src/css/70-composer-pill-and-home.css`)**:
  - Clicking the bottom-left workspace folder chip now opens a native-matched popover menu (`#303030` Dark / `#FFFFFF` Light, `12px` radius, `default` cursor, full `ArrowUp`/`ArrowDown`/`Enter`/`Escape` keyboard support) with platform-specific actions (`Show in Explorer` / `Reveal in Finder` / `Show in File Manager`, `Copy path` with checkmark feedback, and `Open project`) across all 5 locales.

### Improved
- **Editorial typography, calm bold & 0px-aligned conversation mention pills (`src/css/40-typography-and-markdown.css`, `src/css/70-composer-pill-and-home.css`, `src/css/80-titlebar-and-calibration.css`)**:
  - Unified prose, list, user bubble, and Lexical composer editor rhythm at `15px / 21px` (`min-height: 35px`), softened Dark `strong`/`b` ink to `#EFEFEF` (`"wght" 580`, matching prose luminance without glare) and Light bold to `#1A1A1A`, and consolidated 4 duplicate `::selection` rules into one variable-driven rule.
  - Rebuilt `.context-scope-mention .inline-pill` and composer `[data-lexical-decorator="true"] .inline-pill` as slender `20px` chips with `1px` inset hairlines, `13px / 18px` (`"wght" 460`) typography, `12px` cool-blue conversation icons (`[data-uri^="conversation:"]`), proper flex alignment for unclassed `<span>` icon wrappers, and mathematically centered `0px` alignment (`vertical-align: 0px`) against CJK and Latin baselines.
- **Motion choreography & completed step-plan polish (`src/css/30-motion-and-indicators.css`, `src/css/60-timeline-and-step-plan.css`, `src/css/70-composer-pill-and-home.css`, `src/js/36-layout-card-actions.js`, `src/js/80-new-divider.js`)**:
  - Restored the `6px` terracotta wavy `New` curve SVG with `420ms` outward draw + `48px` soft edge fade mask, raised cold-switch divider deadline (`220ms → 1400ms`), and deferred insertion while `data-cd-switching` / `data-cd-hydrating` is active.
  - Tightened send-bubble entry (`cd-bubble-enter`) to `220ms`, extended `@starting-style` `180ms` thumbnail pop-in (`scale(0.92) translateY(4px)`) + `interpolate-size: allow-keywords` to all composer attachment slots, and tagged finished `[data-testid="step-plan"][data-cd-sp-done="1"]` cards for calm border/text settle with zero strikethrough.
- **Flush 320px Overview docking, drag-safe 0ms sidebar switching & `-36%` hot-selector speedup (`src/css/80-titlebar-and-calibration.css`, `src/css/00-base-and-settings.css`, `src/js/10-graphite-core.js`, `src/js/21-usage-rail-data.js`, `src/js/24-usage-rail-toolbar-and-loop.js`, `src/js/40-selector-optimizer.js`)**:
  - Locked docked Overview panels (`gutter` & `sibling`, Dark & Light) flush to the right viewport edge (`animation/transition/transform: none`, `±0.0px` seam).
  - Upgraded sidebar row interaction to paint `data-cd-opt-sel="1"` within `0.4ms` on `pointerdown` + immediately warm trajectory cache, cancel cleanly on `>= 5px` drag or native `pointer-drag-shield` (preserving 100% drag-to-mention/split/reorder), and commit `anchor.click()` synchronously at `0ms` on `pointerup` with `6px` edge tolerance.
  - Eliminated all `:is(*` universal wildcards and `[class*="antialiased"]`, fixed `40-selector-optimizer.js` complex-prefix abort while capping `MAX_VARIANTS = 36`, made `resolveAgentStateProvider` O(1) cache-first, and deferred rail microtasks during active conversation switches.
- **Editorial restraint rules in opt-in companion prompts (`prompts/GEMINI.md`, `prompts/GEMINI.en.md`, `tests/theme-invariants.test.mjs`)**:
  - Added restrained bolding, restrained inline-code pill usage, clear paragraph hierarchy, and no-strikethrough step-list guidance to both Chinese and English companion prompts; expanded automated regression suite to `78 / 78` passing tests across `24` JS modules.

### Fixed
- **Missing space in sibling-span status labels & premature `data-cd-morph-in` cleanup (`src/js/60-status-stages.js`)**:
  - Updated `readVisibleNodeText` to preserve word spacing across CSS `gap-*` / sibling-element boundaries (fixing concatenated labels like `Runningsend ...` → `Running send ...`).
  - Excluded `.cd-shimmer-clone` from the stale-host attribute sweep (`[data-cd-morph-in]:not(.cd-shimmer-clone)`) so the `240ms` incoming status morph (`cd-morph-face-in-a`, `40ms` stagger) pairs cleanly with the `150ms` outgoing ghost (`cd-morph-face-out`).

## [1.7.27] - 2026-12-21

Delivers a **three-round, profiler-driven rendering & switching performance optimization pass** verified with Blink `invalidationTracking` and `0.1ms` V8 CPU sampling: cuts `mainContent` DOM insertion latency by **`-93%`** (`2.70 ms → 0.20 ms`) and `turnList` by **`-73%`** (`1.10 ms → 0.30 ms`), drives unexpanded outer `html:is(#cd…)` rules to **`0`** (`-44%` boot selector-optimizer time), eliminates forced synchronous layouts across conversation switches (`scan()` `86.05 ms → < 4 ms`, `-95%`), and achieves **`600/600` idle frames @ 240Hz (`maxFrameMs 8.3 ms`, `0` Long Tasks, `0 ms` idle Layout/Paint)** with zero visual or native-feature regressions.

### Improved
- **Zero Blink global `:last-child` descendant invalidation (`src/css/40-typography-and-markdown.css`, `src/css/60-timeline-and-step-plan.css`)**:
  - Replaced `table tbody tr:last-child td`, `table.md-table-modal-el > tbody > tr:last-child > td`, and `[data-testid="ask-question-entry-readonly"] > div:last-child .text-secondary-foreground` with adjacent-sibling combinators (`tbody tr + tr > td` and `> div + div .text-secondary-foreground`).
  - Removed `td` and `.text-secondary-foreground` completely from Blink's global `:last-child` descendant invalidation set, dropping `mainContent` insertion recalcs from `123` elements (`2,829` walked descendants, `2.70 ms`) to `14` elements (`0.20 ms`, `-93%`) while keeping Dark & Light table dividers and ask-receipt colors pixel-identical.
- **100% outer `html:is(#cd…)` expansion & algebraic dummy fast-path (`src/js/40-selector-optimizer.js`)**:
  - Raised `MAX_VARIANTS` to `36`, preserved partial outer expansion when an inner `:is(...)` aborts, and skipped redundant dual `querySelectorAll` equivalence scans for pure dummy-ID prefix expansions (`onlyDummy`), cutting `unexpandedOuterIs` from `68 → 0` and boot optimization time from `530.1 ms → 296.8 ms` (`-44%`).
- **Three-round FastDOM read→write batching & zero forced layouts on conversation switches (`src/js/23-usage-rail-render.js`, `src/js/24-usage-rail-toolbar-and-loop.js`, `src/js/32-layout-viewport-and-images.js`, `src/js/35-layout-paste-docs.js`, `src/js/38-layout-view-switch.js`, `src/js/39-layout-media-modal-and-scan.js`, `src/js/60-status-stages.js`, `src/js/70-tooltip-and-observer.js`, `src/js/80-new-divider.js`)**:
  - Batched all dimension/scroll reads (`initH`, `vpW`, `navRes`, `ovRes`, `initScrollTop`, `initNearBottom`, `initContentH`) ahead of DOM writes in `scan()`, threaded `initScrollTop` into `bindViewportTracker` (`108.34 ms → 0 ms`), coalesced redundant `queueScan()` ticks, cached `img._cdDimRecorded` reads, pre-read `content.offsetHeight` in `pinBottomExact` (`13.77 ms → < 3 ms`), and replaced layout-forcing `lexEl.innerText` with pure-DOM `lexEl.textContent` in `syncPasteDocStrip` (`14.89 ms → 0 ms`).
  - Pre-read `hasOverviewPanel()` before writes in `tick()`, removed duplicate `updateToolbarButtons()` calls (`11.97 ms → 6.81 ms`), and pre-read viewport width before `_bus.railSyncOverview()` in `schedulePostSwitchPolish` (`syncViewOddWidth` `8.82 ms → 0 ms`).
  - Switched status stage clock reads to `performance.now()` with next-frame `requestAnimationFrame` `getAnimations()` alignment; hoisted `rootObserver` batch checks and added `getElementsByClassName` O(1) fast guards before `querySelector` (`21.85 ms → < 0.5 ms`); added single-text fast-path (`normChunk`) and settled-conversation `pointerdown` skip in `80-new-divider.js` (`TreeWalker` `7.88 ms → 0 ms`).
- **Permanent regression guards & reliable benchmark target selection (`tests/theme-invariants.test.mjs`, `tools/perf/bench.mjs`)**:
  - Added invariant test `#76` locking all CSS `:last-child`, selector-optimizer, FastDOM, `innerText`, `getAnimations`, `preOvList`, `normChunk`, and observer fast-guard guarantees (`76 / 76` passing).
  - Updated `tools/perf/bench.mjs` to prefer the main `Antigravity` page title target over auxiliary loopback pages.

## [1.7.26] - 2026-12-21

Delivers a **major CSS/JS maintainability & dead-code cleanup**, upgrades the Light theme to a **pure-neutral white/gray surface palette**, refines **editorial CJK + Latin Markdown typography & symmetric column geometry**, eliminates the **composer `:focus-within` bright outline ring**, and fixes **`@layer base` `<hr>` + heading spacing collisions**.

### Added
- **Static CSS overridden-declaration lint gate (`scripts/css-parse.mjs`, `scripts/lint.mjs`)**:
  - Added a zero-dependency CSS parser (with full `/* ... */` comment stripping) that detects declarations unconditionally overridden by later equal/higher-specificity rules, enforcing `overriddenDeclarations === 0` in CI.
  - Pruned `85` dead overridden declarations and `72` unreachable selectors across all `9` CSS modules (`11,885 → 11,570` lines) with zero visual regressions.
- **Modular JS architecture split (`src/js/20-usage-rail-*.js` ×5, `src/js/30-layout-*.js` ×10, `src/manifest.json`, `docs/ARCHITECTURE.md`)**:
  - Split monolithic `20-usage-rail.js` (`2,028` lines) into `5` focused modules (`locale-and-format`, `data`, `quota-and-account`, `render`, `toolbar-and-loop`) and `30-layout-fixes.js` (`8,062` lines) into `10` focused modules (`embed-cards`, `embed-lifecycle`, `viewport-and-images`, `composer`, `labels-and-invalid-embeds`, `paste-docs`, `card-actions`, `hover-and-ask-cards`, `view-switch`, `media-modal-and-scan`), expanding `src/js/` from `10` to `23` modules with zero runtime behavior changes.

### Improved
- **Pure-neutral Light theme (`src/css/40-typography-and-markdown.css`, `src/css/50-light-theme.css`, `src/css/00-base-and-settings.css`, `src/css/60-timeline-and-step-plan.css`, `src/css/70-composer-pill-and-home.css`, `src/css/80-titlebar-and-calibration.css`)**:
  - Migrated Light surfaces and hairlines from warm paper (`#FAF9F6` / `#F2F0EA` / `#E2DDD3`) to pure-neutral white/gray (`#FFFFFF` canvas & right rail, `#FAFAFA` sidebar, `#E8E8E8` selection, `#F2F2F2` user bubble, `#F7F7F7` / `#F4F4F4` code surfaces, `#EBEBEB` borders), verified across `339` Light rules with zero warm surface leftovers.
- **Balanced CJK + Latin editorial Markdown typography (`src/css/40-typography-and-markdown.css`, `src/css/80-titlebar-and-calibration.css`, `tests/theme-invariants.test.mjs`)**:
  - Aligned Dark prose, lists, user bubbles, and composer variable weight from `"wght" 360` to `"wght" 400` so Latin/digits match static `400` CJK strokes cleanly; prioritized `"Cascadia Mono"` ahead of `Consolas` in the Windows monospace stack.
  - Refined heading hierarchy (`18 / 17 / 15 / 15px` with `26 / 24 / 22 / 18px` top air and `8px` below), low-noise `13px/17px` inline `code` & `.inline-pill` (`rgba(255,255,255,0.055)` Dark / `rgba(0,0,0,0.05)` Light, `5px` radius), `24px` list indent with bright `currentColor` `li::marker` (`rgba(239,239,239,0.72)` nested), `22px` line-height + `5px` item rhythm + `6px/4px` nested sublist breathing space, `736px` conversation width (`728px` symmetric prose column aligned flush with `<hr>`, tables, and code blocks), `1px` `New` divider with `#D97757` label, and 4-tier `#cd#cd#cd#cd` table hairline rules.

### Fixed
- **`<hr>` 0px collision against headings (`src/css/40-typography-and-markdown.css`, `src/css/80-titlebar-and-calibration.css`, `tests/theme-invariants.test.mjs`)**:
  - Removed `[data-markdown-root] hr + h1/h2/h3/h4` from the `@layer base` `margin-top: 0 !important` reset (which outranked unlayered `!important` rules under CSS Cascade Layers and pressed `<hr>` directly onto heading tops), and added explicit `22px` spacing for `hr + h4` and `ul/ol/table + h4` inside `@layer base`. Now `<hr>` maintains symmetric `22px` breathing room above and `22–26px` below across all heading levels and paragraphs.
- **Composer `:focus-within` bright outline ring (`src/css/70-composer-pill-and-home.css`, `src/css/60-timeline-and-step-plan.css`, `tests/theme-invariants.test.mjs`)**:
  - Locked focused composer pill borders to their calm resting values (`1px solid rgba(255, 255, 255, 0.08)` Dark / `rgba(20, 20, 20, 0.13)` Light) and removed the legacy fallback `#4E4E4E` border and `inset 0 1px 0` top inner highlight, eliminating the bright border flare on click.
- **Symmetric prose column width & top scroll fade restoration (`src/css/80-titlebar-and-calibration.css`, `src/css/20-composer-and-scroll.css`, `tests/theme-invariants.test.mjs`)**:
  - Removed asymmetric `padding-right` (`56px`) from prose blocks so text, `<hr>`, tables, and code blocks share the exact symmetric `728px` axis inside the `768px` composer; restored the `28px` top scroll fade skirt (`#191919` Dark / `#FFFFFF` Light) so scrolled lines dissolve smoothly beneath the `44px` title bar instead of clipping mid-character.

## [1.7.25] - 2026-12-20

Applies a **6-point desktop micro-polish pass** across Dark and Light themes: flush right-aligned composer bottom bar, unified `14px/20px` active step typography, softer sidebar selection & `12px` running spinner, crisp concentric `28×28px` / `8px`-radius Stop button, pure neutral inline code & `4px` blockquotes, and finer right-rail hairline dividers.

### Improved
- **Flush right-aligned composer bottom bar (`src/css/70-composer-pill-and-home.css`, `src/css/80-titlebar-and-calibration.css`, `tests/theme-invariants.test.mjs`)**:
  - Replaced the legacy fixed `36px` trailing grid track and `16px` permission right margin with `36px minmax(0, 1fr) auto auto` and `2px` symmetric outer inset, eliminating the `~40px` right-edge gap and locking `8px` spacing between `[data-testid="model-selector-trigger"]` and `[data-testid="permissions-selector-trigger"]` (while keeping `[data-cd-comp-perm="0"]` flush at `2px` right inset and Row 2 actions aligned at `8px`).
- **Active step typography parity (`src/css/60-timeline-and-step-plan.css`)**:
  - Aligned running `[data-cd-active-step="1"]` rows from `15px/22px/30px` to `14px/20px/28px`, matching completed `worked-for` and `tool-group-collapsible` rows.
- **Softer sidebar selection hierarchy & `12px` running spinner (`src/css/00-base-and-settings.css`, `src/css/10-usage-rail.css`, `src/css/30-motion-and-indicators.css`, `src/css/40-typography-and-markdown.css`, `tests/theme-invariants.test.mjs`)**:
  - Refined dark sidebar row steps to `#1F1F1F` (base) → `#2A2A2A` (hover) → `#343434` (selected) → `#3A3A3A` (active press) across both `--row-bg` and `--cd-row-fill`.
  - Refined `.bg-sidebar [data-testid="status-loading-spinner"]` to `12×12px` (`24px` 2× supersampled) with softer `rgba(255, 255, 255, 0.56)` (Dark) / `rgba(28, 27, 25, 0.52)` (Light) head tint.
- **Concentric `28×28px` / `8px`-radius Stop button (`src/css/00-base-and-settings.css`, `src/css/50-light-theme.css`, `tests/theme-invariants.test.mjs`)**:
  - Locked `:is([data-testid="input-cancel-button"], button.agy-stop-button)` in both Dark and Light themes to `28×28px`, `border-radius: 8px`, and a crisp `10×10px` centered inner square (`2px` radius) nested concentrically inside the `14px`-radius composer pill.
- **Pure neutral inline code & `4px` blockquotes (`src/css/40-typography-and-markdown.css`, `tests/theme-invariants.test.mjs`)**:
  - Neutralized dark inline `code` ink/fill to `#EFEFEF` on `rgba(255, 255, 255, 0.075)` (`#F5F5F5` inside user bubbles) and aligned `blockquote` across Dark and Light modes to `border-inline-start: 4px solid` with `16px` left inset padding.
- **Finer right-rail hairlines & quota row rhythm (`src/css/10-usage-rail.css`)**:
  - Softened `--cdr-line` to `rgba(255, 255, 255, 0.06)` (Dark) / `rgba(26, 25, 24, 0.07)` (Light) and gave `.cd-q-row` breathing room (`gap: 8px; padding: 7px 8px 8px`). Added regression guards covering all 6 adjustments (`75` `node:test` cases passing).

## [1.7.24] - 2026-12-20

Delivers **full desktop typography, pure-white primary ink, and interaction-physics parity**, adds a **live bottom-left account & plan footer with circular quota ring & popover**, introduces a **composer workspace environment bar**, and delivers **lossless sidebar conversation-switch acceleration** (cutting warm-switch latency by `~126–139ms` with `0ms` fade-flash and zero impact on `v1.7.23` native drag gestures).

### Added
- **Live bottom-left sidebar account & plan footer + circular quota ring (`src/js/20-usage-rail.js`, `src/css/10-usage-rail.css`, `tests/theme-invariants.test.mjs`)**:
  - Reads the signed-in user's real display name (email-prefix fallback), profile avatar (`20×20` circular image with automatic `9px` neutral monogram fallback on error or missing photo), and normalized plan tier (`Ultra` / `Pro` / `Team` / `Enterprise` / `Free`) directly from Antigravity's live Redux `userStatus` store — zero extra network calls, automatically reactive to account or plan updates.
  - Renders a non-destructive React-safe overlay (`[data-cd-sb-acc="1"]`) on native `[data-testid="settings-button"]` showing **`[20px avatar] <Account Name> · <Plan> ⌄`** (`14px` `#EFEFEF` / `#1A1918` name, `13px` `#8C8C8C` / `#73716A` plan & `12px` caret) while keeping single-click native Settings navigation and clean uninstall restoration intact.
  - Pairs with a `14px` circular quota ring button on the footer's right edge opening an on-demand **`Plan usage limits · <Plan>`** popover (5-hour & weekly horizontal bars, reset timestamps, `See all →` rail jump), alongside single-line right-rail Usage bars (`70` keys across all 5 locales).
- **Composer bottom-left workspace environment bar (`src/js/30-layout-fixes.js`, `src/css/70-composer-pill-and-home.css`)**:
  - Displays the active project folder and `Local` runtime indicator cleanly beneath the floating composer pill (`13px/17px`), paired with an amber `Turbo` permission pill and `8px`-radius `Open IDE` control.

### Improved
- **Desktop typography scale, pure-white primary ink, and tactile physics (`src/css/00-base-and-settings.css`, `src/css/10-usage-rail.css`, `src/css/20-composer-and-scroll.css`, `src/css/40-typography-and-markdown.css`, `src/css/50-light-theme.css`, `src/css/60-timeline-and-step-plan.css`, `src/css/70-composer-pill-and-home.css`, `src/css/80-titlebar-and-calibration.css`, `tests/theme-invariants.test.mjs`)**:
  - Calibrated prose and heading hierarchy (`15px/24px` CJK-friendly prose, `H1 26 / H2 21 / H3 17 / H4 15`, `14px` inline code, `14px/20px` collapsed `worked-for`, `13px/17px` composer bar, variable-weight `wght 360/395` tuning).
  - Unified primary icon and label ink to crisp `#EFEFEF` (Dark) / `#1A1918` (Light) across topbar, Win/Linux window controls (`— □ ×`), sidebar nav & footer controls, composer `+`/mic/voice buttons, inverted white Stop pill, and right-rail controls.
  - Unified desktop-native `cursor: default` across chrome controls, eliminated lingering `150ms` hover trails, added `0ms` hover + dual-layer `:active` wash/micro-press (`30ms`/`60ms`), and matched the `120ms/60ms` message-action reveal curve.
- **Lossless sidebar thread-switch acceleration (`src/js/30-layout-fixes.js`, `src/js/70-tooltip-and-observer.js`, `src/js/20-usage-rail.js`, `src/js/10-graphite-core.js`, `tests/theme-invariants.test.mjs`)**:
  - Added `isSwitchFastReady(view, curCid, vp)` so first visits into already `UEb`-warmed threads with zero pending uncached images/embeds reveal on Frame 0 without entering `data-cd-hydrating="1"` (`0ms` hidden frames vs `~67–83ms` previously), and tightened `cd-rows-fade-in` strictly to genuinely hidden cold loads (`wasHydrating && waitMs >= 100`), eliminating the `120ms` blank-flash fade-in that previously triggered on warm switches.
  - Raised `MAX_WARM_SUBS` from `28` to `36` (prewarm stagger `140ms → 80ms`, hover debounce `16ms → 8ms`), tightened true-cold stability gating (`COLD_SETTLE_STABLE_MS = 24`, `COLD_SETTLE_CAP_MS = 180`), deduplicated `MutationObserver` `checkSwitchProgress()` / `tagHome()` / `tagComposers()` flushes (from up to 4× per commit to 1×), deferred non-critical right-rail morphing (`kickMicrotask`) and duplicate `queueScan()` to post-paint `rAF` during active switches (`schedulePostSwitchPolish`), and stopped `scheduleSidebarNudge` from firing redundant full-window `resize` events when Markdown `<style>` elements mount during switches.
  - Live steady-state verification: `534`-node thread switch cut from `283.2ms` (incl. fade) to **`157.0ms`**; `1,363`-node thread switch cut from `355.7ms` to **`217.1ms`** (`Recalculate Style` reduced from `32`× / `120.2ms` to `22`× / `95.9ms`; switch script time `130.7ms`, matching unstyled baseline; `0` false `resize` events; `0px` bottom jump; `v1.7.23` native drag gestures 100% preserved). Expanded automated verification to **75** `node:test` cases.

## [1.7.23] - 2026-12-20

Restores **all native Antigravity sidebar pointer-drag gestures** — dragging any unselected conversation straight into the chat composer to mention/cite it (`hqe`), dragging into the main workspace to split-screen (`kqe`), and dragging to reorder/move across sections (`lqe`) — while preserving crisp click switching, pill-aligned composer drag highlights, and permanent regression guards ensuring UI optimizations never interfere with native functionality.

### Fixed
- **Drag-safe sidebar & collapsible pointer switching (`src/js/10-graphite-core.js`, `tests/theme-invariants.test.mjs`)**:
  - Removed premature `anchor.click()`, `colBtn.click()`, and `beginCascadeSwitch()` calls from `onInstantPointerDown` (`pointerdown` capture): firing `anchor.click()` on mousedown immediately switched the active thread before Antigravity's native `Kfe` `>= 5px` 2D pointer-drag engine could start, causing drag-to-mention (`hqe`) to see `targetCid === draggedCid` and blocking drag-to-split (`kqe`) and unselected-row reorder (`lqe`).
  - Rebuilt sidebar & collapsible press handling into a 3-stage drag-safe flow: read-only `warmCascade()` + `data-cd-pressing` feedback on `pointerdown` → `window`-capture `pointermove` immediately yields and clears press state at `>= 5px` (`DRAG_THRESHOLD_PX = 5`) or whenever `[data-testid="pointer-drag-shield"]` mounts → synchronous switch + optimistic highlight + duplicate-click suppression on `pointerup` only when unreleased drag movement stays `< 5px` inside the target with no modifier keys.
  - Moved history link (`[data-testid="conversation-row-history"] a[href^="/c/"]`) `beginCascadeSwitch()` from `pointerdown` to real `click` capture (keeping read-only `warmCascade()` on `pointerdown`) and converted collapsible triggers (`worked-for-collapsible`, `thought-collapsible`, `tool-group-collapsible`, etc.) to the same `< 5px` `pointerup` guard so drag-selection and drag-to-cancel work natively.
  - Added automated invariant test #74 explicitly asserting zero `.click(` and zero `beginCascadeSwitch(` calls inside `onInstantPointerDown`. Expanded automated verification to **74** `node:test` cases.
- **Pill-aligned composer drag-over highlight (`src/css/70-composer-pill-and-home.css`, `tests/theme-invariants.test.mjs`)**:
  - Aligned native `[data-testid="input-card-drag-highlight"]` inside `.surface-composer-card[data-cd-comp-card="1"]` to `grid-column: 1 / -1; grid-row: 1 / 3` (`1 / 4` on `body[data-cd-page="home"]`) with `border-radius: 14px` and Graphite blue tint (`#338CED` Dark / `#257DE0` Light), preventing the highlight box from bleeding down across the 28px bottom model/permissions toolbar or inheriting sharp `0px` corners.

## [1.7.22] - 2026-12-20

Redesigns the **fullscreen image lightbox (`media-modal`) header and scrim** so Windows/Linux window caption controls (`— □ ×`) and lightbox close/copy/download actions never overlap or mis-trigger window minimization, unified into a cohesive floating pill toolbar matching the bottom zoom dock across Dark and Light modes.

### Improved
- **Fullscreen `media-modal` 44px Win/Linux titlebar clearance & unified floating pill toolbar (`src/css/00-base-and-settings.css`, `tests/theme-invariants.test.mjs`)**:
  - Automatically offsets `[data-testid="media-modal"][data-media-side-panel-open="false"] [data-testid="media-modal-header"]` below the `44px` caption bar (`margin-top: 44px; height: 48px; padding: 0 24px`) whenever `data-cd-win-controls` is `"1"` or `"native"`, placing the lightbox close button (`y: 52–84px`) cleanly below Windows minimize/restore/close controls (`y: 0–44px`, `z-index: 100000`) with zero misclicks while preserving native top-right placement on macOS and leaving side-panel card mode untouched.
  - Consolidates the three scattered circular action buttons (`copy`, `download`, `close`) into a single `42px`-tall floating pill matching `[data-testid="media-modal-zoom-controls"]` (and carousel prev/next buttons) in surface (`#242424` Dark / `#FFFFFF` Light), border, shadow, and `32×32` circular tap targets, separated by a subtle `1px × 16px` hairline divider before `[data-testid="media-modal-close"]:not(:first-child)` with zero `backdrop-filter: blur()`.
  - Applies a deep cinema matte veil (`rgba(12, 12, 12, 0.86)` Dark) and warm-paper gallery veil (`rgba(250, 249, 246, 0.90)` Light) with `1px` framed image shadows to suppress underlying titlebar clutter (`Open IDE`, thread title) while keeping window controls crisp. Expanded automated verification to **73** `node:test` cases.

## [1.7.21] - 2026-12-20

Eliminates **75Hz/120Hz vertical table oscillation caused by `.inline-pill-wrap` split/unsplit icon-gap hysteresis mismatch**, restores **native `[data-md-table-measuring]` intrinsic width measurement & wide-table frame parity**, and fixes **post-30s `UEb` cache eviction "fake warm" jumps & premature skeleton reveals** on cold sidebar task switches.

### Fixed
- **Zero-oscillation markdown table `.inline-pill-wrap` icon spacing & native `[data-md-table-measuring]` parity (`src/css/40-typography-and-markdown.css`, `tests/theme-invariants.test.mjs`)**:
  - Fixed a 75Hz/120Hz infinite row-height oscillation (`453px ↔ 435px` every frame) when a boundary inline link pill inside a Markdown table toggled Antigravity's `jJb`/`wJb` split state: previously, `.inline-pill[data-quotable-inline="true"] > span:first-child:not(.whitespace-nowrap)` applied `margin-right: 3px` onto the **outer** icon wrapper while unsplit (stacking on inner `mr-0.5` `2px` = `5px` total), then shifted it to the **inner** icon span when split (`3px` total). That `2px` contraction let a wrapped boundary pill snap back to 1 line and immediately unsplit in an endless loop. Targeted `.inline-pill.inline-pill-wrap[data-quotable-inline="true"] > span:first-child > span.inline-block.shrink-0:first-child` (and `.inline-pill:not(.inline-pill-wrap) > span.inline-flex.shrink-0:first-child`) so both states keep an identical `3px` icon gap (`0px` delta across 2,088 width×pill test pairs; iconless pills untouched).
  - Changed `.md-table-frame` / `[data-md-table]` from forced `width: 100%` to native `width: fit-content; min-width: 100%`, changed `table.md-table-el` to `width: auto; min-width: 100%` (preserving `width: 100%` on plain non-`md-table-el` tables), and added a dedicated `[data-md-table][data-md-table-measuring] > table.md-table-el { width: auto !important; min-width: 0 !important; }` guard so Antigravity's `c9b` column measurement computes true natural widths and wide horizontal-scroll tables no longer clip their frame.
- **Anti-30s `UEb` cache eviction, live pool liveness verification, and real-turn cold-switch gating (`src/js/30-layout-fixes.js`, `tests/theme-invariants.test.mjs`)**:
  - Raised `MAX_WARM_SUBS` from `16` to `28` and `schedulePinnedPrewarm` visible sidebar coverage from `12` to `24` rows, and pinned every active/visited conversation via `warmCascade()` (`holds: 1`) inside `pinAndRevealSwitch` and `syncViews` to prevent Antigravity's hardcoded `30s` `ZEb` eviction timer from disposing recently opened conversations (`25/25` visible sidebar rows confirmed resident in live `UEb`).
  - Added `isCascadeWarmInPool(cid)` to verify live `UEb` trajectory presence with loaded `turns` before taking the `0ms` warm-switch path — preventing post-30s evicted threads from bypassing the cold stability gate as "fake warm" switches.
  - Added `hasRealTurnSteps(view)` to ignore loading placeholders (`hidden-slice-loading`, `.animate-pulse`, `[role="status"]`), raised the `_cdHydrateTimer` failsafe from `420ms` to `1200ms` (switching guard `1800ms`), and anchored cold stability timers (`COLD_SETTLE_STABLE_MS = 48`, `COLD_SETTLE_CAP_MS = 220`, `COLD_EMBED_CAP_MS = 480`) to `_cdBodySeenAt` rather than `pointerdown`. Expanded automated verification to **72** `node:test` cases.

## [1.7.20] - 2026-12-19

Completes **1:1 Claude Desktop `19.39161.1.0` first-visit cold-switch stability parity** — eliminating the single bounce previously visible on the very first click into an unvisited project conversation while preserving `0ms` instant warm switches.

### Added
- **Pinned-state `overflow-anchor: none` lock mirroring Claude Desktop `mc` (`src/css/30-motion-and-indicators.css`, `src/js/30-layout-fixes.js`, `tests/theme-invariants.test.mjs`)**:
  - Added `syncVpPinned(vp, pinned)` (`data-cd-pinned="1"`) to keep `overflow-anchor: none !important` active for the entire duration a viewport is pinned to the bottom (and immediately release it back to `auto` when the user scrolls up or detaches), preventing Chromium's native Scroll Anchoring from fighting bottom-pin logic when async images or sandboxed cards land after the initial `260ms` switch window.
- **Claude Desktop `ZO`-aligned cold-switch short stability gate (`src/js/30-layout-fixes.js`, `tests/theme-invariants.test.mjs`)**:
  - Added `visitedCids`, `hasPendingColdAssets`, and `prepareSwitchSilent`: on the **first cold click** into an unvisited conversation, `stepSwitchSettle` keeps `data-cd-hydrating="1"` (`opacity: 0`) before Frame 1 paints while silently syncing composer height, image holds, tail-card reservations, and bottom scroll position until layout height stays stable for `28ms` (`COLD_SETTLE_STABLE_MS`) and pending bottom images/uncached embeds resolve (capped at `180ms` for standard cold threads / `320ms` for uncached sandbox tail embeds, with instant wakeup from `applyEmbedMeasuredHeight` and `onVpMediaLoad`), then reveals once with Claude's `120ms ease-out` opacity fade. Subsequent warm switches hit `visitedCids` for a `0ms` instant cut with zero delay and zero fade.
- **Expanded visible sidebar pre-warming & persisted rendered image box heights (`src/js/10-graphite-core.js`, `src/js/30-layout-fixes.js`, `tests/theme-invariants.test.mjs`)**:
  - Raised `MAX_WARM_SUBS` from `10` to `16`, expanded `schedulePinnedPrewarm` to warm up to `12` visible pinned and recent project rows within the sidebar viewport, added passive debounced (`320ms`) sidebar-scroll incremental pre-warming (`bindSidebarPrewarmScroll` / `onSidebarPrewarmScroll`), and reduced hover pre-warm delay from `40ms` to `16ms`.
  - Persisted natural dimensions and actual rendered box heights (`{ natW, natH, renW, renH }`, capped at 240 entries) to `localStorage["graphite.imgDims.v1"]`; for `max-h-` / media-strip / tall vertical screenshots (`natH > 640 || natH / natW > 1.8`), safely reserves exact rendered height via temporary `min-height` (`holdImgRenderedHeight` / `data-cd-img-hold="1"`) and automatically clears it on `load` (`releaseImgHold`), achieving `0px` post-reload jump without conflicting with responsive `max-h-` rules. Expanded automated verification to **71** `node:test` cases.

## [1.7.19] - 2026-12-19

Eliminates **infinite vertical bounce/oscillation and UI freeze in long multi-image/virtualized conversations**, removes **stale bottom blank gaps caused by monotonic iframe height latching**, and fixes **Turn Wrap-Up cards erroneously receiving a Decision-Card `[Other]` custom input row**.

### Fixed
- **Zero-oscillation scroll floor alignment & self-healing oscillation circuit-breaker (`src/css/20-composer-and-scroll.css`, `src/js/30-layout-fixes.js`, `src/js/60-status-stages.js`, `tests/theme-invariants.test.mjs`)**:
  - Moved bottom composer reserve `padding-bottom: calc(var(--cd-composer-h, 82px) + 64px)` and all 14 `ResizeObserver` / scroll content queries (`getScrollContentEl`) from `autoscroll-viewport > .mx-auto > div` (Antigravity's native `w5d` `keepScrollOnShrink` `min-height` floor wrapper `ref=g`) to `autoscroll-viewport > .mx-auto > div > div` (`nO` `AutoScroll`'s real `contentRef` `ref=E`), while keeping `padding-bottom: 0` on `ref=g` and mounting `instantHost` inside `ref=E`. Eliminates the permanent `146px` offset that prevented `w5d` from releasing stale `min-height` floors and caused floor-vs-observer ping-pong.
  - Removed the synthetic `vp.dispatchEvent(new Event("scroll"))` call from `flushViewportAfterCollapse` (which repeatedly re-triggered `nO`, `w5d`, `w6d` pagination, and `W8b` markdown virtualization), removed forced viewport flushing during embed docking, raised negative collapse-flush threshold from `-120px` to `-400px` and `pinBottomExact` snap tolerance from `0.5px` to `1.5px`, and added a `2500ms` oscillation circuit-breaker (`recordVpResizeOsc` / `recordVpScrollWrite` / `isVpScrollCooling`) that trips after `>= 3` sign flips within `700ms` or `>= 6` scroll writes within `500ms`.
  - Skipped stamping HTML `width` / `height` / `aspectRatio` in `applyImgDimFromCache` for `media-card-frame` / `image-strip` / `media-link-preview-strip` images, `max-h-` / `object-contain` / `w-full` styled images, and tall vertical mobile screenshots (`natH > 640 || natH / natW > 1.8`).
- **Virtualized markdown (`W8b`) embed protection & non-latching iframe height measurement (`src/js/30-layout-fixes.js`, `tests/theme-invariants.test.mjs`)**:
  - Guarded `hideEmptyEmbedWrapper` against hiding `[data-markdown-block-index]` / `[data-index]` virtualization blocks, tagged tail embeds originating inside `[data-markdown-virtualized]` with `_cdFromVirt` so off-screen virtualization unmounts keep the docked `.cd-turn-tail-embed` alive and reuse it in-place by signature hash upon remount (`0` unmount/remount oscillation).
  - Rewrote `measureDocHeight()` and passive `mh()` (bumping `EMBED_ALIGN_REV` to `"14"` and passive scheme rev to `"4"`) to measure visible `body` children bounding boxes with `html,body{height:auto;min-height:0}` instead of `documentElement.scrollHeight`, preventing monotonic iframe height latching that left multi-hundred-pixel blank gaps below Turn Wrap-Up cards.
- **Turn Wrap-Up card false-positive `[Other]` custom input row removal (`src/js/30-layout-fixes.js`, `tests/theme-invariants.test.mjs`)**:
  - Reordered `boot()` to run `upgradeTurnWrapUp()` before `upgradeDecisionCustomInputs()`, expanded `upgradeTurnWrapUp()` chip detection to include `.chip-primary` / `.chip-pri`, and hardened `isDecisionCardDom()` to exclude Turn Wrap-Up / Suggested Tasks cards (`.chip-primary`, `.chip-pri`, `.chips`, `[data-cd-turn-wrapup="1"]`, or `<kbd>` `Ctrl`/`↵` shortcuts) while preserving custom `[Other]` rows on genuine Decision Cards. Expanded automated verification to **70** `node:test` cases.

## [1.7.18] - 2026-12-19

Adds **hover & top-6 pinned conversation `UEb` trajectory pre-warming**, **zero-bounce `explainedDomShift` scroll locking & persistent bottom-card room reservation**, restores **high-contrast pure-white primary action chips on Turn Wrap-Up cards**, and upgrades **live status transitions (`Working` → `Thinking` → tool steps → choice card arrival) to 1:1 Claude Desktop `19.39161.1.0` `RowLabel` & `closeMark` physics**.

### Added
- **Hover & pinned conversation trajectory pre-warm pool (`src/js/10-graphite-core.js`, `src/js/30-layout-fixes.js`, `tests/theme-invariants.test.mjs`)**:
  - Hooks Antigravity's native `UEb` trajectory subscription pool (`findTrajectoriesPool`, `warmCascade`, `MAX_WARM_SUBS = 10`) to keep the top 6 pinned conversations and pointer-hovered sidebar items (`onSidebarHoverPrewarm`) warm in RAM with `holds: 1`, making sidebar switches commit on Frame 0 without re-fetching trajectory slices.
  - Added `imgDimCacheBySrc` / `applyImgDimFromCache` to cache and pre-apply natural aspect ratios on conversation artifact images so revisiting media threads produces zero post-load height jumps.

### Fixed
- **Zero-bounce scrolling & persistent Frame-0 bottom-card room reservation (`src/css/00-base-and-settings.css`, `src/js/30-layout-fixes.js`, `src/js/70-tooltip-and-observer.js`, `tests/theme-invariants.test.mjs`)**:
  - Replaced blind settling-window scroll pullbacks in `onVpScroll` with an `explainedDomShift` check modeled on Claude Desktop's `pP` scroll guard, lowered upward wheel detach threshold to `ev.deltaY < 0`, added detach handling for `[data-overlay-scrollbar-track]`, middle-click autoscroll, and `Shift+Space`, scoped `settlePinChanged` strictly to `autoscroll-viewport` (`zone & 64`), and prevented `w6d` pagination contraction from firing spurious viewport flushes.
  - Persisted measured `<agent-embed>` card heights and per-conversation tail card heights (`embedHeightCacheBySig` + `tailHeightByCid`) in `localStorage["graphite.embedHeights.v1"]` across hot-reloads and restarts. Introduced transparent Frame-0 vertical room holding (`data-cd-room-hold` on `.cd-turn-tail-slot` for async `200px` placeholders and `data-cd-embed-holding` on unready cards while keeping iframes `height: 0; opacity: 0` for zero black bars) plus accurate first-open Turn Wrap-Up height estimation (`0px` delta), and skipped redundant `flushViewportAfterCollapse` calls during active switches.
- **Turn Wrap-Up primary button white highlight regression (`src/js/30-layout-fixes.js`, `tests/theme-invariants.test.mjs`)**:
  - Fixed an early return in `upgradeTurnWrapUp()` that checked `data-cd-turn-wrapup="1"` (already present on authored Wrap-Up cards) and skipped stamping `data-cd-chip-primary="1"`, causing the primary recommended chip to render in dark gray. Switched to a dedicated `data-cd-tw-upgraded="1"` guard, expanded `buildEmbedAlignStyle` primary selectors (`.chip-primary`, `.chip-pri`, `.primary`, `[data-primary="1"]`, `[data-cd-chip-primary="1"]` -> `#EFEFEF`/`#191919` Dark, `#191919`/`#FFFFFF` Light), and bumped `EMBED_ALIGN_REV` to `"13"`.
- **1:1 Claude Desktop status morph, dot departure, and synchronous choice-card handover (`src/css/30-motion-and-indicators.css`, `src/js/60-status-stages.js`, `src/js/70-tooltip-and-observer.js`, `tests/theme-invariants.test.mjs`)**:
  - Implemented cross-node status label handover (`lastStatusByCid` + synchronous microtask `triggerStatusMorph`) mirroring Claude Desktop `19.39161.1.0` `RowLabel` (`jK`/`tC`/`J7`): verb/phase changes (`Working` → `Thinking` → `Reading...`) animate the outgoing `.cd-morph-ghost` (`0 -> -3px`, `opacity 1 -> 0`, `60ms cubic-bezier(0.2, 0, 0, 1)`) while the incoming `.cd-shimmer-clone[data-cd-morph-in="1"]` rises (`3px -> 0`, `opacity 0 -> 1`, `150ms` after `30ms` delay), while strictly ignoring `1s → 2s` timer ticks and stamping `data-cd-active-step="1"` synchronously before paint.
  - Fixed `willHaveLiveDot` (`!!primaryShimmer || !!waitRow`) so completed turns and arriving approval cards no longer skip the dot exit animation, tuned `cd-mark-depart` (`DEPART_MS = 260`, `cubic-bezier(0.32, 0.72, 0, 1)` with `scale(1 -> 0)`) to match Claude's `closeMark`, and wired `_bus.onApprovalCardMount` synchronously into `rootObserver` so `AskUserQuestion` choice cards silence `Thinking` shimmer and depart the dot on Frame 0 before paint. Expanded automated verification to **69** `node:test` cases.

## [1.7.17] - 2026-12-19

Eliminates **blank viewport paint misses when long turns collapse `Worked for …`**, and upgrades **sidebar & project conversation switching to match Claude Desktop `19.39161.1.0` 1:1** — zero artificial black-screen hold on `< 100ms` warm switches (`0ms` instant cut), pure-opacity `120ms ease-out` fade on `>= 100ms` cold loads, `280ms` delayed spinner suppression, Frame-0 tail-spacer & placeholder collapse, microtask overview-reserve sync, and HiDPI `+8px` pre-paint bottom-pin lock with instant `0ms` user-scroll detach.

### Fixed
- **Long-turn `worked-for-collapsible` collapse blank-viewport paint miss (`src/css/00-base-and-settings.css`, `src/css/20-composer-and-scroll.css`, `src/css/40-typography-and-markdown.css`, `src/js/30-layout-fixes.js`, `src/js/70-tooltip-and-observer.js`, `tests/theme-invariants.test.mjs`)**:
  - Fixed a Chromium `container-type: size; isolation: isolate` tile-paint omission where collapsing a `~10,000px` `Worked for …` block simultaneously with `.cd-turn-tail-slot` docking flipped `[data-testid="agent-response"]` from `display: block` to `display: flex`, leaving only the trailing action bar (`just now`) visible until manual scroll. `[data-testid="agent-response"]` is now unconditionally `display: flex !important; flex-direction: column !important;` from initial mount.
  - Removed the `min-height: 0 !important` override on `[data-testid="autoscroll-viewport"] > .mx-auto > div` so Antigravity's native `w5d` `keepScrollOnShrink` floor works undisturbed, stripped redundant opaque `#191919` backing from inner `.mx-auto` (preserving outer `conversation-view` & `autoscroll-viewport` solid ClearType surfaces), and added `flushViewportAfterCollapse` / `flushPendingViewports` + `_bus.onCollapsibleShrink` hooks on `worked-for-collapsible`, `<fieldset>`, and large negative `ResizeObserver` height drops (`<= -120px`) with automatic unfocused-window wake flushing.
- **1:1 instant zero-jump sidebar & project conversation switching (`src/css/00-base-and-settings.css`, `src/css/20-composer-and-scroll.css`, `src/css/30-motion-and-indicators.css`, `src/js/10-graphite-core.js`, `src/js/20-usage-rail.js`, `src/js/30-layout-fixes.js`, `src/js/70-tooltip-and-observer.js`, `tests/theme-invariants.test.mjs`)**:
  - Removed the artificial `pointerdown` black-screen blank (`data-cd-hydrating`) and `48ms–260ms` post-mount settle hold: old content remains calmly painted until the target conversation commits, then `checkSwitchProgress` -> `pinAndRevealSwitch` synchronously updates overview reserve (`_bus.railSyncOverview`), `--cd-composer-h` (`syncViewComposerReserve`), aux tags, large-message folds, cached embed heights (`embedHeightCacheBySig`), and bottom scroll position inside the `rootObserver` microtask **before Frame 1 paints**.
  - Matched Claude Desktop `19.39161.1.0` reveal timing: `< 100ms` cached switches render in `0ms` with zero animation (`data-cd-rows-enter` omitted); `>= 100ms` cold loads play pure-opacity `120ms ease-out cd-rows-fade-in` (`0% { opacity: 0 }`); cold-load spinners (`> .relative.self-stretch > .flex.flex-col.items-center.justify-center.h-full:not([data-testid])` and `[data-testid="hidden-slice-loading"]`) delay reveal by `280ms` (`backwards`) so sub-280ms fetches never flash a spinner.
  - Eliminated residual post-mount reflow shifts: collapsed `Eke`'s `48px` tail spacer (`[data-quotable-root="true"] > .h-px ~ div[style*="height: 48px"]:not([data-testid])`) and `200px` `<agent-embed>` loading placeholders on Frame 0 in pure CSS, permanently disabled `500ms`/`140ms` lateral transitions on `[data-testid="conversation-view"]`, `> .relative.self-stretch`, and `> .flex-shrink-0.pb-4.gap-2` (plus composer `.w-full` `animate-fade-in`), moved `20-usage-rail.js` cascade updates to `kickMicrotask`, and caught remounted `pke` / `conversation-view` switches via `_bus.pendingSwitchTarget`.
  - Added `pinBottomExact` with Claude Desktop's HiDPI `+8px` bottom overshoot (`devicePixelRatio !== 1 ? 8 : 0`) and a per-frame resnap budget cap (max `3` actual corrections per rAF), guarded `onVpScroll` against non-user layout displacement during `settlingViews` (`1400ms`, decoupled from `260ms` `data-cd-switching`), pinned on async `img` load (`onVpMediaLoad`), and guaranteed `0ms` instant detach (`detachViewAutoFollow`) on upward wheel, overlay-scrollbar drag, touch swipe, or `PageUp`/`Home`/`ArrowUp`. Expanded automated verification to **67** `node:test` cases.

## [1.7.16] - 2026-12-19

Refines **Live Voice Mode teleprompter dock alignment & ambient WebGL glow suppression**, upgrades the right Usage Rail with **high-contrast zero-overhead `Usage` quota progress bars**, and hardens **inline `<agent-embed>` decision cards against background-throttled `0px` deadlock** during scheduled patrols and window switches.

### Fixed
- **Zero-deadlock inline `<agent-embed>` decision card reveal pipeline (`src/js/30-layout-fixes.js`, `src/css/00-base-and-settings.css`, `tests/theme-invariants.test.mjs`)**:
  - Eliminated a background-throttling deadlock where inline patrol/multi-question decision cards (`isDecisionOrPatrolCardHtml === true`, mounted in-place inside `[data-testid="agent-embed"]` rather than `.cd-turn-tail-slot`) could remain stranded at `height: 0 !important; opacity: 0 !important` when Chromium throttled cold OOP sandboxed `about:srcdoc` timers past the initial `900ms` handshake window during scheduled background turns.
  - Added a background-safe `280ms` provisional reveal (`data-cd-embed-provisional="1"` + `estimateEmbedFallbackHeight` / `_cdNativeResizeH`) that renders non-empty interactive cards immediately while seamlessly snapping to exact pixel height upon `cd-embed-size` arrival, expanded in-sandbox `measureDocHeight` with zero-height exponential backoff (`armZeroHeightRetry`) plus `focus`/`pageshow`/`resize` wakeups, and added O(1) `UNREADY_ACTIVE_EMBED_SEL` checks on `window` `focus` (`onWinFocusWakeEmbeds`) and `4s` idle ticks.
  - Removed `decision` / `patrol` / `prompt_card` / `action_card` filenames from latest-turn `TRANSIENT_EMBED_SRC_RE` silent hiding so broken card paths on the active turn surface a compact neutral fallback badge instead of a blank void, and expanded `extractCardIdentityTokens` / `replyTargetsSpecificId` to cover generic hyphenated dispute, order, and withdrawal codes plus `1A`–`9F` option prefixes.
- **Live Voice Mode teleprompter dock alignment, WebGL glow bleed suppression, and Warm-Paper Light controls (`src/css/20-composer-and-scroll.css`, `src/css/50-light-theme.css`, `src/css/70-composer-pill-and-home.css`, `src/js/30-layout-fixes.js`)**:
  - Aligned `.agy-live-dock-slot` and `[data-testid="voice-teleprompter-slot"]` `100%` flush (`padding-inline: 0`) with the composer pill below (`8px` vertical gap), replacing the recessed top-only gradient dock with a full 4-corner `14px` opaque `#202020` / `#FFFFFF` card (`1px` subtle hairline border, `backdrop-filter: none`).
  - Hid `[data-testid="voice-speaking-glow"]` / `.voice-glow-ring` WebGL blue ambient halos and cleared inline `backdrop-filter: blur(24px)` on `.surface-composer-card` so the model & permission bar underneath maintains a clean `#191919` / `#FAF9F6` canvas background; switched `[data-testid="live-docked-scroll"]` from a fixed `168px+` empty box to content-hugging auto height (`min-height: 48px; max-height: min(220px, 32vh)`), unified `15px / 23px` `400` transcript typography, added Warm-Paper Light parity for `[data-testid="voice-call-controls"]`, and guarded composer `actionsWrap` detection when Voice Mode empties the right action cluster.

### Changed
- **High-contrast, zero-overhead `Usage` quota progress bars in the right Usage Rail (`src/css/10-usage-rail.css`, `src/js/20-usage-rail.js`, `tests/theme-invariants.test.mjs`)**:
  - Upgraded `.cd-q-bar` height from `3px` to `5px` (and header `.cd-minibar` to `28×4px`) with higher-contrast capsule tracks (`--cdr-q-track: rgba(255, 255, 255, 0.14)` Dark / `rgba(20, 20, 19, 0.11)` Light) and a crisp `1px` inset track ring (`--cdr-q-ring`), making full-capacity boundaries effortlessly legible at a glance with `0.00ms` extra CPU/GPU cost (`0` `:has()`, `0` `blur()`, `0` extra DOM nodes).
  - Refined semantic fill & readout contrast (`--cdr-good: #3ECF8E` Dark / `#168A4E` Light, `--cdr-warn: #F5A524` / `#C47608`, `--cdr-bad: #F25555` / `#CC2E30`), removed inner `border-radius: 999px` distortion under low-percentage `scaleX()` transforms for a razor-sharp vertical fill edge inside the rounded pill track, and elevated `.cd-q-lbl` (`500`) and `.cd-q-pct` / `.cd-q-hd-pct` (`600` `tabular-nums`, tinted amber/coral on `warn`/`bad`). Expanded automated verification to **64** `node:test` cases (`322` light-mode rules).

## [1.7.15] - 2026-12-18

Eliminates **Usage quota bar flickering in the right Usage Rail during active streaming (`Status: Generating`)** by enforcing **strictly monotonic RTK Query `fulfilledTimeStamp` guards with O(1) `queries` reference short-circuiting** and upgrading `.cd-rail-inner` + top-bar ring buttons from full `innerHTML` replacement to **section-cached in-place DOM morphing**.

### Fixed
- **Right Usage Rail `Usage` quota bar streaming flicker & stale Redux ping-pong (`src/js/20-usage-rail.js`, `tests/theme-invariants.test.mjs`)**:
  - Fixed a stale-cache ping-pong loop where Redux `store.subscribe` fired on unrelated streaming actions during `Status: Generating` and applied older `modelQuotaApi.queries` entries (`entry.at <= _localQuotaAt`) over fresher direct `retrieveUserQuotaSummary` RPC snapshots, causing `Usage` quota bars to oscillate between stale and live percentages while repeatedly triggering background quota fetches.
  - Added an O(1) `queries === _lastQueriesRef` reference guard inside `subscribeHostStore` so non-quota Redux dispatches exit in nanoseconds with zero object traversal, enforced strict `fulfilledTimeStamp > _localQuotaAt` monotonicity in both `subscribeHostStore` and `refreshQuotaIfNeeded`, excluded `readFailed` query entries, and bucketed `resetTime.seconds` signatures to minute resolution to ignore `±1s` server clock jitter.
  - Replaced full-container `state.inner.innerHTML = html` rebuilds with `patchRailInner` / `morphRailElement` section-cached in-place DOM morphing (and in-place `stroke-dashoffset` updates on `.cd-rail-ring-arc`), keeping `<section data-cd-sec="quota">`, `.cd-q-bar > i`, `.cd-stack > span`, and the `1.6s` pulsing `.cd-dot.cd-live` mounted across streaming token ticks with zero DOM tear-down or `:hover` loss. Expanded automated verification to **62** `node:test` cases.

## [1.7.14] - 2026-12-18

Restores **live Context, Turns/Calls, and Speed telemetry in the right Usage Rail under Antigravity `v2.42.0`** after conversation-switch memory eviction, fixes **Voice Mode / Voice Dictation proxy routing (`language_server` gRPC env inheritance)** and **active red live-pill UI**, preserves **native Windows 11 Taskbar & Start Menu `Antigravity.exe` icons (`electron.app.Antigravity` AUMID)** across shortcut auto-healing, and completes **full Antigravity `v2.42.0` component & RTL adaptation**.

### Fixed
- **Antigravity `v2.42.0` Usage Rail `Context` / `Turns / calls` / `Speed` telemetry & auto-refreshing quota sync (`src/js/20-usage-rail.js`, `tests/theme-invariants.test.mjs`)**:
  - Fixed a regression where Antigravity `v2.42.0`'s new conversation-switch memory eviction disposed previous `agentStateProvider` instances while `providerByCid` returned the stale empty provider on switch-back, causing `Context`, `Turns / calls`, and `Speed` to disappear (`cd-ctx-undefined`). `resolveAgentStateProvider` now resolves directly from the live mounted `[data-testid="conversation-view"]` React Fiber (`hasLivePayload`) before falling back to `providerByCid`.
  - Updated `extractNativeContextFallback` (`readContextSummaryObj`) to read `v2.42.0`'s `useSyncExternalStore` hook state on `[data-testid="context-usage-indicator"]`, subscribed directly to Redux `modelQuotaApi` updates (`readStoreQuotaEntry` / `subscribeHostStore`) so `v2.42.0`'s 5-second auto-refresh and manual account refresh update `Usage` in `0ms`, and hardened `buildHtml` so `cd-ctx-undefined` can never render.
- **Voice Mode & Voice Dictation child-process proxy inheritance + active live-pill UI (`scripts/launch-antigravity.mjs`, `scripts/daemon.mjs`, `src/css/00-base-and-settings.css`, `src/css/50-light-theme.css`, `src/css/60-timeline-and-step-plan.css`, `tests/installer.test.mjs`)**:
  - Synthesized and sanitized `HTTP_PROXY`, `HTTPS_PROXY`, `ALL_PROXY`, and `NO_PROXY` (uppercase + lowercase) from `--proxy-server` / `--proxy-bypass-list`, `launch-profile.json`, launcher scripts, or Windows WinInet system proxy, passing `env: { ...process.env, ...proxyEnv }` into `spawn()` so Go `language_server` gRPC streaming (`StreamAudioTranscription` / Live Voice) routes cleanly behind local proxies instead of hanging on direct connections.
  - Preserved high-contrast white text/icons on active `[data-testid="voice-live-pill"].bg-red-600`, kept `[data-testid="voice-end-button"]` at a crisp `24×24px` (`6px` radius) inside the `32px` live pill, decoupled `[data-testid="voice-error-tip"]` width (`max-width: min(520px, calc(100vw - 32px))`), and styled `[data-testid="voice-picker-use"]` without `backdrop-filter`.
- **Native Windows 11 Taskbar icon & `electron.app.Antigravity` AUMID preservation (`scripts/install.mjs`, `scripts/launch-antigravity.mjs`, `scripts/daemon.mjs`, `tests/installer.test.mjs`)**:
  - Ensured Windows `.lnk` shortcut auto-healing always points `TargetPath` and `IconLocation` directly to `Antigravity.exe` (never wrapping via `cmd.exe`, and automatically restoring `Antigravity.original.lnk` AUMID metadata when healing legacy wrapper shortcuts) so Windows 11 Explorer and Taskbar always display the genuine Antigravity app icon.
- **Status-row `[data-slot-in]` leading-space collapse (`Runningcheck` → `Running check`) (`src/css/30-motion-and-indicators.css`, `src/css/00-base-and-settings.css`)**:
  - Added explicit `white-space: pre !important` on `[data-slot]` and `[data-slot-in]` to compensate for `.whitespace-pre` removal in Antigravity `v2.42.0`'s `compiled_tailwind.css`, preventing leading spaces inside `inline-block` transition slots from collapsing to `0px`.

### Changed
- **Full Antigravity `v2.42.0` Dark & Warm-Paper Light surface parity (`src/css/00-base-and-settings.css`, `src/css/50-light-theme.css`, `src/css/60-timeline-and-step-plan.css`, `tests/theme-invariants.test.mjs`)**:
  - Switched `[data-testid="ask-question-option"]` alignment and `::after` action-glyph offsets to CSS logical properties (`text-align: start`, `margin-inline-start: auto`, `padding-inline-start: 6px`) for native `v2.42.0` RTL (`dir="rtl"`) question & option alignment.
  - Styled `v2.42.0` paused-plugin `[data-testid="customization-needs-review-badge"]`, `[data-testid="plugin-source-caution-modal"]`, `[data-testid="plugin-hooks-caution-list"]`, `[data-testid="inline-permission-card"]` (multi-file upload approval & MCP tool arguments), `[data-testid="settings-account-refresh-button"]`, `[data-testid="voice-mic-warning"]`, and `[data-testid="dictation-native-audio-prompt"]` across Graphite Dark and Warm-Paper Light (`314` light-mode rules). Expanded automated verification to **61** `node:test` cases.

## [1.7.13] - 2026-12-18

Eliminates **double-rasterization stem ghosting and stale mask-cache shimmer flicker** via a **single-layer GPU shimmer architecture with Claude Desktop 1:1 clone remounting and continuous phase handover**, and upgrades **task cards (`step-plan`), selection cards (`ask_question` & `<agent-embed>`), submitted read-only receipts, and message-send feedback** to match Claude Desktop `19.28495.1.0` tactile craft.

### Fixed
- **Zero-ghosting single-rasterization GPU shimmer, clone remount on text mutation, and continuous phase handover (`src/css/30-motion-and-indicators.css`, `src/js/60-status-stages.js`, `tests/theme-invariants.test.mjs`)**:
  - Eliminated dual-layer DirectWrite/Skia stem fringes and split-span kerning offsets by keeping `.shimmer-text-content` at `opacity: 0` purely for layout geometry whenever `[data-cd-shimmer-ready="1"]` is active, while `.cd-shimmer-clone::after` paints **both** resting ink and the moving `120deg` highlight band inside a single `-webkit-mask-clip: text` layer (Dark `#9A9A9A → #EDEDED → #9A9A9A`, Light `#6E6B64 → #B8B3A8 → #6E6B64`), falling back seamlessly when muted, historical, unfocused, or under `prefers-reduced-motion`.
  - Matched Claude Desktop `ShimmerText` by remounting `.cd-shimmer-clone` whenever `data-cd-shimmer-text` mutates (`Thinking` → `Thinking for 1s` → `2s`) while preserving running `::after` WAAPI `startTime` (`readCloneStartTime` / `restoreCloneStartTime`) and per-conversation `--cd-shimmer-delay` (`shimmerClockByCid`), clearing Chromium/Skia's cached text-mask bitmap without sweep-phase jumps.
  - Added synchronous `ensureViewNoAnim` (`data-cd-view-noanim="1"` on `[data-testid="conversation-view"]`) so upstream `TextTransition` never splits status strings into `[data-slot]` blur-rolls, switched `lockShimmerNoAnim` to `finish()` before `cancel()`, and superseded trailing `[data-testid="agent-loading"]` rows (`[data-cd-loading-superseded="1"]`) whenever step-row shimmers take over while unifying compact `30px` (`4px 6px`) status-row geometry.

### Changed
- **Claude Desktop `19.28495.1.0` tactile craft for task cards, selection cards, submitted receipts, and message send (`src/css/60-timeline-and-step-plan.css`, `src/css/40-typography-and-markdown.css`, `src/css/00-base-and-settings.css`, `src/css/50-light-theme.css`, `src/js/10-graphite-core.js`, `src/js/30-layout-fixes.js`, `src/js/70-tooltip-and-observer.js`)**:
  - **Task / Step-Plan Card (`[data-testid="step-plan"]`)**: Added `200ms cubic-bezier(0.165, 0.84, 0.44, 1)` `cd-step-card-in` entrance on live active-turn mount (`data-cd-sp-enter="1"`), `180ms` left-to-right `cd-epitaxy-check-draw` checkmark wipe when a step transitions live to `done` (`data-cd-check-draw="1"`, tracked via `"data-status"` on `rootObserver`), `140ms` label color settle, and `scale(0.995)` `:active` press on clickable paused/pending rows.
  - **Selection Cards (`[data-cd-ask-card="1"]` & `<agent-embed>` `EMBED_ALIGN_REV = "11"`)**: Added `200ms` `cd-dock-card-reveal` (`opacity: 0.32, translateY(4px) → none`) and `.cd-turn-tail-embed[data-cd-tail-enter="1"]` live entrance (suppressed during conversation switch/hydration), `100%` full-width option rows with `60ms` hover + `scale(0.995)` `:active` press, `1px` inset hairline ring on selected options and focused write-in input, inverted high-contrast selected keycaps (`#EFEFEF` / `#191919`), monochrome `推荐` badge (`.cd-ask-rec-pill`), `180ms` checkmark draw, and `scale(0.965)` `:active` press on `Submit` / `Skip` / embed action chips.
  - **Submitted Read-Only Receipt (`[data-cd-ask-receipt="1"]`)**: Styled `[data-testid="ask-question-entry-readonly"]` with a unified `#202020` / `#F4F3EE` Graphite card surface (`12px` radius, hairline header/row dividers, `10px 14px` padding, upgraded `推荐` badge, and `200ms` `data-cd-receipt-enter="1"` promotion settle).
  - **Send Button, Stop Morph & User Bubble Entrance**: Added `pulseComposerSend` (`data-cd-sending="1"`, `scale(0.92)` tactile pulse on both `Enter` and pointer click), `130ms` `cd-stop-btn-in` morph onto `[data-testid="input-cancel-button"]`, and right-anchored `380ms cubic-bezier(0.34, 1.3, 0.64, 1)` `cd-bubble-enter` (`0% → 38%` opacity ramp + `scale(0.92) translateY(6px)`). Expanded automated regression coverage to **59** `node:test` cases.

## [1.7.12] - 2026-12-17

Eliminates **double-track / ghosted thinking shimmer** during the first thinking tick, per-second timer updates, and truncated status rows: synchronizes `.cd-shimmer-clone` in the `MutationObserver` microtask before browser paint (0-frame lag), excludes hidden `[data-slot-out]` text and cancels native WAAPI slot animations on mount/reconciliation, hands over `cd-instant-loading` before mounting the native indicator, and aligns `.cd-shimmer-clone` ellipsis truncation pixel-for-pixel with `.shimmer-text-content`.

### Fixed
- **First-thinking & per-second double-track shimmer ghosting (`src/js/60-status-stages.js`, `src/js/70-tooltip-and-observer.js`, `src/css/30-motion-and-indicators.css`, `tests/theme-invariants.test.mjs`)**:
  - Added `readVisibleNodeText` to exclude `[data-slot-out]`, `[aria-hidden="true"]`, and `.cd-shimmer-clone` subtrees when syncing `.cd-shimmer-clone`, preventing concatenated dual-track text (e.g., `"Thinking for 12s"` sweeping over `"Thinking for 2s"`) whenever native slot transitions fire on the first tick or after React `className` reconciliation.
  - Added `lockShimmerNoAnim` and `_bus.syncShimmerImmediate` invoked synchronously inside `rootObserver` (before browser paint) on `characterData`, `class`, inner `<span>` `childList` mutations, and newly mounted `.animate-shimmer-text` nodes — locking `.no-animations` before `useEffect` ticks, cancelling any residual `[data-slot]` WAAPI animations (`slotAnims === 0`), and eliminating both 1-frame tick lag and up to 280ms stale clone drift while keeping `mutationObservers === 1` and `setIntervals === 1`.
  - Moved `retireInstantLoading` (dot handover snapshot + removal) ahead of native indicator tracking and into the synchronous microtask path so `cd-instant-loading` and native thinking rows never overlap for even a single frame; hardened duplicate-host muting and stray `.cd-shimmer-clone` pruning.
  - Switched `.cd-shimmer-clone` from `overflow: clip` to `overflow: hidden; text-overflow: ellipsis` so truncated long status rows match `.shimmer-text-content` with zero trailing-character ghosting over `…`, and added immediate CSS hiding for `:not(.animate-shimmer-text) > .cd-shimmer-clone` plus static width/opacity locks on `[data-slot]` / `[data-slot-in]`. Expanded automated regression coverage to **57** `node:test` cases.

## [1.7.11] - 2026-12-17

Delivers full **Google Antigravity `v2.42.0` compatibility**: updates the `media-modal` image lightbox bridge to synchronize with `v2.42.0`'s internal `useRef` zoom mirror (`NH`/`DAb` screen-pixel pan math) while passing through native trackpad pinch-to-zoom and zoomed two-finger panning cleanly, refines the **new partitioned Settings modal** (`Preferences` / `Agent` / `System`, un-squishing `Account` and hardening Appearance row pruning), and unifies Graphite Dark & Warm-Paper Light surfaces across `v2.42.0`'s **interactive chat automation cards, side-panel media preview toolbar, voice dictation error tip, and multi-file upload approval list**.

### Fixed
- **Antigravity `v2.42.0` `media-modal` lightbox ref desync, screen-pixel pan math, and native trackpad gesture coexistence (`src/js/30-layout-fixes.js`, `tests/theme-invariants.test.mjs`)**:
  - Updated `findMediaModalZoomHook` to detect `v2.42.0` zoom state (`typeof ms.animated === "boolean"`) and capture sibling `useRef` state mirrors (`applyModalZoomState` / `readModalLiveState`), fixing broken drag-to-pan, double-click reset, and keyboard zoom after click or mouse-wheel magnification while staying backwards-compatible with `v2.41.x`.
  - Implemented `v2.42.0`'s screen-pixel focal-point math (`computeV242NextState`) and viewport clamping (`clampModalPanAxis`) for `0.0px` click-anchor drift, and updated `onModalWheelCapture` to pass through `ctrlKey`/`metaKey` trackpad pinch-to-zoom and zoomed two-finger panning (`deltaX !== 0` or fine trackpad scroll) directly to `v2.42.0` while preserving modifier-free desktop mouse-wheel zoom and multi-stage single-click zoom.
- **Partitioned `v2.42.0` Settings modal layout, `Account` item height, and Appearance row pruning (`src/js/10-graphite-core.js`, `src/css/00-base-and-settings.css`, `src/css/50-light-theme.css`)**:
  - Excluded `[data-testid="settings-nav-item-Account"]` from the `32px` nav-item height lock (`min-height: 44px; height: auto`), switched nav items to `0ms` transitions, styled the new `Preferences` / `Agent` / `System` sidebar `h2` headers in both Dark and Warm-Paper Light themes, and added an active-Appearance fallback in `tagSettingsRows` so non-effective font/contrast/preview rows still hide cleanly even when the seasonal-touches anchor is absent (without touching `General`, `Voice`, or `Permissions`).

### Changed
- **Graphite Dark & Light surface unification for `v2.42.0` components (`src/css/00-base-and-settings.css`, `src/css/50-light-theme.css`, `tests/theme-invariants.test.mjs`)**:
  - Styled `[data-testid="chat-automation-card"]` (with monochrome `[data-testid="chat-automation-card-enable"]` CTA), `[data-testid="remote-automation-chat-card"]`, `[data-testid="media-viewport-toolbar"]`, and `[data-testid="voice-error-tip"]` with opaque matte Dark (`#191919`/`#202020`/`#242424`) and Warm-Paper Light (`#FAF9F6`/`#FFFFFF`) surfaces and zero backdrop blur; stripped offscreen `mask-image` from scrollable `ul[data-scroll-overflow]` multi-file upload approval lists. Expanded automated test coverage to **56** `node:test` cases.

## [1.7.10] - 2026-12-17

Delivers full **Google Antigravity `v2.41.1` / `v2.41.2` shell alignment** (locking all 5 top-bar tracks and 15 window/toolbar controls onto a single `44px` axis at `cy = 22.0px` with `0.0px` variance while preserving scrollable long-option hover cards), upgrades **thinking-status text shimmer to a pure GPU compositor architecture** (`-webkit-mask-clip: text` + `translate3d`, cutting marginal shimmer main-thread cost by **94%** at 240Hz with zero extra observers), and **refreshes the flagship README showcase (`docs/compare.png`, `docs/banner.png`) and engineering docs** to match `v1.7.10`.

### Changed
- **Pure GPU compositor-only thinking shimmer (`src/css/30-motion-and-indicators.css`, `src/js/60-status-stages.js`, `src/js/70-tooltip-and-observer.js`)**:
  - Replaced main-thread `background-position` shimmer (`cd-shimmer-ltr-soft`, which triggered `606` Blink `UpdateLayoutTree` recalculations / `~190ms` marginal CPU per `2.5s` on 240Hz displays) with static base prose on `.shimmer-text-content`, an exact-geometry overlay `.cd-shimmer-clone` masked with `-webkit-mask-clip: text` (`inset: 0`, `overflow: clip`, `0.00px` overlap), and a `::after` `120deg` highlight band swept exclusively on the GPU compositor via `transform: translate3d(-62.5%, 0, 0) -> translate3d(-12.5%, 0, 0)` (`cd-shimmer-band`, `#F2F2F0` dark / `#C6C0B4` light, hidden and paused when inactive, muted, unfocused, or under `prefers-reduced-motion`).
  - Added `readShimmerText` / `syncShimmerClone` and `_bus.observeShimmerText` reusing the existing single `rootObserver` for scoped `characterData` sync on the one active shimmer host (keeping `mutationObservers === 1` and `setIntervals === 1`), cutting marginal shimmer main-thread style recalc cost by **94%** (`~190ms -> ~11ms` per `2.5s` in live CDP `StyleRecalcInvalidationTracking`).
- **Flagship `v1.7.10` visuals & refreshed documentation (`docs/compare.png`, `docs/banner.png`, `README.md`, `README.zh-CN.md`, `docs/PERFORMANCE.md`, `docs/DESIGN.md`, `docs/ARCHITECTURE.md`)**:
  - Replaced the legacy `v1.1.0` comparison showcase and `v1.4.0` banner with high-resolution `v1.7.10` artwork (`3200×1400` side-by-side comparison and `2560×1280` pure `#000000` obsidian hero banner) depicting the single-row `44px` bar, `/compact` inline receipt, pure GPU shimmer, wave `New` divider, 3-state step plan, and right-side usage & quota rail; synced all measured `lint`, `bench.mjs`, and 55-test figures across English and Chinese docs.

### Fixed
- **Antigravity `v2.41.1` / `v2.41.2` top-bar vertical misalignment & scrollable hover-card clipping (`src/css/80-titlebar-and-calibration.css`, `src/css/00-base-and-settings.css`, `tests/theme-invariants.test.mjs`)**:
  - Zeroed `v2.41.2`'s mismatched `--titlebar-row-top-padding` / `--strip-top-padding` offsets across all five shell tracks (`.agy-inset-shell`, `[data-main-content-header]`, `[data-tiling-pane="top"] [data-testid="pane-title-bar"]`, `[data-side-panel-strip]`, `[data-testid="custom-window-controls"]` buttons, and `.agy-inset-shell > .absolute.right-0.z-50 > [data-testid="window-controls-reserve"]`) so every control and inner SVG aligns onto `height: 44px` (`cy = 22.0px`, `±0.0px` across all 15 controls).
  - Split `[data-hover-card-popup]` overflow handling into `:not(.overflow-y-auto)` vs `.overflow-y-auto` (`overflow-x: hidden; overflow-y: auto`) so `v2.41.1`'s scrollable `ask-question-option-hover-card` previews never clip in shorter windows; expanded automated regression coverage to **55** `node:test` cases (CI running across `ubuntu-latest`, `macos-15-intel`, and `windows-latest`).

## [1.7.9] - 2026-12-17

Adds an **inline 5-locale `/compact` running & completion status receipt** directly beneath `/compact` user bubbles (bridging upstream's silent `0–5s` compaction window and zero-feedback completion state) and lights up the **right-rail green `Compacted` badge** when `v2.41.0` returns immediate server-side `estimatedAfterCompaction` counts.

### Added
- **Inline 5-locale `/compact` running & completion receipt (`src/js/30-layout-fixes.js`, `src/js/70-tooltip-and-observer.js`, `src/css/60-timeline-and-step-plan.css`)**:
  - Added `syncCompactReceipts` and `readMentionCmd` (supporting both `<bdi class="context-scope-mention">` slash pills with embedded SVG icons and plain `/compact` text without requiring `.scroll-mt-4` turn classes): immediately displays a localized `Compacting context…` / `正在压缩上下文…` pulse row during upstream's suppressed `0–5s` `sBd()` window (yielding automatically if native `Compacting` appears after 5 seconds), and transitions in `0ms` to a crisp `✓ Context compacted` / `✓ 上下文已压缩` receipt (`15px / 22px`, `min-height: 30px`, `padding: 4px 6px`, aligned flush-left with `Worked for Xs` across Dark and Warm-Paper Light themes, with automatic animation pause when the window is unfocused).

### Fixed
- **Right-rail `Compacted` badge & exact percentage display on server-updated `estimatedAfterCompaction` (`src/js/20-usage-rail.js`, `tests/theme-invariants.test.mjs`)**:
  - Updated `d.compacted` to stay active when `contextWindowUsage.estimatedAfterCompaction` or unconsumed `compactedAtStepIndices` are present prior to the next model turn, while scoping the `~` approximation prefix strictly to `d.approxCompacted` so server-updated post-compaction usage (`91k / 512k`) renders cleanly as `Compacted 18%` / `已压缩 18%` and clears automatically after the next reply. Automated test suite expanded to 54 `node:test` cases.

## [1.7.8] - 2026-12-17

Adds **cursor-anchored multi-stage click-to-zoom, modifier-free mouse-wheel zooming (up to `600%`), and `100%` `zoom-in` cursor affordance** inside the `media-modal` image lightbox, eliminates **cross-conversation `agentStateProvider` cache bleed** when switching threads on a reused `conversation-view` container, delivers **instant `0ms` post-`/compact` Context bar refresh with a 5-locale `Compacted` badge** before the next reply arrives, and expands **arrow/comparison multi-currency code-span backslash sanitization**.

### Added
- **Multi-stage click-to-zoom, modifier-free cursor-anchored wheel zoom, and `zoom-in` affordance in `media-modal` (`src/js/30-layout-fixes.js`, `src/css/00-base-and-settings.css`)**:
  - Added `cursor: zoom-in` on `[data-testid="media-modal-image"]` at `100%` fit scale and implemented `stepModalImageZoom` (cleanly distinguishing drag-to-pan from stationary clicks and deduplicating fast double-clicks): standard images toggle `100% ↔ 200%` anchored directly at the clicked point, while wide multi-panel stitched images automatically unlock `100% → 200% → native-pixel detail (300%–450%) → 100%` three-stage click zooming.
  - Added `onModalWheelCapture` so plain mouse-wheel / trackpad scrolling zooms smoothly from `50%` to `600%` without requiring `Ctrl`/`Cmd`, maintaining `0.0px` focal drift under the pointer while keeping the native `- / % / +` toolbar and grab-panning fully synchronized.
- **Instant `0ms` post-`/compact` Context bar drop & 5-locale `Compacted` indicator (`src/js/20-usage-rail.js`)**:
  - Detects completed non-`intentOnly` `checkpoint` compaction steps immediately—before upstream recalculates `contextWindowUsage` on the next model call—dropping both the right-rail Context meter and top-right toolbar ring to the post-compaction estimate with a localized `Compacted` / `已压缩` badge (`en`, `zh-CN`, `zh-TW`, `ja`, `ko`) and seamlessly transitioning to exact server counts on the following reply.

### Fixed
- **Cross-conversation usage-rail stale state on reused `conversation-view` DOM containers (`src/js/20-usage-rail.js`, `src/js/30-layout-fixes.js`, `tests/theme-invariants.test.mjs`)**:
  - Replaced DOM-keyed `WeakMap` provider caching with `conversationId`-verified `providerByCid` lookup, prioritized always-mounted `autoscroll-viewport` (17 Fiber hops) and `agent-input-box` anchors for `0ms` first-turn subscription, and triggered `_bus.railKick()` synchronously on thread-switch reveal so `Turns / calls` and `Context` never retain metrics from a previously viewed conversation.
- **Multi-amount arrow & comparison escaped currency spans (`src/js/30-layout-fixes.js`)**:
  - Extended `ESCAPED_CURRENCY_CODE_RE` separators (`→`, `←`, `↔`, `⇒`, `->`, `=>`, `+`, `±`, `vs`) to clean literal backslashes from multi-price comparison spans while leaving shell/awk/regex code untouched, expanding automated regression coverage to 53 `node:test` cases.

## [1.7.7] - 2026-12-16

Unifies **zero-jump `15px / 30px` thinking & collapsible tool-status rows** (neutralizing `v2.41.0`'s 1-second digit-reel slot jump and multi-row shimmer clutter), enforces **bidirectional `0ms` custom write-in mutual exclusion & monochrome/blue action tokens** on `ask_question` cards, calibrates **multi-tier optical variable font weights with monospace axis isolation** across Dark and Warm-Paper Light themes, upgrades **Markdown table zoom modals, voice dictation pills, multi-question custom header prefixing, and mobile-web dual-protocol cards**, and switches left-sidebar thread selection to **`0ms` synchronous `pointerdown` activation**.

### Added
- **Multi-question custom write-in header prefixing, currency code-span sanitizer, and mobile-web dual-protocol card bridge (`src/js/30-layout-fixes.js`, `prompts/GEMINI.md`, `prompts/GEMINI.en.md`)**:
  - Added `resolveQuestionHeaderPrefix` in `cd-embed-lifecycle-v1` (`EMBED_ALIGN_REV = "10"`) so custom write-in submissions inside multi-question decision/patrol cards automatically prepend the owning question's numbered subject header (`1. <Title>:\nCustom: <text>`), matching preset option blocks cleanly.
  - Added `sanitizeEscapedCurrencyCodes` (with full hot-reload restoration in `onClean`) to strip literal backslashes from erroneously backticked `\$100` currency spans inside rendered Markdown, and added `_cdFallback: true` capture interception so dual-protocol `<agent-embed>` cards work seamlessly on both Desktop Graphite (`cd-fill-composer`) and mobile web `antigravity.google.com` (`PROMPT`).

### Changed
- **Optical variable-weight typography hierarchy, integer-pixel column centering, and Dark/Light accent token unification (`src/css/00-base-and-settings.css`, `src/css/40-typography-and-markdown.css`, `src/css/50-light-theme.css`, `src/css/70-composer-pill-and-home.css`, `src/css/80-titlebar-and-calibration.css`, `src/js/10-graphite-core.js`)**:
  - Locked integer-pixel conversation column centering (`data-cd-odd-w`), grayscale subpixel-clean antialiasing, borderless `#252525` / `#F0EEE7` user bubbles (`15px / 22px`, plus `data-cd-sole-pill="1"` single-capsule alignment for `/compact` slash messages), and multi-tier dark variable-font weights (`"wght" 380` prose/bubbles/composer/status, `"wght" 420` sidebar/controls, `"wght" 450` project headers, `"wght" 500` medium titles, `"wght" 550` bold/headings) while isolating `code` / `pre` / `kbd` / `samp` with `font-variation-settings: normal` so variable monospace fonts never inherit thinned prose weights.
  - Unified semantic accent roles across Dark and Warm-Paper Light (`#FAF9F6`) themes: reserved terracotta strictly for the active status mark, send button, and unread divider; aligned `::selection` (`rgba(37, 125, 224, 0.35)` / `0.20`), borderless soft-fill inline `code` (`rgba(255, 255, 255, 0.08)` / `rgba(20, 20, 19, 0.06)`), inline links (`#6AABF1` / `#1B64BE` without gray `file://` boxes), `[role="switch"]` toggles, unread dots, `@mention` focus rings, `#FFFFFF` / `#191919` input carets, and `#32D74B` / `#FF4D6A` diff counters; upgraded left-sidebar conversation clicks to `0ms` synchronous `pointerdown` activation (`800ms` duplicate-click guard).
  - Refined the floating Markdown table action pill (`.md-table-host > .sticky`) and expanded table modal (`[data-testid="markdown-table-modal"]`) with solid elevated headers, sticky column titles, and crisp icon buttons across Dark and Light modes.

### Fixed
- **1-second `Thinking for Xs` digit jump, status-row font shrinkage, and duplicate active turn animations (`src/js/60-status-stages.js`, `src/css/30-motion-and-indicators.css`, `src/css/60-timeline-and-step-plan.css`)**:
  - Attached `.no-animations` onto active `.animate-shimmer-text` nodes to engage upstream `v2.41.0`'s zero-allocation fast-path (stopping per-second `[data-slot]` digit splitting, vertical rolling, and bright-white second overrides), stripped elapsed timers in `normalizeMorphKey`, removed `translateY(3px)` from `cd-status-morph-a/b`, unified all thinking, active tool-progress, and settled collapsible rows to `15px / 22px` (`min-height: 30px`, `padding: 4px 6px`, `14px` elapsed timer), added a `380ms` `gapHoldByCid` anti-flicker hold between steps, and muted upper settled rows via `syncTurnShimmerExclusivity` so at most one active indicator animates at the bottom of a turn.
- **`ask_question` custom write-in stale preset highlight, card elevation, and voice dictation pill contrast (`src/js/30-layout-fixes.js`, `src/css/60-timeline-and-step-plan.css`, `src/css/00-base-and-settings.css`, `tests/theme-invariants.test.mjs`)**:
  - Added capture-phase `input` / `focusin` / `pointerdown` / `click` synchronization and `data-cd-writein-active="1"` bidirectional `0ms` mutual exclusion so typing or focusing `[data-testid="ask-question-writein"]` immediately extinguishes preset option highlights and checkmarks (and clicking back onto any preset option immediately clears write-in selection); elevated the card shell to `#242424` / `#FFFFFF` (`14px` radius, zero divider lines), upgraded `(Recommended)` / `（推荐）` prefixes into blue `.cd-ask-rec-pill` micro-badges, switched `Submit ↵` to monochrome `#EFEFEF` / `#191919`, preserved active red `bg-red-600` recording state on `[data-testid="voice-live-pill"]`, and expanded automated coverage to 51 `node:test` cases.

## [1.7.6] - 2026-12-15

Delivers full **Google Antigravity `v2.41.0` (`2.41.1`) compatibility**, hardens the standalone loopback CDP runtime with **automatic post-update `.lnk` shortcut & `--updated` boot auto-healing** plus a cross-platform **`scripts/launch-antigravity.mjs` (`--restart`)** launcher (without touching `app.asar`), and neutralizes a newly introduced **`v2.41.0` `.md-bubble-trim` chained `:last-child > :last-child` Blink invalidation bomb** (`sidebar` `15.9ms → 0.1ms`, `mainContent` `16.5ms → 0.2ms`).

### Added
- **Post-update auto-healing daemon & seamless `--restart` launcher (`scripts/daemon.mjs`, `scripts/launch-antigravity.mjs`, `scripts/install.mjs`, `scripts/lint.mjs`, `tests/installer.test.mjs`)**:
  - When Antigravity's in-app updater (`autoUpdater.quitAndInstall`) relaunches `"Antigravity.exe" --updated` without `--remote-debugging-port=0` and overwrites Windows `.lnk` shortcuts, `daemon.mjs` (strictly while disconnected; `0` overhead while connected) now detects `.lnk` `mtime` changes via `fs.statSync` to immediately re-patch Start Menu / Desktop / Taskbar shortcuts, records allowlisted `--proxy-*` flags and executable paths to `~/.gemini/antigravity/graphite/launch-profile.json`, and seamlessly relaunches fresh `< 25s` `--updated` startup instances with loopback CDP and preserved proxy flags (excluding `--type=`, `--crashpad-handler`, and `sidecar_sdk` Node processes, and never interrupting working sessions `>= 25s`).
  - Added `scripts/launch-antigravity.mjs` (`--restart`, `--force-restart`, `--dry-run`, copied into `~/.gemini/antigravity/graphite/` alongside `Restart-Antigravity-Graphite.cmd` on Windows) for one-command loopback relaunch and live injection verification.

### Changed
- **Antigravity `v2.41.0` (`2.41.1`) UI & component adaptation (`src/css/00-base-and-settings.css`, `src/css/40-typography-and-markdown.css`, `src/css/50-light-theme.css`, `src/css/80-titlebar-and-calibration.css`, `src/js/20-usage-rail.js`, `src/js/30-layout-fixes.js`, `src/js/70-tooltip-and-observer.js`)**:
  - Adapted the new multi-card Overview overlay (`.animate-overview-panel[data-cards-overlay="true"]` + `overview-panel-row-browser` built-in browser launcher) so the outer wrapper stays transparent without double-framing while inner cards render in Graphite matte `#191919`/`#FFFFFF` surfaces and auto-fold the right usage rail in `0ms`.
  - Styled the new inline widget `"Add to chat"` selection pill (`.agy-selection-pill`, `html-selection-add-to-chat`, `pane-selection-add-to-chat`) with zero glass blur, unified `button.agy-send-button` and `button.agy-stop-button` across `v2.41.0` floating review / side-question / subagent composers, calibrated `padding-top: 0` + `no-drag` on the `43px` New Conversation top-right `toggle-aux-sidebar` cluster, styled `ask-question-option-hover-card` & plan/quota refresh buttons, and preserved natural height flow for inline `[data-testid="mcp-tool-step"]` MCP Apps.

### Fixed
- **Antigravity `v2.41.0` `.md-bubble-trim` `16ms` Blink universal `:last-child` subtree invalidation (`src/js/10-graphite-core.js`, `tests/theme-invariants.test.mjs`)**:
  - Rewrote `v2.41.0`'s chained ancestor `:first-child >` / `:last-child >` selectors inside `@layer utilities` (`.md-bubble-trim [data-markdown-root] > pre:last-child > :last-child` etc.) into subject-only `:first-child` / `:last-child` selectors at startup, eliminating Blink's `universal_sibling_invalidation_set` subtree invalidation and cutting live `v2.41.0` DOM insertion latency from `15.9ms` (`sidebar`) / `16.5ms` (`mainContent`) down to `0.1ms` / `0.2ms` (`159x` / `82x` faster, all 7 `bench.mjs` zones `0.0–0.7ms`).

## [1.7.5] - 2026-12-14

Root-causes and eliminates the remaining **`717px × 24px` `#121212` collapsed `<agent-embed>` bar** under React reconciliation, background tab wakeups, and multi-turn patrol streams (`--cd-embed-h` CSS custom-property height authority + `body.dark { color-scheme: dark }` parity + legacy cleanup draining in `daemon.mjs`), and restores **two-way Lexical composer editing (`Ctrl+A` clear, single-item delete, and instant card re-selection)** across Antigravity `2.40.0` batch decision cards.

### Fixed
- **React re-render `height: 24px` resets, `body.dark` `#121212` cross-scheme backdrop, and premature ready-flag exposure (`src/css/00-base-and-settings.css`, `src/css/40-typography-and-markdown.css`, `src/js/30-layout-fixes.js`, `scripts/daemon.mjs`, `tests/theme-invariants.test.mjs`)**:
  - Replaced premature pre-measurement `data-cd-embed-ready="1"` toggling and overwrite-prone inline `frame.style.height` writes with a dedicated parent-owned `--cd-embed-h` CSS custom property (`[data-cd-embed-sized="1"][data-cd-embed-ready="1"] iframe { height: var(--cd-embed-h) !important; }`) fed by dedicated `cd-embed-size` / `cd-embed-ping-size` messages (with 8-char FNV-1a `sig` fallback, `IntersectionObserver` viewport wakeup, and direct `contentDocument` measurement fallback), ensuring React's inline `style={{ height: 24 }}` re-renders can never crush a live card back to `24px`.
  - Locked `body.dark { color-scheme: dark !important; }` in `40-typography-and-markdown.css` alongside universal `iframe` `color-scheme` inheritance so Blink never paints an opaque `#121212` (`rgb(18, 18, 18)`) canvas when `<html>` lacks `color-scheme: dark`, guarded `d.hasFollowingTurn` with `!isDecisionCardDom()` so persistent patrol decision cards survive subsequent turns, unified `EMBED_ALIGN_REV` across style injection and `srcdoc` patch guards, and updated `daemon.mjs` to drain legacy `window.__ag_cleanup_fns` listeners/intervals on hot-inject.
- **Lexical composer `Ctrl+A` clear resurrection, single-item deletion desync, and blocked re-selection on batch decision cards (`src/js/30-layout-fixes.js`, `tests/theme-invariants.test.mjs`)**:
  - Hooked Lexical's native `ed.registerUpdateListener` (`0ms` zero-throttle flush on deletions) in `bindCardDraftEditTracker` and added `wRoot.selectEnd()` (removing `skip-dom-selection`) inside `mutateLexicalViaUpdate`: pressing `Ctrl+A` + `Backspace`/`Delete` or `Ctrl+X` inside the composer (which Lexical handles via `editor.update()` without dispatching DOM `input` events) now immediately clears `cardComposerDraftsByCid` / `composerCardSlotsByCid` and records `_cdUserClearedDraftCid`, preventing `maybeRestoreCardDraftForView` from resurrecting deleted drafts when `[data-testid="send-button"]` swaps back to `[data-testid="voice-start-button"]`.
  - Extended `cd-embed-lifecycle-v1` (`EMBED_ALIGN_REV = "9"`) to resolve `data-header` + `data-val` batch cards (`getBoxHeader` / `getOptPrompt`) and take over option clicks, `#recAll` bulk-recommend actions (`mode: "fill-batch-slots"` across independent `sc0..scN` slots), and per-card `.custom-row` inputs in capture phase so the live Lexical composer remains the single source of truth—deleting one item in the composer un-highlights only that option in `0ms`, clearing all items un-highlights the entire card, and clicking any previously deleted or active option immediately re-selects cleanly.

## [1.7.4] - 2026-12-13

Permanently eliminates the **`24px` `#121212` black bar** on live-streamed and background-scheduled `<agent-embed>` cards whose `srcdoc` attribute arrives asynchronously after initial `<iframe>` mount: fixes upward `closest('[data-testid="agent-embed"]')` resolution on `<iframe>` `srcdoc` mutations, adds pre-hydration `0px` shielding (`data-cd-embed-ready="1"`), extends automatic `:root { color-scheme }` and `RESIZE` synchronization to passive display widgets (`patchPassiveFrameSrcdoc`), and supports empty-string (`text: ""`) toggle-off signals (`__CLEAR_SUBGROUP__`).

### Fixed
- **Asynchronously hydrated `srcdoc` `<agent-embed>` cards crushed into a `24px` `#121212` black strip (`src/css/00-base-and-settings.css`, `src/js/30-layout-fixes.js`, `src/js/70-tooltip-and-observer.js`, `tests/theme-invariants.test.mjs`)**:
  - When Antigravity mounts an `<agent-embed>` with an initially empty `height: 24px` `<iframe>` and writes `srcdoc` asynchronously after reading the local HTML file from disk, `rootObserver` (`attr === "srcdoc"`) previously passed the `<iframe data-testid="agent-embed-iframe">` element to `evalEmbeds`, which checked only whether the root itself had `data-testid="agent-embed"` and queried `iframe.querySelectorAll(...)` (`0` matches), leaving the subdocument unpatched without `:root { color-scheme: dark }` (triggering Blink's `#121212` cross-scheme backdrop) or `RESIZE` height reporting. Both `70-tooltip-and-observer.js` and `evalEmbeds` now resolve `closest('[data-testid="agent-embed"]')` upward and bind `load` listeners prior to empty-`srcdoc` early exits.
  - Added pre-ready `0px` shielding (`[data-testid="agent-embed"]:not([data-cd-embed-ready="1"]) iframe[data-testid="agent-embed-iframe"]:not([src])`) so disk-read latency never flashes an unpatched `24px` box, and added `patchPassiveFrameSrcdoc` (`cd-embed-scheme-v1` + `cd-embed-resize-v1`) so non-action read-only `<agent-embed>` widgets also inherit host `color-scheme` parity and auto-height reporting.
- **Empty-string `text: ""` toggle-off messages ignored on decision cards (`src/js/30-layout-fixes.js`)**:
  - Updated `onEmbedFillMessage` and `computeMultiCardComposerFill` (`__CLEAR_SUBGROUP__`) so cards that dispatch `{ type: "cd-fill-composer", text: "", replace: true }` when re-clicking an active option cleanly remove that question's block from the composer.

## [1.7.3] - 2026-12-13

Eliminates the **stuck `Thinking` (`[data-cd-instant-loading]`) status row beneath completed turns (`just now`)** after zero-tool fast completions (such as selecting a `"no changes / keep current state"` option on an `ask_question` card) by pairing completed-turn toolbar & settled-idle composer vetoes with a sidebar-spinner wakeup bridge and an on-demand self-healing watchdog (zero idle timer overhead).

### Fixed
- **Stuck `Thinking` placeholder row lingering below `just now` after fast zero-tool turn completion (`src/js/60-status-stages.js`, `src/js/10-graphite-core.js`, `src/js/70-tooltip-and-observer.js`, `tests/theme-invariants.test.mjs`)**:
  - Added `isLatestTurnCompleted` (`[data-testid="cascade-system-message-toolbar"]` / `fieldset[aria-label="Response actions"]`) and `hasSettledIdleComposer` guards in `60-status-stages.js` so a lagging left-sidebar `status-loading-spinner` can never re-mount or retain `[data-cd-instant-loading]` once the active turn has rendered its completion toolbar and the composer has returned to its idle send/voice state; granted single-chunk `agent-response` mounts a `1500ms` streaming grace window and armed a `600ms` self-clearing watchdog strictly while `[data-cd-instant-loading]` is mounted (`0` timers while idle).
  - Bridged sidebar spinner transitions in `syncSidebarSpinRows` (`10-graphite-core.js`) to `_bus.statusKick` (closing the `zone & 2` early-`continue` observer gap when a sidebar spinner unmounts after the composer stop button) and added `cascade-system-message-toolbar`, `ask-question-entry-readonly`, `voice-start-button`, `send-button-loading`, and `send-button-pending` to `70-tooltip-and-observer.js` status triggers, expanding automated regression coverage to 46 `node:test` cases.

## [1.7.2] - 2026-12-13

Hardens `<agent-embed>` interactive action cards with **universal `postMessage` action-protocol compatibility** (so card clicks execute reliably across non-standard LLM message types, reverse hide-before-action dispatch order, and scriptless `data-prompt` chips), automatically injects a **native Graphite `"Other"` (`其他`) custom write-in row** into every sub-question of multi-section decision/patrol cards alongside a header **`↺ Reset` (`↺ 清空已选`)** control, and fixes **1-click toggle-off / undo (`× Undo` / `× 退回`)** even after the user edits filled text or deletes blank lines inside the composer.

### Added
- **Per-question `"Other"` custom write-in inputs & header reset for decision/patrol cards (`src/js/30-layout-fixes.js`, `prompts/GEMINI.md`, `prompts/GEMINI.en.md`, `tests/theme-invariants.test.mjs`)**:
  - Added `upgradeDecisionCustomInputs` (`data-cd-align-rev="7"`, upgrading already-mounted cards live in place on hot-reload): automatically appends a Graphite-styled `.cd-cust-row` (`Other` / `其他` badge + inline text input + `Fill` / `填入` button) to every sub-question (and single-question decision card) lacking a custom input, inheriting the sub-question's canonical subject header so custom write-in decisions coexist cleanly alongside preset options (`2A`, `3A`, `4A`); reveals a `.cd-clear-sel-btn` (`↺ Reset` / `↺ 清空已选`) button in the card header whenever at least one option is active and suppresses inner iframe scrollbars.

### Fixed
- **Action-card clicks hiding the card without executing under variant `postMessage` types or reverse hide-then-send ordering (`src/js/30-layout-fixes.js`, `prompts/GEMINI*.md`)**:
  - Generalized `onEmbedFillMessage` with `EMBED_ACTION_TYPE_RE` and payload-shape fallback (`cd-turn-action`, `cd-action`, `cd-embed-action`, `cd-next-step`, `cd-run-task`, etc.), cached `contentWindow -> iframe` ownership in `knownEmbedFramesByWin` (`WeakMap`) with a `380ms` deferred `.cd-turn-tail-embed` DOM teardown so reverse-order `cd-embed-visibility` + action messages never drop their source window reference, and added a `65ms` capture-phase `data-prompt` / `data-chip-prompt` fallback for buttons without working inline handlers.
- **Selected decisions unable to toggle off / undo after editing composer text or collapsing blank lines (`src/js/30-layout-fixes.js`)**:
  - Added `extractPromptSubjectLead`, sub-question-scoped `groupCandidates`, and lead-anchored span resolution in `locateSlotBlockInText` (`MULTI_DECISION_BOUNDARY_RE` + sibling slot header clamping): hovering any active `✓ Filled` (`✓ 已填入`) option reveals `× Undo` (`× 退回`), and clicking it cleanly removes only that question's block from the composer (even if characters were edited, blank lines between items were deleted, or memory slots were unseeded across a hot-reload), clearing the composer completely when the last decision is undone, syncing manual composer deletions back to card badges in real time, and anchoring status-badge regexes (`^...$`) so option titles containing words like `退回` / `Undo` are never overwritten.

## [1.7.1] - 2026-12-13

Docks turn-end wrap-up and suggested-task cards cleanly into a **full-width turn-tail slot directly below `changed-files-card`** (eliminating the `16px` horizontal inset inside `px-2` prose containers and the inverted above-diff placement), adds **automatic post-answer `recap` deduplication (`afterAnswer`)** so cards never repeat a summary just stated in prose, and hardens **`0ms` instant auto-dismiss** for both suggested-task and wrap-up cards the moment the user submits a new prompt without selecting an option.

### Changed
- **React-safe full-width turn-tail card docking & post-answer `recap` deduplication (`src/css/00-base-and-settings.css`, `src/js/30-layout-fixes.js`, `prompts/GEMINI.md`, `prompts/GEMINI.en.md`)**:
  - Mounts active turn-end suggestion cards inside a plugin-owned `.cd-turn-tail-slot` (`order: 99`) directly below `[data-testid="turn-cards-container"]` and above the turn action bar while keeping React's original `[data-testid="agent-embed"]` node and `srcdoc` untouched in place (zero React `removeChild` unmount errors, zero streaming `srcdoc` reload thrashing, and zero historical tail-iframe allocation), aligning the card border `0.0px` flush with `changed-files-card` across dark and light themes.
  - Added `detectPrecedingProse` (`data-cd-after-answer="1"`): when assistant prose precedes a wrap-up card in the same turn, redundant secondary `recap` paragraphs and empty header wrappers collapse automatically so the primary question pairs directly with the top-right `28×28` `×` dismiss button in a compact two-row layout (preserving `recap` whenever no prose precedes the card).

### Fixed
- **Suggested-task card lingering for one extra turn & `0ms` send-press auto-dismiss (`src/js/10-graphite-core.js`, `src/js/30-layout-fixes.js`, `tests/theme-invariants.test.mjs`)**:
  - Unified `hasProposedTasksHtml` with `isTurnWrapUpOnlyHtml` so any following user message (`>= 1`) immediately collapses unclicked suggested-task cards and records their ledger hash, and hooked `dismissTransientTailCards` directly into composer `Enter` / `Send` button capture events so active tail suggestion cards vanish and tear down their iframe at `0ms` before the new message bubble launches (leaving persistent multi-select patrol decision cards untouched); added `scan(true)` initial-boot pass when `document.hidden` is true and expanded the automated test suite to 45 `node:test` cases.

## [1.7.0] - 2026-12-13

Introduces a **standalone zero-dependency loopback CDP hot-reload runtime (`scripts/daemon.mjs`)** and **100% first-party native telemetry extraction (`agentStateProvider`)** for the classic borderless `327px` right-hand usage rail, making `suzhe-graphite` completely self-contained and bare-machine installable across Windows, macOS, and Linux with **zero third-party theme-patch prerequisites** and **zero modifications to Antigravity application binaries (`app.asar`)**.

### Added
- **Standalone zero-dependency loopback CDP hot-reload loader (`scripts/daemon.mjs`, `scripts/lint.mjs`, `tests/installer.test.mjs`)**:
  - Built purely on Node.js 22+ standard libraries (`WebSocket`, `http`, `fs`, `vm`, `crypto`) with strict `127.0.0.1` loopback enforcement; discovers Antigravity renderer pages via `DevToolsActivePort`, mounts `<style id="suzhe-graphite-style">` at `document_start` via `Page.addScriptToEvaluateOnNewDocument` for zero-FOUC reloads, executes `custom.js` without `eval` / `new Function`, watches `user/` files via `fs.watch` for sub-second hot reloads, and supports `--once` live apply and `--cleanup` instant `0ms` unload.
- **First-party native `agentStateProvider` telemetry for the classic right usage rail (`src/js/20-usage-rail.js`, `src/js/00-bus.js`, `src/js/40-selector-optimizer.js`, `tests/theme-invariants.test.mjs`)**:
  - Added `resolveAgentStateProvider` (with `onDidChange` event-driven subscriptions) and `extractNativeMetrics` (with `BigInt`-safe token math, O(1) signature caching, and per-conversation step accumulation) to populate `Session`, `Context`, `Speed` (`tok/s` & `TTFT`), `Cache` (`Hit rate`, `Cache read`, `New input`), `Tokens` (`Input`, `Output`, `Think/Resp`), and `Usage` quotas directly from Antigravity's live memory without external SQLite daemons, while keeping the classic borderless single-column layout visually unchanged.
  - Native host attribute management in `00-bus.js` (`data-ag-os`, `data-ag-theme-mode`, `data-ag-window-hidden`) and `suzhe-graphite-style` optimization in `40-selector-optimizer.js` guarantee identical ClearType and Blink bloom-filter performance on brand-new bare installations.

### Changed
- **Bare-machine cross-platform installer & instant hot-unload uninstaller (`scripts/install.mjs`, `scripts/uninstall.mjs`, `README.md`, `README.zh-CN.md`, `docs/ARCHITECTURE.md`)**:
  - Removed the legacy `theme-patch/core` directory prerequisite, added automatic cross-platform user-level startup & loopback `--remote-debugging-port=0 --remote-debugging-address=127.0.0.1` shortcut/launcher provisioning (Win32 windowless `Startup\SuzheGraphiteDaemon.vbs` via WMI breakaway, macOS `LaunchAgents/ai.suzhe.graphite.plist`, Linux `~/.config/autostart/suzhe-graphite.desktop`), cleanly retired legacy background daemons/stylesheets with manifest-backed rollback, and expanded the automated test suite to 44 `node:test` cases.

## [1.6.21] - 2026-12-13

Eliminates **double nested borders ("box-in-box")** on `<agent-embed>` Turn Wrap-Up cards wrapped inside single-child outer shells (such as `.outer > .card` or `.wrap > .card` without explicit `data-turn-next` attributes), flattening outer wrapper padding/borders to `0px` so the single `1px` `12px`-radius card frame sits flush with the conversation column and supporting in-place hot-reload upgrades (`data-cd-align-rev="2"`) on already-mounted embeds.

### Fixed
- **Nested double-frame borders on wrapped `<agent-embed>` Turn Wrap-Up cards (`src/js/30-layout-fixes.js`, `tests/theme-invariants.test.mjs`)**:
  - Updated `upgradeTurnWrapUp` to unwrap single-child wrapper containers (`DIV` / `SECTION` / `ARTICLE` / `MAIN`) downward and strip single-child ancestor shells upward via `[data-cd-turn-outer="1"]` (`padding: 0; border: 0; box-shadow: none; background: transparent`), preventing fallback button-to-root resolution from drawing a second `12px`-radius ring and `16px` gutter around `.card`; added `.next-step-chip` class matching, excluded `.suggested-card` / `#cardB` / task-row embeds from wrap-up promotion, extended `hasVisibleCardNodes` wrapper unwrapping to `.outer` / `.wrapper`, and versioned `patchCardFrameSrcdoc` (`data-cd-align-rev="2"`) so live iframes upgrade seamlessly on hot-reload without hash drift.

## [1.6.20] - 2026-12-13

Eliminates the **`24px` `#121212` residual dark bar** left beneath `<agent-embed>` action cards in Google Antigravity `2.40.0` by locking `color-scheme` parity across host document, `<iframe data-testid="agent-embed-iframe">`, and embedded `:root`, intercepting `srcdoc` mutations synchronously, stripping slow external Google Fonts requests from action-card iframes, preventing premature stream-tail self-hiding, and collapsing empty/dismissed card containers deterministically to `0px`.

### Fixed
- **Antigravity `2.40.0` `24px` `#121212` residual `<agent-embed>` bar (`src/css/00-base-and-settings.css`, `src/js/30-layout-fixes.js`, `src/js/70-tooltip-and-observer.js`, `tests/theme-invariants.test.mjs`)**:
  - Synchronized `color-scheme: dark` / `light` across `[data-testid="agent-embed"]`, `<iframe data-testid="agent-embed-iframe">`, and injected `:root` styles (`buildEmbedAlignStyle`) so Chromium Blink never paints an opaque `#121212` (`rgb(18, 18, 18)`) or `#FFFFFF` cross-scheme canvas backdrop, and collapsed pre-hydration empty `srcdoc` iframes to `0px`.
  - Added `"srcdoc"` to `rootObserver` `attributeFilter`, neutralized blocking `fonts.googleapis.com` stylesheet links inside action-card `srcdoc`, removed premature `isBusy` stream-tail hiding on newly emitted wrap-up cards, embedded FNV-1a signature fallback (`sig`) + re-sync healing (`postHideToParent`) in `cd-embed-visibility`, respected inline `display: none` / `[hidden]` on wrap-up cards, and auto-collapsed transient cards with zero remaining visible nodes (`hasVisibleCardNodes`) so Antigravity's `MIN_HEIGHT = 24` resizer never leaves an empty `24px` box.

## [1.6.19] - 2026-12-12

Restores the **borderless `327px` classic right-hand usage & model-quota rail layout** (`Session`, `Context`, `Speed`, `Cache`, `Tokens`, `Usage` across 5 locales × `61` keys) while keeping all `1.6.18` composer, step-plan, and hover-card improvements intact (pure `#FFFFFF` blinking caret with `+3px` placeholder clearance, pure `#FFFFFF` `2.40.0` send-button arrow, pure `#FFFFFF` in-progress `step-plan` ring, and unified `#303030` / `#FFFFFF` zero-blur `[data-hover-card-popup]` preview cards).

### Changed
- **Restored classic borderless right-hand usage rail (`src/css/10-usage-rail.css`, `src/js/20-usage-rail.js`, `src/css/80-titlebar-and-calibration.css`, `tests/theme-invariants.test.mjs`)**:
  - Reverted the boxed Bento tile experiment in `10-usage-rail.css` and `20-usage-rail.js` back to the clean borderless `327px` single-column usage & quota layout (`v1.6.17` baseline) while preserving every `1.6.18` composer, hover-card, and step-plan refinement.

## [1.6.18] - 2026-12-12

Upgrades the right-hand telemetry panel with **first-party native Antigravity context & workspace state extraction** and a **compact developer Bento UI** (`Session & Workspace`, single-bar `Context` health, 3-tile expandable `Speed / Cache / Output` KPI strip, and tiered `Model Quota` cards with compact `100%` folding across 5 locales × `72` keys), switches the composer blinking caret, active `2.40.0` send-button arrow, and in-progress `step-plan` ring to **pure crisp white (`#FFFFFF`)** with `+3px` placeholder optical clearance so the caret never overlaps the lead glyph, unifies `[data-hover-card-popup]` sidebar preview cards with **Graphite `#303030` / `#FFFFFF` zero-blur surfaces**, and normalizes runtime documentation across the repository.

### Added
- **First-party native context & workspace telemetry extractor (`src/js/20-usage-rail.js`, `tests/theme-invariants.test.mjs`)**:
  - Added `extractNativeContextSummary` and `extractNativeWorkspaceMeta` to read `usedTokens`, `maxTokens`, `instructionTokens`, `conversationTokens`, `freeTokens`, `compactedSinceLastCall`, active workspace folder, Git branch, step count, and background task count directly from Antigravity's native in-memory state, merging seamlessly with live throughput, TTFT, KV cache hit rate, and token counters when available.

### Changed
- **Developer-focused Bento telemetry strip & tiered model-quota cards (`src/css/10-usage-rail.css`, `src/js/20-usage-rail.js`, `src/css/80-titlebar-and-calibration.css`)**:
  - Consolidated redundant dual progress bars and tall flat lists into `296px` inset Graphite cards: a `Session & Workspace` card with live status pill, a single-bar `Context` card with 3-column breakdown cells, an interactive 3-tile `Speed · Cache · Output` Bento strip that expands detail drawers on demand, and elevated `Usage` model-quota cards with inline reset countdowns, active-family badge, and 1-row auto-folding for untouched `100%` secondary families (`72` localized keys across `en` · `zh-CN` · `zh-TW` · `ja` · `ko`).
- **Pure white composer caret, in-progress `step-plan` comet ring, and standalone runtime docs (`src/css/80-titlebar-and-calibration.css`, `src/css/00-base-and-settings.css`, `src/css/60-timeline-and-step-plan.css`, `README*.md`, `scripts/install.mjs`)**:
  - Switched dark-mode input/composer `caret-color` (`#191919` in light mode) and `[data-testid="step-plan-item"][data-status="in_progress"]` comet ring (`--cd-ring-head: #FFFFFF`) to pure white, and standardized neutral `theme-patch` runtime terminology across CLI messages and documentation.

### Fixed
- **Caret-to-placeholder lead-glyph overlap & Antigravity `2.40.0` black send-button arrow (`src/css/40-typography-and-markdown.css`, `src/css/70-composer-pill-and-home.css`, `src/css/00-base-and-settings.css`, `src/css/50-light-theme.css`)**:
  - Added `padding-left: 3px` optical clearance on `[data-lexical-placeholder="true"]` across conversation and Home composers so the white blinking caret stands clear of the placeholder's initial capital letter without shifting on focus/blur; targeted `2.40.0`'s `.google-symbols.text-primary-foreground` send-button icon descendants so active and paste-ready send arrows render `#FFFFFF` across dark and light themes.
- **Unstyled `[data-hover-card-popup]` sidebar project/conversation preview cards (`src/css/00-base-and-settings.css`, `src/js/30-layout-fixes.js`, `src/js/70-tooltip-and-observer.js`)**:
  - Styled `[data-hover-card-popup]` and `.react-tooltip` from Frame 0 in opaque Graphite tokens (`#303030` dark / `#FFFFFF` light, `12px` radius, `1px` hairline border, zero `backdrop-filter`, tailored `max-content` width) and hooked popup portal shells into `tagSingleHoverPopup`.

## [1.6.17] - 2026-12-12

Upgrades multi-section `<agent-embed>` decision cards to **simultaneous multi-question multi-select** (coexisting `✓ Filled` highlights across sub-questions, in-place same-question replacement, mutual reconciliation with bulk `Fill all`, and automatic selection/draft restoration across conversation switches), fixes **decision cards vanishing on switch-back** in Google Antigravity `2.40.0` (caused by host-injected `Ctrl+A` text-selection scripts and `0px`-hydration checks), and upgrades left-sidebar conversation switching to **zero-recalc backstage settled reveal** so target threads cut in motionless at their final scroll position without multi-round text bouncing.

### Added
- **Single-card multi-section multi-select coexistence & cross-conversation state sync (`src/js/30-layout-fixes.js`, `tests/theme-invariants.test.mjs`)**:
  - Unwrapped nested single-child card containers (`.wrap > .card`) up to 5 levels deep (`getSubCards` / `resolveSubCardInfo`) with option-code prefix fallback (`1A`/`2B`), bulk-all (`__ALL__`), and custom write-in (`__CUSTOM__`) classification, paired with per-conversation stable embed slot maps (`composerCardSlotsByCid`) and post-ack DOM reconciliation (`reconcileMultiSelectDOM`) so clicking `1A` → `2A` → `3A` keeps every selected sub-question's `✓ Filled` badge lit simultaneously even on cards whose inline script invokes `resetAll()`.

### Changed
- **Zero-recalc backstage settled-reveal thread switching (`src/css/30-motion-and-indicators.css`, `src/js/30-layout-fixes.js`)**:
  - Removed universal `*` and `:not(...)` descendant rules under `[data-cd-switching="1"]` (eliminating ~1,500-node full-subtree style recalculation on sidebar click) and replaced the `200ms`-delayed partial veil with instant single-layer `opacity: 0` backstage layout settling (`stepSwitchSettle`): folds oversized user bubbles, sizes active embeds, cancels non-CSS layout bounce animations, and pins `scrollTop` across async virtual-pagination rounds before revealing in a single settled frame.

### Fixed
- **Antigravity `2.40.0` `<agent-embed>` decision-card disappearance & composer draft loss on conversation switch-back (`src/css/00-base-and-settings.css`, `src/js/30-layout-fixes.js`)**:
  - Stripped `<script>` and `<style>` blocks before card-type detection (`stripMarkupNoiseForCardDetect` + `isDecisionOrPatrolCardHtml`) so `2.40.0`'s host-injected `Ctrl+A` selection handler inside `frame.srcdoc` never misclassifies multi-option decision/patrol cards as `Turn Wrap-Up` cards during background `Waiting for timer` states; removed the `height <= 6` zero-box hydration hide trigger, migrated the hashed action ledger to `graphite.handledEmbedActions.v2` (purging stale `v1` false positives), widened `Invalid embed:` matching to `2.40.0`'s `.text-base` container, added parent `RESIZE` message height sync, and promoted dirty-node `ed.update` mutation (`mutateLexicalViaUpdate` + `cardComposerDraftsByCid`) so card-filled drafts persist reliably across conversation switches.

## [1.6.16] - 2026-12-12

Adapts the composer bottom bar and CDP benchmark runner for **Google Antigravity `2.40.0`**, preventing vertical glyph clipping (`i` dots and `g`/`p`/`y` descenders) caused by `2.40.0`'s new `text-box: trim-both cap alphabetic` rules on model and permission selector pills and supporting `2.40.0`'s `http://127.0.0.1:<port>` local renderer URL in `tools/perf/bench.mjs`.

### Fixed
- **Antigravity `2.40.0` model & permission selector vertical glyph clipping (`src/css/70-composer-pill-and-home.css`, `tests/theme-invariants.test.mjs`)**:
  - Neutralized `2.40.0`'s `supports-[text-box:trim-both_cap_alphabetic]` `8.41px` cap-height box trim and `my-[max(0px,calc((1lh-1cap)/2))]` block margins across `[data-testid="model-selector-trigger"]`, `[data-testid="permissions-selector-trigger"]`, and `[data-testid="input-box-bottom-toolbar"]` labels (`text-box: normal !important; text-box-trim: none !important; line-height: 16px !important; overflow-x: clip !important; overflow-y: visible !important`), restoring full `16px` integer-centered ascenders and descenders inside `22px` pills.
- **Antigravity `2.40.0` `http://127.0.0.1` CDP target discovery in `tools/perf/bench.mjs` (`tools/perf/bench.mjs`)**:
  - Relaxed the loopback target matcher from `https://127.0.0.1:` to `/^https?:\/\/127\.0\.0\.1:/` so `npm run bench` attaches cleanly to both `<= 2.39.0` (`https://`) and `2.40.0+` (`http://`) renderer pages.

## [1.6.15] - 2026-12-11

Upgrades `<agent-embed>` decision/step cards to **multi-card multi-select accumulation** (stacking selections across cards, replacing in-place when switching options on the same card, and toggling off with badge reset on re-click), enforces **transient lifecycle auto-collapse** across `Turn Wrap-Up` (Card C), `Suggested tasks` (Card B, even with custom LLM classes + privacy-safe 8-char FNV-1a hashed ledger across conversation switches), and Antigravity `2.39.0` historical `user-input-step` turns (`0px` collapse with zero `24px` `#121212` black-bar residue), aligns Card B (`100%` full-column width) and Card C (`8px`-radius chips, regular `400` ask weight, dual `[Ctrl][↵]` keycaps) to Graphite monochrome neutral tokens, unlocks the missing send-arrow button after clicking `Start` into a new Home conversation, and eliminates raw red `Invalid embed:` error banners via prompt `file:///` URI guards and automatic `0px` collapse / neutral pill fallback.

### Added
- **Multi-card multi-select composer autofill state machine (`src/js/30-layout-fixes.js`, `tests/theme-invariants.test.mjs`)**:
  - Upgraded `cd-fill-composer` and paused `[data-testid="step-plan-item"]` clicks to per-card/sub-card slot tracking (`__cdCardSlots` + `cd-embed-preclick` + lossless paragraph reader `extractLexicalNodeText`): clicking option A on Card 1 then option A on Card 2 stacks both blocks with `\n\n` instead of overwriting; switching Card 1 from `1A` to `1B` replaces only Card 1's block in place; clicking an already-selected option toggles that card off (`clearLexicalComposer` when empty) and resets its badge (`cd-fill-composer-ack` `mode: "toggled-off"`).
- **Privacy-safe hashed action ledger & class-agnostic `Suggested tasks` row lifecycle (`src/js/30-layout-fixes.js`)**:
  - Added an 8-char FNV-1a hashed `localStorage` ledger (`graphite.handledEmbedActions.v1`, zero plaintext stored) paired with structural task-row detection (`resolveTaskRow` / `data-cd-task-row="1"`): clicking `Do it here`, `Start`, or `×` on any Suggested Tasks card (regardless of custom HTML class names) immediately removes that row, updates the remaining task counter, keeps completed rows pruned across conversation switches/remounts, and collapses the outer `[data-testid="agent-embed"]` to `0px` once `0` tasks remain or `Start all` is clicked.
- **Host `Invalid embed:` elimination & 5-locale neutral inline fallback (`src/css/00-base-and-settings.css`, `src/js/30-layout-fixes.js`, `src/js/70-tooltip-and-observer.js`, `scripts/lint.mjs`, `prompts/GEMINI*.md`)**:
  - Added `syncInvalidEmbeds` and `INVALID_EMBED_LABELS` (`en` / `zh-CN` / `zh-TW` / `ja` / `ko`): automatically collapses failed transient helper embeds (`wrapup` / `suggested` / `turn-next` / `patrol`) and historical-turn failed embeds to `0px` (`[data-cd-invalid-embed-hidden="1"]`), restyles any active-turn content-widget fallback into a compact `8px`-radius neutral Graphite pill with 1-click `×` dismiss (zero `#EF4444` neon-red border/text), and locks full `file:///` absolute URI + explicit `</agent-embed>` rules in companion `GEMINI.md` prompts.

### Changed
- **Graphite neutral token alignment for `Turn Wrap-Up` (Card C) & `100%` full-width `Suggested tasks` (Card B) (`src/css/00-base-and-settings.css`, `src/js/30-layout-fixes.js`, `prompts/GEMINI.md`, `prompts/GEMINI.en.md`)**:
  - Normalized Card B and all `<agent-embed>` surfaces to `width: 100%` (`0px` left/right flush alignment with surrounding prose and artifact cards, removing legacy `480px` half-width caps) with transparent `html`/`body` canvas and `1px` outer ring breathing room.
  - Upgraded Card C via live `upgradeTurnWrapUp` + `cd-embed-align-v1` injection to enforce Graphite's monochrome wrap-up geometry: `12px` card radius, `16px` padding, `12px` vertical gap, `14px/20px` `400`-regular muted `recap` + top-right `28×28px` `8px`-radius `×` button, `14px/20px` `400`-regular (non-bold) primary `ask` prompt, and `28px`-tall **`8px`-radius** `next-step-chip` buttons (replacing `999px` stadium capsules) featuring `#EFEFEF` / `#191919` `500`-weight primary fill with two separate `4px`-radius outline keycaps (`[Ctrl]` `[↵]` / `[⌘]` `[↵]`, no `+` sign) and borderless `rgba(255,255,255,0.10)` / `rgba(0,0,0,0.055)` `400`-weight secondary chips.

### Fixed
- **New-conversation Home composer missing send-arrow button after clicking `Start` (`src/js/30-layout-fixes.js`, `src/css/70-composer-pill-and-home.css`)**:
  - Unlocked Lexical's `prevEditorState.isEmpty()` initial-mount listener suppression in `applyTextViaLexicalState` via a two-step `parseEditorState` + `setEditorState` transition (empty paragraph seed → target paragraphs), paired with `ensureComposerSendReady` verification and `[data-cd-has-unrecognized-text="1"]` voice-button suppression so the send arrow mounts immediately on fresh Home views.
- **Antigravity `2.39.0` historical action-card auto-hide & zero `24px` `#121212` black-bar residue (`src/css/00-base-and-settings.css`, `src/js/30-layout-fixes.js`, `src/js/70-tooltip-and-observer.js`)**:
  - Updated `getFollowingUserTurns` and `rootObserver` to detect `2.39.0`'s `[data-testid="user-input-step"]` and `[data-testid="user-message-bubble"]` nodes (extracting customer `@handle (ID: ...)`, numeric IDs, and order codes via `extractCardIdentityTokens` while ignoring shared broadcast channels so adjacent unhandled tickets stay visible), and eliminated the residual `24px` `#121212` dark strip after dismissing or completing `<agent-embed>` cards (`[data-cd-embed-hidden="1"]` + `[data-cd-embed-wrap-hidden="1"]`).

## [1.6.14] - 2026-12-10

Upgrades the left task sidebar to Graphite flat neutral surface steps (eliminating the `#3B3B3B` glare bar and selected bold-jump in favor of authentic Graphite surface steps, tactile `paintFirst` press-then-switch feedback, and zero-`mask-image` `240Hz` virtualized scrolling), replaces inner user-bubble vertical scrollbars with `> 300px → 200px` gradient auto-fold (`Show more / Show less`), and fixes idle/Home pasted `TXT` send buttons, folder-switch greeting jumps, `AskUserQuestion` `Other` row isolation & stray dictation mic, `@` inline-pill badges, and `.md-table-bleed` left-shift clipping.

### Added
- **Graphite user-bubble `300px → 200px` gradient auto-fold (`src/css/50-light-theme.css`, `src/css/60-timeline-and-step-plan.css`, `src/js/30-layout-fixes.js`, `scripts/lint.mjs`)**:
  - Removed the native `360px` inner vertical scrollbar inside `.agy-user-bubble` (`[data-testid="user-message-content"]`), replacing it with a `> 300px → max-height: 200px` bottom-gradient fold and localized `Show more / Show less` toggle (`.cd-um-fold-btn` across all 5 locales `en` / `zh-CN` / `zh-TW` / `ja` / `ko`), while automatically upgrading `>= 20`-line or `>= 900`-char messages into collapsible `.txt` document cards via block-aware newline extraction (`extractBlockAwareText`).
- **Idle & Home pasted `TXT` attachment send button (`src/js/30-layout-fixes.js`, `src/js/70-tooltip-and-observer.js`, `src/css/70-composer-pill-and-home.css`)**:
  - Whenever `>= 20`-line pasted text is condensed into a `.cd-paste-doc-tile` (`data-cd-has-paste-docs="1"`) while the Lexical editor is empty on idle chat or NUX/project Home views, hides `[data-testid="voice-start-button"]` (`data-cd-voice-slot`) and mounts a `28×28px` `#C6613F` send button (`.cd-paste-queue-send-btn`) that commits all queued `TXT` blocks, synchronously flushes deferred `patchLexicalComposer` draft listeners (`flushAllPatchedEditors`), and dispatches immediate send.

### Changed
- **Graphite flat sidebar surface hierarchy, `paintFirst` press cadence & `240Hz` zero-mask scroll engine (`src/css/00-base-and-settings.css`, `src/css/10-usage-rail.css`, `src/css/30-motion-and-indicators.css`, `src/css/50-light-theme.css`, `src/js/10-graphite-core.js`)**:
  - Replaced the high-contrast `#3B3B3B` selected glare bar and `500` bold jump with flat `400`-weight Graphite surface steps (`#1F1F1F` canvas → `#272727` hover → `#323232` pressing → `#2D2D2D` selected → `#303030` selected-hover in dark; `#F2F0EA` → `#EAE6DE` → `#DFDBD0` → `#E5E1D8` → `#E1DDD3` in light) and `@layer theme` / `@layer base` `--row-bg: var(--cd-row-fill)` ring matching.
  - Upgraded sidebar row clicks to a `paintFirst` tactile press-then-switch flow (`data-cd-pressing` instant `pointerdown` feedback + active composer blur → optimistic active lock on `pointerup` Frame 1 → deferred React route navigation on Frame 2 + `200ms`-delayed `120ms` `0.45` soft hydration veil only for slow renders).
  - Kept `0` `mask-image` offscreen GPU `RenderSurface` FBOs and `0` custom squircle `SkPath` tessellations inside `.bg-sidebar` (using opaque `--cd-row-fill` `24px` `span.truncate::after` tail fading, `34px`/`35px` virtualizer-locked conversation slots, and `0ms` instant `transform` tracking on `[data-testid="overlay-scrollbar-thumb"]` without `transform` transition lag).

### Fixed
- **Zero-jump project folder switching & Frame-0 Home greeting lock (`src/css/00-base-and-settings.css`, `src/css/50-light-theme.css`, `src/css/70-composer-pill-and-home.css`, `src/js/70-tooltip-and-observer.js`)**:
  - Removed legacy `32px` left-aligned + `cd-rise` (`translateY(10px)`) greeting rules that caused upward text flight before `data-cd-page="home"` attached, locking `[data-testid="home-greeting"]` to `28px` centered with `animation: none` from Frame 0 (`0px` displacement), and locked `[data-project-card="true"]` virtual slots to `37px` (`4 + 32 + 1`) with static `58px` right padding to prevent virtualizer jump and hover text squeeze.
- **`AskUserQuestion` bottom `Other` row isolation & stray dictation mic removal (`src/css/60-timeline-and-step-plan.css`)**:
  - Isolated `:hover` and `:focus-within` fill strictly to the left `[data-cd-ask-writein-row="1"]` capsule so hovering or clicking `Submit ↵` / `Skip` never lights up the entire bottom bar, narrowed the textarea wrapper selector to `> [data-testid="ask-question-writein-shortcut-badge"] + div`, and hid the stray native `[data-testid="ask-question-writein-mic"]` icon inside the `Other` capsule.
- **`@` inline-pill badge styling & `.md-table-bleed` wide-table clipping (`src/css/40-typography-and-markdown.css`, `src/css/70-composer-pill-and-home.css`, `src/css/80-titlebar-and-calibration.css`)**:
  - Styled `@` code/file `.inline-pill` mention capsules (`22px` height, `#3E3E3E` / `#F2EFE9` surface, `14px` aligned `<>` icon) across Lexical composers and sent bubbles, and neutralized Antigravity `2.39.0`'s `.md-table-bleed` `margin-left: 50%; transform: translateX(-50%)` left-shift clipping on wide Markdown tables.

## [1.6.13] - 2026-12-10

Fixes Markdown table `⋮` options button overlapping and clipping rightmost table headers in Antigravity `2.39.0`, aligns the live task execution step panel (`[data-testid="step-plan"]`) to a clean headerless, `×`-free list with neutral graphite/alabaster tokens and paused-step `0ms` composer prefill), and upgrades the `cd-fill-composer` bridge to 3 execution modes (`prefill` / `send` / `new-conversation`) with smart candidate prefix-replacement (`candidates`).

### Added
- **3-mode `cd-fill-composer` bridge & smart prefix replacement (`src/js/30-layout-fixes.js`, `src/js/70-tooltip-and-observer.js`, `scripts/lint.mjs`, `tests/theme-invariants.test.mjs`)**:
  - Upgraded `onEmbedFillMessage` with `computeSmartFillText` (smart candidate-prefix replacement so switching options replaces the prior option prefix while preserving any trailing user-typed notes), plus `mode: "send"` (immediate `0ms` composer submit in the active pane) and `mode: "new-conversation"` (`startInNewConversation` opening a fresh conversation and populating its Lexical composer).
  - Added paused-step `0ms` composer prefill on `[data-testid="step-plan"]` (`onStepPlanItemClick`, `STEP_PLAN_LABELS` across all 5 locales `en` / `zh-CN` / `zh-TW` / `ja` / `ko` validated by `scripts/lint.mjs`): clicking a remaining `pending` / `failed` step after execution pauses populates the composer (`Ctrl`/`Cmd`+Click sends immediately).
- **Graphite neutral token alignment for post-task cards in companion prompts (`prompts/GEMINI.md`, `prompts/GEMINI.en.md`)**:
  - Documented exact Graphite neutral-token conventions for live execution step lists (Card A), `480px` transparent-canvas `1px`-hairline `Suggested tasks` cards with `Do it here` + `#EFEFEF` / `#191919` joined `Start | ▾` split buttons (Card B), and transparent-canvas `1px`-ring `Turn Wrap-Up` cards with `28px` borderless `rgba(255,255,255,0.14)` secondary pills and transparent-fill `Ctrl+↵` shortcut caps (Card C).

### Changed
- **Clean headerless live execution step panel (`src/css/60-timeline-and-step-plan.css`, `src/js/30-layout-fixes.js`)**:
  - Locked `[data-testid="step-plan"]` to a clean headerless, `×`-free `12px`-radius (`rounded-card`) list (`#202020` dark / `#F4F3EE` light, `box-shadow: none`): muted `CheckCircleFilled` + `1px` strikethrough completed rows (un-striking on `:hover`), `#EDEDED` / `#191919` spinner + regular-weight `400` active row, `Placeholder` dotted-circle secondary-grey upcoming rows while running (`data-cd-sp-running="1"`), and bright primary remaining rows with borderless hover `+ Add to chat` pills when paused (`data-cd-sp-running="0"`).

### Fixed
- **Antigravity `2.39.0` Markdown table `⋮` menu overlap & rightmost header clipping (`src/css/40-typography-and-markdown.css`, `src/css/80-titlebar-and-calibration.css`)**:
  - Eliminated margin conflict between `2.39.0`'s `.md-table-host > .sticky` (`-mb-8`) toolbar and `.md-table-scroll`, disabled desktop `24px` right-edge `mask-image` text fading (preserving rightmost CJK glyphs and Windows 1080p DirectWrite ClearType), unified cell spacing to `py-2 pr-4` (`8px 16px 8px 0`), reserved a dedicated `36px` right parking bay on `.md-table-host table :is(th, td):last-child`, and vertically centered `[data-testid="markdown-table-menu"]` (`24×24px`, `6px`-radius opaque button) with `+8px` clean clearance from rightmost headers.

## [1.6.12] - 2026-12-09

Adds a split-pane-safe `<agent-embed>` → Lexical composer 1-click autofill `postMessage` bridge (`cd-fill-composer` / `cd-fill-composer-ack`) so interactive `generative_ui` widgets (such as non-blocking scheduled monitor cards) can populate and focus the conversation composer directly without manual copy-paste, and updates opt-in bilingual companion prompts with CSP-safe `generative_ui` styling and autofill conventions.

### Added
- **1-click `<agent-embed>` to Lexical composer autofill bridge (`src/js/30-layout-fixes.js`, `tests/theme-invariants.test.mjs`)**:
  - Added `onEmbedFillMessage`, `resolveEmbedFrame`, `resolveTargetLexicalForEmbed`, and `fillPlainTextIntoLexical` (with full hot-reload listener cleanup in `onClean`): verifies that `ev.source` originates from a live `[data-testid="agent-embed-iframe"]` / conversation or artifact `<iframe>` inside the Hub document, resolves the owning `[data-testid="conversation-view"]` composer (split-pane safe), writes single- or multi-line plain text directly into the Lexical editor (`replace: true` overwrites prior drafts cleanly without stacking; `replace: false` appends), flushes draft sync at `0ms`, focuses the caret at the end without auto-submitting, and replies with `{ type: "cd-fill-composer-ack", ok: true, id }` so widgets can confirm autofill or fall back to clipboard copy when the theme is inactive.
- **CSP-safe `generative_ui` & 1-click autofill guidance in companion prompts (`prompts/GEMINI.md`, `prompts/GEMINI.en.md`)**:
  - Updated `generative_ui` routing guidance to enforce Antigravity's allowlisted `gstatic` Tailwind script or self-contained `<style>` CSS (preventing CSP-blocked external CDN layout breakage), reserve native `ask_question` for interactive user choices, and document the `cd-fill-composer` `postMessage` protocol for non-blocking scheduled widgets.

## [1.6.11] - 2026-12-09

Aligns interactive `AskUserQuestion` cards (`[data-testid="interaction-takeover-card"]`) to Graphite's single-shell monochrome card geometry (`16px` surface radius, `28×28px` neutral `bg-alpha-2` keycaps, `44px` rows with `0.5px` inset hairlines, hover `↵` return cues, and single-row inline write-in input with Pencil badge), and hardens opt-in bilingual companion prompts against dangling "choose below:" prose truncation on medium/lightweight models.

### Changed
- **Graphite single-shell `AskUserQuestion` card design (`src/css/60-timeline-and-step-plan.css`, `src/js/30-layout-fixes.js`, `tests/theme-invariants.test.mjs`)**:
  - Upgraded the card shell to `16px` radius (`#303030` dark / `#FFFFFF` light) with compact `8px 6px 6px` padding and pixel-locked `16px` left alignment between the `15px / 500` question title and option badges (`data-cd-ask-head-wrap`, `data-cd-ask-body`, `data-cd-ask-list` zero-gap normalization).
  - Replaced `24×24px` orange-selected shortcut squares with `28×28px` `8px`-radius neutral keycaps (`bg-alpha-1` idle → `bg-alpha-2` hover/selected, zero `#D97757` badge fill), and upgraded `ask-question-writein-shortcut-badge` on the free-text row to a crisp `Edit` pencil SVG vector mask.
  - Raised option rows to `min-height: 44px` (`2.75rem`) with `12px`-inset `0.5px` row hairlines (`data-cd-ask-opt-item`, auto-fading on hover/focus/selection with `0` `:has()` selectors), added right-aligned `↵` hover / `✓` selected cues on single-select cards, and collapsed single-select `[data-cd-ask-bottom="1"]` into a single `44px` inline row placing `Skip` and terracotta `Submit ↵` directly beside the write-in field (`-42px` total card height).

### Fixed
- **Companion `GEMINI.md` tool-call binding guard against missing `ask_question` cards (`prompts/GEMINI.md`, `prompts/GEMINI.en.md`)**:
  - Added an explicit anti-truncation rule requiring an actual `ask_question` tool call whenever pausing for risk/safety confirmation, fork decisions, browser login handoffs, or post-milestone next steps, and forbidding trailing `---` or `"What next? Click to choose:"` colon prompts in prose that cause medium/flash models to hit `<EOS>` without emitting the tool call.

## [1.6.10] - 2026-12-09

Fixes single-character vertical wrapping on 2-layer `.animate-shimmer-text` thinking/status rows across Antigravity builds and CJK i18n packs, adds full `thinking-collapsible-trigger` parity for Antigravity `2.39.0`, and unifies `.cd-dot-ind` icon-to-label spacing to `7px`.

### Fixed
- **Cross-version 2-layer / 3-layer `.animate-shimmer-text` vertical text-wrap fix (`src/css/30-motion-and-indicators.css`, `tests/theme-invariants.test.mjs`)**:
  - Replaced rigid 3-layer direct-child chains (`.animate-shimmer-text > .shimmer-text-mask > .shimmer-text-track > .shimmer-text-content`) with descendant selectors (`.animate-shimmer-text .shimmer-text-mask`, `.animate-shimmer-text .shimmer-text-track`, `.animate-shimmer-text .shimmer-text-content`) and enforced root-level `white-space: nowrap !important` on `.animate-shimmer-text`. Prevents 2-layer shimmer DOM variants (where `.shimmer-text-track` is absent or wrapped) from inheriting `display: contents` on `.shimmer-text-mask` while falling back to native `max-width: 25%` without `nowrap` (which previously squeezed CJK labels such as `已思考 4s` into `15px`-wide 1-character vertical columns).
- **Antigravity `2.39.0` `thinking-collapsible-trigger` parity & uniform `7px` status-dot spacing (`src/css/30-motion-and-indicators.css`, `60-timeline-and-step-plan.css`, `src/js/10-graphite-core.js`, `30-layout-fixes.js`, `60-status-stages.js`, `70-tooltip-and-observer.js`)**:
  - Added `[data-testid="thinking-collapsible-trigger"]` alongside `[data-testid="thought-collapsible"]` across active/completed typography, `0ms` `pointerdown` toggle handling, expanded timeline rail guides (`data-cd-exp-rail="1"`), `MutationObserver` `aria-expanded` tracking, and `WorkingMark` `"think"` classification (including `正在` / `已` CJK prefix matching in `LEAD_*_RE`).
  - Compensated `.cd-dot-ind` right margin inside `.gap-1` (`3px + 4px = 7px`) and `.gap-1.5` (`1px + 6px = 7px`) flex status rows so all live status indicators share an identical `7px` icon-to-text gap without horizontal handover jumps.

## [1.6.9] - 2026-12-08

Delivers full zero-day compatibility with **Google Antigravity `2.39.0`** (restructured sidebar project headers, single-row `input-box-bottom-toolbar`, 3-tier top-right window-controls anti-occlusion across custom DOM controls and native Windows `titleBarOverlay`, and default-off seasonal snow/frost compatibility), upgrades live agent activity indicators to a dual-buffer 25-sheet multi-state `WorkingMark` engine with zero-drift `3.2s` cosine-feathered left-to-right text shimmer, and refines interactive `AskUserQuestion` cards, navigator dot scrolling, and zero-jump conversation switching.

### Added
- **Full Antigravity `2.39.0` compatibility & default-off seasonal snow (`src/css/00-base-and-settings.css`, `50-light-theme.css`, `70-composer-pill-and-home.css`, `80-titlebar-and-calibration.css`, `src/js/00-bus.js`, `30-layout-fixes.js`, `scripts/install.mjs`, `scripts/uninstall.mjs`)**:
  - Adapts to `2.39.0` sidebar `project-header-container` (restores workspace folder icon and automation badges, eliminates `+v` dropdown chevron overlap and `49px` static right gaps via hover-only `58px` action reserve, styles `sidecar-workspace-overlay` and `app-logo-menu-trigger`, unifies `--shell` / `--shell-canvas` to `#191919` / `#FAF9F5` and `--font-weight-medium` to `500`), adapts `input-box-bottom-toolbar` into a clean single-row detached composer footer across chat and NUX home views, and supports `conversation-navigator-group-card`.
  - Automatically disables Antigravity's seasonal snowfall & composer frost canvas animation (`jetski.seasonalTouches.enabled = "false"`) **by default** on first install/upgrade via both `scripts/install.mjs` (`app_storage.json` across Windows/macOS/Linux) and live `window.nativeStorage.updateItems` hot-reload sync (respecting manual user re-enables in Settings, restoring prior state on `uninstall.mjs`, and shielding `.surface-composer` from `[data-testid^="holiday-"]` frost corner bleed).
- **Dual-buffer 25-sheet multi-state `WorkingMark` engine & zero-drift left-to-right shimmer (`src/js/60-status-stages.js`, `src/css/30-motion-and-indicators.css`, `50-light-theme.css`)**:
  - Upgrades `.cd-dot-ind` to a dual-slot (`slot="a"` / `slot="b"`) pre-warmed 25-sheet `30fps` WebP state machine (`grow` + `in / loop / out` across 8 semantic states: `think`, `read`, `search`, `code`, `write`, `compose`, `blocked`, `default`) with `33.33ms` VSync phase snapping, natural seam/iteration/20-frame `300ms` crossfade tail transitions, `500ms` cross-step millisecond handover, and expanded bilingual verb classification.
  - Neutralizes dual counter-moving `.shimmer-text-mask` / `.shimmer-text-track` transforms (`display: contents; transform: none`, locking text at `0.00px` horizontal drift) in favor of a `3.2s` 7-stop cosine-feathered warm-alabaster left-to-right gradient sweep (`cd-shimmer-ltr-soft`, `cubic-bezier(0.38, 0.04, 0.28, 0.96)`), while eliminating `:first-child` icon oscillation and duplicate `Thinking` placeholder rows.
- **Single-shell `#303030` / `#FFFFFF` `AskUserQuestion` card & companion prompt upgrades (`src/css/70-composer-pill-and-home.css`, `src/js/30-layout-fixes.js`, `prompts/GEMINI.md`, `prompts/GEMINI.en.md`)**:
  - Restyles `[data-testid="interaction-takeover-card"]` into a single-layer `#303030` (dark) / `#FFFFFF` (light) `16px`-radius card with borderless transparent option rows, inline write-in input, and flush footer controls; updates opt-in bilingual companion prompts with one-click browser login/2FA handoff confirmation cards and post-milestone `OfferNextStep` follow-up cards.

### Fixed
- **3-tier top-right window-controls & toolbar anti-occlusion (`src/js/00-bus.js`, `src/css/80-titlebar-and-calibration.css`)**:
  - Distinguishes `2.39.0` native `window-controls-reserve` (`data-cd-win-controls="native"`, eliminating double `104px` header gaps and raising `custom-window-controls` to `z-index: 100000`), custom DOM controls without native reserve (`104px`), and Windows/Linux native Electron `titleBarOverlay` hosts (`--cd-win-reserve: 144px` with zoom compensation plus `electronNative.setTitleBarOverlay` `#191919` / `#FAF9F5` background sync so top-right action buttons are never covered by OS `— ❐ ×` controls).
- **Navigator dot scroll-back bug, thread-switch bounce, hover preview card clipping & multi-window GPU load (`src/js/10-graphite-core.js`, `30-layout-fixes.js`, `70-tooltip-and-observer.js`, `80-new-divider.js`, `src/css/00-base-and-settings.css`, `30-motion-and-indicators.css`, `60-timeline-and-step-plan.css`)**:
  - Detached user-initiated navigator dot jumps from live bottom autoscroll (`_cdNavDetached` + `1400ms` programmatic `scrollTop` guard + target turn highlight flash), masked mid-switch layout churn (`data-cd-hydrating` / `data-cd-switching` + `overflow-anchor: none`), fixed sidebar hover preview card corner clipping (`border-radius: 12px; overflow: hidden`), and added `12s`-delayed unfocused-window animation pause (`data-cd-win-unfocused="1"`) plus `decoding="async"` image offload (`38/38` `node:test` cases passing).

## [1.6.8] - 2026-12-08

Unifies context/quota entry into a topbar dynamic progress ring (default-folded right rail) with official model quotas docked at the bottom as crisp `4px` horizontal progress bars, introduces `0ms` `pointerdown` task switching and dual-theme micro-3D keycap/bubble craft, fixes scroll-to-bottom button press drift, and eliminates long-session JS hot-path & GC overhead.

### Added
- **Unified topbar progress ring & bottom horizontal official model-quota section (`src/js/20-usage-rail.js`, `src/css/10-usage-rail.css`, `70-composer-pill-and-home.css`, `80-titlebar-and-calibration.css`)**:
  - Upgrades `.cd-rail-btn` (to the left of `Toggle Overview Panel`) into a live SVG context progress ring (`ok` / `warn >= 75%` / `crit >= 90%`), hides the duplicate bottom-right composer context ring so `Turbo` docks flush right, and defaults the right-hand usage panel to folded (`cd.rail.open.v2`) with zero background DOM rendering or network polling while closed.
  - Bridges live official model quotas (`Gemini Models` and `Claude and GPT models` weekly / `5h` / daily remaining percentages and reset countdowns from `modelQuotaApi` with lazy `45s`-throttled refresh only when opened) into a default-expanded `Usage` section anchored strictly at the bottom of `.cd-rail` using unified `4px` `.cd-q-bar` horizontal progress bars (`0` inner circles) across all 5 locales (`61` dictionary keys per locale).
- **`0ms` `pointerdown` task switching & dual-theme micro-3D material craft (`src/js/10-graphite-core.js`, `70-tooltip-and-observer.js`, `src/css/00-base-and-settings.css`, `40-typography-and-markdown.css`, `50-light-theme.css`)**:
  - Triggers left-click sidebar conversation switches and tool/thought collapsible toggles at `0ms` on `pointerdown` with optimistic active keycap locking (`data-cd-opt-sel` / `data-cd-opt-desel`), immediate same-frame `MutationObserver` reconciliation on React commit, and duplicate-click suppression (preserving right-click, `Ctrl`/`Cmd`-click split-pane modifiers, hover action buttons, and double-click rename).
  - Strips `500ms` layout padding transitions on `conversation-view`, `autoscroll-viewport`, and `pane-titlebar-toolbar`; elevates active sidebar rows to `font-weight: 500` with micro-3D top specular edges (`#2E2E2D` + `inset 0 1px 0` in dark; elevated `#FFFFFF` paper card in light), adds matching `1px` top specular rims to `.agy-user-bubble`, and refines `.bg-sidebar` / `.cd-rail` dividers into low-contrast optical hairlines.

### Fixed
- **Scroll-to-bottom `↓` button `+16px` horizontal jump on press (`src/css/00-base-and-settings.css`, `40-typography-and-markdown.css`)**:
  - Replaced `:active { transform: scale(0.97) }` (which overwrote upstream's centering `transform: translate(-50%, 0)`) with independent CSS `scale: 0.94` + `transform-origin: 0% 50%`, keeping `0.00px` horizontal and vertical center drift throughout press and release.
- **Long-session JS/GC hot-path & low-spec compositor optimizations (`src/js/20-usage-rail.js`, `30-layout-fixes.js`, `50-focus-modality.js`, `70-tooltip-and-observer.js`, `80-new-divider.js`, `src/css/10-usage-rail.css`, `30-motion-and-indicators.css`)**:
  - Replaced full-subtree `.textContent` serialization in `80-new-divider.js` with `TreeWalker` head-only `32/40`-char sampling (`headNormText`) and trailing active-view snapshot coalescing (`38.9ms → 0.4ms` across 50 ticks on a `652 KB` 36-turn session, `-99.5%` temporary string allocations), added `O(1)` node-signature skipping for historical user messages in `upgradeLargeUserMessages` (`0` redundant `.textContent` reads) plus microtask `tagComposers` deduplication, merged 6 `.closest()` walks per `MutationRecord` into a single bitmask pass (`classifyTargetZone`) with batch pointer caching, and bypassed `<template>` HTML parsing while the right rail is folded (`readFoldedCtxPct`).
  - Added `contain: layout style paint` on hidden `overlay-scrollbar`, stopped hidden `.cd-dot.cd-live` pulses when `data-cd-rail="closed"`, removed CPU `box-shadow` transition repaints on composer focus, and fixed `prefers-reduced-motion: reduce` spinner `scale(0.5)` sizing while keeping all visible spinners and `.animate-shimmer-text` animations running smoothly regardless of window focus.

## [1.6.7] - 2026-12-08

Converts large pasted text (`>= 1,200` chars or `>= 28` lines) directly into compact `120×104px` square `TXT` document tiles inside the composer pill (`0` editor expansion, `0ms` paste jank), while merging all tiles losslessly on send and extending Lexical `_listeners.update` optimization to `Map`-backed registries.

### Added
- **Paste-to-Document square `TXT` composer tiles (`src/js/30-layout-fixes.js`, `src/css/70-composer-pill-and-home.css`, `scripts/lint.mjs`)**:
  - Intercepts large plain-text pastes (`>= 1,200` chars or `>= 28` lines) in capture phase before Lexical mounts multi-hundred-paragraph DOM trees, rendering a `120×104px` (`12px`-radius) dual-theme `.cd-paste-doc-tile` in the composer attachment row (`TXT` badge, localized `{lines}` counter, 3-line title/excerpt preview, and hover `×` remove badge) while keeping the single-line input box, placeholder, short pastes, and image/file pastes completely untouched.
  - Supports multiple side-by-side pasted document tiles, per-conversation (`data-cascade-id` / `home`) draft isolation across tab switches, and a full-text preview dialog on tile click (**Edit in input**, **Copy**, **Download `.txt`**, **Close** / `Escape` across all 5 locales: `en`, `zh-CN`, `zh-TW`, `ja`, `ko`).
  - Automatically lights up `[data-testid="send-button"]` (and mounts a `28×28px` terracotta queue-send button beside `[data-testid="input-cancel-button"]` while an agent turn is running) when the text box is empty; on `Enter` (guarded against open `@`/`/` typeahead menus via `aria-controls`) or Send click, losslessly prepends all tile payloads into Lexical `EditorState` via single-node `discrete: true` update (`< 0.1ms`), seamlessly collapsing into the sent `.txt` document card in the chat stream.

### Fixed
- **`Map`-backed Lexical `_listeners.update` wrapping (`src/js/30-layout-fixes.js`)**: Extended `patchLexicalComposer()` and `restorePatchedUpd()` to support Antigravity's `Map`-backed `editor._listeners.update` registry alongside `Set`, ensuring selection-only short-circuiting and long-draft debouncing take full effect on live composer instances with lossless hot-reload restoration.

## [1.6.6] - 2026-12-08

Eliminates multi-thousand-line composer typing/cursor jank and automatically folds large sent user messages (`>= 1,200` chars or `>= 28` lines) into interactive `.txt` document cards with 5-locale Expand / Copy / Download controls.

### Added
- **Auto-collapsed `.txt` document card for large sent user messages (`src/js/30-layout-fixes.js`, `70-tooltip-and-observer.js`, `src/css/60-timeline-and-step-plan.css`, `scripts/lint.mjs`)**:
  - Sent user bubbles (`[data-testid="user-message-content"]`) exceeding `1,200` characters or `28` lines automatically collapse on first microtask into a dual-theme `.cd-txt-doc-card` displaying an auto-derived `<first-line-title>.txt` filename, `TXT · {lines} · {size}` UTF-8 byte metrics, a crisp 2-line monospace snippet preview, and one-click **Expand / Collapse**, **Copy** (with instant green checkmark feedback), and **Download `.txt`** actions across all 5 locales (`en`, `zh-CN`, `zh-TW`, `ja`, `ko`, enforced by `scripts/lint.mjs`).
  - Removes multi-thousand-line text nodes from the chat scroll container's active layout & paint tree while collapsed (`100,276px → 147px`, `-99.85%` layout height on a `1,520`-line message), while keeping the full raw prompt untouched for model submission, native copy/edit/fork, and on-demand bounded (`340px`) expansion; responsive `min(392px, calc(100vw - 64px))` sizing fits down to `375px` narrow panes cleanly.

### Fixed
- **Large-text composer typing & cursor-movement lag (`src/js/30-layout-fixes.js`, `src/css/70-composer-pill-and-home.css`)**:
  - Wrapped Lexical `_listeners.update` idempotently (with full `Set.prototype.add`/`delete` plugin-unmount safety and lossless `onClean` hot-reload restoration) to short-circuit `O(N)` `history-merge` text walks, `input-draft-sync` `toJSON()`, and legacy `/recipe` AST serialization on pure selection/cursor moves (`dirtyElements.size === 0 && dirtyLeaves.size === 0`), while coalescing `input-draft-sync` (`700ms`) and decorator-free `/recipe` scans (`600ms`) on long drafts with immediate `focusout` / `visibilitychange` / `pagehide` flush (`12.6ms → 2.9ms`, `-77%` on `800`-line / `75k`-char input).
  - Stripped residual `transition-all` layout transitions inside `[data-cd-comp-lex="1"]` wrappers and applied `contain: layout style` on `[data-lexical-editor="true"]` to isolate multi-hundred-paragraph reflows inside the scrollable editor box.

## [1.6.5] - 2026-12-08

Upgrades the optional bilingual companion global prompts (`prompts/GEMINI.md` and `prompts/GEMINI.en.md`) with autonomous official skill & native tool orchestration and dynamic future-skill discovery.

### Added
- **Autonomous official skill & native tool orchestration in companion prompts (`prompts/GEMINI.md`, `prompts/GEMINI.en.md`)**:
  - Added Section 4 (*Autonomous Official Skill & Native Tool Orchestration* / *Antigravity 官方技能与原生工具全自动智能调度*) to both Chinese and English opt-in global prompts (`--with-prompt` / `--with-prompt --prompt-lang en`).
  - Defines dynamic runtime discovery of newly injected Antigravity built-in skills, plugin skills, subagents, and MCP tools across future app updates without static-list drift, plus a 14-scenario complexity routing matrix (autonomous replacements for manual `/plan`, `/grill-me`, `/boost`, `/swarm`, and `/goal` via `ask_question`, `implementation_plan.md`, `research` / `image-generator` / `self` subagents, `run_workflow` parallel/pipeline fan-out, `generative_ui`, Chrome DevTools MCP specialist skills, `schedule`, `automation`, and `search_marketplace`) with strict restraint boundaries for 1–2 step edits.
- **Prompt parity & privacy invariant test (`tests/theme-invariants.test.mjs`)**: Added automated verification enforcing `< 24,000`-byte rule budgets, 4-section bilingual parity, and zero personal/domain data leakage (`30/30` `node:test` cases).

## [1.6.4] - 2026-12-08

Fixes top-right Side Panel tab strip (`[data-side-panel-strip]`) colliding underneath the floating Maximize Pane, Toggle Side Panel, and custom window-control buttons (`— □ ×`), and unifies the Side Panel header to a continuous `43px` single-row baseline.

### Fixed
- **Top-right Side Panel tab strip overlapping floating window & pane controls (`src/css/80-titlebar-and-calibration.css`)**:
  - Under the collapsed `43px` single-row title bar on Windows/Linux (`data-cd-win-controls="1"`), upstream `[data-side-panel-strip]` still used `height: 40px` and `pr-20` (`80px`), `92px+` short of the docked top-right overlay cluster (`[Maximize Pane]` + `[Toggle Side Panel]` at `right: 104px` + `100px` `[data-testid="custom-window-controls"]` = `172px+`), causing terminal/browser/diff tabs and the `+` New Tab button to collide directly underneath the floating icons with a `3px` bottom-border step.
  - Added dynamic right-hand safe padding `calc(max(72px, var(--right-cluster-width, 76px)) + 104px)` on Windows/Linux (and `max(80px, var(--right-cluster-width, 80px))` on macOS, `8px` inside `[data-bottom-sheet-popup]`), collapsed `[data-testid="side-panel-drag-spacer"]` `min-width` to `0`, hid `[data-testid="right-cluster-fade"]`, and unified `[data-side-panel-strip]` to `height: 43px` (`--strip-row-height: 43px`, `--titlebar-row-height: 43px`, `--sash-line-top: 43px`) with matching `#FAF9F6` / `#191919` surfaces, `1px` `#E5E1D8` / `#353535` bottom hairline, and `-webkit-app-region: no-drag` on interactive tabs/buttons.

## [1.6.3] - 2026-12-08

Permanently centers the left `+` context button vertically and horizontally inside the conversation composer pill across single-line, multi-line, scrolled, and attachment states (`0.00px` center-axis deviation at `100%–200%` DPI scaling).

### Fixed
- **Left `+` button sinking to bottom-left in multi-line conversation composers (`src/css/70-composer-pill-and-home.css`, `80-titlebar-and-calibration.css`)**:
  - Replaced legacy `align-self: end` + `margin: 0 0 7px 9px` (which approximated centering only at `43px` single-line height and pinned `+` to the bottom floor as soon as multiple lines were entered) with grid-native `align-self: center !important; margin: 0 0 0 10px !important; top: auto !important; bottom: auto !important; line-height: 0 !important;` plus explicit `16×16px` `display: block` SVG centering.
  - Locks `+` (`28×28px`, `10..38px`) dead-center horizontally (`cx = 24.0px`) inside the `0..48px` left gutter and dead-center vertically (`|addCy - row2Cy| = 0.00px`) across `1` line (`43px`), `5` lines (`135px`), `14+` scrolled lines (`306px`), and image-attachment states without affecting the dedicated bottom toolbar on the New Chat home card.

## [1.6.2] - 2026-12-08

Fixes white wrapper background bleeding over the `1px` bottom capsule border in light-mode multi-line composers while preserving Windows DirectWrite ClearType subpixel sharpness.

### Fixed
- **Light-mode composer white background overpainting the `1px` bottom capsule border (`src/css/50-light-theme.css`, `70-composer-pill-and-home.css`)**:
  - Removed legacy broad `.surface-composer .rounded-lg` / `.rounded-md` / `.overflow-y-auto` `#FFFFFF` fills from `50-light-theme.css`, which painted the outer `[data-cd-comp-lex="1"]` wrapper (`z-index: 1`, spanning full row height `0..H`) opaque white over `.surface-composer-card::before`'s `1px` border and protruded at fractional DPI scaling.
  - Explicitly locked `.rounded-lg` (`[data-cd-comp-lex="1"]`), intermediate editor wrappers, and attachment rows to `background: transparent` across both chat and home composers while keeping the inner `[data-lexical-editor="true"]` opaque and inset `3px` inside the `1px` capsule border (`2px` physical clearance across 100%–200% DPI scaling, ClearType intact).

## [1.6.1] - 2026-12-08

Responsive narrow-viewport composer gutters (`16px / 16px` symmetric margins at any pane width) and full-row flush-left attachment thumbnail strip alignment (`12px` left inset aligned directly above the `+` button).

### Fixed
- **Narrow-viewport floating composer border collision (`src/css/80-titlebar-and-calibration.css`, `70-composer-pill-and-home.css`)**:
  - Replaced negative-margin card expansion (`width: calc(100% + 32px); margin-left: -18px`, which ate the parent `px-4` padding and caused `-2px` left divider overlap and `2px` right edge crowding when the chat pane was narrowed below `765px`) with responsive outer column sizing (`max-width: calc(max(30vw, var(--max-conversation-width, 48rem)) + 32px)`) and `width: 100%; margin-left: 0` on `.surface-composer-card`. Preserves the exact `765px` centered pill on `1080p` wide viewports while keeping constant `16px / 16px` symmetric left/right breathing room down to `320px`.
  - Added ultra-narrow text-ellipsis truncation (`min-width: 0; max-width: 100%; text-overflow: ellipsis`) on `[data-cd-comp-model="1"]` and `[data-testid="model-selector-trigger"]`, plus `16px` horizontal safe gutters on `body[data-cd-page="home"]` `[data-cd-home="top"]` / `[data-cd-home="bottom"]`.
- **Excessive `46px` left empty gap on pasted/dropped composer image attachments (`src/css/70-composer-pill-and-home.css`, `80-titlebar-and-calibration.css`, `src/js/30-layout-fixes.js`)**:
  - Antigravity mounts its `[data-testid="input-attachment"]` strip inside `[data-cd-comp-editor="1"]`; locking that outer wrapper to `grid-column: 2` previously trapped attachments `46px` from the left border with a half-width bottom divider.
  - Switched `[data-cd-comp-editor="1"]` to `display: contents` (both chat and home views), tagged the Lexical box as `data-cd-comp-lex="1"` (`grid-column: 2; grid-row: 2`), and spanned the attachment strip across `grid-column: 1 / -1; grid-row: 1` (`padding: 10px 12px 2px 12px`, `border-bottom: 0`) so thumbnails align cleanly at `12px` directly above the `+` button, with crisp `38×38px` `8px`-radius thumbnails and solid opaque `[data-testid="input-attachment-remove"]` badges (`backdrop-filter: none`).

## [1.6.0] - 2026-12-07

Full 28-dimension neutral graphite design parity, 240Hz iMessage spatial FLIP launch physics, sub-millisecond Blink `:has()` invalidation stripping (`4.8ms → 0.5ms`), split-pane & cold-boot layout guards, and multi-instance hot-reload self-cleaning.

### Added
- **28-dimension component, prose & low-glare syntax system (`src/css/00-base-and-settings.css`, `10-usage-rail.css`, `20-composer-and-scroll.css`, `30-motion-and-indicators.css`, `40-typography-and-markdown.css`, `50-light-theme.css`, `60-timeline-and-step-plan.css`, `70-composer-pill-and-home.css`, `80-titlebar-and-calibration.css`)**:
  - Neutral graphite dark surfaces (`#191919` canvas, `#1F1F1F` sidebar, `#262626` borderless `14px`-radius user bubbles, `#202020` `1px solid #303030` step-plan/queued/approval cards, `#2C2C2C` composer pill with `#3C3C3C` resting / `#4A4A4A` focused border and `#C6613F` terracotta send button) paired with `#FAF9F6` warm-paper light mode (`199` `body:not(.dark)` blocks).
  - Crisp reading hierarchy (`#ECECEC` prose at `14.88:1` WCAG AAA, `#FFFFFF` `600` headings/bold at `17.58:1`, borderless `#E6E6E6` inline code on `#242424` fill, transparent inline `code` inside borderless flat Markdown tables, `#74ABE2` links with `0.40`-alpha underlines, `3px` lightweight blockquotes, 5-tone low-glare `.markdown-alert` blocks, tactile `2px`-bottom `<kbd>` caps, `<details>` disclosures, KaTeX math blocks, warm amber `<mark>`, and dual-theme low-glare `.hljs-*` / `--syntax-*` code highlighting).
  - Refined interactive widgets: `changed-files-card` diff badges (`#72D071` / `#F17778`) and secondary `Review` pill, `1px` `outline-offset: -1px` inner border on dark attachment thumbnails, `1px #2E2E2E` collapsible thought/tool guide rails, `.agy-takeover-card` & `[data-testid="ask-question-option"]` terracotta active states, `#C6613F` switches, `#D97757` unread dots, `2px #585858` glow-free split sashes, `28px` detached top/bottom scroll fade skirts, `.cd-drag-over` composer drop ring (`src/js/30-layout-fixes.js`), `850ms` `.cd-scroll-flash` turn-navigation target highlight (`src/js/70-tooltip-and-observer.js`), and preserved full-colour `[data-testid="model-selector-icon"]` across focused and unfocused split panes.
- **240Hz spatial FLIP message launch & synchronized stream glide (`src/js/10-graphite-core.js`, `src/css/30-motion-and-indicators.css`)**:
  - Measures live composer origin coordinates on Enter/click and launches the newly mounted user bubble along its physical `(--cd-fly-x, --cd-fly-y)` vector with a 21-point spring curve (`430ms`, `scale(0.86 → 1)`), while gliding preceding visible turns upward (`--cd-stream-push`, `370ms`), firing a `160ms` composer micro-recoil, and catching the incoming agent status row (`70ms` stagger). Automatically bypassed under `prefers-reduced-motion: reduce` or hidden windows.
- **Theme invariant test suite (`tests/theme-invariants.test.mjs`)**: Added 11 automated `node:test` suites covering browser-hole transparency, split-pane header reserve, cold-boot sidebar height caps, adaptive composer grids, full-colour model icon preservation, 28-dimension dark/light tokens, and runtime invalidator stripping (total **28 `node:test` cases**).

### Fixed
- **Sub-millisecond DOM insertion (`4.8ms → 0.5ms`) & 38× idle style-recalc reduction (`src/js/10-graphite-core.js`, `20-usage-rail.js`, `40-selector-optimizer.js`, `src/css/*`)**:
  - Traced Blink's `StyleInvalidatorInvalidationTracking` to three upstream `:has()` rules sharing Chromium's global `pseudo:has` invalidation set (`[data-main-content-body]:has(> [data-testid="bottom-terminal-panel"])`, `.agy-live-dock-slot:has(+ .surface-composer)`, and `ag-custom-fonts` `div:has(> [data-lexical-editor="true"])`), which invalidated ~600 `[data-testid]` descendants on every chat DOM insertion. Stripping the redundant `:has()` rules (with static `.agy-live-dock-slot` and `[data-cd-comp-editor="1"]` replacements) and flattening all remaining 9 `:is()` rules in `src/css/` (`0` unexpanded `:is()` rules after boot) cut `mainContent` insertion from `4.8ms` to **`0.5ms`** (`conversation 0.7ms`, `markdown 0.8ms`, `composer 1.0ms` — `tools/perf/bench.mjs` passes with zero warnings).
  - Replaced `requestIdleCallback` in `40-selector-optimizer.js` with `4ms`-budget `setTimeout(..., 8)` micro-slices so selector flattening never starves during continuous 240Hz token streaming.
  - Added `window.__cdPatchGen` / `window.__cdSelfClean` generational mutex (`00-bus.js`, `90-cleanup.js`) plus `purgeStaleRails` (`data-cd-legacy-parked`) and CSS `> .cd-rail:not([data-cd-gen])` guards (`10-usage-rail.css`, `20-usage-rail.js`), preventing duplicate right-side usage rails and eliminating `MutationObserver` tug-of-war loops across hot reloads without restarting Antigravity.
- **Split-pane top-right window-control overlap, cold-boot sidebar text stacking, missing-`Turbo` composer gap & chat-switch scroll cascade**:
  - Extended `43px` header right-padding reserve (`max(44px, var(--right-cluster-width, 44px)) + 100px - var(--aux-pane-width, 0px)`) to `[data-tiling-pane="top"][data-edge-right] [data-testid="pane-titlebar-toolbar"]` and replaced whole-pane `opacity: 0.75` dimming on unfocused split panes with crisp muted title ink (`#878787`) so body text and model icons never wash out (`80-titlebar-and-calibration.css`).
  - Locked `[data-testid="conversation-row-sidebar"]` to `height: 34px; max-height: 34px; overflow: hidden`, hid cold-boot secondary preview lines, and added `nudgeSidebarVirtualizer` (`30-layout-fixes.js`) to eliminate overlapping row titles on initial launch.
  - Added `data-cd-comp-perm="0"` / `data-cd-comp-ctx="0"` detection in `tagComposers()` (`30-layout-fixes.js`, `70-composer-pill-and-home.css`) so the model selector docks flush right when `Turbo` or the context ring is absent, disabled `[data-testid="agent-embed-iframe"]` height transitions on conversation switch (`60-timeline-and-step-plan.css`) and tightened `80-new-divider.js` mount settle (`40ms`) to stop waterfall scroll jumps, and switched menus/popovers/tooltips (`.agy-overlay`) to `0ms` rigid desktop appearance (`00-base-and-settings.css`).

## [1.5.2] - 2026-12-07

Desktop-native finishing touches: symmetric top/bottom scroll fade skirts, directional popover `transform-origin` anchoring, empty-listbox ghost guard, surface-adaptive inline code badges, warm terracotta text selection, and bottom-bar ClearType layer preservation.

### Fixed
- **Empty / inert `[role="listbox"]` ghost border & `transition: all` (`src/css/00-base-and-settings.css`, `50-light-theme.css`)**: Excluded `:empty` and `[data-base-ui-inert]` listboxes (such as idle Lexical typeahead containers) from popover padding, border, and shadow rules, and replaced unguarded `transition: all` on non-overlay menus/listboxes with `opacity 90ms, transform 90ms`.
- **Bottom-bar 1080p LCD ClearType subpixel layer (`src/css/20-composer-and-scroll.css`)**: Restored the floating composer host's dedicated opaque compositing layer (`will-change: opacity` from `70-composer-pill-and-home.css`) so Row-3 model and permission labels are never squashed into adjacent transparent overlays on Windows 1x LCD displays.
- **Inline code legibility inside user message bubbles (`src/css/40-typography-and-markdown.css`)**: Switched inline `code` (across both `[data-markdown-root]` and `[data-testid="user-message-content"]`) from flat `#242424` / `#ECEAE4` to surface-adaptive translucent fills with a `1px` micro-border (`rgba(255, 255, 255, 0.065)` + `0.075` border in dark; `rgba(26, 25, 24, 0.055)` + `0.08` border in light, `5px` radius) so badges stay crisp on canvas, blockquotes, and user bubbles alike.

### Changed
- **Top `16px` scroll fade skirt (`src/css/20-composer-and-scroll.css`)**: Added a zero-repaint `16px` top gradient skirt beneath the titlebar (`[data-testid="conversation-view"] > .relative.self-stretch.flex-grow::before`, automatically bypassed on `home` and `browser-hole` views, `right: 14px` clear of the overlay scrollbar) so scrolled chat lines dissolve smoothly instead of clipping abruptly against the header border.
- **Directional popover growth anchoring & tactile keycap polish (`src/css/00-base-and-settings.css`, `50-light-theme.css`)**:
  - Bound `.agy-overlay` `transform-origin` to `data-side` (`top` / `bottom` / `left` / `right`) and `data-align` (`start` / `center` / `end`) so menus expand physically from their trigger edge.
  - Replaced cold-blue `::selection` and `:focus-visible` outlines with warm terracotta selection highlights (`rgba(217, 119, 87, 0.28)` dark / `rgba(198, 97, 63, 0.18)` light) and neutral graphite focus rings, plus subtle `1px` keycap bevel highlights on enabled `[data-testid="send-button"]`.

## [1.5.1] - 2026-12-07

Zero-interference scroll/typing hot-paths for both low-end integrated GPUs and 240Hz displays, asymmetric micro-switch button damping (`0ms` press / `70–75ms` rebound), concentric menu geometry (`12px = 8px + 4px`), and dual-layer composer focus lock-in.

### Fixed
- **Scroll & typing main-thread zero-wake (`src/js/00-bus.js`, `10-graphite-core.js`, `30-layout-fixes.js`, `70-tooltip-and-observer.js`)**:
  - Moved `_syncWinControls()` out of `scan()` and `_bus.slowTicks` onto `window.resize` (`rAF`-coalesced), eliminating a `9.3ms` synchronous `UpdateLayoutTree` reflow during virtualized chat scrolling.
  - Short-circuited `[data-lexical-editor="true"]`, `[data-ag-plugin-ui]`, and `[data-testid="conversation-list-sidebar"]` mutations at the very top of `rootObserver` (before `attributes` dispatch), and `rAF`-coalesced `_bus.syncSbSpin` so typing and sidebar hover/scroll add near-zero JS overhead (`~0.11ms/frame` total across 60 continuous scroll frames).
  - Replaced broad `node.firstElementChild` / `rn.firstElementChild` status wakeups with targeted `STATUS_HIT_SEL` checks and localized `_bus.evalEmbed`, stopping routine virtual-scroll message mounts/unmounts from waking `statusKick`, `railKick`, or `dividerKick`.
- **Residual `transition: all` & idle `will-change` VRAM layers (`src/css/20-composer-and-scroll.css`, `30-motion-and-indicators.css`, `40-typography-and-markdown.css`)**:
  - Locked `.agy-user-bubble`, `[data-testid="step-plan"]`, and `[data-testid="queued-messages-card"]` to `background-color` + `border-color` (`80ms`) instead of `transition: all`.
  - Cleared permanent `will-change: opacity` on the floating composer host (`will-change: auto !important`) and idle `.cd-mdot` nodes to reduce VRAM layer promotion on low-end integrated GPUs and preserve ClearType subpixel crispness.

### Changed
- **Asymmetric mechanical-switch button damping (`0ms` press / `70–75ms` crisp rebound)**:
  - Icon action buttons (`+`, send/cancel/voice, titlebar icons, code-copy, message actions, sidebar row icons) snap to `scale(0.95)` in `0ms` on `:active` and rebound cleanly in `75ms`; pill triggers (`model-selector-trigger`, `permissions-selector-trigger`, quota pill) snap to `scale(0.982)` in `0ms` and rebound in `70ms`; timeline collapsibles snap to `scale(0.992)` with `90ms` chevron rotation (all disabled automatically under `prefers-reduced-motion: reduce`).
- **Composer focus lock-in & concentric menu radii (`12px = 8px + 4px`)**:
  - Added `border-color 85ms` + `box-shadow 105ms` transitions and short-radius dual-layer focus shadows directly onto `.surface-composer-card::before` (chat & home, dark & light).
  - Unified `[role="menu"]` / `[role="listbox"]` outer radius (`12px`), padding (`4px`), inner item radius (`8px`), and crisp `:active` press fills (`#343434` dark / `#E2DDD2` light).

## [1.5.0] - 2026-12-07

Major 240Hz responsiveness, leak-free compositor-thread animation, cross-platform global typography, and tactile surface-tolerance overhaul.

### Fixed
- **Long-session frame-time collapse from leaked infinite WAAPI animations (`src/js/60-status-stages.js`, `src/css/30-motion-and-indicators.css`)**:
  - Replaced the 60Hz 288-frame JavaScript `DotEngine` (`iterations: Infinity` WAAPI animations whose cleanup paths could leak detached `DocumentTimeline` entries and degrade 240Hz sessions into ~40ms/frame `serviceAnimations` stalls) with pure CSS compositor-thread `@keyframes` (`cd-mdot-wave`, `cd-mdot-spin`, `cd-mdot-pulse`, `cd-mdot-wait`) driven by `data-cd-dot-state="thinking|running|reading|editing|waiting"`. Native 240Hz smooth interpolation, automatic destruction on node removal, paused when the window is hidden, and disabled under `prefers-reduced-motion: reduce`.
  - Tightened `riseUserBubble` (`100ms`, `translateY(5px)`) with explicit `cancel()` on finish and cleared retained DOM references on conversation switch / teardown (`src/js/10-graphite-core.js`).
- **Synchronous layout reflows & periodic full-DOM scans (`src/js/00-bus.js`, `src/js/30-layout-fixes.js`, `src/js/70-tooltip-and-observer.js`, `src/js/80-new-divider.js`)**:
  - Eliminated all `getClientRects()` calls (`00-bus.js` switched to `offsetWidth > 0`; `80-new-divider.js` fast-paths single-pane views without forced layout), scoped `pointerdown` capture snapshots strictly to conversation-switch triggers, bounded turn-block collection to the trailing 16 turns, removed `80-new-divider.js` and `60-status-stages.js` from `_bus.slowTicks`, converted `30-layout-fixes.js` slow-tick into lightweight `pruneViews()`, and relaxed tooltip fallback sweep to `4000ms`.
- **Cross-platform typography pollution & Windows streaming shaping drag (`src/css/40-typography-and-markdown.css`, `src/css/80-titlebar-and-calibration.css`, sidebar modules)**:
  - Separated `:root` default font stacks (`-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, "PingFang SC", "Hiragino Sans", "Apple SD Gothic Neo", "Noto Sans CJK SC", "Noto Sans", sans-serif` and `"SF Mono", ui-monospace, Menlo, Monaco, ...`) from Windows-scoped `html[data-ag-os="win32"]` / `html[data-cd-os="win"]` stacks (`"Segoe UI Variable", "Segoe UI", "Microsoft YaHei UI", ...` and `"Cascadia Mono", Consolas, ...`), and removed non-Win32 hardcoded `Segoe UI` and unscoped `-webkit-font-smoothing: subpixel-antialiased` so macOS Retina and Linux users keep native typography and rendering.
  - Changed `text-rendering: optimizeLegibility` to `text-rendering: auto` to eliminate high-cost kerning/ligature layout passes during streaming output.

### Changed
- **240Hz crisp tactile motion scale & zero hover trails (`src/css/40-typography-and-markdown.css`, `00-base`, `10-usage-rail`, `50-light-theme`, `60-timeline`, `70-composer`, `80-titlebar`)**:
  - Calibrated motion tokens to `--cd-dur-instant: 50ms`, `--cd-dur-ui: 95ms`, `--cd-dur-enter: 150ms`; enforced global `0ms` `:active` press response across buttons, menu/listbox items, sidebar rows, usage rail, and composer actions; removed `transition: all` on hot paths; removed sluggish hover trails (`transition: none !important`) on sidebar rows, nav items, project headers, `Settings`, `Show More`, and menu/option items; tightened overlay/dialog entrance (`95–120ms`) and restrained primary button `:active` press (`scale(0.97)`).
  - Added safe CSS containment (`contain: layout style` on `[data-testid="conversation-list-sidebar"]`; `contain: style` on `[data-testid="user-message"]`, `[data-markdown-root]`, and `[data-testid="step-plan"]`).
- **Dark & Light 1px precision surface tolerances**:
  - Added restrained `1px` edge definition and `inset 0 1px 0` top micro-highlights across user message bubbles, queued-message cards, step-plan cards, floating composer resting/focus borders, menus/listboxes, and Overview surfaces in both Dark Graphite and Warm Paper Light modes.

## [1.4.3] - 2026-12-07

Fixes the built-in live browser view being obscured by opaque root backgrounds, aligns the floating composer when the native Overview panel is open, and hardens third-party overlay compatibility.

### Fixed
- **Built-in live browser pane blank dark/light screen (`WebContentsView` browser-hole guard)**:
  - Removed the unconditional opaque `background-color` from `html[data-ag-theme-mode="dark"]` (`src/css/00-base-and-settings.css`) and unscoped light `body:not(.dark)` (`src/css/40-typography-and-markdown.css`), moving canvas backgrounds onto `body:not([data-has-browser-hole="true"]):not([data-has-drawer-browser-hole="true"]):not([data-has-three-layer-browser-hole="true"])`.
  - Added explicit high-specificity transparent overrides (`--body-background: transparent !important; background-color: transparent !important`) for `body[data-has-browser-hole="true"]`, `data-has-drawer-browser-hole`, `data-has-three-layer-browser-hole`, and `.theme-standalone[data-has-browser-hole="true"]` so the underlying Electron `WebContentsView` shows through in both dark and light modes.
  - Added browser-hole guards to macOS `.agy-shell` (`src/css/80-titlebar-and-calibration.css`) and dark/light `.bg-sidebar` (`:not(.browser-hole-ancestor)`).
- **Floating composer shifted right when the native Overview panel is open**: Mirrored the native `--overview-panel-reserve` right reserve (`box-sizing: border-box; padding-right: calc(var(--overview-panel-reserve, 0px) + 1rem)`) and synced the `500ms var(--ease-expo-out)` transition on the absolutely positioned composer host (`src/css/20-composer-and-scroll.css`) so chat prose and composer stay centered on the same axis under narrow viewports or scaled displays.
- **Odd-width left pixel-snap alignment**: Preserved `--conversation-nav-reserve` inside `data-cd-odd-w="1"` `padding-left` (`calc(var(--conversation-nav-reserve, 0px) + 17px)`).
- **Defensive compatibility with third-party composer overlays (e.g. Agy Powertools)**: Excluded `[data-agy-powertools-root]`, `.agy-quota-halo-root`, `.voice-glow-ring`, `aria-hidden="true"`, `[data-testid^="holiday-"]`, and `.absolute`/`.pointer-events-none` overlays from `tagComposers()` attachment tagging (`data-cd-comp-att`), and extended ring hiding to `.surface-composer [data-agy-powertools-root="ring"]` in case `display: contents` causes third-party ring nodes to mount outside `.agy-composer-footer`.

## [1.4.2] - 2026-12-07

Full Warm-Paper light-theme left-sidebar parity: removes nested `.bg-sidebar` right-border artefacts and aligns sidebar layout, typography, and soft hover with dark mode.

### Fixed
- **Stray right-edge border lines on light-mode sidebar headers & project rows**: Added `body:not(.dark) .bg-sidebar .bg-sidebar { border-right: 0 !important; }` (matching dark mode) so inner section headers (`Pinned` / `Projects`) and rounded `[data-project-card="true"]` buttons no longer render stray `1px` vertical/curved border artefacts beside the scrollbar (`8 → 0` inner borders), while preserving the outer sidebar's `1px solid #E2DDD3` divider.
- **Full light-mode sidebar layout & typography parity**:
  - Replaced folder icons with CSS chevrons (`⌄` / `›`), removed the `20px` conversation row indent (`.pl-5`), hid row timestamp labels (`.agy-row-status .opacity-60`), unified row/nav/footer height to `34px` (`30px` project headers), and replaced native `450` / `520` faux font weights with crisp integer `400` / `500` on opaque warm-paper surfaces (`#F2F0EA` base, `#EAE6DE` soft borderless hover, `#E2DDD2` selected + `1px` subtle `0.08` inset edge, `#DCD7CB` active) to preserve Windows 1080p LCD ClearType.
  - Added light-mode overlay scrollbar thumb toning (`rgba(26, 25, 24, 0.16)` / `0.30`), bottom `Settings` bar parity (`[data-cd-sb-foot="1"]`), and synced `--row-bg` / `--cd-row-fill` fades (`1px` inset-safe).
- **Project-header hover action icon chips (dark & light)**: Exempted `.group\/header button.agy-button-icon` (e.g. `Project options`) alongside `.agy-row-actions button` from the scroll-container `button.text-muted-foreground` solid fill so icon buttons sit transparently over hovered project rows.

## [1.4.1] - 2026-12-07

Softer dark sidebar hover polish, Blink adjacent-sibling scroll-performance fix, and bottom composer `Turbo` spacing fix.

### Changed
- **Softer dark sidebar hover**: Lowered dark sidebar `:hover` fill from `#2C2C2C` to opaque `#262626` (keeping Windows 1080p LCD ClearType intact), removed the double bright inset border (`0.08` + `0.05` → `box-shadow: none`), softened hover ink to `#EDEDED`, and raised transition duration to `140ms` across conversation rows, top nav items, project headers, `Show More` buttons, and bottom `Settings` (with `--row-bg` / `--cd-row-fill` synced). Active selected row (`#353535` + `0.07` inset border) is unchanged.

### Fixed
- **Dark blocks behind sidebar row action icons**: Prevented `[data-sidebar-scroll-container="true"] button.text-muted-foreground` from painting solid `#1F1F1F` pills behind `.agy-row-actions` buttons (`Archive` / `More options`); icons now sit transparently on the row and show a subtle `rgba(255, 255, 255, 0.07)` wash only when directly hovered.
- **Left sidebar virtual-scroll lag (40–80× faster row insertion on clean DOM)**:
  - Replaced three generic `+ div` / `+ .h-px + div` adjacent-sibling selectors that set Blink's sticky `ChildrenAffectedByDirectAdjacentRules` flag on the virtual list parent (`conversation-list-sidebar > div`, causing full-subtree restyles on prepend/remove: `16.4ms` → `0.2–0.4ms`): sidebar footer separator/container (`data-cd-sb-foot-sep` / `data-cd-sb-foot`), expanded collapsible rail (`data-cd-exp-rail`, microtask-synced on `aria-expanded`), and main chat tail spacer (`data-cd-tail-spacer`). *(Existing mounted windows clear the one-way Blink flag after reloading the window or remounting the sidebar.)*
  - Short-circuited `rootObserver` on routine `conversation-list-sidebar` virtual-row `childList` churn so scrolling no longer wakes main-pane `statusKick` / `railKick` / `dividerKick` (`evaluate()` `getClientRects()` forced recalc `17.5–19.4ms`), cutting scroll frame time roughly in half even before window reload (`69.9ms → 35.6ms` programmatic; `66.1ms → 42.8ms` wheel).
  - Guarded `syncSidebarScrollTop()` so `--cd-sb-top` and `--cd-sb-nav-h` are written only when changed, eliminating a `17.2ms` periodic full-sidebar restyle every 2s.
- **Composer bottom bar `Turbo` / context-ring overlap**: Widened the non-home Grid 4th column from `28px` to `40px` (`22px` ring + `18px` right margin) with `auto` 3rd column and `margin-right: 6px` on `[data-testid="permissions-selector-trigger"]`, shifting `Turbo` left by `~16px` (`Turbo ↔ ring`: `-6px` overlap → `10px`; `model ↔ Turbo`: `29px` → `13.7px`) with zero shift on the ring right edge (`1293.5px`) or pill action icons.

## [1.4.0] - 2026-12-07

Manual, zero-telemetry one-click updater and full English/Chinese Keep a Changelog parity.

### Added
- **Manual release checker & updater (`scripts/update.mjs`, `update.bat`, `update.sh`)**:
  - Strictly user-initiated — contacts GitHub Releases API only when invoked (`Antigravity` runtime stays 100% offline with zero network calls).
  - Supports `--check` (read-only status check), `--json` (machine-readable output for scripts & AI Agents), `--force`, `--dry-run`, `--lang <en|zh>`, `--with-prompt`, `--prompt-lang <zh|en>`, `--skip-prompt`, and `--home <dir>`.
  - Verifies **SHA-256 prefixes** of extracted artifacts against the Release notes checksum table before invoking the transactional backup installer; aborts with exit code `1` and zero disk writes on any mismatch.
  - Enforces strict tag-format regex, GitHub host allowlist, symlink/zip-slip path containment checks, and proxy-aware `curl` download with `fetch` fallback.
- **English & Chinese Keep a Changelog parity**: Promoted root [CHANGELOG.md](CHANGELOG.md) to English (global repository convention) and added [CHANGELOG.zh-CN.md](CHANGELOG.zh-CN.md) with matching version history.
- **npm convenience scripts**: Added `npm run check-update` and `npm run update-theme`.
- **Offline updater tests**: Expanded `tests/installer.test.mjs` to **17 `node:test` cases**, testing `--help`, `--check --json` (up-to-date vs newer), `--dry-run`, full sandbox upgrade + `uninstall.mjs` rollback, and tampered SHA-256 rejection against a local loopback mock HTTP server (zero external network required in CI).

### Changed
- Documented update notifications (**GitHub Watch → Custom → Releases**), manual updater usage, and how upstream Antigravity updates interact with the `user/` layer in [README.md](README.md), [README.zh-CN.md](README.zh-CN.md), [SECURITY.md](SECURITY.md), and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
- Updated `scripts/lint.mjs` to syntax-check `scripts/update.mjs`.
- Refreshed `docs/banner.png` (`2560×1280`) version pill to `v1.4.0`.

## [1.3.0] - 2026-12-07

Global localization, native `Overview` auto-yield, bilingual companion prompts, and open-source repository governance.

### Added
- **5-locale localization across all Graphite UI (`en` · `zh-CN` · `zh-TW` · `ja` · `ko`)**:
  - Unified locale detection (`_bus.getLocale` / `_bus.normLocale`) in `src/js/00-bus.js`.
  - Expanded right-side usage rail `DICT` to 5 locales × `51` keys with consistent localized duration/call units, bidirectional `locSub` and `locRawLabel` fallback mapping, and a 1-click footer toggle (`EN ↔ host locale`).
  - Localized wave unread divider (`New` / `新消息` / `新訊息` / `新着` / `새 메시지`) and `aria-label`, instant loading placeholder, status verb regexes, tooltip suppression, and Settings label filter (compatible with both native Antigravity and runtime i18n translations).
- **English companion prompt**: Added [prompts/GEMINI.en.md](prompts/GEMINI.en.md) alongside Chinese [prompts/GEMINI.md](prompts/GEMINI.md).
- **Installer CLI flags**: Added `--prompt-lang <zh|en>`, `--lang <en|zh>`, strict missing/invalid option validation, `promptLang` manifest metadata, and `npm run install-full:en`.
- **CI L10n parity gate**: `scripts/lint.mjs` verifies 100% key parity and `{n}` placeholders across all 5 locales and checks relative links in all Markdown files.
- **Repository governance**: Added [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), `.editorconfig`, `.github/PULL_REQUEST_TEMPLATE.md`, and `.github/ISSUE_TEMPLATE/` (`bug_report.yml`, `platform_report.yml`, `config.yml`).

### Fixed
- **Native `Overview` collision**: Removed the `margin-right: 327px` offset that pushed Antigravity's native `.animate-overview-panel` over conversation prose (`33px` overlap at 1080p). Opening `Overview` now sets `data-cd-overview-open="1"` and automatically folds `.cd-rail` (`131px` clear margin to prose), restoring it when dismissed. Clicking the usage icon or pressing `Ctrl+Shift+U` while `Overview` is open dismisses only the active `aria-pressed="true"` `Overview` button (split-pane safe).

### Security
- Generalized `scripts/lint.mjs` privacy patterns to scan for universal API tokens, private-key headers, and local OS home paths.

## [1.2.0] - 2026-12-07

Modular source architecture, zero-dependency build & lint pipeline, 3-OS CI, safe opt-in prompt, and cross-platform fixes.

### Added
- **Modular source tree**: Losslessly split `theme/custom.css` into `src/css/` (9 modules) and `theme/custom.js` into `src/js/` (10 modules), ordered by `src/manifest.json`.
- **Zero-dependency tooling**: Added `scripts/build.mjs` (`--check`) and `scripts/lint.mjs` enforcing `:has() === 0`, active `backdrop-filter: blur() === 0`, fractional `.5px` `font-size === 0`, `font-weight: 450 === 0`, balanced braces, `MutationObserver <= 1`, `setInterval <= 1`, LF normalization (`.gitattributes`), and privacy rules — plus transparent static counts.
- **Automated tests & 3-OS CI**: Added `tests/installer.test.mjs` (9 `node:test` cases) and `.github/workflows/ci.yml` (`ubuntu-latest`, `macos-latest`, `windows-latest`, Node 22).
- **Offline model-icon SVG fallback**: Inline geometric 4-point star (`data:image/svg+xml`) via `data-cd-model-fallback="gemini"` rendered only when Antigravity's remote `gstatic.com` `[data-testid="model-selector-icon"]` fails to load or unmounts (`naturalWidth === 0`).

### Changed
- **Safe opt-in `GEMINI.md`**: Default installs now modify only the theme skin and `config.json`. Pass `--with-prompt` (or `npm run install-full`) to also install the companion prompt (`--skip-prompt` preserved as backwards-compatible alias).
- Refreshed `docs/banner.png` (`2560×1280`), toned down README copy, clarified `0 .5px font-size` badge accuracy, added a platform support matrix, and synced `docs/ARCHITECTURE.md` and `docs/DESIGN.md`.

### Fixed
- **Platform-aware `43px` title bar (`data-cd-os` / `data-cd-win-controls`)**: Collapses the menu row only on Windows/Linux; preserves macOS native traffic-light safe-area, blends `.agy-shell` background to `var(--cd-surface-0)` (fixing the top dark strip), omits the `104px` right-hand reserve when no custom window controls exist, and preserves `-webkit-font-smoothing: antialiased` on macOS HiDPI (`>= 1.5dppx`).

## [1.1.0] - 2026-12-07

Major visual, DirectWrite ClearType, compositor-thread motion, and reliability update.

### Added
- Single-row `43px` title bar (`cy = 21.5px` baseline, dark & light parity).
- Compositor-thread `DotEngine` (60Hz pre-sampled parametric WAAPI loops), 2× supersampled comet spinner, 3-state step-plan cards, and debounced wave `New` unread divider.
- Right-side usage rail (`Ctrl+Shift+U`) with `~480ms` streaming throttle, diff-skip, and default collapsed detail rows.
- Companion global prompt (`prompts/GEMINI.md`) and AI Agent one-link install guide.
- Full warm-paper Light mode parity (`#FAF9F6`, `68` `body:not(.dark)` blocks).

### Fixed
- 5-region Windows 1080p DirectWrite ClearType calibration (`76.3% – 91.4%`; composer lifted from `14.1%` to `90.6%`).
- `AutoScroll` blank-viewport bug after pressing Enter in long chats (`scrollHeight === contentRef.offsetHeight`).
- `toggle-aux-sidebar` overlap with close button and `#1F1F1F` wrapper seam.
- Running-state bottom clearance raised (`+28px → +64px`), duplicate `48px` native bottom fade hidden, dark-mode `voice-live-pill` SVG fill fixed (`#C2C2C2`).

## [1.0.2] - 2026-12-06

### Fixed
- Unified top-right window-control area background from `#1F1F1F` to `#191919`.

### Added
- Before/after comparison demo image (`docs/compare.png`).

## [1.0.1] - 2026-12-05

### Changed
- Moved repository to `suzhe-ai` organization as `suzhe-graphite`.
- Changed license from MIT to Apache License 2.0 and added [NOTICE](NOTICE).
- Split documentation into English primary README and Simplified Chinese `README.zh-CN.md`.

## [1.0.0] - 2026-12-05

### Added
- Initial public release: neutral graphite dark theme, typography, motion with `prefers-reduced-motion`, Blink global invalidator stripping, Markdown style deduplication, manifest-backed installer/uninstaller, and CDP `tools/perf/bench.mjs`.

[1.7.17]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.16...v1.7.17
[1.7.16]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.15...v1.7.16
[1.7.15]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.14...v1.7.15
[1.7.14]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.13...v1.7.14
[1.7.13]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.12...v1.7.13
[1.7.12]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.11...v1.7.12
[1.7.11]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.10...v1.7.11
[1.7.10]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.9...v1.7.10
[1.7.9]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.8...v1.7.9
[1.7.8]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.7...v1.7.8
[1.7.7]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.6...v1.7.7
[1.7.6]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.5...v1.7.6
[1.7.5]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.4...v1.7.5
[1.7.4]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.3...v1.7.4
[1.7.3]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.2...v1.7.3
[1.7.2]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.1...v1.7.2
[1.7.1]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.0...v1.7.1
[1.7.0]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.21...v1.7.0
[1.6.21]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.20...v1.6.21
[1.6.20]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.19...v1.6.20
[1.6.19]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.18...v1.6.19
[1.6.18]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.17...v1.6.18
[1.6.17]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.16...v1.6.17
[1.6.16]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.15...v1.6.16
[1.6.15]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.14...v1.6.15
[1.6.14]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.13...v1.6.14
[1.6.13]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.12...v1.6.13
[1.6.12]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.11...v1.6.12
[1.6.11]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.10...v1.6.11
[1.6.10]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.9...v1.6.10
[1.6.9]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.8...v1.6.9
[1.6.8]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.7...v1.6.8
[1.6.7]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.6...v1.6.7
[1.6.6]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.5...v1.6.6
[1.6.5]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.4...v1.6.5
[1.6.4]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.3...v1.6.4
[1.6.3]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.2...v1.6.3
[1.6.2]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.1...v1.6.2
[1.6.1]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.0...v1.6.1
[1.6.0]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.5.2...v1.6.0
[1.5.2]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.5.1...v1.5.2
[1.5.1]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.5.0...v1.5.1
[1.5.0]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.4.3...v1.5.0
[1.4.3]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.4.2...v1.4.3
[1.4.2]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.4.1...v1.4.2
[1.4.1]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.4.0...v1.4.1
[1.4.0]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.0.2...v1.1.0
[1.0.2]: https://github.com/suzhe-ai/suzhe-graphite/releases/tag/v1.0.2
[1.0.1]: https://github.com/suzhe-ai/suzhe-graphite/releases/tag/v1.0.1
[1.0.0]: https://github.com/suzhe-ai/suzhe-graphite/releases/tag/v1.0.0
