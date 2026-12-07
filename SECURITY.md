# Security Policy

## Security Posture

`suzhe-graphite` is a strictly local desktop UI theme and rendering patch:

- **Zero outbound network requests**, zero telemetry, and zero remote script or font loading (`googleFonts: false`).
- **Offline SVG fallback only**: when Antigravity's native remote model icon fails to load, an inline geometric `data:image/svg+xml` shape is rendered locally.
- **Zero upstream core mutations**: writes only to `~/.gemini/antigravity/theme-patch/user/` and — solely when `--with-prompt` is explicitly passed — `~/.gemini/config/GEMINI.md`, with automatic manifest-backed backups prior to every write.
- **Automated static checks**: CI scans all tracked text files for leaked tokens, private key headers, and local user paths on every push and pull request.

## Supported Versions

| Version | Supported |
|---|---|
| `1.3.x` | Yes |
| `1.2.x` | Security fixes only |
| `< 1.2` | Please upgrade |

## Reporting a Vulnerability

If you discover a security or privacy issue (for example, unsafe DOM injection, path traversal in install/uninstall scripts, or leaked sensitive data), please **do not** open a public issue with exploit details.

Instead, report it privately via one of the following channels:

1. **GitHub Security Advisories** (preferred): use the **Report a vulnerability** button under the repository's **Security** tab.
2. **Direct maintainer contact**: Telegram `@RJ_HeatDeath` or via [suzhe.ai](https://suzhe.ai).

Please include steps to reproduce, affected version, and operating system. We aim to acknowledge reports within 48 hours.
