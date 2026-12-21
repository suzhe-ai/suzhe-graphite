# 架构说明（v1.7.29）

## 运行时分层

```text
Antigravity (Electron, React + Tailwind · 零改动 app.asar)
├─ ~/.gemini/antigravity/graphite/
│  └─ daemon.mjs          自研零依赖本地回环 CDP 热注入守护进程（跨平台 Win/Mac/Linux）
├─ ~/.gemini/antigravity/theme-patch/user/
│  ├─ custom.css          构建产物（深/浅双色设计层）
│  ├─ custom.js           构建产物（7 大子系统 · 5 语种 · 原生状态直读）
│  └─ config.json         增量合并推荐键，保留用户已有字段
├─ ~/.gemini/config/
│  └─ GEMINI.md           可选配套协作提示词（仅在传入 --with-prompt 时写入）
└─ ~/.gemini/antigravity/theme-backups/
   └─ graphite-<time>/    每次安装自动备份 + manifest.json 事务清单
```

自研 `scripts/daemon.mjs` 仅使用 Node.js 22+ 标准库（零第三方 npm 包），通过本地回环（`127.0.0.1`）`DevToolsActivePort` WebSocket 协议将 `user/custom.css` 注入为 `<style id="suzhe-graphite-style">`，并以零 `eval` 方式执行 `user/custom.js`，文件修改后毫秒级热重载生效。Graphite 不修改 Antigravity 任何应用二进制或 `app.asar`，官方升级不会冲掉加载器与主题，卸载时可实时热移除并字节级还原。

## 源码组织与零依赖构建流

自 `1.2.0` 起，仓库采用**模块化源码 + 预构建提交**模式：日常改动只在 `src/` 进行，通过 `node scripts/build.mjs` 按 `src/manifest.json` 顺序无损拼接生成 `theme/custom.css` 与 `theme/custom.js`。构建产物随仓库一起提交，确保普通用户下载 ZIP 后无需 `npm install` 即可直接运行 `install.bat` / `install.sh`。

### `src/css/`（9 个模块 → `theme/custom.css`）

| 文件 | 职责 |
|---|---|
| `00-base-and-settings.css` | 隐藏冲突指标插件、设置弹窗净化、基础变量与深色主表层 |
| `10-usage-rail.css` | 右侧实时用量栏（`Ctrl+Shift+U`）、折叠头摘要、Overview 展开时自动让位折叠 |
| `20-composer-and-scroll.css` | 输入框基础容器、滚动条、运行态底部留白（`--cd-composer-h + 64px`） |
| `30-motion-and-indicators.css` | 入场动效、2× 超采样彗星环、`prefers-reduced-motion` 降级 |
| `40-typography-and-markdown.css` | 正文/代码块/引用微卡片/表格/行内代码/中文斜体排版 |
| `50-light-theme.css` | 纯中性白灰浅色模式（`#FFFFFF` / `#FAFAFA` / `#EBEBEB`）346 组 `body:not(.dark)` 覆写 |
| `60-timeline-and-step-plan.css` | 时间线节点、`/compact` 回执、三态步骤清单卡片（`done / in_progress / pending`）、波浪 `New` 分隔线 |
| `70-composer-pill-and-home.css` | 悬浮胶囊输入框、新建页居中问候语布局、底部渐隐 `::before` 伪元素 |
| `80-titlebar-and-calibration.css` | 平台自适应单行 `44px`（`cy = 22.0px`）5 轨顶栏、1080p ClearType 校准、暗色语音图标修复、离线四角星回退与 macOS Retina 抗锯齿 |

### `src/js/`（24 个模块 → `theme/custom.js`）

所有运行时子系统挂载在单一调度总线 `_bus` 上，全页仅创建 **`1` 个根 `MutationObserver`** 与 **`1` 个后台自动暂停的兜底 `setInterval`**。

| 文件 | 对应子系统 / 职责 |
|---|---|
| `00-bus.js` | `_bus` 事件总线、`ctx.onCleanup` 清理注册、统一 5 语种解析（`_bus.getLocale`）、平台属性 `data-cd-os` 与窗口三键探测 `_syncWinControls` |
| `10-graphite-core.js` | `initGraphite`：样式表全局失效规则清洗、Markdown `<style>` 全局去重为 `#cd-md-shared`、发送动效、新建页标记、设置页净化、分屏标记、标题栏 `--cd-sidebar-w` |
| `20-usage-rail-locale-and-format.js` … `24-usage-rail-toolbar-and-loop.js`（按职责拆成 5 个文件：文案与格式化、数据读取、配额与账号、渲染、工具栏与刷新循环；共用一个 `initUsageRail` 闭包） | `initUsageRail`：直读原生 `agentStateProvider` 与 `modelQuotaApi`（订阅 `onDidChange` 实时驱动），流式 `~480ms` 节流 + diff 跳过、`/compact` 预估回落与绿色 `已压缩` 标签、默认折叠明细、5 语种 `DICT`（`70` 键）、`Overview` 展开自动让位折叠、`Ctrl+Shift+U` |
| `30-layout-embed-cards.js` … `39-layout-media-modal-and-scan.js`（按职责拆成 10 个文件：卡片识别与帧脚本、卡片生命周期、视口与图片、输入框、文案与无效嵌入、粘贴文档、卡片动作、悬停与提问卡、会话切换、灯箱与扫描；共用一个 `initLayoutFixes` 闭包，构建时按清单顺序拼接） | `initLayoutFixes`：P0 `AutoScroll` 空白屏修复（`contentRef` 内置预留 + `stabilizeAfterSend`）、`--cd-composer-h` `ResizeObserver`、离线 `model-selector-icon` 回退 `syncModelIconFallback` |
| `40-selector-optimizer.js` | `initSelectorOptimizer`：词法扫描展开顶层 `:is(...)` 命中 Blink 祖先布隆过滤器，用恒真 `:not()` 补齐精确优先级，替换前校验匹配元素集合一致 |
| `50-focus-modality.js` | `initFocusHasModality`：鼠标交互期间停泊原生 `~40` 条 `:has(:focus-visible)` 规则，按下 `Tab` 立即恢复 |
| `60-status-stages.js` | `initStatusStages`：纯 GPU `.cd-shimmer-clone` 思考扫光同步、多态状态指示器、150ms/240ms 状态交接与切入运行态会话即时进度提示 |
| `61-run-meta.js` | `initRunMeta`：订阅宿主 `provider.onDidChange()`，以 O(1) 步骤缓存与 60ms 平滑追赶曲线在状态行旁实时展示耗时与 token 计数 |
| `70-tooltip-and-observer.js` | 预抑制模型/设置按钮悬停 tooltip 闪烁，并统一驱动根 `MutationObserver` 分发 |
| `80-new-divider.js` | `initNewDivider`：仅追踪真实正文 `[data-markdown-root]` 指纹的精准 `New` 未读状态机（离开 `≥800ms` 标已读、原生 `status-unread-dot` 首访门控、15s 切窗门槛、跨越 `Worked for`/工具块回退锚定与切会话首帧原子落位） |
| `90-cleanup.js` | 热重载与卸载时的统一收尾 |

## 运行时 DOM 属性契约

| 属性 | 挂载节点 | 取值与语义 |
|---|---|---|
| `data-cd-os` | `<html>` | `win` / `mac` / `linux`，启动时一次性写入，控制顶栏折叠与 macOS Retina 抗锯齿 |
| `data-cd-win-controls` | `<html>` | `1` / `0`，按 `[data-testid="custom-window-controls"]` 是否存在实时同步，仅 `1` 时启用顶栏右侧 `104px` 留白 |
| `data-cd-model-fallback` | `[data-testid="model-selector-trigger"]` | `gemini`，仅当远端 `gstatic.com` 图标缺失或 `naturalWidth === 0` 且标签含 `gemini` 时写入，触发内联 `data:image/svg+xml` 几何四角星 `::before` |
| `data-cd-overview-open` | `[data-testid="overview-panel-host"]` | `1`，当官方 `.animate-overview-panel` 卡片展开时写入，自动折叠该窗格的 `.cd-rail` 并在关闭后恢复 |
| `data-cd-page` | `<body>` | `home` 等页面态标记，区分新建页与对话页输入框几何 |
| `data-cd-split-secondary` | 侧栏会话行 | 分屏模式下标记非焦点窗格对应的行 |

以上所有属性在热重载 `ctx.onCleanup` 时均会主动清理。

## CSS 优先级与无源码注入取舍（透明说明）

由于 Graphite 属于**零源码改动的外部运行时注入层**，必须稳定压过上游带 ID 加权的内联/补丁样式与 Tailwind 工具类，因此样式表中存在：

- 统一使用 `html:is(#cd#cd#cd, *)`（3 级，`2,097` 处）与少量 `html:is(#cd#cd#cd#cd, *)`（4 级，`917` 处）优先级前缀；
- 组件覆写声明带 `!important`（`4,930` 处），同时由 `scripts/css-parse.mjs` 静态门禁保证 `0` 条被后续同/高优先级完全覆盖的死声明；
- 边框、轮廓与遮罩中保留 `8` 处非字号 `.5px` / `1.5px` 细线值（**字号 `font-size` 中严格为 `0` 处 `.5px`**）。

这些是无源码注入架构的明确权衡，全部由 `scripts/lint.mjs` 持续计数公开，避免静默膨胀；同时在运行时由 `initSelectorOptimizer` 自动展开顶层 `:is(...)` 并验证匹配集合一致，不牺牲 Blink 匹配性能。

## 静态硬约束与 CI 质量门禁

`.github/workflows/ci.yml` 在 `ubuntu-latest`、`macos-15-intel`、`windows-latest`（Node 22）上并行执行：

1. `npm run build:check`：校验 `src/` 拼接结果与已提交的 `theme/custom.css`、`theme/custom.js` 逐字节一致。
2. `npm run lint`（`scripts/lint.mjs`）：
   - JSON 语法与 `node --check` 语法检查；
   - CSS 花括号配平（`braceDepth === 0`）；
   - `:has()` 选择器 `=== 0`；
   - 生效的 `backdrop-filter: blur()` `=== 0`；
   - 半像素 `font-size` `=== 0`、`font-weight: 450` `=== 0`、CSS 死覆写声明（`overriddenDeclarations`）`=== 0`；
   - `MutationObserver <= 1`、`setInterval <= 1`；
   - 无未纳入 `src/manifest.json` 的孤立源码文件；
   - 5 语种（`en` / `zh-CN` / `zh-TW` / `ja` / `ko`）`DICT` / `SUB_TERMS` / `WORKING_LABELS` / `DIVIDER_LABELS` 键一致性与 `{n}` 占位符校验；
   - 全仓库 Markdown 相对链接有效；
   - LF 换行规范（`*.bat` 为 CRLF，配合 `.gitattributes`）；
   - 通用密钥 / 私钥头 / 本机路径隐私扫描。
3. `npm test`（`tests/installer.test.mjs` + `tests/theme-invariants.test.mjs`）：79 项 `node:test` 回归测试（20 项安装器/独立守护进程/离线升级器测试 + 59 项 CSS/JS 设计、动效、纯 GPU 扫光、实时 token、排印、尾卡零重载池化、`New` 未读状态机、选择器与零强制回流不变量单测）。

运行时性能约束：
- 防抖使用 `queueMicrotask`，避免 `requestAnimationFrame` 在后台暂停导致状态位卡死；
- 不在 `body` 或 `html` 上写高频变化的 CSS 变量（`--cd-sidebar-w` 仅写标题栏自身）；
- 仅在 `childList` 与精确 `attributeFilter` 上监听变化；
- 性能失效排查详见 [PERFORMANCE.md](PERFORMANCE.md)。
