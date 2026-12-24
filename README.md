<p align="center">
  <img src="docs/banner.png" alt="suzhe-graphite — Neutral graphite design layer · ClearType typography · Measured rendering fixes" width="100%">
</p>

<p align="center">
  <b>English</b> · <a href="README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <a href="https://github.com/suzhe-ai/suzhe-graphite/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/suzhe-ai/suzhe-graphite/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="License: Apache-2.0" src="https://img.shields.io/badge/license-Apache--2.0-0071e3"></a>
  <img alt="Google Antigravity 2.34–2.43+" src="https://img.shields.io/badge/Antigravity-2.34--2.43%2B-1d1d1f">
  <img alt="Version 1.7.41" src="https://img.shields.io/badge/version-1.7.41-6e6e73">
  <img alt="5 Locales" src="https://img.shields.io/badge/i18n-EN%20%C2%B7%20%E7%AE%80%20%C2%B7%20%E7%B9%81%20%C2%B7%20JA%20%C2%B7%20KO-4c8bf5">
  <img alt="Node.js 22+" src="https://img.shields.io/badge/node-%3E%3D22-3c873a">
  <img alt="Dark & Light" src="https://img.shields.io/badge/theme-Dark%20%26%20Light-303030">
  <img alt="Zero :has(), blur(), and .5px font-size" src="https://img.shields.io/badge/CSS-0%20:has()%20%C2%B7%200%20blur()%20%C2%B7%200%20.5px%20font--size-c6613f">
</p>

<h1 align="center">suzhe-graphite</h1>

<p align="center">
  <b>A neutral graphite design layer, rendering-performance patch, and optional workflow prompt for Google Antigravity Desktop.</b><br>
  Ships with its own standalone zero-dependency loopback CDP hot-reload runtime (<code>scripts/daemon.mjs</code>), modular source files, zero-dependency build &amp; lint checks, automated installer tests, 3-OS CI, and one-command byte-exact rollback.
</p>

<p align="center">
  <a href="#install">Quick Install</a> ·
  <a href="#option-1-hand-the-link-to-an-ai-agent-recommended">AI Agent Install</a> ·
  <a href="#why-suzhe-graphite">Comparison</a> ·
  <a href="#core-engineering-details">Engineering Details</a> ·
  <a href="#platform-support">Platform Matrix</a> ·
  <a href="#localization--ui-language">Localization</a> ·
  <a href="#architecture--safety">Architecture</a> ·
  <a href="#updating">Updating</a> ·
  <a href="#uninstall">Uninstall</a>
</p>

---

<p align="center">
  <img src="docs/compare.png" alt="Same app, same conversation. Left: Antigravity default. Right: with suzhe-graphite." width="100%">
  <br><sub>Same app, same conversation (left: Antigravity default; right: suzhe-graphite v1.7.41 Windows dark showcase — single-row 44px title bar, bottom-left account &amp; circular quota ring, 6×6px phase-locked sidebar breathing dots &amp; halo-free solid unread blue dots, multi-image conversation lightbox with wheel &amp; 4-way keyboard browsing, auto-provisioned variable Inter + Noto Sans SC + Google Sans Code typography with 0.9em weight-inheriting inline code &amp; 24px CJK leading, single-observer zero-reflow Simplified Chinese UI localization with bottom-right UI Language [中文 | EN] segmented switcher, Antigravity 2.43.0 external-image &amp; workspace-trust surfaces, 0.1ms zero-subtree-invalidation instant thread &amp; Home switching with warm Frame-0 reveal &amp; Antigravity-only daemon filtering, zero-flash Frame-0 .txt cards, zero-bounce Enter &amp; direct card sending, 2s-gated adaptive linear token smoothing &amp; full live execution status states, zero-flash Invalid embed gate, zero-reload pooled tail cards, stepped step-plan convergence, 3s S-curve composited GPU shimmer, terminal ask auto-stop &amp; wait-isolated thinking timer, non-overlapping home toolbar &amp; flush Ask placeholder, workspace folder menu, and high-contrast single-row Usage &amp; Context rail).</sub>
</p>

> [!NOTE]
> **Independent Open-Source Project**: Maintained by [Suzhe AI](https://suzhe.ai). Not affiliated with Google or any third-party vendor. Built with an original neutral graphite design system, precision typography scale, and measured Blink rendering optimizations — **zero proprietary fonts, brand assets, runtime external network calls, or private configurations are committed to this repository**. During `install.mjs` / `update.mjs`, the installer automatically fetches and SHA-256 verifies official SIL OFL-1.1 variable fonts (`Inter`, `Noto Sans SC`, `Google Sans Code`) into your per-user font folder and local loopback cache (pass `--skip-fonts` to opt out) so every machine renders with identical `wght 360` optical clarity 100% offline at runtime.

## At a Glance: Measured Numbers

Runtime metrics captured on Windows 11 (`1920×1080`, 96 DPI / 1× scale, Antigravity 2.42.0, 240Hz display); static counts verified automatically by `node scripts/lint.mjs` on every push:

| Metric | Measured Value | Details |
|---|---|---|
| **Title bar geometry** | **Single-row `44px` · `cy = 22.0px`** | Platform-aware (`data-cd-os` / `data-cd-win-controls`): collapses menu row on Win/Linux across all 5 shell tracks (`±0.0px` across 15 controls); preserves native traffic-light safe-area and surface fill on macOS |
| **Windows ClearType coverage** | **`76.3% – 91.4%` across 5 regions** | Composer lifted from `14.1%` to `90.6%` (placeholder `91.4%`, typed text `80.5%`, model bar `87.4%–91.8%`) |
| **Hard static CSS gates** | **`0` `:has()` · `0` `blur()` · `0` `.5px` font-size · `0` dead overrides** | `13,253` lines (`497.9 KB`, 9 modules in `src/css/`), zero `font-weight: 450`, `0` overridden declarations (`scripts/css-parse.mjs`), `0` global `:last-child` / `:not([data-cd-switching])` subtree invalidators, `0` `:is(*` universal wildcards |
| **DOM insertion &amp; switch reflow** | **`0.0 – 0.4 ms` insert · `0.1 ms` switch attr** | `view[data-cd-switching]` `0.1ms / 0.0ms`, `vp[data-cd-vp-hydrating]` `0.1ms / 0.1ms`, `body[data-cd-page="home"]` `3.8ms / 4.1ms` (down `-97.9%` to `-99.9%` on live Antigravity `2.43.0`) |
| **Status &amp; shimmer fluidity** | **`0%` still frames · `3s` S-curve shimmer · `0ms` phase-locked sidebar dots** | Dual-layer `3000ms` S-curve GPU shimmer (`-94%` shimmer CPU) + `1.2s` phase-locked `6×6px` sidebar breathing dots (running &amp; background tasks) + `2s`-gated `100ms` adaptive linear token smoothing &amp; wait-isolated work timer |
| **Runtime scheduling footprint** | **`1` Observer + `1` Timer** | `19,736` lines (`1,028.1 KB`, 25 modules in `src/js/`) housing **9 subsystems** on one `_bus` dispatcher (`__cdPatchGen` hot-reload mutex); FastDOM batched read→write pipelines |
| **Localization &amp; Chinese UI** | **5 locales (`71` keys) + `7,801` zh-CN UI entries** | Auto-enables Simplified Chinese UI on `zh` systems (`uiLang: "auto"`) via single-observer zero-reflow DOM translation (`1.9ms` lossless EN restore) + bottom-right `UI Language [中文 \| EN]` switcher — parity &amp; MIT attribution checked by CI |
| **Automated verification** | **102 `node:test` cases · 3-OS CI** | `build:check`, `lint` (incl. L10n parity &amp; MIT dictionary gate), 80 theme-invariant &amp; 22 installer/daemon/updater tests run on `ubuntu-latest`, `macos-15-intel`, and `windows-latest` (Node 22) |
| **Injection tradeoff (transparent)** | **`5,526` `!important` · `10` non-font `.5px` values** | Zero-source runtime injection over upstream ID-weighted rules uses `2,263` 3-tier &amp; `997` 4-tier `#cd` specificity prefixes and `10` hairline border/mask `.5px` values — all tracked by `npm run lint` |

## Why suzhe-graphite?

Typical theme snippets only swap colours and corner radii — often degrading font clarity, triggering style-recalculation spikes, or breaking virtualized scroll containers. `suzhe-graphite` addresses **8 recurring practical issues**:

| Pain Point | Default Antigravity / Typical CSS Skins | `suzhe-graphite 1.7.41` |
|---|---|---|
| **"Double-forehead" header &amp; macOS bar** | Stacked menu bar + title bar; naïve collapse causes a top black strip on macOS | **Platform-aware `44px` header**: Win/Linux unified 5-track drag row (`cy = 22.0px`, `±0.0px`) with docked `min / max / close`; macOS keeps native safe-area, blends `var(--cd-surface-0)`, and drops the `104px` right reserve when no custom controls exist |
| **Missing model icon offline / blocked network** | Remote `gstatic.com` icon silently unmounts on React `onError`, leaving blank text | **Offline geometric SVG fallback**: original inline 4-point star (`data:image/svg+xml`) activates only when the native `<img>` fails to load or is missing (`naturalWidth === 0`) |
| **Blurry 1080p Windows text** | Semi-transparent gradients + rounded editor fill + `.5px` font sizes trigger greyscale AA | **5-region DirectWrite ClearType calibration**: detached fade skirt, opaque surfaces, integer font sizes, `font-synthesis: none` (while keeping macOS Retina `antialiased`) |
| **Blank viewport after pressing Enter** | Flattening bottom spacers breaks `AutoScroll`, requiring manual scroll to repaint | **Root-cause layout fix**: reserve stays inside `contentRef` (`scrollHeight === contentRef.offsetHeight`); cancels conflicting `minHeight` animations (`5/5` sends clean) |
| **Stuttering status &amp; shimmer paint** | Main-thread `background-position` shimmer (`606` recalcs / `2.5s`) and hold-based keyframes drop frames | **Pure GPU compositor pipeline**: `-webkit-mask-clip: text` + `translate3d` shimmer (`-94%` shimmer CPU) paired with zero-allocation compositor status keyframes |
| **Full-window style recalc spikes** | `:not(:has())`, `:has(:empty)`, ~40 `:has(:focus-visible)` rules restyle the whole app | **3-layer Blink optimization**: invalidator stripping + `:is()` bloom-filter expansion + pointer-mode `:has(:focus-visible)` parking |
| **Noisy Agent cadence / unwanted overwrite** | Themes either skip prompt tooling or silently overwrite user `GEMINI.md` | **Safe opt-in bilingual prompts**: default install touches theme + config only; pass `--with-prompt` (`zh`) or `--with-prompt --prompt-lang en` (`en`) with auto-backup |
| **Fragile monoliths &amp; manual patching** | Single giant unlinted files; core edits break on updates | **Modular `src/` + transactional install**: zero-dependency `build` / `lint` / `test` + `manifest.json` byte-exact rollback |

## Core Engineering Details

### 01 · Design System & Dual-Theme Parity

- **Neutral graphite dark**: `#191919` canvas, `#1F1F1F` sidebar, `#262626` borderless user bubbles, `#202020` task/approval cards, `#2C2C2C` floating composer with `#C6613F` terracotta send CTA, and high-contrast `#ECECEC` / `#FFFFFF` prose (`14.88:1 – 17.58:1` WCAG AAA). Hierarchy comes solely from opaque lightness steps — zero translucent glass layering and zero `backdrop-filter: blur()`.
- **Pure-neutral light parity**: `367` dedicated `body:not(.dark)` override blocks calibrated around `#FFFFFF` canvas, `#FAFAFA` sidebar, `#E8E8E8` selection, and `#EBEBEB` borders across the header, sidebar, usage rail, composer, blockquotes, syntax highlighting, alerts, lightbox, and step-plan cards.
- **Component details**: `1px` top inset highlights on key dark surfaces; single-surface code blocks (no nested double boxes); blockquote micro-cards (`#1F1F1F` + `2px` left bar); upright muted CJK italics (`#B8B8B8`); inline widget `Open in tab` actions parked in the outer gutter; Settings stripped of non-effective options.
- **Scroll-locked long user bubbles**: Long prompts clamp to `max-height: 360px` with internal scroll and `0px` layout jump on click/blur; single-line bubbles stay at `42px`.

### 02 · Platform-Aware `44px` Title Bar & Proportions

Calibrated at `1920×1032` with runtime OS &amp; window-control detection (`data-cd-os` / `data-cd-win-controls`):

| Region | Measured Size / Spec | Engineering Notes |
|---|---|---|
| **Top window row (Win / Linux)** | `44px` height | Hides `Antigravity / Workspace / View / Window`; zeroes `--titlebar-row-top-padding` / `--strip-top-padding` across all 5 shell tracks; header and sidebar top blank areas act as `-webkit-app-region: drag`; all 15 controls are `no-drag` aligned on `cy = 22.0px` (`±0.0px`) |
| **Top window row (macOS)** | Native safe-area preserved | Keeps `.agy-shell > .shrink-0.flex` uncollapsed and fills with `var(--cd-surface-0)` (dark `#191919` / light `#FAF9F6`) so no dark strip appears at the top |
| **Top-right cluster** | `4px` gaps · `12px` break | `104px` right-hand reserve applies only when `data-cd-win-controls="1"`; fixes `toggle-aux-sidebar` overlap and eliminates its `#1F1F1F` wrapper seam; 3 window-control SVGs sit at `13×13`, `svgCy = 22.0px` |
| **3-column widths** | Left `268px` · Prose `733px` · Right `327px` | Left-aligned sidebar groups with chevrons, top-row clipping bug fixed, top-aligned scrollbar |
| **Floating pill composer** | `765 × 43px` (single row) | Full-color native Gemini star logo when reachable + inline geometric SVG fallback when `gstatic.com` fails; `#F5F5F5` model label; tooltip flash suppressed; dark-mode voice sparkle `<path>` fill fixed (`#C2C2C2`); centered `+` and right actions (`cy = 965`) |
| **Running-state clearance** | `--cd-composer-h + 64px` | Raised `+36px` over the old `+28px` (`65px` row-to-pill, `~74px` text-to-pill); removes the duplicate `48px` native fade that veiled the status row, keeping a clean `22px` `::before` fade skirt; auto-tracks `Queued Messages` cards |

### 03 · Windows 1080p DirectWrite ClearType Calibration

On 96 DPI (1×) Windows displays, Chromium silently drops DirectWrite LCD subpixel text whenever glyphs paint onto a transparent layer, a `will-change: transform` layer, or a rounded background surface.

All **3 root causes** are addressed:
1. **Detached fade skirt**: Moved the top `22px` gradient fade onto an independent `::before` pseudo-element so the composer and model bar sit on **100% opaque `#191919`**.
2. **LCD-safe layer promotion**: Promoted the composer host with `will-change: opacity` (never `transform`) so Chromium stops squashing it into the transparent `z-20` overlay.
3. **Squared editor backing + integer typography**: Squared `[data-lexical-editor="true"]` (`border-radius: 0`, opaque `#303030`) tucked invisibly inside the rounded pill, eliminated all `.5px` font sizes and `font-weight: 450`, and set `font-synthesis: none`. On macOS HiDPI (`≥ 1.5dppx`), `-webkit-font-smoothing: antialiased` is preserved without affecting Windows.

| Screen Region (Windows 1080p / 1×) | Font Stack & Size | Measured ClearType Ratio |
|---|---|---|
| **Left sidebar** | Segoe UI + Microsoft YaHei · `14px` | **`84.1%`** |
| **Conversation prose** | Segoe UI + Microsoft YaHei · `16px / 21px` (`11px` para / `4px` list gap) | **`76.3% – 79.9%`** |
| **User message bubble** | Segoe UI + Microsoft YaHei · `16px / 22px` | **`80.4%`** |
| **Right usage rail** | Segoe UI + Microsoft YaHei · `14px` / `tabular-nums` | **`79.6%`** |
| **Composer & bottom meta bar** | Placeholder / input `15px` · meta `12px` | **`90.6%`** (up from `14.1%`; placeholder `91.4%`, typed `80.5%`, meta `87.4%–91.8%`) |

<sub>*Measured as share of non-background ink pixels with `max(|R−G|, |G−B|, |R−B|) ≥ 10`; platform fonts verified via CDP `CSS.getPlatformFontsForNode` (`Microsoft YaHei` + `Segoe UI` + `Consolas`).*</sub>

### 04 · Compositor-Thread Motion & Status Indicators

- **Pure GPU thinking shimmer (`cd-shimmer-band`)**: Keeps `.shimmer-text-content` static and overlays an exact-geometry `.cd-shimmer-clone` masked via `-webkit-mask-clip: text` whose `::after` `120deg` highlight band translates exclusively on the GPU (`transform: translate3d(-62.5%,0,0) → translate3d(-12.5%,0,0)`), cutting marginal shimmer main-thread style recalculation by **94%** (`~190ms → ~11ms` / `2.5s` at 240Hz) while reusing the single `rootObserver` for scoped `characterData` sync.
- **25-sheet multi-state status mark**: Warm terracotta (`#D97757` dark / `#C6613F` light) compositor-thread `@keyframes` status mark across `thinking / running / reading / editing` with zero infinite WAAPI leaks, `380ms` inter-step anti-flicker hold, and automatic pause when unfocused.
- **Inline 5-locale `/compact` receipt**: Displays a localized `Compacting context…` pulse row during upstream's silent `0–5s` window and switches in `0ms` to `✓ Context compacted` alongside a right-rail green `Compacted` badge.
- **2× supersampled comet spinner**: A `28×28px` conic-gradient tail scaled down via `scale(0.5)` to `14×14px`, turning smoothly at `1.45s linear` without 1× aliasing.
- **3-state step-plan card (`[data-testid="step-plan"]`)**: Solid `#191919` surface with `1px solid #262626` border separating `done` (solid check circle), `in_progress` (comet ring + `#ECECEC`), and `pending` (dashed circle + `#8E8E8E`).
- **Wave `New` unread divider**: Static `12×6` SVG sine tile (zero animation cost) shown only after genuinely leaving an active pane (`pointerdown` snapshot + `300ms` switch debounce + `≥1s` hidden threshold) when new content arrives; clears smoothly on the next send.
- **Accessibility**: Three `prefers-reduced-motion` blocks plus static `DotEngine` fallback; animations touch only `transform` and `opacity` — zero layout thrashing.

### 05 · Right-Side Usage Rail (`Ctrl+Shift+U`)

- Reads Antigravity's native in-memory `agentStateProvider` and `modelQuotaApi` directly for **session (model / status / turns), context window usage, output speed (`tok/s` &amp; `TTFT`), cache hit rate, token breakdown, and live model quotas** — zero external patch daemon or SQLite polling required.
- **Collapsed details by default**: When `localStorage` has no custom state, only `Session` and `Context` expand while `Speed / Cache / Tokens` stay collapsed with inline numeric summaries on their headers.
- **Streaming throttle &amp; Overview priority**: Caps updates to roughly once per `480ms` with diff-skip to avoid redundant DOM writes; supports **5 locales (`en` / `zh-CN` / `zh-TW` / `ja` / `ko`)** with bidirectional fallback label mapping and a 1-click footer toggle; automatically folds the rail whenever the native `Overview` popover opens (`131px` clear margin to conversation prose at 1080p) and restores the rail once `Overview` closes (or when you click the usage toggle / `Ctrl+Shift+U`).

### 06 · Blink Style-Invalidation Optimizations & 7 Runtime Subsystems

Built from 10 source modules under `src/js/`, `theme/custom.js` (`11,539` lines) wires **7 subsystems** onto one shared `_bus` dispatcher (**`1` root `MutationObserver`** + **`1` hidden-paused `setInterval`**). Every listener, wrapper, and DOM attribute registers with `ctx.onCleanup` so hot reloads leave zero leaked instances:

| Subsystem | Problem Solved | Mechanism & Measured Effect |
|---|---|---|
| `initGraphite` | Global stylesheet invalidations &amp; duplicate per-reply `<style>` tags | Strips `:not(:has())` (`125ms → 0.3ms`), `:has(:empty)` (`30–90ms` timer stutter), and rightmost `:not()` chains (`40ms → 0.2ms`); deduplicates Markdown styles into a single `#cd-md-shared`; scopes `--cd-sidebar-w` to the title bar only |
| `initSelectorOptimizer` | Key-position `:is(...)` lists bypass Blink's rule bucketing | Expands top-level `:is()` lists for the ancestor bloom filter, pads specificity with always-true `:not()` clauses, drops unused plugin-gated rules, and verifies element match-set equality before swapping |
| `initFocusHasModality` | ~40 native `:has(:focus-visible)` rules restyle `2,600+` elements (`13–60ms`) on every focus change | Parks those rules as inert placeholders during pointer input and restores them immediately on `Tab`, preserving full keyboard accessibility |
| `initLayoutFixes` | Blank viewport after pressing Enter &amp; missing offline model icon | Keeps composer reserve inside `contentRef` (`scrollHeight === contentRef.offsetHeight`), cancels conflicting native `minHeight` Web Animations, tracks `--cd-composer-h` via `ResizeObserver`, and enables inline 4-point star fallback when `gstatic.com` icon fails |
| `initUsageRail` | Live telemetry without high-frequency DOM churn | Wraps `__ag_render_metrics` with streaming throttle + diff-skip, default compact collapse, `Ctrl+Shift+U`, and ZH/EN toggle |
| `initStatusStages` | Choppy status animation &amp; hover tooltip flash | `DotEngine` compositor-thread WAAPI loops + instant progress marker on switching to active chats + pre-emptive model/settings tooltip suppression |
| `initNewDivider` | Losing unread boundaries across parallel threads | Pre-switch snapshot + `300ms` debounce + `≥1s` hidden requirement for wave `New` dividers |

<sub>*Full profiling methodology and invalidation traces are documented in [docs/PERFORMANCE.md](docs/PERFORMANCE.md) (Chinese).*</sub>

### 07 · Optional Global Prompts (`prompts/GEMINI.md` & `prompts/GEMINI.en.md`, Opt-In)

Installing the theme **never modifies `~/.gemini/config/GEMINI.md` by default**. If you also want our matching engineering cadence, pass `--with-prompt` (Chinese: [prompts/GEMINI.md](prompts/GEMINI.md)) or `--with-prompt --prompt-lang en` (English: [prompts/GEMINI.en.md](prompts/GEMINI.en.md)). Any existing `GEMINI.md` is backed up automatically and restored byte-for-byte on uninstall:

- **5-beat workflow**: brief confirm → execute → milestone updates → real verification → concise delivery
- **Zero filler / zero tool narration**: reports engineering outcomes and real observations instead of pleasantries
- **Verify before claiming done**: validates builds, endpoints, or rendered output before declaring completion
- **Autonomous official skill & native tool orchestration**: automatically matches task complexity to built-in skills, subagents (`research`, `image-generator`, `self`), `run_workflow` multi-agent fan-out, Chrome DevTools specialist skills, and scheduled automations — with dynamic discovery of newly added official skills and plugins without manual `/` mode switching

## Localization & UI Language

`suzhe-graphite` ships a **single-observer, zero-reflow Simplified Chinese UI localization engine** (`src/js/65-ui-i18n.js` + `theme/i18n.zh-CN.json`, 7,801 curated UI entries derived from MIT-licensed community dictionaries — see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)) that requires **zero `app.asar` modifications**:

| Control | How it works | Notes |
|---|---|---|
| **Auto OS detection (`uiLang: "auto"`)** | Automatically activates Simplified Chinese on `zh` systems and keeps native English elsewhere | Zero `JSON.parse` overhead when inactive (`en`); skips Markdown prose, code blocks, user prompts, project folder names, conversation titles, model names, and active switch frames (`data-cd-switching="1"`). |
| **One-click `UI Language [中文 \| EN]` switcher** | Bottom-right segmented toggle in the right-side Usage Rail | Switches the **entire Antigravity interface + Usage Rail** in one click with zero reload (`1.9ms` lossless `WeakMap` restore back to native English) and persists across restarts. |
| **CLI &amp; config override** | `--ui-lang <auto\|zh\|en>` or `"uiLang"` in `user/config.json` (plus optional `user/i18n.override.json`) | Full Graphite UI elements (usage rail `71` keys, `/compact` receipt, wave unread divider, `.txt` cards, step-plan &amp; status labels) stay synced across **`en` · `zh-CN` · `zh-TW` · `ja` · `ko`**. |

<sub>*CI (`npm run lint`) verifies 5-locale `71`-key parity, `{n}` placeholder integrity, clean `theme/i18n.zh-CN.json` entries, and MIT attribution in `THIRD_PARTY_NOTICES.md` on every push.*</sub>

## Platform Support

| Platform / Display | Installer &amp; CI | Live UI Status | Notes |
|---|---|---|---|
| **Windows 11 · `1920×1080` (1× / 96 DPI)** | Automated CI (`windows-latest`) | **Verified on real hardware** | Primary reference baseline; single-row `44px` bar (`cy = 22.0px`) + 5-region ClearType + pure GPU shimmer measured |
| **macOS (Apple Silicon / Intel)** | Automated CI (`macos-15-intel`) | **Safe-area &amp; Retina shipped · community feedback welcome** | Safe-area preservation, `var(--cd-surface-0)` top fill, right-edge reserve skip &amp; Retina smoothing verified via DOM simulation; awaiting external macOS screenshots |
| **Linux (X11 / Wayland)** | Automated CI (`ubuntu-latest`) | **Community-tested** | Collapses menu row when custom window controls exist (`data-cd-win-controls`); feedback welcome |
| **HiDPI / 4K (`150%–200%`)** | N/A | **Community feedback welcome** | Integer font sizing keeps layout consistent; please open an Issue with screenshots if any alignment drifts |

## Requirements

- **Google Antigravity**: `2.34` or later (verified on `2.43.0`; works alongside built-in `/theme` plugins while intentionally keeping opaque surfaces for ClearType clarity and 240Hz frame pacing)
- **Node.js**: `22` or later (zero third-party patches or `npm install` packages required — bare-machine ready)

## Install

### Option 1: Hand the link to an AI Agent (Recommended)

Send one of the prompts below to Antigravity, Claude Code, or Codex:

**Theme + recommended config only (leaves your `GEMINI.md` untouched):**

```text
Please install the latest release of https://github.com/suzhe-ai/suzhe-graphite (theme skin and recommended config only; keep my existing GEMINI.md) and verify hot reload works.
```

**Full setup (theme + recommended config + English or Chinese companion prompt via `--with-prompt`):**

```text
Please install the latest release of https://github.com/suzhe-ai/suzhe-graphite with --with-prompt --prompt-lang en (use zh for Chinese) so it installs the theme skin, recommended config, and companion GEMINI.md with auto-backup, then verify hot reload works.
```

<details>
<summary>Deterministic checklist for AI Agents (click to expand)</summary>

1. Verify `node -v` is `v22+`.
2. Clone or download this repo: `git clone --depth 1 https://github.com/suzhe-ai/suzhe-graphite.git`.
3. Run from the repo root:
   - Theme only (default, safe): `node scripts/install.mjs`
   - Full setup (only if the user asked for `prompts/GEMINI.md`): `node scripts/install.mjs --with-prompt`
   - What it does:
     - Installs the standalone zero-dependency loopback CDP loader to `~/.gemini/antigravity/graphite/daemon.mjs`, stops conflicting legacy loader daemons, and provisions OS startup + loopback `--remote-debugging-port=0` shortcuts.
     - Automatically provisions SHA-256 verified SIL OFL-1.1 variable fonts (`Inter`, `Google Sans Code`, plus `Noto Sans SC` on Windows/Linux) into per-user OS fonts (zero admin/UAC) and `~/.gemini/antigravity/graphite/fonts/` with zero-restart loopback `@font-face` hot-loading (pass `--skip-fonts` to opt out).
     - Backs up any existing `custom.css`, `custom.js`, `config.json` (and `GEMINI.md` when `--with-prompt` is passed) to `~/.gemini/antigravity/theme-backups/graphite-<time>/`.
     - Copies `theme/custom.css` and `theme/custom.js` into `~/.gemini/antigravity/theme-patch/user/` and merges `theme/config.recommended.json` into `user/config.json`.
     - Copies `prompts/GEMINI.md` to `~/.gemini/config/GEMINI.md` **only** when `--with-prompt` is set.
4. Confirm live hot-injection applied cleanly (if this is a brand-new bare machine where Antigravity was launched before shortcuts were updated, reopen Antigravity once from Start Menu / Desktop).
5. Share three quick local reminders with the user:
   - In **Settings → Appearance**, pick the **Dark** theme and turn off **Follow system** (Light is also supported).
   - For exact 1080p proportions, drag the left sidebar to **`~268px`**.
   - Note how to restore the Windows/Linux text menu row or uninstall, and recommend disabling third-party composer metric pill plugins (Agy Capsule / Agy Powertools).

</details>

### Option 2: Download ZIP / Local One-Click Script

1. Download this repository (**Code → Download ZIP** and extract, or `git clone https://github.com/suzhe-ai/suzhe-graphite.git`).
2. Run the installer from the extracted folder (zero `npm install` or third-party patch prerequisites required):

   ```powershell
   # Windows — theme & config only (default)
   .\install.bat

   # Windows — also install prompts/GEMINI.md (backs up existing file first)
   .\install.bat --with-prompt
   ```

   ```sh
   # macOS / Linux — theme & config only (default)
   sh ./install.sh

   # macOS / Linux — also install prompts/GEMINI.md (backs up existing file first)
   sh ./install.sh --with-prompt
   ```

3. In Antigravity, open **Settings → Appearance**, select **Dark**, and turn off **Follow system**. Drag the left sidebar to `~268px` for exact 1080p proportions.

#### Installer CLI Flags

| Command | Effect |
|---|---|
| `node scripts/install.mjs` | Default: install theme &amp; merge recommended config; leave `~/.gemini/config/GEMINI.md` untouched |
| `node scripts/install.mjs --with-prompt` | Also install Chinese `prompts/GEMINI.md` to `~/.gemini/config/GEMINI.md` (with automatic backup; alias: `npm run install-full`) |
| `node scripts/install.mjs --with-prompt --prompt-lang en` | Also install English `prompts/GEMINI.en.md` to `~/.gemini/config/GEMINI.md` (alias: `npm run install-full:en`) |
| `node scripts/install.mjs --lang zh` | Display installer CLI output in Simplified Chinese (default: `en`) |
| `node scripts/install.mjs --ui-lang <auto\|zh\|en>` | Set default UI localization mode: `auto` (follow OS locale, default), `zh` (Simplified Chinese), or `en` (English) |
| `node scripts/install.mjs --skip-prompt` | Backwards-compatible alias to keep `GEMINI.md` untouched (overrides `--with-prompt`) |
| `node scripts/install.mjs --dry-run` | Preview merged config keys and target paths with **zero disk writes** |
| `node scripts/install.mjs --home <dir>` | Target a custom home directory (useful for sandbox testing) |
| `node scripts/install.mjs --help` | Print installer usage and flag summary |
| `node scripts/uninstall.mjs --backup <dir>` | Restore from a specific historical backup folder |

## Updating

`suzhe-graphite` **never checks for updates in the background** while Antigravity is running (zero telemetry, zero runtime network calls). To stay current:

- **Release notifications**: click **Watch → Custom → Releases** at the top of this GitHub repository (or follow [t.me/suzheaichannel](https://t.me/suzheaichannel)).
- **Manual one-click updater** (contacts GitHub Releases **only** when you run it, verifies artifact SHA-256 prefixes against the Release checksum table, guards against symlinks / zip-slip, and backs up your previous install automatically):

  ```powershell
  # Windows — check only (no download, zero writes)
  .\update.bat --check

  # Windows — download, verify SHA-256, back up & upgrade
  .\update.bat
  ```

  ```sh
  # macOS / Linux — check only (no download, zero writes)
  sh ./update.sh --check

  # macOS / Linux — download, verify SHA-256, back up & upgrade
  sh ./update.sh
  ```

  All installer flags (`--with-prompt`, `--prompt-lang en`, `--skip-prompt`, `--dry-run`, `--lang zh`, `--home <dir>`) are forwarded automatically; pass `--check --json` for machine-readable output or `--force` to reinstall.

## Uninstall

```powershell
# Windows
.\uninstall.bat
```

```sh
# macOS / Linux
sh ./uninstall.sh
```

The uninstaller reads `manifest.json` from the backup folder and performs a **byte-exact restore** of `custom.css`, `custom.js`, `config.json`, and `GEMINI.md` (only touching `GEMINI.md` if that install wrote it; removes files that did not exist before Graphite was installed; backwards-compatible with `1.0.x` backups).

## Architecture & Safety

```text
src/ (9 CSS modules + 25 JS modules + i18n overrides + manifest.json)
  └─ node scripts/build.mjs  ──►  theme/custom.css & theme/custom.js (committed)
  └─ node scripts/sync-i18n.mjs ──► theme/i18n.zh-CN.json (7,801 MIT entries)

Google Antigravity (Electron · React · Tailwind · unmodified app.asar)
├── ~/.gemini/antigravity/graphite/
│   ├── daemon.mjs               Standalone zero-dependency loopback CDP hot-reload loader
│   └── launch-antigravity.mjs   Seamless loopback launcher & post-update --restart helper
├── ~/.gemini/antigravity/theme-patch/user/
│   ├── custom.css           Dark & light Graphite design layer
│   ├── i18n.zh-CN.json      Curated MIT Simplified Chinese UI shell dictionary (optional i18n.override.json)
│   ├── custom.js            7 runtime subsystems · 5 locales · native telemetry
│   └── config.json          Additive merge; preserves unrelated user keys
├── ~/.gemini/config/
│   └── GEMINI.md            Optional companion prompt (only written with --with-prompt)
└── ~/.gemini/antigravity/theme-backups/
    └── graphite-<timestamp>/   Per-install backup + manifest.json
```

- **100% local at runtime**: Zero outbound requests, zero telemetry, zero remote script loading, zero external font requests (`googleFonts: false`). Even the offline model-icon fallback is a tiny inline `data:image/svg+xml` geometric star. (`scripts/update.mjs` only connects to GitHub when you explicitly invoke it.)
- **Privacy audited &amp; CI-gated**: `scripts/lint.mjs` scans for private paths/patterns, checks static performance invariants, validates markdown links, verifies LF line endings, and confirms `src/` matches `theme/` byte-for-byte on every push across Linux, macOS, and Windows.

## Compatibility & Customisation

- **Restoring the Windows/Linux top text menu bar**: On non-macOS systems, the `44px` header hides `Antigravity / Workspace / View / Window`. To bring it back, edit the title-bar block in `src/css/80-titlebar-and-calibration.css` and run `npm run build` — or remove that block near the bottom of `~/.gemini/antigravity/theme-patch/user/custom.css`; hot reload picks it up within ~3 seconds.
- **Offline model selector icon**: Antigravity fetches `[data-testid="model-selector-icon"]` from `gstatic.com` at runtime. When unreachable, `suzhe-graphite` injects an original geometric 4-point star SVG via `data-cd-model-fallback="gemini"`. When reachable, the native icon is completely untouched.
- **Third-party composer metric plugins**: Plugins such as Agy Capsule or Agy Powertools' footer metrics pill conflict with the composer bar and significantly raise style-recalculation cost. Disable them.
- **Native first-party telemetry**: `custom.js` reads Antigravity's own live `agentStateProvider` and `modelQuotaApi` directly — zero external patch daemon or database polling required.
- **Local Electron UI state**: On a fresh install, the right-side rail defaults to collapsing `Speed / Cache / Tokens` (click any header to toggle); dragging the left sidebar to `~268px` matches our 1080p baseline.
- **When Antigravity updates**: Both `~/.gemini/antigravity/graphite/daemon.mjs` and `~/.gemini/antigravity/theme-patch/user/` live outside Antigravity's application folder (`app.asar` is never modified), so Antigravity updates **never delete or break the loader**. In addition, `daemon.mjs` automatically heals overwritten launcher shortcuts and seamlessly relaunches fresh `--updated` client restarts with loopback CDP and preserved proxy flags (or run `node scripts/launch-antigravity.mjs --restart` at any time). If Google changes a specific component's DOM structure, only that piece falls back gracefully to default styling until we ship a targeted module update — open an Issue with screenshots if you spot one.

## Repository Layout

```text
suzhe-graphite/
├── .github/
│   ├── workflows/ci.yml         3-OS GitHub Actions workflow (Ubuntu, macOS, Windows · Node 22)
│   ├── ISSUE_TEMPLATE/          Structured bug report & platform/HiDPI verification forms
│   └── PULL_REQUEST_TEMPLATE.md Contributor PR verification checklist
├── src/
│   ├── manifest.json            Deterministic module concatenation order
│   ├── css/                     9 focused CSS source modules
│   └── js/                      10 focused JS source modules (5-locale L10n)
├── theme/
│   ├── custom.css               Built design layer (committed for zero-dep ZIP installs)
│   ├── custom.js                Built runtime layer (committed for zero-dep ZIP installs)
│   └── config.recommended.json  Recommended patch config merged at install time
├── prompts/
│   ├── GEMINI.md                Optional companion workflow prompt (Chinese; --with-prompt)
│   └── GEMINI.en.md             Optional companion workflow prompt (English; --prompt-lang en)
├── scripts/
│   ├── build.mjs                Concatenates src/ → theme/ (supports --check)
│   ├── daemon.mjs               Standalone zero-dependency loopback CDP hot-reload loader
│   ├── launch-antigravity.mjs   Cross-platform loopback launcher & --restart recovery helper
│   ├── lint.mjs                 Static invariants, 5-locale parity, build sync, link, EOL & privacy gate
│   ├── install.mjs              Auto-backup, standalone loader setup, file install, opt-in bilingual prompt
│   ├── update.mjs               Manual GitHub Release checker & SHA-256 verified updater
│   └── uninstall.mjs            Manifest-driven byte-exact restore & live unload
├── tests/
│   ├── installer.test.mjs       20 automated node:test tests (incl. standalone daemon & offline mock updater)
│   └── theme-invariants.test.mjs 42 automated CSS/JS design, motion, GPU shimmer & selector invariant tests
├── tools/perf/
│   └── bench.mjs                CDP performance-budget & invalidator checker
├── docs/
│   ├── ARCHITECTURE.md          Layered & modular architecture spec (Chinese)
│   ├── DESIGN.md                Design & token specification (Chinese)
│   ├── PERFORMANCE.md           Blink invalidation traces & fixes (Chinese)
│   ├── banner.png               v1.7.10 obsidian hero banner (2560×1280)
│   └── compare.png              v1.7.10 before/after flagship showcase (3200×1400)
├── install.bat / install.sh     One-click installers (forward all CLI flags)
├── update.bat / update.sh       Manual one-click updaters (forward all CLI flags)
├── uninstall.bat / uninstall.sh One-click uninstallers (forward all CLI flags)
├── .editorconfig / .gitattributes  Consistent formatting & LF/CRLF rules
├── CHANGELOG.md / CHANGELOG.zh-CN.md  Keep a Changelog history (English & Chinese)
├── CONTRIBUTING.md              Contributor workflow & CI constraints
├── SECURITY.md                  Security posture & private disclosure policy
├── CODE_OF_CONDUCT.md           Community standards
├── LICENSE / NOTICE             Apache-2.0 license & trademark notice
└── package.json
```

## Contributing

- Edit files inside `src/css/` or `src/js/` (never hand-edit `theme/custom.css` or `theme/custom.js` directly), then run:

  ```sh
  npm run build
  npm run check   # runs build:check + lint + test
  ```

- See [CONTRIBUTING.md](CONTRIBUTING.md) for full workflow, localization parity rules, and PR expectations; see [SECURITY.md](SECURITY.md) for responsible disclosure and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for community guidelines.
- Architecture &amp; selector rules: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · Performance traces: [docs/PERFORMANCE.md](docs/PERFORMANCE.md) · Design spec: [docs/DESIGN.md](docs/DESIGN.md) · Changelog: [CHANGELOG.md](CHANGELOG.md).
- Hard constraints enforced by CI: never modify Antigravity application binaries (`app.asar`); introduce zero `:has()` selectors, zero active `backdrop-filter: blur()`, zero `.5px` font sizes, zero `font-weight: 450`, zero extra `MutationObserver`s or polling timers, and zero network requests or personal paths.
- For UI changes, run `node tools/perf/bench.mjs` while Antigravity is idle and confirm `globalInvalidatorRules === 0` and `activeMarkdownStyleCopies === 0`.

## Community

| | |
|---|---|
| Website | [suzhe.ai](https://suzhe.ai) |
| Telegram group | [t.me/suzheaichat](https://t.me/suzheaichat) |
| Telegram channel | [t.me/suzheaichannel](https://t.me/suzheaichannel) |
| Contact Suzhe on Telegram | [@RJ_HeatDeath](https://t.me/RJ_HeatDeath) |
| QQ group | 1131825420 |

Issues and pull requests (especially macOS, Linux, and 4K/HiDPI screenshot reports) are welcome.

## License

[Apache License 2.0](LICENSE). The Suzhe AI names and logo are not covered by the license; see [NOTICE](NOTICE).

## Runtime Architecture Note

- `suzhe-graphite` ships its own standalone zero-dependency loopback CDP runtime (`~/.gemini/antigravity/graphite/daemon.mjs`) and stores theme files in `~/.gemini/antigravity/theme-patch/user/` (`custom.css`, `custom.js`, `config.json`), extracting telemetry directly from Antigravity's native first-party state with zero third-party patch dependencies, zero outbound requests, and zero modifications to application binaries.


## Ecosystem & Free Tools by SuZhe AI

- **[AI Dev Setup & Troubleshooting Guide (`suzhe-ai/ai-dev-setup-guide`)](https://github.com/suzhe-ai/ai-dev-setup-guide)** — Bilingual (中文/EN) fixes for OpenAI Codex `Reconnecting`, Stripe declines, Gemini activation, and 2FA.
- **[Open-Source & Free Tools Hub (`suzhe.ai/opensource`)](https://suzhe.ai/opensource)** — Free browser-local 2FA generator (`/2fa`), free `@suzhe.ai` inbox (`/mail`), and Codex troubleshooting (`/gptfix`).
- **[2026 AI Subscription Comparison (`suzhe.ai/ai-compare`)](https://suzhe.ai/ai-compare)** ([EN](https://suzhe.ai/en/ai-compare) · [RU](https://suzhe.ai/ru/ai-compare)) — Live pricing and warranty comparison for ChatGPT Plus/Pro/Business, Gemini Pro/Ultra, Claude, and Grok.
- **[Reseller REST API (`suzhe.ai/agent-api`)](https://suzhe.ai/agent-api)** ([EN](https://suzhe.ai/en/agent-api) · [RU](https://suzhe.ai/ru/agent-api)) — Automated CDK delivery with USDT (BEP20) settlement.
