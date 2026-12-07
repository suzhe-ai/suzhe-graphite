# 更新日志

[English](CHANGELOG.md) · **简体中文**

本文件按 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/) 规范记录 `suzhe-graphite` 的全部重要变更，版本号遵循 [语义化版本（SemVer）](https://semver.org/lang/zh-CN/)。

## [1.4.0] - 2026-12-07

新增纯手动触发、带 SHA-256 完整性校验的一键升级工具，并补齐中英双语 Keep a Changelog 日志。

### 新增
- **手动版本检查与一键升级工具（`scripts/update.mjs`、`update.bat`、`update.sh`）**：
  - **严格按需触发**：仅在你主动执行命令时访问 GitHub Releases API；Antigravity 运行时继续保持 **100% 本地离线、零外发网络请求**。
  - 支持 `--check`（只检查不下载、零写入）、`--json`（搭配 `--check` 输出结构化 JSON，便于脚本与 AI Agent 调用）、`--force`、`--dry-run`、`--lang <en|zh>`、`--with-prompt`、`--prompt-lang <zh|en>`、`--skip-prompt` 与 `--home <dir>`。
  - 下载官方标签压缩包后，自动解析 Release 说明中的 **SHA-256 校验表** 并逐文件比对前缀；任何缺失或哈希不匹配立即以退出码 `1` 中止，**不改动任何已安装文件**。
  - 内置严格标签正则校验、GitHub 域名白名单、符号链接与 Zip-Slip 路径逃逸拦截，以及优先走系统代理的 `curl` 下载（自动回退 `fetch`）。
- **中英双语 Keep a Changelog 日志**：根目录 [CHANGELOG.md](CHANGELOG.md) 升级为英文主版（符合全球开源仓库惯例），同步维护中文版 [CHANGELOG.zh-CN.md](CHANGELOG.zh-CN.md)。
- **npm 快捷命令**：新增 `npm run check-update` 与 `npm run update-theme`。
- **离线更新器回归测试**：`tests/installer.test.mjs` 扩充至 **17 项 `node:test` 用例**，基于本地回环 HTTP Mock 服务器与纯 JS ZIP 生成器验证 `--help`、`--check --json`（最新/可升级）、`--dry-run`、完整沙箱升级 + `uninstall.mjs` 字节级回滚及篡改哈希拦截（CI 全程零外网依赖）。

### 变更
- 在 [README.md](README.md)、[README.zh-CN.md](README.zh-CN.md)、[SECURITY.md](SECURITY.md) 与 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) 补充「订阅 GitHub Releases 通知」「手动一键升级」及「Antigravity 官方更新后优化是否保留」说明。
- `scripts/lint.mjs` 纳入 `scripts/update.mjs` 语法检查。
- 更新 `docs/banner.png`（`2560×1280`）版本徽标为 `v1.4.0`。

## [1.3.0] - 2026-12-07

面向全球开源用户的体验与国际化升级版本。

### 新增
- **自有 UI 5 语种本地化（`en` · `zh-CN` · `zh-TW` · `ja` · `ko`）**：
  - `src/js/00-bus.js` 提供统一的 `_bus.getLocale()` / `_bus.normLocale()`。
  - 右侧用量栏 `DICT` 扩展至 5 语种 × `51` 键，按语种统一时长/调用次格式；`locSub` 与 `locRawLabel` 升级为双向映射；底部一键切换 `EN ↔ 宿主语言`。
  - 波浪未读分隔线（`New` / `新消息` / `新訊息` / `新着` / `새 메시지`）与 `aria-label`、即时加载占位、状态动词正则、Tooltip 抑制正则与设置页净化 `HIDDEN_SETTING_LABELS`（同时兼容官方与上游 `chuanban` 译词）全面补齐。
- **英文配套提示词**：新增 [prompts/GEMINI.en.md](prompts/GEMINI.en.md)（保留简体中文 [prompts/GEMINI.md](prompts/GEMINI.md) 兼容）。
- **安装器升级**：新增 `--prompt-lang <zh|en>`、`--lang <en|zh>`、缺失/非法参数严格校验、`manifest.json` 的 `promptLang` 字段与 `npm run install-full:en`。
- **CI 多语言门禁**：`scripts/lint.mjs` 校验 5 语种键一致性与 `{n}` 占位符，并全量扫描 Markdown 相对链接。
- **开源仓库治理文件**：新增 [CONTRIBUTING.md](CONTRIBUTING.md)、[SECURITY.md](SECURITY.md)、[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)、`.editorconfig`、`.github/PULL_REQUEST_TEMPLATE.md` 及 `.github/ISSUE_TEMPLATE/`（`bug_report.yml`、`platform_report.yml`、`config.yml`）。

### 修复
- **`Overview` 浮层遮挡对话正文**：移除把原生 `.animate-overview-panel` 左移 `327px` 的规则（1080p 下压住正文 `33px`）。`Overview` 展开时写入 `data-cd-overview-open="1"` 自动折叠对应窗格 `.cd-rail`（留出 `131px` 间距），关闭后自动恢复；展开期间点用量图标或按 `Ctrl+Shift+U` 仅收起 `aria-pressed="true"` 的 `Overview` 并切回用量栏（分屏安全）。

### 安全
- 将 `scripts/lint.mjs` 隐私正则泛化为通用 API Token、私钥头与本机用户路径检测。

## [1.2.0] - 2026-12-07

工程化重构与跨平台兼容性修复版本。

### 新增
- **模块化源码**：无损拆分为 `src/css/`（9 个模块）与 `src/js/`（10 个模块），由 `src/manifest.json` 声明顺序；构建产物仍提交在 `theme/` 中保持零依赖可用。
- **零依赖构建与检查**：新增 `scripts/build.mjs`（`--check`）与 `scripts/lint.mjs`（强制 `:has() === 0`、生效 `blur() === 0`、`.5px font-size === 0`、`font-weight: 450 === 0`、`MutationObserver <= 1`、`setInterval <= 1`、LF 换行规范与隐私扫描，并输出透明统计）。
- **自动化测试与三系统 CI**：新增 `tests/installer.test.mjs`（9 项 `node:test` 用例）与 `.github/workflows/ci.yml`（`ubuntu-latest`、`macos-latest`、`windows-latest`，Node 22）。
- **离线模型图标回退**：远端 `gstatic.com` `[data-testid="model-selector-icon"]` 加载失败或卸载时，通过 `data-cd-model-fallback="gemini"` 渲染内联原创几何四角星 SVG（`data:image/svg+xml`）。

### 变更
- **`GEMINI.md` 改为安全显式启用（opt-in）**：默认安装仅改皮肤与 `config.json`，需同步提示词时传入 `--with-prompt`（保留 `--skip-prompt` 兼容别名）。
- 重绘 `docs/banner.png`（`2560×1280`），收敛 README 夸饰措辞，校准 `0 .5px font-size` 徽章，新增多平台支持矩阵并同步 `ARCHITECTURE.md` / `DESIGN.md`。

### 修复
- **平台自适应单行 `43px` 顶栏（`data-cd-os` / `data-cd-win-controls`）**：仅 Win/Linux 折叠原生菜单行；macOS 保留原生红绿灯安全区并用 `var(--cd-surface-0)` 衔接顶部背景（修复顶部黑条），无自定义三键时不留右侧 `104px`，HiDPI（`>= 1.5dppx`）保留 `-webkit-font-smoothing: antialiased`。

## [1.1.0] - 2026-12-07

全面同步主力版主题皮肤与全局协作提示词。

### 新增
- 单行 `43px` 顶栏（整行按钮基线 `cy = 21.5px`，暗/浅色零接缝）。
- 合成器线程 `DotEngine`（60Hz 预采样 WAAPI 参数循环）、2× 超采样彗星环、三态步骤清单卡片与防抖波浪 `New` 未读分隔线。
- 右侧实时用量栏（`Ctrl+Shift+U`），流式 `~480ms` 节流 + diff 跳过，默认折叠明细。
- 配套全局提示词（`prompts/GEMINI.md`）与 AI Agent 一键安装指引。
- 暖纸白浅色模式（`#FAF9F6`，`68` 组 `body:not(.dark)` 规则）。

### 修复
- Windows 1080p 五区 DirectWrite ClearType 校准（`76.3% – 91.4%`，输入框由 `14.1%` 提至 `90.6%`）。
- 长对话回车发送后 `AutoScroll` 空白屏根因修复（`scrollHeight === contentRef.offsetHeight`）。
- `toggle-aux-sidebar` 与关闭按钮重叠及 `#1F1F1F` 底色接缝。
- 运行态底部留白由 `+28px` 抬至 `+64px`，移除重复 `48px` 原生渐隐层，修复暗色语音模式图标 `<path>` 发黑与阴影框。

## [1.0.2] - 2026-12-06

### 修复
- 右上角窗口按钮区底色由 `#1F1F1F` 统一为画布色 `#191919`。

### 新增
- README 原版对比演示图（`docs/compare.png`）。

## [1.0.1] - 2026-12-05

### 变更
- 仓库迁至 `suzhe-ai` 组织并更名为 `suzhe-graphite`。
- 许可证由 MIT 改为 Apache License 2.0，新增 [NOTICE](NOTICE)。
- 文档拆分为英文主版 README 与简体中文 `README.zh-CN.md`。

## [1.0.0] - 2026-12-05

### 新增
- 首个公开版本：中性石墨深色设计系统、排版、尊重「减少动态效果」的动效、Blink 样式失效规则清理、Markdown 样式去重、事务备份安装/卸载器与 CDP 性能检查工具 `tools/perf/bench.mjs`。

[1.4.0]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.0.2...v1.1.0
[1.0.2]: https://github.com/suzhe-ai/suzhe-graphite/releases/tag/v1.0.2
[1.0.1]: https://github.com/suzhe-ai/suzhe-graphite/releases/tag/v1.0.1
[1.0.0]: https://github.com/suzhe-ai/suzhe-graphite/releases/tag/v1.0.0
