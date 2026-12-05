# 架构

## 分层

```
Antigravity (Electron, React + Tailwind)
└─ chuanban 主题补丁（上游，MIT）
   ├─ core/     运行时注入、热重载、本地化、预设变量桥接
   └─ user/     用户扩展层  ← Graphite 只写这里
      ├─ custom.css
      ├─ custom.js
      └─ config.json（安装器只合并必要的键）
```

上游补丁通过本地回环的 DevTools 协议，把 `user/custom.css` 注入为页面里优先级最高的样式表，把 `user/custom.js` 放进独立沙箱执行，文件保存后约 2.5 秒热生效。Graphite 不修改上游任何文件，所以上游升级不会覆盖 Graphite，卸载 Graphite 也不影响上游。

## custom.css

- **设计变量**：在 `html[data-ag-theme-mode="dark"]` 和 `body.dark` 上同时声明。只声明在 body 上不够：Tailwind 的 `--color-*` 变量在 html 层就已解析，会沿用上游预设的颜色。
- **优先级**：所有组件规则统一使用 `html:is(#cd#cd#cd, *) body.dark` 前缀，借 `:is()` 取最高参数优先级的规则，稳定压过上游带 ID 加权的规则，又不依赖文档结构。
- **选择器约束**：每条规则的最右侧必须能被浏览器按标签、类名或属性分桶，不允许是 `*`、多参数的 `:is()`、一串 `:not()` 或挂在后代上的伪元素。否则每次样式重算，页面上每个元素都要匹配它一次。
- **禁止的写法**：`:has()` 参数里含 `:empty`、`:dir()`，以及 `:not(:has(...))`；最右侧为通配、链路中又含 `:first-child` / `:last-child` 的规则；在 body 或 html 上写会变化的 CSS 变量。原因见 PERFORMANCE.md。

## custom.js

| 模块 | 作用 |
|---|---|
| CSS 失效规则修补 | 遍历所有样式表（含嵌套规则），删除会触发整页样式失效的规则，并在新样式表插入时自动处理 |
| Markdown 样式去重 | 拦截 `<style>` 的 `appendChild` / `insertBefore`，第一次遇到时清洗出全局共享的 `#cd-md-shared`，之后每条消息的副本都在挂载前清空 |
| 发送动效 | 只在会话内新增一条用户消息时播放：气泡弹簧上升，回复淡入。切换对话、上滑加载历史时不播放 |
| 新建页布局 | 给问候语区和输入框区打 `data-cd-home` 标记，由 CSS 完成居中布局 |
| 设置页净化 | 隐藏在本设计下不生效的外观选项，并收起随之变空的容器 |
| 分屏标记 | 分屏时，给非焦点窗格对应的侧栏行打 `data-cd-split-secondary` |
| 标题栏分段 | 用 ResizeObserver 跟踪侧栏宽度，只写到标题栏元素自身的 `--cd-sidebar-w` 上 |

约束：
- 防抖用 `queueMicrotask`，不用 `requestAnimationFrame`。窗口在后台时 rAF 会暂停，标志位会卡死。
- 只观察 `childList`；属性只按 `attributeFilter` 精确观察。
- 所有监听和观察者都在 `ctx.onCleanup` 中释放，热重载不会叠加多个实例。
