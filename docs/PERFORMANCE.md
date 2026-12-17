# 性能报告

测量环境：Windows 11，Antigravity 2.38–2.41.2，240Hz 显示器，长对话约 800 到 4,000 个 DOM 元素。

## 问题与修复

### 1. `:not(:has(...))` 让任何元素插入都整页重算

Antigravity 为每条回复注入的 Markdown 样式里有一条：

```css
table.md-table-el:not(:has(> thead)) > tbody:first-of-type > tr:first-child > * { ... }
```

`:not(:has())` 让浏览器放弃精确失效。实测往 `<body>` 插入一个元素：125ms → 0.3ms。
修复：删除该规则，用不含 `:has()` 的等价写法替代。

### 2. `:has()` 参数含 `:empty`

```css
&:has(+ div:empty)
&:has(> .agy-user-bubble-frame > :empty)
```

计时器每秒更新一次文字，就会让主区域约 5,000 个元素全部重算（30–90ms，即每秒一次卡顿）。
修复：删除；用 `.agy-user-bubble:empty { display: none }` 补回原功能。

### 3. 最右侧为 `:not()` 链、链路含 `:last-child` 的规则

```css
html[data-ag-metrics-active="1"] ... div[data-ag-row-mode] > div:last-child > :not(...):not(...)
```

最右侧无法分桶，浏览器要对每个元素匹配一遍，途中把几乎所有父元素都标记为「子元素受位置规则影响」。之后任何容器插入子元素，原来的最后一个子元素都要连同整棵子树重算。
实测：主内容区插入 40ms → 0.2ms，侧栏插入 21ms → 0.2ms。
修复：这组规则只在指标功能开启时有意义，关闭该功能并删除规则。

### 4. 每条回复重复插入同一份样式表

每份 6.7KB，完全相同。每插入一份，都要对整个文档重新评估一次。
修复：全局只保留一份清洗后的共享样式，副本在挂载前清空。

### 5. 在 body 上写会变化的 CSS 变量

每次修改都让整页重算：约 1,600 个元素时为 108ms。如果在动画中逐帧写入，每一帧都会卡顿。
修复：变量只写在用到它的元素上（0.5ms）。

### 6. 第三方插件开销

Agy Capsule 和 Agy Powertools 每次切换对话都会增删样式表、强制读取布局，还有每秒运行的定时器。停用后：
- 空闲样式重算：每秒一次 → 零；
- 切换大对话时的整页重算：9 次 → 1 次。

### 7. `v2.41.0` `.md-bubble-trim` 祖先链式 `:last-child > :last-child` 全子树失效

Antigravity `v2.41.0` 在 `@layer utilities` 中新增了 `.md-bubble-trim [data-markdown-root] > pre:last-child > :last-child` 等链式 `:first-child >` / `:last-child >` 规则，触发 Blink `universal_sibling_invalidation_set` 全子树失效。
- 实测：`sidebar` 单次插入 `15.9ms → 0.1ms`（**159×**），`mainContent` 单次插入 `16.5ms → 0.2ms`（**82×**），全 7 区稳定 `0.0 – 0.6ms`。
- 修复：`src/js/10-graphite-core.js` 在启动阶段将其等价重写为仅末端匹配的零失活规则。

### 8. 240Hz 思考流光 `background-position` 主线程逐帧重算

传统的 `background-position` + `background-clip: text` 流光动画在 240Hz 下每帧都需要回到主线程重算样式与重绘（实测 `2.5s` 内触发 `606` 次 `UpdateLayoutTree`，边际样式重算成本 `~190ms`）。
- 修复：`src/css/30-motion-and-indicators.css`、`src/js/60-status-stages.js`、`src/js/70-tooltip-and-observer.js` 改用静态底层文字 + 精确重叠 `.cd-shimmer-clone`（`-webkit-mask-clip: text`）+ `::after` `120°` 高光带纯 GPU `transform: translate3d()` 平移（`cd-shimmer-band`），单总线复用唯一 `rootObserver` 同步文本变化（`mutationObservers === 1`）。
- 实测（CDP `StyleRecalcInvalidationTracking`）：扫光边际主线程样式重算成本从 `~190ms` 降至 `~11ms` / `2.5s`（**-94%**）。

## 测量方法

- 插入成本：往目标容器插入一个元素，读取 `getComputedStyle` 强制样式计算，取 7 次的中位数。`tools/perf/bench.mjs` 已内置。
- 定位规则：逐张停用样式表找出来源，再用一份测试样式表对规则做二分。
- 失效来源：追踪类别 `disabled-by-default-devtools.timeline.invalidationTracking`，看 `ScheduleStyleInvalidationTracking` 和 `allDescendantsMightBeInvalid`。
- 交互耗时：页面内用 Event Timing 加 Long Animation Frame。窗口必须在前台、电脑不能锁屏，否则帧会被降到 1Hz，输入也送不进去。
- 不要开启 `disabled-by-default-blink.debug`（选择器统计），开销极大，会让应用冻结一分钟以上。

## 性能预算

`node tools/perf/bench.mjs` 检查以下各项，任一项不达标时退出码为 2：

| 指标 | 预算 |
|---|---|
| 任意容器插入元素 | ≤ 4ms |
| 全局失效规则 | 0 |
| 重复的 Markdown 样式表 | 0 |
| 空闲 2.5 秒内最大的一次重算 | ≤ 500 个元素 |
