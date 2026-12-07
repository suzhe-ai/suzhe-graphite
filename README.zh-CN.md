<p align="center">
<img src="docs/banner.png" alt="苏哲 Graphite：石墨配色 · 清晰排版 · 实测性能" width="100%">
</p>

<p align="center">
<a href="README.md">English</a> · <b>简体中文</b>
</p>

<p align="center">
<a href="LICENSE"><img alt="License: Apache-2.0" src="https://img.shields.io/badge/license-Apache--2.0-0071e3"></a>
<img alt="Google Antigravity 主题" src="https://img.shields.io/badge/Antigravity-Theme-1d1d1f">
<img alt="Version 1.1.0" src="https://img.shields.io/badge/version-1.1.0-6e6e73">
</p>

# 苏哲 Graphite（suzhe-graphite）

**苏哲 Graphite** 是 [苏哲 AI](https://suzhe.ai) 为 Google Antigravity 桌面端打造的「石墨」设计层与配套全局协作提示词：克制的中性配色、对齐 Claude 桌面端的单行顶栏与排版比例、Windows 1080p 全区 ClearType 锐利字体、右侧实时用量栏、合成器线程微动效，以及开箱即用的工程协作节奏规则（`prompts/GEMINI.md`）。

装一次，不管是自己下载安装还是把链接直接发给 AI Agent，都能还原成同一套界面与交互体验；一条命令就能完整还原。

<p align="center">
<img src="docs/compare.png" alt="同一个应用、同一段对话。左：Antigravity 默认；右：装了苏哲 Graphite。" width="100%">
<br><sub>同一个应用、同一段对话。左：Antigravity 默认；右：装了苏哲 Graphite。图中为演示内容。</sub>
</p>

**本项目与 Google、Anthropic 均无关联。** 设计语言参考了当下主流 AI 桌面客户端（如 Claude 桌面版）的克制风格，所有样式与脚本均为原创实现，不包含任何第三方字体、图标或品牌素材。

## 特性

### 设计与排版

- **中性石墨配色（兼顾浅色）。** 深色主调画布 `#191919`、侧栏 `#1F1F1F`、输入框 `#303030`，同时配套暖纸白 `#FAF9F6` 浅色样式；层级靠明度与实色区分，零 `backdrop-filter: blur()`。
- **单行 43px 顶栏。** 隐藏原生 `Antigravity / Workspace / View / Window` 文字菜单行，将标题栏与侧栏顶部合并为 43px 可拖动窗口行，最小化 / 最大化 / 关闭按钮无缝停靠右侧，全行按钮基线统一且零重叠（如需恢复菜单栏见下方「兼容性」）。
- **Windows 1080p ClearType 对齐。** Segoe UI 配微软雅黑，正文 `16px / 21px`、段距 `11px`、列表项距 `4px`，用户气泡 `16px / 22px`；全站清零 `.5px` 半像素字号、禁用伪粗体（`font-synthesis: none`），输入框与底部模型栏补齐纯色不透明底，左侧栏、正文、气泡、右侧栏、输入框五大区域稳定命中 LCD ClearType。
- **底部悬浮胶囊输入框。** 匹配 Claude 桌面端单行胶囊比例（1080p 下 `765×43px`），恢复原生彩色 Gemini 四星图标与清晰亮白模型名，屏蔽模型/设置按钮悬停提示条闪烁，修复暗色语音模式图标配色，抬高运行态底部留白（`+64px`）并去掉遮挡状态行的重复 48px 原生渐隐层。
- **长消息与 Markdown 细节。** 超长用户消息气泡锁定 `max-height: 360px` 内部滚动不跳动；引用块改为微卡片样式、行内代码区分底色、中文斜体转正弱化。
- **右侧实时用量栏（`Ctrl+Shift+U`）。** 基于上游补丁本地只读指标展示会话、上下文、输出速度、缓存与 Token 明细，支持中英文切换；无本地记录时默认折叠 `速度 / 缓存 / Token` 留出呼吸空间，流式输出期间自动节流刷新。
- **侧栏、新建页与设置页。** 侧栏分组左对齐带折叠箭头，消除首行文字裁切；新建页衬线问候语居中；设置页只保留生效选项。

### 动效与稳定性

- **4 点有机变形状态指示器。** 基于 Web Animations API 合成器线程的 60Hz 连续参数循环（`thinking / running / reading / editing` 平滑过渡），主线程繁忙时依然丝滑，不卡顿不跳帧。
- **2× 超采样彗星加载环与三态步骤清单。** 圆环改为柔和慢速锥形渐变尾迹；步骤卡片区分 `done / in_progress / pending` 三态。
- **波浪线 `New` 未读分隔线。** 离开当前会话且收到新内容后自动出现，带切换防抖不误触发，发送下一条消息自动收起。
- **修复回车发送空白屏（P0）。** 将底部输入框预留放回 `AutoScroll` 内容容器内部，保持 `scrollHeight === contentRef.offsetHeight`，取消发送瞬间的原生 `minHeight` 动画冲突，长对话连续发送不黑屏。
- **合成器约束。** 所有动画只改 `transform` 与 `opacity`，系统开启「减少动态效果」时自动关闭；样式表零 `:has()`，JS 收敛为 1 个根 `MutationObserver` + 1 个后台暂停定时器。

### 配套全局提示词（`prompts/GEMINI.md`）

- 默认随安装器同步写入 `~/.gemini/config/GEMINI.md`（先自动备份你原有的 `GEMINI.md`），提供「**短句确认 → 干活 → 阶段播报 → 实测验收 → 简洁交付**」的工程协作节奏与去套话输出规范。
- 如果只想装皮肤、保留自己的 `GEMINI.md`，安装时加上 `--skip-prompt` 即可。

## 环境要求

- Google Antigravity 2.34 或更高版本（已在 2.38 上验证）
- [chuanban Antigravity 主题补丁](https://github.com/Anarcadia/chuanban-antigravity-theme-patch)（MIT，实测基于 `v6.3.4`）。本项目构建在它的 `user/` 扩展层之上。
- Node.js 22 或更高版本

## 安装

### 方式一：直接把链接发给 AI Agent 自动安装（推荐）

把下面这段话直接发给你的 Antigravity / Claude Code / Codex 等 AI Agent：

```text
请帮我按 https://github.com/suzhe-ai/suzhe-graphite 的说明完整安装最新版本（包含皮肤、推荐配置和 prompts/GEMINI.md 全局提示词），如果我还没装上游 chuanban-antigravity-theme-patch 请先按它的说明装好，装完核对热重载生效。
```

<details>
<summary>供 AI Agent 直接执行的确定性步骤</summary>

1. 确认 `node -v` 为 `v22+`。
2. 检查 `~/.gemini/antigravity/theme-patch/core` 是否存在；若不存在，先按上游仓库 `https://github.com/Anarcadia/chuanban-antigravity-theme-patch` 完成基础补丁安装（不要修改 `core/`）。
3. 下载或克隆本仓库：
   `git clone --depth 1 https://github.com/suzhe-ai/suzhe-graphite.git`
4. 在仓库根目录执行：
   `node scripts/install.mjs`（如用户明确不要覆盖 `~/.gemini/config/GEMINI.md`，追加 `--skip-prompt`）。
   - 该命令会自动备份原有的 `custom.css`、`custom.js`、`config.json` 与 `GEMINI.md` 到 `~/.gemini/antigravity/theme-backups/graphite-<时间>/`；
   - 写入 `theme/custom.css`、`theme/custom.js` 到 `~/.gemini/antigravity/theme-patch/user/`；
   - 将 `theme/config.recommended.json`（含 `preset: "absolutely"`、`darkPreset: "forest-night"`、`metricsMode: "full"`、`modules.metrics: true`、`modules.i18n: false` 等）合并进 `user/config.json`，保留用户原有其他字段；
   - 写入 `prompts/GEMINI.md` 到 `~/.gemini/config/GEMINI.md`。
5. 等待约 3 秒确认主题补丁热重载生效（无需重启）。
6. 提醒用户（或确认）：
   - 在 Antigravity「设置 → 外观」中选择深色主题并关闭「跟随系统」（也兼容浅色主题）；
   - 如需完全一致的 1080p 比例，将左侧栏宽度拖到约 **`268px`**；
   - 停用会在输入框底栏注入胶囊的第三方插件（如 Agy Capsule / Agy Powertools 指标胶囊）；
   - 告知顶部 `Antigravity / Workspace / View / Window` 文字菜单行已按单行 43px 设计隐藏，以及恢复与卸载方式。

</details>

### 方式二：下载压缩包 / 本地一键脚本

1. 先按上游说明安装 [chuanban Antigravity 主题补丁](https://github.com/Anarcadia/chuanban-antigravity-theme-patch)，确认 Antigravity 已经能加载主题。
2. 下载本仓库（**Code → Download ZIP** 解压，或 `git clone https://github.com/suzhe-ai/suzhe-graphite.git`）。
3. 运行安装器（同时安装皮肤、合并推荐配置并写入 `prompts/GEMINI.md`）：

   Windows：

   ```powershell
   .\install.bat
   ```

   macOS / Linux：

   ```sh
   sh ./install.sh
   ```

   只装皮肤、跳过全局提示词：

   ```sh
   node scripts/install.mjs --skip-prompt
   ```

4. 在 Antigravity 中打开「设置 → 外观」，选择深色主题，并关闭「跟随系统」；如需与 1080p 演示比例完全一致，将左侧栏拖到约 `268px`。

安装器会先把你现有的 `custom.css`、`custom.js`、`config.json` 和 `GEMINI.md` 备份到 `~/.gemini/antigravity/theme-backups/graphite-<时间>/`，再写入 Graphite。它只合并必要的配置项，你自己的其他设置都会保留。主题补丁几秒内就会热加载，不需要重启。

只想看看会改什么，可以先演练：

```sh
node scripts/install.mjs --dry-run
```

## 卸载

Windows：

```powershell
.\uninstall.bat
```

macOS / Linux：

```sh
sh ./uninstall.sh
```

卸载会从安装时的备份完整还原原来的 `custom.css`、`custom.js`、`config.json` 与 `GEMINI.md`（若安装前本机没有 `GEMINI.md` 则自动移除）。

## 兼容性

- **第三方底栏指标插件**（如 Agy Capsule、Agy Powertools 的指标胶囊）会和 Graphite 的底栏设计冲突，也会显著增加样式重算成本，建议停用。
- **上游内置 `metrics` 模块**：自 `1.1.0` 起，推荐配置会开启 `modules.metrics: true` 与 `metricsMode: "full"` 以驱动右侧实时用量栏；其高开销的全局 CSS 失效规则仍由 `custom.js` 自动移除。
- **单行 43px 顶栏说明**：为了对齐 Claude 桌面端的单行顶栏，默认隐藏了 `Antigravity / Workspace / View / Window` 文字菜单行（保留拖动热区与右上角最小化/最大化/关闭按钮）。如需恢复菜单栏，删除 `~/.gemini/antigravity/theme-patch/user/custom.css` 末尾的 `Claude-style single 43px title row` 整段规则即可，几秒内热生效。
- **深浅色**：默认以深色石墨主调精细校准，同时兼容浅色模式（`#FAF9F6`）。
- **上游更新**：Antigravity 更新后如页面结构变化，个别样式可能暂时回退为默认外观，不影响核心功能，欢迎提 Issue。

## 里面有什么

```text
theme/
├── custom.css               设计系统：配色、单行 43px 顶栏、ClearType 排版、组件、动效
├── custom.js                交互与性能层：WAAPI 点阵动效、右侧用量栏、New 分隔线、防空白、规则清洗
└── config.recommended.json  安装时合并进主题补丁的推荐配置
prompts/
└── GEMINI.md                配套 Antigravity 全局工作节奏与输出风格提示词
scripts/                     安装与卸载（自动备份与还原皮肤及 GEMINI.md）
tools/perf/bench.mjs         性能预算检查
docs/                        架构、设计规范、性能报告
```

## 参与改进

- 设计规范见 [docs/DESIGN.md](docs/DESIGN.md)，架构与约束见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)，性能优化记录见 [docs/PERFORMANCE.md](docs/PERFORMANCE.md)。
- 修改前请遵守核心约束：不改上游 `core/`、不引入 `:has()` 或 `backdrop-filter: blur()`、不新增多余的 `MutationObserver` 或轮询定时器。
- 提交前可在 Antigravity 空闲运行时执行 `node tools/perf/bench.mjs` 检查失效规则与样式表去重状态。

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

- [chuanban Antigravity 主题补丁](https://github.com/Anarcadia/chuanban-antigravity-theme-patch)：提供运行时注入、热重载、本地只读统计与中文本地化，Graphite 构建在它的 `user/` 扩展层之上。
