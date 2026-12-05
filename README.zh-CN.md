<p align="center">
<img src="docs/banner.png" alt="苏哲 Graphite：石墨配色 · 清晰排版 · 实测性能" width="100%">
</p>

<p align="center">
<a href="README.md">English</a> · <b>简体中文</b>
</p>

<p align="center">
<a href="LICENSE"><img alt="License: Apache-2.0" src="https://img.shields.io/badge/license-Apache--2.0-0071e3"></a>
<img alt="Google Antigravity 主题" src="https://img.shields.io/badge/Antigravity-Theme-1d1d1f">
<img alt="Version 1.0.2" src="https://img.shields.io/badge/version-1.0.2-6e6e73">
</p>

# 苏哲 Graphite（suzhe-graphite）

**苏哲 Graphite** 是 [苏哲 AI](https://suzhe.ai) 为 Google Antigravity 桌面端打造的「石墨」深色设计层：克制的中性配色、清晰的系统字体排版、细腻的交互动效，以及一组经过实测的渲染性能修复。

装一次，Antigravity 就是这个样子和手感；一条命令就能还原。

<p align="center">
<img src="docs/compare.png" alt="同一个应用、同一段对话。左：Antigravity 默认；右：装了苏哲 Graphite。" width="100%">
<br><sub>同一个应用、同一段对话。左：Antigravity 默认；右：装了苏哲 Graphite。图中为演示内容。</sub>
</p>

**本项目与 Google、Anthropic 均无关联。** 设计语言参考了当下主流 AI 桌面客户端（如 Claude 桌面版）的克制风格，所有样式与脚本均为原创实现，不包含任何第三方字体、图标或品牌素材。

## 特性

### 设计

- **中性石墨配色。** 画布 `#191919`、侧栏 `#1F1F1F`、输入框 `#303030`，层级只靠明度区分，没有偏色。
- **系统字体排版。** Segoe UI 加微软雅黑，正文 15px、行高 21px、段距 11px，Windows 下由 ClearType 渲染，清晰锐利。
- **侧栏重排。** 对话与分组标题左对齐，分组标签加折叠箭头，去掉时间戳；悬停、选中、按下各有一种实色，状态不混淆。
- **新建页居中布局。** 衬线问候语配品牌标记，输入框紧随其下。
- **设置页只留有用的。** 只保留真正生效的选项，并配有入场与遮罩动效。

### 动效

- 发送时，你的消息气泡以轻微弹簧曲线升起；回复区域随后淡入。
- 菜单从触发按钮的位置缩放淡入；提示框淡入。
- 所有动画只改 `transform` 和 `opacity`，由合成器线程完成；系统开启「减少动态效果」时自动关闭。

### 性能（详见 [docs/PERFORMANCE.md](docs/PERFORMANCE.md)）

- 移除三类会让整页样式失效的 CSS 规则：页面任何位置插入元素，从最高 40ms 降到 1ms 以内。
- Markdown 内联样式全局只保留一份，新回复不再往文档里添加样式表。
- 空闲时零样式重算。
- 自带性能预算检查工具，每一版都能量化对比。

## 环境要求

- Google Antigravity 2.34 或更高版本（已在 2.38 上验证）
- [chuanban Antigravity 主题补丁](https://github.com/Anarcadia/chuanban-antigravity-theme-patch)（MIT）已安装。本项目是它的设计扩展层。
- Node.js 22 或更高版本

## 安装

1. 先按上游说明安装主题补丁，确认 Antigravity 已经能加载主题。
2. 下载本仓库（**Code → Download ZIP**，或 `git clone https://github.com/suzhe-ai/suzhe-graphite.git`）。
3. 运行安装器：

   Windows：

   ```powershell
   .\install.bat
   ```

   macOS / Linux：

   ```sh
   sh ./install.sh
   ```

4. 在 Antigravity 中打开「设置 → 外观」，选择深色主题，并关闭「跟随系统」。

安装器会先把你现有的 `custom.css`、`custom.js` 和 `config.json` 备份到 `~/.gemini/antigravity/theme-backups/graphite-<时间>/`，再写入 Graphite。它只合并必要的配置项，你自己的其他设置都会保留。主题补丁几秒内就会热加载，不需要重启。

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

卸载会从安装时的备份完整还原原来的文件和配置。

## 兼容性

- **会在输入框底栏注入指标的插件**（如 Agy Capsule、Agy Powertools 的指标胶囊）会和 Graphite 的底栏设计冲突，也会显著增加每次样式重算的成本。建议停用。
- Graphite 目前只提供深色主题。
- Antigravity 更新后，如果页面结构有变，个别样式可能暂时不生效。表现为那一处恢复原样，不会影响功能。欢迎提 Issue。

## 里面有什么

```text
theme/
├── custom.css               设计系统：配色、排版、布局、组件、动效
├── custom.js                交互与性能层：动效编排、CSS 失效规则修补、样式去重、状态标记
└── config.recommended.json  安装时合并进主题补丁的推荐配置
scripts/                     安装与卸载
tools/perf/bench.mjs         性能预算检查
docs/                        架构、设计规范、性能报告
```

## 参与改进

- 设计规范见 [docs/DESIGN.md](docs/DESIGN.md)，架构与约束见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。
- 提交前请在 Antigravity 运行时执行 `node tools/perf/bench.mjs`，确保所有预算达标（退出码为 0）。
- 前端文件不写注释，说明写进提交信息和文档。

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

- [chuanban Antigravity 主题补丁](https://github.com/Anarcadia/chuanban-antigravity-theme-patch)：提供运行时注入、热重载和中文本地化，Graphite 构建在它的 `user/` 扩展层之上。
