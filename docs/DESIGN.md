# 设计规范（v1.7.14）

## 色彩系统（深 / 浅双色实色层级）

Graphite 不使用半透明玻璃叠层与 `backdrop-filter: blur()`，所有视觉层级均由不透明纯色明度差构成，以保证 Windows 96 DPI（1×）下 DirectWrite LCD ClearType 正常工作。

### 深色主调（Graphite Dark）

| 变量 / 角色 | 色值 | 用途 |
|---|---|---|
| `--cd-canvas` / `--cd-surface-0` | `#191919` | 主画布、标题栏、输入框外部不透明底 |
| `--cd-sidebar` / `--cd-surface-1` | `#1F1F1F` | 左侧边栏、引用微卡片底 |
| 侧栏行悬停 | `#2A2A2A` | 侧栏行悬停背景（同步写入 `--row-bg`） |
| `--cd-selected` | `#404040` | 当前选中对话、按下态 |
| 分屏次要行 | `#303030` | 分屏时非焦点窗格对应的侧栏行 |
| `--cd-composer` | `#303030` | 悬浮胶囊输入框内底（描边 `#404040`） |
| `--cd-bubble` | `#262626` | 用户消息气泡 |
| `--cd-inline-code` | `#2A2A2A` | 行内代码底 |
| `--cd-line` | `#303030` | 常规分隔线 |
| `--cd-line-header` | `#353535` | 顶栏底线 |
| `--cd-fg` / 正文墨色 | `#EFEFEF` / `#ECECEC` | 主文字与对话正文 |
| `--cd-fg-2` | `#C2C2C2` | 次要文字、暗色语音图标 |
| `--cd-fg-3` | `#9C9C9C` | 说明、标签、时间戳、中文斜体转正（`#B8B8B8`） |
| `--cd-link` | `#74ABE2` | 链接、选区与键盘焦点环 |
| 暖陶土强调色 | `#D97757` / `#C6613F` | 4 点状态指示器（`#D97757`）、发送按钮（`#C6613F`） |

### 浅色适配（Warm-Paper Light）

`src/css/50-light-theme.css` 提供 `314` 组 `body:not(.dark)` 规则，以暖纸白 **`#FAF9F6`**（`--cd-surface-0`）为主画布，侧栏 `#F2F0EA`（悬停 `#E9E5DC`、选中 `#E4E0D6`、分屏次要 `#EBE7DE`），陶土状态点 `#C6613F`，覆盖顶栏、侧栏、右侧用量栏、胶囊输入框、引用块与步骤清单卡片。

规则：悬停、选中等状态色同时写入背景与 `--row-bg` / `--cd-row-fill`，确保右侧悬停操作按钮的渐隐垫底与行背景完全一致，无接缝色块。

## 字体与整数字号纪律

全站禁用半像素 `font-size`（`0` 处 `.5px` 字号）、禁用 `font-weight: 450` 伪粗体，并在 Windows 下强制 `font-synthesis: none` 与 `subpixel-antialiased`；macOS HiDPI（`≥ 1.5dppx`）保留 `-webkit-font-smoothing: antialiased`。

| 场景 | 字体栈（Windows 基准） | 字号 / 行高 | 间距说明 |
|---|---|---|---|
| 对话正文 | Segoe UI, Microsoft YaHei | `16px / 21px` | 段距 `11px`，列表项距 `4px` |
| 用户消息气泡 | Segoe UI, Microsoft YaHei | `16px / 22px` | 单行稳定 `42px`，超长锁定 `max-height: 360px` 内部滚动 |
| 底部输入框 | Segoe UI, Microsoft YaHei | `15px` | 编辑器方角纯色底（`border-radius: 0`）包在圆角胶囊内 |
| 底部模型栏 | Segoe UI, Microsoft YaHei | `12px` | 模型名 `#F5F5F5`，禁用态改用不透明暗灰保持 ClearType |
| 侧栏 / 导航 / 用量栏 | Segoe UI, Microsoft YaHei | `14px` | 用量数字启用 `tabular-nums` |
| 分组标签 / 页脚说明 | Segoe UI, Microsoft YaHei | `12–13px` | `#9C9C9C` |
| 代码 | Consolas, Cascadia Mono | 行内 `0.9em` · 代码块 `13px / 19px` | 单一表面，去嵌套双框 |
| 新建页问候语 | Georgia（衬线） | `32px / 40px` | 居中展示 |

字重严格限定为 `400`（正文与常规标签）和 `600`（标题与强调）。

## 关键尺寸与布局比例（1920×1032 基准）

- **单行顶栏**：高 **`44px`**，全部 15 个按钮与内部 SVG 中心线统一对齐 **`cy = 22.0px`**（`±0.0px`），窗口三键 SVG 统一 `13×13`（`svgCy = 22.0px`）。Windows / Linux 归零全部 5 轨 `--titlebar-row-top-padding` / `--strip-top-padding` 折叠原生菜单行并仅在存在自定义三键（`data-cd-win-controls="1"`）时保留右侧 `104px`；macOS 保留原生红绿灯安全区且顶栏背景无缝衔接 `var(--cd-surface-0)`。
- **三栏宽度**：左侧栏推荐 **`268px`** · 对话正文列 **`733px`** · 右侧用量栏 **`327px`**。
- **底部悬浮胶囊输入框**：单行 **`765 × 43px`**，底部元信息行 `34px`，`+` 与右侧操作按钮垂直居中；顶部 `22px` 渐隐独立在 `::before` 伪元素上，主容器保持 100% 不透明。
- **运行态底部留白**：`--cd-composer-h + 64px`（写入 `AutoScroll` `contentRef` 内部，保证 `scrollHeight === contentRef.offsetHeight`），移除重复 `48px` 原生渐隐遮挡，状态行底边距输入框 `65px`，存在排队消息卡片时自动抬高。
- **圆角与侧栏间距**：输入框 / 气泡 `12–14px`；卡片 / 弹层 `10–12px`；侧栏行 / 按钮 `7–8px`；侧栏行高 `32px`，左右留白 `8px`，分组间距 `14px`。

## 核心组件与微动效

仅对 `transform` 和 `opacity` 做动画，内置 3 处 `prefers-reduced-motion` 降级与 `DotEngine` 静态回退。

| 组件 / 场景 | 规范参数 |
|---|---|
| **单层光栅化纯 GPU 思考扫光（`cd-shimmer-band`）** | 原字 `opacity: 0` 几何占位 + 单层 `.cd-shimmer-clone::after`（`-webkit-mask-clip: text` 同层合一绘制底墨与 `120°` 高光带，换字时销毁重建节点并继承 `startTime` 与连续相位 `--cd-shimmer-delay`）+ 纯 GPU `translate3d(-62.5%,0,0) → translate3d(-12.5%,0,0)` 平移，零双层毛刺重影，扫光主线程开销直降 `94%` |
| **多态状态指示标** | 暖陶土纯 CSS 合成器关键帧循环，覆盖 `thinking / running / reading / editing`，零常驻 WAAPI 泄漏，切后台与静默态自动暂停 |
| **彗星加载环** | `28×28px` 锥形渐变 2× 超采样 `scale(0.5)` 至 `14×14px`，`1.45s linear` 旋转 |
| **三态步骤清单与交互选择卡** | `#202020` / `#F4F3EE` 卡片实底 + `200ms` 柔顺浮现：`step-plan` 支持 `180ms` 对勾左至右描边（`cd-epitaxy-check-draw`）；`ask_question` 选择卡与只读提交回执支持 `1px` 选中内描边、反色序号键帽、单色 `推荐` 胶囊与 `scale(0.995)` 微压阻尼 |
| **波浪 `New` 未读分隔线** | `12×6` 静态 SVG 正弦瓦片（零动画开销），切离防抖 `300ms` + 隐藏 `≥ 1s` 才触发，下次发送自动收起 |
| **离线模型图标回退** | 原创内联 `14×14` 几何四角星 SVG（`data:image/svg+xml`），仅当远端 `gstatic.com` 图标加载失败时显示 |
| **消息气泡 / 发送回弹入场** | 发送键 `Enter`/点击触发 `scale(0.92)` 脉冲并接力 `130ms` 停止键变形；用户气泡右锚点 `scale(0.92) translateY(6px) → none`（`380ms`，`cubic-bezier(0.34, 1.3, 0.64, 1)`，前 `38%` 快显） |
| **菜单 / 设置弹窗** | 菜单缩放 `0.97 → 1`（`150 / 180ms`，原点跟随触发器）；弹窗位移 `8px`、缩放 `0.985 → 1`（`220–260ms`） |
| **悬停 / 按下反馈** | 悬停 `110–140ms`；按下即时（`0ms`） |
