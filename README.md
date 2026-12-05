<p align="center">
<img src="docs/banner.png" alt="suzhe-graphite — Graphite palette · Crisp typography · Measured performance" width="100%">
</p>

<p align="center">
<b>English</b> · <a href="README.zh-CN.md">简体中文</a>
</p>

<p align="center">
<a href="LICENSE"><img alt="License: Apache-2.0" src="https://img.shields.io/badge/license-Apache--2.0-0071e3"></a>
<img alt="Google Antigravity theme" src="https://img.shields.io/badge/Antigravity-Theme-1d1d1f">
<img alt="Version 1.0.2" src="https://img.shields.io/badge/version-1.0.2-6e6e73">
</p>

# suzhe-graphite

**suzhe-graphite** is a graphite dark design layer for the Google Antigravity desktop app, made by [Suzhe AI](https://suzhe.ai). It brings a restrained neutral palette, crisp system typography, subtle motion and a set of measured rendering-performance fixes.

Install it once and Antigravity looks and feels this way. One command puts everything back.

<p align="center">
<img src="docs/compare.png" alt="Same app, same conversation. Left: Antigravity default. Right: with suzhe-graphite." width="100%">
<br><sub>Same app, same conversation. Left: Antigravity default. Right: with suzhe-graphite. Demo content.</sub>
</p>

**Not affiliated with Google or Anthropic.** The design language follows the restrained style of today's leading AI desktop clients, such as Claude Desktop. Every style and script is original; no third-party fonts, icons or brand assets are included.

## Features

### Design

- **Neutral graphite palette.** Canvas `#191919`, sidebar `#1F1F1F`, composer `#303030`. Layers differ by lightness only, with no colour cast.
- **System typography.** Segoe UI with Microsoft YaHei: 15px body, 21px line height, 11px paragraph spacing, rendered by ClearType on Windows.
- **Reworked sidebar.** Conversations line up with group titles, groups get a disclosure chevron, timestamps are gone. Hover, selected and pressed each have their own solid colour.
- **Centred new-chat page.** A serif greeting with the brand mark, and the composer right below it.
- **Only settings that work.** Options that have no effect under this design are hidden; the dialog gets entrance and backdrop motion.

### Motion

- When you send, your message bubble rises on a gentle spring, then the reply area fades in.
- Menus scale and fade in from their trigger; tooltips fade in.
- Every animation touches only `transform` and `opacity`, so it runs on the compositor thread. Motion turns off when the system asks for reduced motion.

### Performance ([docs/PERFORMANCE.md](docs/PERFORMANCE.md))

- Removes three kinds of CSS rules that invalidate style for the whole page. Inserting an element anywhere drops from up to 40ms to under 1ms.
- Markdown inline styles are kept once, globally; new replies no longer add style sheets to the document.
- Zero style recalculation while idle.
- A built-in performance-budget checker, so every release can be measured against the last.

## Requirements

- Google Antigravity 2.34 or later (verified on 2.38)
- The [chuanban Antigravity theme patch](https://github.com/Anarcadia/chuanban-antigravity-theme-patch) (MIT). suzhe-graphite is a design layer on top of it.
- Node.js 22 or later

## Install

1. Install the theme patch by following its own instructions, and make sure Antigravity loads themes.
2. Download this repository (**Code → Download ZIP**, or `git clone https://github.com/suzhe-ai/suzhe-graphite.git`).
3. Run the installer:

   Windows:

   ```powershell
   .\install.bat
   ```

   macOS / Linux:

   ```sh
   sh ./install.sh
   ```

4. In Antigravity, open **Settings → Appearance**, choose the dark theme and turn off **Follow system**.

The installer first backs up your current `custom.css`, `custom.js` and `config.json` to `~/.gemini/antigravity/theme-backups/graphite-<time>/`, then writes Graphite. It merges only the config keys it needs and keeps the rest of your settings. The theme patch reloads within a few seconds; no restart needed.

To see what would change without touching anything:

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

Uninstalling restores your original files and settings from the backup made at install time.

## Compatibility

- **Plugins that inject metrics into the composer footer**, such as Agy Capsule or the Agy Powertools metrics pill, clash with Graphite's footer design and make every style recalculation noticeably more expensive. Turn them off.
- Graphite is dark-only for now.
- If an Antigravity update changes the page structure, an individual style may stop applying until the next release. That spot falls back to the original look; nothing breaks. Issues are welcome.

## What's inside

```text
theme/
├── custom.css               Design system: palette, typography, layout, components, motion
├── custom.js                Interaction and performance layer: motion, CSS invalidation fixes, style dedupe, state markers
└── config.recommended.json  Recommended config merged into the theme patch at install time
scripts/                     Installer and uninstaller
tools/perf/bench.mjs         Performance-budget checker
docs/                        Architecture, design spec and performance report (Chinese)
```

## Contributing

- The design spec is in [docs/DESIGN.md](docs/DESIGN.md); architecture and constraints are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
- Before you submit, run `node tools/perf/bench.mjs` while Antigravity is running and make sure every budget passes (exit code 0).
- Front-end files carry no comments. Put explanations in commit messages and docs.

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

- [chuanban Antigravity theme patch](https://github.com/Anarcadia/chuanban-antigravity-theme-patch): runtime injection, hot reload and Chinese localisation. Graphite is built on its `user/` extension layer.
