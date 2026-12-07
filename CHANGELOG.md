# 更新日志

## 1.3.0

面向全球开源用户的体验与国际化升级版本：新增官方 `Overview` 浮层优先让位机制、全套自有 UI 5 语种自动本地化与 CI 词典校验、中英文双语配套提示词与安装器双语 CLI，以及标准开源社区治理文件。

- **`Overview` 浮层优先让位（零遮挡对话正文）**：移除此前将原生 `.animate-overview-panel` 往左推 `327px` 的规则（该规则在 1080p 下会压住对话正文右侧 `33px`）。当官方 `Overview` 卡片展开时，通过复用单根 `MutationObserver` 为对应 `[data-testid="overview-panel-host"]` 写入 `data-cd-overview-open="1"` 自动折叠右侧 `.cd-rail`（正文与卡片之间留出 `131px` 间距，不覆盖本地偏好）；关闭 `Overview` 后自动滑回。在 `Overview` 展开期间主动点击用量折线图标或按 `Ctrl+Shift+U`，会自动收起当前 `aria-pressed="true"` 的 `Overview` 并切回用量栏（分屏安全）。
- **自有 UI 5 语种本地化（`en` / `zh-CN` / `zh-TW` / `ja` / `ko`）**：
  - 在 `src/js/00-bus.js` 提供统一的 `_bus.getLocale()` / `_bus.normLocale()` 语言解析。
  - 右侧用量栏 `DICT` 扩展至 5 语种 × `51` 个键；时间与时长单位（`秒 / 分 / 小时`、`呼出 #`、`第 N 次调用`）按语种一致格式化；`locSub` 与 `locRawLabel` 升级为中英双向映射，避免子 Agent 与回退行混排；底部快捷切换按钮在 `EN` 与宿主语言（默认 `zh-CN`）间一键切换，兼容旧 `localStorage` 键值 `"zh"`。
  - 波浪未读分隔线（`src/js/80-new-divider.js`）文案与 `aria-label` 随 5 语种动态更新（`New` / `新消息` / `新訊息` / `新着` / `새 메시지`）。
  - 状态指示器即时占位（`Working` / `处理中` / `處理中` / `処理中` / `작업 중`）与动词正则、Tooltip 抑制正则、设置页净化 `HIDDEN_SETTING_LABELS`（同时兼容 Antigravity 官方中文与上游 `chuanban` 译词，覆盖 5 语种）全面补齐。
- **双语配套提示词与安装器升级**：
  - 新增英文版配套提示词 `prompts/GEMINI.en.md`（保留 `prompts/GEMINI.md` 简体中文原路径兼容）。
  - `scripts/install.mjs` 新增 `--prompt-lang <zh|en>`（默认 `zh`）、`--lang <en|zh>` 双语 CLI 输出，严格校验缺失或无效参数（退出码 `1`），并在 `manifest.json` 记录 `promptLang`；新增 `npm run install-full:en`。
- **静态门禁增强与 12 项自动化测试**：
  - `scripts/lint.mjs` 新增 5 语种 `DICT` / `SUB_TERMS` / `WORKING_LABELS` / `DIVIDER_LABELS` 键一致性与 `{n}` 占位符校验，全仓库 Markdown 相对链接扫描，并将隐私正则升级为通用密钥 / 私钥头 / 本机路径检测。
  - `tests/installer.test.mjs` 扩展至 12 项 `node:test` 用例（覆盖 `--prompt-lang en`、`--lang zh`、非法/缺失参数拦截与 5 语种校验）。
- **全球开源仓库治理文件**：新增 `CONTRIBUTING.md`、`SECURITY.md`、`CODE_OF_CONDUCT.md`、`.editorconfig`、`.github/PULL_REQUEST_TEMPLATE.md` 及 `.github/ISSUE_TEMPLATE/`（`bug_report.yml`、`platform_report.yml`、`config.yml`）。
- **Banner 与文档同步**：更新 `docs/banner.png`（`2560×1280`，含 `5 Locales` / `v1.3.0` 徽标），在中英文 README 中明确区分 Antigravity 原生界面语言、用量栏局部语言切换与上游可选 `modules.i18n` 补丁。

## 1.2.0

工程化重构与跨平台兼容性修复版本：拆分模块化源码与零依赖构建/检查管线，补齐 9 项自动化测试与三系统 GitHub Actions CI，将全局提示词改为安全显式启用（opt-in），并修复 macOS 顶栏黑条与离线模型图标缺失问题。

- **平台自适应单行 `43px` 顶栏（`data-cd-os` / `data-cd-win-controls`）**：
  - 运行时一次性标记 `html[data-cd-os="win|mac|linux"]`，并同步探测 `[data-testid="custom-window-controls"]` 写入 `html[data-cd-win-controls="1|0"]`（热重载自动清理）。
  - 仅在非 macOS 平台折叠原生 `.agy-shell > .shrink-0.flex` 与隐藏 `[data-testid="title-menu-bar"]`；macOS 保留原生红绿灯安全区，并将 `.agy-shell` 与顶部容器背景统一为 `var(--cd-surface-0)`，修复 macOS 顶部黑条问题。
  - 仅在存在自定义窗口按钮（`data-cd-win-controls="1"`）时为顶栏与右上角按钮组保留 `104px` 右侧空位，macOS / 无自定义三键环境下不再留白错位。
  - 在 `@media (min-resolution: 1.5dppx)` 下为 macOS 保留 `-webkit-font-smoothing: antialiased`，不影响 Windows 96 DPI 1× ClearType 渲染。
- **模型选择器离线图标回退**：上游 `[data-testid="model-selector-icon"]` 加载自远端 `gstatic.com`，网络不可达时 React `onError` 会静默卸载 `<img>` 导致图标空白。新增 `syncModelIconFallback`，仅在远端图标缺失或 `naturalWidth === 0` 且标签匹配 `gemini` 时，写入 `data-cd-model-fallback="gemini"` 并通过内联 `data:image/svg+xml` 渲染原创几何四角星回退图标；远端图标正常加载时完全不干预。
- **模块化源码与零依赖构建管线**：将原先两个单文件无损拆分为 `src/css/`（9 个模块）与 `src/js/`（10 个模块），由 `src/manifest.json` 声明拼接顺序；新增 `scripts/build.mjs`（支持 `--check` 校验产物一致性）。构建后的 `theme/custom.css`（`4,220` 行 / `154.9 KB`）与 `theme/custom.js`（`2,993` 行 / `125.4 KB`）继续提交在仓库中，ZIP 下载与一键脚本保持零 `npm` 依赖可用。
- **静态检查与透明指标（`scripts/lint.mjs`）**：自动校验 JSON 语法、源码与产物同步、`node --check`、CSS 花括号配平、硬约束（`:has() === 0`、生效 `backdrop-filter: blur() === 0`、`.5px` `font-size === 0`、`font-weight: 450 === 0`、`MutationObserver <= 1`、`setInterval <= 1`）、孤立源码文件、Markdown 链接、LF 换行规范（`*.bat` 为 CRLF）及隐私敏感模式，并输出透明统计（含非字号 `.5px` 边框/遮罩数、`!important` 与 `#cd` 优先级层级计数）。
- **`GEMINI.md` 改为安全显式启用（opt-in）**：默认运行 `install.bat` / `install.sh` / `node scripts/install.mjs` **仅安装皮肤与推荐配置**，不再默认覆盖用户的 `~/.gemini/config/GEMINI.md`；需要同步安装配套协作提示词时传入 `--with-prompt`（或执行 `npm run install-full`），安装前仍自动备份并支持字节级还原。保留 `--skip-prompt` 向后兼容别名（同时传入时优先跳过），新增 `--help` / `-h`。
- **自动化测试与三系统 CI**：新增 `tests/installer.test.mjs`（基于 `node:test` 的 9 项回归测试）与 `.github/workflows/ci.yml`（覆盖 `ubuntu-latest`、`macos-latest`、`windows-latest`，Node 22），自动运行 `build:check`、`lint` 与 `test`；新增 `.gitattributes` 统一换行符。
- **Banner 与文档同步校准**：重绘 `docs/banner.png`（`2560×1280`）嵌入脱敏后的新版 UI 预览（单行 `43px` 顶栏、波浪 `New` 分隔线、右侧用量栏）；收敛中英文 README 的夸饰措辞，将徽章口径精确为 `0 .5px font-size`，新增 CI 状态徽章、多平台支持矩阵与静态透明度统计，并同步更新 `docs/ARCHITECTURE.md` 与 `docs/DESIGN.md`。

## 1.1.0

全面同步当前主力版主题皮肤与全局协作提示词，新增 AI Agent 一键安装说明。

- **单行 43px 顶栏**：隐藏顶部 `Antigravity / Workspace / View / Window` 文字菜单行，标题栏与侧栏顶部统一为 43px 拖动区；最小化 / 最大化 / 关闭按钮停靠右侧，修复 `toggle-aux-sidebar` 与关闭按钮重叠及 `#1F1F1F` 底色接缝，整行按钮基线统一为 `cy = 21.5px`（暗/浅色均无接缝）。
- **Windows 1080p ClearType 全区对齐**：正文升级至 `16px / 21px`、用户气泡 `16px / 22px`、段距 `11px`、列表项距 `4px`；清零 `.5px` 半像素字号，禁用伪粗体（`font-synthesis: none`）；拆离输入框顶部 22px `::before` 渐隐条并补齐不透明纯色底，左侧栏、正文、气泡、右侧栏、输入框五大区域稳定命中 LCD ClearType。
- **底部胶囊输入框与运行态优化**：对齐 Claude 桌面端单行比例（1080p 下 `765×43px`）；恢复原生彩色 Gemini 图标与 `#F5F5F5` 模型文字；屏蔽模型/设置按钮悬停 tooltip 闪烁；运行态底部预留由 `+28px` 抬高到 `+64px`，移除遮挡状态行的重复 48px 原生渐隐层；修复暗色语音模式图标 `<path>` 发黑与阴影框，并居中 43px 输入框内按钮。
- **状态微动效与组件升级**：4 点状态指示器改为基于 Web Animations API 合成器线程的 60Hz 连续参数循环；加载圆环升级为 2× 超采样慢速彗星尾迹；统一 `done / in_progress / pending` 三态步骤清单卡片；新增带切换防抖的波浪线 `New` 未读分隔线；超长用户消息气泡锁定 `max-height: 360px` 内部滚动不跳动；精修引用块微卡片、行内代码与中文斜体排版。
- **右侧实时用量栏与 P0 防空白修复**：`Ctrl+Shift+U` 切换用量栏，流式期间节流刷新，无本地记录时默认折叠 `速度 / 缓存 / Token` 明细；将底部预留移入 `AutoScroll` `contentRef` 并取消发送瞬间原生 `minHeight` 动画冲突，解决长对话回车发送空白屏。
- **浅色模式兼容**：同步补齐浅色模式（`#FAF9F6`）关键组件配色。
- **配套全局提示词与安装器升级**：新增 `prompts/GEMINI.md`（安装器默认同步到 `~/.gemini/config/GEMINI.md`，支持自动备份/还原与 `--skip-prompt`）；`config.recommended.json` 与 `install.mjs` 同步启用 `metrics: true`、`metricsMode: "full"`、`preset: "absolutely"` 等实机推荐项；中英文 README 新增 AI Agent 一键安装提示词与步骤清单。

## 1.0.2

- 修复：右上角窗口按钮区的底色是 `#1F1F1F`，和旁边顶栏的 `#191919` 对不上，现在统一为画布色。
- README 加入原版与 Graphite 的对比图（同一个应用、同一段对话，演示内容）。

## 1.0.1

加入苏哲 AI 系列。

- 仓库迁到 `suzhe-ai` 组织，更名为 `suzhe-graphite`，旧地址自动跳转。
- 许可证由 MIT 改为 Apache License 2.0，新增 NOTICE：「苏哲 AI」等名称和标志不在授权范围内。
- README 改为英文主版加简体中文版，顶部加入系列横幅，增加交流渠道。
- 主题文件没有改动。

## 1.0.0

首个公开版本。

- 石墨深色设计系统：配色、系统字体排版、侧栏、顶栏、输入框、消息、代码、菜单、提示框、设置页、新建页。
- 交互动效：发送气泡弹簧上升、回复淡入、菜单缩放淡入、设置弹窗入场，支持「减少动态效果」。
- 性能修复：移除三类整页失效的 CSS 规则，Markdown 样式去重，不在 body 上写动态变量；空闲零重算。
- 安装器与卸载器：自动备份，合并配置时保留用户已有设置，一键还原。
- 性能预算检查工具 `tools/perf/bench.mjs`。
