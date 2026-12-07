<p align="center">
  <img src="docs/banner.png" alt="suzhe-graphite — Neutral graphite design system · ClearType typography · Measured performance" width="100%">
</p>

<p align="center">
  <b>English</b> · <a href="README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: Apache-2.0" src="https://img.shields.io/badge/license-Apache--2.0-0071e3"></a>
  <img alt="Google Antigravity 2.34+" src="https://img.shields.io/badge/Antigravity-2.34%2B-1d1d1f">
  <img alt="Version 1.1.0" src="https://img.shields.io/badge/version-1.1.0-6e6e73">
  <img alt="Node.js 22+" src="https://img.shields.io/badge/node-%3E%3D22-3c873a">
  <img alt="Dark & Light" src="https://img.shields.io/badge/theme-Dark%20%26%20Light-303030">
  <img alt="Zero :has() & blur()" src="https://img.shields.io/badge/CSS-0%20:has()%20%C2%B7%200%20blur()-c6613f">
</p>

<h1 align="center">suzhe-graphite</h1>

<p align="center">
  <b>A flagship design system, Blink rendering-performance layer, and companion workflow prompt for Google Antigravity Desktop.</b><br>
  More than a colour skin — it fixes Blink global style invalidations, Windows 1080p DirectWrite ClearType collapse, compositor-thread motion, the AutoScroll blank-viewport bug on send, and AI engineering cadence, all hot-reloaded on the <code>user/</code> layer with one-command byte-exact rollback.
</p>

<p align="center">
  <a href="#install">Quick Install</a> ·
  <a href="#option-1-hand-the-link-to-an-ai-agent-recommended">AI Agent Install</a> ·
  <a href="#why-suzhe-graphite">Comparison</a> ·
  <a href="#six-core-engineering-pillars">Engineering Pillars</a> ·
  <a href="#architecture--safety">Architecture</a> ·
  <a href="#uninstall">Uninstall</a>
</p>

---

<p align="center">
  <img src="docs/compare.png" alt="Same app, same conversation. Left: Antigravity default. Right: with suzhe-graphite." width="100%">
  <br><sub>Same app, same conversation (left: Antigravity default; right: suzhe-graphite v1.1.0 demo — single-row 43px title bar, floating pill composer, wave <code>New</code> divider, 3-state step plan, 4-dot indicator, and right-side usage rail).</sub>
</p>

> [!NOTE]
> **Independent Open-Source Project**: Maintained by [Suzhe AI](https://suzhe.ai). Not affiliated with Google or Anthropic. The visual restraint draws inspiration from modern AI desktop clients such as Claude Desktop. Every stylesheet, script, and doc is original — **zero third-party fonts, icons, brand assets, or private configurations are included**.

## At a Glance: Measured Numbers

All measurements captured on Windows 11 (`1920×1080`, 96 DPI / 1× scale, Antigravity 2.38, 240Hz display):

| Metric | Measured Value | Details |
|---|---|---|
| **Title bar geometry** | **Single-row `43px` · `cy = 21.5px`** | Collapses the extra menu row; all 15 top-bar controls share one baseline with 0 overlap and `0px` seam in dark & light |
| **Windows ClearType coverage** | **`76.3% – 91.4%` across 5 regions** | Composer lifted from `14.1%` to `90.6%` (placeholder `91.4%`, typed text `80.5%`, model bar `87.4%–91.8%`) |
| **Static CSS discipline** | **`0` `:has()` · `0` `blur()` · `0` `.5px`** | `4,183` lines of CSS with zero global invalidators, zero backdrop blur, zero half-pixel font sizes, zero `450` faux-bold |
| **Status indicator fluidity** | **`0%` visually-still frames (240Hz)** | Down from `41.2%`; still delivers `3/3` distinct frames during an injected `900ms` main-thread stall |
| **Runtime scheduling footprint** | **`1` Observer + `1` Timer** | `2,940` lines of JS housing **7 subsystems** on one `_bus` dispatcher; pauses when hidden, cleans up cleanly on hot reload |
| **Invasiveness & reversibility** | **`0` upstream files modified** | Writes only to `user/` and `~/.gemini/config/GEMINI.md`; manifest-backed auto-backup with byte-exact rollback |

## Why suzhe-graphite?

Typical theme snippets only swap colours and corner radii — often degrading font clarity, stalling style recalculation, or breaking virtualized scroll containers. `suzhe-graphite` targets **8 real engineering pain points** encountered in daily heavy usage:

| Pain Point | Default Antigravity / Typical CSS Skins | `suzhe-graphite 1.1.0` |
|---|---|---|
| **"Double-forehead" header** | Stacked menu bar + title bar; visible tone mismatch behind window controls | **Single-row `43px` frameless header**: unified drag strip with docked `min / max / close`; easily reversible |
| **Blurry 1080p Windows text** | Semi-transparent gradients + rounded editor fill + `.5px` sizes trigger greyscale AA | **5-region DirectWrite ClearType calibration**: detached fade skirt, opaque surfaces, integer pixels, `font-synthesis: none` |
| **Blank viewport after pressing Enter** | Flattening bottom spacers breaks `AutoScroll`, requiring manual scroll to repaint | **P0 root-cause fix**: reserve lives inside `contentRef` (`scrollHeight === contentRef.offsetHeight`); cancels conflicting animation (`5/5` sends clean) |
| **Stuttering status dots** | Hold-based CSS keyframes or main-thread `rAF` drop frames during generation | **Compositor-thread `DotEngine`**: 60Hz pre-sampled parametric WAAPI loops immune to main-thread stalls |
| **Full-window style recalc spikes** | `:not(:has())`, `:has(:empty)`, ~40 `:has(:focus-visible)` rules restyle the whole app | **3-layer Blink optimization**: invalidator stripping + `:is()` bloom-filter expansion + pointer-mode `:has(:focus-visible)` parking |
| **Bloated telemetry plugins** | Third-party footer pills clutter the composer and trigger 1Hz style recalcs | **Built-in right usage rail (`Ctrl+Shift+U`)**: local read-only telemetry, `~480ms` streaming throttle + diff-skip, collapsed by default |
| **Visuals only, noisy Agent cadence** | Styling changes, but AI replies remain verbose or silent until done | **Companion prompt (`prompts/GEMINI.md`)**: concise 5-step engineering cadence, optional via `--skip-prompt` |
| **Fragile manual patching** | Edits to core files break on updates and are tedious to undo | **Transactional backup & dual install**: download ZIP script **or** give this URL directly to an AI Agent |

## Six Core Engineering Pillars

### 01 · Design System & Dual-Theme Parity

- **Neutral graphite dark**: `#191919` canvas, `#1F1F1F` sidebar, `#303030` composer, and 3-tier ink. Hierarchy comes solely from opaque lightness steps — zero translucent layering and zero `backdrop-filter: blur()`.
- **Warm-paper light parity**: `68` dedicated `body:not(.dark)` override blocks calibrated around `#FAF9F6` across the header, sidebar, usage rail, composer, blockquotes, and step-plan cards.
- **Micro-craft**: `1px` top inset highlights on key dark surfaces; single-surface code blocks (no nested double boxes); blockquote micro-cards (`#1F1F1F` + `2px` left bar); upright muted CJK italics (`#B8B8B8`); inline widget `Open in tab` actions parked in the outer gutter; Settings stripped of non-effective options.
- **Scroll-locked long user bubbles**: Long prompts clamp to `max-height: 360px` with internal scroll and `0px` layout jump on click/blur; single-line bubbles hold steady at `42px`.

### 02 · Single-Row `43px` Title Bar & Measured Proportions

Calibrated pixel-for-pixel at `1920×1032` to match Claude Desktop's calm reading column and proportions:

| Region | Measured Size / Spec | Engineering Notes |
|---|---|---|
| **Top window row** | `43px` height | Hides `Antigravity / Workspace / View / Window`; header and sidebar top blank areas act as `-webkit-app-region: drag`; all 15 controls are `no-drag` aligned on `cy = 21.5px` |
| **Top-right cluster** | `4px` gaps · `12px` break | Fixes `toggle-aux-sidebar` overlap behind the close button and eliminates its `#1F1F1F` wrapper seam; all three window-control SVGs sit at `13×13`, `svgCy = 21.5px` |
| **3-column widths** | Left `268px` · Prose `733px` · Right `327px` | Left-aligned sidebar groups with chevrons, clipped top-row bug fixed, top-aligned scrollbar |
| **Floating pill composer** | `765 × 43px` (single row) | Full-color native Gemini star logo + crisp `#F5F5F5` model label; model/settings tooltip flash suppressed; dark-mode voice sparkle `<path>` fill fixed (`#C2C2C2`); centered `+` and right actions (`cy = 965`) |
| **Running-state clearance** | `--cd-composer-h + 64px` | Raised `+36px` over the old `+28px` (`65px` row-to-pill, `~74px` text-to-pill); removes the duplicate `48px` native fade that veiled the status row, keeping a clean `22px` `::before` fade skirt; auto-tracks `Queued Messages` cards |

### 03 · Windows 1080p DirectWrite ClearType Engineering

On 96 DPI (1×) Windows displays, Chromium silently drops DirectWrite LCD subpixel text whenever glyphs paint onto a transparent layer, a `will-change: transform` layer, or a rounded background surface.

We traced and fixed all **3 root causes**:
1. **Detached fade skirt**: Moved the top `22px` gradient fade onto an independent `::before` pseudo-element so the composer and model bar sit on **100% opaque `#191919`**.
2. **LCD-safe layer promotion**: Promoted the composer host with `will-change: opacity` (never `transform`) so Chromium stops squashing it into the transparent `z-20` overlay.
3. **Squared editor backing + integer typography**: Squared `[data-lexical-editor="true"]` (`border-radius: 0`, opaque `#303030`) tucked invisibly inside the rounded pill, eliminated all `.5px` sizes and `font-weight: 450`, and set `font-synthesis: none`.

| Screen Region (Windows 1080p / 1×) | Font Stack & Size | Measured ClearType Ratio |
|---|---|---|
| **Left sidebar** | Segoe UI + Microsoft YaHei · `14px` | **`84.1%`** |
| **Conversation prose** | Segoe UI + Microsoft YaHei · `16px / 21px` (`11px` para / `4px` list gap) | **`76.3% – 79.9%`** |
| **User message bubble** | Segoe UI + Microsoft YaHei · `16px / 22px` | **`80.4%`** |
| **Right usage rail** | Segoe UI + Microsoft YaHei · `14px` / `tabular-nums` | **`79.6%`** |
| **Composer & bottom meta bar** | Placeholder / input `15px` · meta `12px` | **`90.6%`** (up from `14.1%`; placeholder `91.4%`, typed `80.5%`, meta `87.4%–91.8%`) |

<sub>*Measured as share of non-background ink pixels with `max(|R−G|, |G−B|, |R−B|) ≥ 10`; platform fonts verified via CDP `CSS.getPlatformFontsForNode` (`Microsoft YaHei` + `Segoe UI` + `Consolas`).*</sub>

### 04 · Compositor-Thread Motion & Micro-Craft

- **4-dot organic morphing engine (`DotEngine`)**: Four warm terracotta dots (`#D97757` dark / `#C6613F` light) running 60Hz pre-sampled parametric loops via **Web Animations API** across `thinking / running / reading / editing` (`560ms` ease-in-out blend, `900ms` min dwell, idle-cached, hidden-paused). At 240Hz, visually-still frames dropped from `41.2%` to **`0%`**, continuing cleanly across a `900ms` main-thread block (`~2.7ms` state-switch build).
- **2× supersampled comet spinner**: A `28×28px` conic-gradient tail scaled down via `scale(0.5)` to `14×14px`, turning smoothly at `1.45s linear` without 1× aliasing.
- **3-state step-plan card (`[data-testid="step-plan"]`)**: Solid `#191919` surface with restrained `1px solid #262626` border separating `done` (solid check circle), `in_progress` (comet ring + `#ECECEC`), and `pending` (dashed circle + `#8E8E8E`).
- **Wave `New` unread divider**: Static `12×6` SVG sine tile (zero animation cost) shown only after genuinely leaving an active pane (`pointerdown` snapshot + `300ms` switch debounce + `≥1s` hidden threshold) when new content arrives; clears smoothly on the next send.
- **Accessibility**: Three `prefers-reduced-motion` blocks plus static `DotEngine` fallback; animations touch only `transform` and `opacity` — zero layout thrashing.

### 05 · Right-Side Usage Rail (`Ctrl+Shift+U`)

- Reads the upstream patch's local read-only store (`window.__ag_metrics_by_id`) for **session (model / status / turns), context window usage, output speed, cache hit rate, and token breakdown**.
- **Breathing room by default**: When `localStorage` has no custom state, only `Session` and `Context` expand while `Speed / Cache / Tokens` stay collapsed with inline numeric summaries on their headers.
- **Streaming throttle**: Caps updates to roughly once per `480ms` with diff-skip to avoid redundant DOM writes; includes an inline **ZH / EN** toggle and moves the native Overview popover neatly beside the rail.

### 06 · Blink-Level Performance & 7 Runtime Subsystems

`theme/custom.js` (`2,940` lines) organizes **7 modular subsystems** behind one shared `_bus` dispatcher (**`1` root `MutationObserver`** + **`1` hidden-paused `setInterval`**). Every listener and wrapper registers with `ctx.onCleanup` so hot reloads never leak duplicate instances:

| Subsystem | Problem Solved | Mechanism & Measured Effect |
|---|---|---|
| `initGraphite` | Global stylesheet invalidations & duplicate per-reply `<style>` tags | Strips `:not(:has())` (`125ms → 0.3ms`), `:has(:empty)` (`30–90ms` timer stutter), and rightmost `:not()` chains (`40ms → 0.2ms`); deduplicates Markdown styles into a single `#cd-md-shared`; scopes `--cd-sidebar-w` to the title bar only |
| `initSelectorOptimizer` | Key-position `:is(...)` lists bypass Blink's rule bucketing | Expands top-level `:is()` lists for the ancestor bloom filter, pads specificity with always-true `:not()` clauses, drops unused plugin-gated rules, and verifies element match-set equality before swapping |
| `initFocusHasModality` | ~40 native `:has(:focus-visible)` rules restyle `2,600+` elements (`13–60ms`) on every focus change | Parks those rules as inert placeholders during pointer input and restores them immediately on `Tab`, preserving full keyboard accessibility |
| `initLayoutFixes` | Blank viewport after pressing Enter in long chats (P0) | Keeps composer reserve inside `contentRef` (`scrollHeight === contentRef.offsetHeight`), cancels conflicting native `minHeight` Web Animations in `stabilizeAfterSend`, tracks `--cd-composer-h` via `ResizeObserver` |
| `initUsageRail` | Live telemetry without high-frequency DOM churn | Wraps `__ag_render_metrics` with streaming throttle + diff-skip, default compact collapse, `Ctrl+Shift+U`, and ZH/EN toggle |
| `initStatusStages` | Choppy status animation & hover tooltip flash | `DotEngine` compositor-thread WAAPI loops + instant progress marker on switching to active chats + pre-emptive model/settings tooltip suppression |
| `initNewDivider` | Losing unread boundaries across parallel threads | Pre-switch snapshot + `300ms` debounce + `≥1s` hidden requirement for false-trigger-free wave `New` dividers |

<sub>*Full profiling methodology and invalidation traces are documented in [docs/PERFORMANCE.md](docs/PERFORMANCE.md) (Chinese).*</sub>

### 07 · Companion Global Prompt (`prompts/GEMINI.md`)

Beyond visuals, the installer copies [prompts/GEMINI.md](prompts/GEMINI.md) to `~/.gemini/config/GEMINI.md` by default (backing up any existing file first) to align Antigravity's working cadence (written in Chinese):

- **5-beat workflow**: brief confirm → execute → milestone updates → real verification → concise delivery
- **Zero filler / zero tool narration**: reports engineering outcomes and real observations instead of empty pleasantries
- **Verify before claiming done**: validates builds, endpoints, or rendered output before declaring completion
- **Opt-out anytime**: pass `--skip-prompt` to install only the visual theme and keep your own `GEMINI.md`

## Requirements

- **Google Antigravity**: `2.34` or later (verified on `2.38`)
- **Upstream base patch**: [chuanban Antigravity theme patch](https://github.com/Anarcadia/chuanban-antigravity-theme-patch) (MIT, verified on `v6.3.4`)
- **Node.js**: `22` or later

## Install

### Option 1: Hand the link to an AI Agent (Recommended)

Send this prompt directly to Antigravity, Claude Code, or Codex:

```text
Please install the latest release of https://github.com/suzhe-ai/suzhe-graphite (theme skin, recommended config, and prompts/GEMINI.md global prompt). If chuanban-antigravity-theme-patch is not installed yet, install it first following its instructions, then verify hot reload works.
```

<details>
<summary>Deterministic checklist for AI Agents (click to expand)</summary>

1. Verify `node -v` is `v22+`.
2. Check `~/.gemini/antigravity/theme-patch/core`. If missing, install `https://github.com/Anarcadia/chuanban-antigravity-theme-patch` first (**never edit `core/`**).
3. Clone or download this repo: `git clone --depth 1 https://github.com/suzhe-ai/suzhe-graphite.git`.
4. Run `node scripts/install.mjs` from the repo root (append `--skip-prompt` if the user wants to keep their own `~/.gemini/config/GEMINI.md`):
   - Backs up existing `custom.css`, `custom.js`, `config.json`, and `GEMINI.md` to `~/.gemini/antigravity/theme-backups/graphite-<time>/`.
   - Copies `theme/custom.css` and `theme/custom.js` into `~/.gemini/antigravity/theme-patch/user/`.
   - Merges `theme/config.recommended.json` (`preset: "absolutely"`, `darkPreset: "forest-night"`, `metricsMode: "full"`, `modules.metrics: true`, `modules.i18n: false`, etc.) into `user/config.json`, preserving all unrelated user keys.
   - Copies `prompts/GEMINI.md` to `~/.gemini/config/GEMINI.md`.
5. Wait ~3 seconds and confirm hot reload applied cleanly (no restart required).
6. Share three quick local reminders with the user:
   - In **Settings → Appearance**, pick the **Dark** theme and turn off **Follow system** (Light is also supported).
   - For exact 1080p proportions, drag the left sidebar to **`~268px`**.
   - Note that the single-row `43px` title bar hides the text menu row, how to restore or uninstall it, and recommend disabling third-party composer metric pill plugins (Agy Capsule / Agy Powertools).

</details>

### Option 2: Download ZIP / Local One-Click Script

1. Install the [chuanban Antigravity theme patch](https://github.com/Anarcadia/chuanban-antigravity-theme-patch) first and verify Antigravity loads themes.
2. Download this repository (**Code → Download ZIP** and extract, or `git clone https://github.com/suzhe-ai/suzhe-graphite.git`).
3. Run the installer from the extracted folder (backs up existing files, writes theme files, merges config, and installs `GEMINI.md`; hot-reloads in ~2.5–3s with **no restart**):

   ```powershell
   # Windows
   .\install.bat
   ```

   ```sh
   # macOS / Linux
   sh ./install.sh
   ```

4. In Antigravity, open **Settings → Appearance**, select **Dark**, and turn off **Follow system**. Drag the left sidebar to `~268px` for exact 1080p proportions.

#### Installer CLI Flags

| Command | Effect |
|---|---|
| `node scripts/install.mjs --dry-run` | Preview merged config keys and target paths with **zero disk writes** |
| `node scripts/install.mjs --skip-prompt` | Install theme and recommended config only; leave `~/.gemini/config/GEMINI.md` untouched |
| `node scripts/install.mjs --home <dir>` | Target a custom home directory (useful for sandbox testing) |
| `node scripts/uninstall.mjs --backup <dir>` | Restore from a specific historical backup folder |

## Uninstall

```powershell
# Windows
.\uninstall.bat
```

```sh
# macOS / Linux
sh ./uninstall.sh
```

The uninstaller reads `manifest.json` from the backup folder and performs a **byte-exact restore** of `custom.css`, `custom.js`, `config.json`, and `GEMINI.md` (removing files that did not exist before Graphite was installed; backwards-compatible with `1.0.x` backups).

## Architecture & Safety

```text
Google Antigravity (Electron · React · Tailwind)
├── ~/.gemini/antigravity/theme-patch/
│   ├── core/          Upstream chuanban runtime (MIT) ← Never modified; safe across updates
│   └── user/          User extension layer            ← suzhe-graphite writes only here
│       ├── custom.css       4,183 lines · 152.9 KB (dark & light design system)
│       ├── custom.js        2,940 lines · 122.6 KB (7 runtime subsystems)
│       └── config.json      Additive merge; preserves unrelated user keys
├── ~/.gemini/config/
│   └── GEMINI.md            Companion global collaboration prompt (--skip-prompt to skip)
└── ~/.gemini/antigravity/theme-backups/
    └── graphite-<timestamp>/   Per-install backup + manifest.json
```

- **100% local**: Zero outbound requests, zero telemetry, zero remote script loading, zero external font requests (`googleFonts: false`).
- **Privacy audited**: Full-repository scan before release (zero usernames, local paths, tokens, IPs, or private rules).
- **Release verification**: Every release is verified directly from GitHub's `main.zip` archive via SHA-256 checksums plus four end-to-end sandbox tests (`--dry-run`, fresh install/uninstall, upgrade/byte-exact restore, and `--skip-prompt`).

## Compatibility & Customisation

- **Restoring the top text menu bar**: The single-row `43px` header hides `Antigravity / Workspace / View / Window`. To bring it back, delete the `Claude-style single 43px title row` block at the bottom of `~/.gemini/antigravity/theme-patch/user/custom.css`; hot reload picks it up within ~3 seconds.
- **Third-party composer metric plugins**: Plugins such as Agy Capsule or Agy Powertools' footer metrics pill conflict with the composer bar and significantly raise style-recalculation cost. Disable them.
- **Built-in upstream `metrics` module**: Starting in `1.1.0`, `config.recommended.json` enables `modules.metrics: true` and `metricsMode: "full"` to feed the right-side usage rail; its expensive global CSS invalidator rule is stripped automatically by `custom.js`.
- **Local Electron UI state**: On a fresh install, the right-side rail defaults to collapsing `Speed / Cache / Tokens` (click any header to toggle); dragging the left sidebar to `~268px` matches our 1080p baseline; both dark and light modes are styled, with dark graphite as the primary reference.
- **Upstream Antigravity updates**: If a future release alters a specific DOM path, only that piece falls back to default styling without breaking functionality. Issues are welcome.

## Repository Layout

```text
suzhe-graphite/
├── theme/
│   ├── custom.css               Design system: dark/light tokens, 43px bar, ClearType, components, motion
│   ├── custom.js                Runtime layer: 7 subsystems on one bus (1 Observer + 1 timer)
│   └── config.recommended.json  Recommended patch config merged at install time
├── prompts/
│   └── GEMINI.md                Companion Antigravity global workflow & output-style prompt (Chinese)
├── scripts/
│   ├── install.mjs              Auto-backup, file install, config merge, and GEMINI.md sync
│   └── uninstall.mjs            Manifest-driven byte-exact restore
├── tools/perf/
│   └── bench.mjs                CDP performance-budget & invalidator checker
├── docs/
│   ├── ARCHITECTURE.md          Layered architecture & selector constraints (Chinese)
│   ├── DESIGN.md                Base design specification (Chinese)
│   ├── PERFORMANCE.md           Blink invalidation traces & fixes (Chinese)
│   ├── banner.png               Repository banner
│   └── compare.png              v1.1.0 before/after demo screenshot
├── install.bat / install.sh     One-click installers (forward all CLI flags)
├── uninstall.bat / uninstall.sh One-click uninstallers (forward all CLI flags)
├── CHANGELOG.md                 Release history (Chinese)
├── LICENSE / NOTICE             Apache-2.0 license & trademark notice
└── package.json
```

## Contributing

- Architecture & selector rules: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · Performance traces: [docs/PERFORMANCE.md](docs/PERFORMANCE.md) · Base spec: [docs/DESIGN.md](docs/DESIGN.md) · Changelog: [CHANGELOG.md](CHANGELOG.md).
- Hard constraints for PRs: never edit upstream `core/`; introduce zero `:has()` selectors, zero active `backdrop-filter: blur()`, zero `.5px` font sizes, zero extra `MutationObserver`s or polling timers, and zero network requests or personal paths.
- Before submitting, run `node tools/perf/bench.mjs` while Antigravity is idle and confirm `globalInvalidatorRules === 0` and `activeMarkdownStyleCopies === 0`.

## Community

| | |
|---|---|
| Website | [suzhe.ai](https://suzhe.ai) |
| Telegram group | [t.me/suzheaichat](https://t.me/suzheaichat) |
| Telegram channel | [t.me/suzheaichannel](https://t.me/suzheaichannel) |
| Contact Suzhe on Telegram | [@RJ_HeatDeath](https://t.me/RJ_HeatDeath) |
| QQ group | 1131825420 |

Issues and pull requests are welcome.

## License

[Apache License 2.0](LICENSE). The Suzhe AI names and logo are not covered by the license; see [NOTICE](NOTICE).

## Acknowledgements

- [chuanban Antigravity theme patch](https://github.com/Anarcadia/chuanban-antigravity-theme-patch) (MIT): runtime injection, hot reload, local read-only telemetry store, and Chinese localisation. `suzhe-graphite` is built on its `user/` extension layer.
