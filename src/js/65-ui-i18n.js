(function initUiI18n() {
  const LS_UI_LANG = "graphite.uiLang.v1";
  const ROOT = document.documentElement;
  const origTextMap = new WeakMap();
  const origAttrMap = new WeakMap();
  let exactMap = null;
  let exactLoaded = false;
  let active = false;
  let flushQueued = false;
  let deferRaf = 0;
  const pendingRoots = new Set();

  const SKIP_TAGS = new Set([
    "SCRIPT",
    "STYLE",
    "NOSCRIPT",
    "SVG",
    "PATH",
    "G",
    "CIRCLE",
    "RECT",
    "LINE",
    "POLYGON",
    "POLYLINE",
    "DEFS",
    "CODE",
    "PRE",
    "KBD",
    "SAMP",
    "IFRAME",
    "CANVAS",
    "VIDEO",
    "AUDIO",
    "TEMPLATE"
  ]);

  const SKIP_TESTIDS = new Set([
    "conversation-row-sidebar",
    "project-header-name",
    "breadcrumb-segment",
    "user-message",
    "user-message-bubble",
    "user-input-step",
    "step-plan-item",
    "ask-question-option-text",
    "ask-question-entry-readonly",
    "agent-embed",
    "model-selector-trigger-label",
    "workspace-trust-folder-list",
    "terminal-output",
    "diff-viewer",
    "code-editor",
    "file-tree-item",
    "file-viewer-content"
  ]);

  const ATTR_ONLY_TAGS = new Set(["INPUT", "TEXTAREA"]);
  const TRANSLATABLE_ATTRS = ["placeholder", "aria-label", "title"];

  const loadExactDict = () => {
    if (exactLoaded) return exactMap;
    exactLoaded = true;
    let obj = null;
    if (typeof ctx !== "undefined" && ctx) {
      if (ctx.i18nZh && typeof ctx.i18nZh === "object") {
        obj = ctx.i18nZh;
      } else if (typeof ctx.i18nZhRaw === "string" && ctx.i18nZhRaw.length > 2) {
        try {
          obj = JSON.parse(ctx.i18nZhRaw);
        } catch {}
      }
    }
    if (!obj && typeof window.__suzheGraphiteI18nZh === "object" && window.__suzheGraphiteI18nZh) {
      obj = window.__suzheGraphiteI18nZh;
    } else if (!obj && typeof window.__suzheGraphiteI18nZhRaw === "string" && window.__suzheGraphiteI18nZhRaw.length > 2) {
      try {
        obj = JSON.parse(window.__suzheGraphiteI18nZhRaw);
      } catch {}
    }
    if (!obj || typeof obj !== "object") return null;
    const map = new Map();
    const keys = Object.keys(obj);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const v = obj[k];
      if (typeof v === "string" && v) map.set(k, v);
    }
    exactMap = map;
    return exactMap;
  };

  const HAS_LATIN_RE = /[A-Za-z]/;
  const HAS_CJK_RE = /[\u3400-\u9FFF]/;
  const FMT_DUR_RE = /(<)?(\d+(?:\.\d+)?)\s*(ms|s|m|h)\b/gi;
  const DUR_UNIT_ZH = { ms: " 毫秒", s: " 秒", m: " 分", h: " 小时" };
  const fmtDurZh = (raw) =>
    String(raw || "")
      .trim()
      .replace(FMT_DUR_RE, (_, lt, n, u) => (lt || "") + n + (DUR_UNIT_ZH[u.toLowerCase()] || u));

  const AGO_SHORT_UNIT = { s: " 秒前", m: " 分钟前", h: " 小时前", d: " 天前", w: " 周前" };
  const AGO_LONG_UNIT = {
    second: "秒前",
    minute: "分钟前",
    hour: "小时前",
    day: "天前",
    week: "周前",
    month: "个月前"
  };

  const PREFIX_LABEL_ZH = {
    Model: "模型",
    Status: "状态",
    Workspace: "工作区",
    Folder: "文件夹",
    Path: "路径",
    Host: "主机",
    Error: "错误",
    Account: "账号",
    Plan: "套餐",
    Version: "版本",
    Tag: "标签"
  };

  const translateDynamic = (s, map, forStatus) => {
    if (s.length > 160) return "";
    let m;
    if ((m = s.match(/^Worked for\s+(.+)$/i))) return "已耗时 " + fmtDurZh(m[1]);
    if ((m = s.match(/^Thought for\s+(.+)$/i))) return "已思考 " + fmtDurZh(m[1]);
    if ((m = s.match(/^Thinking for\s+(.+)$/i))) return "思考中（" + fmtDurZh(m[1]) + "）";
    if ((m = s.match(/^Show\s+(\d+)\s+More$/i))) return "显示其余 " + m[1] + " 条";
    if ((m = s.match(/^(\d+)\s*\/\s*(\d+)\s+steps?$/i))) return m[1] + "/" + m[2] + " 步";
    if ((m = s.match(/^(\d+)\s+steps?$/i))) return m[1] + " 步";
    if ((m = s.match(/^(\d+)\s+files?\s+changed$/i))) return "已更改 " + m[1] + " 个文件";
    if ((m = s.match(/^(\d+)\s+questions?$/i))) return m[1] + " 个问题";
    if ((m = s.match(/^(\d+)\s+tasks?\s+running$/i))) return m[1] + " 个任务运行中";
    if ((m = s.match(/^(\d+)\s+tasks?\s+finished$/i))) return m[1] + " 个任务已完成";
    if ((m = s.match(/^(\d+)\s+subagents?\s+working$/i))) return m[1] + " 个子代理运行中";
    if (/^Stopping(?:\.{3}|…)?$/i.test(s)) return "正在停止…";
    if (/^Compacting(?:\s+session)?(?:\.{3}|…)?$/i.test(s)) return "正在压缩会话…";
    if (/^Still\s+thinking(?:\.{3}|…)?$/i.test(s)) return "仍在思考中…";
    if (/^Working\s+through\s+a\s+complex\s+response(?:\.{3}|…)?$/i.test(s)) return "正在处理复杂回复…";
    if (/^Needs\s+your\s+input$/i.test(s)) return "等待你的回复";
    if ((m = s.match(/^(\d+)\s+(?:queued\s+messages?|messages?\s+queued)$/i))) return m[1] + " 条排队消息";
    if ((m = s.match(/^(\d+)\s*([smhdw])\s+ago$/i))) return m[1] + (AGO_SHORT_UNIT[m[2].toLowerCase()] || "");
    if ((m = s.match(/^(\d+)\s+(second|minute|hour|day|week|month)s?\s+ago$/i))) {
      return m[1] + " " + (AGO_LONG_UNIT[m[2].toLowerCase()] || "");
    }
    if ((m = s.match(/^Preparing tool calls?\s*\((\d+)\)$/i))) return "正在准备工具调用 (" + m[1] + ")";
    if ((m = s.match(/^Read\s+(\d+)\s+files?$/i))) return "已读取 " + m[1] + " 个文件";
    if ((m = s.match(/^Searched\s+(\d+)\s+(?:files?|results?)$/i))) return "已搜索 " + m[1] + " 项";
    if ((m = s.match(/^Edited\s+(\d+)\s+files?$/i))) return "已编辑 " + m[1] + " 个文件";
    if ((m = s.match(/^Load external image from\s+(.+)$/i))) return "加载来自 " + m[1] + " 的外部图片";
    if ((m = s.match(/^External image from\s+(.+)$/i))) return "来自 " + m[1] + " 的外部图片";
    if ((m = s.match(/^Waiting for\s+(.+)$/i))) {
      const tail = m[1].trim();
      const tailZh = map && (map.get(tail) || map.get(tail.charAt(0).toUpperCase() + tail.slice(1)));
      return tailZh ? "等待" + tailZh : "等待 " + tail;
    }
    if (forStatus) {
      if ((m = s.match(/^Running\s+(.+)$/))) return "正在执行 " + m[1];
      if ((m = s.match(/^Reading\s+(.+)$/))) return "正在读取 " + m[1];
      if ((m = s.match(/^Searching\s+(.+)$/))) return "正在搜索 " + m[1];
      if ((m = s.match(/^Editing\s+(.+)$/))) return "正在编辑 " + m[1];
      if ((m = s.match(/^Writing\s+(.+)$/))) return "正在写入 " + m[1];
      if ((m = s.match(/^Analyzing\s+(.+)$/))) return "正在分析 " + m[1];
      if ((m = s.match(/^Checking\s+(.+)$/))) return "正在检查 " + m[1];
      if ((m = s.match(/^Inspecting\s+(.+)$/))) return "正在排查 " + m[1];
      if ((m = s.match(/^Exploring\s+(.+)$/))) return "正在探索 " + m[1];
      if ((m = s.match(/^Updating\s+(.+)$/))) return "正在更新 " + m[1];
      if ((m = s.match(/^Creating\s+(.+)$/))) return "正在创建 " + m[1];
      if ((m = s.match(/^Generating\s+(.+)$/))) return "正在生成 " + m[1];
      if ((m = s.match(/^Planning\s+(.+)$/))) return "正在规划 " + m[1];
      if ((m = s.match(/^Using\s+browser\s*[·:]\s*(.+)$/i))) return "使用浏览器 · " + m[1];
    }
    if ((m = s.match(/^Ran\s+(.+)$/)) && m[1].length <= 120) return "已执行 " + m[1];
    if ((m = s.match(/^([A-Za-z][A-Za-z0-9 &/-]{1,42}?)\s*\(([^()]{1,28})\)$/))) {
      const head = m[1].trim();
      const headZh = map && map.get(head);
      if (headZh) return headZh + " (" + m[2] + ")";
    }
    if ((m = s.match(/^([A-Za-z]{3,16}):\s*(.+)$/))) {
      const pZh = PREFIX_LABEL_ZH[m[1]];
      if (pZh) return pZh + ": " + m[2];
    }
    return "";
  };

  const lookupZh = (raw, forStatus) => {
    if (!raw || typeof raw !== "string") return "";
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 260) return "";
    if (!HAS_LATIN_RE.test(trimmed)) return "";
    if (!forStatus && HAS_CJK_RE.test(trimmed)) return "";
    const map = loadExactDict();
    if (map) {
      const hit = map.get(trimmed);
      if (hit) return hit;
    }
    return translateDynamic(trimmed, map, forStatus);
  };

  const isExcludedEl = (el) => {
    if (!el || el.nodeType !== 1) return true;
    if (SKIP_TAGS.has(el.tagName)) return true;
    if (
      el.hasAttribute("data-ag-no-i18n") ||
      el.hasAttribute("data-ag-plugin-ui") ||
      el.hasAttribute("data-markdown-root") ||
      el.getAttribute("data-lexical-editor") === "true" ||
      el.getAttribute("contenteditable") === "true"
    ) {
      return true;
    }
    const tid = el.getAttribute("data-testid");
    if (tid && SKIP_TESTIDS.has(tid)) return true;
    const cl = el.classList;
    if (
      cl &&
      (cl.contains("cd-shimmer-clone") ||
        cl.contains("cd-shimmer-base") ||
        cl.contains("animate-shimmer-text") ||
        cl.contains("md-code-surface") ||
        cl.contains("cm-editor") ||
        cl.contains("monaco-editor") ||
        cl.contains("xterm"))
    ) {
      return true;
    }
    return false;
  };

  const isInsideExcluded = (node) => {
    let cur = node && node.nodeType === 1 ? node : node && node.parentElement;
    while (cur && cur.nodeType === 1) {
      if (isExcludedEl(cur)) return true;
      cur = cur.parentElement;
    }
    return false;
  };

  const translateTextNode = (tn) => {
    const cur = tn.nodeValue;
    if (!cur) return;
    const prev = origTextMap.get(tn);
    if (prev && cur === prev.translated) return;
    const orig = cur;
    const leadMatch = orig.match(/^\s*/);
    const trailMatch = orig.match(/\s*$/);
    const lead = leadMatch ? leadMatch[0] : "";
    const trail = trailMatch ? trailMatch[0] : "";
    const zh = lookupZh(orig, false);
    if (!zh) {
      if (prev) origTextMap.delete(tn);
      return;
    }
    const nextVal = lead + zh + trail;
    if (nextVal !== cur) {
      tn.nodeValue = nextVal;
      origTextMap.set(tn, { orig, translated: nextVal });
    }
  };

  const translateElementAttrs = (el) => {
    const tid = el.getAttribute("data-testid") || "";
    let recMap = origAttrMap.get(el);
    for (let i = 0; i < TRANSLATABLE_ATTRS.length; i++) {
      const attr = TRANSLATABLE_ATTRS[i];
      if (attr === "aria-label" && tid === "context-usage-indicator") continue;
      if (!el.hasAttribute(attr)) continue;
      const cur = el.getAttribute(attr);
      if (!cur) continue;
      const prev = recMap && recMap.get(attr);
      if (prev && cur === prev.translated) continue;
      const zh = lookupZh(cur, false);
      if (!zh || zh === cur) continue;
      if (attr === "aria-label" && !el.hasAttribute("data-ag-orig-aria-label")) {
        el.setAttribute("data-ag-orig-aria-label", cur);
      }
      el.setAttribute(attr, zh);
      if (!recMap) {
        recMap = new Map();
        origAttrMap.set(el, recMap);
      }
      recMap.set(attr, { orig: cur, translated: zh });
    }
  };

  const translateSubtree = (root) => {
    if (!active || !root || !root.isConnected) return;
    if (root.nodeType === 3) {
      if (!isInsideExcluded(root.parentElement)) translateTextNode(root);
      return;
    }
    if (root.nodeType !== 1) return;
    if (isInsideExcluded(root)) return;
    translateElementAttrs(root);
    if (ATTR_ONLY_TAGS.has(root.tagName)) return;
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === 1) {
          if (isExcludedEl(node)) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
        const p = node.parentElement;
        if (!p || ATTR_ONLY_TAGS.has(p.tagName)) return NodeFilter.FILTER_SKIP;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let n;
    while ((n = tw.nextNode())) {
      if (n.nodeType === 3) translateTextNode(n);
      else translateElementAttrs(n);
    }
  };

  const restoreEnglish = () => {
    if (!document.body) return;
    const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode())) {
      if (n.nodeType === 3) {
        const rec = origTextMap.get(n);
        if (rec) {
          if (n.nodeValue === rec.translated) n.nodeValue = rec.orig;
          origTextMap.delete(n);
        }
      } else if (n.nodeType === 1) {
        const recMap = origAttrMap.get(n);
        if (recMap) {
          recMap.forEach((rec, attr) => {
            if (n.getAttribute(attr) === rec.translated) n.setAttribute(attr, rec.orig);
          });
          origAttrMap.delete(n);
        }
      }
    }
  };

  const isSwitchingNow = () => {
    const sw = _bus.pendingSwitchTarget;
    if (sw && performance.now() - sw.at < 140) return true;
    return !!document.querySelector('[data-testid="conversation-view"][data-cd-switching="1"]');
  };

  const flushPending = () => {
    flushQueued = false;
    if (!active) {
      pendingRoots.clear();
      return;
    }
    if (isSwitchingNow()) {
      if (!deferRaf) {
        deferRaf = requestAnimationFrame(() => {
          deferRaf = 0;
          flushPending();
        });
      }
      return;
    }
    const batch = Array.from(pendingRoots);
    pendingRoots.clear();
    for (let i = 0; i < batch.length; i++) {
      const node = batch[i];
      if (!node || !node.isConnected) continue;
      translateSubtree(node);
    }
  };

  const queueRoot = (node) => {
    if (!active || !node) return;
    if (node.nodeType === 1 && isExcludedEl(node)) return;
    if (pendingRoots.size >= 32) {
      pendingRoots.clear();
      if (document.body) pendingRoots.add(document.body);
    } else {
      pendingRoots.add(node);
    }
    if (!flushQueued) {
      flushQueued = true;
      queueMicrotask(flushPending);
    }
  };

  const applyUiLang = (nextLang, persist) => {
    const normalized = nextLang === "zh-CN" || nextLang === "zh" ? "zh-CN" : "en";
    if (persist) {
      try {
        localStorage.setItem(LS_UI_LANG, normalized);
      } catch {}
    }
    const prevActive = active;
    active = normalized === "zh-CN";
    _bus.i18nActive = active;
    if (ROOT.getAttribute("data-ag-lang") !== normalized) ROOT.setAttribute("data-ag-lang", normalized);
    if (ROOT.getAttribute("data-cd-ui-lang") !== normalized) ROOT.setAttribute("data-cd-ui-lang", normalized);
    window.__ag_runtime_ui_lang = normalized;
    if (active) {
      loadExactDict();
      if (document.body) translateSubtree(document.body);
    } else if (prevActive) {
      pendingRoots.clear();
      restoreEnglish();
    }
    for (let i = 0; i < _bus.langHandlers.length; i++) {
      try {
        _bus.langHandlers[i]();
      } catch {}
    }
    if (_bus.tagComposers) _bus.tagComposers();
    if (_bus.statusKick) _bus.statusKick();
    if (_bus.dividerKick) _bus.dividerKick();
    if (_bus.settingsKick) _bus.settingsKick();
    return normalized;
  };

  const toggleUiLang = () => applyUiLang(active ? "en" : "zh-CN", true);

  _bus.i18nQueue = queueRoot;
  _bus.translateText = (raw) => (active ? lookupZh(raw, false) : "");
  _bus.translateStatusText = (raw) => (active ? lookupZh(raw, true) : "");
  _bus.setUiLang = (target) => {
    if (target === "auto") {
      try {
        localStorage.removeItem(LS_UI_LANG);
      } catch {}
      const autoLoc = _bus.resolveAutoUiLang ? _bus.resolveAutoUiLang() : "en";
      return applyUiLang(autoLoc, false);
    }
    return applyUiLang(target, true);
  };
  _bus.toggleUiLang = toggleUiLang;
  _bus.i18nFullSync = () => {
    if (active && document.body) translateSubtree(document.body);
  };
  window.__cdSetUiLang = _bus.setUiLang;

  const initialLang = _bus.getLocale ? _bus.getLocale() : "en";
  active = initialLang === "zh-CN";
  _bus.i18nActive = active;
  if (active) {
    loadExactDict();
    if (document.body) translateSubtree(document.body);
  }

  _bus.cascadeHandlers.push(() => {
    if (!active) return;
    if (!deferRaf) {
      deferRaf = requestAnimationFrame(() => {
        deferRaf = 0;
        const header = document.querySelector('[data-testid="pane-title-bar"], [data-main-content-header]');
        if (header) translateSubtree(header);
        const view = document.querySelector('[data-testid="conversation-view"]');
        if (view) translateSubtree(view);
      });
    }
  });

  _bus.slowTicks.push(() => {
    if (!active || isSwitchingNow()) return;
    const nodes = document.querySelectorAll(
      '[data-testid="cascade-system-message-toolbar"], [data-testid="worked-for-collapsible"], [data-testid="thought-collapsible"], [data-testid="step-plan-chip"], [data-testid="conversation-list-sidebar"] > button'
    );
    for (let i = 0; i < nodes.length; i++) translateSubtree(nodes[i]);
  });

  onClean(() => {
    if (deferRaf) {
      cancelAnimationFrame(deferRaf);
      deferRaf = 0;
    }
    pendingRoots.clear();
    if (active) restoreEnglish();
    active = false;
    _bus.i18nActive = false;
    ROOT.removeAttribute("data-cd-ui-lang");
    if (window.__cdSetUiLang === _bus.setUiLang) delete window.__cdSetUiLang;
  });
})();
