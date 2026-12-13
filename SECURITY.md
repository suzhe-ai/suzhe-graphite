# Security Policy

## Security Posture

`suzhe-graphite` is a strictly local desktop UI theme and rendering patch:

- **Zero runtime network requests**, zero telemetry, and zero remote script or font loading (`googleFonts: false`).
- **Strictly manual updater**: `scripts/update.mjs` (`update.bat` / `update.sh`) contacts GitHub Releases API **only** when explicitly invoked by the user, enforces a strict host allowlist (`api.github.com` / `github.com`), checks tag format and symlink/zip-slip path containment, verifies artifact SHA-256 prefixes against the Release checksum table, and hands off to the transactional backup installer.
- **Offline SVG fallback only**: when Antigravity's native remote model icon fails to load, an inline geometric `data:image/svg+xml` shape is rendered locally.
- **Zero application binary mutations**: writes only to `~/.gemini/antigravity/graphite/`, `~/.gemini/antigravity/theme-patch/user/`, OS user-level autostart entries, and — solely when `--with-prompt` is explicitly passed — `~/.gemini/config/GEMINI.md`, with automatic manifest-backed backups prior to every write.
- **Automated static checks**: CI scans all tracked text files for leaked tokens, private key headers, and local user paths on every push and pull request.

## Supported Versions

| Version | Supported |
|---|---|
| `1.7.x` | Yes |
| `1.6.x` | Security fixes only |
| `< 1.6` | Please upgrade |

## Reporting a Vulnerability

If you discover a security or privacy issue (for example, unsafe DOM injection, path traversal in install/uninstall scripts, or leaked sensitive data), please **do not** open a public issue with exploit details.

Instead, report it privately via one of the following channels:

1. **GitHub Security Advisories** (preferred): use the **Report a vulnerability** button under the repository's **Security** tab.
2. **Direct maintainer contact**: Telegram `@RJ_HeatDeath` or via [suzhe.ai](https://suzhe.ai).

Please include steps to reproduce, affected version, and operating system. We aim to acknowledge reports within 48 hours.
