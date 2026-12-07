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
    try {
      const anim = bubble.animate(
        [
          { transform: "translateY(5px)" },
          { transform: "none" }
        ],
        { duration: 100, easing: "cubic-bezier(0.2, 0, 0, 1)" }
      );
      if (anim) anim.onfinish = () => { try { anim.cancel(); } catch {} };
    } catch {}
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
      pendingTurn = null;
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
  let sbSpinRaf = 0;
  const queueSidebarSpinRows = () => {
    if (sbSpinRaf || document.hidden) return;
    sbSpinRaf = requestAnimationFrame(() => {
      sbSpinRaf = 0;
      syncSidebarSpinRows();
    });
  };
  _bus.syncSbSpin = queueSidebarSpinRows;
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
    if (sbSpinRaf) cancelAnimationFrame(sbSpinRaf);
    sbSpinRaf = 0;
    lastNewest = null;
    pendingTurn = null;
    observedSidebar = null;
    titlebar = null;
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


