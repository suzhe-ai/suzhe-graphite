(function cdUserPatch() {
  // Unified DOM Dispatcher: 1 root MutationObserver + 1 hidden-paused fallback interval
  const _bus = {
    slowTicks: [],
    visHandlers: [],
    styleHandlers: [],
    splitHandlers: [],
    cascadeHandlers: [],
    langHandlers: [],
    classHandlers: [],
    statusKick: null,
    railKick: null,
    layoutKick: null,
    tagComposers: null,
    settingsKick: null,
    turnCheck: null,
    tagHome: null,
    checkPendingResponse: null,
    tagCodeHosts: null,
    cleanups: []
  };
  const onClean = (fn) => _bus.cleanups.push(fn);

  // One-shot platform tag + custom window-controls detector (enables macOS safe-area parity without per-frame vars)
  const _rootEl = document.documentElement;
  const _platRaw = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || navigator.userAgent || "";
  const _cdOs = /mac/i.test(_platRaw) ? "mac" : /win/i.test(_platRaw) ? "win" : "linux";
  if (_rootEl.getAttribute("data-cd-os") !== _cdOs) _rootEl.setAttribute("data-cd-os", _cdOs);
  const _syncWinControls = () => {
    const ctrl = document.querySelector('[data-testid="custom-window-controls"]');
    const visible = !!(ctrl && ctrl.getClientRects().length > 0 && ctrl.getBoundingClientRect().width > 0);
    const next = visible ? "1" : "0";
    if (_rootEl.getAttribute("data-cd-win-controls") !== next) _rootEl.setAttribute("data-cd-win-controls", next);
  };
  const _normLocale = (raw) => {
    const s = String(raw || "").trim().toLowerCase().replace(/_/g, "-");
    if (!s) return "";
    if (s === "zh-tw" || s === "zh-hk" || s === "zh-mo" || s.startsWith("zh-hant")) return "zh-TW";
    if (s.startsWith("zh")) return "zh-CN";
    if (s.startsWith("ja")) return "ja";
    if (s.startsWith("ko")) return "ko";
    if (s.startsWith("en")) return "en";
    return "en";
  };
  _bus.getLocale = () => {
    const agLang = _rootEl.getAttribute("data-ag-lang");
    if (agLang && agLang.trim()) return _normLocale(agLang);
    if (typeof window.__ag_runtime_ui_lang === "string" && window.__ag_runtime_ui_lang.trim()) {
      return _normLocale(window.__ag_runtime_ui_lang);
    }
    if (_rootEl.lang && _rootEl.lang.trim()) return _normLocale(_rootEl.lang);
    if (typeof ctx !== "undefined" && ctx && ctx.modules && ctx.modules.i18n) return "zh-CN";
    return "en";
  };
  _bus.normLocale = _normLocale;
  _syncWinControls();
  _bus.slowTicks.push(_syncWinControls);
  onClean(() => {
    _rootEl.removeAttribute("data-cd-os");
    _rootEl.removeAttribute("data-cd-win-controls");
  });

(function initGraphite() {
  const patchedSheets = new WeakSet();
  const isGlobalInvalidator = (selector) =>
    selector.includes(":not(:has(") ||
    selector.includes("data-ag-metrics-active") ||
    (selector.includes(":has(") && (selector.includes(":dir(") || selector.includes(":empty")));

  const stripRules = (container, rules) => {
    for (let i = rules.length - 1; i >= 0; i--) {
      const rule = rules[i];
      const selector = rule.selectorText;
      if (selector && isGlobalInvalidator(selector)) {
        try {
          container.deleteRule(i);
          continue;
        } catch {}
      }
      if (rule.cssRules && rule.cssRules.length) stripRules(rule, rule.cssRules);
    }
  };

  const patchSheet = (sheet) => {
    if (patchedSheets.has(sheet)) return;
    patchedSheets.add(sheet);
    let rules;
    try {
      rules = sheet.cssRules;
    } catch {
      return;
    }
    stripRules(sheet, rules);
  };

  const MD_SIGNATURE = ".markdown-alert";
  const knownMdChunks = window.__cdMdChunks || (window.__cdMdChunks = new Set());
  const sanitizeCss = (text) => {
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(text);
      stripRules(sheet, sheet.cssRules);
      return [...sheet.cssRules].map((rule) => rule.cssText).join("\n");
    } catch {
      return text;
    }
  };
  const ensureSharedMdStyle = (styleEl) => {
    if (document.getElementById("cd-md-shared")) return;
    const text = styleEl.textContent;
    if (!text || !text.includes(MD_SIGNATURE)) return;
    for (const node of styleEl.childNodes) if (node.nodeType === 3 && node.data) knownMdChunks.add(node.data);
    const shared = document.createElement("style");
    shared.id = "cd-md-shared";
    shared.textContent = sanitizeCss(text);
    document.head.appendChild(shared);
  };
  const blankMdCopies = () => {
    const shared = document.getElementById("cd-md-shared");
    document.querySelectorAll("style").forEach((styleEl) => {
      if (styleEl === shared || styleEl.id) return;
      if (!styleEl.textContent.includes(MD_SIGNATURE)) return;
      ensureSharedMdStyle(styleEl);
      for (const node of styleEl.childNodes) {
        if (node.nodeType !== 3 || !node.data) continue;
        knownMdChunks.add(node.data);
        node.data = "";
      }
    });
  };
  const styleProto = HTMLStyleElement.prototype;
  const nativeAppend = Node.prototype.appendChild;
  const nativeInsert = Node.prototype.insertBefore;
  const neutralize = (child) => {
    if (child && child.nodeType === 3 && knownMdChunks.size && knownMdChunks.has(child.data) && document.getElementById("cd-md-shared")) {
      child.data = "";
    }
  };
  styleProto.appendChild = function (child) {
    neutralize(child);
    return nativeAppend.call(this, child);
  };
  styleProto.insertBefore = function (child, ref) {
    neutralize(child);
    return nativeInsert.call(this, child, ref);
  };

  let lastSheetCount = -1;
  const patchAllSheets = () => {
    const sheets = document.styleSheets;
    if (sheets.length === lastSheetCount) return;
    lastSheetCount = sheets.length;
    for (let i = 0; i < sheets.length; i++) patchSheet(sheets[i]);
  };

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const SPRING =
    "linear(0, 0.006, 0.025 2.8%, 0.101 6.1%, 0.539 18.9%, 0.721 25.3%, 0.849 31.5%, 0.937 38.1%, 0.968 41.8%, 0.991 45.7%, 1.006 50.1%, 1.015 55%, 1.017 63.9%, 1.001 85.9%, 1)";
  const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";

  let viewKey = null;
  let viewSince = 0;
  let lastNewest = null;
  let lastCount = 0;
  let pendingTurn = null;
  let pendingUntil = 0;
  const animatedResponses = new WeakSet();

  const currentViewKey = () => {
    const view = document.querySelector('[data-testid="conversation-view"]');
    return (view && view.getAttribute("data-cascade-id")) || location.pathname + location.search;
  };

  const riseUserBubble = (message) => {
    const bubble = message.querySelector(".agy-user-bubble-frame") || message;
    // Keep opacity at 1 so newly sent turns never stall invisible inside container-type:size scrollers.
    bubble.animate(
      [
        { transform: "translateY(8px)" },
        { transform: "none" }
      ],
      { duration: 150, easing: EASE_OUT }
    );
  };

  // Disabled opacity:0 backwards-fill fade on agent-response to avoid transient blank turns in long chats.
  const fadeInResponse = () => {};

  // Cancel native Phd's 400ms minHeight Web Animation (blocked by min-height:0 !important) and verify the
  // newly appended user message stays inside the viewport after Enter without any polling timer.
  const stabilizeAfterSend = (message) => {
    const turnRow = message.closest('[data-turn-content]')?.parentElement;
    if (turnRow && typeof turnRow.getAnimations === "function") {
      try {
        for (const anim of turnRow.getAnimations()) {
          const kfs = anim.effect && typeof anim.effect.getKeyframes === "function" ? anim.effect.getKeyframes() : [];
          if (kfs.some((k) => k && Object.prototype.hasOwnProperty.call(k, "minHeight"))) anim.cancel();
        }
      } catch {}
    }
    const vp = message.closest('[data-testid="autoscroll-viewport"]');
    if (!vp) return;
    const contentHost = vp.querySelector(":scope > .mx-auto > div");
    if (contentHost && contentHost.style.minHeight) contentHost.style.minHeight = "";
    requestAnimationFrame(() => {
      if (!message.isConnected || !vp.isConnected) return;
      if (contentHost && contentHost.style.minHeight) contentHost.style.minHeight = "";
      const mr = message.getBoundingClientRect();
      const vr = vp.getBoundingClientRect();
      if (mr.height > 0 && (mr.bottom < vr.top + 8 || mr.top > vr.bottom - 8)) {
        message.scrollIntoView({ block: "nearest", behavior: "instant" });
      }
    });
  };

  const HIDDEN_SETTING_LABELS = new Set([
    "Font",
    "Font size",
    "Font Size",
    "Font family",
    "Contrast",
    "Typeface",
    "字体",
    "字体设置",
    "字体样式",
    "字体系列",
    "字形",
    "字号",
    "字体大小",
    "对比度",
    "字體",
    "字型",
    "字體設定",
    "字型設定",
    "字體樣式",
    "字型樣式",
    "字級",
    "字體大小",
    "字型大小",
    "對比度",
    "フォント",
    "フォントサイズ",
    "書体",
    "コントラスト",
    "글꼴",
    "글꼴 크기",
    "서체",
    "대비"
  ]);
  const tagSettingsRows = () => {
    const modal = document.querySelector(".settings-modal-container");
    if (!modal) return;
    modal.querySelectorAll('[data-testid^="theme-code-preview"]').forEach((preview) => {
      const box = preview.closest(".space-y-2");
      if (box && !box.hasAttribute("data-cd-hide")) box.setAttribute("data-cd-hide", "");
    });
    modal.querySelectorAll("[data-ag-native-theme-slot]").forEach((slot) => {
      const row = slot.closest(".justify-between");
      if (row && !row.hasAttribute("data-cd-hide")) row.setAttribute("data-cd-hide", "");
    });
    const anchor = modal.querySelector('[data-testid^="seasonal-touches-setting"]');
    const card = anchor && anchor.closest(".agy-card");
    if (!card) return;
    const rows = [];
    card.querySelectorAll(".justify-between span.min-w-0").forEach((label) => {
      if (!HIDDEN_SETTING_LABELS.has(label.textContent.trim())) return;
      const row = label.closest(".justify-between");
      if (row) rows.push(row);
    });
    card.querySelectorAll("[data-ag-native-theme-slot]").forEach((slot) => {
      const row = slot.closest(".justify-between");
      if (row) rows.push(row);
    });
    for (const row of rows) {
      if (!row.hasAttribute("data-cd-hide")) row.setAttribute("data-cd-hide", "");
      let parent = row.parentElement;
      while (parent && parent !== card) {
        const visible = [...parent.children].some((child) => !child.hasAttribute("data-cd-hide"));
        if (visible) break;
        parent.setAttribute("data-cd-hide", "");
        parent = parent.parentElement;
      }
    }
  };
  let settingsTagQueued = false;
  const queueSettingsTag = () => {
    if (settingsTagQueued) return;
    settingsTagQueued = true;
    queueMicrotask(() => {
      settingsTagQueued = false;
      tagSettingsRows();
    });
  };

  const markSplitRows = () => {
    const selected = document.querySelectorAll('[data-testid="conversation-row-sidebar"][data-selected="true"]');
    const stale = document.querySelectorAll("[data-cd-split-secondary]");
    if (selected.length < 2) {
      stale.forEach((row) => row.removeAttribute("data-cd-split-secondary"));
      return;
    }
    const focused = new Set();
    document.querySelectorAll('[data-testid="conversation-view"]').forEach((view) => {
      if (!view.closest("[data-pane-unfocused]")) focused.add(view.getAttribute("data-cascade-id"));
    });
    const focusedSelected = [...selected].filter((row) => focused.has(row.getAttribute("data-cascade-id")));
    if (focusedSelected.length !== 1) {
      stale.forEach((row) => row.removeAttribute("data-cd-split-secondary"));
      return;
    }
    selected.forEach((row) => {
      if (row === focusedSelected[0]) row.removeAttribute("data-cd-split-secondary");
      else if (!row.hasAttribute("data-cd-split-secondary")) row.setAttribute("data-cd-split-secondary", "");
    });
    stale.forEach((row) => {
      if (row.getAttribute("data-selected") !== "true") row.removeAttribute("data-cd-split-secondary");
    });
  };
  let splitMarkQueued = false;
  const queueSplitMark = () => {
    if (splitMarkQueued) return;
    splitMarkQueued = true;
    queueMicrotask(() => {
      splitMarkQueued = false;
      markSplitRows();
    });
  };
  _bus.splitHandlers.push(queueSplitMark);

  const tagHome = () => {
    const greeting = document.querySelector('[data-testid="home-greeting"]');
    if (greeting) {
      if (document.body.getAttribute("data-cd-page") !== "home") document.body.setAttribute("data-cd-page", "home");
    } else if (document.body.hasAttribute("data-cd-page")) {
      document.body.removeAttribute("data-cd-page");
    }
    if (!greeting) return;
    const top = greeting.parentElement;
    if (!top || top.getAttribute("data-cd-home") === "top") return;
    top.setAttribute("data-cd-home", "top");
    const bottom = top.nextElementSibling;
    if (bottom) bottom.setAttribute("data-cd-home", "bottom");
  };

  const checkNewTurn = () => {
    const key = currentViewKey();
    const messages = document.querySelectorAll('[data-testid="user-message"]');
    const count = messages.length;
    const newest = count ? messages[count - 1] : null;
    const now = performance.now();
    if (key !== viewKey) {
      viewKey = key;
      viewSince = now;
      lastNewest = newest;
      lastCount = count;
      return;
    }
    if (newest && newest !== lastNewest && now - viewSince > 700 && (count >= lastCount || newest.closest('[data-turn-content="latest"]'))) {
      if (_bus.clearNewDivider) _bus.clearNewDivider(newest.closest('[data-testid="conversation-view"]'), true);
      stabilizeAfterSend(newest);
      if (!reduceMotion.matches && count === lastCount + 1) {
        riseUserBubble(newest);
      }
    }
    lastNewest = newest;
    lastCount = count;
  };

  const checkPendingResponse = (node) => {
    if (!pendingTurn || performance.now() > pendingUntil) return;
    const response =
      node.matches && node.matches('[data-testid="agent-response"]')
        ? node
        : node.querySelector && node.querySelector('[data-testid="agent-response"]');
    if (response && pendingTurn.contains(response)) {
      fadeInResponse(response, 0);
      pendingTurn = null;
    }
  };

  const hasStyleNode = (node) =>
    node.tagName === "STYLE" || node.tagName === "LINK" || (node.firstElementChild && node.getElementsByTagName("style").length > 0);

  let turnCheckQueued = false;
  const queueTurnCheck = () => {
    if (turnCheckQueued) return;
    turnCheckQueued = true;
    queueMicrotask(() => {
      turnCheckQueued = false;
      checkNewTurn();
    });
  };

  const tagCodeHosts = (root) => {
    if (!root) return;
    if (root.nodeType === 1) {
      if (root.classList && root.classList.contains("md-code-surface")) {
        const p = root.parentElement;
        if (p && p.tagName === "PRE" && !p.hasAttribute("data-cd-code-host")) p.setAttribute("data-cd-code-host", "");
        return;
      }
      if (root.tagName === "PRE") {
        for (let i = 0; i < root.children.length; i++) {
          if (root.children[i].classList && root.children[i].classList.contains("md-code-surface")) {
            if (!root.hasAttribute("data-cd-code-host")) root.setAttribute("data-cd-code-host", "");
            return;
          }
        }
      }
    }
    if (root.querySelectorAll) {
      const surfaces = root.querySelectorAll("pre > .md-code-surface");
      for (let i = 0; i < surfaces.length; i++) {
        const p = surfaces[i].parentElement;
        if (p && !p.hasAttribute("data-cd-code-host")) p.setAttribute("data-cd-code-host", "");
      }
    }
  };

  _bus.settingsKick = queueSettingsTag;
  _bus.turnCheck = queueTurnCheck;
  _bus.tagHome = tagHome;
  _bus.checkPendingResponse = checkPendingResponse;
  _bus.tagCodeHosts = tagCodeHosts;
  _bus.styleHandlers.push(() => {
    blankMdCopies();
    lastSheetCount = -1;
    patchAllSheets();
  });
  _bus.slowTicks.push(patchAllSheets);

  blankMdCopies();
  patchAllSheets();
  checkNewTurn();
  tagHome();
  tagCodeHosts(document);
  tagSettingsRows();
  markSplitRows();

  const isEditable = (el) => !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);

  const onKeyDown = (event) => {
    if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
    if (isEditable(document.activeElement)) return;
    if (document.querySelector('[role="dialog"], [role="menu"], [role="listbox"]')) return;
    const editor =
      document.querySelector('[id="antigravity.agentSidePanelInputBox"] [data-lexical-editor="true"]') ||
      document.querySelector('[data-lexical-editor="true"]');
    if (editor && typeof editor.focus === "function") editor.focus();
  };

  window.addEventListener("keydown", onKeyDown);

  let observedSidebar = null;
  let titlebar = null;
  let lastWidth = -1;
  const writeSidebarWidth = () => {
    const sidebar = document.querySelector(".bg-sidebar");
    const bar = document.querySelector(".agy-shell > .shrink-0 > .min-w-0");
    let width = 0;
    if (sidebar) {
      const rect = sidebar.getBoundingClientRect();
      if (rect.left <= 1 && rect.height > 0) width = Math.round(rect.right);
    }
    if (bar !== titlebar) {
      titlebar = bar;
      lastWidth = -1;
    }
    if (titlebar && width !== lastWidth) {
      lastWidth = width;
      titlebar.style.setProperty("--cd-sidebar-w", width + "px");
    }
    return sidebar;
  };
  const resizeObserver = new ResizeObserver(() => writeSidebarWidth());
  const syncSidebarScrollTop = () => {
    const nav = document.querySelector('[data-testid="sidebar-navigation-items"]');
    const navWrap = nav && nav.parentElement;
    const sb = navWrap && navWrap.parentElement;
    if (!sb || !sb.classList || !sb.classList.contains("bg-sidebar")) return;
    const list = sb.querySelector('[data-testid="conversation-list-sidebar"]');
    if (!list) return;
    let body = list;
    while (body && body.parentElement !== sb) body = body.parentElement;
    if (!body || body === navWrap) return;
    if (sb.getAttribute("data-cd-sb-host") !== "1") sb.setAttribute("data-cd-sb-host", "1");
    if (navWrap.getAttribute("data-cd-sb-nav") !== "1") navWrap.setAttribute("data-cd-sb-nav", "1");
    if (body.getAttribute("data-cd-sb-body") !== "1") body.setAttribute("data-cd-sb-body", "1");
    const sep = navWrap.nextElementSibling;
    if (sep && sep !== body && sep.classList && sep.classList.contains("h-px") && sep.getAttribute("data-cd-sb-sep") !== "1") {
      sep.setAttribute("data-cd-sb-sep", "1");
    }
    const footSep = body.nextElementSibling;
    if (footSep && footSep.classList && footSep.classList.contains("h-px")) {
      if (footSep.getAttribute("data-cd-sb-foot-sep") !== "1") footSep.setAttribute("data-cd-sb-foot-sep", "1");
      const foot = footSep.nextElementSibling;
      if (foot && foot.tagName === "DIV" && foot.getAttribute("data-cd-sb-foot") !== "1") {
        foot.setAttribute("data-cd-sb-foot", "1");
      }
    }
    const prev = navWrap.previousElementSibling;
    const topH = prev ? Math.round(prev.getBoundingClientRect().height) : 40;
    const navH = Math.round(nav.getBoundingClientRect().height);
    if (topH >= 0) {
      const topVal = topH + "px";
      if (sb.style.getPropertyValue("--cd-sb-top") !== topVal) sb.style.setProperty("--cd-sb-top", topVal);
    }
    if (navH > 0) {
      const navVal = (navH + 12) + "px";
      if (sb.style.getPropertyValue("--cd-sb-nav-h") !== navVal) sb.style.setProperty("--cd-sb-nav-h", navVal);
    }
  };
  // Tag virtualized sidebar rows carrying GPU-animated spinners/dots with data-cd-spin-row="1" (z-index: 5)
  // so Blink never promotes subsequent normal z-index:1 rows into a grayscale Overlap compositing layer.
  const syncSidebarSpinRows = () => {
    const list = document.querySelector('[data-testid="conversation-list-sidebar"]');
    const wrap = list && list.firstElementChild;
    if (!wrap) return;
    const active = new Set();
    const anims = wrap.querySelectorAll('[data-testid="status-loading-spinner"], .animate-spin, .animate-ping, .animate-pulse');
    let spinIdx = 0;
    for (let i = 0; i < anims.length; i++) {
      let row = anims[i];
      while (row && row.parentElement !== wrap) row = row.parentElement;
      if (row && !active.has(row)) {
        active.add(row);
        const z = String(Math.min(14, 5 + spinIdx++));
        if (row.getAttribute("data-cd-spin-row") !== "1") row.setAttribute("data-cd-spin-row", "1");
        if (row.style.getPropertyValue("--cd-spin-z") !== z) row.style.setProperty("--cd-spin-z", z);
      }
    }
    const prev = wrap.querySelectorAll(':scope > [data-cd-spin-row="1"]');
    for (let i = 0; i < prev.length; i++) {
      if (!active.has(prev[i])) {
        prev[i].removeAttribute("data-cd-spin-row");
        prev[i].style.removeProperty("--cd-spin-z");
      }
    }
  };
  _bus.syncSbSpin = syncSidebarSpinRows;
  const attachSidebar = () => {
    const sidebar = document.querySelector(".bg-sidebar");
    const bar = document.querySelector(".agy-shell > .shrink-0 > .min-w-0");
    syncSidebarScrollTop();
    syncSidebarSpinRows();
    if (sidebar === observedSidebar && bar === titlebar) return;
    if (observedSidebar) resizeObserver.unobserve(observedSidebar);
    observedSidebar = sidebar;
    if (sidebar) resizeObserver.observe(sidebar);
    writeSidebarWidth();
  };
  attachSidebar();
  queueMicrotask(attachSidebar);
  _bus.slowTicks.push(attachSidebar);
  window.addEventListener("resize", writeSidebarWidth, { passive: true });

  onClean(() => {
    delete styleProto.appendChild;
    delete styleProto.insertBefore;
    document.querySelectorAll("[data-cd-split-secondary]").forEach((row) => row.removeAttribute("data-cd-split-secondary"));
    document.querySelectorAll("[data-cd-code-host]").forEach((el) => el.removeAttribute("data-cd-code-host"));
    document.querySelectorAll("[data-cd-hide]").forEach((el) => el.removeAttribute("data-cd-hide"));
    document.querySelectorAll("[data-cd-sb-host]").forEach((el) => {
      el.removeAttribute("data-cd-sb-host");
      el.style.removeProperty("--cd-sb-top");
      el.style.removeProperty("--cd-sb-nav-h");
    });
    document.querySelectorAll("[data-cd-sb-nav]").forEach((el) => el.removeAttribute("data-cd-sb-nav"));
    document.querySelectorAll("[data-cd-sb-sep]").forEach((el) => el.removeAttribute("data-cd-sb-sep"));
    document.querySelectorAll("[data-cd-sb-body]").forEach((el) => el.removeAttribute("data-cd-sb-body"));
    document.querySelectorAll("[data-cd-sb-foot-sep]").forEach((el) => el.removeAttribute("data-cd-sb-foot-sep"));
    document.querySelectorAll("[data-cd-sb-foot]").forEach((el) => el.removeAttribute("data-cd-sb-foot"));
    document.querySelectorAll("[data-cd-spin-row]").forEach((el) => el.removeAttribute("data-cd-spin-row"));
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("resize", writeSidebarWidth);
    resizeObserver.disconnect();
    if (titlebar) titlebar.style.removeProperty("--cd-sidebar-w");
    document.body.style.removeProperty("--cd-sidebar-w");
    document.body.removeAttribute("data-cd-page");
  });
})();


(function initUsageRail() {
  const LS_OPEN = "cd.rail.open";
  const LS_COLLAPSED = "cd.rail.collapsed";
  const LS_LANG = "cd.rail.lang";
  const RAIL_W = 280;
  const MIN_CHAT_W = 600;
  const sx = (pct) => (Math.max(0, Math.min(100, Number(pct) || 0)) / 100).toFixed(4);
  const LOCALE_BADGE = { en: "EN", "zh-CN": "中文", "zh-TW": "繁中", ja: "日本語", ko: "한국어" };
  const readHostLocale = () => (_bus.getLocale ? _bus.getLocale() : "en");
  let lastHostLocale = readHostLocale();
  const DICT = {
    en: {
      session: "Session", model: "Model", status: "Status", live: "Generating", idle: "Idle", turns: "Turns / calls",
      context: "Context", instr: "Instructions & tools", conv: "Conversation", free: "Free", window: "Window",
      speed: "Speed", stream: "Output speed", e2e: "End-to-end", ttft: "Time to first token", wait: "Wait", duration: "Call duration",
      cache: "Cache", hitLast: "Hit rate (last call)", cacheRead: "Cache read", newIn: "New input", hitSession: "Hit rate (session)", cacheSession: "Cache read (session)",
      tokens: "Tokens", inputLast: "Input (last call)", outLast: "Output (last call)", outTurn: "Output (this turn)", inSession: "New input (session)", outSession: "Output (session)", subagents: "Subagents",
      think: "think", resp: "resp", merged: "think + resp merged", steps: "steps", outUnit: "out",
      empty: "No usage data for this conversation yet. It appears after the next reply.", waiting: "Loading usage data…",
      updated: "Updated", gen: "Call #{n}", toggle: "Usage panel (Ctrl+Shift+U)", switchTitle: "Switch usage panel language",
      rawNote: "Raw mode (data format changed)",
      usageKicker: "Usage", kpiCtx: "Context", kpiSpeed: "Speed", kpiCache: "Cache",
      collapseAll: "Collapse all", expandAll: "Expand all",
      unitH: "h", unitM: "m", unitS: "s"
    },
    "zh-CN": {
      session: "会话", model: "模型", status: "状态", live: "生成中", idle: "空闲", turns: "轮次 / 调用",
      context: "上下文", instr: "指令与工具", conv: "对话内容", free: "剩余可用", window: "窗口占用",
      speed: "输出速度", stream: "流式速度", e2e: "端到端速度", ttft: "首字延迟", wait: "等待耗时", duration: "本次耗时",
      cache: "缓存", hitLast: "本次命中", cacheRead: "缓存读取", newIn: "新增输入", hitSession: "会话命中", cacheSession: "会话缓存读取",
      tokens: "Token 用量", inputLast: "本次输入", outLast: "本次输出", outTurn: "本轮输出", inSession: "会话新增输入", outSession: "会话总输出", subagents: "子 Agent",
      think: "思考", resp: "正文", merged: "思考与正文合并计数", steps: "步", outUnit: "输出",
      empty: "当前会话暂无用量数据，发送消息后会自动显示。", waiting: "正在读取用量数据…",
      updated: "更新于", gen: "第 {n} 次调用", toggle: "用量面板 (Ctrl+Shift+U)", switchTitle: "切换用量面板语言",
      rawNote: "原始数据模式（数据格式已变更）",
      usageKicker: "实时用量", kpiCtx: "上下文", kpiSpeed: "速度", kpiCache: "缓存",
      collapseAll: "全部折叠", expandAll: "全部展开",
      unitH: "小时", unitM: "分", unitS: "秒"
    },
    "zh-TW": {
      session: "工作階段", model: "模型", status: "狀態", live: "產生中", idle: "閒置", turns: "輪次 / 呼叫",
      context: "內容視窗", instr: "指令與工具", conv: "對話內容", free: "剩餘可用", window: "視窗佔用",
      speed: "輸出速度", stream: "串流速度", e2e: "端對端速度", ttft: "首字延遲", wait: "等待耗時", duration: "本次耗時",
      cache: "快取", hitLast: "本次命中", cacheRead: "快取讀取", newIn: "新增輸入", hitSession: "工作階段命中", cacheSession: "工作階段快取讀取",
      tokens: "Token 用量", inputLast: "本次輸入", outLast: "本次輸出", outTurn: "本輪輸出", inSession: "工作階段新增輸入", outSession: "工作階段總輸出", subagents: "子 Agent",
      think: "思考", resp: "本文", merged: "思考與本文合併計數", steps: "步", outUnit: "輸出",
      empty: "目前對話尚無用量資料，傳送訊息後將自動顯示。", waiting: "正在讀取用量資料…",
      updated: "更新於", gen: "第 {n} 次呼叫", toggle: "用量面板 (Ctrl+Shift+U)", switchTitle: "切換用量面板語言",
      rawNote: "原始資料模式（資料格式已變更）",
      usageKicker: "即時用量", kpiCtx: "內容視窗", kpiSpeed: "速度", kpiCache: "快取",
      collapseAll: "全部摺疊", expandAll: "全部展開",
      unitH: "小時", unitM: "分", unitS: "秒"
    },
    ja: {
      session: "セッション", model: "モデル", status: "ステータス", live: "生成中", idle: "待機中", turns: "ターン / 呼出",
      context: "コンテキスト", instr: "指示とツール", conv: "会話", free: "空き", window: "使用量",
      speed: "速度", stream: "出力速度", e2e: "全体速度", ttft: "初回トークン", wait: "待機時間", duration: "所要時間",
      cache: "キャッシュ", hitLast: "ヒット率（直近）", cacheRead: "キャッシュ読込", newIn: "新規入力", hitSession: "ヒット率（累計）", cacheSession: "キャッシュ読込（累計）",
      tokens: "トークン", inputLast: "入力（直近）", outLast: "出力（直近）", outTurn: "出力（今ターン）", inSession: "新規入力（累計）", outSession: "総出力（累計）", subagents: "サブエージェント",
      think: "思考", resp: "応答", merged: "思考・応答合算", steps: "ステップ", outUnit: "出力",
      empty: "この会話の使用量データはまだありません。次の返信後に表示されます。", waiting: "使用量を読み込み中…",
      updated: "更新", gen: "呼出 #{n}", toggle: "使用量パネル (Ctrl+Shift+U)", switchTitle: "使用量パネルの言語を切替",
      rawNote: "生データ表示（形式変更のため）",
      usageKicker: "使用量", kpiCtx: "コンテキスト", kpiSpeed: "速度", kpiCache: "キャッシュ",
      collapseAll: "すべて折りたたむ", expandAll: "すべて展開",
      unitH: "時間", unitM: "分", unitS: "秒"
    },
    ko: {
      session: "세션", model: "모델", status: "상태", live: "생성 중", idle: "유휴", turns: "턴 / 호출",
      context: "컨텍스트", instr: "지침 및 도구", conv: "대화", free: "여유", window: "사용량",
      speed: "속도", stream: "출력 속도", e2e: "종단 간 속도", ttft: "첫 토큰 지연", wait: "대기 시간", duration: "소요 시간",
      cache: "캐시", hitLast: "적중률 (최근)", cacheRead: "캐시 읽기", newIn: "신규 입력", hitSession: "적중률 (세션)", cacheSession: "캐시 읽기 (세션)",
      tokens: "토큰", inputLast: "입력 (최근)", outLast: "출력 (최근)", outTurn: "출력 (이번 턴)", inSession: "신규 입력 (세션)", outSession: "총 출력 (세션)", subagents: "하위 에이전트",
      think: "추론", resp: "응답", merged: "추론·응답 합산", steps: "단계", outUnit: "출력",
      empty: "이 대화의 사용량 데이터가 아직 없습니다. 다음 응답 후 표시됩니다.", waiting: "사용량 데이터 불러오는 중…",
      updated: "업데이트", gen: "호출 #{n}", toggle: "사용량 패널 (Ctrl+Shift+U)", switchTitle: "사용량 패널 언어 전환",
      rawNote: "원본 데이터 모드 (형식 변경)",
      usageKicker: "사용량", kpiCtx: "컨텍스트", kpiSpeed: "속도", kpiCache: "캐시",
      collapseAll: "모두 접기", expandAll: "모두 펼치기",
      unitH: "시간", unitM: "분", unitS: "초"
    }
  };
  const SUB_TERMS = {
    en: { sub: "Subagents", sync: "syncing", calls: "calls", newT: "New", cache: "Cache", out: "Out", idx: "Indexing", sess: "sub-sessions", think: "Think", resp: "Resp", total: "Total" },
    "zh-CN": { sub: "子 Agent", sync: "同步中", calls: "次调用", newT: "新增", cache: "缓存", out: "输出", idx: "正在索引", sess: "个子会话", think: "思考", resp: "正文", total: "总计" },
    "zh-TW": { sub: "子 Agent", sync: "同步中", calls: "次呼叫", newT: "新增", cache: "快取", out: "輸出", idx: "正在索引", sess: "個子工作階段", think: "思考", resp: "本文", total: "總計" },
    ja: { sub: "サブエージェント", sync: "同期中", calls: "回呼出", newT: "新規", cache: "キャッシュ", out: "出力", idx: "インデックス中", sess: "件のサブセッション", think: "思考", resp: "応答", total: "合計" },
    ko: { sub: "하위 에이전트", sync: "동기화 중", calls: "회 호출", newT: "신규", cache: "캐시", out: "출력", idx: "인덱싱 중", sess: "개 하위 세션", think: "추론", resp: "응답", total: "합계" }
  };
  const RAW_LABEL_MAP = [
    [/^(Throughput|生成速度)$/i, "speed"],
    [/^(Latency|响应耗时)$/i, "duration"],
    [/^(Context|当前上下文)$/i, "context"],
    [/^(Step Output|本步输出量)$/i, "outLast"],
    [/^(Turn Total|本轮合计)$/i, "outTurn"],
    [/^(Total Input|累计输入量)$/i, "inSession"],
    [/^(Total Output|累计输出量)$/i, "outSession"],
    [/^(Subagents|子\s*Agent)$/i, "subagents"]
  ];
  const detectLocale = () => {
    try {
      const saved = localStorage.getItem(LS_LANG);
      if (saved) {
        const norm = _bus.normLocale ? _bus.normLocale(saved) : saved === "zh" ? "zh-CN" : saved;
        if (DICT[norm]) return norm;
      }
    } catch {}
    return DICT[lastHostLocale] ? lastHostLocale : "en";
  };
  let lang = detectLocale();
  let T = DICT[lang] || DICT.en;
  const nextToggleLocale = () => (lang === "en" ? (lastHostLocale !== "en" && DICT[lastHostLocale] ? lastHostLocale : "zh-CN") : "en");
  const toggleBadge = () => LOCALE_BADGE[nextToggleLocale()] || "EN";
  const locSub = (s) => {
    if (!s) return s;
    const m = SUB_TERMS[lang] || SUB_TERMS.en;
    return String(s)
      .replace(/子\s*Agent|\bSubagents?\b/gi, m.sub)
      .replace(/正在索引|\bIndexing\b/gi, m.idx)
      .replace(/同步中|\bsyncing\b/gi, m.sync)
      .replace(/个子会话|\bsub-sessions?\b/gi, m.sess)
      .replace(/次调用|\bcalls?\b/gi, m.calls)
      .replace(/思考链|\bThink\b/g, m.think)
      .replace(/正文\/工具|\bResp\b/g, m.resp)
      .replace(/新增|\bNew\b/g, m.newT)
      .replace(/缓存读取|缓存|\bCache\b/g, m.cache)
      .replace(/输出|\bOut\b/g, m.out)
      .replace(/总计|\bTotal\b/g, m.total);
  };
  const locRawLabel = (lbl) => {
    const s = String(lbl || "").trim();
    for (let i = 0; i < RAW_LABEL_MAP.length; i++) {
      if (RAW_LABEL_MAP[i][0].test(s)) return T[RAW_LABEL_MAP[i][1]] || s;
    }
    return locSub(s);
  };

  const ICON = {
    model: '<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9.5 9.5h5v5h-5zM9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
    status: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    turns: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    stream: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
    e2e: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
    ttft: '<path d="M10 2h4M12 14l3-3"/><circle cx="12" cy="14" r="8"/>',
    duration: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    hit: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    cache: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    input: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
    output: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    sigma: '<path d="M18 7V4H6l6 8-6 8h12v-3"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
    sub: '<rect x="4" y="8" width="16" height="12" rx="2"/><path d="M12 8V4M9 13v2M15 13v2"/>',
    chev: '<path d="m9 6 6 6-6 6"/>',
    fold: '<path d="m7 20 5-5 5 5"/><path d="m7 4 5 5 5-5"/>',
    unfold: '<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>',
    panel: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>'
  };
  const svg = (name, size = 16) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;
  const esc = (v) =>
    String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  const toNum = (s) => {
    if (s == null) return NaN;
    const m = String(s).trim().match(/^([\d.,]+)\s*([kKmM]?)/);
    if (!m) return NaN;
    const n = parseFloat(m[1].replace(/,/g, ""));
    const u = m[2].toLowerCase();
    return u === "k" ? n * 1e3 : u === "m" ? n * 1e6 : n;
  };
  const fmtTok = (s) => {
    const n = typeof s === "number" ? s : toNum(s);
    if (!Number.isFinite(n)) return s == null ? "—" : String(s);
    if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 1 : 2) + "M";
    if (n >= 1e4) return Math.round(n / 1e3) + "k";
    if (n >= 1e3) return (n / 1e3).toFixed(1) + "k";
    return String(Math.round(n));
  };
  const fmtSec = (s) => {
    const n = parseFloat(s);
    if (!Number.isFinite(n)) return "—";
    const sp = lang === "zh-CN" || lang === "zh-TW" || lang === "ja" ? " " : "";
    if (n >= 59.95) {
      const total = Math.round(n);
      const hrs = Math.floor(total / 3600);
      const mins = Math.floor((total % 3600) / 60);
      const secs = total % 60;
      if (hrs > 0) return mins ? `${hrs}${sp}${T.unitH} ${mins}${sp}${T.unitM}` : `${hrs}${sp}${T.unitH}`;
      return secs ? `${mins}${sp}${T.unitM} ${secs}${sp}${T.unitS}` : `${mins}${sp}${T.unitM}`;
    }
    return (n >= 10 ? n.toFixed(1) : n.toFixed(2)) + sp + T.unitS;
  };
  const pick = (text, re) => {
    const m = text.match(re);
    return m ? m[1] : null;
  };
  const tierOf = (pct) => (pct >= 95 ? "good" : pct >= 90 ? "fair" : pct >= 50 ? "low" : "bad");

  const parseCache = new Map();
  const parsePayload = (payload) => {
    const tpl = document.createElement("template");
    tpl.innerHTML = payload.tooltipHtml || "";
    const root = tpl.content;
    const d = { extra: [] };
    const meta = root.querySelector(".ag-tt-hdr:not(.ag-tt-sec) .ag-tt-hdr-meta");
    if (meta) {
      const t = meta.textContent;
      d.ctxPct = parseInt(pick(t, /(\d+)\s*%/) || "", 10);
      const m = t.match(/([\d.,]+\s*[kKmM]?)\s*\/\s*([\d.,]+\s*[kKmM]?)/);
      if (m) {
        d.ctxUsed = m[1].replace(/\s/g, "");
        d.ctxLimit = m[2].replace(/\s/g, "");
      }
    }
    const segInstr = root.querySelector(".ag-tt-ctx-seg-instr");
    const segConv = root.querySelector(".ag-tt-ctx-seg-conv");
    d.barInstr = segInstr ? parseFloat(segInstr.style.width) || 0 : 0;
    d.barConv = segConv ? parseFloat(segConv.style.width) || 0 : 0;
    d.ctxClass = segConv && segConv.classList.contains("ag-ctx-crit") ? "crit" : segConv && segConv.classList.contains("ag-ctx-warn") ? "warn" : "ok";
    root.querySelectorAll(".ag-tt-leg-item").forEach((item) => {
      const b = item.querySelector("b");
      const val = b ? b.textContent.trim() : "";
      if (item.querySelector(".ag-tt-swatch-instr")) d.legInstr = val;
      else if (item.querySelector(".ag-tt-swatch-conv")) d.legConv = val;
      else if (item.querySelector(".ag-tt-swatch-free")) d.legFree = val;
    });
    root.querySelectorAll(".ag-tt-sec").forEach((sec) => {
      const t = sec.textContent;
      const gen = pick(t, /#\s*(\d+)/);
      if (gen) d.gen = gen;
      const s = t.match(/\(\s*(\d+)[^/\d]*\/\s*(\d+)/);
      if (s && !gen) {
        d.turns = s[1];
        d.calls = s[2];
      }
    });
    root.querySelectorAll(".ag-tt-row").forEach((row) => {
      const lblEl = row.querySelector(".ag-tt-lbl");
      const valEl = row.querySelector(".ag-tt-val") || row.querySelector(".ag-tt-compact-right");
      const lbl = lblEl ? lblEl.textContent.trim() : "";
      const val = valEl ? valEl.textContent.replace(/\s+/g, " ").trim() : "";
      // Every recognised row that fails to parse falls through to `extra`, so no value is ever dropped.
      let ok = true;
      if (/^(Throughput|生成速度)/.test(lbl)) {
        d.tpsStream = pick(val, /(?:Stream|流式)\s*([\d.]+)\s*tok/);
        d.tpsE2e = pick(val, /(?:E2E|端到端)[^\d]*([\d.]+)\s*tok/);
        ok = !!(d.tpsStream || d.tpsE2e);
      } else if (/^(Latency|响应耗时)/.test(lbl)) {
        d.ttft = pick(val, /(?:TTFT|Wait|等待)\s*([\d.]+)s/);
        d.isWait = /^(Wait|等待)/.test(val);
        d.callDur = pick(val, /(?:Total|总计)\s*([\d.]+)s/);
        ok = !!(d.ttft || d.callDur);
      } else if (/^(Context|当前上下文)/.test(lbl)) {
        const m = val.match(/([\d,]+)\s*\(\s*(?:New|新增)\s*([\d,]+)\s*\+\s*(?:Cache|缓存)\s*([\d,]+)\s*,\s*([\d.]+)%/);
        if (m) {
          d.inLast = m[1];
          d.newLast = m[2];
          d.cacheLast = m[3];
          d.hitLast = parseFloat(m[4]);
        }
        ok = !!m;
      } else if (/^(Step Output|本步输出量)/.test(lbl)) {
        d.outLast = pick(val, /^([\d,]+)/);
        d.outLastThink = pick(val, /(?:Think|思考链)\s*([\d,]+)/);
        d.outLastResp = pick(val, /(?:Resp|正文\/工具)\s*([\d,]+)/);
        ok = !!d.outLast;
      } else if (/^(Turn Total|本轮合计)/.test(lbl)) {
        d.turnSteps = pick(lbl, /(\d+)/);
        d.outTurn = pick(val, /(?:Out|输出)\s*([\d,]+)/);
        d.turnDur = pick(val, /([\d.]+)s\s*$/);
        ok = !!d.outTurn;
      } else if (/^(Total Input|累计输入量)/.test(lbl)) {
        d.inSession = pick(val, /(?:New|新增)\s*([\d.,]+[kKmM]?)/);
        d.cacheSession = pick(val, /(?:Cache|缓存读取)\s*([\d.,]+[kKmM]?)/);
        const hit = pick(val, /([\d.]+)%/);
        d.hitSession = hit == null ? NaN : parseFloat(hit);
        ok = !!(d.inSession || d.cacheSession);
      } else if (/^(Total Output|累计输出量)/.test(lbl)) {
        d.outSession = pick(val, /(?:Total|总计)\s*([\d.,]+[kKmM]?)/);
        d.outSessionThink = pick(val, /(?:Think|思考链)\s*([\d.,]+[kKmM]?)/);
        d.outSessionResp = pick(val, /(?:Resp|正文\/工具)\s*([\d.,]+[kKmM]?)/);
        d.outSessionSub = pick(val, /(?:Sub|子)\s*([\d.,]+[kKmM]?)/);
        ok = !!d.outSession;
      } else if (/^(Subagents|子 Agent)/.test(lbl)) {
        d.subLabel = lbl;
        d.subVal = val;
      } else {
        ok = false;
      }
      if (!ok && (lbl || val)) d.extra.push([lbl || "·", val]);
    });
    d.groups = rawGroups(root);
    d.recognized = [d.ctxPct, d.tpsStream, d.tpsE2e, d.inLast, d.outLast, d.outTurn, d.inSession, d.outSession].filter(
      (v) => v != null && v !== "" && !(typeof v === "number" && Number.isNaN(v))
    ).length;
    return d;
  };
  // Format-agnostic view of the tooltip: every header and every label/value pair, in order.
  const rawGroups = (root) => {
    const groups = [];
    let cur = null;
    const push = (lbl, val) => {
      if (!cur) groups.push((cur = { title: "", rows: [] }));
      if (lbl || val) cur.rows.push([lbl, val]);
    };
    root.querySelectorAll(".ag-tt-hdr, .ag-tt-row, .ag-tt-leg-item, .ag-tt-compact-note, .ag-tt-warn").forEach((el) => {
      if (el.classList.contains("ag-tt-hdr")) {
        const spans = el.querySelectorAll(":scope > span");
        const title = (spans[0] || el).textContent.replace(/\s+/g, " ").trim();
        const meta = spans.length > 1 ? spans[spans.length - 1].textContent.replace(/\s+/g, " ").trim() : "";
        groups.push((cur = { title, meta, rows: [] }));
      } else if (el.classList.contains("ag-tt-row")) {
        const lblEl = el.querySelector(".ag-tt-lbl");
        const lbl = lblEl ? lblEl.textContent.trim() : "";
        const val = el.textContent.replace(/\s+/g, " ").trim().slice(lbl.length).trim();
        push(lbl, val);
      } else if (el.classList.contains("ag-tt-leg-item")) {
        const b = el.querySelector("b");
        const val = b ? b.textContent.trim() : "";
        push(el.textContent.replace(val, "").replace(/\s+/g, " ").trim(), val);
      } else {
        push("", el.textContent.replace(/\s+/g, " ").trim());
      }
    });
    return groups;
  };
  const inlineText = (payload) => {
    const tpl = document.createElement("template");
    tpl.innerHTML = payload.inlineHtml || "";
    return tpl.content.textContent.replace(/\s+/g, " ").trim();
  };
  const getParsed = (cid) => {
    const store = window.__ag_metrics_by_id;
    const payload = store && store[cid];
    if (!payload) return { state: "waiting" };
    if (!payload.hasData) return { state: payload.dbFound === false ? "waiting" : "empty" };
    const sig = payload.sig || payload.tooltipHtml || "";
    const cached = parseCache.get(cid);
    if (cached && cached.sig === sig) return cached.res;
    let data = null;
    try {
      data = parsePayload(payload);
    } catch {}
    let res;
    if (data && data.recognized > 0) res = { state: "data", data, at: Date.now() };
    else if (data && data.groups.length) res = { state: "raw", groups: data.groups, at: Date.now() };
    else {
      const text = inlineText(payload);
      res = text ? { state: "raw", groups: [{ title: "", rows: [["", text]] }], at: Date.now() } : { state: "empty" };
    }
    parseCache.set(cid, { sig, res });
    if (parseCache.size > 24) parseCache.delete(parseCache.keys().next().value);
    return res;
  };

  const DEFAULT_COLLAPSED = { speed: true, cache: true, tokens: true };
  let collapsed = { ...DEFAULT_COLLAPSED };
  try {
    const raw = localStorage.getItem(LS_COLLAPSED);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && Object.keys(parsed).length > 0) {
        collapsed = { ...DEFAULT_COLLAPSED, ...parsed };
      }
    }
  } catch {}
  const readOpen = () => {
    try {
      return localStorage.getItem(LS_OPEN) !== "0";
    } catch {
      return true;
    }
  };
  let open = readOpen();
  const syncOpenAttr = () => document.documentElement.setAttribute("data-cd-rail", open ? "open" : "closed");

  const row = (icon, label, value, opts = {}) => {
    const lead = opts.swatch ? `<i class="cd-swatch cd-swatch-${opts.swatch}"></i>` : `<span class="cd-row-ic">${svg(icon)}</span>`;
    const bar =
      opts.bar != null && Number.isFinite(opts.bar)
        ? `<span class="cd-minibar cd-tier-${opts.tier || "ok"}"><i style="transform:scaleX(${sx(opts.bar)})"></i></span>`
        : "";
    const main = `${lead}<span class="cd-row-lbl">${esc(label)}</span>${bar}<span class="cd-row-val">${opts.valueHtml || esc(value)}</span>`;
    if (opts.sub) {
      return `<div class="cd-row cd-row-multi"${opts.title ? ` title="${esc(opts.title)}"` : ""}><div class="cd-row-main">${main}</div><div class="cd-sub">${esc(opts.sub)}</div></div>`;
    }
    return `<div class="cd-row"${opts.title ? ` title="${esc(opts.title)}"` : ""}>${main}</div>`;
  };
  const section = (key, title, metaHtml, bodyHtml, extraCls = "") => {
    const isCollapsed = !!collapsed[key];
    const cls = extraCls ? `cd-sec ${extraCls}` : "cd-sec";
    return `<section class="${cls}" data-cd-sec="${key}"${isCollapsed ? " data-collapsed" : ""}><button type="button" class="cd-sec-hd" data-cd-toggle="${key}"><span class="cd-sec-title">${esc(title)}</span><span class="cd-chev">${svg("chev", 12)}</span><span class="cd-sec-meta">${metaHtml || ""}</span></button><div class="cd-sec-bd">${bodyHtml}</div></section>`;
  };

  const shortModel = (label) => (label || "").replace(/^Claude\s+/i, "").replace(/^Gemini\s+/i, "Gemini ").trim() || "—";

  const buildHtml = (info) => {
    const { res, model, live } = info;
    const d = res.state === "data" ? res.data : null;
    const parts = [];
    const secKeys = [];
    const addSec = (key, title, metaHtml, bodyHtml, extraCls = "") => {
      secKeys.push(key);
      parts.push(section(key, title, metaHtml, bodyHtml, extraCls));
    };
    const statusHtml = `<span class="cd-status"><i class="cd-dot${live ? " cd-live" : ""}"></i>${esc(live ? T.live : T.idle)}</span>`;
    let sessionBody = row("model", T.model, shortModel(model), { title: model || "" });
    sessionBody += row("status", T.status, "", { valueHtml: statusHtml });
    if (d && d.calls) sessionBody += row("turns", T.turns, `${d.turns} / ${d.calls}`);
    addSec("session", T.session, "", sessionBody);

    if (!d) {
      const ctxPct = info.officialCtxPct;
      if (Number.isFinite(ctxPct)) {
        addSec(
          "context",
          T.context,
          `<span>${ctxPct}%</span><span class="cd-minibar cd-tier-ok"><i style="transform:scaleX(${sx(ctxPct)})"></i></span>`,
          `<div class="cd-stack"><span class="cd-seg-conv" style="transform:scaleX(${sx(ctxPct)})"></span></div>`
        );
      }
      if (res.state === "raw") {
        res.groups.forEach((g, i) => {
          const body = g.rows.map(([l, v]) => (l ? row("sigma", locRawLabel(l), "", { sub: locSub(v) }) : `<div class="cd-empty">${esc(locSub(v))}</div>`)).join("");
          addSec("raw" + i, g.title ? locRawLabel(g.title) : T.tokens, g.meta ? `<span>${esc(locSub(g.meta))}</span>` : "", body);
        });
        parts.push(`<div class="cd-foot"><span>${esc(T.rawNote)}</span><button type="button" class="cd-lang-btn" data-cd-lang title="${esc(T.switchTitle)}">${esc(toggleBadge())}</button></div>`);
        return parts.join("");
      }
      parts.push(`<div class="cd-empty">${esc(res.state === "waiting" ? T.waiting : T.empty)}</div>`);
      parts.push(`<div class="cd-foot"><span></span><button type="button" class="cd-lang-btn" data-cd-lang title="${esc(T.switchTitle)}">${esc(toggleBadge())}</button></div>`);
      return parts.join("");
    }

    const pct = Number.isFinite(d.ctxPct) ? d.ctxPct : null;
    const ctxMeta =
      pct == null
        ? ""
        : `<span>${pct}%</span><span class="cd-minibar cd-ctx-${d.ctxClass}"><i style="transform:scaleX(${sx(pct > 0 ? Math.max(4, pct) : 0)})"></i></span>`;
    const instrPct = Math.max(0, Math.min(100, Number(d.barInstr) || 0));
    const totalPct = Math.max(instrPct, Math.min(100, instrPct + Math.max(0, Number(d.barConv) || 0)));
    let ctxBody = `<div class="cd-stack cd-ctx-${d.ctxClass}"><span class="cd-seg-conv" style="transform:scaleX(${sx(totalPct)})"></span><span class="cd-seg-instr" style="transform:scaleX(${sx(instrPct)})"></span></div>`;
    if (d.legInstr) ctxBody += row(null, T.instr, d.legInstr, { swatch: "instr" });
    if (d.legConv) ctxBody += row(null, T.conv, d.legConv, { swatch: "conv" });
    if (d.legFree) ctxBody += row(null, T.free, d.legFree, { swatch: "free" });
    if (d.ctxUsed) ctxBody += row("layers", T.window, "", { valueHtml: `<b>${esc(d.ctxUsed)}</b> / ${esc(d.ctxLimit)}` });
    addSec("context", T.context, ctxMeta, ctxBody, `cd-ctx-${d.ctxClass}`);

    let speedBody = "";
    if (d.tpsStream) speedBody += row("stream", T.stream, "", { valueHtml: `<b>${esc(d.tpsStream)}</b> tok/s` });
    if (d.tpsE2e) speedBody += row("e2e", T.e2e, "", { valueHtml: `<b>${esc(d.tpsE2e)}</b> tok/s` });
    if (d.ttft) speedBody += row("ttft", d.isWait ? T.wait : T.ttft, fmtSec(d.ttft));
    if (d.callDur) speedBody += row("duration", T.duration, fmtSec(d.callDur));
    const speedHead = d.tpsStream || d.tpsE2e;
    if (speedBody) addSec("speed", T.speed, speedHead ? `<span>${esc(Math.round(parseFloat(speedHead)))} tok/s</span>` : "", speedBody);

    let cacheBody = "";
    if (Number.isFinite(d.hitLast)) cacheBody += row("hit", T.hitLast, `${d.hitLast.toFixed(1)}%`, { bar: d.hitLast, tier: tierOf(d.hitLast) });
    if (d.cacheLast) cacheBody += row("cache", T.cacheRead, fmtTok(d.cacheLast), { title: d.cacheLast });
    if (d.newLast) cacheBody += row("plus", T.newIn, fmtTok(d.newLast), { title: d.newLast });
    if (Number.isFinite(d.hitSession)) cacheBody += row("hit", T.hitSession, `${d.hitSession.toFixed(1)}%`, { bar: d.hitSession, tier: tierOf(d.hitSession) });
    if (d.cacheSession) cacheBody += row("cache", T.cacheSession, fmtTok(d.cacheSession));
    const cacheHead = Number.isFinite(d.hitLast) ? `<span class="cd-tier-txt-${tierOf(d.hitLast)}">${d.hitLast.toFixed(1)}%</span>` : "";
    if (cacheBody) addSec("cache", T.cache, cacheHead, cacheBody);

    let tokBody = "";
    if (d.inLast) tokBody += row("input", T.inputLast, fmtTok(d.inLast), { title: d.inLast });
    if (d.outLast) {
      const sub = d.outLastThink ? `${T.think} ${fmtTok(d.outLastThink)} · ${T.resp} ${fmtTok(d.outLastResp)}` : "";
      tokBody += row("output", T.outLast, fmtTok(d.outLast), { title: d.outLast, sub });
    }
    if (d.outTurn) {
      const stepStr = d.turnSteps ? (lang === "ko" ? `${d.turnSteps}${T.steps}` : `${d.turnSteps} ${T.steps}`) : "";
      const sub = [stepStr, d.turnDur ? fmtSec(d.turnDur) : ""].filter(Boolean).join(" · ");
      tokBody += row("output", T.outTurn, fmtTok(d.outTurn), { title: d.outTurn, sub });
    }
    if (d.inSession) tokBody += row("input", T.inSession, fmtTok(d.inSession));
    if (d.outSession) {
      const sub = d.outSessionThink ? `${T.think} ${fmtTok(d.outSessionThink)} · ${T.resp} ${fmtTok(d.outSessionResp)}` : "";
      tokBody += row("sigma", T.outSession, fmtTok(d.outSession), { sub });
    }
    if (d.subVal) tokBody += row("sub", d.subLabel ? locRawLabel(d.subLabel) : T.subagents, "", { sub: locSub(d.subVal), valueHtml: "" });
    for (const [l, v] of d.extra) tokBody += row("sigma", locRawLabel(l), "", { sub: locSub(v) });
    const tokHead = d.outSession ? `<span>${esc(fmtTok(d.outSession))} ${esc(T.outUnit)}</span>` : "";
    if (tokBody) addSec("tokens", T.tokens, tokHead, tokBody);

    const time = new Date(res.at).toLocaleTimeString(lang === "en" ? "en-US" : lang, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: lang === "en" });
    const genText = d.gen ? ` · ${T.gen.replace("{n}", d.gen)}` : "";
    parts.push(`<div class="cd-foot"><span>${esc(T.updated)} ${esc(time)}${esc(genText)}</span><button type="button" class="cd-lang-btn" data-cd-lang title="${esc(T.switchTitle)}">${esc(toggleBadge())}</button></div>`);
    return parts.join("");
  };

  const rails = new Map();
  const onRailClick = (event) => {
    const langBtn = event.target.closest && event.target.closest("[data-cd-lang]");
    if (langBtn) {
      lang = nextToggleLocale();
      T = DICT[lang] || DICT.en;
      try {
        localStorage.setItem(LS_LANG, lang);
      } catch {}
      toolbarButtons.forEach((b) => {
        b.setAttribute("aria-label", T.toggle);
        b.setAttribute("title", T.toggle);
      });
      for (const [host, state] of rails) {
        state.rail.setAttribute("aria-label", T.toggle);
        state.key = "";
        if (open && !state.narrow && !state.overviewOpen) renderRail(host, state);
      }
      return;
    }
    const btn = event.target.closest && event.target.closest("[data-cd-toggle]");
    if (!btn) return;
    const key = btn.getAttribute("data-cd-toggle");
    collapsed[key] = !collapsed[key];
    try {
      localStorage.setItem(LS_COLLAPSED, JSON.stringify(collapsed));
    } catch {}
    document.querySelectorAll(`.cd-rail [data-cd-sec="${key}"]`).forEach((sec) => {
      if (collapsed[key]) sec.setAttribute("data-collapsed", "");
      else sec.removeAttribute("data-collapsed");
    });
  };

  const resizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const state = rails.get(entry.target);
      if (!state) continue;
      const narrow = entry.contentRect.width < RAIL_W + MIN_CHAT_W;
      if (narrow !== state.narrow) {
        state.narrow = narrow;
        if (narrow) {
          state.rail.setAttribute("data-cd-narrow", "");
          entry.target.removeAttribute("data-cd-rail-host");
        } else {
          state.rail.removeAttribute("data-cd-narrow");
          entry.target.setAttribute("data-cd-rail-host", "");
        }
      }
    }
  });

  const mountRail = (host) => {
    const rail = document.createElement("aside");
    rail.className = "cd-rail";
    rail.setAttribute("data-ag-plugin-ui", "1");
    rail.setAttribute("data-ag-no-i18n", "1");
    rail.setAttribute("aria-label", T.toggle);
    const inner = document.createElement("div");
    inner.className = "cd-rail-inner";
    rail.appendChild(inner);
    rail.addEventListener("click", onRailClick);
    host.appendChild(rail);
    host.setAttribute("data-cd-rail-host", "");
    const state = { rail, inner, key: "", narrow: false, overviewOpen: false };
    rails.set(host, state);
    resizeObserver.observe(host);
    return state;
  };

  const officialCtxPct = (host) => {
    const btn = host.querySelector('[data-testid="context-usage-indicator"]');
    const label = btn && (btn.getAttribute("data-ag-orig-aria-label") || btn.getAttribute("aria-label"));
    const m = label && label.match(/(\d+)\s*%/);
    return m ? parseInt(m[1], 10) : NaN;
  };

  const renderRail = (host, state) => {
    if (state.rail.parentElement !== host) host.appendChild(state.rail);
    const view = host.querySelector('[data-testid="conversation-view"]');
    const cid = view ? (view.getAttribute("data-cascade-id") || "").toLowerCase() : "";
    const res = cid ? getParsed(cid) : { state: "empty" };
    const modelBtn = host.querySelector('[data-testid="model-selector-trigger"]');
    const model = modelBtn ? modelBtn.getAttribute("data-model-label") || modelBtn.textContent.trim() : "";
    const sidebarRow = cid ? document.querySelector(`[data-testid="conversation-row-sidebar"][data-cascade-id="${cid}"]`) : null;
    const live = !!(
      host.querySelector('[data-testid="input-cancel-button"], [data-testid="agent-loading"], [data-testid="ephemeral-tool-status"], .animate-shimmer-text') ||
      (sidebarRow && sidebarRow.querySelector('[data-testid="status-loading-spinner"]'))
    );
    const ctxPct = res.state === "data" ? NaN : officialCtxPct(host);
    const key = [cid, res.state, res.at || 0, model, live ? 1 : 0, ctxPct, lang].join("|");
    if (key === state.key) return;
    const sk = [cid, model, live ? 1 : 0, lang, res.state].join("|");
    const nowMs = performance.now();
    if (live && sk === state.sk && state.paintAt && nowMs - state.paintAt < 480) {
      // Metrics tick while streaming: coalesce into one trailing paint (max ~2 rewrites/s)
      if (!state.trail) {
        state.trail = window.setTimeout(() => {
          state.trail = 0;
          if (rails.get(host) === state && host.isConnected) renderRail(host, state);
        }, 480 - (nowMs - state.paintAt));
      }
      return;
    }
    if (state.trail) {
      window.clearTimeout(state.trail);
      state.trail = 0;
    }
    state.key = key;
    state.sk = sk;
    state.paintAt = nowMs;
    const html = buildHtml({ res, model, live, officialCtxPct: ctxPct });
    if (html !== state.html) {
      state.html = html;
      state.inner.innerHTML = html;
    }
  };

  const hasOverviewPanel = (host) => {
    const p = host.querySelector(":scope > .animate-overview-panel");
    return !!(p && p.offsetWidth > 0 && p.offsetHeight > 0);
  };
  const syncOverviewState = (host, state) => {
    const ov = hasOverviewPanel(host);
    if (ov === state.overviewOpen) return false;
    state.overviewOpen = ov;
    if (ov) {
      host.setAttribute("data-cd-overview-open", "1");
    } else {
      host.removeAttribute("data-cd-overview-open");
      if (open && !state.narrow) {
        state.rail.setAttribute("data-cd-anim", "in");
        renderRail(host, state);
        window.setTimeout(() => state.rail.removeAttribute("data-cd-anim"), 220);
      }
    }
    return true;
  };
  const anyOverviewOpen = () => {
    for (const [, state] of rails) {
      if (state.overviewOpen) return true;
    }
    return false;
  };
  const isOverviewBtnOpen = (el) =>
    !!el && (el.getAttribute("aria-pressed") === "true" || el.getAttribute("aria-expanded") === "true" || el.getAttribute("data-state") === "open");
  const dismissOverview = (sourceBtn) => {
    const bar = sourceBtn && sourceBtn.closest ? sourceBtn.closest('[data-testid="pane-titlebar-toolbar"]') : null;
    const local = bar ? bar.querySelector('[data-testid="toggle-overview-panel"]') : null;
    if (isOverviewBtnOpen(local)) {
      local.click();
      return true;
    }
    let clicked = false;
    document.querySelectorAll('[data-testid="toggle-overview-panel"]').forEach((el) => {
      if (isOverviewBtnOpen(el)) {
        el.click();
        clicked = true;
      }
    });
    if (!clicked && rails.size === 1 && local) {
      local.click();
      clicked = true;
    }
    return clicked;
  };

  const toggleRailOpen = (sourceBtn) => {
    if (open && anyOverviewOpen()) {
      dismissOverview(sourceBtn);
      kick();
      return;
    }
    open = !open;
    if (open && anyOverviewOpen()) dismissOverview(sourceBtn);
    try {
      localStorage.setItem(LS_OPEN, open ? "1" : "0");
    } catch {}
    syncOpenAttr();
    updateToolbarButtons();
    if (open) {
      for (const [host, state] of rails) {
        if (!state.narrow && !state.overviewOpen) {
          state.rail.setAttribute("data-cd-anim", "in");
          renderRail(host, state);
          window.setTimeout(() => state.rail.removeAttribute("data-cd-anim"), 220);
        }
      }
    }
  };
  const onRailShortcut = (event) => {
    if (event.defaultPrevented || event.isComposing || event.altKey) return;
    if (!(event.ctrlKey || event.metaKey) || !event.shiftKey) return;
    if ((event.key || "").toLowerCase() !== "u") return;
    if (document.querySelector('[role="dialog"]')) return;
    if (!rails.size) return;
    event.preventDefault();
    event.stopPropagation();
    toggleRailOpen();
  };
  window.addEventListener("keydown", onRailShortcut, true);

  const toolbarButtons = new Set();
  const updateToolbarButtons = () => {
    const active = open && !anyOverviewOpen();
    toolbarButtons.forEach((btn) => {
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.classList.toggle("cd-rail-btn-on", active);
    });
  };
  const ensureToolbarButtons = () => {
    document.querySelectorAll('[data-testid="pane-titlebar-toolbar"]').forEach((bar) => {
      if (bar.querySelector(".cd-rail-btn")) return;
      const group = bar.firstElementChild || bar;
      const ref = group.querySelector('[data-testid="toggle-overview-panel"]') || group.querySelector("button");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = (ref ? ref.className : "agy-button agy-button-icon-lg inline-flex items-center") + " cd-rail-btn";
      btn.setAttribute("aria-label", T.toggle);
      btn.setAttribute("title", T.toggle);
      btn.setAttribute("data-no-drag", "");
      btn.setAttribute("data-ag-no-i18n", "1");
      btn.innerHTML = `<span class="relative flex items-center justify-center">${svg("panel", 18)}</span>`;
      btn.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        toggleRailOpen(btn);
      });
      group.appendChild(btn);
      toolbarButtons.add(btn);
    });
    toolbarButtons.forEach((btn) => {
      if (!btn.isConnected) toolbarButtons.delete(btn);
    });
    updateToolbarButtons();
  };

  const tick = () => {
    if (document.hidden) return;
    try {
      ensureToolbarButtons();
      const hosts = document.querySelectorAll('[data-testid="overview-panel-host"]');
      const seen = new Set();
      let ovChanged = false;
      hosts.forEach((host) => {
        if (!host.querySelector('[data-testid="conversation-view"]')) return;
        seen.add(host);
        const state = rails.get(host) || mountRail(host);
        if (syncOverviewState(host, state)) ovChanged = true;
        if (open && !state.narrow && !state.overviewOpen) renderRail(host, state);
      });
      for (const [host, state] of rails) {
        if (!seen.has(host) || !host.isConnected) {
          resizeObserver.unobserve(host);
          host.removeAttribute("data-cd-rail-host");
          host.removeAttribute("data-cd-overview-open");
          state.rail.remove();
          rails.delete(host);
          ovChanged = true;
        }
      }
      if (ovChanged) updateToolbarButtons();
    } catch {}
  };

  let kickQueued = false;
  const kick = () => {
    if (kickQueued || document.hidden) return;
    kickQueued = true;
    requestAnimationFrame(() => {
      kickQueued = false;
      tick();
    });
  };
  const syncUiLang = () => {
    const nextLocale = readHostLocale();
    if (nextLocale === lastHostLocale) return;
    lastHostLocale = nextLocale;
    try {
      localStorage.removeItem(LS_LANG);
    } catch {}
    lang = DICT[nextLocale] ? nextLocale : "en";
    T = DICT[lang] || DICT.en;
    toolbarButtons.forEach((b) => {
      b.setAttribute("aria-label", T.toggle);
      b.setAttribute("title", T.toggle);
    });
    for (const [host, state] of rails) {
      state.rail.setAttribute("aria-label", T.toggle);
      state.key = "";
    }
    kick();
  };
  let renderOrig = null;
  const wrapRender = () => {
    const fn = window.__ag_render_metrics;
    if (typeof fn !== "function" || fn.__cdWrapped) return;
    renderOrig = fn;
    const wrapped = function () {
      const out = fn.apply(this, arguments);
      kick();
      return out;
    };
    wrapped.__cdWrapped = true;
    window.__ag_render_metrics = wrapped;
  };

  syncOpenAttr();
  tick();
  queueMicrotask(tick);
  wrapRender();
  _bus.railKick = kick;
  _bus.cascadeHandlers.push(kick);
  _bus.splitHandlers.push(kick);
  _bus.langHandlers.push(syncUiLang);
  _bus.visHandlers.push(tick);
  _bus.slowTicks.push(() => { wrapRender(); tick(); });

  onClean(() => {
    window.removeEventListener("keydown", onRailShortcut, true);
    if (renderOrig && window.__ag_render_metrics && window.__ag_render_metrics.__cdWrapped) window.__ag_render_metrics = renderOrig;
    resizeObserver.disconnect();
    for (const [host, state] of rails) {
      state.rail.remove();
      host.removeAttribute("data-cd-rail-host");
      host.removeAttribute("data-cd-overview-open");
    }
    rails.clear();
    toolbarButtons.forEach((btn) => btn.remove());
    toolbarButtons.clear();
    document.documentElement.removeAttribute("data-cd-rail");
  });
})();

(function initLayoutFixes() {
  const viewState = new Map();
  const seenEmbeds = new WeakSet();

  const evalEmbeds = (root) => {
    root.querySelectorAll('[data-testid="agent-embed"]').forEach((embed) => {
      const vp = embed.closest('[data-testid="autoscroll-viewport"]');
      if (!vp) return;
      const room = vp.getBoundingClientRect().right - embed.getBoundingClientRect().right;
      const ok = room >= 56;
      if (ok !== embed.hasAttribute("data-cd-gutter")) {
        if (ok) embed.setAttribute("data-cd-gutter", "");
        else embed.removeAttribute("data-cd-gutter");
      }
      seenEmbeds.add(embed);
    });
  };

  const regionObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const region = entry.target;
      const view = region.parentElement;
      if (!view) continue;
      const box = entry.borderBoxSize && entry.borderBoxSize[0];
      const h = Math.round(box ? box.blockSize : region.getBoundingClientRect().height);
      const st = viewState.get(view);
      if (!st || st.h === h) continue;
      const prevH = st.h;
      const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
      const atBottom = vp && vp.scrollHeight - vp.scrollTop - vp.clientHeight < 18;
      view.style.setProperty("--cd-composer-h", h + "px");
      st.h = h;
      // Only assist keeping bottom on composer GROWTH (multi-line typing). Never slam scrollTop synchronously
      // inside ResizeObserver on composer SHRINK (pressing Enter), which races native AutoScroll/ykd/lPb.
      if (vp && atBottom && prevH > 0 && h > prevH) {
        requestAnimationFrame(() => {
          if (!vp.isConnected) return;
          const dist = vp.scrollHeight - vp.scrollTop - vp.clientHeight;
          if (dist > 2 && dist <= h - prevH + 48) {
            vp.scrollTo({ top: vp.scrollHeight, behavior: "instant" });
          }
        });
      }
    }
  });
  const viewportObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const vp = entry.target;
      const view = vp.closest && vp.closest('[data-testid="conversation-view"]');
      if (view) {
        const box = entry.borderBoxSize && entry.borderBoxSize[0];
        const w = Math.round(box ? box.inlineSize : vp.offsetWidth);
        const odd = (w & 1) === 1;
        if (odd !== (view.getAttribute("data-cd-odd-w") === "1")) {
          if (odd) view.setAttribute("data-cd-odd-w", "1");
          else view.removeAttribute("data-cd-odd-w");
        }
      }
      evalEmbeds(vp);
    }
  });

  const tagComposers = () => {
    document.querySelectorAll('.surface-composer, [id="antigravity.agentSidePanelInputBox"]').forEach((shell) => {
      const card = shell.querySelector(":scope > .surface-composer-card");
      if (!card) return;
      const footer = card.querySelector(":scope > .agy-composer-footer");
      if (!footer || footer.children.length < 2) return;
      const leftGrp = footer.children[0];
      const rightGrp = footer.children[1];
      let editorWrap = null;
      const attWraps = [];
      for (let i = 0; i < card.children.length; i++) {
        const ch = card.children[i];
        if (ch === footer) continue;
        if (!editorWrap && ch.querySelector('[data-lexical-editor="true"]')) {
          editorWrap = ch;
          continue;
        }
        const tid = ch.getAttribute("data-testid") || "";
        const isOverlay =
          ch.hasAttribute("data-agy-powertools-root") ||
          ch.getAttribute("aria-hidden") === "true" ||
          tid.startsWith("holiday-") ||
          (ch.classList &&
            (ch.classList.contains("agy-quota-halo-root") ||
              ch.classList.contains("voice-glow-ring") ||
              ch.classList.contains("absolute") ||
              ch.classList.contains("pointer-events-none")));
        if (isOverlay) {
          if (ch.hasAttribute("data-cd-comp-att")) ch.removeAttribute("data-cd-comp-att");
          continue;
        }
        attWraps.push(ch);
      }
      if (!editorWrap) return;
      let addBtn = null;
      let modelWrap = null;
      for (let i = 0; i < leftGrp.children.length; i++) {
        const ch = leftGrp.children[i];
        if (!addBtn && ch.tagName === "BUTTON") addBtn = ch;
        if (!modelWrap && (ch.getAttribute("data-testid") === "model-selector-trigger" || ch.querySelector('[data-testid="model-selector-trigger"]'))) {
          modelWrap = ch;
        }
      }
      let actionsWrap = null;
      for (let i = 0; i < rightGrp.children.length; i++) {
        const ch = rightGrp.children[i];
        if (ch.id === "ag-live-metrics-pill") continue;
        if (ch.querySelector('[data-testid="send-button"], [data-testid="input-cancel-button"], [data-testid="voice-live-pill"], button[aria-label*="voice" i], button[aria-label*="语音"]')) {
          actionsWrap = ch;
          break;
        }
      }
      if (!addBtn || !modelWrap || !actionsWrap) return;
      if (shell.getAttribute("data-cd-comp-shell") !== "1") shell.setAttribute("data-cd-comp-shell", "1");
      if (card.getAttribute("data-cd-comp-card") !== "1") card.setAttribute("data-cd-comp-card", "1");
      if (editorWrap.getAttribute("data-cd-comp-editor") !== "1") editorWrap.setAttribute("data-cd-comp-editor", "1");
      for (const att of attWraps) {
        if (att.getAttribute("data-cd-comp-att") !== "1") att.setAttribute("data-cd-comp-att", "1");
      }
      if (leftGrp.getAttribute("data-cd-comp-flat") !== "1") leftGrp.setAttribute("data-cd-comp-flat", "1");
      if (rightGrp.getAttribute("data-cd-comp-flat") !== "1") rightGrp.setAttribute("data-cd-comp-flat", "1");
      if (addBtn.getAttribute("data-cd-comp-add") !== "1") addBtn.setAttribute("data-cd-comp-add", "1");
      if (modelWrap.getAttribute("data-cd-comp-model") !== "1") modelWrap.setAttribute("data-cd-comp-model", "1");
      if (actionsWrap.getAttribute("data-cd-comp-actions") !== "1") actionsWrap.setAttribute("data-cd-comp-actions", "1");
      const trig = modelWrap.getAttribute("data-testid") === "model-selector-trigger"
        ? modelWrap
        : modelWrap.querySelector('[data-testid="model-selector-trigger"]');
      syncModelIconFallback(trig);
    });
  };

  // Offline fallback for [data-testid="model-selector-icon"] when external gstatic.com fails and React unmounts <img>
  const watchedIcons = new WeakSet();
  const syncModelIconFallback = (trigger) => {
    if (!trigger) return;
    const icon = trigger.querySelector('[data-testid="model-selector-icon"], img[data-icon]');
    if (icon && icon.tagName === "IMG") {
      if (!watchedIcons.has(icon)) {
        watchedIcons.add(icon);
        const resync = () => syncModelIconFallback(trigger);
        icon.addEventListener("load", resync, { once: true });
        icon.addEventListener("error", resync, { once: true });
      }
      if (icon.complete && icon.naturalWidth > 0) {
        if (trigger.hasAttribute("data-cd-model-fallback")) trigger.removeAttribute("data-cd-model-fallback");
        return;
      }
      if (!icon.complete) return;
    } else if (icon) {
      if (trigger.hasAttribute("data-cd-model-fallback")) trigger.removeAttribute("data-cd-model-fallback");
      return;
    }
    const label = (trigger.getAttribute("data-model-label") || trigger.textContent || "").trim();
    const kind = /gemini/i.test(label) ? "gemini" : "";
    if (kind) {
      if (trigger.getAttribute("data-cd-model-fallback") !== kind) trigger.setAttribute("data-cd-model-fallback", kind);
    } else if (trigger.hasAttribute("data-cd-model-fallback")) {
      trigger.removeAttribute("data-cd-model-fallback");
    }
  };

  const EXP_RAIL_SEL = '[data-testid="tool-group-collapsible"], [data-testid="thought-collapsible"], [data-testid="subagent-group-collapsible"], [data-testid="progress-updates-collapsible"]';
  const syncViewAuxTags = (view) => {
    const qr = view.querySelector('[data-quotable-root="true"]');
    if (qr) {
      const gap = qr.firstElementChild;
      const hr = gap && gap.classList && gap.classList.contains("gap-y-3") ? gap.nextElementSibling : qr.querySelector(":scope > .gap-y-3")?.nextElementSibling;
      const sp = hr && hr.classList && hr.classList.contains("h-px") ? hr.nextElementSibling : null;
      if (sp && sp.tagName === "DIV" && !sp.hasAttribute("data-testid") && sp.getAttribute("data-cd-tail-spacer") !== "1") {
        sp.setAttribute("data-cd-tail-spacer", "1");
      }
    }
    const activePanels = new Set();
    const btns = view.querySelectorAll(EXP_RAIL_SEL);
    for (let i = 0; i < btns.length; i++) {
      const b = btns[i];
      if (b.getAttribute("aria-expanded") === "true") {
        const next = b.nextElementSibling;
        if (next && next.tagName === "DIV") {
          activePanels.add(next);
          if (next.getAttribute("data-cd-exp-rail") !== "1") next.setAttribute("data-cd-exp-rail", "1");
        }
      }
    }
    const prev = view.querySelectorAll('[data-cd-exp-rail="1"]');
    for (let i = 0; i < prev.length; i++) {
      if (!activePanels.has(prev[i])) prev[i].removeAttribute("data-cd-exp-rail");
    }
  };
  const syncExpRailBtn = (btn) => {
    const next = btn && btn.nextElementSibling;
    if (!next || next.tagName !== "DIV") return;
    if (btn.getAttribute("aria-expanded") === "true") {
      if (next.getAttribute("data-cd-exp-rail") !== "1") next.setAttribute("data-cd-exp-rail", "1");
    } else if (next.hasAttribute("data-cd-exp-rail")) {
      next.removeAttribute("data-cd-exp-rail");
    }
  };
  _bus.syncExpRailBtn = syncExpRailBtn;

  const scan = () => {
    if (document.hidden) return;
    try {
      _syncWinControls();
      tagComposers();
      document.querySelectorAll('[data-testid="conversation-view"]').forEach((view) => {
        syncViewAuxTags(view);
        const region = view.lastElementChild;
        const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
        let st = viewState.get(view);
        if (st && st.region === region && st.vp === vp) {
          vp && vp.querySelectorAll('[data-testid="agent-embed"]').forEach((embed) => {
            if (!seenEmbeds.has(embed)) evalEmbeds(embed.parentElement || vp);
          });
          return;
        }
        if (st) {
          regionObserver.unobserve(st.region);
          if (st.vp) viewportObserver.unobserve(st.vp);
        }
        if (!region || !region.classList.contains("flex-shrink-0")) {
          viewState.delete(view);
          return;
        }
        const initH = Math.round(region.getBoundingClientRect().height);
        st = { region, vp, h: initH > 0 ? initH : -1 };
        if (initH > 0) view.style.setProperty("--cd-composer-h", initH + "px");
        if (vp) {
          const w = Math.round(vp.offsetWidth);
          if ((w & 1) === 1) view.setAttribute("data-cd-odd-w", "1");
          else view.removeAttribute("data-cd-odd-w");
          evalEmbeds(vp);
        }
        viewState.set(view, st);
        regionObserver.observe(region);
        if (vp) viewportObserver.observe(vp);
      });
      for (const [view, st] of viewState) {
        if (!view.isConnected) {
          regionObserver.unobserve(st.region);
          if (st.vp) viewportObserver.unobserve(st.vp);
          viewState.delete(view);
        }
      }
    } catch {}
  };

  let scanQueued = false;
  const queueScan = () => {
    if (scanQueued || document.hidden) return;
    scanQueued = true;
    queueMicrotask(() => {
      scanQueued = false;
      scan();
    });
  };
  scan();
  queueMicrotask(scan);
  _bus.layoutKick = queueScan;
  _bus.tagComposers = tagComposers;
  _bus.cascadeHandlers.push(queueScan);
  _bus.visHandlers.push(scan);
  _bus.slowTicks.push(scan);

  onClean(() => {
    regionObserver.disconnect();
    viewportObserver.disconnect();
    for (const view of viewState.keys()) {
      view.style.removeProperty("--cd-composer-h");
      view.removeAttribute("data-cd-odd-w");
    }
    viewState.clear();
    document.querySelectorAll("[data-cd-gutter]").forEach((el) => el.removeAttribute("data-cd-gutter"));
    ["data-cd-comp-shell","data-cd-comp-card","data-cd-comp-editor","data-cd-comp-att","data-cd-comp-flat","data-cd-comp-add","data-cd-comp-model","data-cd-comp-actions","data-cd-model-fallback","data-cd-tail-spacer","data-cd-exp-rail"].forEach((a) => {
      document.querySelectorAll("[" + a + "]").forEach((el) => el.removeAttribute(a));
    });
  });
})();


(function initSelectorOptimizer() {
  // Rewrites expensive theme selectors into equivalent, cheaper ones:
  //  - expands top-level :is(...) lists so Blink can bucket each rule by its real class/attr/tag
  //    and use the ancestor bloom filter (an :is() list in the key position is tested on every element);
  //  - keeps the exact specificity with always-true :not(#x) / :not(.x) / :not(x) padding;
  //  - drops rules gated on html[data-ag-page-type="plugin"] (never true in the main window);
  //  - verifies every rewrite matches exactly the same elements before swapping it in.
  const TARGET_SHEET = /^(ag-|cd-md-shared$|antigravity-user-custom-style$)/;
  const MAX_VARIANTS = 24;
  const PLUGIN_GATE = /^html\[data-ag-page-type="plugin"\]/;
  const DUMMY_ARG = /__ag_s|^(#cd)+$/;
  const done = new WeakSet();
  const stats = (window.__cdSelOpt = { rewritten: 0, dropped: 0, skipped: 0, failed: 0, ms: 0, sheets: 0 });

  const isIdent = (c) => /[A-Za-z0-9_\-\u00a0-\uffff\\]/.test(c);
  const scanTop = (s, onTop) => {
    let depth = 0;
    let quote = "";
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (quote) {
        if (c === "\\") i++;
        else if (c === quote) quote = "";
        continue;
      }
      if (c === "\\") {
        i++;
        continue;
      }
      if (c === '"' || c === "'") quote = c;
      else if (c === "(" || c === "[") depth++;
      else if (c === ")" || c === "]") depth--;
      else if (depth === 0 && onTop(c, i) === false) return;
    }
  };
  const splitTop = (s) => {
    const parts = [];
    let last = 0;
    scanTop(s, (c, i) => {
      if (c === ",") {
        parts.push(s.slice(last, i).trim());
        last = i + 1;
      }
    });
    parts.push(s.slice(last).trim());
    return parts.filter(Boolean);
  };
  const matchParen = (s, open) => {
    let depth = 0;
    let quote = "";
    for (let i = open; i < s.length; i++) {
      const c = s[i];
      if (quote) {
        if (c === "\\") i++;
        else if (c === quote) quote = "";
        continue;
      }
      if (c === "\\") {
        i++;
        continue;
      }
      if (c === '"' || c === "'") quote = c;
      else if (c === "(") depth++;
      else if (c === ")" && --depth === 0) return i;
    }
    return -1;
  };
  const isComplex = (s) => {
    let complex = false;
    scanTop(s.trim(), (c) => {
      if (/[\s>+~]/.test(c)) {
        complex = true;
        return false;
      }
    });
    return complex;
  };
  const LEGACY_PE = /^(before|after|first-line|first-letter)$/i;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  const maxSpec = (list) => list.map(spec).reduce((m, s) => (cmp(s, m) > 0 ? s : m), [0, 0, 0]);
  function spec(s) {
    let r = [0, 0, 0];
    let i = 0;
    const readIdent = () => {
      const start = i;
      while (i < s.length && isIdent(s[i])) i += s[i] === "\\" ? 2 : 1;
      return s.slice(start, i);
    };
    while (i < s.length) {
      const c = s[i];
      if (c === "#") {
        i++;
        readIdent();
        r = add(r, [1, 0, 0]);
      } else if (c === ".") {
        i++;
        readIdent();
        r = add(r, [0, 1, 0]);
      } else if (c === "[") {
        let quote = "";
        for (i++; i < s.length; i++) {
          const ch = s[i];
          if (quote) {
            if (ch === "\\") i++;
            else if (ch === quote) quote = "";
          } else if (ch === '"' || ch === "'") quote = ch;
          else if (ch === "]") break;
        }
        i++;
        r = add(r, [0, 1, 0]);
      } else if (c === ":") {
        const pe = s[i + 1] === ":";
        i += pe ? 2 : 1;
        const name = readIdent().toLowerCase();
        let args = null;
        if (s[i] === "(") {
          const close = matchParen(s, i);
          if (close < 0) throw new Error("paren");
          args = s.slice(i + 1, close);
          i = close + 1;
        }
        if (pe || LEGACY_PE.test(name)) r = add(r, [0, 0, 1]);
        else if (name === "where") {
          // zero specificity
        } else if (name === "is" || name === "not" || name === "has" || name === "matches" || name === "-webkit-any") r = add(r, maxSpec(splitTop(args || "")));
        else if ((name === "nth-child" || name === "nth-last-child") && args && / of /i.test(args)) r = add(add(r, [0, 1, 0]), maxSpec(splitTop(args.split(/ of /i)[1])));
        else r = add(r, [0, 1, 0]);
      } else if (c === "*") i++;
      else if (isIdent(c)) {
        readIdent();
        r = add(r, [0, 0, 1]);
      } else i++;
    }
    return r;
  }
  const pad = (d) => ":not(#__cd_z)".repeat(d[0]) + ":not(.__cd_z)".repeat(d[1]) + ":not(cd-z)".repeat(d[2]);

  // Expand the first top-level :is() of one complex selector. Returns null when not provably equivalent.
  function expandOnce(sel) {
    let at = -1;
    scanTop(sel, (c, i) => {
      if (c === ":" && sel[i - 1] !== ":" && /^:is\(/i.test(sel.slice(i, i + 4))) {
        at = i;
        return false;
      }
    });
    if (at < 0) return [sel];
    const open = at + 3;
    const close = matchParen(sel, open);
    if (close < 0) return null;
    const pre = sel.slice(0, at);
    const post = sel.slice(close + 1);
    const args = splitTop(sel.slice(open + 1, close));
    if (!args.length) return null;
    const freeLeft = !pre || /[\s>+~]$/.test(pre);
    const freeRight = !post || /^[\s>+~]/.test(post) || post.startsWith("::");
    const target = maxSpec(args);
    if (args.some(isComplex)) {
      // :is(A B) may only be flattened where the outer context cannot reach above A.
      if (!freeLeft) return null;
      if (pre.trim()) {
        if (/[>+~]\s*$/.test(pre)) return null;
        const p = pre.trim();
        if (isComplex(p) || !/^(html|body)(?![\w-])/i.test(p)) return null;
      }
    }
    const out = [];
    for (const arg of args) {
      if (DUMMY_ARG.test(arg)) continue;
      const s = spec(arg);
      const d = [target[0] - s[0], target[1] - s[1], target[2] - s[2]];
      if (d.some((x) => x < 0)) return null;
      let body = arg;
      if (arg === "*") body = freeLeft && freeRight ? "*" : "";
      else if (!freeLeft && /^[A-Za-z_\-\\*]/.test(arg)) return null;
      if (!body && !pre && !post) body = "*";
      out.push(pre + body + pad(d) + post);
    }
    return out;
  }
  function expandAll(sel) {
    let list = [sel];
    for (let round = 0; round < 4; round++) {
      const next = [];
      let changed = false;
      for (const s of list) {
        const r = expandOnce(s);
        if (r === null) return null;
        if (r.length !== 1 || r[0] !== s) changed = true;
        next.push(...r);
        if (next.length > MAX_VARIANTS) return null;
      }
      list = next;
      if (!changed) break;
    }
    return list;
  }

  const PE_RE = /::?(before|after|first-line|first-letter|marker|placeholder|selection|backdrop|file-selector-button|-webkit-[\w-]+|highlight\([^)]*\)|part\([^)]*\)|slotted\([^)]*\))/gi;
  const sameMatches = (a, b) => {
    try {
      const x = document.querySelectorAll(a.replace(PE_RE, ""));
      const y = document.querySelectorAll(b.replace(PE_RE, ""));
      if (x.length !== y.length) return false;
      const set = new Set(x);
      for (const el of y) if (!set.has(el)) return false;
      return true;
    } catch {
      return false;
    }
  };

  const isMainWindow = document.documentElement.getAttribute("data-ag-page-type") !== "plugin";
  const collect = (container, items) => {
    const rules = container.cssRules;
    for (let i = 0; i < rules.length; i++) {
      const rule = rules[i];
      if (!rule.selectorText) {
        if (rule.cssRules && rule.cssRules.length) collect(rule, items);
        continue;
      }
      if (rule.cssRules && rule.cssRules.length) continue;
      const sel = rule.selectorText;
      if (/:is\(/i.test(sel) || (isMainWindow && sel.includes('data-ag-page-type="plugin"'))) items.push([container, rule]);
    }
  };
  const processRule = (container, rule) => {
    const index = Array.prototype.indexOf.call(container.cssRules, rule);
    if (index < 0) return;
    const sel = rule.selectorText;
    let items = splitTop(sel);
    if (isMainWindow) {
      const live = items.filter((it) => !PLUGIN_GATE.test(it));
      if (!live.length) {
        container.deleteRule(index);
        stats.dropped++;
        return;
      }
      items = live;
    }
    const outItems = [];
    for (const it of items) {
      let r = null;
      try {
        r = expandAll(it);
      } catch {
        r = null;
      }
      if (!r) {
        stats.skipped++;
        return;
      }
      outItems.push(...r);
    }
    if (!outItems.length) return;
    const newSel = [...new Set(outItems)].join(", ");
    if (newSel === sel) return;
    if (!sameMatches(sel, newSel)) {
      stats.failed++;
      return;
    }
    try {
      container.insertRule(`${newSel} { ${rule.style.cssText} }`, index + 1);
    } catch {
      stats.failed++;
      return;
    }
    container.deleteRule(index);
    stats.rewritten++;
  };

  const queue = [];
  let scheduled = false;
  const run = (deadline) => {
    scheduled = false;
    const t0 = performance.now();
    while (queue.length) {
      if (deadline && !deadline.didTimeout && deadline.timeRemaining() < 3) break;
      if (performance.now() - t0 > 8) break;
      const [container, rule] = queue.shift();
      try {
        processRule(container, rule);
      } catch {}
    }
    stats.ms += performance.now() - t0;
    if (queue.length) schedule();
  };
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 2000 });
    else setTimeout(run, 50);
  };
  const sweep = () => {
    for (const sheet of document.styleSheets) {
      if (done.has(sheet)) continue;
      const id = sheet.ownerNode && sheet.ownerNode.id;
      if (!id || !TARGET_SHEET.test(id)) continue;
      let rules;
      try {
        rules = sheet.cssRules;
      } catch {
        continue;
      }
      if (!rules.length) continue;
      done.add(sheet);
      stats.sheets++;
      const items = [];
      collect(sheet, items);
      for (let i = items.length - 1; i >= 0; i--) queue.push(items[i]);
    }
    if (queue.length) schedule();
  };
  sweep();
  _bus.styleHandlers.push(sweep);
  _bus.slowTicks.push(sweep);
  onClean(() => {
    queue.length = 0;
  });
})();


(function initFocusHasModality() {
  // Antigravity ships ~40 `:has(:focus-visible)` rules (keyboard-only focus styling). Each focus change
  // makes Blink restyle the whole window (2,600+ elements, 13-60 ms) because of them. Mouse users never
  // see their effect, so while the pointer is in use they are parked as inert placeholders, and they are
  // restored the moment Tab is pressed, keeping keyboard focus visuals intact.
  const hasFocusVisibleHas = (sel) => {
    let from = 0;
    for (;;) {
      const at = sel.indexOf(":has(", from);
      if (at < 0) return false;
      let depth = 0;
      let end = -1;
      for (let i = at + 4; i < sel.length; i++) {
        if (sel[i] === "(") depth++;
        else if (sel[i] === ")" && --depth === 0) {
          end = i;
          break;
        }
      }
      if (end < 0) return false;
      if (sel.slice(at, end).includes("focus-visible")) return true;
      from = at + 5;
    }
  };
  const FV_HAS = { test: hasFocusVisibleHas };
  const PLACEHOLDER = "cd-z{}";
  const seen = new WeakSet();
  const records = [];
  let mode = "keyboard";

  const pointerText = (rule) => {
    const sel = rule.selectorText;
    const stripped = sel.replace(/,\s*:has\(:focus-visible\)/g, "");
    if (stripped !== sel && !hasFocusVisibleHas(stripped)) return rule.cssText.replace(sel, stripped);
    return null;
  };
  const collect = (container) => {
    const rules = container.cssRules;
    if (!rules) return;
    for (let i = 0; i < rules.length; i++) {
      const r = rules[i];
      if (r.selectorText && FV_HAS.test(r.selectorText)) {
        records.push({ container, original: r.cssText, pointer: pointerText(r), rule: r, state: "keyboard" });
        continue;
      }
      if (r.cssRules && r.cssRules.length) collect(r);
    }
  };
  const swapTo = (rec, text) => {
    const idx = Array.prototype.indexOf.call(rec.container.cssRules, rec.rule);
    if (idx < 0) return false;
    try {
      rec.container.insertRule(text, idx + 1);
      rec.container.deleteRule(idx);
      rec.rule = rec.container.cssRules[idx];
      return true;
    } catch {
      return false;
    }
  };
  const apply = (rec) => {
    if (rec.state === mode || !rec.rule) return;
    if (swapTo(rec, mode === "pointer" ? rec.pointer || PLACEHOLDER : rec.original)) rec.state = mode;
  };
  const setMode = (next) => {
    if (next === mode) return;
    mode = next;
    for (const rec of records) apply(rec);
    document.documentElement.setAttribute("data-cd-input", next);
  };
  const scan = () => {
    for (const sheet of document.styleSheets) {
      if (seen.has(sheet)) continue;
      seen.add(sheet);
      try {
        collect(sheet);
      } catch {}
    }
    for (const rec of records) apply(rec);
  };

  const onKey = (event) => {
    if (event.key === "Tab") setMode("keyboard");
  };
  const onPointer = () => setMode("pointer");
  scan();
  setMode("pointer");
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("pointerdown", onPointer, { capture: true, passive: true });
  _bus.styleHandlers.push(scan);
  _bus.slowTicks.push(scan);

  onClean(() => {
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("pointerdown", onPointer, { capture: true });
    setMode("keyboard");
    document.documentElement.removeAttribute("data-cd-input");
  });
})();

(function initStatusStages() {
  // Unified 4-dot Organic Morphing Dots micro-animation ("row3") for all active status rows
  // (thinking / running / verifying / editing / searching / waiting / working / subagent).
  // Mounted via appendChild + CSS order:-1 so React fiber text & sibling indices stay untouched.
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const dotModeOf = () => "row3";
  const SVG_ROW3 = '<i class="cd-mdot"></i><i class="cd-mdot"></i><i class="cd-mdot"></i><i class="cd-mdot"></i>';

  // ---------- Status dots: continuous compositor-thread choreography ----------
  // Every state is a seamless parametric loop that never holds still (formation rotation, visible >=1px
  // breathing, sequential brightness chase), sampled at 60Hz into keyframes and played by the compositor via
  // Web Animations (transform + opacity only): locked to the display refresh, immune to main-thread jank.
  // State changes blend from the dots' exact current positions into the new loop over 560ms (ease-in-out).
  const DotEngine = (() => {
    const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const TAU = Math.PI * 2;
    const DEG = Math.PI / 180;
    const FPS = 60;
    const BLEND = 0.56;
    const MIN_DWELL = 900;
    const DOT_PX = 4; // element diameter; keyframe scale = visible diameter / 4
    const dots = new Map();
    let last = null;
    const perf = { builds: 0, buildMs: 0, maxBuildMs: 0 };

    const frac = (x) => x - Math.floor(x);
    const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
    const easeIO = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    const pulse = (ph) => 0.5 - 0.5 * Math.cos(TAU * frac(ph)); // 0..1..0 smooth
    // dot = [x px, y px (relative to centre), diameter px, alpha]

    // Thinking A: typing-style wave of 3 dots
    const shapeWave = (t) => {
      const out = [];
      for (let i = 0; i < 3; i++) {
        const b = Math.pow(Math.max(0, Math.sin(TAU * (t / 1.2 - i * 0.16))), 2);
        out.push([(i - 1) * 5, -1.7 * b + 0.4, 3.0 + 0.7 * b, 0.5 + 0.5 * b]);
      }
      out.push([0, 0.4, 2.6, 0]);
      return out;
    };
    // Thinking B / Reading base: tilted constellation slowly spinning with a brightness chase
    const shapeTri = (t, period, R) => {
      const th = TAU * (t / period);
      const out = [];
      const base = [-90, 30, 150];
      for (let i = 0; i < 3; i++) {
        const c = pulse(t / 1.2 - i / 3);
        const p = rot(R * Math.cos(base[i] * DEG), R * Math.sin(base[i] * DEG), th);
        out.push([p[0], p[1] + 0.3, 2.8 + 0.8 * c, 0.45 + 0.55 * c]);
      }
      out.push([out[0][0], out[0][1], 2.6, 0]);
      return out;
    };
    // Running: 2x2 square doing eased 90deg turns, contracting while turning, expanding when it lands
    const shapeTurningSquare = (t) => {
      const step = 1.0;
      const k = Math.floor(t / step);
      const f = frac(t / step);
      const turn = easeIO(Math.min(1, f / 0.62));
      const a = (k + turn) * 90 * DEG;
      const squeeze = Math.sin(Math.PI * Math.min(1, f / 0.62));
      const half = 3.5 - 0.9 * squeeze;
      const land = f > 0.62 ? pulse((f - 0.62) / 0.38 * 0.5) : 0;
      const out = [];
      const base = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (let i = 0; i < 4; i++) {
        const p = rot(base[i][0] * half, base[i][1] * half, a);
        out.push([p[0], p[1], 3.0 + 0.7 * land - 0.3 * squeeze, 0.75 + 0.25 * land + 0.1 * Math.cos(TAU * (t / 1.0) - i * Math.PI / 2)]);
      }
      return out;
    };
    // Reading: comet orbit of 3 dots (bright head, dimmer smaller tail)
    const shapeOrbit = (t) => {
      const th = TAU * (t / 1.5);
      const R = 4.7 + 0.5 * Math.sin(TAU * (t / 3.0));
      const out = [];
      const sizes = [3.7, 3.0, 2.4];
      const alphas = [1, 0.66, 0.38];
      for (let i = 0; i < 3; i++) {
        const a = th - i * 34 * DEG;
        out.push([R * Math.cos(a), R * Math.sin(a), sizes[i], alphas[i]]);
      }
      out.push([out[0][0], out[0][1], 2.6, 0]);
      return out;
    };
    // Editing: 2x2 square, clockwise sequential pulse + gentle swing
    const shapeChaseSquare = (t) => {
      const sw = 22 * DEG * Math.sin(TAU * (t / 3.2));
      const half = 3.4 + 0.35 * Math.sin(TAU * (t / 1.6));
      const order = [0, 1, 2, 3];
      const base = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      return order.map((i) => {
        const c = Math.pow(pulse(t / 0.8 - i / 4), 1.6);
        const p = rot(base[i][0] * half, base[i][1] * half, sw);
        return [p[0], p[1], 2.7 + 1.1 * c, 0.38 + 0.62 * c];
      });
    };

    const mix = (A, B, w) => A.map((a, i) => {
      const b = B[i];
      return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w, a[3] + (b[3] - a[3]) * w];
    });

    // Seamless loops (all periodic terms divide L)
    const LOOPS = {
      thinking: {
        L: 4.8,
        at(t) {
          // 0-1.8 wave, 1.8-2.4 morph, 2.4-4.2 constellation, 4.2-4.8 morph back
          const W = shapeWave(t);
          const T = shapeTri(t, 2.4, 4.6);
          if (t < 1.8) return W;
          if (t < 2.4) return mix(W, T, smooth((t - 1.8) / 0.6));
          if (t < 4.2) return T;
          return mix(T, W, smooth((t - 4.2) / 0.6));
        }
      },
      running: { L: 4.0, at: (t) => shapeTurningSquare(t) },
      reading: {
        L: 6.0,
        at(t) {
          // 0-2.4 orbit, 2.4-3.0 morph, 3.0-5.4 constellation spin, 5.4-6.0 morph back
          const O = shapeOrbit(t);
          const T = shapeTri(t, 3.0, 4.6);
          if (t < 2.4) return O;
          if (t < 3.0) return mix(O, T, smooth((t - 2.4) / 0.6));
          if (t < 5.4) return T;
          return mix(T, O, smooth((t - 5.4) / 0.6));
        }
      },
      editing: { L: 3.2, at: (t) => shapeChaseSquare(t) }
    };

    const RE = [
      ["running", /\b(run|build|test|verif|execut|install|compil|deploy|launch|restart|lint|benchmark|profil|trac)|运行|构建|测试|验证|执行|安装|编译|部署|启动|重启|執行|建置|測試|驗證|安裝|編譯|啟動|重啟|実行|ビルド|テスト|検証|インストール|デプロイ|起動|再起動|실행|빌드|테스트|검증|설치|배포|시작|재시작/i],
      ["reading", /\b(read|view|search|inspect|brows|explor|scan|look|grep|find|fetch|check|audit|review|analy[sz]|locat|list|measur|captur|diagnos)|读取|查看|搜索|检查|浏览|探索|扫描|审计|核对|定位|测量|分析|诊断|讀取|搜尋|檢查|瀏覽|掃描|稽核|核對|測量|診斷|読込|読み込|表示|検索|確認|調査|分析|診断|읽기|보기|검색|확인|검사|탐색|분석|진단/i],
      ["editing", /\b(edit|writ|fix|updat|optimi|patch|modif|creat|refactor|apply|rewir|rebuild|replac|wir|polish|slim|restor|add|remov|clean|implement|upgrad|refin|tun)|编辑|写入|修复|更新|优化|修改|创建|重构|替换|精修|升级|删除|清理|实现|編輯|寫入|修復|最佳化|建立|重構|替換|升級|刪除|實作|編集|書込|修正|最適化|作成|置換|削除|実装|편집|작성|수정|업데이트|최적화|생성|교체|삭제|구현/i]
    ];
    const stateOfText = (txt) => {
      const s = String(txt || "");
      let best = "thinking";
      let bestIdx = Infinity;
      for (let i = 0; i < RE.length; i++) {
        const m = RE[i][1].exec(s);
        if (m && m.index < bestIdx) {
          bestIdx = m.index;
          best = RE[i][0];
        }
      }
      return best;
    };

    const toKf = (d, offset) => ({
      offset,
      transform: "translate(" + d[0].toFixed(3) + "px," + d[1].toFixed(3) + "px) scale(" + (Math.max(0.2, d[2]) / DOT_PX).toFixed(4) + ")",
      opacity: (d[3] < 0.004 ? 0 : d[3] > 1 ? 1 : d[3]).toFixed(3)
    });

    const loopCache = new Map();
    const loopFrames = (state) => {
      if (loopCache.has(state)) return loopCache.get(state);
      const lp = LOOPS[state] || LOOPS.thinking;
      const n = Math.round(lp.L * FPS);
      const samples = [];
      for (let k = 0; k <= n; k++) samples.push(lp.at((k / n) * lp.L));
      const kf = [[], [], [], []];
      for (let k = 0; k <= n; k++) for (let i = 0; i < 4; i++) kf[i].push(toKf(samples[k][i], k / n));
      const v = { L: lp.L, at: lp.at, kf };
      loopCache.set(state, v);
      return v;
    };

    const birth = () => [[0, 0, 2.4, 0], [0, 0, 3.4, 1], [0, 0, 2.4, 0], [0, 0, 2.4, 0]];

    // Exact current dot values of a running record
    const sampleRecord = (rec, now) => {
      if (!rec) return null;
      const el = (now - rec.t0) / 1000;
      if (el < BLEND) {
        const w = easeIO(el / BLEND);
        return mix(rec.from, rec.loop.at(el % rec.loop.L), w);
      }
      return rec.loop.at(el % rec.loop.L);
    };

    const cancelAnims = (st) => {
      for (const a of st.anims) {
        try {
          a.cancel();
        } catch {}
      }
      st.anims = [];
    };

    const windowHidden = () => document.hidden || document.documentElement.getAttribute("data-ag-window-hidden") === "1";

    const renderStatic = (st) => {
      cancelAnims(st);
      const d = (LOOPS[st.state] || LOOPS.thinking).at(0);
      for (let i = 0; i < 4; i++) {
        const k = toKf(d[i], 0);
        st.dots[i].style.transform = k.transform;
        st.dots[i].style.opacity = k.opacity;
      }
    };

    const choreograph = (st, from) => {
      if (reduceMq.matches) {
        renderStatic(st);
        return;
      }
      const t0p = performance.now();
      const lp = loopFrames(st.state);
      const start = from || birth();
      const n = Math.round(BLEND * FPS);
      const trans = [[], [], [], []];
      for (let k = 0; k <= n; k++) {
        const t = (k / n) * BLEND;
        const d = mix(start, lp.at(t), easeIO(k / n));
        for (let i = 0; i < 4; i++) trans[i].push(toKf(d[i], k / n));
      }
      const now = document.timeline.currentTime || performance.now();
      cancelAnims(st);
      for (let i = 0; i < 4; i++) {
        const a1 = st.dots[i].animate(trans[i], { duration: BLEND * 1000, easing: "linear", fill: "none" });
        const a2 = st.dots[i].animate(lp.kf[i], { duration: lp.L * 1000, delay: BLEND * 1000, iterationStart: BLEND / lp.L, iterations: Infinity, easing: "linear", fill: "none" });
        a1.startTime = now;
        a2.startTime = now;
        st.anims.push(a1, a2);
      }
      st.rec = { t0: now, from: start, loop: lp };
      last = st.rec;
      if (windowHidden()) for (const a of st.anims) a.pause();
      const cost = performance.now() - t0p;
      perf.builds++;
      perf.buildMs += cost;
      if (cost > perf.maxBuildMs) perf.maxBuildMs = cost;
    };

    const applyPending = (st) => {
      st.timer = 0;
      if (!st.el.isConnected || !st.pend || st.pend === st.state) {
        st.pend = "";
        return;
      }
      const from = sampleRecord(st.rec, document.timeline.currentTime || performance.now());
      st.state = st.pend;
      st.pend = "";
      st.since = performance.now();
      choreograph(st, from);
    };

    const track = (el, text) => {
      if (!el) return;
      const state = stateOfText(text);
      let st = dots.get(el);
      if (!st) {
        const dotEls = el.querySelectorAll(":scope > i.cd-mdot");
        if (dotEls.length !== 4) return;
        for (const [k, v] of dots) if (!k.isConnected) {
          if (v.timer) window.clearTimeout(v.timer);
          dots.delete(k);
        }
        const from = last ? sampleRecord(last, document.timeline.currentTime || performance.now()) : null;
        st = { el, dots: [...dotEls], anims: [], state, pend: "", since: performance.now(), timer: 0, rec: null };
        dots.set(el, st);
        choreograph(st, from);
        return;
      }
      if (state === st.state) {
        st.pend = "";
        return;
      }
      st.pend = state;
      if (st.timer) return;
      st.timer = window.setTimeout(() => applyPending(st), Math.max(0, MIN_DWELL - (performance.now() - st.since)));
    };

    const syncPlayState = () => {
      const hidden = windowHidden();
      for (const [el, st] of dots) {
        if (!el.isConnected) {
          if (st.timer) window.clearTimeout(st.timer);
          dots.delete(el);
          continue;
        }
        for (const a of st.anims) {
          if (hidden && a.playState === "running") a.pause();
          else if (!hidden && a.playState === "paused") a.play();
        }
      }
    };

    const onReduce = () => {
      for (const st of dots.values()) {
        if (reduceMq.matches) renderStatic(st);
        else {
          st.dots.forEach((d) => {
            d.style.transform = "";
            d.style.opacity = "";
          });
          choreograph(st, null);
        }
      }
    };
    if (reduceMq.addEventListener) reduceMq.addEventListener("change", onReduce);
    document.addEventListener("visibilitychange", syncPlayState);
    const warm = () => {
      for (const s of Object.keys(LOOPS)) loopFrames(s);
    };
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(warm, { timeout: 2000 });
    else window.setTimeout(warm, 800);

    window.__cdDots = {
      perf,
      running: () => [...dots.values()].some((s) => s.anims.some((a) => a.playState === "running")),
      count: () => dots.size,
      states: () => [...dots.values()].map((s) => s.state + (s.pend ? ">" + s.pend : "")),
      stateOfText,
      track: (el, text) => track(el, text)
    };

    onClean(() => {
      for (const st of dots.values()) {
        if (st.timer) window.clearTimeout(st.timer);
        cancelAnims(st);
      }
      dots.clear();
      document.removeEventListener("visibilitychange", syncPlayState);
      if (reduceMq.removeEventListener) reduceMq.removeEventListener("change", onReduce);
      try {
        delete window.__cdDots;
      } catch {}
    });

    return { track, kick: syncPlayState, stateOfText };
  })();

  const makeDotEl = () => {
    const sp = document.createElement("span");
    sp.className = "cd-dot-ind";
    sp.setAttribute("data-cd-dot-mode", "row3");
    sp.setAttribute("data-ag-plugin-ui", "1");
    sp.setAttribute("data-ag-no-i18n", "1");
    sp.setAttribute("aria-hidden", "true");
    sp.innerHTML = SVG_ROW3;
    return sp;
  };

  const ensureDot = (host, mode) => {
    if (!host) return null;
    if (!host.classList.contains("flex") && !host.classList.contains("inline-flex") && !host.classList.contains("cd-dot-host")) {
      const disp = getComputedStyle(host).display;
      if (!disp.includes("flex")) host.classList.add("cd-dot-host");
    }
    let dot = host.querySelector(":scope > .cd-dot-ind");
    if (!dot) {
      dot = makeDotEl();
      host.appendChild(dot);
    } else if (dot.querySelectorAll(":scope > i.cd-mdot").length !== 4 || dot.childElementCount !== 4) {
      dot.setAttribute("data-cd-dot-mode", mode);
      dot.innerHTML = SVG_ROW3;
    }
    return dot;
  };

  const WORKING_LABELS = { en: "Working", "zh-CN": "处理中", "zh-TW": "處理中", ja: "処理中", ko: "작업 중" };
  const readWorkingLabel = () => WORKING_LABELS[_bus.getLocale ? _bus.getLocale() : "en"] || "Working";

  const streamTrack = new Map();
  const makeInstantEl = () => {
    const wrap = document.createElement("div");
    wrap.className = "cd-instant-wrap";
    wrap.setAttribute("data-cd-instant-loading", "1");
    wrap.setAttribute("data-ag-plugin-ui", "1");
    wrap.setAttribute("data-ag-no-i18n", "1");
    wrap.innerHTML =
      '<div class="cd-instant-row">' +
      '<span class="cd-dot-ind" data-cd-dot-mode="row3" data-ag-plugin-ui="1" data-ag-no-i18n="1" aria-hidden="true">' +
      SVG_ROW3 +
      "</span>" +
      `<span class="cd-instant-text">${readWorkingLabel()}</span>` +
      "</div>";
    return wrap;
  };

  const isStreamingProse = (view, cid, now) => {
    const responses = view.querySelectorAll('[data-testid="agent-response"]');
    const count = responses.length;
    if (!count) {
      streamTrack.delete(cid);
      return false;
    }
    const lastResp = responses[count - 1];
    const mds = lastResp.querySelectorAll("[data-markdown-root]");
    const len = mds.length ? (mds[mds.length - 1].textContent || "").length : 0;
    const prev = streamTrack.get(cid);
    if (!prev || prev.count !== count) {
      streamTrack.set(cid, { count, len, until: 0 });
      return false;
    }
    if (len > prev.len) {
      prev.len = len;
      prev.until = now + 1500;
      return true;
    }
    prev.len = len;
    return now < prev.until;
  };

  const sync = () => {
    if (document.hidden) return;
    const now = performance.now();
    try {
      const views = document.querySelectorAll('[data-testid="conversation-view"]');
      const activeCids = new Set();
      views.forEach((view) => {
        const activeCols = new Set();
        const activeDots = new Set();
        view.querySelectorAll(".animate-shimmer-text:first-child").forEach((el) => {
          const mode = dotModeOf(el);
          if (el.getAttribute("data-cd-stage") !== mode) el.setAttribute("data-cd-stage", mode);
          const dot = ensureDot(el.parentElement, mode);
          if (dot) {
            activeDots.add(dot);
            DotEngine.track(dot, el.textContent || el.getAttribute("title") || "");
          }
          const col = el.closest('[data-testid$="-collapsible"]');
          if (col) {
            activeCols.add(col);
            if (col.getAttribute("data-cd-active-step") !== "1") col.setAttribute("data-cd-active-step", "1");
          }
        });
        view.querySelectorAll("[data-cd-stage]:not(.animate-shimmer-text)").forEach((el) => {
          el.removeAttribute("data-cd-stage");
        });
        view.querySelectorAll(".cd-dot-ind").forEach((dot) => {
          if (dot.closest("[data-cd-instant-loading]")) return;
          if (!activeDots.has(dot)) {
            const p = dot.parentElement;
            dot.remove();
            if (p && p.classList.contains("cd-dot-host")) p.classList.remove("cd-dot-host");
          }
        });
        view.querySelectorAll('[data-cd-active-step="1"]').forEach((col) => {
          if (!activeCols.has(col)) col.removeAttribute("data-cd-active-step");
        });

        const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
        if (!vp) return;
        const instantHost = vp.querySelector(":scope > .mx-auto > div") || vp;
        const staleDirect = instantHost !== vp ? vp.querySelector(":scope > [data-cd-instant-loading]") : null;
        if (staleDirect) staleDirect.remove();
        const existing = instantHost.querySelector(":scope > [data-cd-instant-loading]");
        const cid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
        if (!UUID_RE.test(cid)) {
          if (existing) existing.remove();
          return;
        }
        activeCids.add(cid);
        const sideRow = document.querySelector(`[data-testid="conversation-row-sidebar"][data-cascade-id="${cid}"]`);
        const isRunning = !!(
          view.querySelector('[data-testid="input-cancel-button"]') ||
          (sideRow && sideRow.querySelector('[data-testid="status-loading-spinner"]'))
        );
        const hasNative = !!view.querySelector(
          '[data-testid="agent-loading"], [data-testid="ephemeral-tool-status"], .animate-shimmer-text, [data-testid="ask-question-option"], [data-testid="permission-target-editor"]'
        );
        const streaming = isRunning && !hasNative ? isStreamingProse(view, cid, now) : false;
        const need = isRunning && !hasNative && !streaming;
        if (need) {
          if (!existing) instantHost.appendChild(makeInstantEl());
          else if (existing.nextElementSibling) instantHost.appendChild(existing);
        } else if (existing) {
          existing.remove();
        }
        const instDot = need ? instantHost.querySelector(":scope > [data-cd-instant-loading] .cd-dot-ind") : null;
        if (instDot) DotEngine.track(instDot, "thinking");
      });
      for (const k of streamTrack.keys()) if (!activeCids.has(k)) streamTrack.delete(k);
    } catch {}
  };

  let queued = false;
  const schedule = () => {
    if (queued || document.hidden) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      sync();
    });
  };

  _bus.statusKick = schedule;
  _bus.visHandlers.push(DotEngine.kick);
  _bus.slowTicks.push(DotEngine.kick);
  _bus.cascadeHandlers.push(schedule);
  _bus.splitHandlers.push(schedule);
  _bus.classHandlers.push((el) => {
    if (el.classList.contains("animate-shimmer-text") || el.hasAttribute("data-cd-stage")) schedule();
  });
  _bus.langHandlers.push(() => {
    const lbl = readWorkingLabel();
    document.querySelectorAll(".cd-instant-row .cd-instant-text").forEach((n) => {
      if (n.textContent !== lbl) n.textContent = lbl;
    });
  });
  _bus.visHandlers.push(sync);
  _bus.slowTicks.push(sync);
  sync();
  queueMicrotask(sync);

  onClean(() => {
    document.querySelectorAll("[data-cd-instant-loading]").forEach((el) => el.remove());
    document.querySelectorAll(".cd-dot-ind").forEach((el) => el.remove());
    document.querySelectorAll(".cd-dot-host").forEach((el) => el.classList.remove("cd-dot-host"));
    document.querySelectorAll("[data-cd-stage]").forEach((el) => el.removeAttribute("data-cd-stage"));
    document.querySelectorAll("[data-cd-active-step]").forEach((el) => el.removeAttribute("data-cd-active-step"));
    streamTrack.clear();
  });
})();

  // ---------- Suppress hover/focus tooltip ONLY for the model selector + sidebar Settings button ----------
  // Preserves click dropdown ([role="menu"]/[role="listbox"]), Ctrl+/, and all other buttons' tooltips
  // even when BaseUI reuses a single global [role="tooltip"] portal node.
  const MODEL_TIP_RE = /^\s*(?:[Ss]elect [Mm]odel(?=$|[^a-z])|选择模型|切换模型|選擇模型|切換模型|モデルを選択|モデルを切り替え|모델 선택|모델 전환|Settings(?=$|\s*Ctrl)|设置(?=$|\s*Ctrl)|設定(?=$|\s*Ctrl)|설정(?=$|\s*Ctrl))/;
  const TIP_OFF_SEL = '[data-testid="model-selector-trigger"], [data-testid="settings-button"]';
  const ROOT_EL = document.documentElement;
  let modelHovered = false;
  let modelFocusTip = false;
  let lastSuppressedTip = false;
  const setHtmlTipOff = (off) => {
    if (off) {
      if (ROOT_EL.getAttribute("data-cd-model-tip-off") !== "1") ROOT_EL.setAttribute("data-cd-model-tip-off", "1");
    } else if (ROOT_EL.hasAttribute("data-cd-model-tip-off")) {
      ROOT_EL.removeAttribute("data-cd-model-tip-off");
    }
  };
  const setTipHidden = (tip, hide) => {
    const wrap = tip.parentElement && tip.parentElement.getAttribute("role") === "presentation" ? tip.parentElement : null;
    if (hide) {
      if (tip.getAttribute("data-cd-suppress-tip") !== "1") tip.setAttribute("data-cd-suppress-tip", "1");
      if (wrap && wrap.getAttribute("data-cd-suppress-tip") !== "1") wrap.setAttribute("data-cd-suppress-tip", "1");
    } else {
      if (tip.hasAttribute("data-cd-suppress-tip")) tip.removeAttribute("data-cd-suppress-tip");
      if (wrap && wrap.hasAttribute("data-cd-suppress-tip")) wrap.removeAttribute("data-cd-suppress-tip");
    }
  };
  const syncModelTooltip = () => {
    const ids = new Set();
    let anyHovered = modelHovered;
    document.querySelectorAll(TIP_OFF_SEL).forEach((btn) => {
      const desc = btn.getAttribute("aria-describedby");
      if (desc) {
        for (const tok of desc.trim().split(/\s+/)) if (tok) ids.add(tok);
      }
      if (!anyHovered && btn.matches && btn.matches(":hover")) anyHovered = true;
    });
    setHtmlTipOff(anyHovered || modelFocusTip || ids.size > 0);
    const tips = document.querySelectorAll('[role="tooltip"], .compact-tooltip');
    if (!tips.length) {
      lastSuppressedTip = false;
      return;
    }
    let suppressedAny = false;
    for (let i = 0; i < tips.length; i++) {
      const tip = tips[i];
      if (tip.id === "ag-theme-btn-tooltip") continue;
      const byId = !!(tip.id && ids.has(tip.id));
      const byText = MODEL_TIP_RE.test(tip.textContent || "");
      const hide = byId || byText;
      if (hide) suppressedAny = true;
      setTipHidden(tip, hide);
    }
    lastSuppressedTip = suppressedAny;
  };
  const onTipPointerOver = (ev) => {
    const el = ev.target && ev.target.closest ? ev.target : null;
    if (!el) return;
    const t = el.closest(TIP_OFF_SEL);
    if (t) {
      modelHovered = true;
      syncModelTooltip();
    } else if ((modelHovered || modelFocusTip) && el.closest('button, [role="button"], [data-tooltip-id], a')) {
      modelHovered = false;
      modelFocusTip = false;
      syncModelTooltip();
    }
  };
  const onTipPointerOut = (ev) => {
    const t = ev.target && ev.target.closest && ev.target.closest(TIP_OFF_SEL);
    if (!t) return;
    if (ev.relatedTarget && t.contains(ev.relatedTarget)) return;
    modelHovered = false;
    syncModelTooltip();
  };
  const onTipFocusIn = (ev) => {
    const t = ev.target && ev.target.closest && ev.target.closest(TIP_OFF_SEL);
    if (t) {
      modelFocusTip = true;
      syncModelTooltip();
    } else if (modelFocusTip) {
      modelFocusTip = false;
      syncModelTooltip();
    }
  };
  const onTipFocusOut = (ev) => {
    const t = ev.target && ev.target.closest && ev.target.closest(TIP_OFF_SEL);
    if (!t) return;
    if (ev.relatedTarget && t.contains(ev.relatedTarget)) return;
    modelFocusTip = false;
    syncModelTooltip();
  };
  const onTipWinBlur = () => {
    if (!modelHovered && !modelFocusTip) return;
    modelHovered = false;
    modelFocusTip = false;
    syncModelTooltip();
  };
  document.addEventListener("pointerover", onTipPointerOver, { passive: true });
  document.addEventListener("pointerout", onTipPointerOut, { passive: true });
  document.addEventListener("focusin", onTipFocusIn, { passive: true });
  document.addEventListener("focusout", onTipFocusOut, { passive: true });
  window.addEventListener("blur", onTipWinBlur, { passive: true });
  onClean(() => {
    document.removeEventListener("pointerover", onTipPointerOver);
    document.removeEventListener("pointerout", onTipPointerOut);
    document.removeEventListener("focusin", onTipFocusIn);
    document.removeEventListener("focusout", onTipFocusOut);
    window.removeEventListener("blur", onTipWinBlur);
    ROOT_EL.removeAttribute("data-cd-model-tip-off");
    document.querySelectorAll("[data-cd-suppress-tip]").forEach((el) => el.removeAttribute("data-cd-suppress-tip"));
  });

  // ---------- Unified Root DOM Dispatcher (single root observer + single hidden-paused timer) ----------
  const isStyleAdded = (node) =>
    node.tagName === "STYLE" ||
    node.tagName === "LINK" ||
    (node.firstElementChild !== null && node.getElementsByTagName("style").length > 0);

  const rootObserver = new MutationObserver((records) => {
    let stylesChanged = false;
    let splitChanged = false;
    let cascadeChanged = false;
    let langChanged = false;
    let settingsChanged = false;
    let layoutChanged = false;
    let statusChanged = false;
    let railChanged = false;
    let tipChanged = false;
    let sbSpinChanged = false;

    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      const tgt = r.target;
      if (r.type === "attributes") {
        const attr = r.attributeName;
        if (tgt === document.documentElement && (attr === "data-ag-lang" || attr === "lang")) {
          langChanged = true;
        } else if (attr === "data-selected" || attr === "data-pane-unfocused") {
          splitChanged = true;
        } else if (attr === "data-cascade-id") {
          cascadeChanged = true;
        } else if (attr === "aria-describedby") {
          if (tgt && tgt.nodeType === 1 && (tgt.getAttribute("data-testid") === "model-selector-trigger" || lastSuppressedTip)) tipChanged = true;
        } else if (attr === "aria-expanded" && tgt && tgt.nodeType === 1) {
          const etid = tgt.getAttribute("data-testid") || "";
          if (
            etid === "tool-group-collapsible" ||
            etid === "thought-collapsible" ||
            etid === "subagent-group-collapsible" ||
            etid === "progress-updates-collapsible"
          ) {
            const btnRef = tgt;
            queueMicrotask(() => _bus.syncExpRailBtn && _bus.syncExpRailBtn(btnRef));
          }
        } else if (attr === "class" && tgt && tgt.nodeType === 1) {
          for (let j = 0; j < _bus.classHandlers.length; j++) _bus.classHandlers[j](tgt);
        }
        continue;
      }

      if (tgt && tgt.tagName === "STYLE") {
        stylesChanged = true;
        continue;
      }
      let inMd = false;
      if (tgt && tgt.nodeType === 1) {
        if (tgt.closest("[data-ag-plugin-ui]") || tgt.closest('[data-lexical-editor="true"]')) continue;
        if (tgt.closest('[data-testid="conversation-list-sidebar"]')) {
          sbSpinChanged = true;
          continue;
        }
        inMd = !!tgt.closest("[data-markdown-root]");
        if (!inMd && !settingsChanged && tgt.closest(".settings-modal-container")) settingsChanged = true;
        if (!inMd && !layoutChanged && tgt.closest && tgt.closest(".surface-composer")) layoutChanged = true;
        if (!inMd && !railChanged && tgt.getAttribute("data-testid") === "overview-panel-host") railChanged = true;
        if (!inMd && !tipChanged && (tgt.getAttribute("role") === "tooltip" || (tgt.classList && tgt.classList.contains("compact-tooltip")) || (tgt.closest && tgt.closest('[role="tooltip"], .compact-tooltip')))) tipChanged = true;
      }

      const added = r.addedNodes;
      for (let k = 0; k < added.length; k++) {
        const node = added[k];
        if (node.nodeType !== 1) continue;
        if (node.hasAttribute("data-ag-plugin-ui")) continue;
        if (!stylesChanged && isStyleAdded(node)) stylesChanged = true;
        if (node.classList && (node.classList.contains("md-code-surface") || node.tagName === "PRE")) {
          _bus.tagCodeHosts && _bus.tagCodeHosts(node);
        } else if (node.firstElementChild && node.getElementsByTagName("pre").length > 0) {
          _bus.tagCodeHosts && _bus.tagCodeHosts(node);
        }
        if (inMd) continue;
        if (node.classList) {
          if (!settingsChanged && node.classList.contains("settings-modal-container")) settingsChanged = true;
          if (!layoutChanged && (node.classList.contains("surface-composer") || node.classList.contains("surface-composer-card") || node.classList.contains("agy-composer-footer"))) layoutChanged = true;
          if (!statusChanged && node.classList.contains("animate-shimmer-text")) statusChanged = true;
          if (!tipChanged && node.classList.contains("compact-tooltip")) tipChanged = true;
        }
        const role = node.getAttribute("role") || "";
        if (!tipChanged && (role === "tooltip" || ((role === "presentation" || node.parentElement === document.body) && node.firstElementChild && node.querySelector('[role="tooltip"], .compact-tooltip')))) {
          tipChanged = true;
        }
        const tid = node.getAttribute("data-testid") || "";
        if (tid) {
          if (tid === "user-message") {
            _bus.turnCheck && _bus.turnCheck();
            if (document.body.hasAttribute("data-cd-page")) _bus.tagHome && _bus.tagHome();
          } else if (tid === "home-greeting") {
            _bus.tagHome && _bus.tagHome();
          } else if (tid === "conversation-view" || tid === "agent-embed" || tid === "autoscroll-viewport") {
            layoutChanged = true;
            railChanged = true;
            statusChanged = true;
          } else if (tid === "overview-panel-host" || tid === "pane-titlebar-toolbar") {
            railChanged = true;
          } else if (
            tid === "input-cancel-button" ||
            tid === "send-button" ||
            tid === "agent-loading" ||
            tid === "ephemeral-tool-status" ||
            tid === "status-loading-spinner" ||
            tid === "agent-response"
          ) {
            statusChanged = true;
            railChanged = true;
          }
        }
        if (node.firstElementChild) {
          if (!settingsChanged && node.querySelector(".settings-modal-container")) settingsChanged = true;
          if (node.querySelector('[data-testid="user-message"]')) {
            _bus.turnCheck && _bus.turnCheck();
            if (document.body.hasAttribute("data-cd-page")) _bus.tagHome && _bus.tagHome();
          }
          if (node.querySelector('[data-testid="home-greeting"]')) _bus.tagHome && _bus.tagHome();
          if (!layoutChanged && node.querySelector('[data-testid="conversation-view"], [data-testid="agent-embed"], .surface-composer-card')) layoutChanged = true;
          if (!railChanged && node.querySelector('[data-testid="overview-panel-host"], [data-testid="pane-titlebar-toolbar"], [data-testid="input-cancel-button"]')) railChanged = true;
          if (!statusChanged) statusChanged = true;
        }
        if (node.firstElementChild || tid) {
          _bus.checkPendingResponse && _bus.checkPendingResponse(node);
        }
      }
      if (!inMd && !statusChanged && r.removedNodes && r.removedNodes.length > 0) {
        for (let k = 0; k < r.removedNodes.length; k++) {
          const rn = r.removedNodes[k];
          if (rn.nodeType === 1 && !rn.hasAttribute("data-ag-plugin-ui")) {
            const rtid = rn.getAttribute("data-testid") || "";
            if (
              rtid === "input-cancel-button" ||
              rtid === "agent-loading" ||
              rtid === "ephemeral-tool-status" ||
              rtid === "status-loading-spinner" ||
              (rn.classList && rn.classList.contains("animate-shimmer-text")) ||
              rn.firstElementChild
            ) {
              statusChanged = true;
              railChanged = true;
              break;
            }
          }
        }
      }
    }

    if (tipChanged) syncModelTooltip();
    if (sbSpinChanged && _bus.syncSbSpin) _bus.syncSbSpin();
    if (langChanged) for (let i = 0; i < _bus.langHandlers.length; i++) _bus.langHandlers[i]();
    if (splitChanged) for (let i = 0; i < _bus.splitHandlers.length; i++) _bus.splitHandlers[i]();
    if (cascadeChanged) { if (_bus.tagHome) _bus.tagHome(); if (_bus.tagComposers) _bus.tagComposers(); for (let i = 0; i < _bus.cascadeHandlers.length; i++) _bus.cascadeHandlers[i](); }
    if (settingsChanged && _bus.settingsKick) _bus.settingsKick();
    if (layoutChanged) { if (_bus.tagHome) _bus.tagHome(); if (_bus.tagComposers) _bus.tagComposers(); if (_bus.layoutKick) _bus.layoutKick(); }
    if (railChanged && _bus.railKick) _bus.railKick();
    if (statusChanged && _bus.statusKick) _bus.statusKick();
    if ((statusChanged || layoutChanged || cascadeChanged) && _bus.dividerKick) _bus.dividerKick();
    if (stylesChanged) for (let i = 0; i < _bus.styleHandlers.length; i++) _bus.styleHandlers[i]();
  });

  rootObserver.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["data-selected", "data-pane-unfocused", "data-cascade-id", "data-ag-lang", "lang", "class", "aria-describedby", "aria-expanded"]
  });

  const fallbackTimer = window.setInterval(() => {
    if (document.hidden) return;
    for (let i = 0; i < _bus.slowTicks.length; i++) {
      try {
        _bus.slowTicks[i]();
      } catch {}
    }
  }, 2000);

  // ---------- Smart ------- New ------- unread divider (in-memory per data-cascade-id) ----------
  // Shown ONLY after the user really left a conversation (switched to another one for >=300ms, or the
  // document was hidden >=1s) and that conversation produced new Agent blocks meanwhile. Never fires
  // inside the conversation the user is actively viewing / sending in. Max 1 divider; removed on send.
  (function initNewDivider() {
    const MAX_TRACKED = 60;
    const SWITCH_DEBOUNCE = 300;
    const seenMap = new Map();
    let activeCid = "";
    let activeEnteredAt = 0;
    let candidateCid = null;
    let candidateSince = 0;
    let dividerShownCid = "";
    let pendingCheck = null;
    let hiddenCid = "";
    let hiddenAt = 0;
    let rafId = 0;
    let recheckTimer = 0;

    const isShown = (v) => v.isConnected && v.getClientRects().length > 0;

    const getPrimaryView = () => {
      const views = document.querySelectorAll('[data-testid="conversation-view"]');
      let fallback = null;
      for (let i = 0; i < views.length; i++) {
        const v = views[i];
        if (!isShown(v)) continue;
        if (!v.closest("[data-pane-unfocused]")) return v;
        if (!fallback) fallback = v;
      }
      return fallback;
    };

    const getCid = (view) => (view ? (view.getAttribute("data-cascade-id") || "").trim().toLowerCase() : "");

    const remember = (cid, snap) => {
      if (!cid || !snap) return;
      if (seenMap.has(cid)) seenMap.delete(cid);
      seenMap.set(cid, snap);
      if (seenMap.size > MAX_TRACKED) {
        const oldest = seenMap.keys().next().value;
        if (oldest !== undefined) seenMap.delete(oldest);
      }
    };

    const collectBlocks = (view) => {
      const vp = view && view.querySelector('[data-testid="autoscroll-viewport"]');
      const gap = vp && vp.querySelector('[data-quotable-root="true"] > .gap-y-3');
      if (!gap) return { turnCount: 0, lastTurnUmFp: "", items: [], fps: [] };
      const items = [];
      const fps = [];
      let turnCount = 0;
      let lastTurnUmFp = "";
      const kids = gap.children;
      for (let i = 0; i < kids.length; i++) {
        const turn = kids[i];
        if (turn.hasAttribute("data-ag-plugin-ui")) continue;
        const um = turn.querySelector('[data-testid="user-message-content"]');
        const ar = turn.querySelector('[data-testid="agent-response"]');
        if (!um && !ar) continue;
        const tIdx = turnCount++;
        const umFp = (um ? um.textContent || "" : "").trim().replace(/\s+/g, " ").slice(0, 32);
        lastTurnUmFp = umFp;
        if (!ar) continue;
        const body = ar.querySelector(':scope > div:not([data-testid="turn-cards-container"])');
        if (!body) continue;
        const bKids = body.children;
        for (let j = 0; j < bKids.length; j++) {
          const el = bKids[j];
          if (el.hasAttribute("data-ag-plugin-ui")) continue;
          const txt = (el.textContent || "").trim().replace(/\s+/g, " ");
          if (!txt) continue;
          const tag = el.getAttribute("data-testid") || el.tagName;
          const fp = umFp + "|" + tag + "|" + txt.slice(0, 40);
          items.push({ el, parent: body, turnIdx: tIdx, fp });
          fps.push(fp);
        }
      }
      return { turnCount, lastTurnUmFp, items, fps };
    };

    const toSnap = (col) => ({ turnCount: col.turnCount, lastTurnUmFp: col.lastTurnUmFp, fps: col.fps.slice() });

    const snapshotView = (view) => {
      const cid = getCid(view);
      if (!view || !cid) return;
      if (dividerShownCid === cid && view.querySelector('[data-cd-new-divider="1"]:not(.cd-new-leaving)')) return;
      const col = collectBlocks(view);
      if (col.turnCount > 0 || col.fps.length > 0) remember(cid, toSnap(col));
    };

    const removeAllDividers = (root, smooth) => {
      const nodes = (root || document).querySelectorAll('[data-cd-new-divider="1"]');
      for (let i = 0; i < nodes.length; i++) {
        const el = nodes[i];
        if (!smooth) {
          el.remove();
        } else if (!el.classList.contains("cd-new-leaving")) {
          el.classList.add("cd-new-leaving");
          window.setTimeout(() => {
            if (el.isConnected) el.remove();
          }, 195);
        }
      }
    };

    const clearNewDivider = (view, smooth) => {
      const v = view || getPrimaryView();
      const cid = getCid(v);
      removeAllDividers(v || document, !!smooth);
      if (!cid || dividerShownCid === cid) dividerShownCid = "";
      if (pendingCheck && (!cid || pendingCheck.cid === cid)) pendingCheck = null;
      if (v && cid && !document.hidden) {
        const col = collectBlocks(v);
        if (col.turnCount > 0 || col.fps.length > 0) remember(cid, toSnap(col));
      }
    };

    const DIVIDER_LABELS = {
      en: { text: "New", aria: "New messages" },
      "zh-CN": { text: "新消息", aria: "未读新消息" },
      "zh-TW": { text: "新訊息", aria: "未讀新訊息" },
      ja: { text: "新着", aria: "新着メッセージ" },
      ko: { text: "새 메시지", aria: "새 메시지" }
    };
    const getDividerCopy = () => DIVIDER_LABELS[_bus.getLocale ? _bus.getLocale() : "en"] || DIVIDER_LABELS.en;
    const syncDividerLabels = () => {
      const copy = getDividerCopy();
      document.querySelectorAll('[data-cd-new-divider="1"]').forEach((el) => {
        el.setAttribute("aria-label", copy.aria);
        const lbl = el.querySelector(".cd-new-label");
        if (lbl && lbl.textContent !== copy.text) lbl.textContent = copy.text;
      });
    };
    const makeDivider = () => {
      const copy = getDividerCopy();
      const row = document.createElement("div");
      row.className = "cd-new-divider";
      row.setAttribute("data-cd-new-divider", "1");
      row.setAttribute("data-ag-plugin-ui", "1");
      row.setAttribute("data-ag-no-i18n", "1");
      row.setAttribute("role", "separator");
      row.setAttribute("aria-label", copy.aria);
      row.innerHTML =
        '<span class="cd-new-line cd-new-line-l" aria-hidden="true"></span>' +
        `<span class="cd-new-label">${copy.text}</span>` +
        '<span class="cd-new-line cd-new-line-r" aria-hidden="true"></span>';
      return row;
    };

    const findFirstNewItem = (base, cur) => {
      if (!base || !cur || cur.items.length === 0) return null;
      if (base.fps.length === 0) return base.turnCount > 0 && cur.turnCount >= base.turnCount ? cur.items[0] : null;
      if (cur.items.length <= base.fps.length && cur.turnCount <= base.turnCount) return null;
      const probeMax = Math.min(3, base.fps.length);
      for (let k = 0; k < probeMax; k++) {
        const targetFp = base.fps[base.fps.length - 1 - k];
        for (let i = cur.items.length - 1; i >= 0; i--) {
          if (cur.items[i].fp === targetFp) {
            const nextIdx = i + 1 + k;
            if (nextIdx < cur.items.length) return cur.items[nextIdx];
            if (k > 0 && i + 1 < cur.items.length) return cur.items[i + 1];
            return null;
          }
        }
      }
      if (base.lastTurnUmFp && cur.lastTurnUmFp === base.lastTurnUmFp && cur.items.length > base.fps.length) {
        return cur.items[base.fps.length];
      }
      if (cur.turnCount > base.turnCount) {
        for (let i = 0; i < cur.items.length; i++) {
          if (cur.items[i].turnIdx >= base.turnCount) return cur.items[i];
        }
      }
      return null;
    };

    const scheduleRecheck = (ms) => {
      if (recheckTimer) return;
      recheckTimer = window.setTimeout(() => {
        recheckTimer = 0;
        scheduleEval();
      }, ms);
    };

    const evaluate = () => {
      rafId = 0;
      if (document.hidden) return;
      const view = getPrimaryView();
      const cid = getCid(view);
      const now = performance.now();

      if (cid !== activeCid) {
        // Debounce: transient re-mounts / pane focus flips while sending must never count as "leaving"
        if (candidateCid !== cid) {
          candidateCid = cid;
          candidateSince = now;
          scheduleRecheck(SWITCH_DEBOUNCE + 40);
          return;
        }
        if (now - candidateSince < SWITCH_DEBOUNCE) {
          scheduleRecheck(SWITCH_DEBOUNCE + 40 - (now - candidateSince));
          return;
        }
        if (view) removeAllDividers(view, false);
        dividerShownCid = "";
        activeCid = cid;
        activeEnteredAt = now;
        candidateCid = null;
        pendingCheck = cid && seenMap.has(cid) ? { cid, base: seenMap.get(cid), deadline: now + 2600 } : null;
      } else {
        candidateCid = null;
      }

      if (!view || !cid) return;

      const live = view.querySelectorAll('[data-cd-new-divider="1"]:not(.cd-new-leaving)');
      for (let i = 0; i < live.length - 1; i++) live[i].remove();
      const existing = live.length ? live[live.length - 1] : null;
      if (existing && !existing.nextElementSibling) {
        existing.remove();
        dividerShownCid = "";
      } else if (!existing && dividerShownCid === cid) {
        dividerShownCid = "";
      }

      const col = collectBlocks(view);

      if (pendingCheck && pendingCheck.cid === cid) {
        if (col.turnCount === 0 && col.fps.length === 0 && now < pendingCheck.deadline) return;
        const firstNew = findFirstNewItem(pendingCheck.base, col);
        if (firstNew && firstNew.el.parentElement === firstNew.parent) {
          removeAllDividers(view, false);
          firstNew.parent.insertBefore(makeDivider(), firstNew.el);
          dividerShownCid = cid;
          pendingCheck = null;
          return;
        }
        if ((col.fps.length >= pendingCheck.base.fps.length && now - activeEnteredAt > 450) || now >= pendingCheck.deadline) {
          pendingCheck = null;
          if (col.turnCount > 0 || col.fps.length > 0) remember(cid, toSnap(col));
        }
        return;
      }

      // Actively viewing: keep the "seen" baseline fresh (frozen while an unread divider is displayed)
      if (dividerShownCid !== cid && (col.turnCount > 0 || col.fps.length > 0)) remember(cid, toSnap(col));
    };

    const scheduleEval = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(evaluate);
    };

    const onVisChange = () => {
      if (document.hidden) {
        const view = getPrimaryView();
        snapshotView(view);
        hiddenCid = getCid(view);
        hiddenAt = performance.now();
        return;
      }
      const view = getPrimaryView();
      const cid = getCid(view);
      if (hiddenCid && cid === hiddenCid && performance.now() - hiddenAt >= 1000 && seenMap.has(cid)) {
        if (!(view && view.querySelector('[data-cd-new-divider="1"]:not(.cd-new-leaving)'))) {
          pendingCheck = { cid, base: seenMap.get(cid), deadline: performance.now() + 1800 };
        }
      }
      hiddenCid = "";
      scheduleEval();
    };

    // Capture the exact "last seen" content the moment the user navigates away (before React swaps views)
    const onPointerDownCapture = (ev) => {
      const t = ev.target;
      if (!t || !t.closest) return;
      const view = getPrimaryView();
      if (!view || view.contains(t)) return;
      snapshotView(view);
    };

    const onComposerKey = (ev) => {
      if (ev.key !== "Enter" || ev.shiftKey || ev.altKey || ev.ctrlKey || ev.metaKey || ev.isComposing) return;
      const ed = ev.target && ev.target.closest && ev.target.closest('[data-lexical-editor="true"]');
      if (ed && (ed.textContent || "").trim()) clearNewDivider(ed.closest('[data-testid="conversation-view"]') || getPrimaryView(), true);
    };

    const onSendClick = (ev) => {
      const btn = ev.target && ev.target.closest && ev.target.closest('[data-testid="send-button"]:not(:disabled)');
      if (btn) clearNewDivider(btn.closest('[data-testid="conversation-view"]') || getPrimaryView(), true);
    };

    document.addEventListener("visibilitychange", onVisChange);
    document.addEventListener("pointerdown", onPointerDownCapture, true);
    document.addEventListener("keydown", onComposerKey, true);
    document.addEventListener("click", onSendClick, true);

    _bus.clearNewDivider = clearNewDivider;
    _bus.dividerKick = scheduleEval;
    _bus.cascadeHandlers.push(scheduleEval);
    _bus.langHandlers.push(syncDividerLabels);
    _bus.slowTicks.push(scheduleEval);

    window.__cdNewDivider = {
      seen: () => seenMap.size,
      active: () => activeCid,
      pending: () => (pendingCheck ? pendingCheck.cid : "")
    };

    onClean(() => {
      if (rafId) cancelAnimationFrame(rafId);
      if (recheckTimer) window.clearTimeout(recheckTimer);
      document.removeEventListener("visibilitychange", onVisChange);
      document.removeEventListener("pointerdown", onPointerDownCapture, true);
      document.removeEventListener("keydown", onComposerKey, true);
      document.removeEventListener("click", onSendClick, true);
      removeAllDividers(document, false);
      seenMap.clear();
      try {
        delete window.__cdNewDivider;
      } catch {}
    });

    scheduleEval();
  })();

  const onVisibility = () => {
    if (document.hidden) return;
    for (let i = 0; i < _bus.visHandlers.length; i++) {
      try {
        _bus.visHandlers[i]();
      } catch {}
    }
  };
  document.addEventListener("visibilitychange", onVisibility);

  if (typeof ctx !== "undefined" && ctx && typeof ctx.onCleanup === "function") {
    ctx.onCleanup(() => {
      rootObserver.disconnect();
      window.clearInterval(fallbackTimer);
      document.removeEventListener("visibilitychange", onVisibility);
      for (let i = _bus.cleanups.length - 1; i >= 0; i--) {
        try {
          _bus.cleanups[i]();
        } catch {}
      }
    });
  }
})();
