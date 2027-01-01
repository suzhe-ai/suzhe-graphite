# 更新日志

[English](CHANGELOG.md) · **简体中文**

本文件按 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/) 规范记录 `suzhe-graphite` 的全部重要变更，版本号遵循 [语义化版本（SemVer）](https://semver.org/lang/zh-CN/)。

## [1.7.46] - 2026-12-31

彻底修复 Antigravity `2.43.1` `TrustedHTML` 下**首次点进带内嵌卡片对话偶发 `#121212` 纯黑框**的根因，新增**离屏传图画布编码快路径**将大图与多图上传/粘贴主线程耗时最高压缩 **10.1 倍**（4 张 4K PNG 批传阻塞直降 **60.5%**），并将配套 `<agent-embed>` 卡片规范升级为**桌面 / 手机网页 / 原生 iOS App 三端兼容协议**（`105 / 105` 单测全绿）。

### 修复
- **首次点进带内嵌 `<agent-embed>` 卡片对话偶发 `#121212` 纯黑框（`src/js/30-layout-embed-cards.js`、`src/js/31-layout-embed-lifecycle.js`、`src/js/36-layout-card-actions.js`、`tests/theme-invariants.test.mjs`）**：
  - 查明 Antigravity `2.43.1` 对 `iframe.srcdoc` 传入的是 `TrustedHTML` 对象而非原生 `string`，导致 `installProtoSrcdocHook` 中 `typeof val === "string"` 漏拦首次同步写入、退回挂载后二次覆写并触发 Chromium OOPIF 首次渲染黑屏（再次切入才恢复）；新增 `unwrapSrcdocValue`（识别 `window.trustedTypes.isHTML(val)` 与 `TrustedHTML`）及 `writeNativeSrcdoc` 安全回退，确保首次赋值即单次导航一步命中。
  - 强化 `armEmbedSizeWatch`（新增 `isPatchedWithOwnSizer`、`_cdSizeWatchKey` 去重与双 `rAF` `removeAttribute("srcdoc")` → `writeNativeSrcdoc` 最多 2 次自愈重建），根治不透明源 `about:srcdoc` 偶发卡死并杜绝未加载帧盲显黑框（无界面 Chrome 35 轮压测 `35 / 35` 全过）。
- **上传 / 粘贴 / 拖入图片偶发主线程卡顿与响应慢（`src/js/35-layout-paste-docs.js`、`src/js/39-layout-media-modal-and-scan.js`、`tests/theme-invariants.test.mjs`）**：
  - 针对 Antigravity 原生 `e5b` / `g5b` 主线程同步 `canvas.toDataURL` 重编与 6 轮 JPEG 二分压缩，新增仅作用于离屏传图 `<canvas>`（`!this.isConnected`）的编码快路径（`patchedCanvasDrawImage` + `patchedCanvasToDataURL` + `uploadCanvasMeta` `WeakMap`，卸载与热重载时在 `onClean` 完整还原原生原型）：
    - 2000px 且 3.93 MB 以内的 1:1 JPEG/WebP 零损耗 `0ms` 直通，跳过无意义画布重编；
    - 320px 缩略图跳过必败的 PNG 编码与 6 轮二分搜索，直接单次 JPEG 输出；
    - 超过 2000px 的高噪 PNG（`> 3.93 MB`）与慢速软编 WebP 直接高画质 JPEG 输出，清晰 UI 截图仍保留无损 PNG。
  - 活体 Antigravity Electron 实测：`1920×1080` UI 截图 PNG `4ms → 2ms`（无损 PNG 保留）、`1600×1000` JPEG `31ms → 6ms`（`5.2×`）、`2560×1440` WebP `292ms → 29ms`（`10.1×`）、`3840×2160` 高噪 PNG `322ms → 104ms`（`3.1×`），连续 4 张 4K PNG 批传 `860ms → 340ms`（主线程阻塞降 `60.5%`）。

### 优化
- **桌面 Graphite / 手机网页 / 原生 iOS App 三端 `<agent-embed>` 卡片交互协议（`prompts/GEMINI.md`、`prompts/GEMINI.en.md`）**：
  - 明确 Google 原生 iOS / Android App 使用独立 `WKWebView` 沙箱渲染内嵌 HTML 且不桥接 `PROMPT` 到原生聊天框的架构边界，升级双语配套提示词卡片规范：非桌面端点击事件在同步调用栈内立即执行同步复制（修复 `setTimeout` 在 iOS 失去手势权限必败问题），并在卡片行内原位展开状态条 + 只读可点选指令框 +「复制指令」按钮（取代易滑出视口的 `fixed bottom` 提示）；卡片 C 次级「保持现状」按钮非桌面端就地折叠为浅灰单行态，补齐 `cursor: pointer; -webkit-tap-highlight-color: transparent` 与 `touch-action: manipulation`（`105 / 105` 单测全绿）。

## [1.7.45] - 2026-12-29

彻底根治**左侧点击切换长对话后的正文反跳与上下拉锯问题**：通过 React Fiber 原生句柄一步移交 Antigravity `AutoScroll` / `V4b` 滚动恢复状态机（彻底消灭 `392–800px` 反向回弹与 `2000ms` 幽灵定时器）、将初始地板基准对齐至真实单行 `88px`（消除每会话 `+6px` 差值）、为最新轮异步 `changed-files-card` 落地第 0 帧精准预占位，并升级为对标桌面端高稳态架构的**因果上滚防误脱锚状态机 + `3.5s` 静置补锚窗 + 绘制前双微任务校准**（`104 / 104` 单测全绿）。

### 修复
- **左侧切换长对话正文反跳、`V4b` 双向拉锯与 `2000ms` 延迟回弹（`src/js/00-bus.js`、`src/js/10-graphite-core.js`、`src/js/32-layout-viewport-and-images.js`、`src/js/38-layout-view-switch.js`、`src/js/39-layout-media-modal-and-scan.js`、`src/css/20-composer-and-scroll.css`、`src/css/40-typography-and-markdown.css`、`tests/theme-invariants.test.mjs`）**：
  - **原生 `AutoScroll` / `V4b` 句柄移交与阅读意图分离**：离开对话前精准记录真实阅读位置状态（`leaveScrollIntentByCid`）。离开时处于底部的会话（含运行中会话及切走期间后台新增步骤的会话）在切回绘制前同微任务直接调用 `vp` 上第 2 层 Fiber 暴露的原生 `AutoScroll.forceScrollToBottom()`（`findAutoScrollHandle` / `handOverNativeAutoScrollToBottom`），一步销毁 `V4b` 全部 `setInterval`、`ResizeObserver`、`scroll` 反跳监听与 `2000ms` 定时器，同时清空 `EAd` 地板并重新激活原生跟底；对用户离开前主动滚离底部停在历史中间的会话则进入 `_cdRestoreMode` 尊重原阅读位置，不再与 `V4b` 互殴。
  - **消除每次切换必发的 `+6px` 初始地板差值**：将 `:root` `--cd-composer-h` 与 `20-composer-and-scroll.css` 兜底值从历史遗留 `82px` 统一对齐至实测单行高度 `88px`（`152px` 零误差），避免首次挂载触发 `scrollHeight` 跳变引发二次写入与 `V4b` 重算。
  - **最新轮异步 `changed-files-card` 第 0 帧精准预占位**：新增按 `cid + 最新轮正文指纹` 索引的轻量持久化缓存 `turnCardHeightByKey`（`localStorage["graphite.turnCardH.v1"]`）与 `syncLatestTurnCardHold` / `recordLatestTurnCardHeight`（`data-cd-tcc-hold="1"`），第 0 帧即为空 `[data-testid="turn-cards-container"]` 预留精确高度并在异步卡片落位瞬间无缝释放，根除揭幕后 `-66px` 至 `-198px` 的肉眼正文顶跳。
  - **因果上滚防误脱锚、`3.5s` 静置补锚窗与首帧防闪门控**：严格隔离真实用户向上意图（`vp._cdLastUpIntentAt`：负向滚轮、手指下滑、滚动条拖动/中键、`PageUp`/`Home`/`ArrowUp`/`Shift+Space`、导航跳转）与非用户布局位移（TanStack Virtual 块重测、顶部历史切片补拉、异步卡片/图片加载），杜绝无用户输入时误脱锚；补齐绘制前双微任务 `schedulePrePaintRepin`、单调加载增长写预算放宽与 `isSwitchFastReady` 对 `hidden-slice-loading` / 欠满 `older` 补拉 / 未缓存图片的门控，活体 11 项高危长对话场景压测全部 `0` 视觉跳动、`0` 抢滚（`104 / 104` 单测全绿）。

## [1.7.44] - 2026-12-25

彻底修复 Antigravity `2.43.1`（Chrome 152 / Electron 44）下**内嵌 `<agent-embed>` 决策与巡检卡片偶发渲染成整块 `#121212` 纯黑框**的根因：落地**单次同步 `srcdoc` 拦截**、**反 Blink 跨域节流的非零高度加载视口**、**未加载防盲显与卡死自愈重试**，以及**脚本外最后一个 `</head>` 安全级联注入**（`103 / 103` 单测全绿）。

### 修复
- **内嵌 `<agent-embed>` 决策卡偶发整块 `#121212` 纯黑框（`src/js/30-layout-embed-cards.js`、`src/js/31-layout-embed-lifecycle.js`、`src/js/39-layout-media-modal-and-scan.js`、`src/css/00-base-and-settings.css`、`tests/theme-invariants.test.mjs`）**：
  - 在 `HTMLIFrameElement.prototype.srcdoc` 原生 setter 层安装带代际守卫且卸载自动还原的同步拦截器（`installProtoSrcdocHook` / `interceptEmbedSrcdocSet`），使 Antigravity `B9b` 写入 `srcdoc` 时一步直达补丁版本、全程仅触发**单次** `about:srcdoc` 导航（活体 Electron Chrome 152 20 轮压测 `20 / 20` 全过、`loads = 1`、中位就绪 `32ms`），彻底消除二次覆写导致的 Chromium 双导航竞态与 Antigravity `H.state.navigated = true` 桥接失活，并安全跳过 `offlineSandbox` 只读沙箱帧。
  - 将已带 `[srcdoc]` 但尚未就绪的 `iframe` 改为零文档流占位的非空反节流加载视口（`position: absolute; height: 2px; opacity: 0.001; pointer-events: none`），并在未就绪期间隐藏右上角 `agent-embed-open-button`，杜绝 `sandbox="allow-scripts"` 不透明源帧因 0px 视口触发 Blink 跨域节流。
  - 强化 `armEmbedSizeWatch`：移除 `280ms` 未加载盲目按估算高度亮显逻辑，仅在收到真实 `cd-embed-size` / `RESIZE`（`>= 40px`）或确认 `load` 满 `650ms` 后亮显，并在 `1300ms` / `2400ms` 仍未触发 `load` 且未测高时自动执行最多 2 次单次导航自愈重试。
  - 升级 `EMBED_ALIGN_REV` 至 `19`（`EMBED_SCHEME_REV` 至 `5`），通过 `findSafeCloseHeadIndex` 将 `cd-embed-align-v1` / `cd-embed-scheme-v1` 精准插在脚本外最后一个 `</head>`（晚于 Antigravity `data-host-theme` 与产物自带 `<style>`），并同步切齐 `html`/`body` 的 `color-scheme` 与 `dark`/`light` 类（`103 / 103` 单测全绿）。

## [1.7.43] - 2026-12-24

鉴于 Antigravity 官方已原生支持多语言界面，彻底**移除皮肤自带的 DOM 汉化引擎、`547 KB` 词典与右下角「界面语言」切换开关**，整包直接减负 **`572.6 KB`** 且消除 `rootObserver` 翻译遍历开销，同时保留皮肤自有组件自动跟随官方界面语言（`102 / 102` 单测全绿）。

### 移除
- **冗余 DOM 汉化引擎、词典与语言切换栏（`src/js/65-ui-i18n.js`、`theme/i18n.zh-CN.json`、`src/i18n/overrides.zh-CN.json`、`scripts/sync-i18n.mjs`、`src/js/23-usage-rail-render.js`、`src/js/20-usage-rail-locale-and-format.js`、`src/css/10-usage-rail.css`、`src/js/70-tooltip-and-observer.js`）**：
  - 删除 `472` 行 DOM 翻译模块、`547.4 KB` 简体中文 UI 词典（`7,801` 条）、覆写表、词典同步脚本及 `rootObserver` 中的全部翻译节点入队钩子（JS 模块 `25` → `24`，体积 `1,029.7 KB` → `1,006.5 KB`；CSS `497.9 KB` → `495.8 KB`；总计减负 `572.6 KB`）。
  - 移除右侧用量栏底角的「界面语言 `[ 中文 | EN ]`」分段切换栏，底栏回归纯净单行更新时间戳。
  - 从 `scripts/install.mjs` / `scripts/update.mjs` 移除 `--ui-lang`，从 `scripts/daemon.mjs` 移除词典读取与注入，从 `theme/config.recommended.json` 移除 `uiLang`，精简 `THIRD_PARTY_NOTICES.md` 仅保留 SIL OFL-1.1 字体声明；老用户升级时会自动备份并清理遗留的 `user/i18n.zh-CN.json` 与 `uiLang` 键。

### 优化
- **自有组件直读官方语言自动跟随（`src/js/00-bus.js`、`src/js/24-usage-rail-toolbar-and-loop.js`、`src/js/60-status-stages.js`、`src/js/61-run-meta.js`）**：
  - `_bus.getLocale()` 改为直接读取 Antigravity 官方 `chrome.i18n.getUILanguage()` 与 `<html lang>`（并在热加载时清掉旧版 `data-cd-ui-lang` 属性），让用量栏（5 语种 `69` 键）、运行状态文案、`.txt` 卡片、`/compact` 回执与未读线自动跟随客户端语言，零额外切换控件（`102 / 102` 单测全绿）。

## [1.7.42] - 2026-12-24

紧急修复 **`v1.7.41` 正常发消息被误判并整轮死锁为 `Compacting session…`（正在压缩会话）** 的线上缺陷：对齐 Antigravity 原生 `context_summary` 5 秒静默门槛、根除 `readHostLabelText` 读回插件自绘文案的自锁死循环、修正 `CortexStepStatus.WAITING` 枚举值（`9`）并对齐 `tool-group-collapsible` 纯思考排版位置（`102 / 102` 单测全绿）。

### 修复
- **正常发消息误报并整轮死锁在 `Compacting session…`（`src/js/61-run-meta.js`、`tests/theme-invariants.test.mjs`）**：
  - 对齐 Antigravity `main.js` 原生 `Xsd()` 逻辑，为 `activeHook.hookName === "context_summary"` 补齐 `5 秒`静默门槛（`COMPACT_HOOK_MIN_MS = 5000`），不再把每轮开场几百毫秒的常规上下文检查误判为压缩态，同时补齐进行中 `checkpoint` 步骤（`PENDING`/`RUNNING`/`GENERATING`/`WAITING`）的真实压缩识别。
  - 修复 `readHostLabelText(host)` 优先读回插件自绘 `.cd-shimmer-base` / `.cd-instant-text` 导致一旦触发一次压缩提示便整轮死锁、遮盖真实思考/工具进度与 token 计数的反馈环：改为经 `isPluginUiNode` + `readNativeChildText` 严格只读宿主原始 `.shimmer-text-content` 与原生文本节点，并在 `[data-cd-instant-loading]` 内直接返回空串。
  - 修正 `isStepWaitingStatus` 对应 `CortexStepStatus.WAITING` 的枚举值（`9`，原误写为 `5` / `CLEARED`），在刚发送尚未切换回合时隔离上一轮遗留步骤状态，并让原生文案为纯 `Thinking` 的 `tool-group-collapsible` 同样对齐前置指标排布（`102 / 102` 单测全绿）。

## [1.7.41] - 2026-12-23

落地**长粘贴 `.txt` 卡片第 0 帧零闪现直出**、**普通文本/带图回车发送与尾卡一键直发零弹跳**（直调宿主原生 React Fiber `sendMessage` 零输入框回显、单调发送缓冲垫高、乐观转正式 `20px` 零像素跳差、去气泡回弹过冲与首帧同步挂载运行行），并**1:1 完整升级执行中计时、自适应线性平滑 token 计数与全状态显示引擎**（`102 / 102` 单测全绿）。

### 新增
- **执行中计时、自适应线性平滑 token 计数与全状态显示引擎（`src/js/61-run-meta.js`、`src/js/60-status-stages.js`、`src/js/65-ui-i18n.js`、`src/css/30-motion-and-indicators.css`、`src/js/00-bus.js`、`tests/theme-invariants.test.mjs`）**：
  - 引入 **`2 秒`静默门槛**（`elapsed < 2s` 隐藏耗时与 token 计数，同时持续压住宿主原生 `0s/1s` 读秒），短回复不再闪现 `0s · 1 token` 噪点。
  - 完整实现**自适应窗口线性平滑 token 计数**（首次出 token 按 `1200ms` 从 `0` 线性爬升，后续按每次到达间隔钳位 `300–3000ms` 以 `100ms` 步进平滑推进；切回已运行超 `5s` 的会话直接瞬时贴齐不重头数；减弱动态模式下按 `1s` 跳齐）、**阶梯量化门控**（`1` / `100` / `1e5` / `1e8`）、`Intl.NumberFormat` 紧凑格式（`1 token`、`420 tokens`、`1.0K tokens`、`34.3K tokens`、`1.2M tokens`）、**按回合起点整秒对齐的耗时格式**（`2s`、`1m 0s`、`7m 6s`、`1h 2m 5s`）与就地 `firstChild.nodeValue` 零重建更新。
  - 对齐**分场景排版顺序与全运行状态**：纯思考态呈 `[mark] 7m 6s · 34.3K tokens · Thinking… >`，工具执行/压缩/重试/长等待态自动将指标移至状态标签之后（`[mark] 标签 · 12s · 1.4K tokens >`）；`stopping` 隐藏计时与 token（`Stopping…` / `正在停止…`），`blocked` 静止圆点并隐藏计时与 token 且自动剔除人工等待时段，`compacting`（`context_summary`）与 `retrying` 保留计时、隐藏 token；零 token 静默满 `30s` 切 `Still thinking…` / `仍在思考中…`，满 `60s` 切 `Working through a complex response…` / `正在处理复杂回复…`；有子代理或后台任务时附带 `N task(s) running`（结束后保留 `1500ms` `finished` 提示）。

### 修复
- **长文本粘贴发送与切会话第 0 帧 `.txt` 卡片零闪现（`src/js/00-bus.js`、`src/js/35-layout-paste-docs.js`、`src/js/38-layout-view-switch.js`、`src/js/39-layout-media-modal-and-scan.js`、`src/js/70-tooltip-and-observer.js`、`src/css/60-timeline-and-step-plan.css`）**：
  - 在 `MutationObserver` 同微任务（`upgradeLargeUserMessagesImmediate`）与切换水合首帧（`txtOnly` 零布局读取通道、绕开 `data-cd-switching` 延后）同步完成长文本到 `.txt` 卡片升级，并在提交瞬间用 `data-cd-paste-committing="1"` 遮罩输入框，彻底消除发送后先闪现 `1–2s` 原始长文本再变卡片的过渡。
- **普通文本/带图回车零弹跳与卡片直发零输入框闪填（`src/css/30-motion-and-indicators.css`、`src/css/60-timeline-and-step-plan.css`、`src/css/20-composer-and-scroll.css`、`src/css/00-base-and-settings.css`、`src/js/10-graphite-core.js`、`src/js/31-layout-embed-lifecycle.js`、`src/js/32-layout-viewport-and-images.js`、`src/js/36-layout-card-actions.js`、`src/js/38-layout-view-switch.js`、`src/js/60-status-stages.js`）**：
  - 收尾卡 / 建议任务卡一键执行改为直接调用 Antigravity 原生 React Fiber `sendMessage`（`source: "inlineCard"`），全程不写入也不撑高输入框，并将临时尾卡收起同步锚定至新用户气泡挂载帧原子完成。
  - 根除普通文本与带图发送回弹：移除 `.agy-user-bubble-frame.cd-bubble-enter` 原先 `450ms` `scale(0.92) translateY(6px)` 弹簧过冲，隐藏乐观 `[data-testid="pending-bubble-pulse"]` 闪白层，将 `[data-testid="pending-user-messages"]` 上边距对齐正式回合 `.gap-y-3` 的 `20px`，新增单调 `sendCushionPx` 底部缓冲并由新回复增长等量吸收，在贴底/发送窗口把 `autoscroll-viewport.scrollTo({ behavior: "smooth" })` 改写为 `"instant"`，并在发送第 0 帧同步挂载 `.cd-instant-wrap`（`102 / 102` 单测全绿）。

## [1.7.40] - 2026-12-23

彻底消除**左侧任务切换与主页切换时的 Blink 整树样式重排瓶颈**——实机实测 `conversation-view[data-cd-switching]` 重排从 **`91.9ms` 降至 `0.1ms`（`-99.9%`）**、水合隐身切换从 **`85.5ms` 降至 `0.2ms`（`-99.8%`）**、`body[data-cd-page="home"]` 全页重排从 **`377.2ms` 降至 `7.9ms`（`-97.9%`）**，并同步落地**温热会话第 0 帧零遮屏直出**与 **`daemon.mjs` Antigravity 专属目标过滤**（`99 / 99` 单测全绿）。

### 修复
- **清除会话切换与主页切换整树 Blink 失效规则（`src/css/00-base-and-settings.css`、`src/css/20-composer-and-scroll.css`、`src/css/30-motion-and-indicators.css`、`src/css/40-typography-and-markdown.css`、`src/css/60-timeline-and-step-plan.css`、`src/css/70-composer-pill-and-home.css`、`src/css/80-titlebar-and-calibration.css`、`src/js/36-layout-card-actions.js`、`src/js/37-layout-hover-and-ask-cards.js`、`src/js/38-layout-view-switch.js`、`src/js/39-layout-media-modal-and-scan.js`、`src/js/70-tooltip-and-observer.js`）**：
  - 彻底清除 24 条触发 Blink `whole_subtree_invalid_` 的祖先否定规则（`:not([data-cd-switching="1"])` / `:not([data-cd-hydrating="1"])`，含 `> :not(.cd-dot-ind)` 与未展开 `:is(...)`）；`conversation-view[data-cd-switching="1"]` 仅保留元素级 `transition: none`（`0.1ms`），冷切隐身收敛至叶子 `[data-testid="autoscroll-viewport"][data-cd-vp-hydrating="1"]` 并剔除向下广播整树的继承属性 `pointer-events: none`（`0.1ms / 0.1ms`），步骤卡定格与审批/停止按钮入场改为局部叶子属性（`data-cd-sp-snap`、`data-cd-dock-enter`、`data-cd-stop-enter`）。
  - 清理 `body[data-cd-page="home"]` 下的通配否定规则，并将命中全页 `[data-testid]` 及高频通用类名（`.w-full`、`.mx-auto`、`.relative`、`.flex-shrink-0`）的规则迁至独立的 `.agy-home` 与 `[data-testid="conversation-view"]` 作用域，将 `body[data-cd-page="home"]` 切换耗时从 `193.2ms / 184.0ms` 压至 `3.8ms / 4.1ms`，同时修复双栏并开主页与会话时的样式干扰。
- **`daemon.mjs` 仅注入 Antigravity 主窗口目标过滤（`scripts/daemon.mjs`、`tests/installer.test.mjs`）**：
  - 新增 `isAntigravityTarget(target)` 标题筛选与页内 `checkIsAgyApp()` DOM/标题双重守卫（对非 Antigravity 页面自动跳过并清退旧样式），彻底杜绝 `daemon.mjs` 误向 Antigravity 内置浏览器打开的本机预览页注入主题样式与脚本。

### 优化
- **温热会话零遮屏第 0 帧直出与去重切换管线（`src/js/38-layout-view-switch.js`、`src/js/10-graphite-core.js`、`tests/theme-invariants.test.mjs`）**：
  - 优化 `isSwitchFastReady`，对已在轨迹池中的温热会话跳过 `pendingOlderFill` 与未缓存图片导致的 `90–240ms` 遮屏等待直接首帧显示（仅对未入池的 embed 占位符兜底）；冷切上限收紧至 `64ms` / `110ms` / `120ms`，经 `leavePrepared` 去重离页时的重复 `parkTailEmbeds` 与新消息线快照，并补齐整树失效与预览页过滤回归单测（`99 / 99` 单测全绿）。

## [1.7.39] - 2026-12-23

新增**同会话多图连续浏览预览（`[data-testid="media-modal"]` 内支持鼠标上下滚轮、触控板横滑、全向方向键/`PageUp`/`PageDown`/`Home`/`End` 切图、缩放退回 `1×` 340ms 防误触锁及复制/下载/标题同步）**，并将**左侧任务栏状态点升级为统一的 `6×6px` 同频锁相呼吸圆点与去外晕纯净实心蓝点**（`98 / 98` 单测全绿）。

### 新增
- **同会话多图连续浏览预览（`src/js/39-layout-media-modal-and-scan.js`、`src/js/34-layout-labels-and-invalid-embeds.js`、`src/js/70-tooltip-and-observer.js`、`src/js/00-bus.js`、`src/css/00-base-and-settings.css`、`tests/theme-invariants.test.mjs`）**：
  - 点开 `[data-testid="media-modal"]` 时自动收录当前会话全部可预览图片（Markdown 图片与用户上传附件含 `24×24px` 紧凑缩略图，自动过滤界面小图标）；遇到原生自带翻页的轮播/灯箱弹窗不重复挂载控件，仅增强滚轮与四向键盘。
  - 支持 `1×` 适配态下**鼠标滚轮上下切图**与触控板横滑，区分滚轮刻度与触控板惯性限流防连跳；放大态滚轮仍优先缩放，缩回 `1×` 时带 `340ms` 保护锁避免缩图过头误切下一张（完整保留 `Ctrl/Cmd + 滚轮`、双指捏合与单图滚轮缩放）。
  - 支持**全向键盘切图**（`←`/`↑`/`PageUp`、`→`/`↓`/`PageDown`、`Home`、`End`），切图自动复原 `1×` 缩放并异步预加载邻图（`-1`、`+1`、`+2`）；顶部复制/下载与原生 `[data-testid="media-modal-title"]` 实时同步当前图片，搭配左右悬浮切图按钮、与缩放栏 `38px` 精确齐平的底部计数器胶囊及零模糊深浅双色表面。

### 优化
- **左侧栏统一 `6×6px` 同频锁相呼吸圆点与纯净实心蓝点（`src/css/30-motion-and-indicators.css`、`src/js/10-graphite-core.js`、`src/js/70-tooltip-and-observer.js`、`tests/theme-invariants.test.mjs`）**：
  - 将 `.bg-sidebar` 内的执行中转圈（`status-loading-spinner`）与挂载后台任务终端图标（`status-task-running`）统一收敛为 `16×16px` 槽位居中的 `6×6px` 呼吸圆点（`cd-sb-dot-blink`，`1.2s`，`0.317 ↔ 0.983`，`cubic-bezier(0.393, 0.145, 0.607, 0.855)`），深色 `#C2C2C2` / 选中 `#EFEFEF`、浅色 `#797979` / 选中 `#525252`，正文区与悬停卡片的陶土色旋转环原样保留。
  - 引入捕获级 `animationstart` 与 `syncSidebarDotPhase` 同频锁相（`anim.startTime = -(performance.timeOrigin % 1200)`），零新增 `MutationObserver` 或定时器即可让并发任务与滞后挂载的后台任务保持 `0ms` 相位差齐呼吸，窗口隐藏或减弱动态时自动暂停/定格。
  - 隐藏侧栏 `[data-testid="status-unread-dot"]` 的 `14×14px` 外光晕，保留与呼吸点 `0px` 中心对齐的纯净 `6×6px` 实心蓝点（深色 `#338CED` / 浅色 `#257DE0`），同时保留 `error`、`amber` 与 `muted` 语义色（`98 / 98` 单测全绿）。

## [1.7.38] - 2026-12-23

新增**单总线零重排简体中文界面汉化引擎**（7,801 条清洗合并的 MIT 词典、零篡改 `app.asar`、按系统语言自动启停、`1.9ms` 无损切回英文），并将右侧用量栏底角重构为直观清晰的**全局「界面语言 `[ 中文 | EN ]`」双态分段开关**（`97 / 97` 单测全绿）。

### 新增
- **单总线零重排简体中文界面汉化（`src/js/65-ui-i18n.js`、`src/js/00-bus.js`、`src/js/70-tooltip-and-observer.js`、`src/js/60-status-stages.js`、`theme/i18n.zh-CN.json`、`src/i18n/overrides.zh-CN.json`、`scripts/sync-i18n.mjs`、`THIRD_PARTY_NOTICES.md`）**：
  - 清洗合并 `Anarcadia/chuanban-antigravity-theme-patch`（4,562 条）与 `antigravity-cn-community/Antigravity-Chinese-Localization`（+3,191 条）两套 MIT 开源词典并叠加 203 条 Antigravity 2.43.0 精选覆写，生成 7,801 条零杂项纯键值词典 `theme/i18n.zh-CN.json`（仅中文态惰性解析 4.04 ms），并在 `THIRD_PARTY_NOTICES.md` 规范保留双 MIT 完整许可声明。
  - 复用现有唯一总观察器（全仓继续严守 `1` `MutationObserver`、`1` `setInterval`）与纯 `WeakMap` 原文/属性追踪（零游离 DOM 泄漏），硬性排除 `[data-markdown-root]` 正文、代码块、用户输入、项目名、对话标题、面包屑与模型名，切会话帧（`data-cd-switching="1"`）自动延后刷新，并将活跃状态动词无侵入渲染进 GPU 扫光克隆层。
  - 中文态实机七区 DOM 插入延迟保持 0.1–0.6 ms，全界面一键无损切换耗时仅 1.9 ms（中→英）/ 3.6 ms（英→中）。
- **右下角全局「界面语言 `[ 中文 | EN ]`」分段开关与全链路安装/热注入打通（`src/js/20-usage-rail-locale-and-format.js`、`src/js/23-usage-rail-render.js`、`src/css/10-usage-rail.css`、`src/css/80-titlebar-and-calibration.css`、`scripts/daemon.mjs`、`scripts/install.mjs`、`scripts/update.mjs`、`scripts/uninstall.mjs`、`scripts/lint.mjs`、`theme/config.recommended.json`、`tests/*.test.mjs`）**：
  - 将右侧用量栏底栏拆分为「更新时间戳」与独立分割线下的「地球图标 + 界面语言 + `[ 中文 | EN ]` 双态抬起分段开关」（深浅双色适配、5 语种补齐至 71 键），让用户一眼识别它控制整个 Antigravity 界面的中英文切换。
  - 新增 `uiLang: "auto"` 配置（继续保持 `modules.i18n: false` 兼容旧补丁）、`install.mjs`/`update.mjs` `--ui-lang <auto|zh|en>` 参数、`daemon.mjs` 热监控 `i18n.zh-CN.json` 与可选 `i18n.override.json` 并透传 `osLocale`、`uninstall.mjs` 事务还原，以及 2 项回归单测与 `lint.mjs` 词典/署名门禁（`97 / 97` 单测全绿）。

## [1.7.37] - 2026-12-23

恢复**多任务并发与重会话场景下 Claude 级左侧会话秒切手感**（静止按压提前切换、FastDOM 严格先写后读零强制重排管线与后台流式会话 `onDidChange` 挂载态隔离），并**彻底根除切换会话时 `Invalid embed:` 红色报错框的 1–2 帧闪现**（`95 / 95` 单测全绿）。

### 优化
- **静止按压提前切换、FastDOM 零重排切换管线与后台并发会话隔离（`src/js/10-graphite-core.js`、`src/js/38-layout-view-switch.js`、`src/js/32-layout-viewport-and-images.js`、`src/js/36-layout-card-actions.js`、`src/js/31-layout-embed-lifecycle.js`、`src/js/80-new-divider.js`、`src/js/21-usage-rail-data.js`、`src/js/61-run-meta.js`）**：
  - 新增 `schedulePressRowNav`（首帧 `rAF` 绘出乐观高亮 + `18ms` 静止 `<= 2px` 漂移守卫），在鼠标按键按下期间提前触发 React 目标会话渲染（省去 `75–120ms` 抬手等待延迟），同时对快速滑移（`> 2px`）及 `>= 6px` 拖出双栏分屏 / 拖入输入框 `@` 引用 / 侧栏排序手势保持 100% 零干扰。
  - 将 `prepareSwitchSilent(view)` 重排为严格先写后读 FastDOM 批次（所有 DOM 属性/尾卡插槽/步骤面板写入先行，末尾单次执行 `syncOlderUnderfillPad` + `pinBottomExact` 布局读取），在 `hasPendingColdAssets` 复用 `view._cdLastNaturalH` 测量缓存，在 `data-cd-switching="1"` 期间跳过冗余 `offsetHeight` / `getBoundingClientRect` / `readLexicalPlainText` 同步读，将 `cancelSwitchBounceAnims` 收敛至直属 `gap.children`，并对 `snapshotBeforeLeave` 做 `400ms` 同会话防重。
  - 在 `21-usage-rail-data.js`（`isProviderCidMounted`）与 `61-run-meta.js`（`isCidMountedInView` 及超 6 项未挂载订阅自动修剪）中为 `provider.onDidChange` 增加当前视口挂载门禁，后台并发运行中的其他会话不再抢占前台切换帧预算。

### 修复
- **第 0 帧 `Invalid embed` 与 `agent-embed-fallback` 零闪现 CSS 预分类门禁（`src/css/00-base-and-settings.css`、`src/js/34-layout-labels-and-invalid-embeds.js`、`src/js/70-tooltip-and-observer.js`、`tests/theme-invariants.test.mjs`）**：
  - 为尚未分类的 `div.md-block-card.p-2.border.border-red-500.text-red-500.rounded:not([data-cd-invalid-embed])` 与 `[data-testid="agent-embed-fallback"]:not([data-cd-invalid-embed])` 增加第 0 帧 CSS 预隐藏门禁，并在 `MutationObserver` 中捕获 `class` 属性原地跳变（React 将 `200px` 占位骨架原地改写为红框报错节点时同微任务即时分类隐藏），彻底消除切入旧会话时的红框闪现。
  - 增强 `INV_ERR_SUFFIX_RE` 嵌套括号清洗正则，完整剥离 `([unknown] failed to stat file ... (error ID: ...))` 等多层报错尾缀，仅保留干净文件名（`95 / 95` 单测全绿）。

## [1.7.36] - 2026-12-22

新增 **Antigravity `2.43.0` 深浅双色新表面完整适配**——统一 Markdown 外部图片点击加载卡片/行内徽章、工作区信任受限模式横幅与确认弹窗的 Graphite 中性质感，并同步双语文档兼容标注至 `2.34–2.43+`（`94 / 94` 单测全绿）。

### 新增
- **Antigravity `2.43.0` 深浅双色新表面适配（`src/css/00-base-and-settings.css`、`src/css/50-light-theme.css`、`tests/theme-invariants.test.mjs`）**：
  - 适配 `[data-testid="external-image-placeholder"]` 块级卡片（深 `#202020` / 浅 `#FAFAFA`、`12px` 圆角、屏蔽原生 `blur-md` 彩球发光块改为纯净 `8px` 单色图标槽、校准 `14px` 主机标题与 `12px` 等宽路径）与行内 `[data-inline="true"]` 徽章（深 `#242424` / 浅 `#F4F4F4`、`6px` 圆角、`13px / 18px`）。
  - 适配 `[data-testid="workspace-trust-restricted-banner"]` 不透明受限横幅（深 `#222222` / 浅 `#FAFAFA`、`12px` 圆角、`1px` 细边与高对比主按钮 `[data-testid="workspace-trust-banner-trust-btn"]`）及 `[data-testid="workspace-trust-modal"]`（`[data-testid="workspace-trust-folder-list"]` `10px` 圆角等宽路径列表与 `stay-restricted` / `confirm` 双态按钮）。
  - 更新中英文 README 兼容徽章与环境要求至 `Antigravity 2.34–2.43+`，并补齐与官方内置 `/theme` 插件的互补定位说明（`94 / 94` 单测全绿）。

## [1.7.35] - 2026-12-22

对齐**正文与行内代码排印体系（`0.9em` 跟随粗体行内代码、深色粗体 `"wght" 540`、Windows 等宽栈补 `"Noto Sans SC"` 与 `24px` 1.6 倍中文行高）**，根除正文中行内代码胶囊偏小、粗体行内代码变细及中文段落偏挤的视觉大小不一问题（`93 / 93` 单测全绿）。

### 优化
- **`0.9em` 行内代码与粗体字重轴继承（`src/css/40-typography-and-markdown.css`、`tests/theme-invariants.test.mjs`）**：
  - 将行内 `code`、表格内 `code` 与 `.inline-pill[data-quotable-inline="true"]` 由写死 `13px` 升级为 `font-size: 0.9em`（15px 正文下实算 13.5px、17px 标题下实算 15.3px），并取消写死 `font-weight: 400` 改为 `inherit`。
  - 引入 `--cd-prose-code-fvs` 变量，使深色模式下位于 `strong`、`b`、`h1`–`h6`、`th`、`summary`、`dt` 中的行内代码自动跟随 `"wght" 540` 同步加粗，而独立代码块 `pre` / `.md-code-surface` 保持 `13px / 19px / 400 / normal` 严格隔离。
- **深色粗体校准、Windows 等宽中文回退与 `24px`（1.6 倍）中文行高（`src/css/40-typography-and-markdown.css`、`src/css/80-titlebar-and-calibration.css`、`src/css/00-base-and-settings.css`、`src/css/50-light-theme.css`）**：
  - 将深色模式正文 `strong` / `b` 由 `"wght" 560` 收敛至 `"wght" 540`，柔化与 `"wght" 360` 普通正文同框时的体量反差。
  - 在 `--cd-mono` 中补充 `"Noto Sans SC"`（Windows 置于 `Consolas` 之后、`:root` 置于 `"PingFang SC"` 之后），确保行内中文代码胶囊与代码块中文注释稳定渲染为可变思源黑体，不再回落至 Windows 默认 `NSimSun` 宋体。
  - 将 15px 正文、列表、表格单元格、用户气泡与 `h3`–`h6` 行高由 `21px` 提升至 `24px`（1.6 倍中文行距，`h1`/`h2` 同步为 `17px / 27px`），同时保持输入框与单行状态栏紧凑高度不变（`93 / 93` 单测全绿）。

## [1.7.34] - 2026-12-22

修复**完整版 `InterVariable.ttf` 劫持带圈数字/字母（`①②…⑳`、`Ⓐ`、`❶`）导致字形异常偏大**的问题，恢复主界面、内嵌卡片与本地回环热加载下 `15 × 15 px` 与汉字 1:1 齐平（`92 / 92` 单测全绿）。

### 修复
- **带圈符号 `unicode-range` 隔离与回指（`src/css/40-typography-and-markdown.css`、`src/js/30-layout-embed-cards.js`、`scripts/daemon.mjs`、`tests/theme-invariants.test.mjs`、`tests/installer.test.mjs`）**：
  - 在 `--cd-sans` 与 `<agent-embed>` 卡片字体栈首位新增限定 `unicode-range: U+2460-24FF, U+2776-2793, U+3220-32FF` 的 `@font-face`（`GraphiteCircled`），将 ①②… 等带圈符号统一交回 `PingFang SC` / `Noto Sans SC` 渲染（由 `InterVariable.ttf` 超大 `20.85 × 21 px` 恢复为 `15 × 15 px` 且同步响应 `"wght" 360`）。
  - 在 `scripts/daemon.mjs` 为 `Inter` 回环 `@font-face` 限定 `unicode-range: U+0000-245F, U+2500-2775, U+2794-10FFFF` 并同步输出 `NotoSansSC-VF.ttf` 驱动的 `GraphiteCircled` 兜底规则，所有英文与数字继续 100% 走 `Inter`（`92 / 92` 单测全绿）。

## [1.7.33] - 2026-12-22

带来 **安装与升级自动校验配齐三套 SIL OFL-1.1 开源可变字体（`Inter`、`Noto Sans SC`、`Google Sans Code`）**、**守护进程 `127.0.0.1` 本地回环 `@font-face` 零重启热加载**、**跨区域锁定的 `"Inter", "Noto Sans SC"` 可变排印栈**，以及**无损字体卸载回滚与旧版冲突守护进程清理**（`92 / 92` 单测全绿）。

### 新增
- **安装与升级自动配齐 SIL OFL-1.1 可变字体套件（`scripts/install.mjs`、`scripts/update.mjs`、`scripts/uninstall.mjs`）**：
  - 安装与升级时默认自动校验并安装锁定于 `google/fonts@ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9` 的开源可变字体（`InterVariable.ttf`、`GoogleSansCode-VF.ttf`，Windows/Linux 同步配齐 `NotoSansSC-VF.ttf`，macOS 保留原生 `PingFang SC`）至 `~/.gemini/antigravity/graphite/fonts/` 并附带 `OFL-1.1.txt` 许可声明，仓库源码继续保持零字体二进制提交。
  - 若系统字体目录已存在同哈希文件则 `0 B` 流量本地复用，否则按 jsDelivr / Fastly / GitHub Raw 多源回退（支持自动探测本地代理）并强制校验 64 位 SHA-256；免管理员/零 UAC 注册至用户级字体目录（Windows 写 `%LOCALAPPDATA%\Microsoft\Windows\Fonts` + `HKCU` 注册表 + 非阻塞 `SendNotifyMessageW(WM_FONTCHANGE)`，Linux 写 `~/.local/share/fonts/suzhe-graphite`，macOS 写 `~/Library/Fonts`），并提供 `--skip-fonts` 跳过与 `--font-dir <dir>` 离线目录参数。
  - 将新增的用户级系统字体记录进 `manifest.json`（`installedOsFonts`）供 `scripts/uninstall.mjs` 无损卸载回滚，并在安装时自动停止冲突的旧版主题守护进程（不触碰用户自行安装的 Antigravity 原生插件）。
- **守护进程本地回环 `@font-face` 零重启热加载（`scripts/daemon.mjs`）**：
  - 守护进程在 `127.0.0.1` 启轻量只读白名单字体服务，注入 `<style id="suzhe-graphite-fonts">`（`local(...)` 优先、`http://127.0.0.1:<port>/*.ttf` 兜底）与 `window.__suzheGraphiteFontCss` 并预热 `document.fonts.load(...)`；即便用户在已打开的 Antigravity 内直接让 Agent 升级，也能零重启立刻切到可变字重 `wght 360 / 435 / 460 / 500 / 560`，后续启动直接走系统字体零 HTTP 开销、运行时 100% 离线。

### 优化
- **主界面与 `<agent-embed>` 卡片显式 `"Inter", "Noto Sans SC"` 字体栈（`src/css/40-typography-and-markdown.css`、`src/js/30-layout-embed-cards.js`、`tests/theme-invariants.test.mjs`、`tests/installer.test.mjs`）**：
  - 在 Windows 字体栈中将 `"Noto Sans SC"` 显式置于 `"Inter"` 之后（`:root` 与 `<agent-embed>` 卡片置于 `"PingFang SC"` 之后），并将 `window.__suzheGraphiteFontCss` 同步注入内嵌卡片样式，彻底杜绝原装 Windows 回退至静态微软雅黑导致 `"wght" 360` 失效的问题。
  - 自动化回归测试扩展至 `92 / 92` 项全绿，完整覆盖 `--font-dir` 离线配齐、回环 HTTP 200 `@font-face` 热加载、`--skip-fonts` 与卸载清理。

## [1.7.32] - 2026-12-22

带来 **3000ms S 曲线双层合成器 GPU 扫光（零底边 1px 漏条与 48ms 零闪烁交接）**、**问答「保持现状」回执后自动止停并放行排队消息、收尾卡本地收起与问答等待计时隔离**，以及**分页欠满贴底稳态、嵌套 `75cqh` 与行内芯片尾空防错判、零横滚状态行与步骤卡单次展开恢复转圈**（`91 / 91` 单测全绿）。

### 优化
- **3000ms S 曲线双层合成器扫光与零闪烁状态交接（`src/css/30-motion-and-indicators.css`、`src/css/50-light-theme.css`、`src/js/60-status-stages.js`）**：
  - 将扫光周期升级为 `3000ms`：`0%, 15%`（`translate3d(-62.5%, 0, 0)`）至 `85%, 100%`（`translate3d(-12.5%, 0, 0)`），配合 `cubic-bezier(0.714, 0.121, 0.211, 0.888)` S 曲线与总计 `900ms` 的静息呼吸。
  - 拆分为无遮罩清晰底字层（深色 `#C2C2C2` / 浅色 `#515151`，短态 `Thinking…` 走 `.cd-shimmer-base`、长态走 `.shimmer-text-content`，通过 4 级 `#cd` 优先级压制 `.shimmer-text-mask` 与浅色 `.text-muted-foreground` 防发暗）与遮罩高光层 `.cd-shimmer-clone::after`（`top: 1px; bottom: 1px; right: -300%; left: 0`，`120deg in srgb`，`transparent 37.5% → var(--cd-shimmer-peak) 50% → transparent 62.5%`，峰值深色 `#EDEDED` / 浅色 `#CBCBCB`，全 DPR 缩放下底边亚像素漏条率 `0.000`）。
  - 真实文案变化时通过 `findCloneBandAnim` + `el.appendChild(clone)` 刷新 Blink/Skia `-webkit-mask-clip: text` 缓存并同步回写 `nextAnim.startTime = savedStart`（保持亚毫秒相位连续，1Hz `Thinking for Ns` 刷新不触碰），将状态交接 `gapHold` 由 `380ms` 收紧至 `48ms`，`.cd-instant-row` 第 0 帧即挂 `.cd-run-meta`，并将活跃状态行排除出 `data-cd-live-in="block"` 模糊淡入。
- **「保持现状」回执后自动止停、收尾卡本地收起、等待计时隔离与提示词分流（`src/js/36-layout-card-actions.js`、`src/js/37-layout-hover-and-ask-cards.js`、`src/js/39-layout-media-modal-and-scan.js`、`src/js/61-run-meta.js`、`prompts/GEMINI.md`、`prompts/GEMINI.en.md`）**：
  - 新增 `isTerminalNoOpChoice` 与 `armTerminalAskStop`，精准识别单题 `ask_question` 中的纯不做事/止停选项（`保持现状`、`先不改`、`暂不修改`、`暂不处理`、`Keep as-is`、`Do nothing` 等，严格排除动作项与 `write-in` 手输），在 `[data-testid="ask-question-entry-readonly"]` 回执落盘 `+65ms` 后自动触发一次 `[data-testid="input-cancel-button"]` 省去多余空转回复，并在 `180ms` 后自动放行 `[data-testid="queued-messages-card"]` 中的排队消息。
  - 收尾卡（`isTurnWrapUpOnlyHtml`）点击不做事次级项改为纯本地收起（`mode: "dismissed"`，`0` 次发送）；同步更新双语伴随提示词，将阻塞 `ask_question` 严格限定在回合中段续跑，回合末尾「立即修复 vs 保持现状」一律走空闲态收尾卡。
  - `src/js/61-run-meta.js` 新增 `stepHasUserWaitToolCall` 与 `isUserWaitStepInSlice`，将 `ask_question` 与人工审批等待步骤从活跃耗时统计中剔除并设置 `afterUserWait` 分段，防止阅读等待撑爆运行秒表。

### 修复
- **分页欠满会话贴底稳态与嵌套 `75cqh` / 行内芯片大片尾空（`src/js/31-layout-embed-lifecycle.js`、`src/js/32-layout-viewport-and-images.js`、`src/js/38-layout-view-switch.js`、`src/js/39-layout-media-modal-and-scan.js`、`src/css/20-composer-and-scroll.css`）**：
  - 新增 `measureVpNaturalContentH` 与 `syncOlderUnderfillPad`（`data-cd-older-underfill="1"`），令欠满一屏的分页会话（`[data-testid="older-steps-ScrollAnchor"]`）首帧即贴底落位，历史切片前置加载时 `0px` 零跳动，并在切换会话时清理 `refG.style.minHeight`。
  - 压平嵌套 `div[style*="cqh"]:not([data-testid="hidden-slice-loading"])`、将 `tailHeightByCid` 封顶至 `<= 420px`，并新增 `isPlaceholderAtAgentRespTail`，根治巡检对话正文中的行内 `{}` JSON 芯片被误判成尾卡占位并撑出 `868px` 大片空白的问题。
- **零横滚透明状态行与步骤卡单次展开恢复转圈（`src/css/60-timeline-and-step-plan.css`、`src/css/30-motion-and-indicators.css`、`src/js/36-layout-card-actions.js`、`src/js/70-tooltip-and-observer.js`、`tests/theme-invariants.test.mjs`）**：
  - 为 `.bleed-contain.overflow-y-auto` 锁定 `overflow-x: hidden !important`，剥离状态行胶囊边框并配合 `min-width: 0; flex: 0 1 auto; text-overflow: ellipsis`，根除长命令状态行闪出横向滚动条。
  - 通过轮次级 `stepPlanTurnByCid`（`doneCount === 0` 门控）保证 `step-plan` 仅在轮次初现展开一次、执行中不再重播入场动画；新增 `isStepPlanViewActivelyRunning` 与 `data-cd-sp-resumed="1"`，在 `ask_question` 恢复执行时自动在首个 `pending` 步骤显示旋转环（补齐 `skipped` 灰显与 `statusChanged` / `removedNodes` 同步；`91 / 91` 单测全绿）。

## [1.7.31] - 2026-12-21

修复 **1Hz 状态文本刷新导致的 GPU 扫光相位跳丢**、**活跃思考行双计时器冲突与同段审批空等计时**、**首页与底栏左右防撞预算及 `Ask` 占位 0px 对齐**，以及 **`Orchestrator` / Gemini 模型菜单空图标位缺失**（`87 / 87` 单测全绿）。

### 修复
- **跨 1Hz 文本刷新的连续恒速扫光（`src/js/60-status-stages.js`）**：
  - `readCloneShimmerState` / `readCloneShimmerProgress` 改为优先读取 `effect.getComputedTiming().progress`（兜底 `ct - delay` 补齐负向 `--cd-shimmer-delay`），根治 `Thinking for Ns` 每秒刷新把光带直接瞬移跳过整段文字的问题。
  - 已有 `.cd-shimmer-clone` 原地改字而不再重复 `el.appendChild(clone)` 插拔 DOM，并对 `--cd-sh-w`（变化 `>= 8px`）与 `--cd-sh-dur`（变化 `>= 48ms`）设更新门槛防止数字跳动重启合成层动画；切换宿主前同步快照当前扫光相位（`snapshotShimmerPhase`）。
- **单一思考计时器与审批空等分段隔离（`src/js/60-status-stages.js`、`src/css/30-motion-and-indicators.css`、`src/js/61-run-meta.js`）**：
  - 在 `ensureDot` 挂载 `data-cd-run-meta="1"` 后再执行文案格式化，将活跃思考行的 `Thinking for Ns` / `思考了 N 秒` 收敛为 `Thinking…` / `思考中…`（通过 `[data-cd-shimmer-compact="1"]` 做自然流宽切换，不改 React 文本节点，历史已完成行 `Thought for Ns` 保持原样）。
  - 同 `executionId` 内超过 `5s` 的审批或空等间隔按段切分不计入耗时，`.cd-dot-ind[data-cd-wm-held="1"]` 暂停态冻结秒表（`blockedPauseByCid`），长对话超切片通过 `turnAnchorByKey` 保留首段锚点，并将 `resolveAgentState` 参数修正为 `view.parentElement || document`，确保右侧栏关闭或冷启首帧也能稳定挂载计时器。
- **首页与工具栏底栏防撞预算、`Ask` 占位对齐与 `Orchestrator` 菜单图标（`src/css/70-composer-pill-and-home.css`、`src/css/80-titlebar-and-calibration.css`、`src/js/33-layout-composer.js`、`src/js/37-layout-hover-and-ask-cards.js`、`tests/theme-invariants.test.mjs`）**：
  - 为 `[data-cd-comp-toolbar="1"]`（`47%`）与 `[data-cd-comp-model="1"]`（`calc(51% - 44px)`）划定互斥水平预算、清除静息态底栏按钮底色、在原生底栏挂载时抑制重复 `.cd-comp-env-bar`，并将首页 `[data-lexical-placeholder="true"]` 移去多余 `3px` 左内距、与光标及编辑区 0px 对齐（`16px, 14px`）并补直接子级定位防护。
  - 为 `[data-testid="model-selector-orchestrator"]`、`[data-testid="orchestrator-picker-default"]` 及 Gemini 菜单空 `span[data-icon]` 补齐纯 CSS 四色星标 SVG，`syncModelIconFallback` 匹配范围扩展至 `/gemini|orchestrator/i`（`87 / 87` 单测全绿）。

## [1.7.30] - 2026-12-21

带来**520ms 非阻塞逐条步进步骤卡与柔和外框汇聚**、**排队任务与多段 `executionId` 真实耗时隔离**、**丝滑双栏分屏拖拽/关闭与稳定一致的侧栏瞬切**、**严格单条 `240 px/s` 恒定光速纯 GPU 扫光**、**零卡顿传图与打字零重载尾卡**、**全套可变字体与明度/阴影精修**、**状态行与变更卡片间距修复**，以及**升级版先交物再问策伴随提示词**（`85 / 85` 单测全绿）。

### 新增
- **520ms 逐条步进步骤卡与非阻塞执行流转编排（`src/js/36-layout-card-actions.js`、`src/js/60-status-stages.js`、`src/css/60-timeline-and-step-plan.css`、`src/css/30-motion-and-indicators.css`）**：
  - 将原本 80ms 一股脑倾倒改为按每行实测底边逐级展开的 WAAPI 步进节拍（5 条以内每条间隔 `520ms`，含 `320ms` 柔化入场 + `200ms` 从容阅读停顿，6–8 条平滑收拢至 `300–430ms`），逐行顺滑推开下方思考行且全程零阻塞执行。
  - 移除 `[data-testid="step-plan"]` 上 `border-color` 的 `!important`，令 `@keyframes cd-step-box-converge` / `cd-step-box-converge-dark` 真实生效：前 `78%` 阶段保持纯无框逐条浮现，待最后一条落位后再柔和汇聚出 `1px` `12px` 圆角外框。
  - 补齐两段式 `430ms` 模糊柔化时间线块入场（`cd-timeline-block-in`）、正文流式渐显（`fade-from-first-paint` / `delta-fade`）以及工作圆点退场后半段再衔接 `Worked for` 的顺滑交接。
- **排队任务与 `executionId` 分段执行耗时隔离（`src/js/61-run-meta.js`）**：
  - 放弃直接用 `now - turn.startTimeMs` 计算耗时，改为与宿主原生 `Worked for` 同源的真实执行步骤分段累加（仅统计当前轮次 `idx > startIdx` 实际执行步并按 `metadata.executionId` 分段，起点下限锁死不早于上一轮最后一步 `completedAt`），彻底杜绝排队任务把上一轮剩余运行时间带入新任务，同时剔除同轮等待用户点击卡片或后台唤醒的空闲时长。
  - 新增出队首帧 `queuedAnchorByKey` 锚点、`stepsInSlice` 新 `userInput` 抢跑识别与 `idleKeyByCid` 防串轮护栏，保证上一轮结束立刻续发或排队交接时计时与 token 均从 0 干净起跑。

### 优化
- **零卡顿输入框传图与打字零尾卡重载（`src/css/20-composer-and-scroll.css`、`src/css/70-composer-pill-and-home.css`、`src/js/30-layout-embed-cards.js`、`src/js/31-layout-embed-lifecycle.js`、`src/js/33-layout-composer.js`、`src/js/35-layout-paste-docs.js`、`src/js/39-layout-media-modal-and-scan.js`）**：
  - 以 `contain: strict` 叶子垫高节点与隔离 `composerChanged` 取代祖先 `--cd-composer-h` 扩散失效，彻底消除粘贴/上传图片卡顿。
  - 新增代际监听防重、仅决策卡打字同步、单调 `srcdoc` 防降级护栏与单框去重，彻底消除打字时尾卡跳动重载及双重边框问题。
- **可变 Inter + Google Sans Code + 微软雅黑 UI 字体栈与明度/层级精修（`src/css/00-base-and-settings.css`、`src/css/40-typography-and-markdown.css`、`src/css/50-light-theme.css`、`src/css/60-timeline-and-step-plan.css`、`src/css/80-titlebar-and-calibration.css`）**：
  - 统一深浅色文字明度与精细度，为运行中及已完成状态行实现无背景框文字悬停提亮，优化底部三次缓动渐隐遮罩、浮层阴影层级，并拉齐询问回执、产物卡与选项行边距。
- **一致顺滑的侧栏切换与零卡顿双栏分屏拖拽/关闭（`src/js/10-graphite-core.js`、`src/js/23-usage-rail-render.js`、`src/js/24-usage-rail-toolbar-and-loop.js`、`src/js/32-layout-viewport-and-images.js`、`src/js/38-layout-view-switch.js`、`src/js/70-tooltip-and-observer.js`、`src/css/00-base-and-settings.css`）**：
  - 将预热轨道缓存扩至 `MAX_WARM_SUBS = 64`（可见与置顶预热 42 条），收紧冷切稳帧窗口（`16ms` 稳定 / `90ms` 上限 / `220ms` 尾卡上限），将 `hasPendingColdAssets` 收窄至 `[data-turn-content="latest"]`，并将切后辅助扫描让渡至 `requestIdleCallback`。
  - 侧栏改为按下预热高亮 + 非拖拽 `pointerup` 同步提交（`6px` 拖拽阈值，彻底消除拖入分屏二次重挂载），移除 `.agy-layout-vars` 与 `[data-testid="overview-panel-host"]` `140ms` 过渡，视口宽度缩放期间防抖 `160ms` 并跳过整页重绘补丁（`_cdWidthResizingUntil`），主观察器快路径放行分屏卸载，窄宽用量栏切换合并入 `requestAnimationFrame`。
- **升级可选双语伴随提示词（`prompts/GEMINI.md`、`prompts/GEMINI.en.md`、`tests/theme-invariants.test.mjs`）**：
  - 确立五大工程准则（先读证再下口、修根因拒补丁、最小改动反过度工程、风险分级审慎行动、先交物再问策严禁同轮阻塞问答遮挡待审产物）与真诚直给反迎合风格；自动化回归测试增至 `85 / 85` 项全绿。

### 修复
- **双任务卡互切零闪白与冷切状态零重播（`src/css/60-timeline-and-step-plan.css`、`src/js/36-layout-card-actions.js`、`src/js/38-layout-view-switch.js`、`src/js/60-status-stages.js`、`src/js/61-run-meta.js`）**：
  - 将 `pending` 步骤默认设为柔和灰（仅在显式 `[data-cd-sp-running="0"]` 时高亮），用 `plan._cdSpCid` 隔离 React 节点复用，在 `prepareSwitchSilent` 内同步步骤卡状态，并以 `_bus.isViewReadyForLiveAnims(view)` 统一门控实时入场动效，根治首次冷切状态重播与任务卡高亮闪白。
- **严格单扫光与恒定光学速度（`src/css/30-motion-and-indicators.css`、`src/js/60-status-stages.js`）**：
  - 固定 `150px` 光学光带按恒定 `240 px/s` 匀速掠过任意长度文案（`--cd-sh-w` / `--cd-sh-from` / `--cd-sh-dur`），`enforceSingleShimmerInView` 严格锁死单视图仅一条活跃扫光，`readCloneShimmerProgress` 仅采样 `cd-shimmer-band` 并彻底压制宿主叠加原生扫光。
- **状态行与变更卡片间距黏连修复（`src/css/60-timeline-and-step-plan.css`）**：
  - 恢复 `[data-testid="turn-cards-container"]:not(:empty)` `8px` 底部留白，为 `[data-testid="idle-status-text"]`（`1 task running`）补齐 `4px` 顶距与无框悬停提亮，解决贴死 `changed-files-card` 下边框的问题；为 `[data-testid="step-plan-chip"]`（`2/3 steps`）增加 `8px` 左距与 `30px` 等高居中对齐；最新轮次（`[data-turn-content="latest"]`）常显工具栏与运行中任务提示。

## [1.7.29] - 2026-12-21

实现**带尾卡会话零重载 `moveBefore` 池化切回**、**锁定版高定字体与 Markdown 排印体系（深浅双色统一）**、**仅追踪真实正文的精准 `New` 未读分隔线状态机与首帧原子落位**、**预渲染手感的侧栏即时切换**，以及**无卡顿的原生输入框图片附件栏**。

### 新增
- **带尾卡会话零重载 `Element.prototype.moveBefore` 池化复用（`src/js/00-bus.js`、`src/js/10-graphite-core.js`、`src/js/30-layout-embed-cards.js`、`src/js/31-layout-embed-lifecycle.js`、`src/js/36-layout-card-actions.js`、`src/js/38-layout-view-switch.js`、`src/js/39-layout-media-modal-and-scan.js`、`src/css/00-base-and-settings.css`）**：
  - 离开会话前将已就绪的 `.cd-turn-tail-embed` 实卡无损停泊进隐藏离线池 `#cd-tail-embed-park`（LRU 上限 16，双索引 `tailPoolBySig` + `tailPoolByCid` + `respHead`）；切回时通过浏览器原生 `moveBefore` 在第 0 帧即刻回挂（即便官方 `200px` 异步加载占位符仍在挂载中），并在 `[data-testid="agent-embed"]` 就位后无缝认领，保证沙箱 `srcdoc` `<iframe>` 切回全程 `0` 次重载。
  - 更新冷切就绪检测（`hasPendingColdAssets`），不再跳过 `data-cd-embed-holding` 未缓存卡片，且移除切回时重复触发的 `data-cd-tail-fade` 淡入动画。

### 优化
- **锁定版高定中英字体与 Markdown 排印体系（`src/css/40-typography-and-markdown.css`、`src/css/00-base-and-settings.css`、`src/css/50-light-theme.css`、`src/css/80-titlebar-and-calibration.css`、`src/js/30-layout-embed-cards.js`）**：
  - Windows 无衬线栈（`--cd-sans`）升级为 `"Noto Sans SC", "Inter", "PingFang SC", "Segoe UI", "Microsoft YaHei", system-ui, sans-serif`（零打包专有字体，macOS 保持 `"SF Pro Text"` 优先），内嵌卡片 iframe 正文字体栈同步对齐。
  - 深浅双色正文、列表与用户气泡统一锁死 `15px / 21px`（深色正文 `"wght" 400`、标题与加粗 `"wght" 580`），标题字阶与留白在未分层与 `@layer base` 双处同步（`H1 17/24px` `28px 0 7px`、`H2 17/24px` `24px 0 7px`、`H3 15/21px` `22px 0 7px`、`H4–H6 15/21px` `18px 0 7px`）；块间节奏 `11px`、章节分隔 `22px`、回合间距 `18px`；列表一级 `30px` / 嵌套 `24px` 缩进、`li` `7px` 左内距与 `4px` 条目距（补齐嵌套符号 `circle` / `square` / `lower-alpha` / `lower-roman`）；行内 `code` 与 `.inline-pill` 统一 `13px` / `line-height: 1` / `4px` 圆角 / `1px 4px` / 深色 `rgba(255,255,255,0.06)`；裸 `<pre>` 补齐 `padding: 12px 14px`、`margin: 11px 0 0` 与 `21px` 行高；`blockquote` `11px 0 0 7px` / `0 0 0 15px`、`hr` `22px 6px 0`、无框表格统一 `14px / 20px` 与 `8px 22px 8px 0` 单元格留白。
- **预渲染手感的侧栏即时切换与拖拽无损保护（`src/js/10-graphite-core.js`、`src/js/38-layout-view-switch.js`）**：
  - 恢复 `pointerdown` `rAF + setTimeout(0)` 按下即时提交（`commitRowNav`），搭配 `>= 5px` 拖拽取消与 `restoreOriginAfterDrag()` 自动归位，兼顾「点击即已渲染」的手感与 100% 原生拖入引用、分屏和排序能力。
  - 在 `prepareSwitchSilent` 内同步 `_bus.railSyncOverview()`，并将冷切图片就绪检测扩展至完整可见视口。
- **恢复原生零卡顿图片附件栏（`src/css/70-composer-pill-and-home.css`、`tests/theme-invariants.test.mjs`）**：
  - 移除输入框附件槽上的 `interpolate-size: allow-keywords`、`@starting-style` 弹入与 `height` 过渡动画，粘贴/上传图片即时落位不卡顿；自动化回归单测扩充至 `79 / 79` 全绿。

### 修复
- **精准 `New` 未读分隔线状态机与首帧原子落位（`src/js/80-new-divider.js`、`src/js/00-bus.js`、`src/js/10-graphite-core.js`、`src/js/38-layout-view-switch.js`、`src/css/30-motion-and-indicators.css`）**：
  - 仅追踪包含 `[data-markdown-root]` 的真实助手正文块，彻底剔除 `Worked for Xs`、`tool-group-collapsible`、`thought-collapsible`、`step-plan`、`agent-loading` 与 `ephemeral-tool-status` 等噪声节点。
  - 新增离开会话即标记已读（`_bus.snapshotNewDividerBeforeLeave`，停留 `≥ 800ms` 生效，杜绝切回反复出现 `New`）、底部已读护栏（屏蔽虚拟化上滑补载历史误触发）、原生 `[data-testid="status-unread-dot"]` 首访未读门控（`_bus.captureTargetUnread`），并将切窗返回触发阈值 `HIDDEN_RETURN_MS` 由 `1000ms` 抬升至 `15000ms`。
  - 改由 `_bus.syncNewDividerImmediate` 在切会话显屏前第 0 帧原子插入 `New`（移除切回后单独弹出的描边/淡入动画与 `260ms` 延迟），并优化 `resolveDividerAnchor` 向上跨过前置 `Worked for` 与工具折叠块精准落位在整轮未读回复之前。

## [1.7.28] - 2026-12-21

完成覆盖深浅双色的**桌面端精细质感、实时进度计数、动效衔接与热选择器提速全量升级**：新增**实时平滑递增的耗时与 token 计数（`61-run-meta.js`）**，统一 **15px / 21px 排印节奏、克制同明度加粗（`#EFEFEF` + `"wght" 580`）与三轴 0px 对齐的引用会话胶囊**，恢复**陶土波浪 `New` 曲线与冷切延时门控**，新增**三端系统自适应的输入框左下角目录菜单**，锁死 **320px Overview 贴边停靠（宽屏/中宽/浅色零缝隙）**，修复**状态切换入场误清与英文空格粘连**，实现**按下 0.4ms 即亮 + 松手 0ms 同步切且 100% 保留拖拽引用**，整页样式重算提速 **`-36%`**，并同步升级可选双语伴随提示词的克制排版规范。

### 新增
- **实时平滑递增耗时与 token 状态栏（`src/js/61-run-meta.js`、`src/css/30-motion-and-indicators.css`、`src/manifest.json`）**：
  - 在工作状态指示器旁实时展示 `<耗时> · <数量> tokens ·`，直接订阅宿主 `provider.onDidChange()` 并结合 O(1) 增量步骤缓存（`stepTokCache`）与同步挂载（`_bus.runMetaAttach`）；引入按真实时钟节拍推进的 `60ms` 平滑追赶曲线，消除 `modelUsage.outputTokens` 整步到达时从 1 骤跳 300 的割裂感，同时保证绝不虚报超出真实总数。
- **三端系统自适应的输入框左下角目录菜单（`src/js/33-layout-composer.js`、`src/css/70-composer-pill-and-home.css`）**：
  - 点击左下角工作区文件夹按钮弹出与宿主原生一致的浮层菜单（深色 `#303030` / 浅色 `#FFFFFF`、`12px` 圆角、桌面默认光标、完整 `↑`/`↓`/`Enter`/`Esc` 键盘导航），按 Windows / macOS / Linux 自动切换文案（在资源管理器中显示 / 在访达中显示 / 在文件管理器中显示）、支持复制路径（带对勾回执）与打开项目，覆盖全部 5 语种。

### 优化
- **排印克制、同明度加粗与三轴 0px 对齐引用会话胶囊（`src/css/40-typography-and-markdown.css`、`src/css/70-composer-pill-and-home.css`、`src/css/80-titlebar-and-calibration.css`）**：
  - 正文、列表、用户气泡与 Lexical 输入框统一 `15px / 21px`（编辑区最小高 `35px`）；深色加粗柔化为与正文同明度的 `#EFEFEF`（`"wght" 580`），浅色加粗收为 `#1A1A1A`；合并 4 条重复 `::selection` 规则为单条变量驱动规则。
  - 重构用户消息气泡与输入框内的引用胶囊为 `20px` 高、1px 内描边、`13px / 18px`（深色 `"wght" 460`）精致芯片，补全原生无类 `<span>` 图标容器对齐，`[data-uri^="conversation:"]` 图标赋予克制冷蓝点缀（深色 `#7FB4EE` / 浅色 `#257DE0`），实机验证正文/胶囊/图标三轴中心 0px 对齐。
- **全链路动效与完成态步骤卡片精修（`src/css/30-motion-and-indicators.css`、`src/css/60-timeline-and-step-plan.css`、`src/css/70-composer-pill-and-home.css`、`src/js/36-layout-card-actions.js`、`src/js/80-new-divider.js`）**：
  - 恢复 `6px` 高陶土波浪 `New` 曲线 SVG 与 `420ms` 双向外扩 + `48px` 边缘柔隐遮罩；冷切检测窗口扩至 `1400ms` 并在 `data-cd-switching` / `data-cd-hydrating` 期间延后插入。
  - 发送气泡入场收敛至 `220ms`；将 `@starting-style` `180ms` 缩略图微弹入场（`scale(0.92) translateY(4px)`）与 `interpolate-size: allow-keywords` 扩展覆盖至全部附件槽位；步骤卡完成时标记 `data-cd-sp-done="1"` 平滑过渡至柔和边框与无删除线灰字灰勾。
- **Overview 零缝贴边停靠、按下 0.4ms 即亮侧栏切换与热选择器提速 `-36%`（`src/css/80-titlebar-and-calibration.css`、`src/css/00-base-and-settings.css`、`src/js/10-graphite-core.js`、`src/js/21-usage-rail-data.js`、`src/js/24-usage-rail-toolbar-and-loop.js`、`src/js/40-selector-optimizer.js`）**：
  - 停靠态 Overview（宽屏 `gutter` 与中宽 `sibling`、深浅双色）统一切断残留动画与过渡，右缘 320px 零缝隙锁位。
  - 侧栏点击改为按下瞬间 `0.4ms` 点亮目标行并预热缓存，拖动 `>= 5px` 或触发原生拖拽遮罩时立即撤回高亮、100% 保护拖入引用/分屏/排序，松手则 0ms 同步发起切换并放宽边缘容错至 `6px`。
  - 全表清零 `:is(*` 通用通配符与 `[class*="antialiased"]`，修复选择器展开器复杂前缀误中止并保持 `MAX_VARIANTS = 36` 防后代爆炸；右侧栏 `resolveAgentStateProvider` 改为 O(1) 缓存优先，切会话期间微任务让渡至 rAF。
- **伴随全局提示词克制排印规范升级（`prompts/GEMINI.md`、`prompts/GEMINI.en.md`、`tests/theme-invariants.test.mjs`）**：
  - 双语伴随提示词新增克制加粗、克制行内代码胶囊、清晰段落结构与无删除线步骤列表约定；源码扩展至 `24` 个 JS 模块，自动化回归测试增至 `78 / 78` 项全绿。

### 修复
- **修复状态栏兄弟元素空格粘连与入场动效被误清（`src/js/60-status-stages.js`）**：
  - 升级 `readVisibleNodeText` 按 `gap-*` 容器类与英文词边界自动保留空格，根治 `Runningsend ...` 粘连现象。
  - 过期宿主清理跳过 `.cd-shimmer-clone`（`[data-cd-morph-in]:not(.cd-shimmer-clone)`），确保 Thinking 切 Working 时 `150ms` 离场幽灵与 `240ms`（延迟 `40ms`）新文案入场完整衔接。

## [1.7.27] - 2026-12-21

完成**三轮基于实机 Blink `invalidationTracking` 与 `0.1ms` V8 CPU 采样的深度渲染与切换性能优化**：`mainContent` DOM 插入耗时直降 **`-93%`**（`2.70 ms → 0.20 ms`）、`turnList` 直降 **`-73%`**（`1.10 ms → 0.30 ms`），未展开外层 `html:is(#cd…)` 规则清零（首启优化耗时 `-44%`），彻底消除切会话链路的强制同步布局（`scan()` `86.05 ms → < 4 ms`，`-95%`），并在 240Hz 空闲态实测达到 **`600/600` 满帧、`maxFrameMs 8.3 ms`、`0` Long Task 与 `0 ms` Layout/Paint**，零视觉与原生功能回归。

### 优化
- **彻底清零 Blink 全局 `:last-child` 后代失效集（`src/css/40-typography-and-markdown.css`、`src/css/60-timeline-and-step-plan.css`）**：
  - 将 Markdown 表格、表格放大弹窗及只读提问回执中的 `tbody tr:last-child td` 与 `> div:last-child .text-secondary-foreground` 全部重构为相邻兄弟规则 `tbody tr + tr > td` 与 `> div + div .text-secondary-foreground`。
  - 把 `td` 与 `.text-secondary-foreground` 从 Blink 全局 `:last-child` 后代失效集中彻底移除，`mainContent` 插入触发的重算元素由 `123` 个（遍历 `2,829` 后代、`2.70 ms`）降至 `14` 个（`0.20 ms`，`-93%`），深浅双色表格横线与提问回执像素级一致。
- **外层 `html:is(#cd…)` 100% 展开与纯占位 ID 代数快路径（`src/js/40-selector-optimizer.js`）**：
  - `MAX_VARIANTS` 提升至 `36`，内层复杂 `:is(...)` 超限中止时保留外层已展开结果，并为纯占位 ID 前缀展开（`onlyDummy`）跳过冗余双次 `querySelectorAll` 等价扫描，使 `unexpandedOuterIs` 由 `68 → 0`，启动优化耗时从 `530.1 ms` 降至 `296.8 ms`（`-44%`）。
- **三轮全链路 FastDOM 读写分离，清零切会话强制同步回流（`src/js/23-usage-rail-render.js`、`24-usage-rail-toolbar-and-loop.js`、`32-layout-viewport-and-images.js`、`35-layout-paste-docs.js`、`38-layout-view-switch.js`、`39-layout-media-modal-and-scan.js`、`60-status-stages.js`、`70-tooltip-and-observer.js`、`80-new-divider.js`）**：
  - `scan()` 统一前置全部尺寸与滚动读取（`initH`/`vpW`/`navRes`/`ovRes`/`initScrollTop`/`initNearBottom`/`initContentH`）后再集中写 DOM，透传 `initScrollTop` 至 `bindViewportTracker`（`108.34 ms → 0 ms`），合并重复 `queueScan()`，缓存已测图片 `img._cdDimRecorded`，`pinBottomExact` 先读 `offsetHeight` 再写 `scrollTop`（`13.77 ms → < 3 ms`），并将 `syncPasteDocStrip` 中强触发回流的 `lexEl.innerText` 替换为纯 DOM `lexEl.textContent`（`14.89 ms → 0 ms`）。
  - `tick()` 前置全部 `hasOverviewPanel()` 读取并去除重复的 `updateToolbarButtons()`（`11.97 ms → 6.81 ms`）；`schedulePostSwitchPolish` 前置视口宽度与保留值读取再触发 `_bus.railSyncOverview()`（`syncViewOddWidth` `8.82 ms → 0 ms`）。
  - 状态阶段时钟改用零回流 `performance.now()` 并将 `getAnimations()` 帧对齐延至下一 `rAF`；`rootObserver` 批外提标并用 `getElementsByClassName` O(1) 快筛前置守卫 `querySelector`（`21.85 ms → < 0.5 ms`）；`80-new-divider.js` 新增单文本快路径 `normChunk` 且已稳态会话 `pointerdown` 免重复遍历 `TreeWalker`（`7.88 ms → 0 ms`）。
- **永久回归单测与性能基准脚本加固（`tests/theme-invariants.test.mjs`、`tools/perf/bench.mjs`）**：
  - 新增第 `76` 项回归单测永久锁定 `:last-child` 清零、选择器展开器、FastDOM 读写分离、禁 `innerText`、非阻塞动画对齐及观察器类名快筛（`76 / 76` 全绿）。
  - 修复 `tools/perf/bench.mjs` 目标选取逻辑，优先匹配主 `Antigravity` 窗口页面，避免误连辅助 loopback 页。

## [1.7.26] - 2026-12-21

完成一次**全仓 CSS/JS 模块化瘦身与死代码清零**、**浅色模式纯中性白灰升级**、**中英高定排印与对称列宽精校**，并根治**输入框点击聚焦外圈亮条**与 **`@layer base` 下 `<hr>` 0px 贴压标题**问题。

### 新增
- **静态 CSS 死覆写检测门禁（`scripts/css-parse.mjs`、`scripts/lint.mjs`）**：
  - 新增零依赖 CSS 解析器（含完整 `/* ... */` 注释剥离），自动检测被后续同/高优先级声明完全覆盖的死声明，在 CI 中强锁 `overriddenDeclarations === 0`。
  - 跨全部 `9` 个 CSS 模块清理 `85` 条死覆写声明与 `72` 条不可达选择器（`11,885 → 11,570` 行），零视觉回归。
- **JS 单体文件按职责拆分为 23 个模块（`src/js/20-usage-rail-*.js` ×5、`src/js/30-layout-*.js` ×10、`src/manifest.json`、`docs/ARCHITECTURE.md`）**：
  - 将 `20-usage-rail.js`（`2,028` 行）拆分为 `5` 个独立职责文件（文案与格式化、数据读取、配额与账号、渲染、工具栏与刷新循环），将 `30-layout-fixes.js`（`8,062` 行）拆分为 `10` 个独立职责文件（卡片识别、生命周期、视口与图片、输入框、文案与无效嵌入、粘贴文档、卡片动作、悬停与提问卡、会话切换、灯箱与扫描），源码模块扩充至 `23` 个且运行时行为零变动。

### 优化
- **浅色模式升级为纯中性白灰体系（`src/css/40-typography-and-markdown.css`、`50-light-theme.css`、`00-base-and-settings.css`、`60-timeline-and-step-plan.css`、`70-composer-pill-and-home.css`、`80-titlebar-and-calibration.css`）**：
  - 全量去暖米（`#FAF9F6` / `#F2F0EA` / `#E2DDD3`），统一为纯中性白灰阶（画布与右侧栏 `#FFFFFF`、侧栏 `#FAFAFA`、选中态 `#E8E8E8`、用户气泡 `#F2F2F2`、代码底色 `#F7F7F7`/`#F4F4F4`、边框 `#EBEBEB`），覆盖 `339` 组浅色规则，全仓零暖米底色残留。
- **中英均衡排印字阶与低噪质感（`src/css/40-typography-and-markdown.css`、`src/css/80-titlebar-and-calibration.css`、`tests/theme-invariants.test.mjs`）**：
  - 深色正文、列表、用户气泡与输入框可变字重由 `"wght" 360` 调正至 `"wght" 400`，消除 Windows 拉丁/数字比静态 400 中文细一截的割裂感；等宽栈优先 `"Cascadia Mono"` 再回退 `Consolas`。
  - 标题收敛为克制建筑字阶 `18 / 17 / 15 / 15px`（顶部留白 `26 / 24 / 22 / 18px`、底部 `8px`），行内 `code` 与 `.inline-pill` 收敛为低噪 `13px / 17px`（深色 `rgba(255,255,255,0.055)` / 浅色 `rgba(0,0,0,0.05)`、`5px` 圆角），列表缩进对齐 `24px` + 纯白 `currentColor` 标点（嵌套子项 `rgba(239,239,239,0.72)`），正文 `22px` 行高 + `5px` 条目距 + 嵌套子列表 `6px / 4px` 分组呼吸距，会话列宽统一 `736px`（正文/分隔线/表格对称齐平 `728px`），`New` 分隔线细化为 `1px` + `#D97757` 标字，表格横线升级 4 级 `#cd#cd#cd#cd` 优先级。

### 修复
- **修复 `<hr>` 0px 贴压标题（`src/css/40-typography-and-markdown.css`、`src/css/80-titlebar-and-calibration.css`、`tests/theme-invariants.test.mjs`）**：
  - 移除 `@layer base` 内把 `[data-markdown-root] hr + h1/h2/h3/h4` 强锁为 `margin-top: 0 !important` 的遗留规则（在 CSS Cascade Layers 规则下会压过未分层的 `22px` 间距，导致 `<hr>` 直接紧压在标题字顶），并补齐 `hr + h4` 与 `ul/ol/table + h4` 的 `22px` 顶距；修复后 `<hr>` 上下对称留出 `22px / 22–26px` 呼吸距。
- **消除输入框点击聚焦时的外圈亮条（`src/css/70-composer-pill-and-home.css`、`src/css/60-timeline-and-step-plan.css`、`tests/theme-invariants.test.mjs`）**：
  - 将输入框 `:focus-within` 边框锁回静息态（深色 `1px solid rgba(255, 255, 255, 0.08)` / 浅色 `rgba(20, 20, 20, 0.13)`），并清除旧版兜底 `#4E4E4E` 亮框与顶部 `inset 0 1px 0` 内发光条，点击输入框不再出现刺眼白边。
- **修复正文右缩歪斜并恢复顶栏 28px 滚动渐隐（`src/css/80-titlebar-and-calibration.css`、`src/css/20-composer-and-scroll.css`、`tests/theme-invariants.test.mjs`）**：
  - 移除叠在 `728px` 正文容器上的非对称 `56px` 右内边距，使正文、`<hr>`、表格与代码块相对 `768px` 输入框左右对称齐平；恢复深色 `#191919` / 浅色 `#FFFFFF` 的 `28px` 顶部滚动渐隐遮罩，彻底消除正文在标题栏下沿被硬切半行的现象。

## [1.7.25] - 2026-12-20

完成覆盖深浅双色的 **6 处桌面端精细质感打磨**：输入框底栏右侧对称齐平、执行中步骤字阶统一、侧栏柔和选中色阶与 `12px` 旋转环、同心圆角 `28×28px` 停止键、纯中性行内代码与 `4px` 引用竖条，以及更轻盈的右侧栏发丝分隔线。

### 优化
- **输入框底栏右侧对称齐平（`src/css/70-composer-pill-and-home.css`、`src/css/80-titlebar-and-calibration.css`、`tests/theme-invariants.test.mjs`）**：
  - 移除旧版写死末列 `36px` 与权限按钮 `margin-right: 16px` 的残留覆盖，改为 `36px minmax(0, 1fr) auto auto` 与左右对称 `2px` 外缩进，彻底消除底栏右侧 `~40px` 空缺，使模型与权限按钮保持清晰 `8px` 间距且右缘齐平（无权限按钮 `[data-cd-comp-perm="0"]` 时模型按钮自动贴齐右侧 `2px`，输入框内第二行操作键稳守 `8px` 边距）。
- **执行中步骤字号统一（`src/css/60-timeline-and-step-plan.css`）**：
  - 将正在运行态 `[data-cd-active-step="1"]` 从 `15px / 22px / 30px` 对齐为 `14px / 20px / 28px`，与已完成折叠行 `worked-for` / `tool-group-collapsible` 保持完全一致的字阶与行高。
- **侧栏柔和选中色阶与 `12px` 运行旋转环（`src/css/00-base-and-settings.css`、`src/css/10-usage-rail.css`、`src/css/30-motion-and-indicators.css`、`src/css/40-typography-and-markdown.css`、`tests/theme-invariants.test.mjs`）**：
  - 深色侧栏色阶收敛为 `#1F1F1F`（常态）→ `#2A2A2A`（悬停）→ `#343434`（选中）→ `#3A3A3A`（按下），同步统一 `--row-bg` 与 `--cd-row-fill`。
  - 将 `.bg-sidebar [data-testid="status-loading-spinner"]` 收紧为 `12×12px`（`24px` 2 倍超采样），前端高光柔化至深色 `rgba(255, 255, 255, 0.56)` / 浅色 `rgba(28, 27, 25, 0.52)`。
- **同心圆角 `28×28px` / `8px` 停止键（`src/css/00-base-and-settings.css`、`src/css/50-light-theme.css`、`tests/theme-invariants.test.mjs`）**：
  - 深浅双色 `:is([data-testid="input-cancel-button"], button.agy-stop-button)` 统一锁定 `28×28px`、`8px` 圆角及居中 `10×10px`（`2px` 圆角）方块，与外层 `14px` 圆角输入舱形成同心圆角几何。
- **纯中性行内代码与 `4px` 引用竖条（`src/css/40-typography-and-markdown.css`、`tests/theme-invariants.test.mjs`）**：
  - 深色行内代码调为纯中性 `#EFEFEF` 字色 + `rgba(255, 255, 255, 0.075)` 底色（用户消息内 `#F5F5F5`）；深浅双色 `blockquote` 统一升级为 `4px` 左侧竖条与 `16px` 左内边距。
- **右侧栏发丝分隔线与额度行呼吸感（`src/css/10-usage-rail.css`）**：
  - 将 `--cdr-line` 柔化为深色 `rgba(255, 255, 255, 0.06)` / 浅色 `rgba(26, 25, 24, 0.07)`，并调整 `.cd-q-row` 间距为 `gap: 8px; padding: 7px 8px 8px;`。同步补齐防退化不变量单测（`75` 项全绿）。

## [1.7.24] - 2026-12-20

完成**全套桌面级字体排印、纯白主字色与双层按压物理交互对齐**，新增**左下角实时账户与套餐底栏（含真头像/首字母回退、额度圆环与弹层）**与**输入框左下角工作区环境栏**，并实现**无损侧栏会话切换提速**（热切体感直降 `~126–139ms`、零闪黑零拖尾，100% 守住 `v1.7.23` 原生拖拽红线）。

### 新增
- **左下角实时账户与套餐底栏及圆形额度弹层（`src/js/20-usage-rail.js`、`src/css/10-usage-rail.css`、`tests/theme-invariants.test.mjs`）**：
  - 直接复用宿主 Redux `_hostStore.getState().userStatus`（零额外网络请求，登录态/套餐变更自动同步），实时读取真实账户名（无名回退邮箱前缀）、`20×20` 圆形用户头像（缺失或加载失败自动回退为 `9px` 居中首字母圆标）以及精简套餐名（`Ultra` / `Pro` / `Team` / `Enterprise` / `Free`）。
  - 以 React 无损覆层（`[data-cd-sb-acc="1"]`）挂载在原生 `[data-testid="settings-button"]` 之上，呈现 **`[20px 头像] 账户名 · 套餐名 ⌄`**（账户名 `14px` `#EFEFEF`/`#1A1918`，套餐名与 `12px` 展开箭头 `13px` `#8C8C8C`/`#73716A`），单击依然直达原生设置、卸载/热重载完整复原。
  - 底栏右侧紧邻 `14px` 圆形额度环按钮，单击弹出 **`Plan usage limits · <套餐>`** 浮层（5 小时与每周横向进度条、重置时刻与 `See all →` 跳转右侧栏），右侧栏用量条同步精简为单行高对比度布局（5 语种各扩充至 `70` 键并由 CI 核验）。
- **输入框左下角工作区环境栏（`src/js/30-layout-fixes.js`、`src/css/70-composer-pill-and-home.css`）**：
  - 在悬浮输入框左下角展示当前项目工作区与 `Local` 运行环境条（`13px/17px`），同步打磨琥珀色 `Turbo` 权限胶囊与 `8px` 圆角 `Open IDE` 控件。

### 优化
- **全套桌面排印字阶、纯白主色与交互物理反馈对齐（`src/css/00-base-and-settings.css`、`10-usage-rail.css`、`20-composer-and-scroll.css`、`40-typography-and-markdown.css`、`50-light-theme.css`、`60-timeline-and-step-plan.css`、`70-composer-pill-and-home.css`、`80-titlebar-and-calibration.css`、`tests/theme-invariants.test.mjs`）**：
  - 统一正文与标题字阶（中文正文 `15px/24px` 呼吸行高、`H1 26 / H2 21 / H3 17 / H4 15`、`14px` 行内代码、`14px/20px` 折叠 `worked-for`、`13px/17px` 底栏，以及可变字重 `wght 360/395` 校准）。
  - 将顶栏、窗口三键（`— □ ×`）、侧栏导航与底栏图标、输入框 `+`/麦克风/语音、反白停止按钮及右侧栏图标主色全部对齐为纯白 `#EFEFEF`（深色）/ `#1A1918`（浅色）。
  - 全桌面控件统一原生 `cursor: default`，彻底清掉残留的 `150ms` 网页悬停拖影，补齐 `0ms` 悬停 + 双层 `:active` 深压与 `30ms/60ms` 微弹反馈，消息操作栏对齐 `120ms/60ms` 显隐曲线。
- **无损侧栏会话切换提速（`src/js/30-layout-fixes.js`、`src/js/70-tooltip-and-observer.js`、`src/js/20-usage-rail.js`、`src/js/10-graphite-core.js`、`tests/theme-invariants.test.mjs`）**：
  - 新增 `isSwitchFastReady(view, curCid, vp)`：凡 `UEb` 内存池已预热且无未解码图片/未就绪尾卡的会话，首次点击直接首帧同步贴底显形，彻底砍掉多余的 `data-cd-hydrating="1"` 藏屏等待（`~67–83ms → 0ms`）；将 `cd-rows-fade-in` 严格限定为真正藏屏超过 `100ms`（`wasHydrating && waitMs >= 100`），根除热切时先闪黑再慢浮 `120ms` 的拖沓感。
  - 预热池上限扩至 `36`（步进 `140ms → 80ms`、悬停防抖 `16ms → 8ms`），真冷切稳态门控压缩至 `COLD_SETTLE_STABLE_MS = 24` / `COLD_SETTLE_CAP_MS = 180`；去重 `MutationObserver` 单次刷新内最多 4 次的 `checkSwitchProgress()` 为 1 次；将右侧栏 `kickMicrotask` 与全量 `queueScan()` 在切会话期间延后至首帧绘制后的 `rAF`（`schedulePostSwitchPolish`）；阻止 `scheduleSidebarNudge` 在切入含 Markdown `<style>` 的会话时误发全窗口 `resize` 重排风暴。
  - 活体稳态实测：534 节点常规对话点击到最终清晰帧由 `283.2ms` 降至 **`157.0ms`**，1,363 节点大对话由 `355.7ms` 降至 **`217.1ms`**（`Recalculate Style` 由 `32` 次 `120.2ms` 降至 `22` 次 `95.9ms`，脚本耗时 `130.7ms` 追平无皮肤裸奔基线，`0` 次假 `resize`，`0px` 跳动，`v1.7.23` 侧栏拖入引用/分屏/排序 100% 无损）。自动化回归测试扩充至 **75** 项全绿。

## [1.7.23] - 2026-12-20

完整恢复 **Antigravity 侧栏全部原生指针拖拽手势**——包括按住未选中对话直接**拖入输入框引用（`hqe`）**、**拖入主区自动分屏（`kqe`）**与**侧栏排序/跨组移动（`lqe`）**，同时保留干脆的单击瞬切、对齐输入框胶囊的拖拽悬停高亮，并新增永久单测门禁确保任何 UI/交互优化绝不破坏原生功能。

### 修复
- **侧栏与折叠栏交互重构为“按下预热、拖拽让路、松手瞬切”（`src/js/10-graphite-core.js`、`tests/theme-invariants.test.mjs`）**：
  - 彻底移除 `onInstantPointerDown` 在 `pointerdown` 捕获阶段抢先触发的 `anchor.click()`、`colBtn.click()` 与 `beginCascadeSwitch()`：此前按下瞬间立即切页导致 Antigravity 原生 `Kfe` `≥ 5px` 二维指针拖拽尚未启动就已把当前会话切成了被拖会话，使 `hqe` 拖入引用判定 `targetCid === draggedCid` 失效，并连带阻断未选中行拖入分屏（`kqe`）与拖拽排序（`lqe`）。
  - 改为三段式拖拽安全链路：按下仅执行只读 `warmCascade()` 预热并挂载 `data-cd-pressing` 触感反馈 → 在 `window` 捕获层监听 `pointermove`，移动达到 `5px`（`DRAG_THRESHOLD_PX = 5`）或检测到原生 `[data-testid="pointer-drag-shield"]` 时立即清态无条件让路 → 仅在 `< 5px`、无修饰键且松手仍在行内时于 `pointerup` 同步瞬切、套用乐观高亮并抑制重复合成 `click`。
  - 将历史对话链接（`[data-testid="conversation-row-history"] a[href^="/c/"]`）的 `beginCascadeSwitch()` 从 `pointerdown` 挪至真实 `click` 捕获阶段（按下仅保留只读预热），折叠触发器（`worked-for-collapsible`、`thought-collapsible`、`tool-group-collapsible` 等）同步接入 `< 5px` `pointerup` 守卫，不再干扰划词选字或拖出取消。
  - 新增第 74 项自动化不变量单测，直接正则锁死 `onInstantPointerDown` 严禁出现 `.click(` 与 `beginCascadeSwitch(`。自动化回归测试扩充至 **74** 项全绿。
- **对齐拖拽悬停到输入框时的原生高亮框（`src/css/70-composer-pill-and-home.css`、`tests/theme-invariants.test.mjs`）**：
  - 将挂载在 `.surface-composer-card[data-cd-comp-card="1"]` 内的原生 `[data-testid="input-card-drag-highlight"]` 精准约束至 `grid-column: 1 / -1; grid-row: 1 / 3`（首页 `body[data-cd-page="home"]` 为 `1 / 4`）与 `border-radius: 14px`（深色 `#338CED` / 浅色 `#257DE0`），防止拖拽高亮向下溢出遮挡底部 28px 模型/权限工具栏或继承直角边。

## [1.7.22] - 2026-12-20

重新设计**全屏图片灯箱（`media-modal`）顶栏避让与操作栏视觉**：彻底消除 Windows/Linux 下点击灯箱关闭 `×` 与顶栏最小化/窗口三键重叠误触的问题，并将顶部操作按钮统一收拢为与底部缩放栏一致的深浅双色浮岛胶囊。

### 优化
- **全屏图片灯箱 44px 顶栏安全避让与统一浮岛胶囊（`src/css/00-base-and-settings.css`、`tests/theme-invariants.test.mjs`）**：
  - 在 `data-cd-win-controls` 为 `"1"` 或 `"native"` 的 Windows/Linux 环境下，将全屏灯箱操作栏 `[data-testid="media-modal"][data-media-side-panel-open="false"] [data-testid="media-modal-header"]` 自动下移至 `margin-top: 44px`（`height: 48px`、`padding: 0 24px`），使灯箱关闭按钮（`y: 52–84px`）与顶部 `44px` 窗口三键（`z-index: 100000`）完全垂直分层、零重叠误点；macOS 保留右上角原位，侧边详情卡片模式不受影响。
  - 将复制、下载与关闭 `×` 合并为与底部 `[ − 100% + ]` 缩放栏（及左右切换钮）同高（`42px`）、同圆角、同材质与阴影的统一浮岛胶囊（深色 `#242424` / 浅色 `#FFFFFF`），在 `[data-testid="media-modal-close"]:not(:first-child)` 左侧加入 `1px × 16px` 细分割线，全程零 `backdrop-filter: blur()`。
  - 深色模式提供 `rgba(12, 12, 12, 0.86)` 影院暗幕、浅色模式提供 `rgba(250, 249, 246, 0.90)` 暖纸白画廊幕及 `1px` 细边图像阴影，彻底压掉背后 `Open IDE` 与标题栏穿透杂讯。自动化回归测试扩充至 **73** 项全绿。

## [1.7.21] - 2026-12-20

根治**Markdown 表格内 `.inline-pill-wrap` 胶囊链接在临界宽度下 75Hz/120Hz 无限上下抖动**、恢复**原生 `[data-md-table-measuring]` 自然列宽测算与宽表滚动框体一致**，并修复**首次冷切与超过 Antigravity 原生 30 秒回收周期后再次切回仍跳动**的问题。

### 修复
- **根治表格胶囊 75Hz 无限拆行震荡与测宽保护（`src/css/40-typography-and-markdown.css`、`tests/theme-invariants.test.mjs`）**：
  - 修复临界宽度表格内带图标链接胶囊（`.inline-pill-wrap`）每帧 `453px ↔ 435px` 无限来回跳变的根因：原 `.inline-pill[data-quotable-inline="true"] > span:first-child:not(.whitespace-nowrap)` 在未拆行时把 `margin-right: 3px` 错叠在外层 `<span>` 上（叠加内层原生 `mr-0.5` 共 `5px`），触发 Antigravity `jJb`/`wJb` 拆行后切回内层图标（总间距缩为 `3px`），`2px` 收缩使折行胶囊立刻缩回单行并反向触发还原，形成死循环。现精确锁定 `.inline-pill.inline-pill-wrap[data-quotable-inline="true"] > span:first-child > span.inline-block.shrink-0:first-child`（及非换行胶囊 `> span.inline-flex.shrink-0:first-child`），拆行与未拆行间距恒为 `3px`（2,088 组宽度×状态实测 `0` 冲突，无图标纯文字胶囊零干扰）。
  - 将 `.md-table-frame` / `[data-md-table]` 从硬锁 `width: 100%` 恢复为对齐原生的 `width: fit-content; min-width: 100%`，`table.md-table-el` 调整为 `width: auto; min-width: 100%`（普通非 `md-table-el` 表格保持 `100%`），并新增 `[data-md-table][data-md-table-measuring] > table.md-table-el { width: auto !important; min-width: 0 !important; }` 保护规则，使官方 `c9b` 测宽准确回缩、宽表横向滚动框体与表格等宽。
- **挡住 30 秒 `UEb` 缓存回收、消除假热切与真正文门控升级（`src/js/30-layout-fixes.js`、`tests/theme-invariants.test.mjs`）**：
  - 将轨迹预热池上限由 `16` 扩充至 `28`（`MAX_WARM_SUBS = 28`），首屏可见侧栏预热由 `12` 行扩充至 `24` 行，并在 `pinAndRevealSwitch` 与 `syncViews` 中主动对已打开与首屏会话调用 `warmCascade()` 持锁（`holds: 1`），挡住 Antigravity 原生 `30 秒` `ZEb` 回收定时器（实测可见侧栏 `25/25` 全部常驻池内）。
  - 新增 `isCascadeWarmInPool(cid)` 实时核对 `UEb` 池中会话活度与 `turns` 存在性，确保超过容量被回收的会话不再误走 `visitedCids` 的 `0ms` 假热切而绕过冷切稳态门控。
  - 新增 `hasRealTurnSteps(view)` 过滤 `hidden-slice-loading`、`.animate-pulse` 与 `[role="status"]` 骨架占位，将 `_cdHydrateTimer` 兜底放宽至 `1200ms`（切换保护窗 `1800ms`），并把冷切稳定窗口（`COLD_SETTLE_STABLE_MS = 48`、`COLD_SETTLE_CAP_MS = 220`、`COLD_EMBED_CAP_MS = 480`）改为自真实正文落地时刻 `_cdBodySeenAt` 起算。自动化回归测试扩充至 **72** 项全绿。

## [1.7.20] - 2026-12-19

完成 **1:1 对齐 Claude Desktop `19.39161.1.0` 首次冷切稳态机制**——消除首次点进未访问项目任务时的那一下冷渲染弹跳，同时保持二次及以后来回切换 `0ms` 瞬切零延迟。

### 新增
- **贴底态独占关闭 `overflow-anchor`（1:1 对齐 Claude Desktop `mc`，`src/css/30-motion-and-indicators.css`、`src/js/30-layout-fixes.js`、`tests/theme-invariants.test.mjs`）**：
  - 新增 `syncVpPinned(vp, pinned)`（`data-cd-pinned="1"`），只要视口处于贴底状态即持续保持 `overflow-anchor: none !important`，用户上滑/拖条脱锁后即刻释放恢复浏览器原生 `auto` 滚动锚点，彻底杜绝异步图片或沙箱卡片在切换 `260ms` 后落盘时与贴底逻辑抢滚。
- **冷切短稳态门控揭幕（对齐 Claude Desktop `ZO` `pending -> rows`，`src/js/30-layout-fixes.js`、`tests/theme-invariants.test.mjs`）**：
  - 新增 `visitedCids`、`hasPendingColdAssets` 与 `prepareSwitchSilent`：首次冷点入未访问会话时，`stepSwitchSettle` 在首帧绘制前保持 `data-cd-hydrating="1"`（`opacity: 0`），后台静默同步输入框高度、图片占位、尾卡占位并贴底，待内容高度连续稳住 `28ms`（`COLD_SETTLE_STABLE_MS`）且可视区未缓存图片/未就绪尾卡落位（普通冷切上限 `180ms`、未缓存沙箱尾卡上限 `320ms`，且 `applyEmbedMeasuredHeight` 与 `onVpMediaLoad` 一到位即刻零等待唤醒）后再以 Claude 原版 `120ms ease-out` 纯透明度淡入一次性呈现；二次及以上热切直接命中 `visitedCids`，保持 `0ms` 瞬切零淡入。
- **扩大可见侧栏静默预热与图片渲染框高持久化（对齐 Claude Desktop `SessionDataWarmer` / `Fg`，`src/js/10-graphite-core.js`、`src/js/30-layout-fixes.js`、`tests/theme-invariants.test.mjs`）**：
  - 将轨迹预热池上限由 `10` 提升至 `16`（`MAX_WARM_SUBS = 16`），`schedulePinnedPrewarm` 自动预热侧栏视口内前 `12` 条置顶与最近项目任务，新增侧栏被动防抖滚动增量预热（`bindSidebarPrewarmScroll` / `onSidebarPrewarmScroll`，`320ms`），并将悬停预热延迟从 `40ms` 压缩至 `16ms`。
  - 将图片自然尺寸与实际渲染框高（`{ natW, natH, renW, renH }`，上限 240 条）持久化至 `localStorage["graphite.imgDims.v1"]`；对 `max-h-` / 媒体条 / 移动端长竖屏截图（`natH > 640 || natH / natW > 1.8`）采用临时 `min-height`（`holdImgRenderedHeight` / `data-cd-img-hold="1"`）精准占位并在 `load` 瞬间自动释放（`releaseImgHold`），重启后首次冷加载实测 `0px` 跳差且不与限高样式冲突。自动化回归测试扩充至 **71** 项全绿。

## [1.7.19] - 2026-12-19

根治**长多图/虚拟化对话中无限上下抖动弹跳与界面卡死**、消除**沙箱 iframe 高度只增不减锁死导致的底部大片空白断层**，并修复**回合收尾卡（Turn Wrap-Up）被误识别为工单决策卡并多出「其他」自定义输入行**的问题。

### 修复
- **滚动留白容器与原生防跳地板对齐及震荡熔断器（`src/css/20-composer-and-scroll.css`、`src/js/30-layout-fixes.js`、`src/js/60-status-stages.js`、`tests/theme-invariants.test.mjs`）**：
  - 将底部输入框留白 `padding-bottom: calc(var(--cd-composer-h, 82px) + 64px)` 与全部 14 处 `ResizeObserver` / 滚动内容容器查询（`getScrollContentEl`）从 `autoscroll-viewport > .mx-auto > div`（Antigravity 原生 `w5d` `keepScrollOnShrink` 的 `min-height` 地板壳 `ref=g`）迁至 `autoscroll-viewport > .mx-auto > div > div`（`nO` `AutoScroll` 的真实内容容器 `ref=E`），保持 `ref=g` `padding-bottom: 0` 并将 `instantHost` 挂入 `ref=E` 内，彻底消除 `146px` 恒定高度差导致的地板滞留与双向拉扯。
  - 移除 `flushViewportAfterCollapse` 内反复唤醒原生分页（`w6d`）与虚拟化重算（`W8b`）的合成 `vp.dispatchEvent(new Event("scroll"))` 事件以及尾卡挂载时的强制刷新；将负向坍缩刷新阈值由 `-120px` 提至 `-400px`、`pinBottomExact` 贴底死区由 `0.5px` 放宽至 `1.5px`，并加入 `2500ms` 震荡熔断器（`recordVpResizeOsc` / `recordVpScrollWrite` / `isVpScrollCooling`，`700ms` 内正负翻转 `≥ 3` 次或 `500ms` 内写 `scrollTop ≥ 6` 次即刻停止抢滚）。
  - 在 `applyImgDimFromCache` 中跳过 `media-card-frame` / `image-strip` / `media-link-preview-strip`、`max-h-` / `object-contain` / `w-full` 以及长竖屏截图（`natH > 640 || natH / natW > 1.8`），防止强写 HTML `width`/`height` 与原生限高样式冲突。
- **虚拟化 Markdown 区块保护与 iframe 非锁死真实测高（`src/js/30-layout-fixes.js`、`tests/theme-invariants.test.mjs`）**：
  - `hideEmptyEmbedWrapper` 不再隐藏 `[data-markdown-block-index]` / `[data-index]` 虚拟化区块；源于 `[data-markdown-virtualized]` 的挂尾卡标记 `_cdFromVirt`，原块滚动出视口卸载后保持 `.cd-turn-tail-embed` 存活并在重新滚入时按签名哈希原位复用，杜绝卸载↔重建循环。
  - 重写 `measureDocHeight()` 与被动测量 `mh()`（`EMBED_ALIGN_REV` 升至 `"14"`，被动协议升至 `"4"`），改为基于 `body` 可见子元素边界框测高并声明 `html,body{height:auto;min-height:0}`，去除受 `window.innerHeight` 下限锁死的 `documentElement.scrollHeight`，使 iframe 撑高后可即时回缩，消除卡片下方大片空隙。
- **尾卡误加「其他」自定义输入行修复（`src/js/30-layout-fixes.js`、`tests/theme-invariants.test.mjs`）**：
  - 调整 `boot()` 启动顺序为先执行 `upgradeTurnWrapUp()` 再执行 `upgradeDecisionCustomInputs()`，扩充 `upgradeTurnWrapUp()` 对 `.chip-primary` / `.chip-pri` 的识别，并在 `isDecisionCardDom()` 中直接排除收尾卡与建议任务卡（`.chip-primary` / `.chip-pri` / `.chips` / `[data-cd-turn-wrapup="1"]` 或含 `<kbd>Ctrl</kbd><kbd>↵</kbd>` 快捷键），同时保持真工单决策卡正常附带「其他」自定义输入行。自动化回归测试扩充至 **70** 项全绿。

## [1.7.18] - 2026-12-19

新增**左侧置顶与悬停会话 `UEb` 轨迹预热池**、**零回弹 `explainedDomShift` 滚动锁与持久化底部卡片透明占位**，修复**收尾卡片首选推荐按钮变灰（恢复纯白 `#EFEFEF` / 浅色 `#191919`）**，并将**执行期状态切换（`Working` → `Thinking` → 工具步骤 → 选择卡浮现）1:1 对齐至本地 Claude Desktop `19.39161.1.0` `RowLabel` 与 `closeMark` 物理动效**。

### 新增
- **左侧置顶与悬停会话 `UEb` 轨迹预热池与图片比例缓存（`src/js/10-graphite-core.js`、`src/js/30-layout-fixes.js`、`tests/theme-invariants.test.mjs`）**：
  - 接入 Antigravity 原生 `UEb` 轨迹订阅池（`findTrajectoriesPool`、`warmCascade`、`MAX_WARM_SUBS = 10`），自动预热前 6 条置顶会话与鼠标悬停侧边栏项（`onSidebarHoverPrewarm`），保持内存 `holds: 1`，点击切换首帧直接命中切片、无需重新拉取。
  - 新增 `imgDimCacheBySrc` / `applyImgDimFromCache`，缓存对话内已加载图片的自然宽高比并在切回时提前占位，消除媒体图异步解码引发的正文跳动。

### 修复
- **上拉下拉零回弹与带底部卡片会话切换零弹跳（`src/css/00-base-and-settings.css`、`src/js/30-layout-fixes.js`、`src/js/70-tooltip-and-observer.js`、`tests/theme-invariants.test.mjs`）**：
  - 参照 Claude Desktop `pP` 滚动守卫，用 `explainedDomShift` 替代 `onVpScroll` 定型期内的盲目拉回，将向上滚轮脱锁阈值收紧至 `ev.deltaY < 0`，补齐 `[data-overlay-scrollbar-track]` 拖动、中键滚动与 `Shift+Space` 即时脱锁，并将 `settlePinChanged` 严格限定在 `autoscroll-viewport`（`zone & 64`）内，避免非视口变动与 `w6d` 分页收缩误触回弹。
  - 将 `<agent-embed>` 实测高度与各会话最新尾卡高度（`embedHeightCacheBySig` + `tailHeightByCid`）持久化至 `localStorage["graphite.embedHeights.v1"]`，跨热重载与重启生效；切会话遇到异步 `200px` 加载占位符或未就绪卡片时，在 Frame 0 通过透明容器（`data-cd-room-hold` / `data-cd-embed-holding`）精准预留垂直高度（内层 `iframe` 保持 `height: 0; opacity: 0` 杜绝黑条），并校准首次未缓存收尾卡预估高度（实测 `0px` 误差），切会话期间跳过冗余 `flushViewportAfterCollapse`。
- **尾卡首选推荐按钮变灰修复（`src/js/30-layout-fixes.js`、`tests/theme-invariants.test.mjs`）**：
  - 修复 `upgradeTurnWrapUp()` 误用 `data-cd-turn-wrapup="1"` 作幂等守卫，导致自带该属性的收尾卡片提前返回、漏打 `data-cd-chip-primary="1"` 并使首项按钮落回深灰底色的问题；改为独立守卫 `data-cd-tw-upgraded="1"`，扩充 `buildEmbedAlignStyle` 主按钮选择器（`.chip-primary` / `.chip-pri` / `.primary` / `[data-primary="1"]` / `[data-cd-chip-primary="1"]` 统一深色 `#EFEFEF`/`#191919`、浅色 `#191919`/`#FFFFFF`），并将 `EMBED_ALIGN_REV` 升至 `"13"`。
- **1:1 对齐 Claude Desktop 状态切换、圆点退场与选择卡同步交接（`src/css/30-motion-and-indicators.css`、`src/js/60-status-stages.js`、`src/js/70-tooltip-and-observer.js`、`tests/theme-invariants.test.mjs`）**：
  - 复刻 Claude Desktop `19.39161.1.0` `RowLabel`（`jK`/`tC`/`J7`）跨节点交接机制（`lastStatusByCid` + 同步微任务 `triggerStatusMorph`）：当 `Working` → `Thinking` → `Reading...` 等状态动词切换时，旧文案通过 `.cd-morph-ghost` 在 `60ms cubic-bezier(0.2, 0, 0, 1)` 内向上 `-3px` 淡出，新文案 `.cd-shimmer-clone[data-cd-morph-in="1"]` 延迟 `30ms` 后在 `150ms` 内自 `+3px` 顺滑上浮显现；严格忽略 `1s → 2s` 跳秒零误触，并同步落标 `data-cd-active-step="1"` 消除首帧字号/色差跳变。
  - 修复 `willHaveLiveDot`（`!!primaryShimmer || !!waitRow`）不再因 `turnHasBody` 跳过退场动画，将 `cd-mark-depart` 对齐为原版 `closeMark` 的 `260ms cubic-bezier(0.32, 0.72, 0, 1)` 缩放淡出（`DEPART_MS = 260`），并在 `rootObserver` 中同步接入 `_bus.onApprovalCardMount`，使选择卡挂载当帧（绘制前）即静默收起 `Thinking` 扫光并触发圆点柔和退场。自动化回归测试扩充至 **69** 项全绿。

## [1.7.17] - 2026-12-19

根治**长回合运行结束收起 `Worked for …` 后正文区大面积空白**，并将**左侧边栏与项目会话切换渲染 1:1 对齐 Claude Desktop `19.39161.1.0`**：`< 100ms` 热切换彻底告别黑屏等待实现首帧 `0ms` 瞬切、`>= 100ms` 冷加载执行 `120ms ease-out` 纯透明度淡入、`280ms` 加载转圈延迟显现、纯 CSS 零帧归零 `48px` 尾垫与 `200px` 占位块、微任务栏位预留同步以及 HiDPI `+8px` 绘制前贴底锁与 `0ms` 人工滚动脱锁。

### 修复
- **长回合收起 `worked-for-collapsible` 后正文区大面积空白漏绘（`src/css/00-base-and-settings.css`、`src/css/20-composer-and-scroll.css`、`src/css/40-typography-and-markdown.css`、`src/js/30-layout-fixes.js`、`src/js/70-tooltip-and-observer.js`、`tests/theme-invariants.test.mjs`）**：
  - 修复长耗时思考/工具链（近万像素）在回合完结收起瞬间叠加 `.cd-turn-tail-slot` 挂载，导致 `[data-testid="agent-response"]` 从 `display: block` 突变为 `display: flex` 触发 Chromium `container-type: size; isolation: isolate` 瓦片漏绘（仅底部 `just now` 可见）的根因；现已在挂载首帧即将 `[data-testid="agent-response"]` 固定为纵向 `flex`。
  - 移除 `[data-testid="autoscroll-viewport"] > .mx-auto > div` 上压死官方 `w5d` `keepScrollOnShrink` 的 `min-height: 0 !important`，剥离内层 `.mx-auto` 冗余不透明 `#191919` 合成层（保留外层 `conversation-view` 与 `autoscroll-viewport` 实心底色以维持 ClearType 锐度），并在 `worked-for-collapsible`、`<fieldset>` 与大幅负向高度骤降（`<= -120px`）接入 `flushViewportAfterCollapse` / `flushPendingViewports`（含后台失焦切回自动补刷）。
- **1:1 对齐 Claude Desktop `19.39161.1.0` 的会话瞬切与零跳动贴底锁定（`src/css/00-base-and-settings.css`、`src/css/20-composer-and-scroll.css`、`src/css/30-motion-and-indicators.css`、`src/js/10-graphite-core.js`、`src/js/20-usage-rail.js`、`src/js/30-layout-fixes.js`、`src/js/70-tooltip-and-observer.js`、`tests/theme-invariants.test.mjs`）**：
  - 移除 `pointerdown` 阶段人为加上的视口黑屏遮罩（`data-cd-hydrating`）及挂载后 `48ms–260ms` 延迟等待：旧会话保持清晰显示直至目标会话 DOM 提交，随后在 `rootObserver` 微任务中**抢在首帧绘制前**同步执行 `checkSwitchProgress` → `pinAndRevealSwitch`，一次性完成右侧栏预留同步（`_bus.railSyncOverview`）、`--cd-composer-h` 测量（`syncViewComposerReserve`）、大消息折叠、卡片高度缓存恢复（`embedHeightCacheBySig`）与精准贴底。
  - 对齐原版 `100ms` 显隐分界：`< 100ms` 命中缓存零动画 `0ms` 瞬切；`>= 100ms` 冷加载仅对正文列表触发 `120ms ease-out cd-rows-fade-in`（纯透明度 `0% { opacity: 0 }`）；冷切换加载转圈（`rie` 与 `[data-testid="hidden-slice-loading"]`）延迟 `280ms`（`backwards`）显形，短时拉取绝不闪转圈。
  - 清零全部残余首帧跳动源：纯 CSS 在 Frame 0 归零 `Eke` 尾部 `48px` 空垫（`[data-quotable-root="true"] > .h-px ~ div[style*="height: 48px"]:not([data-testid])`）与 `200px` `<agent-embed>` 加载占位块；永久关闭 `[data-testid="conversation-view"]`、`> .relative.self-stretch`、`> .flex-shrink-0.pb-4.gap-2` 原生 `500ms`/`140ms` 横向过渡及输入框 `.w-full` `animate-fade-in`；将 `20-usage-rail.js` 会话切换同步前移至 `kickMicrotask` 并通过 `_bus.pendingSwitchTarget` 完整捕获 `pke` / `conversation-view` 重挂载切换。
  - 新增 `pinBottomExact`（引入 HiDPI 缩放 `+8px` 贴底过冲防 `1px` 亚像素漂移与每帧最多 `3` 次实际纠偏预算上限），在 `1400ms` 定型期（与 `260ms` `data-cd-switching` 解耦）拦截非用户滚动漂移与异步图片加载（`onVpMediaLoad`）偏移，同时在检测到向上滚轮、拖动滚动条、触摸下滑或 `PageUp`/`Home`/`ArrowUp` 时 `0ms` 立即脱锁（`detachViewAutoFollow`）。自动化回归测试扩充至 **67** 项全绿。

## [1.7.16] - 2026-12-19

完成**实时语音模式字幕面板左右齐平与蓝色环境光晕净化**，升级右侧栏**高对比度零性能损耗 `Usage` 额度进度条**，并根治**后台定时巡检或切窗口期间行内 `<agent-embed>` 决策卡片被防黑条样式锁在 `0px` 不显示**的问题。

### 修复
- **行内 `<agent-embed>` 决策卡片防 `0px` 锁死与自愈显形链路（`src/js/30-layout-fixes.js`、`src/css/00-base-and-settings.css`、`tests/theme-invariants.test.mjs`）**：
  - 根治常驻 `schedule` 定时巡检或后台窗口运行时，保留在正文原位的行内多题决策卡（`isDecisionOrPatrolCardHtml === true`）因 Chromium 节流跨源沙箱 `about:srcdoc` 定时器超过原 `900ms` 探测窗口且空闲轮询未做二次唤醒，导致卡片一直停在防黑条初始态 `height: 0 !important; opacity: 0 !important` 的锁死漏洞。
  - 新增后台安全的 `280ms` 非空交互卡片预显形兜底（`data-cd-embed-provisional="1"` + `estimateEmbedFallbackHeight` / `_cdNativeResizeH`），确保卡片在沙箱进程冷启动期即刻可见并在收到 `cd-embed-size` 后平滑落定精确像素高度；沙箱内升级 `measureDocHeight` 多维测量、`0px` 指数退避自愈（`armZeroHeightRetry`）及 `focus`/`pageshow`/`resize` 唤醒，并在宿主窗口 `focus`（`onWinFocusWakeEmbeds`）与 `4s` 空闲巡检中加入 `O(1)` 未就绪卡片扫描唤醒。
  - 将 `decision` / `patrol` / `prompt_card` / `action_card` 移出最新回合 `TRANSIENT_EMBED_SRC_RE` 免打扰静默隐藏名单（避免路径异常在当前回合被吞成空白），并扩充工单/纠纷号（`D-` / `GBP-` / `VET-` / `WD-` / `MB-` / `MKT-` 等）与 `1A`–`9F` 选项号识别。
- **实时语音模式面板对齐、蓝色光晕净化与暖纸白浅色控件适配（`src/css/20-composer-and-scroll.css`、`src/css/50-light-theme.css`、`src/css/70-composer-pill-and-home.css`、`src/js/30-layout-fixes.js`）**：
  - 去除原生 `.agy-live-dock-slot` 与 `[data-testid="voice-teleprompter-slot"]` 的 `25px` 左右内缩与半截渐变顶盖，改为与下方输入胶囊 **100% 同宽左右严丝合缝对齐**、完整四角 `14px` 圆角 + `1px` 细描边的 `#202020` / `#FFFFFF` 实色卡片（与输入框保持 `8px` 干净呼吸间距，`backdrop-filter: none`）。
  - 隐藏 `[data-testid="voice-speaking-glow"]` / `.voice-glow-ring` 蓝色 WebGL 光晕层并清除 `.surface-composer-card` 语音态内联 `backdrop-filter: blur(24px)`，使底部模型与权限栏恢复纯净 `#191919` / `#FAF9F6` 画布底色；将字幕区 `[data-testid="live-docked-scroll"]` 从写死空高的黑框改为随字数自适应（`min-height: 48px; max-height: min(220px, 32vh)`），统一 `15px / 23px` `400` 常规字重、补齐浅色模式 `[data-testid="voice-call-controls"]` 配色，并加固语音态右侧动作簇置空时的 `actionsWrap` 识别。

### 变更
- **右侧栏高对比度、零性能损耗 `Usage` 额度进度条（`src/css/10-usage-rail.css`、`src/js/20-usage-rail.js`、`tests/theme-invariants.test.mjs`）**：
  - 将 `.cd-q-bar` 高度由 `3px` 升级至 `5px`（标题栏 `.cd-minibar` 同步升至 `28×4px`），提升胶囊轨道对比度（深色 `--cdr-q-track: rgba(255, 255, 255, 0.14)` / 浅色 `rgba(20, 20, 19, 0.11)`）并叠加 `1px` 内描边结构线（`--cdr-q-ring`），纯静态 CSS 零额外 DOM 节点、零 `:has()`、零模糊滤镜，`0.00ms` 运行时与 GPU 额外开销。
  - 提亮三档语义色与数字层级（健康态深色 `#3ECF8E` / 浅色 `#168A4E`，预警态 `#F5A524` / `#C47608`，告急态 `#F25555` / `#CC2E30`），去除内层填充条 `border-radius: 999px` 在低百分比 `scaleX()` 缩放下的椭圆挤压变形，并将项目名升为 `500` 主色、剩余百分比升为 `600` 等宽数字高亮主色（预警/告急自动联动琥珀色与珊瑚红）。自动化回归测试扩充至 **64** 项全绿（`322` 组浅色规则）。

## [1.7.15] - 2026-12-18

根治**模型流式生成（`Status: Generating`）期间右侧栏 `Usage` 额度条高频闪烁跳变**：为 Redux `modelQuotaApi` 订阅补齐 **`O(1)` `queries` 引用短路与严格单调 `fulfilledTimeStamp` 时间戳守卫**，并将右侧栏与顶栏圆环按钮从整块 `innerHTML` 重写升级为**按区块缓存的原位 DOM 差量更新**。

### 修复
- **右侧栏 `Usage` 额度条流式生成期跳闪与旧缓存乒乓互顶（`src/js/20-usage-rail.js`、`tests/theme-invariants.test.mjs`）**：
  - 修复长时间生成会话中，流式输出派发任意 Redux action 触发 `store.subscribe` 时，未拦截旧时间戳的 `modelQuotaApi.queries` 缓存（`entry.at <= _localQuotaAt`）反向覆盖了实时 `retrieveUserQuotaSummary` RPC 新额度、进而再次触发 RPC 拉回导致的毫秒级来回跳闪问题。
  - 在 `subscribeHostStore` 首行加入 `queries === _lastQueriesRef` `O(1)` 引用短路（无关流式 action 零遍历瞬时跳过），在订阅与 `refreshQuotaIfNeeded` 双路径强制要求 `fulfilledTimeStamp > _localQuotaAt` 单调递增并过滤 `readFailed` 项，同时将 `resetTime` 签名按分钟取整以消除服务端 `±1s` 时钟抖动。
  - 将 `.cd-rail-inner` 由整块 `innerHTML` 全量重建升级为 `patchRailInner` / `morphRailElement` 按区块缓存 + 原位节点差量更新（顶栏 `.cd-rail-ring-arc` 同步改为原位更新 `stroke-dashoffset`）：未变更的 `Usage` 额度区块在流式吐字期间 `0` 次 DOM 写入，所有进度条节点与 `1.6s` 呼吸状态圆点 `.cd-dot.cd-live` 常驻不卸载、悬停态零丢失。自动化回归测试扩充至 **62** 项全绿。

## [1.7.14] - 2026-12-18

修复 **Antigravity `v2.42.0` 切换会话内存回收后右侧栏 `Context`、`轮次 / 调用` 与 `输出速度` 消失的问题**，打通**语音对话与语音听写子进程（`language_server` gRPC）代理环境变量透传**及录音态红底胶囊样式，确保 **Windows 11 任务栏与开始菜单始终保持原生 `Antigravity.exe` 图标与 `electron.app.Antigravity` 应用标识**，并完成 **`v2.42.0` 新增组件与 RTL 提问卡全量深浅双色适配**。

### 修复
- **Antigravity `v2.42.0` 右侧栏 `Context` / `轮次` / `速度` 实时恢复与自动配额同步（`src/js/20-usage-rail.js`、`tests/theme-invariants.test.mjs`）**：
  - 修复 `v2.42.0` 新增“切换对话时回收旧会话内存”后，`providerByCid` 命中已销毁的旧 `agentStateProvider` 导致切回会话时 `Context`、`Turns / calls` 与 `Speed` 丢失并渲染空 `cd-ctx-undefined` 的问题；`resolveAgentStateProvider` 现优先从当前挂载的 `[data-testid="conversation-view"]` 实时 React Fiber 树解析带有效载荷的实例（`hasLivePayload`）。
  - 升级 `extractNativeContextFallback`（`readContextSummaryObj`）兼容 `v2.42.0` `[data-testid="context-usage-indicator"]` 的 `useSyncExternalStore` Hook 状态，新增 Redux `modelQuotaApi` 订阅（`readStoreQuotaEntry` / `subscribeHostStore`）使 `v2.42.0` 每 5 秒自动配额刷新与账号页手动刷新 `0ms` 同步到右侧栏 `Usage`，并彻底封死 `cd-ctx-undefined`。
- **语音对话 / 语音听写子进程代理透传与激活态胶囊 UI（`scripts/launch-antigravity.mjs`、`scripts/daemon.mjs`、`src/css/00-base-and-settings.css`、`src/css/50-light-theme.css`、`src/css/60-timeline-and-step-plan.css`、`tests/installer.test.mjs`）**：
  - 自动从 `--proxy-server` / `--proxy-bypass-list`、`launch-profile.json`、启动脚本或 Windows 系统 WinInet 代理提取并校验合成 `HTTP_PROXY`、`HTTPS_PROXY`、`ALL_PROXY`、`NO_PROXY`（大小写双份），注入 `spawn()` 子进程环境，使 Go `language_server` 的 `StreamAudioTranscription` 与实时语音流正常走本地代理，不再因直连超时报网络错误。
  - 修复录音激活态 `[data-testid="voice-live-pill"].bg-red-600` 纯白文字图标对比度、锁定 `32px` 胶囊内 `[data-testid="voice-end-button"]` 为 `24×24px`（`6px` 圆角）、解除 `[data-testid="voice-error-tip"]` 窄容器宽度裁切（`max-width: min(520px, calc(100vw - 32px))`），并适配零毛玻璃音色选择按钮 `[data-testid="voice-picker-use"]`。
- **Windows 11 原生任务栏图标与 `electron.app.Antigravity` 标识守护（`scripts/install.mjs`、`scripts/launch-antigravity.mjs`、`scripts/daemon.mjs`、`tests/installer.test.mjs`）**：
  - 快捷方式自愈逻辑统一将 `TargetPath` 与 `IconLocation` 直接指向 `Antigravity.exe`（严禁改写为 `cmd.exe` 中转；若检测到历史 `cmd.exe` 包装快捷方式则自动从 `Antigravity.original.lnk` 恢复原生 `electron.app.Antigravity` `AppUserModelID` 并直挂代理与回环 CDP 参数），杜绝任务栏变成黑框命令提示符图标。
- **工具状态栏 `[data-slot-in]` 前导空格塌陷修复（`Runningcheck` → `Running check`）（`src/css/30-motion-and-indicators.css`、`src/css/00-base-and-settings.css`）**：
  - 针对 `v2.42.0` `compiled_tailwind.css` 移除 `.whitespace-pre` 导致 `inline-block` 过渡槽位前导空格塌陷为 `0px` 的问题，全局补齐 `[data-slot], [data-slot-in] { white-space: pre !important; }`。

### 变更
- **Antigravity `v2.42.0` 全组件与 RTL 逻辑排版深浅双色对齐（`src/css/00-base-and-settings.css`、`src/css/50-light-theme.css`、`src/css/60-timeline-and-step-plan.css`、`tests/theme-invariants.test.mjs`）**：
  - 将 `[data-testid="ask-question-option"]` 文本对齐与 `::after` 指示符边距升级为 CSS 逻辑属性（`text-align: start`、`margin-inline-start: auto`、`padding-inline-start: 6px`），原生兼容 `v2.42.0` 从右到左（`dir="rtl"`）提问与选项排版。
  - 补齐 `v2.42.0` 待审阅插件 `[data-testid="customization-needs-review-badge"]`、钩子确认弹窗 `[data-testid="plugin-source-caution-modal"]` / `[data-testid="plugin-hooks-caution-list"]`、行内权限与多文件上传审批卡 `[data-testid="inline-permission-card"]`、账号页手动刷新按钮 `[data-testid="settings-account-refresh-button"]`、麦克风警告 `[data-testid="voice-mic-warning"]` 与原生音频听写提示卡 `[data-testid="dictation-native-audio-prompt"]` 的深色与暖纸白浅色（`314` 组浅色规则）样式。自动化回归测试扩充至 **61** 项全绿。

## [1.7.13] - 2026-12-18

通过**单层光栅化纯 GPU 扫光架构 + Claude Desktop 1:1 换字克隆节点重建与跨阶段连续相位交接**彻底消除双层叠绘笔画毛刺与遮罩旧位图残影，并将**任务步骤卡（`step-plan`）、交互选择卡（`ask_question` 与 `<agent-embed>`）、提交后只读回执卡及回车/点击发送交互体感**全面对齐 Claude Desktop `19.28495.1.0` 原版阻尼质感。

### 修复
- **单层光栅化零重影 GPU 扫光、换字节点重建与跨阶段连续相位（`src/css/30-motion-and-indicators.css`、`src/js/60-status-stages.js`、`tests/theme-invariants.test.mjs`）**：
  - 根除双层文字叠绘导致的 DirectWrite/Skia 亚像素毛刺与多 `<span>` 字距错位：当 `[data-cd-shimmer-ready="1"]` 激活时，原 `.shimmer-text-content` 仅以 `opacity: 0` 保留几何占位，由 `.cd-shimmer-clone::after` 在单一 `-webkit-mask-clip: text` 层内**同时**绘制底墨与 `120°` 高光带（深色 `#9A9A9A → #EDEDED → #9A9A9A`、浅色 `#6E6B64 → #B8B3A8 → #6E6B64`），在历史回合、静默态、窗口失焦或 `prefers-reduced-motion` 下无缝回退静态字色。
  - 1:1 对齐 Claude Desktop `ShimmerText` 生命周期：每当 `data-cd-shimmer-text` 文本变更（`Thinking` → `Thinking for 1s` → `2s`）时，自动读取运行中 `::after` 动画的 `startTime`（`readCloneStartTime`），销毁旧 `.cd-shimmer-clone` 并挂载全新节点后原样写回 `startTime`（`restoreCloneStartTime`）与会话级连续相位时钟 `--cd-shimmer-delay`（`shimmerClockByCid`），彻底清零 Chromium/Skia 遮罩位图残影且光带推进零跳变。
  - 新增同步 `ensureViewNoAnim` 在 `[data-testid="conversation-view"]` 挂载瞬间锁定 `.no-animations`（`data-cd-view-noanim="1"`），从源头阻止上游 `TextTransition` 拆出 `[data-slot]` 模糊滚字；将 `lockShimmerNoAnim` 升级为优先 `finish()` 落定终态；当步骤行接管状态时自动静默尾部重复 `[data-testid="agent-loading"]`（`[data-cd-loading-superseded="1"]`）并统一 `30px`（`4px 6px`）紧凑状态行高。

### 变更
- **全面对齐 Claude Desktop `19.28495.1.0` 任务卡、选择卡、提交回执与发送阻尼体感（`src/css/60-timeline-and-step-plan.css`、`src/css/40-typography-and-markdown.css`、`src/css/00-base-and-settings.css`、`src/css/50-light-theme.css`、`src/js/10-graphite-core.js`、`src/js/30-layout-fixes.js`、`src/js/70-tooltip-and-observer.js`）**：
  - **任务步骤卡（`[data-testid="step-plan"]`）**：新增活动回合首次挂载 `200ms cubic-bezier(0.165, 0.84, 0.44, 1)` `cd-step-card-in` 柔顺浮现（`data-cd-sp-enter="1"`）、步骤实时切换为 `done` 时的 `180ms` 从左至右对勾描边动画 `cd-epitaxy-check-draw`（`data-cd-check-draw="1"`，复用 `rootObserver` 监听 `"data-status"`）、`140ms` 文字颜色落定及暂停待执行行 `scale(0.995)` 按压回弹。
  - **交互选择卡（`[data-cd-ask-card="1"]` 与 `<agent-embed>` `EMBED_ALIGN_REV = "11"`）**：新增 `200ms` `cd-dock-card-reveal`（`opacity: 0.32, translateY(4px) → none`）与 `.cd-turn-tail-embed[data-cd-tail-enter="1"]` 实时入场（切换会话与水合期自动静默零跳动），选项行统一 `100%` 全宽、`60ms` 悬停 + `scale(0.995)` `:active` 微压阻尼、选中项与聚焦自定义输入行 `1px` 内描边环、反色高对比选中序号键帽（`#EFEFEF` / `#191919`）、单色 `推荐` 胶囊（`.cd-ask-rec-pill`）、`180ms` 对勾绘制以及 `Submit` / `Skip` / 内嵌按钮 `scale(0.965)` 按压反馈。
  - **提交后只读回执卡（`[data-cd-ask-receipt="1"]`）**：将 `[data-testid="ask-question-entry-readonly"]` 统一升级为 `#202020` / `#F4F3EE` Graphite 卡片表面（`12px` 圆角、细线标题/选项分隔、`10px 14px` 内边距、同款 `推荐` 胶囊与 `200ms` `data-cd-receipt-enter="1"` 原位定格过渡）。
  - **发送键回弹、停止键变形与用户气泡入场**：新增 `pulseComposerSend`（`data-cd-sending="1"`，键盘 `Enter` 与鼠标点击同步触发发送键 `scale(0.92)` 物理按压脉冲）、`[data-testid="input-cancel-button"]` `130ms` `cd-stop-btn-in` 形态接力，以及右锚点 `380ms cubic-bezier(0.34, 1.3, 0.64, 1)` `cd-bubble-enter`（前 `38%` 透明度快显 + `scale(0.92) translateY(6px)` 弹性落位）。自动化回归测试扩充至 **59** 项全绿。

## [1.7.12] - 2026-12-17

彻底根治**首次思考、逐秒读秒切换与长文本截断时的双重轨道/重影扫光**：将 `.cd-shimmer-clone` 的文本与防动画同步前移至 `MutationObserver` 微任务（浏览器绘制前 0 帧直达），从扫光读取链路彻底剔除隐藏 `[data-slot-out]` 文本并取消残留 WAAPI 槽位位移，将占位行 `cd-instant-loading` 交接与移除提前至原生思考节点挂载瞬间，并对齐长状态行截断省略号像素重合度。

### 修复
- **首次思考与逐秒跳秒双重轨道重影扫光（`src/js/60-status-stages.js`、`src/js/70-tooltip-and-observer.js`、`src/css/30-motion-and-indicators.css`、`tests/theme-invariants.test.mjs`）**：
  - 新增 `readVisibleNodeText` 节点遍历，严格跳过 `[data-slot-out]`、`[aria-hidden="true"]` 与 `.cd-shimmer-clone` 子树，彻底杜绝首次跳秒或 React 重算 `className` 触发原生槽位翻转时将旧字与新字拼接扫光（如把 `Thinking for 2s` 扫成 `Thinking for 12s`）的双轨叠字重影。
  - 新增 `lockShimmerNoAnim` 与 `_bus.syncShimmerImmediate`，在 `rootObserver` 微任务（浏览器首帧绘制前）同步处理 `characterData`、`class`、内层 `<span>` `childList` 变更及新挂载 `.animate-shimmer-text`：抢在 `useEffect` 跳秒前锁死 `no-animations`、立即取消残留 `[data-slot]` WAAPI 动画（`slotAnims === 0`），彻底消除换字/跳秒期的 1 帧错位与长达 `280ms` 的旧字滞留，同时严格维持 `mutationObservers === 1` 与 `setIntervals === 1`。
  - 新增 `retireInstantLoading` 并将占位行快照交接与移除提前至微任务及 `trackDot` 之前，实现首次思考占位行到原生思考行的 `0` 帧同屏双行无缝交接；加固同宿主多扫光节点静默与多余 `.cd-shimmer-clone` 清理。
  - 将 `.cd-shimmer-clone` 由 `overflow: clip` 改为 `overflow: hidden; text-overflow: ellipsis`，消除长状态行截断末尾汉字与底层 `…` 省略号重影，并补齐 `:not(.animate-shimmer-text) > .cd-shimmer-clone` 的 `0ms` 即时隐藏与 `[data-slot]`/`[data-slot-in]` 静态宽高锁死规则。自动化回归测试扩充至 **57** 项全绿。

## [1.7.11] - 2026-12-17

全面完成 **Google Antigravity `v2.42.0` 适配**：重构全屏图片灯箱（`media-modal`）缩放桥接以同步 `v2.42.0` 内部 `useRef` 镜像与屏幕像素锚点算法并原生放行触控板捏合缩放与放大态双指平移，修复新版**分区设置弹窗**（`Preferences` / `Agent` / `System`）账号项被挤压与季节开关缺席时外观净化早退问题，并统一对话内**交互式自动化卡片、侧栏图片预览工具条、语音报错浮层与多文件上传审批列表**的深浅哑光质感。

### 修复
- **Antigravity `v2.42.0` 全屏灯箱 `useRef` 失步、屏幕像素锚点计算与触控板手势共存（`src/js/30-layout-fixes.js`、`tests/theme-invariants.test.mjs`）**：
  - 升级 `findMediaModalZoomHook` 自动识别 `v2.42.0` 状态结构（`typeof ms.animated === "boolean"`）并捕获同 Fiber 的 `useRef` 镜像（`applyModalZoomState` / `readModalLiveState`），彻底解决单击或滚轮放大后左键拖拽平移、双击复位与键盘缩放失效的问题（同时向下兼容 `v2.41.x`）。
  - 对齐 `v2.42.0` 屏幕像素锚点数学（`computeV242NextState`）与视口边界裁切（`clampModalPanAxis`），实测单击放大锚点偏移 **`0.0px`**；升级 `onModalWheelCapture` 在 `v2.42.0` 下直接放行 `ctrlKey`/`metaKey` 触控板捏合缩放与放大态双指平移（`deltaX !== 0` 或细腻触控板滚动），同时保留桌面鼠标免 `Ctrl` 滚轮缩放与多级单击二次放大。
- **新版分区设置弹窗账号项压扁、深浅侧栏层级与外观净化兜底（`src/js/10-graphite-core.js`、`src/css/00-base-and-settings.css`、`src/css/50-light-theme.css`）**：
  - 将 `[data-testid="settings-nav-item-Account"]` 移出固定 `32px` 导航高度约束（改为 `min-height: 44px; height: auto`，完整显示头像与两行邮箱），其余导航项切为 `0ms` 瞬时悬停，并补齐深浅双色下的分区 `h2` 标题与侧栏配色；加固 `tagSettingsRows` 在 `v2.42.0` 未挂载季节特效开关行时仍精准隐藏「外观」页无效字体/对比度/预览项，绝不误伤「通用 / 语音 / 权限」。

### 变更
- **`v2.42.0` 新增组件深浅双色哑光统一与去离屏遮罩（`src/css/00-base-and-settings.css`、`src/css/50-light-theme.css`、`tests/theme-invariants.test.mjs`）**：
  - 统一对话内交互式自动化卡片 `[data-testid="chat-automation-card"]`（含单色 `[data-testid="chat-automation-card-enable"]` 按钮）、`[data-testid="remote-automation-chat-card"]`、侧栏图片预览工具条 `[data-testid="media-viewport-toolbar"]` 及语音报错浮层 `[data-testid="voice-error-tip"]` 的深色（`#191919`/`#202020`/`#242424`）与暖纸浅色（`#FAF9F6`/`#FFFFFF`）哑光外观（零毛玻璃），并清除多文件上传审批列表 `ul[data-scroll-overflow]` 的离屏 `mask-image`。自动化回归测试扩充至 **56** 项全绿。

## [1.7.10] - 2026-12-17

全面完成 **Google Antigravity `v2.41.1` / `v2.41.2` 顶部 5 轨单轴 `44px` 对齐适配**（全部 15 个窗口与工具栏控件严格居中于 `cy = 22.0px`，误差 `0.0px`，并保留长选项悬停卡片滚动能力），将**思考状态流光升级为纯 GPU 合成器架构**（`-webkit-mask-clip: text` + `translate3d`，240Hz 下扫光边际主线程样式重算开销直降 **94%** 且零新增观察器），并按 `v1.7.10` 实装形态**全面翻新首页对比图（`docs/compare.png`）、纯黑旗舰横幅（`docs/banner.png`）及双语文档与实测指标**。

### 变更
- **纯 GPU 合成器思考扫光架构（`src/css/30-motion-and-indicators.css`、`src/js/60-status-stages.js`、`src/js/70-tooltip-and-observer.js`）**：
  - 将原逐帧触发布局样式重算的 `background-position` 扫光（`cd-shimmer-ltr-soft`，240Hz 下每 `2.5s` 触发 `606` 次 Blink `UpdateLayoutTree`、边际开销 `~190ms`）彻底替换为静态底座字色 + 精确重叠层 `.cd-shimmer-clone`（`-webkit-mask-clip: text`、`inset: 0`、`overflow: clip`，`0.00px` 重合）+ `::after` `120°` 高光带纯 GPU `transform: translate3d(-62.5%, 0, 0) -> translate3d(-12.5%, 0, 0)` 平移（`cd-shimmer-band`，深色 `#F2F2F0` / 浅色 `#C6C0B4`，在静默、失焦或 `prefers-reduced-motion` 下自动隐藏暂停）。
  - 新增 `readShimmerText` / `syncShimmerClone` 与 `_bus.observeShimmerText`，复用既有唯一 `rootObserver` 对当前唯一活动扫光节点做局部 `characterData` 同步（严格维持 `mutationObservers === 1` 与 `setIntervals === 1`），CDP `StyleRecalcInvalidationTracking` 实测扫光边际主线程开销由 `~190ms` 直降至 `~11ms` / `2.5s`（**-94%**）。
- **首页 `v1.7.10` 旗舰对比图、纯黑横幅与全套文档翻新（`docs/compare.png`、`docs/banner.png`、`README.md`、`README.zh-CN.md`、`docs/PERFORMANCE.md`、`docs/DESIGN.md`、`docs/ARCHITECTURE.md`）**：
  - 彻底替换停留在 `v1.1.0` 的首页对比图与 `v1.4.0` 横幅，重制 `3200×1400` 旗舰对比图与 `2560×1280` 纯 `#000000` 旗舰横幅（完整展示单行 `44px` 顶栏、`/compact` 压缩回执、纯 GPU 扫光、波浪 `New` 分隔线、三态步骤卡与右侧实时用量配额栏），并同步全仓中英文档的 `lint`、`bench.mjs` 与 55 项单测最新实测数据。

### 修复
- **Antigravity `v2.41.1` / `v2.41.2` 顶部三区上下错位与长选项悬停卡片滚动被截断（`src/css/80-titlebar-and-calibration.css`、`src/css/00-base-and-settings.css`、`tests/theme-invariants.test.mjs`）**：
  - 针对 `v2.41.2` 新增的不等顶内边距变量（`--titlebar-row-top-padding`、`--strip-top-padding`）导致的左侧栏、主内容栏与右上三键错层，在 `.agy-inset-shell`、`[data-main-content-header]`、`[data-tiling-pane="top"] [data-testid="pane-title-bar"]`、`[data-side-panel-strip]`、`[data-testid="custom-window-controls"]` 及 `.agy-inset-shell > .absolute.right-0.z-50 > [data-testid="window-controls-reserve"]` 全 5 轨统一归零 `padding-top` 并锁定 `height: 44px`，实测全部 15 个控件及内部 SVG 中心严格对齐 `cy = 22.0px`（误差 `±0.0px`）。
  - 将 `[data-hover-card-popup]` 的 `overflow` 拆分为 `:not(.overflow-y-auto)` 与 `.overflow-y-auto`（`overflow-x: hidden; overflow-y: auto`），确保 `v2.41.1` 较矮窗口下的长选项悬停卡片 `ask-question-option-hover-card` 正常纵向滚动不截断；自动化回归测试扩充至 **55** 项全绿（覆盖 `ubuntu-latest`、`macos-15-intel`、`windows-latest` 三端 CI）。

## [1.7.9] - 2026-12-17

为聊天时间线新增**五语自适应的 `/compact` 压缩中即时状态行与「✓ 上下文已压缩」完成回执**（彻底消除官方前 5 秒静默期与秒级压缩完成后零视觉反馈的盲区），并同步修复 **`v2.41.0` 服务端秒级返回 `estimatedAfterCompaction` 时右侧绿色 `已压缩` 标签未点亮**的问题。

### 新增
- **聊天流 `/compact` 压缩中即时状态与「上下文已压缩」五语完成回执（`src/js/30-layout-fixes.js`、`src/js/70-tooltip-and-observer.js`、`src/css/60-timeline-and-step-plan.css`）**：
  - 新增 `syncCompactReceipts` 与 `readMentionCmd`（完整兼容带内嵌 SVG 图标的 `<bdi class="context-scope-mention">` 斜杠胶囊与纯文本 `/compact`，且不依赖 `.scroll-mt-4` 滚动锚点类名）：发送 `/compact` 瞬间立即在气泡左下方展示 `正在压缩上下文…` / `Compacting context…` 呼吸点状态行（补齐官方 `sBd()` 前 5000ms 不渲染 `Compacting` 的空白期；若超过 5 秒原生 `Compacting` 出现则自动让位防重），压缩结束 `0ms` 切换为 `✓ 上下文已压缩` 完成回执（`15px / 22px`、`min-height: 30px`、`padding: 4px 6px`，深浅双色与 `Worked for Xs` 基线严丝合缝左对齐，窗口失焦自动暂停动画）。

### 修复
- **服务端秒级返回 `estimatedAfterCompaction` 时右侧 `已压缩` 绿色标签与精确百分比对齐（`src/js/20-usage-rail.js`、`tests/theme-invariants.test.mjs`）**：
  - 扩充 `d.compacted` 判定以覆盖 `contextWindowUsage.estimatedAfterCompaction === true` 及未消费的 `compactedAtStepIndices` 状态，同时将 `~` 预估前缀严格限定于客户端估算态（`d.approxCompacted`），使服务端已返回压缩后计数的会话精准展示绿色 `已压缩 18%`（`91k / 512k`）并在下一轮回复生成后自动消退；自动化回归测试扩充至 54 项全绿。

## [1.7.8] - 2026-12-17

补齐**大图预览（`media-modal`）指哪放哪的多级单击二次放大、免按 `Ctrl` 光标锚定滚轮无级缩放（最高 `600%`）与 `100%` 放大镜光标提示**，根治**左侧切换会话复用容器时右侧用量栏 `Context` 数据源串台不刷新**的问题，新增 **`/compact` 压缩完成 `0ms` 即时回落预估占比与 `已压缩` 状态徽标**，并扩展**箭头对比格式多金额代码框的反斜杠自动清洗**。

### 新增
- **大图预览多级单击二次放大、免按 `Ctrl` 光标锚定滚轮缩放与放大镜提示（`src/js/30-layout-fixes.js`、`src/css/00-base-and-settings.css`）**：
  - 在 `[data-testid="media-modal"]` 打开图片处于 `100%` 适配态时自动呈现 `cursor: zoom-in` 放大镜光标；新增 `stepModalImageZoom` 单击缩放状态机（严格区分按住左键平移拖拽与原地单击，并与原生双击防重互斥）：普通图片支持 `100% ↔ 200%` 点击坐标零偏移切换，宽幅多联长拼图自动解锁 `100% → 200% → 原图级高清（300%–450%）→ 100%` 三段单击缩放。
  - 新增 `onModalWheelCapture` 解锁免按 `Ctrl` 键的鼠标滚轮/触控板直接无级缩放（`50%–600%`），全程围绕指针落点精确补偿平移矩阵（`0.0px` 漂移），并与底部 `- / 比例% / +` 控制栏及按住拖拽手势实时双向同步。
- **`/compact` 压缩完成 `0ms` 即时刷新上下文预估占比与 `已压缩` 徽标（`src/js/20-usage-rail.js`）**：
  - 针对官方底层在 `/compact` 生成 `checkpoint` 步骤后需等待下一次模型回复才重算 `contextWindowUsage` 的延迟，自动检测已完成压缩节点并即刻根据指令基线与摘要体积回落右侧 `Context` 进度条及右上角圆环，同步在五语界面（简/繁/英/日/韩）展示绿色 `已压缩` / `Compacted` 标记与预估窗口占用，下一轮回复到达后无缝切换为精确计数。

### 修复
- **跨会话切换复用 `conversation-view` 容器导致右侧用量栏卡在旧会话数据（`src/js/20-usage-rail.js`、`src/js/30-layout-fixes.js`、`tests/theme-invariants.test.mjs`）**：
  - 将 `agentStateProvider` 缓存由按 DOM 容器索引（`WeakMap`）升级为按 `conversationId` 严格校验绑定（`providerByCid`），将常驻子节点 `autoscroll-viewport`（17 层 Fiber）与 `agent-input-box` 置为首选锚点，并在会话切换揭示帧同步触发 `_bus.railKick()`，彻底杜绝切换窗口或新开会话首轮时右侧 `Turns / calls` 与 `Context` 残留上一窗口数据。
- **箭头与比较符连接的多金额行内代码框反斜杠残留（`src/js/30-layout-fixes.js`）**：
  - 扩展 `ESCAPED_CURRENCY_CODE_RE` 分隔符集（兼容 `→`、`←`、`↔`、`⇒`、`->`、`=>`、`+`、`±`、`vs`），自动反转义多金额对比表达式（同时保持 `awk` / Shell / 正则代码段原样不动），自动化回归测试扩充至 53 项全绿。

## [1.7.7] - 2026-12-16

统一锁定**零跳动 `15px / 30px` 思考与工具折叠状态行**（彻底消除 `v2.41.0` 读秒拆字上下翻滚跳白字、步骤衔接闪烁与同回合多条动画并存），实现 **`ask_question` 提问卡自定义输入与预设选项双向 `0ms` 互斥高亮及纯中性主按钮/蓝色推荐微胶囊**，完成**深色石墨与浅色暖纸（`#FAF9F6`）双模式光学可变字重层级及等宽代码字重轴隔离校准**，升级 **Markdown 表格悬浮工具条与放大弹窗、语音听写状态胶囊、多题决策卡自定义题号前缀继承及手机网页端双协议卡片直填**，并将左侧会话切换升级为 **`0ms` `pointerdown` 按下即切**。

### 新增
- **多题决策卡自定义题号自动前缀、反转义金额代码框清洗与桌面/手机双协议卡片桥接（`src/js/30-layout-fixes.js`、`prompts/GEMINI.md`、`prompts/GEMINI.en.md`）**：
  - 在 `cd-embed-lifecycle-v1`（`EMBED_ALIGN_REV = "10"`）新增 `resolveQuestionHeaderPrefix`：多题巡检/决策卡的自定义输入行填入底部输入框时，自动识别并补齐所属子题编号与标题首行（`1. <事项标题>:\n自定义: <输入内容>`），与预设方案多选段落格式完全一致。
  - 新增 `sanitizeEscapedCurrencyCodes`（支持热重载无损还原）自动清除模型误用反引号包裹 `\$100` 时露出的反斜杠，并在宿主捕获阶段拦截 `_cdFallback: true` 兜底消息，使双协议 `<agent-embed>` 卡片在桌面端 Graphite（`cd-fill-composer`）与手机网页端 `antigravity.google.com`（原生 `PROMPT`）均 `0ms` 精准响应且零重复触发。

### 变更
- **深浅双色光学可变字体层级、奇偶像素列居中校准与全界面语义标记色板统一（`src/css/00-base-and-settings.css`、`src/css/40-typography-and-markdown.css`、`src/css/50-light-theme.css`、`src/css/70-composer-pill-and-home.css`、`src/css/80-titlebar-and-calibration.css`、`src/js/10-graphite-core.js`）**：
  - 锁定对话主栏整数像素居中（`data-cd-odd-w`）、全区灰度抗锯齿、无边框纯净 `#252525` / `#F0EEE7` 用户气泡（`15px / 22px`，并为 `/compact` 等单胶囊斜杠消息补齐 `data-cd-sole-pill="1"` 去双框居中）以及暗色分档光学可变字重（正文/气泡/输入框/状态行 `"wght" 380`、侧栏与控件 `"wght" 420`、项目分组 `"wght" 450`、中字重标题 `"wght" 500`、粗体与章节标题 `"wght" 550`），同时对全部 `code` / `pre` / `kbd` / `samp` 显式隔离 `font-variation-settings: normal`，防止可变等宽代码字体继承正文细字重轴。
  - 统一深色与浅色暖纸（`#FAF9F6`）双模式语义高亮角色：陶土橙严格收敛至活动思考点阵、发送主按钮与新消息分隔线；文字选中 `::selection`（`rgba(37, 125, 224, 0.35)` / `0.20`）、无边框柔和行内代码（`rgba(255, 255, 255, 0.08)` / `rgba(20, 20, 19, 0.06)`）、纯净行内链接（`#6AABF1` / `#1B64BE`，去除 `file://` 灰盒）、`[role="switch"]` 开关、未读蓝点、`@` 引用聚焦环、`#FFFFFF` / `#191919` 输入光标与 `#32D74B` / `#FF4D6A` 变更统计色全面拉齐；左侧会话列表切换升级为 `pointerdown` `0ms` 同步激活（配 `800ms` 合成点击防重锁）。
  - 重构 Markdown 宽表格右上角悬浮胶囊（`.md-table-host > .sticky`）与全屏放大弹窗（`[data-testid="markdown-table-modal"]`），深浅双色统一配备实心分层表头、吸顶列标题与无框幽灵操作钮。

### 修复
- **`Thinking for Xs` 逐秒跳白字、完成态折叠行字号缩水跳动与同回合多条状态动画并存（`src/js/60-status-stages.js`、`src/css/30-motion-and-indicators.css`、`src/css/60-timeline-and-step-plan.css`）**：
  - 为活动流光节点自动挂载 `.no-animations` 直通 `v2.41.0` 原生零分配快路径（彻底阻断每秒将读秒数字拆为 `[data-slot]` 上下翻滚并刷成亮白字），在 `normalizeMorphKey` 中剥离耗时读秒并移除 `cd-status-morph-a/b` 的 `translateY(3px)` 纵向位移；将思考行、执行中工具行与已完成折叠行全程统一锁死为 `15px / 22px`（`min-height: 30px`、`padding: 4px 6px`，耗时读秒 `14px / 22px`），加入 `380ms` `gapHoldByCid` 跨步间隙防闪保持，并通过 `syncTurnShimmerExclusivity` 自动静默上方已结算旧行，确保单回合最多仅最底部 1 条活动状态行流光点亮。
- **`ask_question` 提问卡输入自定义后预设项仍残留高亮、浮层对比度与语音听写胶囊配色修复（`src/js/30-layout-fixes.js`、`src/css/60-timeline-and-step-plan.css`、`src/css/00-base-and-settings.css`、`tests/theme-invariants.test.mjs`）**：
  - 补齐捕获阶段 `input` / `focusin` / `pointerdown` / `click` 同步与 `data-cd-writein-active="1"` 双向 `0ms` 互斥锁——点击或输入底部自定义框时 `0ms` 熄灭预设选项底色与右侧 `✓`，反过来重选预设选项时 `0ms` 熄灭自定义行；卡片独立升层为 `#242424` / `#FFFFFF`（`14px` 圆角、零横线分隔），自动将 `(Recommended)` / `（推荐）` 前缀升级为蓝色 `.cd-ask-rec-pill` 推荐微胶囊，将 `Submit ↵` 升级为 `#EFEFEF` / `#191919` 纯中性主按钮，保留 `[data-testid="voice-live-pill"]` 录音态红色高对比胶囊，并将自动化回归测试扩充至 51 项全绿。

## [1.7.6] - 2026-12-15

完整适配 **Google Antigravity `v2.41.0`（前端包 `2.41.1`）** 全部新增组件，为自研本地回环守护引擎新增**官方应用内更新防掉线三层自愈机制**（快捷方式覆盖自动秒修 + `--updated` 冷启动无感补参重拉 + 跨平台 `scripts/launch-antigravity.mjs` 一键无缝重启器，全程零改 `app.asar`），并精准拆掉官方 `v2.41.0` 新引入的 **`.md-bubble-trim` 祖先链式 `:last-child > :last-child` 全子树重排炸弹**（侧栏单次插入 `15.9ms → 0.1ms` 提速 **159 倍**，主内容区 `16.5ms → 0.2ms` 提速 **82 倍**）。

### 新增
- **官方客户端更新防掉线自愈守护与一键无缝重启器（`scripts/daemon.mjs`、`scripts/launch-antigravity.mjs`、`scripts/install.mjs`、`scripts/lint.mjs`、`tests/installer.test.mjs`）**：
  - 针对 Antigravity 应用内更新器（`autoUpdater.quitAndInstall`）重启时仅拉起裸进程 `"Antigravity.exe" --updated`（丢失 `--remote-debugging-port=0`）并覆盖开始菜单快捷方式的问题：`daemon.mjs` 在未连接态（已连接工作态**零轮询、零子进程开销**）基于 `fs.statSync` `mtime` 实时检测并秒级修复被覆盖的 `.lnk` 快捷方式；连接成功后自动将可执行路径与白名单 `--proxy-*` 代理参数固化至 `~/.gemini/antigravity/graphite/launch-profile.json`；当捕获到进程存活 `< 25s` 的 `--updated` 更新冷启动裸进程时，自动保留用户代理参数并补齐本地回环参数无感重拉（严格排除 `--type=`、`--crashpad-handler` 与 `sidecar_sdk` 子进程，绝不触碰运行 `>= 25s` 的活跃会话窗口）。
  - 新增跨平台 `scripts/launch-antigravity.mjs`（支持 `--restart`、`--force-restart`、`--dry-run`，Windows 同步部署 `~/.gemini/antigravity/graphite/Restart-Antigravity-Graphite.cmd`），支持一条命令无缝补参重启并校验热注入生效。

### 变更
- **Antigravity `v2.41.0`（`2.41.1`）全量新增 UI 与选择器适配（`src/css/00-base-and-settings.css`、`src/css/40-typography-and-markdown.css`、`src/css/50-light-theme.css`、`src/css/80-titlebar-and-calibration.css`、`src/js/20-usage-rail.js`、`src/js/30-layout-fixes.js`、`src/js/70-tooltip-and-observer.js`）**：
  - 适配新版「概览（Overview）」多卡透明叠加容器（`.animate-overview-panel[data-cards-overlay="true"]` 及新增「内置浏览器」启动行 `overview-panel-row-browser`），保持外层透明零双框、子卡片统一 Graphite 深浅哑光质感，并在弹出时 `0ms` 自动折叠右侧用量栏。
  - 接管行内微件新增的「添加到对话」选区引用胶囊（`.agy-selection-pill`、`html-selection-add-to-chat`、`pane-selection-add-to-chat`，剥除毛玻璃模糊，统一 `#2B2B2B`/`#FFFFFF` `8px` 哑光浮层）；统一审阅浮窗、侧问与子代理辅助输入框的 `button.agy-send-button` / `button.agy-stop-button` 陶土橙 `8px` 方圆钮；校准新建对话页右上角 `toggle-aux-sidebar` 侧栏开关在 `43px` 单行顶栏内的 `padding-top: 0` 垂直居中基线与 `no-drag` 点击区；适配提问卡长选项 `ask-question-option-hover-card` 悬停预览、各处手动刷新方案配额按钮，以及行内 `[data-testid="mcp-tool-step"]` MCP App 自然高度展开。

### 修复
- **拆除 Antigravity `v2.41.0` 新增 `.md-bubble-trim` 引发的 `16ms` Blink 全子树兄弟失活重排（`src/js/10-graphite-core.js`、`tests/theme-invariants.test.mjs`）**：
  - 官方 `v2.41.0` 在 `compiled_tailwind.css` `@layer utilities` 中新增了 `.md-bubble-trim [data-markdown-root] > pre:last-child > :last-child` 等祖先链式 `:first-child >` / `:last-child >` 选择器，触发 Blink `universal_sibling_invalidation_set` 全子树失活；现于启动阶段在内存样式表中将其等价重写为仅末端匹配的零失活规则，实测真机 7 区热路径单次插入从 `15.9ms`（侧栏）/ `16.5ms`（主内容区）直降至 **`0.1ms` / `0.2ms`**（7 区全量 `0.0–0.7ms`，自动化测试扩充至 48 项全绿）。

## [1.7.5] - 2026-12-14

从底层根治 React 重渲染、后台窗口唤醒与多轮定时巡检场景下 `<agent-embed>` 卡片偶发被压回 **`717px × 24px` `#121212` 黑色横条**的剩余根因（父容器 `--cd-embed-h` CSS 变量权威高度锁死 + `body.dark` 色系对齐 + `daemon.mjs` 旧版残留回调排空），并全面修复 Antigravity `2.40.0` 下 Lexical 对话输入框 **`Ctrl+A` 全选删不掉（自动回弹）、单删某条不同步及批量决策卡删后无法重新点选**的问题。

### 修复
- **React 重渲染回写 `height: 24px`、`body.dark` 跨色系 `#121212` 黑底与过早放行未量高子帧（`src/css/00-base-and-settings.css`、`src/css/40-typography-and-markdown.css`、`src/js/30-layout-fixes.js`、`scripts/daemon.mjs`、`tests/theme-invariants.test.mjs`）**：
  - 移除水合测量前过早标记 `data-cd-embed-ready="1"` 的逻辑，改由宿主容器维护 `--cd-embed-h` CSS 自定义属性（`[data-cd-embed-sized="1"][data-cd-embed-ready="1"] iframe { height: var(--cd-embed-h) !important; }`），配合专属 `cd-embed-size` / `cd-embed-ping-size` 双向握手（带 8 位 FNV-1a `sig` 兜底、`IntersectionObserver` 视口唤醒与同源 `contentDocument` 直量回退），彻底免疫 React 调和重绘把 `iframe.style.height` 重置回 `24px`。
  - 在 `40-typography-and-markdown.css` 显式锁死 `body.dark { color-scheme: dark !important; }` 与全量 `iframe` `color-scheme` 对齐，根除 `<html>` 缺少 `color-scheme` 时 Blink 强制垫出的 `#121212`（`rgb(18, 18, 18)`）系统暗色底；为 `d.hasFollowingTurn` 补齐 `!isDecisionCardDom()` 守卫避免常驻巡检卡跨轮误收起；统一 `EMBED_ALIGN_REV` 常量防止样式版本与补丁检测失配；并在 `daemon.mjs` 热注入时自动排空旧版 `window.__ag_cleanup_fns` 残留监听与定时器。
- **Lexical 输入框 `Ctrl+A` 全选清空回弹、无法单删其中一条及删后禁止重新点选（`src/js/30-layout-fixes.js`、`tests/theme-invariants.test.mjs`）**：
  - 在 `mutateLexicalViaUpdate` 内补齐 `wRoot.selectEnd()`（移除 `skip-dom-selection`）以确保程序写入段落后选区挂载完整；在 `bindCardDraftEditTracker` 直接挂载 Lexical 原生 `ed.registerUpdateListener`（删除缩短 `0ms` 零节流直通）：当用户在输入框按 `Ctrl+A` + `Backspace`/`Delete` 或 `Ctrl+X`（Lexical 内部走 `editor.update()` 不派发原生 DOM `input` 事件）清空内容时，即刻清除 `cardComposerDraftsByCid` / `composerCardSlotsByCid` 并记录 `_cdUserClearedDraftCid`，杜绝发送按钮切回语音按钮触发 `scan()` → `maybeRestoreCardDraftForView()` 把已删草稿重新塞回输入框。
  - 升级 `cd-embed-lifecycle-v1`（`EMBED_ALIGN_REV = "9"`）原生解析 `data-header` + `data-val` 批量决策卡（`getBoxHeader` / `getOptPrompt`），并在捕获阶段统一接管卡片选项点击、`#recAll` 一键全选推荐项（`mode: "fill-batch-slots"` 拆分为独立 `sc0..scN` 槽位）及各子题 `.custom-row` 自定义填入，彻底取代与手动编辑脱节的卡片私有闭包——输入框单删某条时卡片对应项 `0ms` 自动灭灯，全删后整卡灭灯，点击任意原项或新项立即重新选中且绝不带回已删旧条目。

## [1.7.4] - 2026-12-13

彻底根治流式或后台定时巡检异步挂载 `<agent-embed>` 卡片时**被压缩成一条 `24px` 高 `#121212` 黑色横条**的问题：修复 `srcdoc` 属性异步到达 `<iframe>` 时的向上宿主容器寻址与前置 `load` 绑定，新增未就绪子帧 `0px` 透明遮蔽与全类型 `<agent-embed>`（含纯展示组件）的深浅 `color-scheme` 及 `RESIZE` 高度兜底同步，并补齐二次点击传空字符串（`text: ""`）的单题退回清空兼容。

### 修复
- **异步读盘挂载 `srcdoc` 的 `<agent-embed>` 卡片被压成 `24px` `#121212` 黑色横条（`src/css/00-base-and-settings.css`、`src/js/30-layout-fixes.js`、`src/js/70-tooltip-and-observer.js`、`tests/theme-invariants.test.mjs`）**：
  - 修复客户端先挂载 `height: 24px` 空 `<iframe>`、异步读盘后再更新 `srcdoc` 属性时，`70-tooltip-and-observer.js` 将 `<iframe>` 自身传入 `evalEmbeds` 而 `evalEmbeds` 仅检查根节点是否为 `data-testid="agent-embed"` 导致漏掉补丁注入的问题：现统一通过 `closest('[data-testid="agent-embed"]')` 向上定位宿主并在空帧阶段前置绑定 `load` 监听，确保异步 `srcdoc` 到达瞬间 100% 完成深浅色系与自适应高度注入。
  - 在 `00-base-and-settings.css` 对尚未完成补丁就绪（`:not([data-cd-embed-ready="1"])`）的 `srcdoc` 子帧维持 `0px` 透明遮蔽，彻底消除异步读盘窗口期的 `24px` `#121212` 黑底闪现；新增 `patchPassiveFrameSrcdoc`（`cd-embed-scheme-v1` + `cd-embed-resize-v1`）为非交互类纯展示 `<agent-embed>` 组件同步补齐 `:root { color-scheme }` 与自动高度撑开。
- **决策卡二次点击发送空字符串 `text: ""` 时未能撤回输入框已填段落（`src/js/30-layout-fixes.js`）**：
  - 在 `onEmbedFillMessage` 与 `computeMultiCardComposerFill` 中识别显式空文本清除信号（`__CLEAR_SUBGROUP__`），支持采用 `fillComposer('')` 清空协议的卡片再次单击已选项时精准撤回该题草稿并恢复初始状态。

## [1.7.3] - 2026-12-13

彻底消除提问卡片点击「暂不改动 / 维持现状」等**零工具快速结项场景下回合已结束（`just now`）但底部仍残留 `Thinking`（`思考中`）状态行**的问题：引入完结工具栏与空闲输入框双重硬拦截、打通左侧会话栏加载转圈卸载对主状态机的即时联动唤醒，并在瞬时占位行挂载期间加入轻量自愈巡检（空闲态零定时器开销）。

### 修复
- **零工具快速结项或侧栏转圈滞后卸载时回合底部残留 `Thinking` 状态行（`src/js/60-status-stages.js`、`src/js/10-graphite-core.js`、`src/js/70-tooltip-and-observer.js`、`tests/theme-invariants.test.mjs`）**：
  - 在 `60-status-stages.js` 新增 `isLatestTurnCompleted`（识别最新回合挂载 `[data-testid="cascade-system-message-toolbar"]` / `fieldset[aria-label="Response actions"]`）与 `hasSettledIdleComposer` 空闲输入框校验：一旦最新回合已渲染完结操作栏且输入框已切回可发送空闲态，立即 `0ms` 拦截并销毁 `[data-cd-instant-loading]`，不再被左侧会话栏滞后数百毫秒卸载的 `status-loading-spinner` 误导补挂思考行；同步为单块快速回复补齐 `1500ms` 流式宽限期，并在占位行挂载期间按需启用 `600ms` 自检定时器（移除后即刻清零，空闲态零开销）。
  - 在 `10-graphite-core.js` 的 `syncSidebarSpinRows` 中打通侧栏转圈增删对 `_bus.statusKick` 的联动唤醒（修复观察器在侧栏分区 `continue` 短路导致侧栏转圈消失后未重算主区状态的问题），并在 `70-tooltip-and-observer.js` 补齐 `cascade-system-message-toolbar`、`ask-question-entry-readonly`、`voice-start-button` 与 `send-button-loading/pending` 状态变更监听，自动化回归测试扩充至 46 项全绿。

## [1.7.2] - 2026-12-13

全面打通 `<agent-embed>` 交互卡片的**跨协议点击执行兼容**（无论模型发出何种 `postMessage` 动作名、乱序隐藏事件甚至无内联脚本按钮，单击卡片均 100% 稳定触发执行不丢消息），为多选决策/巡检卡的每道子题自动补齐**原生 Graphite 风格「其他」自定义输入行**与顶栏 **`↺ 清空已选` 一键重置**，并彻底修复在输入框改字、删空行或手动删改草稿后**已选决定无法单击退回**的问题。

### 新增
- **多选决策与巡检卡片每题自动补齐「其他」自定义输入行及顶栏一键清空（`src/js/30-layout-fixes.js`、`prompts/GEMINI.md`、`prompts/GEMINI.en.md`、`tests/theme-invariants.test.mjs`）**：
  - 新增 `upgradeDecisionCustomInputs`（`data-cd-align-rev="7"`，已挂载旧卡片热重载原地无缝升级）：自动为多区块决策/巡检卡的每道子题（以及缺少输入框的单题决策卡）底部挂载与 Graphite 色阶一致的 `.cd-cust-row`（`其他` 徽标 + 行内输入框 + `填入` 按钮），自动提取并继承当前子题的主体标题前缀，与其余子题预设选项（如 `2A`、`3A`、`4A`）无损多选并存；有任意已选项时顶栏自动浮现 `.cd-clear-sel-btn`（`↺ 清空已选` / `↺ Reset`）一键清空按钮，同时隐藏子帧滚动条避免右侧挤出空白槽。

### 修复
- **建议与收尾卡片发送非标 `postMessage` 动作名或提前自毁导致点击消失却未执行（`src/js/30-layout-fixes.js`、`prompts/GEMINI*.md`）**：
  - 将父层消息路由升级为通用动作协议识别（`EMBED_ACTION_TYPE_RE` + 载荷字段兜底），完整兼容 `cd-turn-action`、`cd-action`、`cd-embed-action`、`cd-next-step`、`cd-run-task` 等不同模型生成的消息类型；新增 `knownEmbedFramesByWin` `WeakMap` 窗口缓存与 `380ms` 延迟卸载机制，防止卡片先发 `cd-embed-visibility` 后发动作消息（逆序发送）时因 `contentWindow` 提前置空导致指令丢失；并在捕获阶段提供 `65ms` `data-prompt` / `data-chip-prompt` 无脚本兜底直发。
- **输入框手动改字、删空行或删减段落后已选决定无法单击退回（`src/js/30-layout-fixes.js`）**：
  - 新增 `extractPromptSubjectLead`、按子题精确隔离的 `groupCandidates` 与跨空行边界提取器 `locateSlotBlockInText`（结合 `MULTI_DECISION_BOUNDARY_RE` 与相邻槽位标题锚点）：即便用户在输入框内修改了已填方案措辞、删掉题目间空行，或跨热重载后未预热内存槽位，悬停已选方案自动提示 `× 退回`（`× Undo`），再次单击即可精准撤回该题决定并恢复 `填入` 角标（末项退回时自动清空输入框，手动删改输入框草稿亦实时同步卡片高亮态），同时锚定状态徽标正则防止含“退回”字样的业务选项标题被误改写。

## [1.7.1] - 2026-12-13

将回合收尾追问卡与多任务建议卡无损下沉至**文件变更栏（`changed-files-card`）正下方的全宽回合底槽**（消除被正文内边距挤窄 `16px` 及卡在变更栏上方的错位感），新增**前置正文摘要自动去重（`afterAnswer`）**避免重复朗读刚输出的结论，并将多任务建议卡与追问卡统一加固为**用户未点选直接发送下一条消息时 `0ms` 瞬时归零收起**（零 React 卸载冲突、零历史空帧内存占用）。

### 优化
- **建议卡片回合底部全宽无损挂载与前置正文摘要自动去重（`src/css/00-base-and-settings.css`、`src/js/30-layout-fixes.js`、`prompts/GEMINI.md`、`prompts/GEMINI.en.md`）**：
  - 在不搬移 React 原生 `[data-testid="agent-embed"]` 节点（避免切会话卸载触发 `removeChild` 异常）且不篡改宿主 `srcdoc` 属性（避免流式重渲染反复重载 `60KB` 子帧）的前提下，通过 `.cd-turn-tail-slot`（`order: 99`）将活跃的收尾追问卡与建议任务卡统一挂载至 `[data-testid="turn-cards-container"]` 正下方、回合操作栏正上方，使卡片与文件变更栏保持 `0.0px` 边缘误差的全宽对齐。
  - 新增 `detectPrecedingProse`（`data-cd-after-answer="1"`）：当同一助手回合在卡片上方已输出正文结论时，自动折叠卡片内重复的次级 `recap` 摘要行与空顶栏，直接将主色追问句与右上角 `28×28` `×` 关闭钮并排成紧凑首行；无前置正文时则完整保留 `recap` 行。

### 修复
- **未点选多任务建议卡直接发送新消息时残留一轮及发送瞬间延迟收起（`src/js/10-graphite-core.js`、`src/js/30-layout-fixes.js`、`tests/theme-invariants.test.mjs`）**：
  - 将建议任务卡（`hasProposedTasksHtml`）的后续消息自动收起阈值由 `>= 2` 统一收紧为 `>= 1`（与收尾追问卡一致），并在输入框回车或点击发送按钮的同一毫秒接入 `dismissTransientTailCards` 同步销毁当前会话尾部未点选的临时建议卡与底槽节点（常驻多选巡检决策卡保持工单号精准匹配不受影响）；同步支持后台最小化状态下冷启动/热重载首轮强制扫描（`scan(true)`），自动化回归测试扩充至 45 项全绿。

## [1.7.0] - 2026-12-13

正式内置**自研零依赖本地回环 CDP 热注入引擎（`scripts/daemon.mjs`）**与右侧经典单栏用量面板的 **100% 原生状态直读引擎（`agentStateProvider`）**，彻底告别任何外部第三方主题补丁前置依赖：全新裸机（Windows / macOS / Linux）装好 Google Antigravity 与 Node.js 22+ 即可一键直装热生效，零改动客户端 `app.asar`，卸载时毫秒级热移除并字节级无损还原。

### 新增
- **自研零依赖本地回环 CDP 热注入守护进程（`scripts/daemon.mjs`、`scripts/lint.mjs`、`tests/installer.test.mjs`）**：
  - 100% 基于 Node.js 22+ 标准库（`WebSocket`、`http`、`fs`、`vm`、`crypto`，零第三方 npm 依赖）与严格 `127.0.0.1` 本地回环校验；自动解析 `DevToolsActivePort` 挂载 `<style id="suzhe-graphite-style">`、注册 `Page.addScriptToEvaluateOnNewDocument` 首帧零闪烁注入、零 `eval` 安全执行 `custom.js`、通过 `fs.watch` 实现文件保存毫秒级热重载，并支持 `--once` 即时热注入与 `--cleanup` 卸载即时热移除。
- **右侧经典无框单栏用量面板 100% 原生状态直读（`src/js/20-usage-rail.js`、`src/js/00-bus.js`、`src/js/40-selector-optimizer.js`、`tests/theme-invariants.test.mjs`）**：
  - 在保持经典无框 `327px` 单列视觉排版不变的前提下，新增 `resolveAgentStateProvider`（订阅 `onDidChange` 零轮询事件驱动）与 `extractNativeMetrics`（兼容 `BigInt` 安全换算、O(1) 签名缓存与跨分页步数累加），直接从 Antigravity 原生内存态实时输出 `会话 / 上下文 / 输出速度（tok/s 与 TTFT）/ 缓存命中率 / Token 明细 / 模型额度`，无需外部 SQLite 轮询守护进程；`00-bus.js` 原生接管 `data-ag-os`、`data-ag-theme-mode` 与 `data-ag-window-hidden`，`40-selector-optimizer.js` 同步展开 `#suzhe-graphite-style` 顶层 `:is()` 选择器。

### 变更
- **跨平台裸机一键直装与无损回滚升级（`scripts/install.mjs`、`scripts/uninstall.mjs`、`README.md`、`README.zh-CN.md`、`docs/ARCHITECTURE.md`）**：
  - 彻底移除 `theme-patch/core` 前置目录检查，自动配置跨平台用户态无窗自启与 `--remote-debugging-port=0 --remote-debugging-address=127.0.0.1` 本地回环启动入口（Windows `Startup\SuzheGraphiteDaemon.vbs` WMI 独立守护、macOS `LaunchAgents`、Linux `autostart`），自动停用并清理旧版遗留守护进程与冗余样式表（备份落盘可随时还原），自动化回归测试扩充至 44 项全绿。

## [1.6.21] - 2026-12-13

消除使用 `<div class="outer"><div class="card">` 等双层包裹结构的 `<agent-embed>` 收尾卡出现的**内外双层圆角边框（框套框）与多余内边距**：自动识别并剥离单子节点外层包裹壳（边框与内边距归零），仅保留唯一一层与对话正文栏及下方文件变更栏左右严丝合缝对齐的 `1px` `12px` 圆角细边框，并支持热重载时对已挂载卡片原地无缝升级（`data-cd-align-rev="2"`）。

### 修复
- **双层包裹 `<agent-embed>` 收尾卡出现内外双层嵌套边框（`src/js/30-layout-fixes.js`、`tests/theme-invariants.test.mjs`）**：
  - 在 `upgradeTurnWrapUp` 中新增单子节点包裹容器向下剥离与向上祖先归零逻辑（标记 `[data-cd-turn-outer="1"]`，强制 `padding: 0; border: 0; box-shadow: none; background: transparent`），避免卡片未显式标注 `data-turn-next` 时从按钮向上回溯停在外层 `.outer` 上叠出第二圈 `12px` 描边与 `16px` 内边距；同步补齐 `.next-step-chip` 类名匹配、排除 `.suggested-card` / `#cardB` 建议任务卡误命中、扩展 `hasVisibleCardNodes` 对 `.outer` / `.wrapper` 的解包识别，并为 `patchCardFrameSrcdoc` 引入 `data-cd-align-rev="2"` 版本标记以支持已打开卡片热重载原地升级且哈希签名零漂移。

## [1.6.20] - 2026-12-13

彻底根治 Google Antigravity `2.40.0` 下 `<agent-embed>` 交互卡片在收起、流式输出尾帧、自隐藏或热重载后偶发残留 **`24px` 高 `#121212` 黑色横条**的问题：实现宿主、外层 `<iframe>` 与子文档 `:root` 的深浅 `color-scheme` 三端锁死，补齐 `srcdoc` 属性即时拦截与外链字体去阻塞，消除流式尾帧误隐藏并确保无可见子节点时外层容器 `0px` 彻底归零。

### 修复
- **Antigravity `2.40.0` `<agent-embed>` 卡片收起后残留 `24px` `#121212` 黑色横条（`src/css/00-base-and-settings.css`、`src/js/30-layout-fixes.js`、`src/js/70-tooltip-and-observer.js`、`tests/theme-invariants.test.mjs`）**：
  - 将 `[data-testid="agent-embed"]`、`<iframe data-testid="agent-embed-iframe">` 与注入样式 `buildEmbedAlignStyle` 的深浅 `color-scheme` 严格同步，消除 Chromium Blink 因父子文档色系不一致强制绘制的 `#121212`（`rgb(18, 18, 18)`）不透明系统暗色底，并将水合前空 `srcdoc` 帧直接压为 `0px`。
  - 在 `rootObserver` 中新增 `"srcdoc"` 属性即时监听，剥离卡片内阻塞 `onload` 的 `fonts.googleapis.com` 外链样式，移除新生成收尾卡在流式尾帧（`isBusy` 尚未结束）的误隐藏逻辑，为 `cd-embed-visibility` 补齐 8 位 FNV-1a 签名兜底匹配（`sig`）与重同步自愈（`postHideToParent`），兼容内联 `display: none` / `[hidden]` 自隐藏写法，并在临时卡片无可见子节点（`hasVisibleCardNodes`）时立即通知外层归零，杜绝宿主 `MIN_HEIGHT = 24` 留下 `24px` 空壳。

## [1.6.19] - 2026-12-12

将右侧实时用量与模型额度面板**完整恢复为清爽无框的 `327px` 经典单列行排版**（`会话 / 上下文 / 输出速度 / 缓存 / Token 用量 / 模型额度`，5 语种 × `61` 键），同时完整保留 `1.6.18` 的纯白输入光标（含 `+3px` 占位词防重叠留白）、`2.40.0` 发送按钮纯白箭头、任务步骤卡（`step-plan`）纯白执行转圈与左侧项目悬浮预览卡 Graphite 统一质感。

### 变更
- **右侧实时用量栏恢复经典无框单列样式（`src/css/10-usage-rail.css`、`src/js/20-usage-rail.js`、`src/css/80-titlebar-and-calibration.css`、`tests/theme-invariants.test.mjs`）**：
  - 回退 `1.6.18` 的盒式指标砖布局，字节级还原 `v1.6.17` 干净克制的无框单列排版与配色层次，其余输入框、步骤卡与悬浮卡细节优化保持不变。

## [1.6.18] - 2026-12-12

为右侧实时面板接入 **Antigravity 原生上下文与工作区状态直读引擎**，并重构为**面向开发者的紧凑 Bento 卡片式 UI**（会话与工作区态势卡、单条双段上下文健康卡、可点击展开抽屉的「速度 · 缓存 · 输出」三联指标砖，以及支持未动用 `100%` 额度组单行收合的模型额度分层卡片，完整覆盖 5 语种 × `72` 键）；将输入框闪烁光标、`2.40.0` 发送按钮箭头与任务步骤卡（`step-plan`）执行中转圈统一校准为**纯净白色（`#FFFFFF`）**，补充占位提示词 `+3px` 光学留白消除光标压首字母问题，并将左侧项目/会话悬浮预览卡 `[data-hover-card-popup]` 统一为 **Graphite `#303030` / `#FFFFFF` 零毛玻璃质感**。

### 新增
- **Antigravity 原生上下文与工作区指标直读（`src/js/20-usage-rail.js`、`tests/theme-invariants.test.mjs`）**：
  - 新增 `extractNativeContextSummary` 与 `extractNativeWorkspaceMeta`，直接从客户端原生内存态读取精确上下文窗口（`usedTokens`、`maxTokens`、`instructionTokens`、`conversationTokens`、`freeTokens`、`compactedSinceLastCall`）、当前工作区目录、Git 分支、执行步数与后台任务数，并与流式速度、TTFT、KV 缓存命中率及 Token 计数无缝融合。

### 优化
- **右侧开发者三联 Bento 指标砖与模型额度卡片重设计（`src/css/10-usage-rail.css`、`src/js/20-usage-rail.js`、`src/css/80-titlebar-and-calibration.css`）**：
  - 去除重复双进度条与纵向松散列表，收敛为 `296px` 内嵌式 Graphite 卡片：顶部展示模型、生成状态胶囊与工作区/轮次/后台任务；中部以单条双段进度条 + 三格紧凑图例呈现上下文容量与告警等级；下方以三联卡片砖常驻显示 `速度`、`KV 缓存`、`输出` 核心指标（单击任一砖块按需展开明细抽屉）；模型额度区为当前模型组标注 `当前` 并将重置倒计时内联至标题行，未消耗的 `100%` 次要模型组自动折叠为单行 `全部 100% >`（5 语种 `72` 键完整对齐）。
- **纯白闪烁光标、任务步骤卡纯白转圈与运行时文档规范化（`src/css/80-titlebar-and-calibration.css`、`src/css/00-base-and-settings.css`、`src/css/60-timeline-and-step-plan.css`、`README*.md`、`scripts/install.mjs`）**：
  - 深色模式下输入框 `caret-color`（浅色为 `#191919`）与 `[data-testid="step-plan-item"][data-status="in_progress"]` 彗星环统一改为 `#FFFFFF` 纯白，并统一全仓安装器与文档的中性运行时表述。

### 修复
- **纯白光标压占位词首字母与 Antigravity `2.40.0` 发送按钮黑色箭头（`src/css/40-typography-and-markdown.css`、`src/css/70-composer-pill-and-home.css`、`src/css/00-base-and-settings.css`、`src/css/50-light-theme.css`）**：
  - 为对话页与首页 `[data-lexical-placeholder="true"]` 增加 `padding-left: 3px` 光学留白（聚焦/失焦零位移、打字起点不变），彻底消除光标与 `Ask...` 首字母 `A` 左脚重叠；完整覆盖 `2.40.0` 发送按钮内部 `.google-symbols.text-primary-foreground` 节点，确保激活态与粘贴文档就绪态在深浅双色下均为纯白箭头。
- **左侧项目与会话悬浮预览卡未套用 Graphite 材质（`src/css/00-base-and-settings.css`、`src/js/30-layout-fixes.js`、`src/js/70-tooltip-and-observer.js`）**：
  - 对 `[data-hover-card-popup]` 与 `.react-tooltip` 首帧直出 `#303030`（浅色 `#FFFFFF`）、`12px` 圆角、`1px` 细描边、零毛玻璃 `backdrop-filter` 与紧凑自适应宽度，并接入 `tagSingleHoverPopup` 消除外层定位容器裁切。

## [1.6.17] - 2026-12-12

补齐单张多区块 `<agent-embed>` 决策/巡检卡的**多题同时点选共存与跨会话状态恢复**（逐题点选时各题 `✓ 已填入` 同时保持高亮并在输入框分段累加、同题改选原地替换、与顶栏「一键填入全部」自动互换，切走再切回会话自动对齐已选徽章），修复 **Google Antigravity `2.40.0` 下切回会话时未处理卡片与草稿消失**的问题，并将左侧任务栏会话切换升级为**零子代重排后台定格显影**，彻底消除切入大会话时文字分批上跳的抖动感。

### 新增
- **单卡多题多选同时点亮与跨会话槽位同步（`src/js/30-layout-fixes.js`、`tests/theme-invariants.test.mjs`）**：
  - `getSubCards` / `resolveSubCardInfo` 支持自动剥离最多 5 层单子包裹容器（如 `.wrap > .card`）识别独立子题区块，兼顾选项编号前缀（`1A`/`2B`）、批量全选（`__ALL__`）与自定义输入行（`__CUSTOM__`）；配合按会话持久的 `composerCardSlotsByCid` 与 `reconcileMultiSelectDOM`，即使卡片自身脚本调用 `resetAll()` 清空状态，逐题点击 `1A` → `2A` → `3A` 时所有已选题目的 `✓ 已填入` 徽标均同时保持点亮。

### 优化
- **左侧切会话零子代重排与后台定格显影（`src/css/30-motion-and-indicators.css`、`src/js/30-layout-fixes.js`）**：
  - 移除 `[data-cd-switching="1"]` 下触发整棵会话树重算的 `*` 与 `:not(...)` 通配子代选择器，将原 `200ms` 延迟半透明遮罩改为视口单合成层 `0ms` 后台静默定格（`stepSwitchSettle`）：在后台一次性完成长气泡折叠、虚拟分页追加、内嵌卡片定高与滚动置底，待 `scrollHeight` 稳定后瞬时显影，点击切入即呈最终静止画面。

### 修复
- **Antigravity `2.40.0` 切回会话时未处理卡片消失与草稿丢失（`src/css/00-base-and-settings.css`、`src/js/30-layout-fixes.js`）**：
  - 新增 `stripMarkupNoiseForCardDetect` 与 `isDecisionOrPatrolCardHtml`，在卡片类型识别前剔除 `<script>` / `<style>` 块，修复 `2.40.0` 往 `frame.srcdoc` 注入含 `Ctrl+A` 选区脚本导致多选决策卡被误判为收尾卡、在后台定时巡检（`Waiting for timer`）或零高度挂载瞬间触发永久隐藏的问题；同步移除 `height <= 6` 零盒自毁判断、将哈希账本升级至 `graphite.handledEmbedActions.v2` 自动清理旧版误记记录、兼容 `2.40.0` `.text-base` 失效嵌入选择器、补齐父层 `RESIZE` 高度桥接，并将 Lexical `ed.update` 脏节点更新（`mutateLexicalViaUpdate` + `cardComposerDraftsByCid`）设为主路径以触发宿主原生每会话草稿保存。

## [1.6.16] - 2026-12-12

适配 **Google Antigravity `2.40.0`** 正式版更新：修复 `2.40.0` 新增 `text-box: trim-both cap alphabetic` 导致底部模型选择器与权限胶囊文字上下字头/字尾（如 `i` 顶圆点与 `g`/`p`/`y` 下伸部）被压扁裁切的问题，并同步兼容 `2.40.0` 本地渲染页切换为 `http://127.0.0.1:<port>` 后的 `tools/perf/bench.mjs` 性能巡检。

### 修复
- **Antigravity `2.40.0` 底部模型栏与 `Turbo` 权限胶囊字形上下裁切（`src/css/70-composer-pill-and-home.css`、`tests/theme-invariants.test.mjs`）**：
  - 针对 `2.40.0` 在 `[data-testid="model-selector-trigger-label"]` 与权限按钮上新增的 `supports-[text-box:trim-both_cap_alphabetic]`（将行盒高度压缩至 `8.41px` 并在纵向 `overflow: hidden` 下削平字头与下弯钩），统一重置 `[data-testid="model-selector-trigger"]`、`[data-testid="permissions-selector-trigger"]` 与 `[data-testid="input-box-bottom-toolbar"]` 内部文本节点的 `text-box: normal !important; text-box-trim: none !important; line-height: 16px !important` 并切换为 `overflow-x: clip; overflow-y: visible`，恢复 `22px` 胶囊内 `16px` 整数像素垂直居中与完整字形清晰度。
- **Antigravity `2.40.0` 本地 `http://127.0.0.1` 渲染协议的 `bench.mjs` 兼容（`tools/perf/bench.mjs`）**：
  - 将 `tools/perf/bench.mjs` 的 CDP 页面匹配规则升级为 `/^https?:\/\/127\.0\.0\.1:/`，同时兼容 `<= 2.39.0`（`https://`）与 `2.40.0+`（`http://`）窗口。

## [1.6.15] - 2026-12-11

将 `<agent-embed>` 任务/工单直填升级为**跨卡片多选叠加状态机**（跨卡点击双换行并存、同卡改选原地替换、已选再点取消并复位徽章），补齐 `Turn Wrap-Up` 收尾卡（卡片 C）、`Suggested tasks` 建议任务卡（卡片 B，兼容任意自定义类名并通过 8 位 FNV-1a 哈希账本跨会话切回记忆）及 Antigravity `2.39.0` 历史轮次工单卡（`user-input-step`）的**已办自动 `0px` 收起生命周期**（彻底消除点 `×` 或执行完残留的 `24px` `#121212` 黑条），将卡片 B（`100%` 全宽齐平）与卡片 C（`8px` 圆角按钮、`400` 常规字重追问句、`[Ctrl][↵]` 双独立键帽）升级为 Graphite 中性色阶规范，修复点击「启动」跳新会话首页无发送箭头按钮的问题，并从全局提示词与主题渲染层双向消除底部红色 `Invalid embed:` 报错框。

### 新增
- **多任务卡跨卡多选叠加、同卡改选替换与二次点击取消状态机（`src/js/30-layout-fixes.js`、`tests/theme-invariants.test.mjs`）**：
  - 将 `cd-fill-composer` 与暂停态 `[data-testid="step-plan-item"]` 升级为按卡片/子工单独立槽位跟踪（`__cdCardSlots` + `cd-embed-preclick` + 无损段落读取 `extractLexicalNodeText`）：先点卡 A 再点卡 B 自动以 `\n\n` 叠加保留两张卡的指令；在同一张卡内从 `1A` 改点 `1B` 仅原地替换该卡段落；再次点击同一已选选项自动从输入框移除该卡（清空时调 `clearLexicalComposer`）并通知卡片将徽章复位回初始态（`mode: "toggled-off"`）。
- **零明文隐私 FNV-1a 哈希账本与无固定类名依赖的建议任务行生命周期（`src/js/30-layout-fixes.js`）**：
  - 新增仅存 8 位 FNV-1a 哈希的 `localStorage` 已办账本（`graphite.handledEmbedActions.v1`，零明文指令/客户信息落盘）与结构化任务行识别（`resolveTaskRow` / `data-cd-task-row="1"`）：无论模型生成何种自定义 HTML 类名，点击任一任务的「在此执行」「启动」或 `×` 后该行立即移除并刷新顶栏剩余计数，切换会话重新挂载后已执行任务依然保持隐藏；当剩余任务清零或点击「全部启动」时外层 `[data-testid="agent-embed"]` 立即 `0px` 彻底收起。
- **宿主红色 `Invalid embed:` 报错框自动消除与五语中性胶囊降级（`src/css/00-base-and-settings.css`、`src/js/30-layout-fixes.js`、`src/js/70-tooltip-and-observer.js`、`scripts/lint.mjs`、`prompts/GEMINI*.md`）**：
  - 新增 `syncInvalidEmbeds` 与覆盖 `en` / `zh-CN` / `zh-TW` / `ja` / `ko` 五语种的 `INVALID_EMBED_LABELS` 字典：对收尾/建议/巡检类辅助卡（`wrapup` / `suggested` / `turn-next` / `patrol` 等）或已进入下一轮对话的失效嵌入框当场 `0px`（`[data-cd-invalid-embed-hidden="1"]`）彻底消除；对当前活跃轮次的普通图表组件异常去除刺眼 `#EF4444` 红框红字，降级为 `8px` 圆角紧凑中性胶囊（支持点 `×` 一键收起），并在双语配套提示词中锁死 `file:///` 绝对路径与 `</agent-embed>` 闭合规范。

### 优化
- **`Turn Wrap-Up` 收尾卡（卡片 C）与 `100%` 全宽 `Suggested tasks` 建议卡（卡片 B）中性色阶与几何规范（`src/css/00-base-and-settings.css`、`src/js/30-layout-fixes.js`、`prompts/GEMINI.md`、`prompts/GEMINI.en.md`）**：
  - 将建议任务卡与所有 `<agent-embed>` 宽度锁定为 `100%` 全栏撑满（去除旧版 `480px` 半宽限制，与上下正文及报告卡片左右边缘 `0px` 严丝合缝对齐），强制透明 `html`/`body` 画布与 `1px` 外描边安全边距。
  - 通过 `upgradeTurnWrapUp` 与 `cd-embed-align-v1` 实时规范化收尾小结卡，统一锁定 Graphite 收尾卡几何与色阶参数：`12px` 外圆角、`16px` 内边距、`12px` 行距、`14px/20px` `400` 常规字重次级灰字 `recap` + 右上角 `28×28px` `8px` 圆角 `×` 关闭钮、`14px/20px` `400` 常规字重（禁 `700` 加粗）主色追问句，以及 `28px` 高 **`8px` 圆角** `next-step-chip` 按钮组（禁 `999px` 半圆胶囊；首项 `#EFEFEF` / `#191919` `500` 字重主按钮配 `[Ctrl]` `[↵]` 两个独立 `4px` 圆角线框键帽且无 `+` 号，其余为无边框 `rgba(255,255,255,0.10)` / `rgba(0,0,0,0.055)` `400` 字重次级按钮）。

### 修复
- **点击建议卡「启动」跳新会话首页无发送箭头按钮（`src/js/30-layout-fixes.js`、`src/css/70-composer-pill-and-home.css`）**：
  - 在 `applyTextViaLexicalState` 中通过双步 `parseEditorState` + `setEditorState` 状态迁移（先挂载空段落解除 Lexical 首帧 `prevEditorState.isEmpty()` 监听静默锁，再写入目标文本）触发 React `onChange` 同步挂载 `[data-testid="send-button"]`，配合 `ensureComposerSendReady` 复核与 `[data-cd-has-unrecognized-text="1"]` 语音钮隐藏兜底，确保新会话首页填入后发送箭头立即可点。
- **Antigravity `2.39.0` 历史已办卡片跨轮自动收起与 `24px` `#121212` 残余黑条清除（`src/css/00-base-and-settings.css`、`src/js/30-layout-fixes.js`、`src/js/70-tooltip-and-observer.js`）**：
  - `getFollowingUserTurns` 与 `rootObserver` 完整适配 `2.39.0` 的 `[data-testid="user-input-step"]` 与 `[data-testid="user-message-bubble"]` 用户消息节点，通过 `extractCardIdentityTokens` 精准匹配带 `ID` 的客户 `@handle`、数字 ID 与订单号（自动过滤公共广播频道号防误伤相邻待办工单），并在收起或关闭卡片时连同外层空包裹块一并 `0px` 隐藏（`[data-cd-embed-hidden="1"]` + `[data-cd-embed-wrap-hidden="1"]`），彻底消除 `24px` 深黑底条残留。

## [1.6.14] - 2026-12-10

优化左侧任务栏平面色阶与交互响应（去除 `#3B3B3B` 刺眼灰白反光条与选中跳粗，升级中性平面色阶、`paintFirst` 按压微动分帧秒切与零 `mask-image` `240Hz` 虚拟列表丝滑滚动），取消用户长消息气泡内部纵向滚动条并实现 `> 300px → 200px` 底部渐隐自动折叠（`展开 / 收起`），同时修复首页与空闲态粘贴 `TXT` 卡片无发送按钮、左侧切换项目文件夹文字上飞跳动、`AskUserQuestion` 底部 `Other` 输入栏整行误亮与中间多余麦克风、`@` 代码引用胶囊错位以及 `.md-table-bleed` 宽表格左移裁切问题。

### 新增
- **用户长消息气泡 `300px → 200px` 渐隐自动折叠（`src/css/50-light-theme.css`、`src/css/60-timeline-and-step-plan.css`、`src/js/30-layout-fixes.js`、`scripts/lint.mjs`）**：
  - 彻底移除 `.agy-user-bubble`（`[data-testid="user-message-content"]`）内部的 `360px` 纵向滚动条，改为 `> 300px → max-height: 200px` 底部渐隐遮罩与五语种自适应 `展开 / 收起` 按钮（`.cd-um-fold-btn`，覆盖 `en` / `zh-CN` / `zh-TW` / `ja` / `ko`）；达到 `>= 20` 行或 `>= 900` 字的超长消息通过块级换行感知提取（`extractBlockAwareText`）自动升级为可展开/复制/下载的 `.txt` 文档卡。
- **首页与空闲态粘贴 `TXT` 附件块专属发送按钮（`src/js/30-layout-fixes.js`、`src/js/70-tooltip-and-observer.js`、`src/css/70-composer-pill-and-home.css`）**：
  - 当在项目首页或会话空闲态粘贴长文本生成 `.cd-paste-doc-tile`（`data-cd-has-paste-docs="1"`）且输入框正文为空时，自动隐藏右下角 `[data-testid="voice-start-button"]`（`data-cd-voice-slot`）并挂载 `28×28px` `#C6613F` 陶土橙发送按钮（`.cd-paste-queue-send-btn`）；点击即合并写入全部 `TXT` 文本、同步刷空 `patchLexicalComposer` 防卡顿缓冲（`flushAllPatchedEditors`）并立即触发真实发送。

### 优化
- **左侧任务栏中性平面色阶、`paintFirst` 按压秒切与 `240Hz` 零遮罩滚动引擎（`src/css/00-base-and-settings.css`、`src/css/10-usage-rail.css`、`src/css/30-motion-and-indicators.css`、`src/css/50-light-theme.css`、`src/js/10-graphite-core.js`）**：
  - 彻底消除选中项 `#3B3B3B` 高反差反光条与 `500` 字重跳粗，锁定全程 `400` 字重与 Graphite 中性平面色阶（深色 `#1F1F1F` 底 → `#272727` 悬停 → `#323232` 按压 → `#2D2D2D` 选中 → `#303030` 选中悬停；浅色 `#F2F0EA` → `#EAE6DE` → `#DFDBD0` → `#E5E1D8` → `#E1DDD3`），并通过 `@layer theme` / `@layer base` 同步 `--row-bg: var(--cd-row-fill)` 消除选中行右侧状态点灰圈断层。
  - 点击交互采用 `paintFirst` 分帧调度：`pointerdown` 瞬间触发按压底色反馈（`data-cd-pressing`）并收起旧会话焦点，`pointerup` 第 1 帧优先锁定新选中态绘制，第 2 帧异步触发 React 路由跳转，且仅当大会话切换耗时超过 `200ms` 时才渐入 `120ms` 轻雾过渡（`opacity: 0.45`）。
  - 保持侧栏 `0` `mask-image` 离屏 GPU 遮罩纹理与 `0` 自定义曲率光栅路径：标题尾部采用跟随 `--cd-row-fill` 的纯不透明 `24px` `span.truncate::after` 背景渐变渐隐，会话行维持 `34px`/`35px` 锁死 TanStack Virtual `estimateSize`，并移除 `[data-testid="overlay-scrollbar-thumb"]` 上的 `transform` 过渡延迟，实现滚动条滑块 `0ms` 瞬时跟手（120 行连续下滑实测单步仅 `0.40–0.98ms`）。

### 修复
- **左侧切换项目文件夹零跳动与首页问候语首帧锁死（`src/css/00-base-and-settings.css`、`src/css/50-light-theme.css`、`src/css/70-composer-pill-and-home.css`、`src/js/70-tooltip-and-observer.js`）**：
  - 清理旧版残留的 `32px` 左对齐与 `cd-rise`（`translateY(10px)` 上飞动画）冲突规则，使 `[data-testid="home-greeting"]` 从挂载第 0 帧起直接锁死 `28px` 居中与 `animation: none`（首帧→次帧位移 `0px`）；同时将 `[data-project-card="true"]` 外部虚拟槽位锁定为 `37px`（`4 + 32 + 1`）并固定 `58px` 右内边距，彻底消除展开/悬停时的列表回跳与文字挤压。
- **`AskUserQuestion` 提问卡片底部 `Other` 输入栏独立高亮与去多余麦克风（`src/css/60-timeline-and-step-plan.css`）**：
  - 将 `:hover` 与 `:focus-within` 高亮严格收拢至左侧 `[data-cd-ask-writein-row="1"]` 胶囊，悬停或点击右侧 `Submit ↵` / `Skip` 时底栏保持 100% 透明不误亮；将文本框容器选择器收窄为 `> [data-testid="ask-question-writein-shortcut-badge"] + div`，并彻底隐藏 `Other` 输入框内部多余的原生 `[data-testid="ask-question-writein-mic"]` 听写图标。
- **`@` 代码引用胶囊对齐与 `.md-table-bleed` 宽表格左移裁切修复（`src/css/40-typography-and-markdown.css`、`src/css/70-composer-pill-and-home.css`、`src/css/80-titlebar-and-calibration.css`）**：
  - 补齐输入框与消息气泡内 `@` 代码/文件引用 `.inline-pill` 胶囊样式（`22px` 高、`#3E3E3E` / `#F2EFE9` 底色与 `14px` `<>` 图标垂直居中），并重置 Antigravity `2.39.0` `.md-table-bleed` 的 `margin-left: 50%; transform: translateX(-50%)` 偏移，防止宽表格左侧被裁切。

## [1.6.13] - 2026-12-10

修复 Antigravity `2.39.0` 下 Markdown 表格右上角 `⋮` 菜单按钮压住最右列表头及末列文字右半边被渐隐裁切的问题，将实时任务执行步骤面板（`[data-testid="step-plan"]`）升级为无顶栏、无 `×` 关闭钮、纯中性石墨/冷白色阶与暂停态未完成项 `0ms` 单击直填），并将 `cd-fill-composer` 桥接协议升级为三模式（`prefill` 直填 / `send` 当前会话直发 / `new-conversation` 新开会话直填）与智能候选前缀替换（`candidates`）。

### 新增
- **三模式 `cd-fill-composer` 桥接引擎与智能前缀替换（`src/js/30-layout-fixes.js`、`src/js/70-tooltip-and-observer.js`、`scripts/lint.mjs`、`tests/theme-invariants.test.mjs`）**：
  - `onEmbedFillMessage` 新增 `computeSmartFillText`（智能候选前缀替换逻辑：切换选项时自动替换旧前缀并完整保留用户手写补充备注），并在原有 `prefill`（`0ms` 直填草稿）基础上新增 `mode: "send"`（当前窗格 `0ms` 直填并触发发送）与 `mode: "new-conversation"`（`startInNewConversation` 自动新开会话并将任务指令填入新会话输入框）。
  - 为暂停待续的 `[data-testid="step-plan"]` 未完成步骤行补齐 `0ms` 点击直填（`onStepPlanItemClick` 及覆盖 `en` / `zh-CN` / `zh-TW` / `ja` / `ko` 五语种的 `STEP_PLAN_LABELS` 字典，纳入 `scripts/lint.mjs` 静态门禁；`Ctrl`/`Cmd+单击` 直接发送执行）。
- **双语配套提示词同步 Graphite 三类任务面板规范（`prompts/GEMINI.md`、`prompts/GEMINI.en.md`）**：
  - 完整对齐无 `×` 执行步骤面板（卡片 A）、`480px` 透明画布底 `1px` 细框 `Suggested tasks` 建议任务卡（`在此执行` + `#EFEFEF` / `#191919` 纯中性 `启动 | ▾` 双段连体按钮，卡片 B）、以及透明画布底 `1px` 内描边 `Turn Wrap-Up` 收尾小结卡（`28px` 无边框 `rgba(255,255,255,0.14)` 次级胶囊按钮与透明底线框 `Ctrl+↵` 键帽，卡片 C）。

### 优化
- **执行步骤面板无顶栏无叉号纯净列表设计（`src/css/60-timeline-and-step-plan.css`、`src/js/30-layout-fixes.js`）**：
  - 锁定 `[data-testid="step-plan"]` 为无顶栏、无 `×` 号的 `12px` 圆角（`rounded-card`）扁平列表（深色 `#202020` / 浅色 `#F4F3EE`，`box-shadow: none`）：已完成项采用 `CheckCircleFilled` 灰圆对勾 + `1px` 细删除线（`:hover` 悬停取消删除线方便阅读），执行中项采用 `#EDEDED` / `#191919` 纯白转圈 + `400` 常规字重，运行期（`data-cd-sp-running="1"`）后续待执行项采用点状虚线圆 `Placeholder` + `0.57` 次级中性灰字；阶段停下尚余未完成项时（`data-cd-sp-running="0"`）转为 `#EDEDED` / `#191919` 主色亮字，悬停右侧浮现无边框胶囊 `+ 填入对话框`。

### 修复
- **Antigravity `2.39.0` Markdown 表格右上角 `⋮` 按钮重叠与末列裁切修复（`src/css/40-typography-and-markdown.css`、`src/css/80-titlebar-and-calibration.css`）**：
  - 消除 `2.39.0` 新增外层 `.md-table-host > .sticky`（`-mb-8`）悬浮菜单栏与内层 `.md-table-scroll` 外边距的顶撞偏移，清除桌面端导致末列汉字右半边发虚被切的 `24px` 渐隐 `mask-image`（同时保护整表 Windows 1080p DirectWrite ClearType 清晰度），统一单元格留白为 `py-2 pr-4`（`8px 16px 8px 0`），并在 `.md-table-host` 末列预留 `36px` 专属右侧停靠区、将 `[data-testid="markdown-table-menu"]`（`24×24px`、`6px` 圆角实心按钮）垂直居中对齐表头（实测与最右表头文字保持 `+8px` 净间距、零重叠零溢出）。

## [1.6.12] - 2026-12-09

新增支持分屏隔离的 `<agent-embed>` 内嵌组件 → 底部 Lexical 输入框一键直填 `postMessage` 桥接协议（`cd-fill-composer` / `cd-fill-composer-ack`），让非阻塞定时巡检等 `generative_ui` 交互卡片点击一次即可将指令直接填入当前会话输入框并聚焦光标（免手动复制粘贴），并同步加固双语配套提示词的 `generative_ui` CSP 安全样式与直填规范。

### 新增
- **`<agent-embed>` 内嵌组件一键直填底部输入框桥接（`src/js/30-layout-fixes.js`、`tests/theme-invariants.test.mjs`）**：
  - 新增 `onEmbedFillMessage`、`resolveEmbedFrame`、`resolveTargetLexicalForEmbed` 与 `fillPlainTextIntoLexical`（并在 `onClean` 中完整注销热重载监听）：严格校验消息来源 `ev.source` 必须归属当前窗口会话或 Artifact 面板内的受控 `<iframe>`，自动定位所属 `[data-testid="conversation-view"]` 的底部 Lexical 输入框（多栏分屏互不串窗），将单行或多行文本 `0ms` 直接写入编辑器草稿（默认 `replace: true` 改选重填自动覆盖不堆叠，绝不越权自动发送），聚焦光标至末尾并回传 `{ type: "cd-fill-composer-ack", ok: true, id }` 供组件即时反馈（未启用主题时组件可无缝回退剪贴板复制）。
- **双语配套提示词 `generative_ui` CSP 防破版与直填协议同步（`prompts/GEMINI.md`、`prompts/GEMINI.en.md`）**：
  - 明确 `generative_ui` 仅允许使用官方白名单 `gstatic` Tailwind 或自包含 `<style>` CSS（杜绝外部 CDN 被 CSP 拦截导致布局崩坏），普通拍板统一走原生 `ask_question`，常驻定时任务非阻塞组件统一接入 `cd-fill-composer` 一键直填协议。

## [1.6.11] - 2026-12-09

将交互式提问点选卡片（`[data-testid="interaction-takeover-card"]`）升级为 Graphite 单层浮层结构（`16px` 圆角单层浮层、`28×28px` 中性 `bg-alpha-2` 数字键帽、`44px` 行高与 `0.5px` 缩进细分割线、悬停右侧 `↵` 回车微标、以及带原版铅笔图标的单行紧凑自由输入底栏），并加固中英双语配套提示词以彻底杜绝轻量模型「只写引导语却漏调 `ask_question` 工具」的断尾问题。

### 优化
- **提问选择卡片单层浮层与中性键帽优化（`src/css/60-timeline-and-step-plan.css`、`src/js/30-layout-fixes.js`、`tests/theme-invariants.test.mjs`）**：
  - 外层卡片升级为 `16px` 圆角（深色 `#303030` / 浅色 `#FFFFFF`）与 `8px 6px 6px` 紧凑内边距，清理内嵌包装层多余间距（`data-cd-ask-head-wrap` / `data-cd-ask-body` / `data-cd-ask-list`），问题标题升级为 `15px / 500` 自然字重并与下方键帽左边缘严丝合缝锁定在 `16px` 轴线。
  - 彻底移除选中项刺眼的橙色数字方块，升级为 `28×28px`（`8px` 圆角）中性键帽（常态 `bg-alpha-1`，悬停/选中统一为中性 `bg-alpha-2` 高亮）；底部自由输入行左侧数字徽标升级为 `Edit` 铅笔矢量图标。
  - 选项行高对齐至 `min-height: 44px`，相邻行间加入 `12px` 缩进 `0.5px` 细分割线（`data-cd-ask-opt-item`，悬停/聚焦/选中时自动消隐，全程 `0` `:has()` 选择器），单选项悬停时右侧浮现 `↵` 回车微标；单选模式下 `[data-cd-ask-bottom="1"]` 恢复单行水平内联，将 `Skip` 与陶土色紧凑 `Submit ↵` 直接收进自由输入行右侧，整卡高度立减 `42px`。

### 修复
- **配套全局提示词 `ask_question` 真卡片硬绑定防断尾加固（`prompts/GEMINI.md`、`prompts/GEMINI.en.md`）**：
  - 增补真卡片工具绑定规范：凡遇风险/安全提醒按停确认、方案分歧拍板、浏览器登录验证接力或阶段下一步预判，必须在当轮真正发出 `ask_question` 工具调用；严禁在正文末尾画 `---` 分割线或写“接下来怎么处理？可以直接点选：”等悬空冒号引导句，杜绝 `Medium` / `Flash` 档模型写完冒号误结束回合而漏出卡片。

## [1.6.10] - 2026-12-09

修复跨版本双层/三层流光 DOM 结构及中文汉化环境下「已思考 4s」等思考状态行被 `25%` 宽度压缩成单字竖排的问题，补齐 Antigravity `2.39.0` 新版思考折叠触发器 `thinking-collapsible-trigger` 全链路兼容，并将各状态行图标与文字间距统一对齐为 `7px`。

### 修复
- **跨版本双层/三层流光 `.animate-shimmer-text` 单字竖排挤压修复（`src/css/30-motion-and-indicators.css`、`tests/theme-invariants.test.mjs`）**：
  - 将原先依赖 `.animate-shimmer-text > .shimmer-text-mask > .shimmer-text-track > .shimmer-text-content` 直系三层子选择器的流光规则统一升级为后代选择器（`.animate-shimmer-text .shimmer-text-mask`、`.animate-shimmer-text .shimmer-text-track`、`.animate-shimmer-text .shimmer-text-content`），并在外层 `.animate-shimmer-text` 直接锁定 `white-space: nowrap !important`。彻底消除无 `.shimmer-text-track` 中间层的双层流光 DOM 因外层 `400%` 遮罩被 `display: contents` 展开而内层回退原生 `max-width: 25%` 导致的 `15px` 单字列竖排折行问题。
- **Antigravity `2.39.0` 新版思考折叠行 `thinking-collapsible-trigger` 全量对齐与 `7px` 恒定图标间距（`src/css/30-motion-and-indicators.css`、`60-timeline-and-step-plan.css`、`src/js/10-graphite-core.js`、`30-layout-fixes.js`、`60-status-stages.js`、`70-tooltip-and-observer.js`）**：
  - 在运行态/完成态字号色阶、`0ms` `pointerdown` 瞬时展开、展开态左侧竖向引导线（`data-cd-exp-rail="1"`）、`MutationObserver` 状态监听及 `WorkingMark` 思考态归类中完整补齐 `[data-testid="thinking-collapsible-trigger"]`，并在 `LEAD_*_RE` 中支持 `正在` / `已` 等中文状态前缀直配。
  - 消除 `.gap-1`（`4px`）与 `.gap-1.5`（`6px`）弹性状态行内 `.cd-dot-ind` 的双倍右边距叠加，统一校准为 `3px + 4px = 7px` 与 `1px + 6px = 7px`，确保全状态行图标与文字间距恒定 `7px` 零跳动。

## [1.6.9] - 2026-12-08

完整适配 **Google Antigravity `2.39.0`** 官方更新（重构后的侧栏项目头、单行底栏 `input-box-bottom-toolbar`、覆盖自定义 DOM 三键与 Windows 原生 `titleBarOverlay` 的三档右上角按钮防遮挡、以及安装后默认自动关闭不兼容的官方冬季飘雪/冰霜动画），上线双缓冲 25 张雪碧图多状态机引擎与文字 `0.00px` 零位移 `3.2s` 余弦羽化柔和左→右流光，并补齐单层 `#303030` / `#FFFFFF` `AskUserQuestion` 交互选择卡片、左侧导航圆点防回拉、切会话零跳动与后台未聚焦窗口延时省电。

### 新增
- **Antigravity `2.39.0` 官方更新全量兼容 + 默认自动关闭官方下雪动画（`src/css/00-base-and-settings.css`、`50-light-theme.css`、`70-composer-pill-and-home.css`、`80-titlebar-and-calibration.css`、`src/js/00-bus.js`、`30-layout-fixes.js`、`scripts/install.mjs`、`scripts/uninstall.mjs`）**：
  - 适配 `2.39.0` 侧栏 `project-header-container` 新结构（恢复工作区文件夹图标与自动化角标，改为悬停时才预留右侧 `58px` 操作位以彻底消除常态 `+v` 箭头撞字与 `49px` 空隙，适配 `sidecar-workspace-overlay` 与左上 `app-logo-menu-trigger`，统一 `--shell` / `--shell-canvas` 为 `#191919` / `#FAF9F5` 并修正 `--font-weight-medium: 500`），将新版 `input-box-bottom-toolbar` 收敛为单行外置底栏（覆盖会话页与 NUX 首页），并兼容 `conversation-navigator-group-card`。
  - 安装或一键升级主题后**默认自动关闭**官方冬季飘雪与输入框四角冰霜动画（`jetski.seasonalTouches.enabled = "false"`）：同时覆盖 `scripts/install.mjs` 冷态写入 `app_storage.json`（Win/macOS/Linux）与运行态 `window.nativeStorage.updateItems` 热重载同步（无需重启即刻卸载 `60fps` 飘雪画布；保留用户后续在设置中手动重开的选择，`uninstall.mjs` 无损还原，并在样式层隔离 `[data-testid^="holiday-"]` 防止冰霜层破坏输入框圆角）。
- **双缓冲 25 张雪碧图多状态机引擎 + 零位移柔和左→右流光（`src/js/60-status-stages.js`、`src/css/30-motion-and-indicators.css`、`50-light-theme.css`）**：
  - `.cd-dot-ind` 升级为双驻留纹理层（`slot="a"` / `slot="b"` 提前预热）25 张 `30fps` WebP 多状态机（`grow` + 8 类语义状态 `think` / `read` / `search` / `code` / `write` / `compose` / `blocked` / `default` 的 `in / loop / out`），支持 `33.33ms` VSync 帧网格相位锁定、原生接缝帧/自然周期末帧/20 帧 `300ms` 交叉淡入收尾、`500ms` 跨步骤毫秒级无缝续播与扩展中英文动词归类。
  - 废除易受后台暂停影响的双层反向 `transform`，将 `.shimmer-text-mask` 与 `.shimmer-text-track` 锁定为 `display: contents; transform: none`（实测文字水平漂移恒为 `0.00px`），改用 `3.2s` 7 段余弦羽化暖银左→右柔和渐变扫光（`cd-shimmer-ltr-soft`，`cubic-bezier(0.38, 0.04, 0.28, 0.96)`），并消除 `:first-child` 变化引发的图标闪烁与底部重复 `Thinking` 占位行。
- **单层 `#303030` / `#FFFFFF` `AskUserQuestion` 交互选择卡片与配套提示词升级（`src/css/70-composer-pill-and-home.css`、`src/js/30-layout-fixes.js`、`prompts/GEMINI.md`、`prompts/GEMINI.en.md`）**：
  - 将 `[data-testid="interaction-takeover-card"]` 重塑为单层 `#303030`（深色）/ `#FFFFFF`（浅色）`16px` 圆角交互卡片（内部选项去框透明、底部自由输入行与操作按钮对齐）；同步升级可选中英双语 `GEMINI.md` 提示词，支持浏览器遇登录/验证时弹出一键继续卡片以及阶段收尾智能预判下一步卡片。

### 修复
- **三档跨平台右上角窗口三按钮与工具栏防遮挡（`src/js/00-bus.js`、`src/css/80-titlebar-and-calibration.css`）**：
  - 精准区分 `2.39.0` 原生 `window-controls-reserve`（`data-cd-win-controls="native"`，消除重复叠加的 `104px` 多余空隙并将 `custom-window-controls` 提至 `z-index: 100000`）、无原生预留的自定义三键（`104px`）、以及 Windows/Linux 原生 Electron `titleBarOverlay` 模式（自动按缩放比预留 `--cd-win-reserve: 144px` 并调用 `electronNative.setTitleBarOverlay` 同步 `#191919` / `#FAF9F5` 底色，彻底解决部分用户右上角操作按钮被系统 `— ❐ ×` 遮挡的问题）。
- **左侧消息导航圆点点击回拉到底部、切会话闪烁乱跳、侧栏悬停预览卡裁角与多窗口 GPU 减负（`src/js/10-graphite-core.js`、`30-layout-fixes.js`、`70-tooltip-and-observer.js`、`80-new-divider.js`、`src/css/00-base-and-settings.css`、`30-motion-and-indicators.css`、`60-timeline-and-step-plan.css`）**：
  - 点击左侧消息圆点跳转历史轮次后自动脱离底部跟随（`_cdNavDetached` + `1400ms` 程序化回滚拦截 + 目标消息高亮提示），会话切换期启用 `data-cd-hydrating` / `data-cd-switching` 与 `overflow-anchor: none` 消除内容跳动，修复侧栏悬停预览小卡片圆角裁切（`border-radius: 12px; overflow: hidden`），并新增后台未聚焦窗口 `12s` 延迟停帧省电与聊天图片 `decoding="async"` 异步解码（全套 `38/38` 项单测全绿）。

## [1.6.8] - 2026-12-08

将上下文与额度入口统一收敛为顶栏动态进度圆环（右侧大面板默认折叠），将官方模型额度（`Usage` / `模型额度`）锚定在右侧面板最底部并全套改用 `4px` 横向细进度条，上线左侧会话与折叠行 `0ms` `pointerdown` 瞬时响应及深浅双色微立体键帽/气泡质感，修复回到底部 `↓` 箭头按压跳动，并消除长对话 JS 热路径与内存 GC 暗耗。

### 新增
- **顶栏动态进度圆环入口 + 右侧面板最底部横向官方模型额度条（`src/js/20-usage-rail.js`、`src/css/10-usage-rail.css`、`70-composer-pill-and-home.css`、`80-titlebar-and-calibration.css`）**：
  - 将顶栏 `Toggle Overview Panel` 左侧的 `.cd-rail-btn` 升级为实时上下文动态进度圆环（常态 / `>=75%` 琥珀预警 / `>=90%` 红色告急），隐藏输入框右下角重复圆圈并让 `Turbo` 贴齐右缘；右侧大面板升级为默认折叠（`cd.rail.open.v2`），折叠态下零面板 DOM 渲染、零额度请求。
  - 无缝桥接客户端官方模型额度数据（`Gemini Models` 与 `Claude and GPT models` 的每周、`5h`、每日剩余百分比与重置倒计时，仅在展开面板且缓存超 `45s` 时按需刷新），将其锚定在右侧面板最底部（默认展开），彻底移除内部小圆圈，统一采用与上方 `Context` 一致的 `4px` 横向细进度条（充足绿 / 预警琥珀 / 告急红 / 禁用灰四态），完整覆盖 5 语种（每语种扩充至 `61` 词条）。
- **`0ms` `pointerdown` 瞬时切换与深浅双色微立体材质升级（`src/js/10-graphite-core.js`、`70-tooltip-and-observer.js`、`src/css/00-base-and-settings.css`、`40-typography-and-markdown.css`、`50-light-theme.css`）**：
  - 左侧栏会话切换与对话内工具/思考折叠行改为左键按下（`pointerdown` `0ms`）即刻响应，按下瞬间新行乐观锁定选中态（`data-cd-opt-sel`）、旧行同步熄灭（`data-cd-opt-desel`），并在 React 提交 `data-selected` 当帧由 `MutationObserver` 即时对账清零，彻底消除松手后的掉色闪烁（完整保留右键菜单、`Ctrl`/`Cmd+点击` 分屏、悬浮操作按钮与双击重命名）。
  - 剥离 `conversation-view`、`autoscroll-viewport` 与顶栏工具条上的 `500ms` 布局慢滑过渡；左侧选中项升至 `500` 字重并补齐微立体键帽顶光（深色 `#2E2E2D` + 顶部内高光，浅色 `#FFFFFF` 浮起白卡 + 细描边微阴影），已发送用户消息气泡 `.agy-user-bubble` 同步补齐 `1px` 顶部微高光与内收边，侧栏与右侧面板边界收敛为低对比度光学细线。

### 修复
- **上滑后点击「回到底部 `↓`」圆形按钮向右跳动 `+16px`（`src/css/00-base-and-settings.css`、`40-typography-and-markdown.css`）**：
  - 将原先覆盖官方 `transform: translate(-50%, 0)` 居中的 `:active { transform: scale(0.97) }` 改为独立 CSS `scale: 0.94` + `transform-origin: 0% 50%`，实测按压全程水平与垂直中心偏移 `0.00px`。
- **长对话 JS 热路径/内存 GC 暗耗与低配电脑合成层减负（`src/js/20-usage-rail.js`、`30-layout-fixes.js`、`50-focus-modality.js`、`70-tooltip-and-observer.js`、`80-new-divider.js`、`src/css/10-usage-rail.css`、`30-motion-and-indicators.css`）**：
  - `80-new-divider.js` 改用 `TreeWalker` 定长首文本采样（`headNormText`，读够 `32/40` 字符即停）与在看会话尾部合并快照（`652 KB` 36 轮重度会话连续 50 次跳步耗时由 `38.9ms` 降至 `0.4ms`，临时字符串分配削减 `99.5%`）；`30-layout-fixes.js` 对历史用户消息新增 `O(1)` 节点签名跳过（`0` 次重复 `.textContent` 全文拼接）并去重同微任务 `tagComposers`；`70-tooltip-and-observer.js` 将单条变更最多 6 次 `.closest()` 合并为单次位掩码判定（`classifyTargetZone`）与批次指针缓存；`20-usage-rail.js` 在右侧面板折叠态下跳过 `<template>` HTML 解析（`readFoldedCtxPct`）。
  - 对隐藏的 `overlay-scrollbar` 启用 `contain: layout style paint`、折叠态关闭 `.cd-dot.cd-live` 后台脉冲、去除输入框聚焦 `box-shadow` CPU 光栅化过渡，并修复 `prefers-reduced-motion: reduce` 下转圈 `scale(0.5)` 尺寸，同时 100% 保持所有可见转圈与流光字在窗口失焦时流畅运转不冻结。

## [1.6.7] - 2026-12-08

新增「输入框粘贴大段文字当场转为左上角方形 `TXT` 文档卡片」（输入框 `0` 行撑高、`0ms` 卡顿，支持空框直接发送或下方补充打字无损合并发送），并将 Lexical `_listeners.update` 监听器加速扩展适配至 `Map` 注册表结构。

### 新增
- **输入框粘贴大段文字即转方形 `TXT` 文档卡片（`src/js/30-layout-fixes.js`、`src/css/70-composer-pill-and-home.css`、`scripts/lint.mjs`）**：
  - 在捕获阶段拦截发往输入框的大段纯文本粘贴（`>= 1,200` 字符或 `>= 28` 行），不再将成百上千行文字塞入 Lexical DOM 撑高输入框，而是直接在输入框顶部附件区生成 `120×104px`（圆角 `12px`）深浅双色 `.cd-paste-doc-tile` 方形文档卡片（左上 `TXT` 徽标、右上行数提示与悬停 `×` 移除圆钮、中下方 3 行核心文字摘要）；普通短文本与截图/文件粘贴原样放行，下方单行输入框与原生占位符完好保留。
  - 支持连续粘贴多份长文横向并排、跨会话（`data-cascade-id` / `home`）未发卡片独立隔离记忆，以及点击卡片弹出全文预览窗（配齐 5 语种 **「放回输入框编辑」「复制」「下载 .txt」「关闭」** 与 `Esc` 快捷键）。
  - 输入框未额外打字时自动点亮橙色发送按钮（Agent 运行态下同步在红色停止键旁提供 `28×28px` 陶土色快捷排队发送键）；按回车（通过 `aria-controls` 智能避让 `@`/`/` 自动补全菜单）或点击发送时，在 `0.1ms` 内通过单节点 `discrete: true` 无损合并全部卡片原文与用户补充输入（含 `@` 引用胶囊），发送后在对话流无缝呈现为 `.txt` 文档卡片。

### 修复
- **适配 `Map` 结构的 Lexical `_listeners.update` 监听器无损加速（`src/js/30-layout-fixes.js`）**：将 `patchLexicalComposer()` 与热重载还原逻辑 `restorePatchedUpd()` 同时兼容 `Map` 与 `Set` 两种 `_listeners.update` 容器，确保真实客户端实例下选区移动短路与长草稿合并防抖 100% 满血生效。

## [1.6.6] - 2026-12-08

消除输入框粘贴/输入数千行长文本后的打字与光标移动卡顿，并支持将已发送的大段用户文字（`>= 1,200` 字符或 `>= 28` 行）自动折叠渲染为深浅双色 `.txt` 文档卡片（配齐 5 语种「展开全文 / 收起」「复制」「下载 .txt」交互）。

### 新增
- **已发送大段文字自动折叠为 `.txt` 文档卡片（`src/js/30-layout-fixes.js`、`70-tooltip-and-observer.js`、`src/css/60-timeline-and-step-plan.css`、`scripts/lint.mjs`）**：
  - 当已发送的用户消息（`[data-testid="user-message-content"]`）达到 `1,200` 字符或 `28` 行阈值时，在挂载首帧微任务内自动折叠为 `.cd-txt-doc-card` 文档卡片：自动提取首行有效文本生成 `<标题>.txt` 文件名，精确计算行数与 UTF-8 体积（`TXT · {lines} 行 · {size}`），展示双行等宽清爽预览，并配齐 **「展开全文 / 收起」「复制（带即时绿勾已复制反馈）」「下载 .txt」** 三项操作（完整覆盖 `en` / `zh-CN` / `zh-TW` / `ja` / `ko` 五语种并纳入 `scripts/lint.mjs` 静态门禁）。
  - 折叠态通过 `display: none` 将成百上千行长文本节点移出聊天滚动区的排版与绘制树（`1,520` 行消息实测排版高度由 `100,276px` 降至 `147px`，收敛 **`99.85%`**），彻底消除长文发送后拖慢会话滚动与流式输出的卡顿；同时后端模型接收全文、原生悬浮编辑/复制/分叉完全无损，点击「展开全文」即可在卡片下方开启 `340px` 限高独立滚动窗查看或框选引用，窄屏自适应（`min(392px, calc(100vw - 64px))`）直达 `375px` 零横向溢出。

### 修复
- **输入框粘贴/输入超长文本后打字与移动光标掉帧卡顿（`src/js/30-layout-fixes.js`、`src/css/70-composer-pill-and-home.css`）**：
  - 对 Lexical `_listeners.update` 实施幂等无损包装（兼容 React 插件 `Set.prototype.add`/`delete` 注销与 `onClean` 热重载字节级还原）：在纯光标/选区移动（`dirtyElements.size === 0 && dirtyLeaves.size === 0`）时直接短路 `history-merge` 全量文本拼接、`input-draft-sync` `toJSON()` 与旧版 `/recipe` AST 扫描；在长文连续输入期自动将 `input-draft-sync`（`700ms`）与无胶囊节点的 `/recipe` 序列化（`600ms`）合并防抖，并在 `focusout`、`visibilitychange`、`pagehide` 及清空发送瞬间立即同步刷盘防丢（`800` 行 / `7.5` 万字输入实测耗时由 `12.6ms` 降至 **`2.9ms`**，提速 **`77%`**）。
  - 清除 `[data-cd-comp-lex="1"]` 内部嵌套包裹层的 `transition-all` 布局过渡，并为 `[data-lexical-editor="true"]` 开启 `contain: layout style`，将多段落重排严格封闭在输入框滚动容器内部。

## [1.6.5] - 2026-12-08

升级中英双语可选配套全局提示词（`prompts/GEMINI.md` 与 `prompts/GEMINI.en.md`），新增「Antigravity 官方技能与原生工具全自动智能调度」与未来新增技能动态识别机制。

### 新增
- **双语配套全局提示词新增全自动官方技能与原生工具智能调度（`prompts/GEMINI.md`、`prompts/GEMINI.en.md`）**：
  - 在中文与英文可选全局规则（`--with-prompt` / `--with-prompt --prompt-lang en`）中同步新增第 4 节「Antigravity 官方技能与原生工具全自动智能调度」（*Autonomous Official Skill & Native Tool Orchestration*）。
  - 内置**动态发现优先原则**（自动扫描每轮会话注入的最新 `<skills>`、子代理与 MCP 工具，官方后续更新或新装插件技能自动读取 `SKILL.md` 生效，不局限于静态旧清单）与 **14 类任务复杂度全自动调度矩阵**（无需用户手切 `/` 命令，按难度自主调度 `ask_question`、`implementation_plan.md`、`research` / `image-generator` / `self` 子代理、`run_workflow` 多代理并发流水线、多轮独立挑刺复验、`generative_ui`、Chrome DevTools 专项调试、`schedule`、`automation` 与 `search_marketplace`，同时对 1–2 步小活保持零空转克制）。
- **双语提示词对齐与隐私纯净度自动化单测（`tests/theme-invariants.test.mjs`）**：新增单文件 `< 24,000` 字节预算、中英双语第 4 节核心条款对齐及零个人/站点敏感信息校验（全仓单测扩充至 **30 项**）。

## [1.6.4] - 2026-12-08

修复右上角辅助面板标签栏（终端、浏览器、Diff 等 `[data-side-panel-strip]`）与悬浮窗口控制按钮（最大化面板、侧栏开关及最小化/最大化/关闭三键）文字和图标重叠的问题，并将左右分栏顶栏统一为连续贯通的 `43px` 齐平底边。

### 修复
- **右上角辅助面板标签栏与悬浮窗口控制簇重叠及 `40px / 43px` 底线错位（`src/css/80-titlebar-and-calibration.css`）**：
  - 在 Windows/Linux 单行 `43px` 合并顶栏（`data-cd-win-controls="1"`）下，上游 `[data-side-panel-strip]` 默认仍为 `height: 40px` 与 `pr-20`（仅预留 `80px`），比右上角悬浮的「最大化面板 + 切换侧面板」（`right: 104px`）及 `100px` 窗口控制三键（合计 `172px+`）少了 `92px+`，导致终端等标签文字和 `+` 新建标签按钮直接撞入悬浮图标下方，且左右顶栏底边出现 `3px` 断层。
  - 为 `.agy-inset-shell [data-side-panel-strip]` 接入基于实时 `--right-cluster-width` 的动态右侧安全留白 `calc(max(72px, var(--right-cluster-width, 76px)) + 104px)`（macOS 同步支持 `max(80px, var(--right-cluster-width, 80px))`，底部抽屉弹窗保持 `8px`），将 `[data-testid="side-panel-drag-spacer"]` 最小宽度收敛为 `0`、隐藏异色渐变条 `[data-testid="right-cluster-fade"]`，并将 `[data-side-panel-strip]` 统一为 `43px` 高度（同步 `--strip-row-height` / `--titlebar-row-height` / `--sash-line-top: 43px`）与 `#FAF9F6` / `#191919` 表面、`1px` `#E5E1D8` / `#353535` 通栏底线及标签/按钮 `no-drag` 交互保护。

## [1.6.3] - 2026-12-08

修复会话输入框多行展开时左侧 `+` 号按钮下沉至左下角的问题，实现单行、多行、长文滚动与带图附件全状态下垂直与水平双向恒久居中（`100%–200%` 缩放比例下中轴偏差 `0.00px`）。

### 修复
- **会话输入框多行输入时左侧 `+` 号沉底、未垂直居中（`src/css/70-composer-pill-and-home.css`、`80-titlebar-and-calibration.css`）**：
  - 移除原先仅针对 `43px` 单行高度推算的 `align-self: end` + `margin: 0 0 7px 9px`（一旦输入换行拉高输入框，`+` 号即被钉死在左下角），改为原生网格居中 `align-self: center !important; margin: 0 0 0 10px !important; top: auto !important; bottom: auto !important; line-height: 0 !important;`，并锁定内部 `16×16px` `<svg>` 为 `display: block; margin: 0`。
  - 使 `28×28px` 的 `+` 号按钮在水平方向精准落于 `0..48px` 左栏正中轴（`10..38px`，`cx = 24.0px`），垂直方向在 `1` 行（`43px`）、`5` 行（`135px`）、`14+` 行滚动（`306px`）及顶部带图片缩略图等所有状态下始终恒久居中于输入区中轴（`|addCy - row2Cy| = 0.00px`），同时保持新建会话首页双层大卡片底部工具栏布局不变。

## [1.6.2] - 2026-12-08

修复浅色模式多行输入时外层编辑包裹盒纯白底色盖断胶囊 `1px` 底边框并外露的问题，同时完整保留 Windows ClearType 亚像素清晰度。

### 修复
- **浅色输入框白底盖过胶囊 `1px` 底边框并在高分屏缩放下外露（`src/css/50-light-theme.css`、`70-composer-pill-and-home.css`）**：
  - 清除 `50-light-theme.css` 中遗留的 `.surface-composer .rounded-lg` / `.rounded-md` / `.overflow-y-auto` 宽泛纯白背景规则（该规则将铺满整行高度 `0..H` 且位于 `z-index: 1` 的 `[data-cd-comp-lex="1"]` 外层盒涂成纯白，盖掉了底层 `::before` 的 `1px` 灰边框并在分数倍缩放下露出 `8px` 圆角白边）。
  - 在对话页与新建页将外层 `.rounded-lg`、中间嵌套层及附件条背景显式锁定为 `transparent`，仅保留内层 `[data-lexical-editor="true"]` 实色底并严格上下内缩 `3px`（距 `1px` 边框恒留 `2px` 余量，100%–200% 缩放零越界且不损失 ClearType 清晰度）。

## [1.6.1] - 2026-12-08

修复窗格拉窄后浮动输入框贴边越界（任意窄宽恒定保留 `16px / 16px` 对称安全边距），并修复输入框粘贴/拖入图片缩略图左侧留空过大问题（跨满首行 `12px` 左对齐正对下方 `+` 号）。

### 修复
- **窗格拉窄后浮动输入框左右贴边/越界（`src/css/80-titlebar-and-calibration.css`、`70-composer-pill-and-home.css`）**：
  - 移除卡片自身的负边距外扩（`width: calc(100% + 32px); margin-left: -18px` 在窗格拉窄至 `<= 765px` 时会吃掉父层 `px-4` 留白，导致左侧 `-2px` 压线、右侧仅剩 `2px`），改为在外层居中列使用响应式 `max-width: calc(max(30vw, var(--max-conversation-width, 48rem)) + 32px)` 搭配卡片 `width: 100%; margin-left: 0`。宽屏（`1080p`）保持 `765px` 居中不变，拉窄至 `760px – 320px` 任意宽度均恒定保持 **`16px / 16px`** 对称安全留白。
  - 为底栏 `[data-cd-comp-model="1"]` 与 `[data-testid="model-selector-trigger"]` 补齐超窄屏省略号截断（`min-width: 0; max-width: 100%; text-overflow: ellipsis`），并为新建会话页 `[data-cd-home="top"]` / `[data-cd-home="bottom"]` 补齐 `16px` 左右安全内边距。
- **输入框粘贴/拖入图片缩略图左侧 `46px` 留空过大（`src/css/70-composer-pill-and-home.css`、`80-titlebar-and-calibration.css`、`src/js/30-layout-fixes.js`）**：
  - 针对原生将 `[data-testid="input-attachment"]` 附件条挂载在 `[data-cd-comp-editor="1"]` 内部首子节点导致被锁死在 `grid-column: 2`（左侧空出 `46px` 死区且带半截底边框）的问题，将对话页与新建页的 `[data-cd-comp-editor="1"]` 统一改为 `display: contents`，将 Lexical 编辑框单独标记为 `data-cd-comp-lex="1"`（`grid-column: 2; grid-row: 2`），使附件条跨满首行 `grid-column: 1 / -1; grid-row: 1`（左边距 `12px` 正对下方 `+` 号、移除半截底线），并将缩略图升级为 `38×38px` `8px` 圆角卡片、清除右上角 `×` 移除角标的 `backdrop-blur` 毛玻璃。

## [1.6.0] - 2026-12-07

全维度 28 项纯净石墨视觉与排版体系对齐、240Hz iMessage 真实空间 FLIP 弹簧发射引擎、亚毫秒级 Blink `:has()` 失效剔除（`4.8ms → 0.5ms`）、双栏分屏与冷启动布局防撞守卫，以及免重启代际防重热更新互斥锁。

### 新增
- **28 项核心组件、低噪阅读排版与低眩光代码着色体系（`src/css/00-base-and-settings.css`、`10-usage-rail.css`、`20-composer-and-scroll.css`、`30-motion-and-indicators.css`、`40-typography-and-markdown.css`、`50-light-theme.css`、`60-timeline-and-step-plan.css`、`70-composer-pill-and-home.css`、`80-titlebar-and-calibration.css`）**：
  - 纯中性石墨深色表面层级：画布 `#191919`、侧栏 `#1F1F1F`、无框 `14px` 圆角用户气泡 `#262626`、`1px solid #303030` 任务/队列/审批卡 `#202020`、浮动输入舱 `#2C2C2C`（常态边框 `#3C3C3C` / 聚焦 `#4A4A4A`）与 `#C6613F` 陶土发送键；同步配齐 `#FAF9F6` 暖纸浅色模式（共 `199` 组 `body:not(.dark)` 规则）。
  - 高对比低噪阅读排版：正文亮白 `#ECECEC`（WCAG AAA `14.88:1`）、标题与粗体纯白 `#FFFFFF` `600`（`17.58:1`）、去外框 `#242424` 实底行内代码 `#E6E6E6`、无外框无竖线 `flat` 表格（表内 `code` 透明融入行底）、`#74ABE2` 柔和下划线链接、`3px` 轻量化引用块、五色低眩光 `.markdown-alert` 告警块、`2px` 微凸底边 `<kbd>` 键帽、`<details>` 折叠块、KaTeX 公式、暖琥珀 `<mark>`，以及深浅双色低眩光 `.hljs-*` / `--syntax-*` 代码语法高亮。
  - 交互组件全量精修：`changed-files-card` Diff 色阶（`+` `#72D071` / `-` `#F17778`）与次级胶囊 `Review` 按钮、深色附件缩略图 `1px` `outline-offset: -1px` 内描边防融黑、思考/工具折叠区 `1px #2E2E2E` 细导轨、`.agy-takeover-card` 与 `ask-question-option` 陶土选中态、`#C6613F` 全局开关、`#D97757` 未读圆点、`2px #585858` 无光晕分屏拖拽线、`28px` 顶底独立消隐遮罩、拖拽文件入舱 `.cd-drag-over` 内环高亮（`src/js/30-layout-fixes.js`）、左侧回合刻度点击跳转 `850ms` `.cd-scroll-flash` 微闪定位（`src/js/70-tooltip-and-observer.js`），并在聚焦与非聚焦分屏下完整保留全彩 `[data-testid="model-selector-icon"]` 模型星标。
- **240Hz 空间 FLIP 物理弹簧发送与历史流同步上滑（`src/js/10-graphite-core.js`、`src/css/30-motion-and-indicators.css`）**：
  - 回车或点击发送瞬间采样输入舱真实屏幕坐标，新用户气泡沿实际 `(--cd-fly-x, --cd-fly-y)` 位移向量按 21 点物理弹簧曲线（`430ms`，`scale(0.86 → 1)`）飞入落位，同时可见历史消息同频平滑上推让位（`--cd-stream-push`，`370ms`）、输入舱触发 `160ms` 下沉回弹，AI 思考状态行 `70ms` 错峰承接；开启「减少动态效果」或窗口隐藏时自动旁路。
- **主题不变量自动化单测集（`tests/theme-invariants.test.mjs`）**：新增 11 组 `node:test` 不变量单测，覆盖实时浏览器透明挖空、双栏分屏顶栏防撞、冷启动侧栏限高、无 `Turbo` 底栏自适应栅格、全彩模型图标保护、深浅双色 28 项视觉规则与运行时失效规则清洗（全仓单测扩充至 **28 项**）。

### 修复
- **亚毫秒级 DOM 插入提速近 10 倍（`4.8ms → 0.5ms`）与空闲样式重算降低 38 倍（`src/js/10-graphite-core.js`、`20-usage-rail.js`、`40-selector-optimizer.js`、`src/css/*`）**：
  - 通过 Chromium `StyleInvalidatorInvalidationTracking` 定位并清除了上游共享全局 `pseudo:has` 失效集合的 3 组高危规则（`[data-main-content-body]:has(> [data-testid="bottom-terminal-panel"])`、`.agy-live-dock-slot:has(+ .surface-composer)` 及 `ag-custom-fonts` 中的 `div:has(> [data-lexical-editor="true"])`，并以零 `:has()` 的静态 `.agy-live-dock-slot` 与 `[data-cd-comp-editor="1"]` 等价承接），同时将 `src/css/` 剩余 9 条复杂 `:is()` 规则全部静态展开（启动后未展开 `:is()` 规则降为 **`0`**）；实测 `mainContent` 节点插入耗时从 `4.8ms` 降至 **`0.5ms`**（`conversation 0.7ms`、`markdown 0.8ms`、`composer 1.0ms`，`tools/perf/bench.mjs` 全项零告警通过）。
  - 将 `40-selector-optimizer.js` 中的 `requestIdleCallback` 重构为 `4ms` 切片的 `setTimeout(..., 8)` 调度，彻底消除 240Hz 连续流式输出期间选择器展开任务饿死的问题。
  - 新增 `window.__cdPatchGen` / `window.__cdSelfClean` 代际自清理互斥锁（`00-bus.js`、`90-cleanup.js`）与 `purgeStaleRails` 旧代静默停泊（`data-cd-legacy-parked` + CSS `> .cd-rail:not([data-cd-gen])` 隐藏），无需重启客户端即可根绝热重载双列监控栏与新旧 `MutationObserver` 抢占循环。
- **双栏分屏右上角重叠、冷启动侧栏叠字、无 `Turbo` 底栏空缺与切长会话瀑布刷屏**：
  - 将 `43px` 顶栏右侧窗口三键安全避让扩展至分屏右窗格 `[data-tiling-pane="top"][data-edge-right] [data-testid="pane-titlebar-toolbar"]`（`144px` 精确留白），并将非焦点分屏整窗 `opacity: 0.75` 泛灰改为仅弱化非焦点顶栏标题字色（`#878787`），保证双栏正文与彩色模型图标始终清晰锐利（`80-titlebar-and-calibration.css`）。
  - 锁定 `[data-testid="conversation-row-sidebar"]` 单行 `height: 34px; max-height: 34px; overflow: hidden`、隐藏冷启动次级预览行并补齐 `nudgeSidebarVirtualizer`（`30-layout-fixes.js`），根除启动首屏侧栏会话标题上下叠字。
  - 在 `tagComposers()` 中新增 `data-cd-comp-perm="0"` / `data-cd-comp-ctx="0"` 动态识别（`30-layout-fixes.js`、`70-composer-pill-and-home.css`），模型缺少 `Turbo` 或上下文圆环时自动跨列右贴齐；关闭切会话时 `[data-testid="agent-embed-iframe"]` 高度过渡动画（`60-timeline-and-step-plan.css`）并将未读分割线挂载收敛至 `40ms`（`80-new-divider.js`），消除切入含内嵌卡片长会话时的瀑布式刷屏；将所有弹出菜单/浮层/Tooltip（`.agy-overlay`）统一为 `0ms` 刚性直出（`00-base-and-settings.css`）。

## [1.5.2] - 2026-12-07

原生桌面级终极细节收官：顶底对称丝绸消隐遮罩、弹出菜单方向锚点物理生长、空 `listbox` 幽灵框清除、多层自适应镶嵌行内代码、暖陶土文本选区与底栏 1080p ClearType 独立合成层保护。

### 修复
- **空 / 惰性 `[role="listbox"]` 幽灵边框与 `transition: all`（`src/css/00-base-and-settings.css`、`50-light-theme.css`）**：将 `:empty` 与 `[data-base-ui-inert]`（如 Lexical 待命自动补全空容器）排除出菜单内边距、边框与阴影规则，并将非 `.agy-overlay` 列表框的泛化 `transition: all` 收敛为 `opacity 90ms, transform 90ms`。
- **底栏 1080p LCD ClearType 独立不透明合成层（`src/css/20-composer-and-scroll.css`）**：恢复浮动输入框宿主的独立不透明合成层（`will-change: opacity`），防止底栏模型名与权限文字在 Windows 1x 屏幕上被合并进透明覆盖层而退化为灰度抗锯齿。
- **用户气泡内行内代码发暗糊边（`src/css/40-typography-and-markdown.css`）**：将正文与用户气泡内的行内 `code` 统一升级为多层自适应半透叠色 + `1px` 镶嵌微描边（深色 `rgba(255, 255, 255, 0.065)` + `0.075` 描边；浅色 `rgba(26, 25, 24, 0.055)` + `0.08` 描边，`5px` 圆角），在画布、引用块与用户气泡上均层次分明且不撑破行高。

### 变更
- **聊天区顶部 `16px` 丝绸消隐裙边（`src/css/20-composer-and-scroll.css`）**：在标题栏正下方补齐零重绘成本的 `16px` 静态背景渐变遮罩（避开右侧悬浮滚动条，新建页与实时浏览器挖空态自动旁路），消除文字向上滚动撞击标题栏横线的一刀硬切感，与底部 `22px` 消隐裙边对称呼应。
- **弹出菜单方向锚点生长与键帽/选区调性统一（`src/css/00-base-and-settings.css`、`50-light-theme.css`）**：
  - 按 `data-side`（`top` / `bottom` / `left` / `right`）与 `data-align`（`start` / `center` / `end`）精准绑定 `.agy-overlay` 的 `transform-origin`，菜单从所点按钮边缘自然弹出。
  - 将默认刺眼冷蓝的 `::selection` 划选高亮与 `:focus-visible` 焦点环替换为暖陶土琥珀选区（深色 `rgba(217, 119, 87, 0.28)` / 浅色 `rgba(198, 97, 63, 0.18)`）与克制中性石墨焦点环，并为可发送态 `[data-testid="send-button"]` 补齐 `1px` 立体键帽顶棱线。

## [1.5.1] - 2026-12-07

兼顾低配核显电脑与 240Hz 高刷屏的深度精修：清零滚动与打字期主线程唤醒、落地非对称机械轴微动阻尼（按下 `0ms` 触底 / 松手 `70–75ms` 脆弹）、`12px = 8px + 4px` 菜单同心圆角公差与输入框双层短半径阴影聚焦锁定。

### 修复
- **滚动、打字与侧栏划过期主线程零干扰（`src/js/00-bus.js`、`10-graphite-core.js`、`30-layout-fixes.js`、`70-tooltip-and-observer.js`）**：
  - 将 `_syncWinControls()` 从 `scan()` 与 `_bus.slowTicks` 移出，改为仅在初始化与 `window.resize`（`rAF` 合并）时运行，消除聊天虚拟滚动中途 `9.3ms` 的强制同步 `UpdateLayoutTree` 重排。
  - 在 `rootObserver` 循环最顶部（`attributes` 分支之前）提前短路 `[data-lexical-editor="true"]`、`[data-ag-plugin-ui]` 与 `[data-testid="conversation-list-sidebar"]`，并为 `_bus.syncSbSpin` 增加 `rAF` 帧合并；实测 60 帧连续滚动下 `custom.js` 总耗时仅 `~6.5ms`（平均每帧 `~0.11ms`）。
  - 废除聊天虚拟滚动增删普通历史消息块时 `node.firstElementChild` / `rn.firstElementChild` 的泛化唤醒，改为精准匹配 `STATUS_HIT_SEL` 与局部 `_bus.evalEmbed`，滚动历史对话不再误唤醒 `statusKick`、`railKick` 或 `dividerKick`。
- **清除卡片残留 `transition: all` 与常驻无效 `will-change` 显存层（`src/css/20-composer-and-scroll.css`、`30-motion-and-indicators.css`、`40-typography-and-markdown.css`）**：
  - 将 `.agy-user-bubble`、`[data-testid="step-plan"]`、`[data-testid="queued-messages-card"]` 的过渡显式锁定为 `background-color` 与 `border-color`（`80ms`），消除流式增长与尺寸变化时的几何软化与重排。
  - 清除底部浮动输入框宿主与静止 `.cd-mdot` 上的常驻 `will-change`，降低低配核显显存占用并保护输入框 ClearType 亚像素清晰度。

### 变更
- **非对称机械轴微动阻尼（按下 `0ms` 瞬发触底 / 松手 `70–75ms` 脆弹回位）**：
  - 独立图标方钮（`+` 号、发送/停止/语音、标题栏图标、代码复制、消息操作与侧栏行内图标）按下 `0ms` 微收至 `scale(0.95)`、松手 `75ms` 脆弹回位；底栏模型与权限胶囊触发器按下 `0ms` 微收至 `scale(0.982)`、松手 `70ms` 回弹；思考与工具折叠栏按下 `0ms` 微收至 `scale(0.992)` 并配 `90ms` 箭头旋转（系统开启「减少动态效果」时自动关闭形变）。
- **输入框聚焦呼吸锁定感与弹出菜单同心圆角公差（`12px = 8px + 4px`）**：
  - 在深浅双色（对话页与新建页）`.surface-composer-card::before` 上补齐 `border-color 85ms` + `box-shadow 105ms` 过渡与双层短半径聚焦底座阴影。
  - 统一深浅 `[role="menu"]` / `[role="listbox"]` 外框圆角 `12px`、内边距 `4px`、子项圆角 `8px`（严格同心圆角）及 `:active` 按压实色落位（深色 `#343434` / 浅色 `#E2DDD2`）。

## [1.5.0] - 2026-12-07

面向 240Hz 高刷屏与全球三端（Windows / macOS / Linux）的全面紧致化重构：消除长会话帧率坍塌、零拖尾机械轴级交互手感、原生跨平台字体隔离与深浅 1px 精密表面公差。

### 修复
- **长会话无限 WAAPI 动画泄漏导致的帧率坍塌（`src/js/60-status-stages.js`、`src/css/30-motion-and-indicators.css`）**：
  - 彻底移除 60Hz 288 帧 JS `DotEngine`（旧版 `iterations: Infinity` WAAPI 动画在节点清理分支存在泄漏，长期运行后会将 `AnimationTimeline::serviceAnimations` 拖至 `~40ms/帧`、让 240Hz 窗口掉到 ~22 FPS），重构为纯 CSS GPU 合成层 `@keyframes`（`cd-mdot-wave` / `cd-mdot-spin` / `cd-mdot-pulse` / `cd-mdot-wait`），由 `data-cd-dot-state="thinking|running|reading|editing|waiting"` 驱动：原生 240Hz 平滑插值、节点移除自动销毁零泄漏、窗口隐藏自动暂停、`prefers-reduced-motion: reduce` 自动关闭。
  - 收紧用户气泡入场动画 `riseUserBubble`（`100ms`、`translateY(5px)`）并在结束时显式 `cancel()`，切换会话与清理时释放节点强引用（`src/js/10-graphite-core.js`）。
- **同步布局回流与周期全量 DOM 扫描（`src/js/00-bus.js`、`src/js/30-layout-fixes.js`、`src/js/70-tooltip-and-observer.js`、`src/js/80-new-divider.js`）**：
  - 全面清零 `getClientRects()` 调用（`00-bus.js` 改为 `offsetWidth > 0`；`80-new-divider.js` 单窗格零回流直返）；将 `pointerdown` 捕获快照限定为仅在点击会话切换入口时触发；`collectBlocks` 扫描窗口限制在末尾 16 条对话；将 `80-new-divider.js` 与 `60-status-stages.js` 移出 `_bus.slowTicks`；`30-layout-fixes.js` 周期任务降级为轻量 `pruneViews()`；tooltip 兜底扫描放宽至 `4000ms`。
- **全球三端字体污染与 Windows 流式排版拖慢（`src/css/40-typography-and-markdown.css`、`src/css/80-titlebar-and-calibration.css` 及侧栏模块）**：
  - 分离 `:root` 默认全球原生字体栈（`-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, "PingFang SC", "Hiragino Sans", "Apple SD Gothic Neo", "Noto Sans CJK SC", "Noto Sans", sans-serif` 与 `"SF Mono", ui-monospace, Menlo, Monaco, ...`）与 Windows 专属 `html[data-ag-os="win32"]` / `html[data-cd-os="win"]` 字体栈（`"Segoe UI Variable", "Segoe UI", "Microsoft YaHei UI", ...` 与 `"Cascadia Mono", Consolas, ...`），移除侧栏硬编码 `Segoe UI` 与无平台限定的 `-webkit-font-smoothing: subpixel-antialiased`，保护 macOS Retina 与 Linux 原生清晰渲染。
  - 将 `text-rendering: optimizeLegibility` 改为 `text-rendering: auto`，消除流式输出期间高昂的连字与字距整形开销。

### 变更
- **240Hz 零拖尾紧致交互标尺与安全渲染隔离（`src/css/40-typography-and-markdown.css` 等全站样式模块）**：
  - 统一高刷交互时间标尺：`--cd-dur-instant: 50ms`、`--cd-dur-ui: 95ms`、`--cd-dur-enter: 150ms`；全局按钮、菜单项、侧栏行、用量栏与底栏按钮 `:active` 统一 `0ms` 即刻触发；清除热路径原生 `transition: all`；侧栏导航/对话行/项目头/底部 `Settings`/`Show More` 与 `[role="menuitem"]`/`[role="option"]` 全部改为 `transition: none !important`（240Hz 零拖尾瞬切）；弹窗入场收敛至 `95–120ms`，发送与回底按钮按下增加克制 `scale(0.97)` 物理反馈。
  - 新增安全渲染隔离：`[data-testid="conversation-list-sidebar"]` 应用 `contain: layout style`，`[data-testid="user-message"]`、`[data-markdown-root]`、`[data-testid="step-plan"]` 应用 `contain: style`。
- **深浅双色 1px 精密表面公差**：
  - 为深色石墨与暖纸浅色模式下的用户气泡、队列卡片、任务步骤卡片、输入框休息/聚焦边框、弹出菜单与概览表面补齐克制的 `1px` 切面描边与 `inset 0 1px 0` 顶部微棱线，消除平面漂浮感。

## [1.4.3] - 2026-12-07

修复内置实时浏览器视图被不透明根背景遮挡黑/白屏、打开原生右侧「概览」面板时输入框向右偏歪，并补强第三方覆盖层防御性兼容。

### 修复
- **内置实时浏览器视图黑屏/白屏不显示网页（`WebContentsView` 透明挖空守卫）**：
  - 将不透明 `background-color` 从 `html[data-ag-theme-mode="dark"]`（`src/css/00-base-and-settings.css`）和无守卫浅色 `body:not(.dark)`（`src/css/40-typography-and-markdown.css`）中剥离，仅作用于未开启浏览器挖空的 `body:not([data-has-browser-hole="true"]):not([data-has-drawer-browser-hole="true"]):not([data-has-three-layer-browser-hole="true"])`。
  - 为 `body[data-has-browser-hole="true"]`、`data-has-drawer-browser-hole`、`data-has-three-layer-browser-hole` 及 `.theme-standalone[data-has-browser-hole="true"]` 补齐高权重透明守卫（`--body-background: transparent !important; background-color: transparent !important`），深浅双色均完整透出底层 Electron 实时浏览器内容。
  - 同步为 macOS `.agy-shell`（`src/css/80-titlebar-and-calibration.css`）与深浅双色 `.bg-sidebar` 补全 browser-hole 与 `.browser-hole-ancestor` 排除条件。
- **打开右侧原生「概览」面板时输入框偏右不对齐**：为绝对定位的浮动输入框宿主补齐 `box-sizing: border-box`、`padding-right: calc(var(--overview-panel-reserve, 0px) + 1rem)` 及 `500ms var(--ease-expo-out)` 过渡（`src/css/20-composer-and-scroll.css`），使输入框在窄屏或系统缩放触发右侧让位时与上方对话正文严格同轴居中。
- **奇数视口宽度的左侧像素对齐**：`data-cd-odd-w="1"` 下的 `padding-left` 改为 `calc(var(--conversation-nav-reserve, 0px) + 17px)`，保留左侧导航让位空间。
- **第三方输入框覆盖层防御性兼容（如 Agy Powertools）**：`tagComposers()` 排除 `[data-agy-powertools-root]`、`.agy-quota-halo-root`、`.voice-glow-ring`、`aria-hidden="true"`、`[data-testid^="holiday-"]` 及 `.absolute`/`.pointer-events-none` 装饰层，不再误打 `data-cd-comp-att="1"` 破坏绝对定位；同时将隐藏规则扩展至 `.surface-composer [data-agy-powertools-root="ring"]`，兜底拦截因 `display: contents` 逃逸出 `.agy-composer-footer` 的指标节点。

## [1.4.2] - 2026-12-07

补齐暖纸白浅色模式左侧栏完整适配：消除嵌套 `.bg-sidebar` 右侧边框毛刺，并将版式、字重与柔和悬停反馈全面对齐深色模式。

### 修复
- **浅色模式侧栏项目标题右侧多余竖线/圆角毛刺**：在 `src/css/50-light-theme.css` 补齐 `body:not(.dark) .bg-sidebar .bg-sidebar { border-right: 0 !important; }`（与深色模式一致），消除内层分段标题与带圆角 `[data-project-card="true"]` 右侧贴近滚动条的 `1px` 多余边框（`8 → 0`），同时保留外层侧栏右侧 `1px solid #E2DDD3` 分隔线。
- **浅色模式左侧栏版式与字体完整对齐深色**：
  - 隐藏项目文件夹图标并改用 CSS 折叠箭头（`⌄` / `›`）、清除对话行 `20px` 缩进（`.pl-5`）、隐藏右侧时间标签（`.agy-row-status .opacity-60`）、统一导航/对话/底部 `Settings` 行高至 `34px`（项目头 `30px`），并用整数字重 `400` / `500` 替换原生 `450` / `520` 伪粗体；全量采用纯实色暖纸白层级（常态 `#F2F0EA`、无框柔和悬停 `#EAE6DE`、选中 `#E2DDD2` + `0.08` 微内描边、按下 `#DCD7CB`），保留 Windows 1080p ClearType 亚像素清晰度。
  - 补齐浅色滚动条拇指色调（`rgba(26, 25, 24, 0.16)` / `0.30`）、底部 `Settings` 栏（`[data-cd-sb-foot="1"]`）与 `--row-bg` / `--cd-row-fill` 右侧渐隐同步。
- **项目分组头右侧操作图标底色块（深浅双色）**：将 `.group\/header button.agy-button-icon`（如 `Project options`）与 `.agy-row-actions button` 一并排除出 `button.text-muted-foreground` 实色底，悬停项目头时图标透明融入行面。

## [1.4.1] - 2026-12-07

柔化深色侧栏悬停条、修复左侧栏虚拟滚动 Blink 相邻兄弟失效卡顿，以及修复底栏 `Turbo` 与上下文圆环重叠。

### 变更
- **柔化深色侧栏悬停反馈**：深色侧栏 `:hover` 底色从 `#2C2C2C` 下调为纯实色 `#262626`（完整保留 Windows 1080p ClearType 亚像素清晰度），移除双层亮灰内描边（`0.08` + `0.05` → `box-shadow: none`），悬停文字柔化至 `#EDEDED`、过渡调整为 `140ms`，并统一覆盖对话行、顶部导航、项目分组头、`Show More` 按钮与底部 `Settings`（同步 `--row-bg` / `--cd-row-fill`）；当前选中行（`#353535` + `0.07` 微边框）保持不变。

### 修复
- **侧栏行右侧操作图标黑底块**：修复 `[data-sidebar-scroll-container="true"] button.text-muted-foreground` 误伤 `.agy-row-actions` 按钮（归档 / `⋮`）导致背着实心 `#1F1F1F` 圆角块的问题；现改为透明底融入行面，仅在单独悬停图标时显示 `rgba(255, 255, 255, 0.07)` 淡灰反馈。
- **左侧栏上下滑动卡顿（全新 DOM 单行插入提速 40–80 倍）**：
  - 将 3 组泛化 `+ div` / `+ .h-px + div` 相邻兄弟选择器替换为直接属性标记，避免 Blink 在虚拟列表父容器（`conversation-list-sidebar > div`）上打上单向粘滞位 `ChildrenAffectedByDirectAdjacentRules` 导致每次头部/中部增删行整棵树重算（`16.4ms` → `0.2–0.4ms`）：底部 `Settings` 分隔线/容器（`data-cd-sb-foot-sep` / `data-cd-sb-foot`）、展开态工具/思考竖线（`data-cd-exp-rail`，`aria-expanded` 变化时微任务同步）与主对话区尾部 spacer（`data-cd-tail-spacer`）。*（已挂载的旧窗口需重载窗口或重新挂载侧栏以清除单向标志位。）*
  - 在 `rootObserver` 中对 `conversation-list-sidebar` 内部常规 `childList` 变更短路，滚动不再误唤醒主区 `statusKick` / `railKick` / `dividerKick`（消除每帧 `evaluate()` 调 `getClientRects()` 触发的 `17.5–19.4ms` 强制同步重算）；即使重载窗口前，滚动平均帧耗时也已下降近半（程序化 `69.9ms → 35.6ms`；真实滚轮 `66.1ms → 42.8ms`）。
  - 为 `syncSidebarScrollTop()` 增加值变更守卫，`--cd-sb-top` 与 `--cd-sb-nav-h` 未变化时不再写入，消除每 2 秒一次的 `17.2ms` 全侧栏继承变量重算。
- **底栏 `Turbo` 与上下文圆环重叠**：将非新建页底栏 Grid 第 4 列从 `28px` 放宽至 `40px`（容纳 `22px` 圆环 + `18px` 右边距）、第 3 列改为 `auto`，`[data-testid="permissions-selector-trigger"]` 设 `margin-right: 6px`，`Turbo` 左移约 `16px`（`Turbo ↔ 圆环` 从 `-6px` 重叠变为 `10px` 间距，`模型名 ↔ Turbo` 从 `29px` 收敛为 `13.7px`），圆环右边缘（`1293.5px`）与上方输入区/操作按钮零位移。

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
  - 波浪未读分隔线（`New` / `新消息` / `新訊息` / `新着` / `새 메시지`）与 `aria-label`、即时加载占位、状态动词正则、Tooltip 抑制正则与设置页净化 `HIDDEN_SETTING_LABELS`（同时兼容官方与运行时本地化译词）全面补齐。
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

[1.7.17]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.16...v1.7.17
[1.7.16]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.15...v1.7.16
[1.7.15]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.14...v1.7.15
[1.7.14]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.13...v1.7.14
[1.7.13]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.12...v1.7.13
[1.7.12]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.11...v1.7.12
[1.7.11]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.10...v1.7.11
[1.7.10]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.9...v1.7.10
[1.7.9]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.8...v1.7.9
[1.7.8]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.7...v1.7.8
[1.7.7]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.6...v1.7.7
[1.7.6]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.5...v1.7.6
[1.7.5]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.4...v1.7.5
[1.7.4]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.3...v1.7.4
[1.7.3]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.2...v1.7.3
[1.7.2]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.1...v1.7.2
[1.7.1]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.7.0...v1.7.1
[1.7.0]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.21...v1.7.0
[1.6.21]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.20...v1.6.21
[1.6.20]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.19...v1.6.20
[1.6.19]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.18...v1.6.19
[1.6.18]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.17...v1.6.18
[1.6.17]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.16...v1.6.17
[1.6.16]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.15...v1.6.16
[1.6.15]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.14...v1.6.15
[1.6.14]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.13...v1.6.14
[1.6.13]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.12...v1.6.13
[1.6.12]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.11...v1.6.12
[1.6.11]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.10...v1.6.11
[1.6.10]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.9...v1.6.10
[1.6.9]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.8...v1.6.9
[1.6.8]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.7...v1.6.8
[1.6.7]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.6...v1.6.7
[1.6.6]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.5...v1.6.6
[1.6.5]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.4...v1.6.5
[1.6.4]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.3...v1.6.4
[1.6.3]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.2...v1.6.3
[1.6.2]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.1...v1.6.2
[1.6.1]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.6.0...v1.6.1
[1.6.0]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.5.2...v1.6.0
[1.5.2]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.5.1...v1.5.2
[1.5.1]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.5.0...v1.5.1
[1.5.0]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.4.3...v1.5.0
[1.4.3]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.4.2...v1.4.3
[1.4.2]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.4.1...v1.4.2
[1.4.1]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.4.0...v1.4.1
[1.4.0]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/suzhe-ai/suzhe-graphite/compare/v1.0.2...v1.1.0
[1.0.2]: https://github.com/suzhe-ai/suzhe-graphite/releases/tag/v1.0.2
[1.0.1]: https://github.com/suzhe-ai/suzhe-graphite/releases/tag/v1.0.1
[1.0.0]: https://github.com/suzhe-ai/suzhe-graphite/releases/tag/v1.0.0
