# Contributing to suzhe-graphite

Thank you for helping improve `suzhe-graphite`. All contributions — bug fixes, macOS / Linux / HiDPI layout verifications, localization refinements, and documentation updates — are welcome.

## Development Workflow

1. **Prerequisites**: Node.js `22+` (zero `npm install` dependencies required).
2. **Edit modular sources only**:
   - CSS modules live in `src/css/` (ordered by [src/manifest.json](src/manifest.json)).
   - JS modules live in `src/js/` (ordered by [src/manifest.json](src/manifest.json)).
   - **Never hand-edit `theme/custom.css` or `theme/custom.js` directly.**
3. **Rebuild committed artifacts**:
   ```sh
   npm run build
   ```
   Built `theme/` files remain committed so end users downloading the GitHub ZIP can run `install.bat` / `install.sh` with zero dependencies.
4. **Run the full quality gate** (mirrors GitHub Actions CI across Ubuntu, macOS, and Windows):
   ```sh
   npm run check
   ```
   This executes `build:check`, `lint`, and the `node:test` installer suite (`tests/installer.test.mjs`).

## Hard Engineering Constraints (CI-Enforced)

- **Never modify Antigravity application binaries (`app.asar`)**.
- **CSS budgets**:
  - `0` `:has()` selectors
  - `0` active `backdrop-filter: blur()` declarations
  - `0` fractional `.5px` `font-size` values
  - `0` `font-weight: 450` declarations
  - Balanced braces; pure LF line endings (`.bat` files use CRLF)
- **JS budgets**:
  - `<= 1` `MutationObserver` across the entire patch (attach new handlers to `_bus`)
  - `<= 1` `setInterval` (attach periodic checks to `_bus.slowTicks`)
  - Register every listener, wrapper, and custom DOM attribute with `onClean(...)` so hot reloads never leak
  - Zero outbound network requests, telemetry, or remote assets
- **Localization parity**:
  - Any new key added to `DICT` or `SUB_TERMS` in `src/js/20-usage-rail.js` must be populated for all 5 supported locales (`en`, `zh-CN`, `zh-TW`, `ja`, `ko`). `npm run lint` verifies key parity automatically.
  - Keep `WORKING_LABELS` (`src/js/60-status-stages.js`) and `DIVIDER_LABELS` (`src/js/80-new-divider.js`) in sync across all 5 locales.
- **Privacy**: never commit personal paths, usernames, tokens, API keys, or screenshots containing private conversation text.

## Live Verification for UI Changes

When changing layout, selectors, or runtime behavior:

1. Test both **Dark** and **Light** themes.
2. Run `node tools/perf/bench.mjs` while Antigravity is idle and confirm `globalInvalidatorRules === 0` and `activeMarkdownStyleCopies === 0`.
3. Attach cropped, sanitized screenshots in your pull request.

## Reference Docs

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — layered architecture & module layout (Chinese)
- [docs/DESIGN.md](docs/DESIGN.md) — color tokens, typography, and motion specs (Chinese)
- [docs/PERFORMANCE.md](docs/PERFORMANCE.md) — Blink style-invalidation profiling notes (Chinese)
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — community standards
- [SECURITY.md](SECURITY.md) — security reporting policy
