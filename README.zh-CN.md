<p align="center">
  <img src="docs/banner.png" alt="苏哲 Graphite：中性石墨设计层 · ClearType 清晰排版 · 实测渲染优化" width="100%">
</p>

<p align="center">
  <a href="README.md">English</a> · <b>简体中文</b>
</p>

<p align="center">
  <a href="https://github.com/suzhe-ai/suzhe-graphite/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/suzhe-ai/suzhe-graphite/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="License: Apache-2.0" src="https://img.shields.io/badge/license-Apache--2.0-0071e3"></a>
  <img alt="Google Antigravity 2.34–2.43+" src="https://img.shields.io/badge/Antigravity-2.34--2.43%2B-1d1d1f">
  <img alt="Version 1.7.42" src="https://img.shields.io/badge/version-1.7.42-6e6e73">
  <img alt="5 语种本地化" src="https://img.shields.io/badge/i18n-EN%20%C2%B7%20%E7%AE%80%20%C2%B7%20%E7%B9%81%20%C2%B7%20JA%20%C2%B7%20KO-4c8bf5">
  <img alt="Node.js 22+" src="https://img.shields.io/badge/node-%3E%3D22-3c873a">
  <img alt="Dark & Light" src="https://img.shields.io/badge/theme-Dark%20%26%20Light-303030">
  <img alt="零 :has()、blur() 与 .5px 字号" src="https://img.shields.io/badge/CSS-0%20:has()%20%C2%B7%200%20blur()%20%C2%B7%200%20.5px%20font--size-c6613f">
</p>

<h1 align="center">苏哲 Graphite（suzhe-graphite）</h1>

<p align="center">
  <b>面向 Google Antigravity 桌面端的中性石墨设计层、渲染性能补丁与可选协作提示词。</b><br>
  自带零依赖本地回环 CDP 热注入引擎（<code>scripts/daemon.mjs</code>），裸机直装无需任何第三方补丁：模块化源码、零依赖构建与静态检查、自动化安装回归测试、三系统 GitHub Actions CI，以及一条命令字节级还原。
</p>

<p align="center">
  <a href="#安装">快速安装</a> ·
  <a href="#方式一直接把链接发给-ai-agent-自动安装推荐">AI Agent 一键装</a> ·
  <a href="#为什么选择-suzhe-graphite">核心对比</a> ·
  <a href="#核心工程细节">工程细节</a> ·
  <a href="#多平台支持矩阵">平台矩阵</a> ·
  <a href="#多语言与汉化说明">多语言说明</a> ·
  <a href="#架构与安全保障">架构安全</a> ·
  <a href="#检查更新与升级">升级指南</a> ·
  <a href="#卸载">一键还原</a>
</p>

---

<p align="center">
  <img src="docs/compare.png" alt="同一个应用、同一段对话。左：Antigravity 默认；右：装了苏哲 Graphite。" width="100%">
  <br><sub>同一个应用、同一段对话（左：Antigravity 默认；右：苏哲 Graphite v1.7.42 Windows 深色实装——单行 44px 顶栏、左下角账户套餐与额度圆环、6×6px 侧栏同频锁相呼吸圆点与纯净实心蓝点、同会话多图滚轮与四向键盘连续预览、自动配齐可变 Inter + Noto Sans SC + Google Sans Code 高定排印含 0.9em 跟随粗体行内代码与 24px 中文行高、单总线零重排简体中文汉化与右下角「界面语言 [中文 | EN]」分段开关、Antigravity 2.43.0 外链图与工作区信任新表面适配、0.1ms 零整树失效侧栏与主页秒切含温热首帧直出与守护进程预览页隔离、长文本第 0 帧零闪现 .txt 卡片、回车与尾卡一键直发零弹跳、2s 门控自适应平滑 token 计数与全运行状态栏、Invalid embed 零闪现门禁、零重载池化尾卡、步进汇聚步骤清单、3s S 曲线双层合成层 GPU 扫光、保持现状自动止停与剔除等待计时器、首页防撞底栏与齐平 Ask 占位、左下角目录菜单与高对比度单行 Usage 用量栏）。</sub>
</p>

> [!NOTE]
> **独立开源声明**：本项目由 [苏哲 AI](https://suzhe.ai) 独立原创与维护，与 Google 及任何第三方厂商均无关联。所有中性灰阶色板、高定字体排版体系、渲染性能优化脚本、内联几何矢量与文档均为苏哲 AI 原创实现，**仓库本身不提交任何第三方字体二进制、品牌素材、运行时外发请求或私有配置**。运行 `install.mjs` / `update.mjs` 时会自动从官方镜像拉取并经 SHA-256 校验安装 SIL OFL-1.1 开源可变字体套件（`Inter`、`Noto Sans SC`、`Google Sans Code`）至当前用户字体目录与本地回环缓存（支持 `--skip-fonts` 跳过），确保每台电脑开箱即享完全一致的 `wght 360` 可变字重清晰度且运行时 100% 本地离线。

## 一眼看懂：关键实测指标

运行时指标采集自 Windows 11（`1920×1080` / 96 DPI / 1× 缩放，Antigravity 2.42.0，240Hz 显示器）；静态计数每次推送由 `node scripts/lint.mjs` 自动核验：

| 维度 | 实测结果 | 说明 |
|---|---|---|
| **顶栏高度与对齐** | **单行 `44px` · `cy = 22.0px`** | 平台自适应（`data-cd-os` / `data-cd-win-controls`）：Win/Linux 统一 5 轨折叠原生菜单行（全部 15 个控件 `±0.0px`）；macOS 保留原生红绿灯安全区与画布底色 |
| **Windows ClearType 覆盖** | **`76.3% – 91.4%` 全五区命中** | 输入框从 `14.1%` 提升至 `90.6%`（占位符 `91.4%`、输入文字 `80.5%`、模型栏 `87.4%–91.8%`） |
| **静态 CSS 硬门禁** | **`0` `:has()` · `0` `blur()` · `0` `.5px` 字号 · `0` 死覆写** | `13,253` 行（`497.9 KB`，拆自 `src/css/` 9 个模块），零 `font-weight: 450`、`0` 条死覆写声明（`scripts/css-parse.mjs`）、`0` 条全局 `:last-child` / `:not([data-cd-switching])` 整树失效规则、`0` 条 `:is(*` 通用通配符 |
| **DOM 插入与切页重排** | **全 7 区 `0.0 – 0.4 ms` · 切页属性 `0.1 ms`** | 活体 Antigravity `2.43.0` 实测：`view[data-cd-switching]` `0.1ms / 0.0ms`、`vp[data-cd-vp-hydrating]` `0.1ms / 0.1ms`、`body[data-cd-page="home"]` `3.8ms / 4.1ms`（较此前降幅 `97.9% – 99.9%`） |
| **状态与扫光流畅度** | **`0%` 静止帧 · `3s` S 曲线扫光 · `0ms` 锁相侧栏呼吸点** | 双层 `3000ms` S 曲线纯 GPU 扫光（扫光 CPU `-94%`）+ `1.2s` 同频锁相 `6×6px` 侧栏呼吸圆点（执行中与后台挂起统一）+ `2s` 静默门槛 `100ms` 自适应平滑 token 计数与等待隔离计时 |
| **运行时调度开销** | **`1` Observer + `1` 定时任务** | `19,777` 行（`1,029.7 KB`，拆自 `src/js/` 25 个模块），**9 个子系统**统一挂在单总线 `_bus`（含 `__cdPatchGen` 代际防重互斥）；全链路 FastDOM 读写分离 |
| **中文界面汉化与多语言** | **5 语种（`71` 键）+ `7,801` 条简体中文 UI 词典** | 默认按系统语言自动启停单总线零重排简体中文汉化（零改 `app.asar`，`1.9ms` 无损切回英文），右侧用量栏底角提供「界面语言 `[中文 \| EN]`」分段开关，CI 自动校验多语一致与 MIT 署名 |
| **自动化质量保障** | **102 项 `node:test` · 三系统 CI** | `build:check`、`lint`（含 5 语种一致性与词典/署名门禁）、80 项主题不变量与 22 项裸机安装/热注入/离线升级回归测试在 `ubuntu-latest`、`macos-15-intel`、`windows-latest`（Node 22）并行验证 |
| **无源码注入透明计数** | **`5,526` `!important` · `10` 处非字号 `.5px`** | 为压过上游带 ID 加权的样式，使用 `2,263` 处 3 级 / `997` 处 4 级 `#cd` 优先级前缀；边框/遮罩保留 `10` 处 `.5px` 细线（均由 `npm run lint` 持续追踪） |

## 为什么选择 suzhe-graphite？

常见桌面端皮肤往往只改背景色与圆角，容易带来字体发糊、样式重算飙升或滚动异常。`suzhe-graphite` 聚焦日常高频使用中的 **8 个具体工程问题**：

| 场景 / 痛点 | 原版 Antigravity 或普通 CSS 皮肤 | `suzhe-graphite 1.7.42` |
|---|---|---|
| **顶部“双额头”与 macOS 黑条** | 菜单行 + 标题栏叠两层；粗暴折叠会导致 macOS 顶部出现黑条 | **平台自适应 `44px` 顶栏**：Win/Linux 统一 5 轨合并为单行拖动区（`cy = 22.0px`，`±0.0px`）并停靠三键；macOS 保留原生安全区、衔接 `var(--cd-surface-0)`，无自定义三键时不留 `104px` 右侧空位 |
| **离线 / 网络受限时模型图标消失** | 远端 `gstatic.com` 图标失败时 React `onError` 静默卸载 `<img>` 变空白 | **离线几何 SVG 回退**：仅当原生 `<img>` 缺失或 `naturalWidth === 0` 时渲染原创内联四角星（`data:image/svg+xml`），正常加载时零干预 |
| **Windows 1080p 发糊发虚** | 半透明渐变层 + 圆角编辑器底 + `.5px` 字号 + `450` 伪粗体触发灰度抗锯齿 | **全五区 DirectWrite ClearType 校准**：拆离渐隐伪元素、不透明纯色底、整数字号与 `font-synthesis: none`（同时保留 macOS Retina `antialiased`） |
| **长对话回车发送后黑屏空白** | 强压底部占位破坏 `AutoScroll` 契约，必须手滚一下才刷新 | **根因布局修复**：预留写回 `contentRef` 内部（`scrollHeight === contentRef.offsetHeight`），取消冲突 `minHeight` 动画，连续发送 `5/5` 零空白 |
| **状态点与扫光主线程掉帧** | `background-position` 扫光每 `2.5s` 触发 `606` 次重算，停顿关键帧生成时卡顿 | **纯 GPU 合成器通道**：`-webkit-mask-clip: text` + `translate3d` 扫光（扫光主线程开销直降 **94%**）搭配纯合成层状态关键帧 |
| **切焦点/插节点整页卡顿** | `:not(:has())`、`:has(:empty)`、~40 条 `:has(:focus-visible)` 触发整页重算 | **3 层 Blink 选择器优化**：全局失效规则清洗 + `:is()` 布隆过滤器展开 + 指针态 `:has(:focus-visible)` 停泊 |
| **提示词越界覆盖顾虑** | 要么缺少协作提示词，要么默认覆盖用户原有 `GEMINI.md` | **安全显式启用双语提示词**：默认安装仅改主题与配置；需要配套提示词时显式加 `--with-prompt`（中文）或 `--prompt-lang en`（英文），自动备份 |
| **巨型单文件难维护、难回滚** | 几千行堆一起无 lint 无测试；手改核心文件易被升级冲掉 | **模块化 `src/` + 事务化备份**：零依赖 `build` / `lint` / `test` + 基于 `manifest.json` 的字节级还原 |

## 核心工程细节

### 01 · 视觉系统与深浅双色校准

- **中性石墨深色主调**：画布 `#191919`、侧栏 `#1F1F1F`、无框用户气泡 `#262626`、任务/审批卡 `#202020`、输入舱 `#2C2C2C` + `#C6613F` 陶土发送键、高对比 `#ECECEC` / `#FFFFFF` 正文（`14.88:1 – 17.58:1` WCAG AAA）；层级仅靠不透明实色明度区分，不使用半透明叠层与 `backdrop-filter: blur()`。
- **纯中性白灰浅色全组件适配**：全仓内置 `367` 组 `body:not(.dark)` 覆写规则，主画布 `#FFFFFF`、侧栏 `#FAFAFA`、选中态 `#E8E8E8`、边框 `#EBEBEB`，顶栏、侧栏、右侧用量栏、输入框、引用块、语法高亮、告警块、图片灯箱与步骤卡片保持一致风格。
- **组件细节**：关键深色表面 `1px` 顶部内高光；代码块去“框套框”合并为单一表面；引用块微卡片（`#1F1F1F` + `2px` 左侧竖条）；中文斜体转正弱化（`#B8B8B8`）避免黑体机械倾倒；行内组件 `Open in tab` 按钮移入外侧留白槽；设置弹窗隐藏不生效项。
- **零跳动长消息气泡**：超长用户消息气泡锁定 `max-height: 360px` 内部滚动，点击/失焦零高度跳变，单行稳定 `42px`。

### 02 · 平台自适应 `44px` 顶栏与空间比例

按 `1920×1032` 视口校准，并在运行时检测平台与自定义窗口三键（`data-cd-os` / `data-cd-win-controls`）：

| 区域 | 尺寸 / 规格 | 工程细节 |
|---|---|---|
| **顶部窗口行（Win / Linux）** | 高度 `44px` | 隐藏 `Antigravity / Workspace / View / Window` 文字菜单行并归零全部 5 轨 `--titlebar-row-top-padding` / `--strip-top-padding`；标题栏与侧栏顶部空白区均为 `-webkit-app-region: drag`，全部 15 个交互按钮为 `no-drag` 且统一 `cy = 22.0px`（`±0.0px`） |
| **顶部窗口行（macOS）** | 保留原生安全区 | 不折叠 `.agy-shell > .shrink-0.flex`，背景统一为 `var(--cd-surface-0)`（暗 `#191919` / 浅 `#FAF9F6`），消除顶部黑条 |
| **右上角按钮组** | 间距 `4px` · 隔断 `12px` | 仅当 `data-cd-win-controls="1"` 时保留右侧 `104px`；修复 `toggle-aux-sidebar` 重叠及 `#1F1F1F` 接缝；窗口三键 SVG 统一 `13×13`、`svgCy = 22.0px` |
| **三栏宽度** | 左 `268px` · 正文 `733px` · 右 `327px` | 左侧栏分组左对齐带折叠箭头、修复首行文字裁切、滚动条顶部对齐 |
| **底部悬浮胶囊输入框** | `765 × 43px`（单行） | 正常网络下保留原生彩色 Gemini 图标，远端 `gstatic.com` 失败时启用内联几何四角星回退；`#F5F5F5` 模型名；屏蔽 tooltip 闪烁；修复暗色语音图标 `<path>` 发黑与阴影框；`+` 与右侧按钮垂直居中（`cy = 965`） |
| **运行态底部留白** | `--cd-composer-h + 64px` | 相比早期 `+28px` 抬高 `36px`（状态行底边距输入框 `65px`，文字距输入框 `~74px`）；移除遮挡状态行的重复 `48px` 原生渐隐层，仅保留 `22px` `::before` 渐隐条；存在 `Queued Messages` 卡片时自动跟随抬高 |

### 03 · Windows 1080p DirectWrite ClearType 校准

在 1080p（96 DPI / 1×）Windows 屏幕上，只要文字落在透明合成层、`will-change: transform` 层或带圆角的背景层上，Chromium 就会把 DirectWrite LCD 亚像素渲染静默降级为灰度抗锯齿。

我们定位并处理了全部 **3 个底层诱因**：
1. **拆离渐变遮罩**：把输入框顶部 `22px` 渐隐抽到独立 `::before` 伪元素，让承载输入区与模型栏的主容器拥有 **100% 不透明纯色背景 `#191919`**。
2. **安全提升合成层**：主容器使用 `will-change: opacity`（而非禁用 LCD Text 的 `will-change: transform`），防止被原生 `z-20` 透明覆盖层压扁合并。
3. **方角编辑器内底 + 整数字号**：将 `[data-lexical-editor="true"]` 设为 `border-radius: 0` 的纯色 `#303030` 矩形（完整包在圆角胶囊内），全站清零 `.5px` 字号与 `font-weight: 450` 并启用 `font-synthesis: none`。在 macOS HiDPI（`≥ 1.5dppx`）下保持 `-webkit-font-smoothing: antialiased`，不影响 Windows。

| 屏幕区域（Windows 1080p / 1×） | 字体与字号 | 实测 ClearType 彩色亚像素占比 |
|---|---|---|
| **左侧边栏列表** | Segoe UI + Microsoft YaHei · `14px` | **`84.1%`** |
| **对话正文** | Segoe UI + Microsoft YaHei · `16px / 21px`（段距 `11px` / 列表距 `4px`） | **`76.3% – 79.9%`** |
| **用户消息气泡** | Segoe UI + Microsoft YaHei · `16px / 22px` | **`80.4%`** |
| **右侧用量栏** | Segoe UI + Microsoft YaHei · `14px` / `tabular-nums` | **`79.6%`** |
| **底部输入框与模型栏** | 占位符 / 输入文字 `15px` · 底栏 `12px` | **`90.6%`**（优化前 `14.1%`；占位符 `91.4%`、输入 `80.5%`、底栏 `87.4%–91.8%`） |

<sub>*判定口径：`max(|R−G|, |G−B|, |R−B|) ≥ 10` 的非背景文字像素占比；平台字体经 CDP `CSS.getPlatformFontsForNode` 确认命中 `Microsoft YaHei` + `Segoe UI` + `Consolas`。*</sub>

### 04 · 合成器线程微动效与状态指示器

- **纯 GPU 思考扫光（`cd-shimmer-band`）**：保持底层 `.shimmer-text-content` 静止渲染，叠加精确对齐的 `.cd-shimmer-clone`（`-webkit-mask-clip: text`）并通过 `::after` `120°` 高光带纯 GPU `transform: translate3d(-62.5%,0,0) → translate3d(-12.5%,0,0)` 平移，240Hz 下将扫光边际主线程重算开销直降 **94%**（`~190ms → ~11ms` / `2.5s`），并复用唯一 `rootObserver` 同步文本变化。
- **25 帧多态状态指示标**：暖陶土色（暗色 `#D97757` / 浅色 `#C6613F`）纯 CSS 合成器关键帧覆盖 `thinking / running / reading / editing`，零常驻 WAAPI 泄漏，具备 `380ms` 跨步防闪保持与窗口失焦自动暂停。
- **行内五语 `/compact` 压缩回执**：发送 `/compact` 即刻补齐前 5 秒静默期的 `正在压缩上下文…` 脉冲行，完成 `0ms` 切为 `✓ 上下文已压缩` 并点亮右侧绿色 `已压缩` 徽标。
- **2× 超采样彗星加载环**：`28×28px` 锥形渐变环缩放到 `14×14px`（`scale(0.5)`），`1.45s linear` 匀速旋转，消除 1× 屏锯齿。
- **三态步骤清单卡片（`[data-testid="step-plan"]`）**：`#191919` 实底 + `1px solid #262626` 外框，统一 `done`（实心灰圆勾）/ `in_progress`（彗星环 + `#ECECEC`）/ `pending`（虚线空心圆 + `#8E8E8E`）。
- **波浪线 `New` 未读分隔线**：`12×6` 静态 SVG 正弦瓦片（零动画开销），仅在真实离开当前激活窗格（`pointerdown` 快照 + `300ms` 防抖 + 隐藏 `≥1s`）且产生新内容时出现，发送下一条消息自动收起。
- **无障碍尊重**：全站 3 处 `prefers-reduced-motion` 降级与 `DotEngine` 静态回退，仅对 `transform` 和 `opacity` 做动画，不触发布局重排。

### 05 · 右侧实时用量栏（`Ctrl+Shift+U`）

- 直接读取 Antigravity 原生内存态 `agentStateProvider` 与 `modelQuotaApi`，零第三方补丁依赖、零外部数据库轮询，实时展示 **会话（模型 / 状态 / 轮次）、上下文占用、输出速度（`tok/s` 与 `TTFT`）、缓存命中率、Token 用量明细与模型额度**。
- **默认折叠留白**：当 `localStorage` 无用户自定义记录时，默认只展开 `会话` 与 `上下文`，折叠 `输出速度 / 缓存 / Token`（折叠栏右侧保留一行精简数值摘要），点击即开即收。
- **流式防抖节流与 Overview 优先让位**：流式生成期间最高约 `480ms` 刷新一次并做内容 diff 跳过无变化重绘；内置 **5 语种（`en` / `zh-CN` / `zh-TW` / `ja` / `ko`）** 自动跟随、双向回退标签映射与底部一键切换按钮；当官方 `Overview` 卡片弹出时自动折叠用量栏（1080p 下与正文保留 `131px` 清晰间距，零遮挡），关闭后自动恢复，也可在 `Overview` 展开时直接点用量图标或按 `Ctrl+Shift+U` 切回。

### 06 · Blink 样式失效优化与 7 大运行时子系统

`theme/custom.js`（`11,539` 行）由 `src/js/` 下 **10 个源码模块**构建而成，将 **7 个子系统**统一挂在 `_bus` 调度总线上（全页仅 **`1` 个根 `MutationObserver`** + **`1` 个后台自动暂停的兜底 `setInterval`**），热重载时通过 `ctx.onCleanup` 完整释放所有监听、包装与 DOM 属性：

| 子系统 | 解决的问题 | 机制与实测效果 |
|---|---|---|
| `initGraphite` | 原生/上游样式表整页失效 &amp; 每条消息重复插 `<style>` | 删除 `:not(:has())`（插入 `125ms → 0.3ms`）、`:has(:empty)`（`30–90ms` 周期卡顿）与最右侧 `:not()` 链（`40ms → 0.2ms`）；Markdown 样式去重为单份 `#cd-md-shared`；`--cd-sidebar-w` 只写标题栏自身 |
| `initSelectorOptimizer` | 顶层 `:is(...)` 在关键位置导致 Blink 无法分桶匹配 | 词法扫描展开顶层 `:is()` 列表命中 Blink 祖先布隆过滤器，用恒真 `:not()` 保持**精确优先级**，丢弃主窗口永不命中的 plugin 规则，并在替换前校验匹配元素集合完全一致 |
| `initFocusHasModality` | 原生 ~40 条 `:has(:focus-visible)` 在焦点变化时重算整窗（`2,600+` 元素，`13–60ms`） | 鼠标操作期间停泊为惰性占位规则，按下 `Tab` 键立即完整恢复，保留键盘无障碍焦点框 |
| `initLayoutFixes` | 长对话回车发送后空白屏 &amp; 离线模型图标缺失 | 底部预留写入 `contentRef`（`scrollHeight === contentRef.offsetHeight`），`stabilizeAfterSend` 取消冲突 `minHeight` 动画，`ResizeObserver` 同步 `--cd-composer-h`，并在远端 `gstatic.com` 图标失效时启用内联四角星回退 |
| `initUsageRail` | 实时监控与低开销平衡 | 包装 `__ag_render_metrics`，流式节流 + diff 跳过，默认折叠明细，支持 `Ctrl+Shift+U` 与中英切换 |
| `initStatusStages` | 状态动效掉帧 &amp; 按钮 tooltip 闪烁 | `DotEngine` 合成器线程循环 + 切入运行态会话即时进度提示 + 预抑制模型/设置按钮 hover tooltip |
| `initNewDivider` | 多会话并行切换时找不到新消息起点 | 捕获切离前快照 + `300ms` 防抖 + `≥1s` 隐藏门槛，插入波浪 `New` 分隔线并在发送后清除 |

<sub>*完整性能定位方法与失效追踪说明见 [docs/PERFORMANCE.md](docs/PERFORMANCE.md)。*</sub>

### 07 · 可选双语全局协作提示词（`prompts/GEMINI.md` & `prompts/GEMINI.en.md`）

默认安装**不会修改 `~/.gemini/config/GEMINI.md`**。如果你希望同时复刻我们的工程协作输出节奏，请显式传入 `--with-prompt`（中文：[prompts/GEMINI.md](prompts/GEMINI.md)）或 `--with-prompt --prompt-lang en`（英文：[prompts/GEMINI.en.md](prompts/GEMINI.en.md)），安装前会自动备份原有文件，卸载时字节级还原：

- **五步执行节奏**：`短句确认 → 干活 → 阶段播报 → 实测验收 → 简洁交付`
- **零机械报幕 / 零 AI 套话**：不输出客套填充语，不机械报幕工具名，只汇报里程碑与实测现象
- **先验收再交付**：不凭猜测宣布完成，先实测构建、接口或渲染结果
- **纯问答例外**：只提问或讨论时直接给结论
- **全自动官方技能与原生工具智能调度**：按任务难度自主选用内置技能、子代理（`research`、`image-generator`、`self`）、`run_workflow` 多代理并发编排、Chrome DevTools 专项调试与定时自动化，并支持未来官方更新及新装插件技能的动态识别，无需手动切换 `/` 命令

## 多语言与汉化说明

`suzhe-graphite` 内置**单总线零重排简体中文界面汉化引擎**（`src/js/65-ui-i18n.js` + `theme/i18n.zh-CN.json`，清洗合并自 MIT 开源社区词典共 7,801 条纯 UI 词条，合规署名见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)），**零篡改 `app.asar`**、免重启热生效、升级不掉：

| 机制 | 使用方式 | 说明 |
|---|---|---|
| **按系统语言自动启停（`uiLang: "auto"`）** | 中文系统默认开启简体中文界面，英文系统默认保持原生英文 | 英文态零词典解析与零 DOM 扫描；中文态严格排除 Markdown 正文、代码块、用户气泡、项目名、对话标题、模型名与切换帧（`data-cd-switching="1"`），绝不误翻、不拖慢 240Hz 帧率。 |
| **右下角全局「界面语言 `[ 中文 \| EN ]`」分段开关** | 点击右侧用量栏最底部的 `中文` / `EN` 分段钮 | **一键切换整个 Antigravity 界面与用量栏语言**（零重载，`WeakMap` 无损还原英文仅 `1.9ms`），自动记住偏好。 |
| **命令行与自定义词条** | 安装/升级传 `--ui-lang <auto\|zh\|en>`，或在 `user/config.json` 设 `uiLang`（支持 `user/i18n.override.json` 自定义覆写） | 自有 UI 组件（用量与额度栏 `71` 键、`/compact` 压缩回执、未读分隔线、`.txt` 卡片、步骤面板与状态动词）继续保持 **`en` · `zh-CN` · `zh-TW` · `ja` · `ko`** 五语同步。 |

<sub>*CI（`npm run lint`）会在每次推送时自动校验 5 语种 `71` 键对齐、`{n}` 占位符、`theme/i18n.zh-CN.json` 词典洁净度与 `THIRD_PARTY_NOTICES.md` MIT 署名完整。*</sub>

## 多平台支持矩阵

| 平台 / 显示器 | 安装器与 CI | 实机 UI 状态 | 说明 |
|---|---|---|---|
| **Windows 11 · `1920×1080`（1× / 96 DPI）** | CI 自动验证（`windows-latest`） | **已实机完整验证** | 主要基准环境；单行 `44px` 顶栏（`cy = 22.0px`）、五区 ClearType 与纯 GPU 扫光均已实测 |
| **macOS（Apple Silicon / Intel）** | CI 自动验证（`macos-15-intel`） | **安全区与 Retina 已合入 · 欢迎实机反馈** | 安全区保留、`var(--cd-surface-0)` 顶部衔接、跳过右侧 `104px` 留白与 Retina 抗锯齿已通过 DOM 模拟验证，等待外部 macOS 实机截图确认 |
| **Linux（X11 / Wayland）** | CI 自动验证（`ubuntu-latest`） | **欢迎社区实测** | 根据 `data-cd-win-controls` 自动决定是否保留右侧三键空位 |
| **高分屏 / 4K（`150%–200%`）** | — | **欢迎社区反馈** | 全站整数字号保证缩放一致；如有对齐偏移欢迎带截图提 Issue |

## 环境要求

- **Google Antigravity**：`2.34` 或更高版本（已在 `2.43.0` 上完整实测；与内置 `/theme` 配色插件互补，并刻意保持不透明纯色画布以保 ClearType 清晰度与 240Hz 帧率）
- **Node.js**：`22` 或更高版本（**裸机直装，零第三方补丁依赖、零 `npm install`**）

## 安装

### 方式一：直接把链接发给 AI Agent 自动安装（推荐）

按你的需要任选一句发给 Antigravity / Claude Code / Codex：

**只装皮肤与推荐配置（默认，不动你的 `GEMINI.md`）：**

```text
请帮我按 https://github.com/suzhe-ai/suzhe-graphite 的说明安装最新版本（只装皮肤和推荐配置，保留我现有的 GEMINI.md），装完核对热注入生效。
```

**完整复刻（皮肤 + 推荐配置 + `prompts/GEMINI.md`，使用 `--with-prompt` 并自动备份）：**

```text
请帮我按 https://github.com/suzhe-ai/suzhe-graphite 的说明，带 --with-prompt 完整安装最新版本（包含皮肤、推荐配置和 prompts/GEMINI.md，安装前自动备份），装完核对热注入生效。
```

<details>
<summary>供 AI Agent 直接执行的确定性步骤（点击展开）</summary>

1. 确认 `node -v` 为 `v22+`。
2. 克隆或下载本仓库：`git clone --depth 1 https://github.com/suzhe-ai/suzhe-graphite.git`。
3. 在仓库根目录执行：
   - 仅主题与配置（默认安全模式）：`node scripts/install.mjs`
   - 完整复刻（仅当用户明确要求同步 `GEMINI.md` 时）：`node scripts/install.mjs --with-prompt`
   - 执行动作：
     - 自动部署自研零依赖本地回环热注入引擎至 `~/.gemini/antigravity/graphite/daemon.mjs`，清理冲突的旧版主题守护进程，并配置开机后台守护与本地回环 `--remote-debugging-port=0` 启动参数；
     - 自动校验 SHA-256 并安装三套 SIL OFL-1.1 开源可变字体（`Inter`、`Google Sans Code`，Windows/Linux 同步配齐 `Noto Sans SC`）至用户级字体目录（免管理员/零 UAC）及 `~/.gemini/antigravity/graphite/fonts/`，配合守护进程本地回环 `@font-face` 零重启即时生效（可用 `--skip-fonts` 跳过）；
     - 自动备份原有 `custom.css`、`custom.js`、`config.json`（仅在传入 `--with-prompt` 时连同备份 `GEMINI.md`）至 `~/.gemini/antigravity/theme-backups/graphite-<时间>/`；
     - 复制 `theme/custom.css` 与 `theme/custom.js` 到 `~/.gemini/antigravity/theme-patch/user/`，并将 `theme/config.recommended.json` 增量合并进 `user/config.json`；
     - 仅在传入 `--with-prompt` 时复制 `prompts/GEMINI.md` 到 `~/.gemini/config/GEMINI.md`。
4. 确认实时热注入已生效（若为全新裸机且安装前已打开 Antigravity，从开始菜单/桌面重开一次客户端即可激活本地回环，后续升级均免重启热生效）。
5. 向用户同步 3 项本地状态提示：
   - 「设置 → 外观」选择深色主题并关闭「跟随系统」（也兼容浅色）；
   - 如需 1080p 完全一致比例，将左侧栏宽度拖到约 **`268px`**；
   - 说明 Windows/Linux 恢复顶部文字菜单行的方法及卸载命令；如装有第三方底栏指标胶囊插件（Agy Capsule / Agy Powertools）建议停用。

</details>

### 方式二：下载压缩包 / 本地一键脚本

1. 下载本仓库（点击右上角 **Code → Download ZIP** 解压，或执行 `git clone https://github.com/suzhe-ai/suzhe-graphite.git`）。
2. 在仓库目录运行安装器（**无需任何前置第三方补丁、无需 `npm install`**）：

   ```powershell
   # Windows — 默认仅安装皮肤与推荐配置
   .\install.bat

   # Windows — 同时安装配套 prompts/GEMINI.md（先自动备份原文件）
   .\install.bat --with-prompt
   ```

   ```sh
   # macOS / Linux — 默认仅安装皮肤与推荐配置
   sh ./install.sh

   # macOS / Linux — 同时安装配套 prompts/GEMINI.md（先自动备份原文件）
   sh ./install.sh --with-prompt
   ```

3. 在 Antigravity 打开 **「设置 → 外观」**，选择 **深色主题** 并关闭 **「跟随系统」**；如需 1080p 演示比例，将左侧栏拖到约 `268px`。

#### 安装器命令行参数

| 命令 | 作用 |
|---|---|
| `node scripts/install.mjs` | 默认：仅安装主题皮肤与推荐配置，**不改动** `~/.gemini/config/GEMINI.md` |
| `node scripts/install.mjs --with-prompt` | 同时安装中文 `prompts/GEMINI.md` 到 `~/.gemini/config/GEMINI.md`（自动备份；等价 `npm run install-full`） |
| `node scripts/install.mjs --with-prompt --prompt-lang en` | 同时安装英文 `prompts/GEMINI.en.md` 到 `~/.gemini/config/GEMINI.md`（等价 `npm run install-full:en`） |
| `node scripts/install.mjs --lang zh` | 以简体中文输出安装器命令行提示（默认 `en`） |
| `node scripts/install.mjs --ui-lang <auto\|zh\|en>` | 设置界面汉化默认策略：`auto`（按系统语言，默认）、`zh`（简体中文）或 `en`（原版英文） |
| `node scripts/install.mjs --skip-prompt` | 向后兼容别名，强制跳过 `GEMINI.md`（同时传入时优先于 `--with-prompt`） |
| `node scripts/install.mjs --dry-run` | 演练模式：只打印将要合并的配置与目标路径，**零文件写入** |
| `node scripts/install.mjs --home <目录>` | 指定自定义用户主目录（用于沙箱测试或多环境验证） |
| `node scripts/install.mjs --help` | 打印参数说明与用法 |
| `node scripts/uninstall.mjs --backup <目录>` | 从指定的历史备份目录精确还原 |

## 检查更新与升级

为守住零遥测隐私承诺，`suzhe-graphite` 在 Antigravity 运行期间**绝不后台联网或静默推送**。获取更新的两种正规方式：

- **订阅发版通知**：在仓库右上角点击 **Watch → Custom → Releases**（GitHub 自动邮件/站内提醒），或关注 Telegram 频道 [t.me/suzheaichannel](https://t.me/suzheaichannel)。
- **手动一键升级脚本**（**仅在你主动运行时**查询 GitHub Releases API，自动校验产物 SHA-256 前缀、拦截符号链接与 Zip-Slip 路径逃逸，并先自动备份旧版再热生效）：

  ```powershell
  # Windows — 仅检查是否有新版本（不下载、零写入）
  .\update.bat --check --lang zh

  # Windows — 下载、校验 SHA-256、自动备份并升级
  .\update.bat --lang zh
  ```

  ```sh
  # macOS / Linux — 仅检查是否有新版本（不下载、零写入）
  sh ./update.sh --check --lang zh

  # macOS / Linux — 下载、校验 SHA-256、自动备份并升级
  sh ./update.sh --lang zh
  ```

  脚本自动透传 `--with-prompt`、`--prompt-lang en`、`--skip-prompt`、`--dry-run`、`--home <目录>` 等参数；搭配 `--check --json` 可输出结构化 JSON，`--force` 可强制重装。

## 卸载

```powershell
# Windows
.\uninstall.bat
```

```sh
# macOS / Linux
sh ./uninstall.sh
```

卸载脚本会读取备份目录中的 `manifest.json`，**字节级还原**安装前的 `custom.css`、`custom.js`、`config.json`（仅在当次安装写入过 `GEMINI.md` 时才还原/清理它；兼容 `1.0.x` 旧备份）。

## 架构与安全保障

```text
src/（9 个 CSS 模块 + 25 个 JS 模块 + 汉化覆写表 + manifest.json）
  └─ node scripts/build.mjs  ──►  theme/custom.css & theme/custom.js（随仓库提交）
  └─ node scripts/sync-i18n.mjs ──► theme/i18n.zh-CN.json（7,801 条 MIT 词典）

Google Antigravity (Electron · React · Tailwind · 零改动 app.asar)
├── ~/.gemini/antigravity/graphite/
│   ├── daemon.mjs               自研零依赖本地回环 CDP 热注入守护进程
│   └── launch-antigravity.mjs   跨平台无缝回环启动与更新后 --restart 重连工具
├── ~/.gemini/antigravity/theme-patch/user/
│   ├── i18n.zh-CN.json          清洗合并的 MIT 简体中文界面词典（支持 i18n.override.json 覆写）
│   ├── custom.css           深/浅双色 Graphite 设计层
│   ├── custom.js            7 大运行时子系统 · 5 语种 · 原生指标直读
│   └── config.json          增量合并推荐键，保留用户已有字段
├── ~/.gemini/config/
│   └── GEMINI.md            可选配套协作提示词（仅 --with-prompt 时写入）
└── ~/.gemini/antigravity/theme-backups/
    └── graphite-<timestamp>/   每次安装自动落盘 + manifest.json 事务清单
```

- **运行时 100% 本地离线**：无任何外发网络请求、无遥测上报、无远端脚本拉取、无第三方字体外链（`googleFonts: false`）；离线模型图标回退同样为纯内联 `data:image/svg+xml` 几何图形（`scripts/update.mjs` 仅在用户主动手动执行时连接 GitHub）。
- **隐私扫描与 CI 门禁**：每次推送自动在 Linux / macOS / Windows 上运行 `scripts/lint.mjs` 与 62 项 `node:test` 用例，覆盖隐私敏感词扫描、静态性能约束、Markdown 链接、LF 换行及 `src/` 与 `theme/` 逐字节一致性。

## 兼容性与微调说明

- **恢复 Windows / Linux 顶部文字菜单栏**：在非 macOS 平台上，`44px` 顶栏默认隐藏 `Antigravity / Workspace / View / Window` 行。如需恢复，修改 `src/css/80-titlebar-and-calibration.css` 中的单行顶栏区块后执行 `npm run build`（或直接删掉 `~/.gemini/antigravity/theme-patch/user/custom.css` 末尾对应区块），保存后约 3 秒热生效。
- **离线模型选择器图标**：Antigravity 原生从 `gstatic.com` 拉取 `[data-testid="model-selector-icon"]`。当该域名不可达时，`suzhe-graphite` 通过 `data-cd-model-fallback="gemini"` 渲染原创内联几何四角星；网络正常时原生图标完全不受影响。
- **第三方底栏指标插件**：如 Agy Capsule、Agy Powertools 的指标胶囊会与底栏布局冲突并显著拉高样式重算成本，建议停用。
- **原生一等指标直读**：`custom.js` 直接读取 Antigravity 原生 `agentStateProvider` 与 `modelQuotaApi` 实时数据，零第三方补丁依赖、零数据库轮询开销。
- **本地 UI 状态**：右侧用量栏在新机器上默认折叠 `输出速度 / 缓存 / Token`（点标题即可展开）；左侧栏推荐拖至 `~268px`。
- **Antigravity 官方更新后优化还在吗？**：自研守护进程 `~/.gemini/antigravity/graphite/daemon.mjs` 与主题目录 `~/.gemini/antigravity/theme-patch/user/` 均独立于 Antigravity 安装目录之外（不修改 `app.asar`），官方客户端自动升级**不会删掉你的加载器或主题文件**；同时 `daemon.mjs` 会自动检测修复被安装包覆盖的快捷方式，并在应用内更新 `--updated` 冷启动瞬间自动保留代理与回环参数无感重连（也可随时执行 `node scripts/launch-antigravity.mjs --restart`）。若官方重构了某个局部组件的 DOM 类名，仅该部位会自动回退为原生外观、不会崩溃，我们发布补丁后运行 `update.bat` / `update.sh` 即可升级。

## 仓库目录

```text
suzhe-graphite/
├── .github/
│   ├── workflows/ci.yml         三系统 GitHub Actions 工作流（Ubuntu / macOS / Windows · Node 22）
│   ├── ISSUE_TEMPLATE/          结构化 Bug 报告与多平台/高分屏实机验证表单
│   └── PULL_REQUEST_TEMPLATE.md PR 自查清单
├── src/
│   ├── manifest.json            确定性模块拼接清单
│   ├── css/                     9 个 CSS 源码模块
│   └── js/                      10 个 JS 源码模块（5 语种本地化）
├── theme/
│   ├── custom.css               构建后设计层（随仓库提交，支持零依赖 ZIP 安装）
│   ├── custom.js                构建后运行时层（随仓库提交，支持零依赖 ZIP 安装）
│   └── config.recommended.json  安装时增量合并的推荐补丁配置
├── prompts/
│   ├── GEMINI.md                可选配套协作提示词（中文；--with-prompt）
│   └── GEMINI.en.md             可选配套协作提示词（英文；--prompt-lang en）
├── scripts/
│   ├── build.mjs                拼接 src/ → theme/（支持 --check）
│   ├── daemon.mjs               自研零依赖本地回环 CDP 热注入守护进程
│   ├── launch-antigravity.mjs   跨平台本地回环启动与 --restart 无缝重连工具
│   ├── lint.mjs                 静态硬约束、5 语种一致性、产物同步、链接、换行符与隐私检查
│   ├── install.mjs              自动备份、部署自研守护进程、写入皮肤与可选双语提示词
│   ├── update.mjs               手动 GitHub Release 检查与 SHA-256 校验升级器
│   └── uninstall.mjs            基于 manifest.json 的字节级无损还原与实时卸载
├── tests/
│   ├── installer.test.mjs       20 项 node:test 自动化测试（含独立守护进程与离线 Mock 更新器）
│   └── theme-invariants.test.mjs 42 项 CSS/JS 设计、动效、纯 GPU 扫光与选择器不变量单测
├── tools/perf/
│   └── bench.mjs                CDP 性能预算与失效规则检查工具
├── docs/
│   ├── ARCHITECTURE.md          分层与模块化架构说明
│   ├── DESIGN.md                设计与变量规范
│   ├── PERFORMANCE.md           Blink 样式失效排查与优化记录
│   ├── banner.png               v1.7.10 纯黑旗舰横幅（2560×1280）
│   └── compare.png              v1.7.10 原版对比旗舰展示图（3200×1400）
├── install.bat / install.sh     一键安装入口（透传所有 CLI 参数）
├── update.bat / update.sh       手动一键升级入口（透传所有 CLI 参数）
├── uninstall.bat / uninstall.sh 一键卸载入口（透传所有 CLI 参数）
├── .editorconfig / .gitattributes  统一缩进与 LF / CRLF 换行规范
├── CHANGELOG.md / CHANGELOG.zh-CN.md  Keep a Changelog 更新日志（英/中双语）
├── CONTRIBUTING.md              贡献指南与 CI 约束
├── SECURITY.md                  安全立场与漏洞私报通道
├── CODE_OF_CONDUCT.md           社区行为准则
├── LICENSE / NOTICE             Apache-2.0 协议与商标声明
└── package.json
```

## 参与贡献

- 请直接修改 `src/css/` 或 `src/js/`（不要手改 `theme/custom.css` / `theme/custom.js`），改完后运行：

  ```sh
  npm run build
  npm run check   # 依次执行 build:check + lint + test
  ```

- 完整开发与 PR 规范见 [CONTRIBUTING.md](CONTRIBUTING.md)，安全私报见 [SECURITY.md](SECURITY.md)，社区准则见 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。
- 架构说明见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)，性能排查见 [docs/PERFORMANCE.md](docs/PERFORMANCE.md)，设计规范见 [docs/DESIGN.md](docs/DESIGN.md)，历史变更见 [CHANGELOG.zh-CN.md](CHANGELOG.zh-CN.md)（英文版 [CHANGELOG.md](CHANGELOG.md)）。
- CI 强制硬约束：不修改客户端原始程序文件（`app.asar`）、不引入 `:has()` 或生效的 `backdrop-filter: blur()`、不引入 `.5px` 字号、不引入 `font-weight: 450`、不新增多余的 `MutationObserver` 或轮询定时器、不引入外部网络请求或私有路径。
- 涉及 UI 改动时，请在 Antigravity 空闲运行时执行 `node tools/perf/bench.mjs`，核查 `globalInvalidatorRules === 0` 与 `activeMarkdownStyleCopies === 0`。

## 交流

| | |
|---|---|
| 官网 | [suzhe.ai](https://suzhe.ai) |
| Telegram 交流群 | [t.me/suzheaichat](https://t.me/suzheaichat) |
| Telegram 官方频道 | [t.me/suzheaichannel](https://t.me/suzheaichannel) |
| Telegram 联系苏哲 | [@RJ_HeatDeath](https://t.me/RJ_HeatDeath) |
| QQ 群 | 1131825420 |

欢迎提 Issue 和 Pull Request（特别欢迎 macOS、Linux 与 4K 高分屏实机截图反馈）。

## 协议

[Apache License 2.0](LICENSE)。「苏哲 AI」等名称和标志不在授权范围内，详见 [NOTICE](NOTICE)。

## 运行时隔离说明

- `suzhe-graphite` 自带零依赖本地回环热注入引擎（`~/.gemini/antigravity/graphite/daemon.mjs`）并在 `~/.gemini/antigravity/theme-patch/user/` 管理主题扩展（`custom.css`、`custom.js`、`config.json`），直接读取 Antigravity 原生状态与额度指标，零第三方补丁依赖、零外发联网、零修改客户端原始程序文件。
