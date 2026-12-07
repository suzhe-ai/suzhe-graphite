<p align="center">
  <img src="docs/banner.png" alt="苏哲 Graphite：中性石墨设计系统 · ClearType 清晰排版 · 实测渲染性能" width="100%">
</p>

<p align="center">
  <a href="README.md">English</a> · <b>简体中文</b>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: Apache-2.0" src="https://img.shields.io/badge/license-Apache--2.0-0071e3"></a>
  <img alt="Google Antigravity 2.34+" src="https://img.shields.io/badge/Antigravity-2.34%2B-1d1d1f">
  <img alt="Version 1.1.0" src="https://img.shields.io/badge/version-1.1.0-6e6e73">
  <img alt="Node.js 22+" src="https://img.shields.io/badge/node-%3E%3D22-3c873a">
  <img alt="Dark & Light" src="https://img.shields.io/badge/theme-Dark%20%26%20Light-303030">
  <img alt="Zero :has() & blur()" src="https://img.shields.io/badge/CSS-0%20:has()%20%C2%B7%200%20blur()-c6613f">
</p>

<h1 align="center">苏哲 Graphite（suzhe-graphite）</h1>

<p align="center">
  <b>面向 Google Antigravity 桌面端的旗舰级设计系统、渲染性能层与工程协作规范。</b><br>
  不止是换色 CSS——它从 Blink 选择器失效、DirectWrite 亚像素字体渲染、合成器线程微动效、AutoScroll 空白屏根因到 AI 协作节奏，做了一整套可量化、可热重载、可一键无损回滚的客户端工程改造。
</p>

<p align="center">
  <a href="#安装">快速安装</a> ·
  <a href="#方式一直接把链接发给-ai-agent-自动安装推荐">AI Agent 一键装</a> ·
  <a href="#为什么选择-suzhe-graphite">核心对比</a> ·
  <a href="#六大核心工程优势">技术优势</a> ·
  <a href="#架构与安全保障">架构安全</a> ·
  <a href="#卸载">一键还原</a>
</p>

---

<p align="center">
  <img src="docs/compare.png" alt="同一个应用、同一段对话。左：Antigravity 默认；右：装了苏哲 Graphite。" width="100%">
  <br><sub>同一个应用、同一段对话（左：Antigravity 默认；右：苏哲 Graphite v1.1.0 演示内容——单行 43px 顶栏、悬浮胶囊输入框、波浪 <code>New</code> 分隔线、三态步骤清单、4 点微动效与右侧实时用量栏）。</sub>
</p>

> [!NOTE]
> **独立开源声明**：本项目由 [苏哲 AI](https://suzhe.ai) 维护，与 Google、Anthropic 均无关联。设计语言参考当下主流 AI 桌面客户端（如 Claude 桌面版）的克制比例与层级秩序，所有样式、脚本与文档均为原创实现，**不包含任何第三方字体、图标、品牌素材或私有配置**。

## 一眼看懂：关键实测指标

以下全部为 Windows 11（`1920×1080` / 96 DPI / 1× 缩放，Antigravity 2.38，240Hz 显示器）上的真实采集结果：

| 维度 | 实测结果 | 说明 |
|---|---|---|
| **顶栏高度与对齐** | **单行 `43px` · `cy = 21.5px`** | 隐藏原生双层菜单行，全行 15 个按钮共享同一基线，零重叠、暗/浅色 `0px` 接缝 |
| **Windows ClearType 覆盖** | **`76.3% – 91.4%` 全五区命中** | 输入框从 `14.1%` 提升至 `90.6%`（占位符 `91.4%`、输入文字 `80.5%`、模型栏 `87.4%–91.8%`） |
| **静态样式硬约束** | **`0` `:has()` · `0` `blur()` · `0` `.5px`** | `4,183` 行 CSS 零全局失效选择器、零毛玻璃合成开销、零半像素字号、零 `450` 伪粗体 |
| **状态微动效流畅度** | **`0%` 静止帧（240Hz 实测）** | 从 `41.2%` 降到 `0%`；主线程人为阻塞 `900ms` 期间仍输出 `3/3` 独立动画帧 |
| **运行时调度开销** | **`1` Observer + `1` 定时任务** | `2,940` 行 JS 内 **7 个子系统**统一挂在单总线 `_bus`，切后台自动暂停、热重载零泄漏 |
| **零侵入与可逆性** | **`0` 上游文件改动** | 仅写入 `user/` 与 `~/.gemini/config/GEMINI.md`，安装前自动生成清单备份，一条命令字节级还原 |

## 为什么选择 suzhe-graphite？

大多数桌面端皮肤只做“改改背景色和圆角”，往往越改越糊、越用越卡，甚至把原版滚动和交互改坏。`suzhe-graphite` 解决的是高频重度用户每天都会碰到的 **8 个真实痛点**：

| 场景 / 痛点 | 原版 Antigravity 或普通 CSS 皮肤 | `suzhe-graphite 1.1.0` |
|---|---|---|
| **顶部“双额头”占空间** | 菜单行 + 标题栏叠两层，右上角按钮区色差明显 | **单行 `43px` 无框顶栏**：标题栏与侧栏顶部合并为拖动区，窗口三键无缝停靠，可随时删末尾块恢复 |
| **Windows 1080p 发糊发虚** | 半透明渐变层 + 圆角编辑器背景 + `.5px` 字号 + `450` 伪粗体触发灰度抗锯齿 | **全五区 LCD ClearType 工程**：拆离渐隐伪元素、补齐不透明纯色底、全站整数字号与 `font-synthesis: none` |
| **长对话回车发送后黑屏空白** | 强压底部占位破坏 `AutoScroll` 契约，必须手滚一下才刷新 | **P0 根因修复**：预留放回 `contentRef` 内部（`scrollHeight === contentRef.offsetHeight`），取消冲突动画，连续发送 `5/5` 零空白 |
| **状态点一帧一帧发卡** | CSS 停顿关键帧或主线程 `rAF` 在生成/重排时掉帧 | **`DotEngine` 合成器线程引擎**：60Hz 预采样参数循环 + WAAPI，主线程卡顿依然丝滑 |
| **切焦点/插节点整页卡顿** | `:not(:has())`、`:has(:empty)`、~40 条 `:has(:focus-visible)` 触发整页重算 | **内核级 3 重优化**：全局失效规则清洗 + `:is()` 布隆过滤器展开 + 指针态 `:has(:focus-visible)` 停泊 |
| **看 Token 用量只能装重插件** | 第三方底栏胶囊破坏视觉且每秒触发样式重算 | **内置右侧实时用量栏（`Ctrl+Shift+U`）**：直读本地只读指标、流式 `~480ms` 节流 + 差异跳过、默认折叠留白 |
| **只改了“长相”，对话节奏拖沓** | 装完皮肤还要自己反复调教 AI 的回复风格与套话 | **配套全局提示词（`prompts/GEMINI.md`）**：开箱即用工程协作五步节奏，支持 `--skip-prompt` 跳过 |
| **升级覆盖、装完难还原** | 手改核心文件导致上游升级失效或回滚困难 | **事务化备份与双通道安装**：支持下载 ZIP 一键脚本，也支持把仓库链接直接发给 AI Agent 自动复刻 |

## 六大核心工程优势

### 01 · 视觉系统与深浅双色校准

- **中性石墨深色主调**：画布 `#191919`、侧栏 `#1F1F1F`、输入框 `#303030`、三级文字对比度；层级仅靠明度与实色区分，绝不叠加廉价半透明叠层与 `backdrop-filter: blur()`。
- **暖纸白浅色全组件适配**：`custom.css` 内置 `68` 组 `body:not(.dark)` 浅色覆写规则，主画布 `#FAF9F6`，顶栏、侧栏、右侧用量栏、输入框、引用块与步骤卡片均保持一致克制感。
- **微工艺细节**：关键深色表面 `1px` 顶部内高光；代码块去“框套框”合并为单一表面；引用块升级为微卡片（`#1F1F1F` + `2px` 左侧竖条）；中文斜体转正弱化（`#B8B8B8`）避免宋体/黑体机械倾倒；行内组件 `Open in tab` 按钮移入外侧留白槽不遮挡内容；设置弹窗只保留真正生效的选项。
- **零跳动长消息气泡**：超长用户消息气泡锁定 `max-height: 360px` 内部滚动，点击/失焦零高度跳变，单行消息稳定 `42px`。

### 02 · 单行 `43px` 顶栏与精确空间比例

按 `1920×1032` 实机视口逐像素对齐 Claude 桌面端的阅读宽度与呼吸比例：

| 区域 | 精确尺寸 / 坐标 | 工程细节 |
|---|---|---|
| **顶部窗口行** | 高度 `43px` | 隐藏 `Antigravity / Workspace / View / Window` 文字菜单行；标题栏与侧栏顶部空白区均为 `-webkit-app-region: drag`，全部 15 个交互按钮为 `no-drag` 且中心线统一 `cy = 21.5px` |
| **右上角按钮组** | 间距 `4px` · 隔断 `12px` | 修复 `toggle-aux-sidebar` 与关闭按钮重叠及 `#1F1F1F` 底色色块接缝；最小化 / 最大化 / 关闭三枚 SVG 均为 `13×13`、`svgCy = 21.5px` |
| **三栏宽度** | 左 `268px` · 正文 `733px` · 右 `327px` | 左侧栏分组左对齐带折叠箭头、彻底消除首行文字腰斩裁切、滚动条顶部对齐 |
| **底部悬浮胶囊输入框** | `765 × 43px`（单行） | 恢复原生彩色 Gemini 四星图标与 `#F5F5F5` 清晰模型名；屏蔽模型/设置按钮 hover tooltip 闪烁；修复暗色语音模式图标 `<path>` 发黑与阴影框；`+` 与右侧按钮垂直居中（`cy = 965`） |
| **运行态底部留白** | `--cd-composer-h + 64px` | 相比早期 `+28px` 抬高 `36px`（状态行容器底边距输入框 `65px`，文字距输入框 `~74px`）；移除遮挡状态行下半截的重复 `48px` 原生渐隐层，仅保留 `22px` `::before` 平滑渐隐条；存在 `Queued Messages` 卡片时自动跟随抬高 |

### 03 · Windows 1080p DirectWrite ClearType 专项工程

在 1080p（96 DPI / 1×）Windows 屏幕上，只要文字落在透明合成层、`will-change: transform` 层或带圆角的背景层上，Chromium 就会把 DirectWrite LCD 亚像素渲染静默降级为发糊的灰度抗锯齿。

我们定位并解决了全部 **3 个底层诱因**：
1. **拆离渐变遮罩**：把输入框顶部 `22px` 渐隐抽到独立 `::before` 伪元素，让承载输入区与模型栏的主容器拥有 **100% 不透明纯色背景 `#191919`**。
2. **安全提升合成层**：主容器使用 `will-change: opacity`（而非会直接禁用 LCD Text 的 `will-change: transform`），防止被原生 `z-20` 透明覆盖层压扁合并。
3. **方角编辑器内底 + 整数字号**：将 `[data-lexical-editor="true"]` 设为 `border-radius: 0` 的纯色 `#303030` 矩形（完整包在圆角胶囊内，肉眼无方角），全站清零 `.5px` 字号与 `font-weight: 450` 并启用 `font-synthesis: none`。

| 屏幕区域（Windows 1080p / 1×） | 字体与字号 | 实测 ClearType 彩色亚像素占比 |
|---|---|---|
| **左侧边栏列表** | Segoe UI + Microsoft YaHei · `14px` | **`84.1%`** |
| **对话正文** | Segoe UI + Microsoft YaHei · `16px / 21px`（段距 `11px` / 列表距 `4px`） | **`76.3% – 79.9%`** |
| **用户消息气泡** | Segoe UI + Microsoft YaHei · `16px / 22px` | **`80.4%`** |
| **右侧用量栏** | Segoe UI + Microsoft YaHei · `14px` / `tabular-nums` | **`79.6%`** |
| **底部输入框与模型栏** | 占位符 / 输入文字 `15px` · 底栏 `12px` | **`90.6%`**（优化前仅 `14.1%`；占位符 `91.4%`、输入 `80.5%`、底栏 `87.4%–91.8%`） |

<sub>*判定口径：`max(|R−G|, |G−B|, |R−B|) ≥ 10` 的非背景文字像素占比；平台字体经 CDP `CSS.getPlatformFontsForNode` 确认命中 `Microsoft YaHei` + `Segoe UI` + `Consolas`。*</sub>

### 04 · 合成器线程微动效与组件工艺

- **4 点有机变形引擎（`DotEngine`）**：4 颗独立暖陶土圆点（暗色 `#D97757` / 浅色 `#C6613F`），基于 **Web Animations API** 跑 60Hz 预采样连续参数循环，覆盖 `thinking / running / reading / editing` 四态（`560ms` 柔和插值、`900ms` 最短驻留、空闲缓存、切后台自动暂停）。240Hz 实测静止帧从 `41.2%` 降至 **`0%`**，主线程阻塞 `900ms` 仍持续丝滑渲染，状态切换构建耗时 `~2.7ms`。
- **2× 超采样彗星加载环**：`28×28px` 锥形渐变环缩放到 `14×14px`（`scale(0.5)`），`1.45s linear` 匀速旋转，消除 1× 屏锯齿与焦躁感。
- **三态步骤清单卡片（`[data-testid="step-plan"]`）**：`#191919` 实底 + `1px solid #262626` 克制外框，统一 `done`（实心灰圆勾）/ `in_progress`（彗星环 + `#ECECEC`）/ `pending`（虚线空心圆 + `#8E8E8E`）。
- **波浪线 `New` 未读分隔线**：`12×6` 静态 SVG 正弦瓦片（零动画开销），仅在真实离开当前激活窗格（`pointerdown` 快照 + `300ms` 切换防抖 + 隐藏 `≥1s`）且产生新内容时出现，发送下一条消息自动收起。
- **无障碍尊重**：全站 3 处 `prefers-reduced-motion` 降级与 `DotEngine` 静态回退，仅对 `transform` 和 `opacity` 做动画，绝不触发布局重排。

### 05 · 右侧实时用量栏（`Ctrl+Shift+U`）

- 直读上游补丁的本地只读存储（`window.__ag_metrics_by_id`），展示 **会话（模型 / 状态 / 轮次）、上下文占用、输出速度、缓存命中率、Token 用量明细**。
- **默认做减法留白**：当 `localStorage` 无用户自定义记录时，默认只展开 `会话` 与 `上下文`，折叠 `输出速度 / 缓存 / Token`（折叠栏右侧仍保留一行精简数值摘要），点击即开即收。
- **流式防抖节流**：流式生成期间最高约 `480ms` 刷新一次并做内容 diff 跳过无变化重绘，避免高频 DOM 重写；内置 **中 / 英切换**，原生 Overview 弹层自动让位到用量栏左侧不互相遮挡。

### 06 · Blink 内核级性能优化与 7 大运行时子系统

`theme/custom.js`（`2,940` 行）内部拆分为 **7 个职责清晰的模块**，全部接入同一个 `_bus` 调度总线（全页仅 **`1` 个根 `MutationObserver`** + **`1` 个后台自动暂停的兜底 `setInterval`**），热重载时通过 `ctx.onCleanup` 完整释放所有监听与包装，绝不叠加残留实例：

| 子系统 | 解决的底层问题 | 核心机制与实测收益 |
|---|---|---|
| `initGraphite` | 原生/上游样式表整页失效 & 每条消息重复插 `<style>` | 删除 `:not(:has())`（插入 `125ms → 0.3ms`）、`:has(:empty)`（`30–90ms` 周期卡顿）与最右侧 `:not()` 链（`40ms → 0.2ms`）；Markdown 样式全局去重为单份 `#cd-md-shared`；`--cd-sidebar-w` 只写标题栏自身 |
| `initSelectorOptimizer` | 顶层 `:is(...)` 在关键位置导致 Blink 无法分桶匹配 | 自动展开顶层 `:is()` 列表以命中 Blink 祖先布隆过滤器，使用恒真 `:not()` 填充保持**精确优先级**，丢弃主窗口永不命中的 plugin 规则，并在替换前校验匹配元素集合完全一致 |
| `initFocusHasModality` | 原生 ~40 条 `:has(:focus-visible)` 在每次焦点变化时重算整窗（`2,600+` 元素，`13–60ms`） | 鼠标操作期间自动停泊为惰性占位规则，按下 `Tab` 键瞬间完整恢复，键盘无障碍焦点框零损失 |
| `initLayoutFixes` | 长对话回车发送后视口整屏黑屏空白（P0） | 底部预留写入 `contentRef`（保持 `scrollHeight === contentRef.offsetHeight`），`stabilizeAfterSend` 取消原生 `minHeight` Web Animation 冲突，`ResizeObserver` 同步 `--cd-composer-h` |
| `initUsageRail` | 实时监控与低开销难以兼得 | 包装 `__ag_render_metrics`，流式节流 + diff 跳过，默认折叠明细，支持 `Ctrl+Shift+U` 与中英切换 |
| `initStatusStages` | 状态动效掉帧 & 按钮 tooltip 闪烁 | `DotEngine` 合成器线程循环 + 切入运行态会话即时进度提示 + 预抑制模型/设置按钮 hover tooltip |
| `initNewDivider` | 多会话并行切换时找不到新消息起点 | 捕获切离前快照 + 300ms 防抖 + `≥1s` 隐藏门槛，精准插入波浪线 `New` 分隔线并在发送后清除 |

<sub>*完整性能定位方法与失效追踪说明见 [docs/PERFORMANCE.md](docs/PERFORMANCE.md)。*</sub>

### 07 · 配套全局协作提示词（`prompts/GEMINI.md`）

视觉之外，安装器默认把 [prompts/GEMINI.md](prompts/GEMINI.md) 同步写入 `~/.gemini/config/GEMINI.md`（先自动备份你原有的 `GEMINI.md`），让 Antigravity 保持成熟工程师的透明协作手感：

- **五步执行节奏**：`短句确认 → 干活 → 阶段播报 → 实测验收 → 简洁交付`
- **零机械报幕 / 零 AI 套话**：不输出“好的，非常乐意为您提供帮助”，不报幕工具名，只同步人类关心的里程碑与实测结果
- **先验收再交付**：不凭猜测宣布“已修复”，先实测构建/接口/渲染
- **纯问答例外**：只提问或讨论时直接给结论，不生硬套流程
- **可选跳过**：只想装皮肤、保留自己原有 `GEMINI.md` 时，执行 `node scripts/install.mjs --skip-prompt`

## 环境要求

- **Google Antigravity**：`2.34` 或更高版本（已在 `2.38` 上完整实测）
- **上游基础补丁**：[chuanban Antigravity 主题补丁](https://github.com/Anarcadia/chuanban-antigravity-theme-patch)（MIT，实测基于 `v6.3.4`）
- **Node.js**：`22` 或更高版本

## 安装

### 方式一：直接把链接发给 AI Agent 自动安装（推荐）

无论你有没有装过上游补丁，直接把下面这句话发给 Antigravity / Claude Code / Codex：

```text
请帮我按 https://github.com/suzhe-ai/suzhe-graphite 的说明完整安装最新版本（包含皮肤、推荐配置和 prompts/GEMINI.md 全局提示词），如果我还没装上游 chuanban-antigravity-theme-patch 请先按它的说明装好，装完核对热重载生效。
```

<details>
<summary>供 AI Agent 直接执行的确定性步骤（点击展开）</summary>

1. 确认 `node -v` 为 `v22+`。
2. 检查 `~/.gemini/antigravity/theme-patch/core` 是否存在；若不存在，先按上游仓库 `https://github.com/Anarcadia/chuanban-antigravity-theme-patch` 完成基础补丁安装（**严禁修改 `core/`**）。
3. 克隆或下载本仓库：`git clone --depth 1 https://github.com/suzhe-ai/suzhe-graphite.git`。
4. 在仓库根目录运行 `node scripts/install.mjs`（若用户明确不覆盖 `~/.gemini/config/GEMINI.md`，追加 `--skip-prompt`）：
   - 自动备份原有 `custom.css`、`custom.js`、`config.json` 与 `GEMINI.md` 至 `~/.gemini/antigravity/theme-backups/graphite-<时间>/`；
   - 复制 `theme/custom.css` 与 `theme/custom.js` 到 `~/.gemini/antigravity/theme-patch/user/`；
   - 将 `theme/config.recommended.json`（`preset: "absolutely"`、`darkPreset: "forest-night"`、`metricsMode: "full"`、`modules.metrics: true`、`modules.i18n: false` 等）合并进 `user/config.json`，保留用户其他字段；
   - 复制 `prompts/GEMINI.md` 到 `~/.gemini/config/GEMINI.md`。
5. 等待约 3 秒确认热重载生效（无需重启）。
6. 向用户同步 3 项本地状态提示：
   - 「设置 → 外观」选择深色主题并关闭「跟随系统」（也兼容浅色）；
   - 如需 1080p 完全一致比例，将左侧栏宽度拖到约 **`268px`**；
   - 告知单行 `43px` 顶栏隐藏了顶部文字菜单行，以及恢复与卸载命令；如装有第三方底栏指标胶囊插件（Agy Capsule / Agy Powertools）建议停用。

</details>

### 方式二：下载压缩包 / 本地一键脚本

1. 先按上游说明安装 [chuanban Antigravity 主题补丁](https://github.com/Anarcadia/chuanban-antigravity-theme-patch)，确认主题加载正常。
2. 下载本仓库（点击右上角 **Code → Download ZIP** 解压，或执行 `git clone https://github.com/suzhe-ai/suzhe-graphite.git`）。
3. 在仓库目录运行安装器（自动备份旧文件，写入皮肤、合并推荐配置并同步 `GEMINI.md`，约 2.5–3 秒热生效，**无需重启**）：

   ```powershell
   # Windows
   .\install.bat
   ```

   ```sh
   # macOS / Linux
   sh ./install.sh
   ```

4. 在 Antigravity 打开 **「设置 → 外观」**，选择 **深色主题** 并关闭 **「跟随系统」**；如需 1080p 演示比例，将左侧栏拖到约 `268px`。

#### 安装器命令行参数

| 命令 | 作用 |
|---|---|
| `node scripts/install.mjs --dry-run` | 演练模式：只打印将要合并的配置与目标路径，**零文件写入** |
| `node scripts/install.mjs --skip-prompt` | 只安装主题皮肤与推荐配置，不改动 `~/.gemini/config/GEMINI.md` |
| `node scripts/install.mjs --home <目录>` | 指定自定义用户主目录（用于沙箱测试或多环境验证） |
| `node scripts/uninstall.mjs --backup <目录>` | 从指定的历史备份目录精确还原 |

## 卸载

```powershell
# Windows
.\uninstall.bat
```

```sh
# macOS / Linux
sh ./uninstall.sh
```

卸载脚本会读取备份目录中的 `manifest.json`，**字节级还原**安装前的 `custom.css`、`custom.js`、`config.json` 与 `GEMINI.md`（若安装前本机不存在这些文件则自动清理，并兼容 `1.0.x` 旧备份）。

## 架构与安全保障

```text
Google Antigravity (Electron · React · Tailwind)
├── ~/.gemini/antigravity/theme-patch/
│   ├── core/          上游 chuanban 补丁运行时（MIT） ← 永不修改，安全跟随上游升级
│   └── user/          用户扩展层                      ← suzhe-graphite 仅写这里
│       ├── custom.css       4,183 行 · 152.9 KB（深/浅双色设计系统）
│       ├── custom.js        2,940 行 · 122.6 KB（7 大运行时子系统）
│       └── config.json      增量合并推荐键，保留用户已有字段
├── ~/.gemini/config/
│   └── GEMINI.md            配套全局协作提示词（可用 --skip-prompt 跳过）
└── ~/.gemini/antigravity/theme-backups/
    └── graphite-<timestamp>/   每次安装自动落盘 + manifest.json 事务清单
```

- **100% 本地运行**：无任何外发网络请求、无遥测上报、无远端脚本拉取、无第三方字体外链（`googleFonts: false`）。
- **零私有信息**：发布前经全仓库文本隐私扫描（零账号、路径、Token、IP、私人规则），仅包含通用公开代码与规则。
- **完整沙箱验证**：每次发版均直接下载 GitHub `main.zip` 验证 SHA-256 哈希，并执行 `--dry-run`、全新安装/卸载、覆盖升级/字节级还原、`--skip-prompt` 四组端到端测试。

## 兼容性与微调说明

- **如何恢复顶部文字菜单栏**：为实现与 Claude 桌面端一致的单行 `43px` 顶栏，默认隐藏了 `Antigravity / Workspace / View / Window` 行。如需恢复，删除 `~/.gemini/antigravity/theme-patch/user/custom.css` 末尾的 `Claude-style single 43px title row` 整段规则，保存后 3 秒热生效。
- **第三方底栏指标插件**：如 Agy Capsule、Agy Powertools 的指标胶囊会与底栏布局冲突并显著拉高样式重算成本，建议停用。
- **上游内置 `metrics` 模块**：自 `1.1.0` 起推荐配置默认开启 `modules.metrics: true` 与 `metricsMode: "full"` 以驱动右侧用量栏；其高开销的全局 CSS 失效规则仍由 `custom.js` 自动剔除。
- **关于本地 UI 状态**：右侧用量栏在新机器上默认折叠 `输出速度 / 缓存 / Token`（点标题即可展开）；左侧栏推荐手动拖至 `~268px`；深/浅色均已适配，以深色石墨主调为基准。
- **上游版本更新**：若 Antigravity 更新调整了局部 DOM 结构，受影响位置会自动回退为原生外观，不影响核心功能，欢迎提 Issue。

## 仓库目录

```text
suzhe-graphite/
├── theme/
│   ├── custom.css               设计系统：深/浅双色、43px 顶栏、ClearType 排版、组件与动效
│   ├── custom.js                运行时层：7 大子系统（单总线 1 Observer + 1 定时器）
│   └── config.recommended.json  安装时增量合并的推荐补丁配置
├── prompts/
│   └── GEMINI.md                配套 Antigravity 全局工程协作与输出风格提示词
├── scripts/
│   ├── install.mjs              自动备份、写入皮肤、合并配置与安装 GEMINI.md
│   └── uninstall.mjs            基于 manifest.json 的字节级无损还原
├── tools/perf/
│   └── bench.mjs                CDP 性能预算与失效规则检查工具
├── docs/
│   ├── ARCHITECTURE.md          分层架构与选择器约束
│   ├── DESIGN.md                基础设计规范
│   ├── PERFORMANCE.md           Blink 样式失效排查与优化记录
│   ├── banner.png               项目横幅
│   └── compare.png              1.1.0 原版对比演示图
├── install.bat / install.sh     一键安装入口（透传所有 CLI 参数）
├── uninstall.bat / uninstall.sh 一键卸载入口（透传所有 CLI 参数）
├── CHANGELOG.md                 完整版本更新日志
├── LICENSE / NOTICE             Apache-2.0 协议与商标声明
└── package.json
```

## 参与贡献

- 架构说明见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)，性能排查见 [docs/PERFORMANCE.md](docs/PERFORMANCE.md)，基础设计规范见 [docs/DESIGN.md](docs/DESIGN.md)，历史变更见 [CHANGELOG.md](CHANGELOG.md)。
- PR 硬约束：不修改上游 `core/`、不引入 `:has()` 或生效的 `backdrop-filter: blur()`、不引入 `.5px` 字号、不新增多余的 `MutationObserver` 或轮询定时器、不引入外部网络请求或私有路径。
- 提交前可在 Antigravity 空闲运行时执行 `node tools/perf/bench.mjs` 核查全局失效规则（必须为 `0`）与 Markdown 样式表去重（必须为 `0`）。

## 交流

| | |
|---|---|
| 官网 | [suzhe.ai](https://suzhe.ai) |
| Telegram 交流群 | [t.me/suzheaichat](https://t.me/suzheaichat) |
| Telegram 官方频道 | [t.me/suzheaichannel](https://t.me/suzheaichannel) |
| Telegram 联系苏哲 | [@RJ_HeatDeath](https://t.me/RJ_HeatDeath) |
| QQ 群 | 1131825420 |

欢迎提 Issue 和 Pull Request。

## 协议

[Apache License 2.0](LICENSE)。「苏哲 AI」等名称和标志不在授权范围内，详见 [NOTICE](NOTICE)。

## 致谢

- [chuanban Antigravity 主题补丁](https://github.com/Anarcadia/chuanban-antigravity-theme-patch)（MIT）：提供运行时注入、热重载、本地只读指标存储与中文本地化，`suzhe-graphite` 构建在它的 `user/` 扩展层之上。
