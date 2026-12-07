<p align="center">
<img src="docs/banner.png" alt="suzhe-graphite — Graphite palette · Crisp typography · Measured performance" width="100%">
</p>

<p align="center">
<b>English</b> · <a href="README.zh-CN.md">简体中文</a>
</p>

<p align="center">
<a href="LICENSE"><img alt="License: Apache-2.0" src="https://img.shields.io/badge/license-Apache--2.0-0071e3"></a>
<img alt="Google Antigravity theme" src="https://img.shields.io/badge/Antigravity-Theme-1d1d1f">
<img alt="Version 1.1.0" src="https://img.shields.io/badge/version-1.1.0-6e6e73">
</p>

# suzhe-graphite

**suzhe-graphite** is a graphite design layer and companion global collaboration prompt for the Google Antigravity desktop app, made by [Suzhe AI](https://suzhe.ai). It brings a restrained neutral palette, a single-row 43px title bar, full 5-region Windows 1080p ClearType typography, a collapsible right-side usage rail, compositor-thread motion, and our engineering cadence rules (`prompts/GEMINI.md`).

Install it once — either by downloading the package or handing this link to an AI Agent — to replicate the exact same setup. One command puts everything back.

<p align="center">
<img src="docs/compare.png" alt="Same app, same conversation. Left: Antigravity default. Right: with suzhe-graphite." width="100%">
<br><sub>Same app, same conversation. Left: Antigravity default. Right: with suzhe-graphite. Demo content.</sub>
</p>

**Not affiliated with Google or Anthropic.** The design language follows the restrained style of today's leading AI desktop clients, such as Claude Desktop. Every style and script is original; no third-party fonts, icons or brand assets are included.

## Features

### Design & Typography

- **Neutral graphite palette (with light mode support).** Primary dark canvas `#191919`, sidebar `#1F1F1F`, composer `#303030`, paired with warm paper light mode (`#FAF9F6`). Layers rely on solid opaque tones with zero `backdrop-filter: blur()`.
- **Single-row 43px title bar.** Hides the native `Antigravity / Workspace / View / Window` menu row, turns the header and sidebar top into a 43px drag region, and docks `minimize / maximize / close` cleanly alongside toolbar buttons on a single baseline with zero overlap (see Compatibility to restore the menu row).
- **Windows 1080p ClearType alignment.** Segoe UI with Microsoft YaHei: `16px / 21px` body, `11px` paragraph spacing, `4px` list-item spacing, `16px / 22px` user bubbles. Zero `.5px` font sizes, `font-synthesis: none`, and opaque backgrounds on the composer and model bar so all five screen regions hit LCD ClearType.
- **Floating pill composer.** Matches Claude Desktop's compact single-row pill (`765×43px` @ 1080p), restores the full-color Gemini icon with crisp `#F5F5F5` model text, suppresses model/settings hover tooltip flash, fixes the dark-mode voice icon fill, raises running-state bottom clearance (`+64px`), and removes the duplicate 48px native bottom fade that veiled the status row.
- **Long messages & Markdown polish.** Long user message bubbles lock to `max-height: 360px` internal scroll with zero layout jump; blockquotes render as subtle micro-cards, inline code gets clean surface separation, and CJK italics stay upright.
- **Right-side usage rail (`Ctrl+Shift+U`).** Reads the upstream patch's local read-only metrics (`metrics: true`, `metricsMode: "full"`) for session, context, speed, cache and token breakdown with a ZH/EN toggle. Collapses `speed / cache / tokens` by default for breathing room and throttles updates while streaming.
- **Sidebar, new-chat page & settings.** Left-aligned sidebar groups with disclosure chevrons and clipped-row fix; centred serif greeting on the new-chat page; non-effective appearance options hidden in Settings.

### Motion & Reliability

- **4-dot organic status indicator.** Pre-sampled 60Hz parametric loops driven by compositor-thread Web Animations (`thinking / running / reading / editing`), staying smooth even when the main thread is busy.
- **2× supersampled comet spinner & 3-state step plan.** Slow conic-gradient loading ring and unified `done / in_progress / pending` checklist cards.
- **Wave `New` unread divider.** Appears after returning to a thread with new messages, with tab-switch debounce to prevent false triggers, clearing automatically on send.
- **Blank-viewport-on-send fix (P0).** Moves bottom composer reserve inside AutoScroll `contentRef` (`scrollHeight === contentRef.offsetHeight`) and cancels conflicting native `minHeight` Web Animations after send.
- **Compositor budget.** Animations touch only `transform` and `opacity` and respect `prefers-reduced-motion`; zero `:has()` in `custom.css`; unified single `MutationObserver` + 1 hidden-paused fallback timer in `custom.js`.

### Companion Global Prompt (`prompts/GEMINI.md`)

- Installed to `~/.gemini/config/GEMINI.md` by default (your existing `GEMINI.md` is backed up first). Encodes the concise Chinese engineering cadence (**brief confirm → execute → milestone updates → real verification → concise delivery**) with zero filler.
- Pass `--skip-prompt` if you only want the visual skin and want to keep your own `GEMINI.md`.

## Requirements

- Google Antigravity 2.34 or later (verified on 2.38)
- The [chuanban Antigravity theme patch](https://github.com/Anarcadia/chuanban-antigravity-theme-patch) (MIT, tested on `v6.3.4`). suzhe-graphite builds on its `user/` extension layer.
- Node.js 22 or later

## Install

### Option 1: Hand the link to an AI Agent (Recommended)

Send this message to your AI Agent (Antigravity, Claude Code, Codex, etc.):

```text
Please install the latest release of https://github.com/suzhe-ai/suzhe-graphite (theme skin, recommended config, and prompts/GEMINI.md global prompt). If chuanban-antigravity-theme-patch is not installed yet, install it first following its instructions, then verify hot reload works.
```

<details>
<summary>Deterministic checklist for AI Agents</summary>

1. Verify `node -v` is `v22+`.
2. Check whether `~/.gemini/antigravity/theme-patch/core` exists. If not, install the upstream patch from `https://github.com/Anarcadia/chuanban-antigravity-theme-patch` first (never edit `core/`).
3. Clone or download this repository:
   `git clone --depth 1 https://github.com/suzhe-ai/suzhe-graphite.git`
4. Run from the repository root:
   `node scripts/install.mjs` (append `--skip-prompt` if the user asks not to touch `~/.gemini/config/GEMINI.md`).
   - Backs up any existing `custom.css`, `custom.js`, `config.json` and `GEMINI.md` to `~/.gemini/antigravity/theme-backups/graphite-<time>/`.
   - Copies `theme/custom.css` and `theme/custom.js` into `~/.gemini/antigravity/theme-patch/user/`.
   - Merges `theme/config.recommended.json` (`preset: "absolutely"`, `darkPreset: "forest-night"`, `metricsMode: "full"`, `modules.metrics: true`, `modules.i18n: false`, etc.) into `user/config.json` while keeping the user's other keys.
   - Copies `prompts/GEMINI.md` to `~/.gemini/config/GEMINI.md`.
5. Wait ~3 seconds and confirm the theme patch hot-reloads cleanly (no restart required).
6. Remind or confirm with the user:
   - In Antigravity **Settings → Appearance**, pick the Dark theme and turn off **Follow system** (Light mode is also styled).
   - For exact 1080p proportions, drag the left sidebar width to **`~268px`**.
   - Disable third-party plugins that inject composer footer pills (e.g. Agy Capsule / Agy Powertools metrics pill).
   - Note that the single-row 43px title bar hides the `Antigravity / Workspace / View / Window` menu row, and share how to restore or uninstall.

</details>

### Option 2: Download ZIP / Local installer

1. Install the [chuanban Antigravity theme patch](https://github.com/Anarcadia/chuanban-antigravity-theme-patch) first and verify Antigravity loads themes.
2. Download this repository (**Code → Download ZIP**, or `git clone https://github.com/suzhe-ai/suzhe-graphite.git`).
3. Run the installer (installs theme files, merges recommended config, and writes `prompts/GEMINI.md`):

   Windows:

   ```powershell
   .\install.bat
   ```

   macOS / Linux:

   ```sh
   sh ./install.sh
   ```

   Theme only (skip global prompt):

   ```sh
   node scripts/install.mjs --skip-prompt
   ```

4. In Antigravity, open **Settings → Appearance**, choose the Dark theme and turn off **Follow system**. Drag the left sidebar to `~268px` for exact 1080p proportions.

The installer backs up your current `custom.css`, `custom.js`, `config.json` and `GEMINI.md` to `~/.gemini/antigravity/theme-backups/graphite-<time>/` before writing Graphite. Only required config keys are merged; your other settings stay intact. Hot reload picks up the files within a few seconds with no restart needed.

To preview changes without writing anything:

```sh
node scripts/install.mjs --dry-run
```

## Uninstall

Windows:

```powershell
.\uninstall.bat
```

macOS / Linux:

```sh
sh ./uninstall.sh
```

Uninstalling restores your backed-up `custom.css`, `custom.js`, `config.json` and `GEMINI.md` (or removes `GEMINI.md` if it did not exist before Graphite was installed).

## Compatibility

- **Third-party composer metric plugins**, such as Agy Capsule or the Agy Powertools metrics pill, clash with Graphite's footer design and significantly increase style recalculation cost. Turn them off.
- **Built-in upstream `metrics` module**: starting in `1.1.0`, the recommended config enables `modules.metrics: true` and `metricsMode: "full"` to populate the right-side usage rail; its expensive global CSS invalidator rule is automatically stripped by `custom.js`.
- **Single-row 43px title bar**: hides the native `Antigravity / Workspace / View / Window` text menu row while keeping window dragging and minimize / maximize / close controls. To restore the menu bar, remove the `Claude-style single 43px title row` block at the bottom of `~/.gemini/antigravity/theme-patch/user/custom.css`.
- **Dark & Light**: calibrated primarily for dark graphite, with matching light-mode support (`#FAF9F6`).
- If an Antigravity update changes page structure, an individual style may fall back to the original look until updated; nothing breaks. Issues are welcome.

## What's inside

```text
theme/
├── custom.css               Design system: palette, 43px single-row header, ClearType typography, components, motion
├── custom.js                Interaction & perf layer: WAAPI dot engine, usage rail, New divider, blank-fix, rule patcher
└── config.recommended.json  Recommended config merged into the theme patch at install time
prompts/
└── GEMINI.md                Companion global Antigravity engineering cadence & output style prompt (Chinese)
scripts/                     Installer and uninstaller (auto backup/restore for theme + GEMINI.md)
tools/perf/bench.mjs         Performance-budget checker
docs/                        Architecture, design spec and performance report (Chinese)
```

## Contributing

- See [docs/DESIGN.md](docs/DESIGN.md) for the design spec, [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for architecture and constraints, and [docs/PERFORMANCE.md](docs/PERFORMANCE.md) for performance notes.
- Keep core constraints intact: never edit upstream `core/`, avoid `:has()` and `backdrop-filter: blur()`, and do not add extra `MutationObserver`s or polling timers.
- Before submitting, run `node tools/perf/bench.mjs` while Antigravity is idle to verify invalidator rules and Markdown style deduplication.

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

- [chuanban Antigravity theme patch](https://github.com/Anarcadia/chuanban-antigravity-theme-patch): runtime injection, hot reload, local read-only telemetry and Chinese localisation. Graphite is built on its `user/` extension layer.
