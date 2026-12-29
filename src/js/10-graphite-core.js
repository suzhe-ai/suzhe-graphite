(function initGraphite() {
  const patchedSheets = new WeakSet();
  const isGlobalInvalidator = (selector) =>
    selector.includes(":not(:has(") ||
    selector.includes("data-ag-metrics-active") ||
    selector.includes(".agy-sheet:has(.agy-home)") ||
    selector.includes(":has(+ hr)") ||
    selector.includes(':has(> [data-testid="bottom-terminal-panel"])') ||
    selector.includes(".agy-live-dock-slot:has(+ .surface-composer)") ||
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
      if (selector && selector.includes(".md-bubble-trim") && (selector.includes(":first-child >") || selector.includes(":last-child >"))) {
        try {
          const safeSel = selector.includes(":first-child")
            ? ".md-bubble-trim [data-markdown-root] > :first-child, .md-bubble-trim [data-markdown-root] > pre > :first-child, .md-bubble-trim [data-markdown-root] > blockquote > :first-child"
            : ".md-bubble-trim [data-markdown-root] > :last-child, .md-bubble-trim [data-markdown-root] > pre > :last-child, .md-bubble-trim [data-markdown-root] > blockquote > :last-child, .md-bubble-trim [data-markdown-root] > details[open] > :last-child";
          container.insertRule(`${safeSel} { ${rule.style.cssText} }`, i + 1);
          container.deleteRule(i);
          continue;
        } catch {}
      }
      if (selector && selector.includes('div:has(> [data-lexical-editor="true"])')) {
        try {
          const nextSel = selector.split('div:has(> [data-lexical-editor="true"])').join('[data-cd-comp-editor="1"]');
          container.insertRule(`${nextSel} { ${rule.style.cssText} }`, i + 1);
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
  let lastSendIntentAt = 0;
  const animatedResponses = new WeakSet();
  const animatedBubbles = new WeakSet();
  const launchTimers = new Set();
  const scheduleLaunchTimer = (fn, ms) => {
    const id = window.setTimeout(() => {
      launchTimers.delete(id);
      fn();
    }, ms);
    launchTimers.add(id);
    return id;
  };

  const currentViewKey = () => {
    const view = document.querySelector('[data-testid="conversation-view"]');
    return (view && view.getAttribute("data-cascade-id")) || location.pathname + location.search;
  };

  const riseUserBubble = (message) => {
    if (!message || !message.isConnected || animatedBubbles.has(message) || reduceMotion.matches || document.hidden) return;
    animatedBubbles.add(message);
    const frame = message.querySelector(".agy-user-bubble-frame") || message;
    const view = message.closest('[data-testid="conversation-view"]');
    frame.classList.add("cd-bubble-enter");
    const clearEnter = (ev) => {
      if (ev && ev.animationName && ev.animationName !== "cd-bubble-enter") return;
      frame.removeEventListener("animationend", clearEnter);
      frame.classList.remove("cd-bubble-enter");
    };
    frame.addEventListener("animationend", clearEnter);
    scheduleLaunchTimer(() => clearEnter(), 140);
    if (view) {
      view._cdUserSentAt = performance.now();
      view._cdAnimCid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
      view.classList.add("cd-turn-launched");
      scheduleLaunchTimer(() => view.classList.remove("cd-turn-launched"), 200);
    }
  };

  const fadeInResponse = () => {};

  const stabilizeAfterSend = (message) => {
    const view = message && message.closest ? message.closest('[data-testid="conversation-view"]') : null;
    if (_bus.pinViewportBottomOnSend) {
      return _bus.pinViewportBottomOnSend(view, message);
    }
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
    if (!vp) return 0;
    const contentHost = vp.querySelector(":scope > .mx-auto > div");
    if (contentHost && contentHost.style.minHeight) contentHost.style.minHeight = "";
    const prevTop = vp.scrollTop;
    const maxTop = Math.max(0, vp.scrollHeight - vp.clientHeight);
    if (Math.abs(maxTop - prevTop) > 1.5) {
      vp._cdLastOwnWriteAt = performance.now();
      vp.scrollTop = maxTop;
      vp._cdLastScrollTop = vp.scrollTop;
    }
    return Math.max(0, Math.round(vp.scrollTop - prevTop));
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
    const anchor = modal.querySelector('[data-testid^="seasonal-touches-setting"], #appearance-seasonal-touches');
    const isAppearanceActive =
      !!anchor ||
      !!modal.querySelector('[data-testid="settings-nav-item-Appearance"].bg-sidebar-secondary') ||
      !!modal.querySelector('[data-testid^="theme-code-preview"]');
    if (!isAppearanceActive) return;
    const anchorCard = anchor && anchor.closest(".agy-card");
    const scroller = modal.querySelector('[data-testid="settings-main-scroller"]');
    const scope = anchorCard || scroller;
    if (!scope) return;
    const cards = anchorCard ? [anchorCard] : [...scope.querySelectorAll(".agy-card")];
    if (!cards.length && scope) cards.push(scope);
    for (const card of cards) {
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
    const recentSend = lastSendIntentAt > 0 && now - lastSendIntentAt < 2200;
    if (key !== viewKey) {
      const firstHomeSend = viewKey !== null && recentSend && count === 1 && newest;
      viewKey = key;
      viewSince = now;
      lastNewest = newest;
      lastCount = count;
      pendingTurn = null;
      if (firstHomeSend) {
        lastSendIntentAt = 0;
        stabilizeAfterSend(newest);
        riseUserBubble(newest);
      }
      return;
    }
    const hostView = newest ? newest.closest('[data-testid="conversation-view"]') : null;
    const hostVp = hostView ? hostView.querySelector('[data-testid="autoscroll-viewport"]') : null;
    const navBlocked =
      !!(hostView && (hostView._cdNavDetached || now < (hostView._cdNavGuardUntil || 0)));
    const switching =
      !!(hostView && (hostView.hasAttribute("data-cd-switching") || now < (hostView._cdSwitchingUntil || 0)));
    const isLatestTurn = !!(newest && newest.closest('[data-turn-content="latest"]'));
    const nearBottom =
      !!(hostVp && hostVp.scrollHeight - hostVp.scrollTop - hostVp.clientHeight <= 48);
    const wasPendingSwap =
      !!(lastNewest && !lastNewest.isConnected && count === lastCount && newest && !newest.closest('[data-testid="pending-user-messages"]'));
    if (
      newest &&
      newest !== lastNewest &&
      !wasPendingSwap &&
      (recentSend ||
        (!navBlocked &&
          !switching &&
          now - viewSince > 900 &&
          isLatestTurn &&
          nearBottom &&
          count === lastCount + 1))
    ) {
      if (hostView) {
        hostView._cdNavDetached = false;
        hostView._cdNavGuardUntil = 0;
      }
      if (_bus.clearNewDivider) _bus.clearNewDivider(hostView, true);
      stabilizeAfterSend(newest);
      if (recentSend && !reduceMotion.matches) {
        lastSendIntentAt = 0;
        riseUserBubble(newest);
      }
    } else if (wasPendingSwap && hostVp && !navBlocked && hostVp.getAttribute("data-cd-pinned") === "1") {
      stabilizeAfterSend(newest);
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

  const pulseComposerSend = (el) => {
    if (reduceMotion.matches || document.hidden || !el || !el.closest) return;
    const card = el.closest(".surface-composer-card");
    if (!card) return;
    card.setAttribute("data-cd-sending", "1");
    scheduleLaunchTimer(() => {
      if (card.isConnected) card.removeAttribute("data-cd-sending");
    }, 130);
  };

  const markSendIntent = (hostView, opts) => {
    lastSendIntentAt = performance.now();
    const view =
      (hostView && hostView.getAttribute && hostView.getAttribute("data-testid") === "conversation-view"
        ? hostView
        : hostView && hostView.closest && hostView.closest('[data-testid="conversation-view"]')) ||
      document.querySelector('[data-testid="conversation-view"]');
    if (view) {
      view._cdNavDetached = false;
      view._cdNavGuardUntil = 0;
      if (_bus.holdSendFloor) _bus.holdSendFloor(view);
      if (!(opts && opts.skipArmTail)) {
        if (_bus.armTailCardSendDismiss) _bus.armTailCardSendDismiss(view, opts && opts.targetEmbed);
        else if (_bus.dismissTransientTailCards) _bus.dismissTransientTailCards(view);
      }
    } else if (!(opts && opts.skipArmTail)) {
      if (_bus.armTailCardSendDismiss) _bus.armTailCardSendDismiss(document, opts && opts.targetEmbed);
      else if (_bus.dismissTransientTailCards) _bus.dismissTransientTailCards(document);
    }
  };
  _bus.markSendIntent = markSendIntent;

  const onSendKeyDown = (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.altKey || event.isComposing) return;
    const tgt = event.target;
    const ed = tgt && tgt.closest && tgt.closest('.surface-composer-card [data-lexical-editor="true"]');
    if (!ed) return;
    const card = ed.closest(".surface-composer-card");
    const hasTxtDoc = !!(card && card.querySelector(".cd-paste-doc-tile"));
    const hasAtt = !!(card && card.querySelector('[data-testid="input-attachment"]'));
    if (!(ed.textContent || "").trim() && !hasTxtDoc && !hasAtt) return;
    if (document.querySelector('[role="listbox"]:not(:empty):not([data-base-ui-inert]), [role="menu"]')) return;
    pulseComposerSend(ed);
    markSendIntent(ed.closest('[data-testid="conversation-view"]'));
  };

  const onSendClick = (event) => {
    const tgt = event.target;
    const btn = tgt && tgt.closest && tgt.closest('[data-testid="send-button"]:not(:disabled):not([aria-disabled="true"])');
    if (!btn) return;
    pulseComposerSend(btn);
    markSendIntent(btn.closest('[data-testid="conversation-view"]'));
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keydown", onSendKeyDown, { capture: true, passive: true });
  window.addEventListener("click", onSendClick, { capture: true, passive: true });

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
  const resizeObserver = new ResizeObserver(() => {
    writeSidebarWidth();
    syncSidebarScrollTop();
  });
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
  const SB_DOT_PERIOD_MS = 1200;
  const syncSidebarDotPhase = (scope) => {
    const root = scope || document.querySelector(".bg-sidebar");
    if (!root || typeof root.getAnimations !== "function") return;
    const origin = (window.performance && performance.timeOrigin) || 0;
    const targetStart = -(origin % SB_DOT_PERIOD_MS);
    let anims;
    try {
      anims = root.getAnimations({ subtree: true });
    } catch {
      return;
    }
    for (let i = 0; i < anims.length; i++) {
      const anim = anims[i];
      if (!anim || anim.animationName !== "cd-sb-dot-blink") continue;
      if (anim.playState === "paused") continue;
      if (typeof anim.startTime !== "number" || Math.abs(anim.startTime - targetStart) > 2) {
        try {
          anim.startTime = targetStart;
        } catch {}
      }
    }
  };
  const onSidebarDotAnimStart = (ev) => {
    if (!ev || ev.animationName !== "cd-sb-dot-blink") return;
    const t = ev.target;
    if (!t || t.nodeType !== 1 || !t.closest || !t.closest(".bg-sidebar")) return;
    syncSidebarDotPhase(t);
  };
  document.addEventListener("animationstart", onSidebarDotAnimStart, true);
  _bus.visHandlers.push(() => syncSidebarDotPhase());
  const syncSidebarSpinRows = () => {
    const list = document.querySelector('[data-testid="conversation-list-sidebar"]');
    const wrap = list && list.firstElementChild;
    if (!wrap) return;
    const active = new Set();
    const anims = wrap.querySelectorAll('[data-testid="status-loading-spinner"], [data-testid="status-task-running"], .animate-spin, .animate-ping, .animate-pulse');
    let spinIdx = 0;
    let changedSpin = false;
    for (let i = 0; i < anims.length; i++) {
      let row = anims[i];
      while (row && row.parentElement !== wrap) row = row.parentElement;
      if (row && !active.has(row)) {
        active.add(row);
        const z = String(Math.min(14, 5 + spinIdx++));
        if (row.getAttribute("data-cd-spin-row") !== "1") {
          row.setAttribute("data-cd-spin-row", "1");
          changedSpin = true;
        }
        if (row.style.getPropertyValue("--cd-spin-z") !== z) row.style.setProperty("--cd-spin-z", z);
      }
    }
    const prev = wrap.querySelectorAll(':scope > [data-cd-spin-row="1"]');
    for (let i = 0; i < prev.length; i++) {
      if (!active.has(prev[i])) {
        prev[i].removeAttribute("data-cd-spin-row");
        prev[i].style.removeProperty("--cd-spin-z");
        changedSpin = true;
      }
    }
    if (active.size > 0) syncSidebarDotPhase(wrap);
    if ((changedSpin || document.querySelector("[data-cd-instant-loading]")) && _bus.statusKick) {
      _bus.statusKick();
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
  let sbNudgeTimer = 0;
  let sbNudgedOnce = false;
  const nudgeSidebarVirtualizer = () => {
    const sc = document.querySelector('[data-sidebar-scroll-container="true"]');
    if (sc) sc.dispatchEvent(new Event("scroll"));
    window.dispatchEvent(new Event("resize"));
  };
  const scheduleSidebarNudge = (fromStyle) => {
    if (fromStyle && sbNudgedOnce) return;
    if (document.querySelector('[data-testid="conversation-view"][data-cd-switching="1"]')) return;
    sbNudgedOnce = true;
    requestAnimationFrame(nudgeSidebarVirtualizer);
    if (sbNudgeTimer) clearTimeout(sbNudgeTimer);
    sbNudgeTimer = window.setTimeout(() => {
      sbNudgeTimer = 0;
      nudgeSidebarVirtualizer();
    }, 120);
  };
  _bus.styleHandlers.push(() => scheduleSidebarNudge(true));
  const attachSidebar = () => {
    const sidebar = document.querySelector(".bg-sidebar");
    const bar = document.querySelector(".agy-shell > .shrink-0 > .min-w-0");
    if (
      sidebar === observedSidebar &&
      bar === titlebar &&
      (!sidebar || sidebar.getAttribute("data-cd-sb-host") === "1")
    ) {
      return;
    }
    syncSidebarScrollTop();
    syncSidebarSpinRows();
    if (sidebar === observedSidebar && bar === titlebar) return;
    if (observedSidebar) resizeObserver.unobserve(observedSidebar);
    observedSidebar = sidebar;
    if (sidebar) resizeObserver.observe(sidebar);
    writeSidebarWidth();
    scheduleSidebarNudge();
  };
  attachSidebar();
  queueMicrotask(attachSidebar);
  _bus.slowTicks.push(attachSidebar);
  window.addEventListener("resize", writeSidebarWidth, { passive: true });

  const DRAG_THRESHOLD_PX = 6;
  let optSelTimer = 0;
  let pendingNavRaf = 0;
  let pendingNavTimer = 0;
  let pendingNavTask = null;
  let navMsgCh = typeof MessageChannel === "function" ? new MessageChannel() : null;
  if (navMsgCh) {
    navMsgCh.port1.onmessage = () => {
      const fn = pendingNavTask;
      pendingNavTask = null;
      if (typeof fn === "function") fn();
    };
  }
  let pressOriginCid = "";
  let pressOriginWasHome = false;
  let pressOriginAnchor = null;
  let switchedDuringPress = false;
  const cancelPendingRowNav = () => {
    pendingNavTask = null;
    if (pendingNavRaf) {
      cancelAnimationFrame(pendingNavRaf);
      pendingNavRaf = 0;
    }
    if (pendingNavTimer) {
      window.clearTimeout(pendingNavTimer);
      pendingNavTimer = 0;
    }
  };
  const capturePressOrigin = () => {
    pressOriginWasHome = document.body.getAttribute("data-cd-page") === "home";
    pressOriginCid = "";
    pressOriginAnchor = null;
    if (pressOriginWasHome) return;
    const views = document.querySelectorAll('[data-testid="conversation-view"]');
    let activeView = views.length === 1 ? views[0] : null;
    if (!activeView) {
      for (let i = 0; i < views.length; i++) {
        if (!views[i].closest("[data-pane-unfocused]")) {
          activeView = views[i];
          break;
        }
      }
      if (!activeView && views.length) activeView = views[0];
    }
    const cid = activeView ? (activeView.getAttribute("data-cascade-id") || "").trim().toLowerCase() : "";
    if (!cid || cid === "conversation") return;
    pressOriginCid = cid;
    const selRow = document.querySelector(
      `[data-testid="conversation-row-sidebar"][data-cascade-id="${cid}" i]`
    );
    pressOriginAnchor = selRow ? selRow.querySelector('a[href^="/c/"]') : null;
  };
  const restoreOriginAfterDrag = () => {
    const cid = pressOriginCid;
    const wasHome = pressOriginWasHome;
    const savedAnchor = pressOriginAnchor;
    pressOriginCid = "";
    pressOriginWasHome = false;
    pressOriginAnchor = null;
    if (!switchedDuringPress) return;
    switchedDuringPress = false;
    if (wasHome) {
      const homeBtn = document.querySelector('[data-testid="new-conversation-button"]');
      if (homeBtn && homeBtn.isConnected) {
        inInstantPress = true;
        try {
          homeBtn.click();
        } finally {
          inInstantPress = false;
        }
      }
      return;
    }
    if (!cid) return;
    const anchor =
      (savedAnchor && savedAnchor.isConnected ? savedAnchor : null) ||
      document.querySelector(`[data-testid="conversation-row-sidebar"][data-cascade-id="${cid}" i] a[href^="/c/"]`);
    if (!anchor || !anchor.isConnected) return;
    if (_bus.snapshotLeaveScrollState) _bus.snapshotLeaveScrollState();
    if (_bus.snapshotNewDividerBeforeLeave) _bus.snapshotNewDividerBeforeLeave();
    if (_bus.captureTargetUnread) _bus.captureTargetUnread(cid);
    if (_bus.parkTailEmbeds) _bus.parkTailEmbeds();
    if (_bus.warmCascade) _bus.warmCascade(cid);
    _bus.pendingSwitchTarget = { cid, at: performance.now(), leavePrepared: true };
    if (_bus.beginCascadeSwitch) _bus.beginCascadeSwitch(cid);
    inInstantPress = true;
    try {
      anchor.click();
    } finally {
      inInstantPress = false;
    }
  };
  const paintOptimisticRow = (row) => {
    clearOptimisticOnly();
    const list = row.closest('[data-testid="conversation-list-sidebar"]') || document;
    list
      .querySelectorAll('[data-testid="conversation-row-sidebar"][data-selected="true"]:not([data-cd-split-secondary])')
      .forEach((prev) => {
        if (prev !== row) prev.setAttribute("data-cd-opt-desel", "1");
      });
    row.setAttribute("data-cd-opt-sel", "1");
  };
  const commitRowNav = (row, anchor, targetCid, fromPressTimer) => {
    if (pressDragged || hasNativeDragShield() || !row.isConnected || !anchor.isConnected) {
      clearOptimisticOnly();
      return;
    }
    const activeEl = document.activeElement;
    if (activeEl && activeEl.blur && activeEl.closest && activeEl.closest('[data-testid="conversation-view"]')) {
      activeEl.blur();
    }
    if (row.getAttribute("data-cd-opt-sel") !== "1") paintOptimisticRow(row);
    suppressClickTarget = anchor;
    suppressClickUntil = performance.now() + (fromPressTimer ? 2200 : 900);
    switchedDuringPress = !!fromPressTimer;
    cancelPendingRowNav();
    if (optSelTimer) window.clearTimeout(optSelTimer);
    optSelTimer = window.setTimeout(clearOptimisticOnly, 520);
    if (_bus.snapshotLeaveScrollState) _bus.snapshotLeaveScrollState();
    if (_bus.snapshotNewDividerBeforeLeave) _bus.snapshotNewDividerBeforeLeave();
    if (_bus.captureTargetUnread) _bus.captureTargetUnread(targetCid);
    if (_bus.parkTailEmbeds) _bus.parkTailEmbeds();
    if (_bus.warmCascade) _bus.warmCascade(targetCid);
    _bus.pendingSwitchTarget = { cid: targetCid, at: performance.now(), leavePrepared: true };
    if (_bus.beginCascadeSwitch) _bus.beginCascadeSwitch(targetCid);
    inInstantPress = true;
    try {
      anchor.click();
    } finally {
      inInstantPress = false;
    }
  };
  const schedulePressRowNav = (row, anchor, targetCid) => {
    cancelPendingRowNav();
    pendingNavRaf = requestAnimationFrame(() => {
      pendingNavRaf = 0;
      if (pressDragged || pressingRow !== row || hasNativeDragShield()) return;
      pendingNavTimer = window.setTimeout(() => {
        pendingNavTimer = 0;
        if (
          pressDragged ||
          pressingRow !== row ||
          hasNativeDragShield() ||
          !row.isConnected ||
          !anchor.isConnected
        ) {
          return;
        }
        const drift = Math.max(Math.abs(pressLastX - pressStartX), Math.abs(pressLastY - pressStartY));
        if (drift > 3) return;
        commitRowNav(row, anchor, targetCid, true);
      }, 18);
    });
  };
  let pressingRow = null;
  let pressingAnchor = null;
  let pressingCid = "";
  let pressingColBtn = null;
  let pressingPointerId = null;
  let pressStartX = 0;
  let pressStartY = 0;
  let pressLastX = 0;
  let pressLastY = 0;
  let pressDragged = false;
  let suppressClickTarget = null;
  let swallowClickUntil = 0;
  let suppressClickUntil = 0;
  let inInstantPress = false;

  const hasNativeDragShield = () => !!document.querySelector('[data-testid="pointer-drag-shield"]');

  const isDragThresholdExceeded = (ev, sx, sy) => {
    if (!ev) return false;
    return Math.max(Math.abs(ev.clientX - sx), Math.abs(ev.clientY - sy)) >= DRAG_THRESHOLD_PX;
  };

  const isPointerInsideRow = (r, ev) => {
    if (!r || !r.isConnected) return false;
    if (ev.clientX !== 0 || ev.clientY !== 0) {
      const rect = r.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return (
          ev.clientX >= rect.left - 6 &&
          ev.clientX <= rect.right + 6 &&
          ev.clientY >= rect.top - 6 &&
          ev.clientY <= rect.bottom + 6
        );
      }
    }
    return !!(ev.target && r.contains && r.contains(ev.target));
  };

  const clearSidebarPressState = () => {
    window.removeEventListener("pointermove", onSidebarPressMove, true);
    window.removeEventListener("pointerup", onSidebarPressUp, true);
    window.removeEventListener("pointercancel", onSidebarPressCancel, true);
    window.removeEventListener("blur", onSidebarPressCancel);
    if (pressingRow && pressingRow.hasAttribute("data-cd-pressing")) {
      pressingRow.removeAttribute("data-cd-pressing");
    }
    pressingRow = null;
    pressingAnchor = null;
    pressingCid = "";
    pressingColBtn = null;
    pressingPointerId = null;
    pressStartX = 0;
    pressStartY = 0;
    pressLastX = 0;
    pressLastY = 0;
    pressDragged = false;
    document.querySelectorAll("[data-cd-pressing]").forEach((el) => el.removeAttribute("data-cd-pressing"));
  };

  const clearOptimisticOnly = () => {
    if (optSelTimer) {
      window.clearTimeout(optSelTimer);
      optSelTimer = 0;
    }
    document.querySelectorAll("[data-cd-opt-sel]").forEach((el) => el.removeAttribute("data-cd-opt-sel"));
    document.querySelectorAll("[data-cd-opt-desel]").forEach((el) => el.removeAttribute("data-cd-opt-desel"));
  };

  const clearOptimisticSidebarSel = () => {
    cancelPendingRowNav();
    switchedDuringPress = false;
    pressOriginCid = "";
    pressOriginWasHome = false;
    pressOriginAnchor = null;
    clearSidebarPressState();
    clearOptimisticOnly();
  };

  const reconcileOptimisticSidebarSel = () => {
    const optRow = document.querySelector('[data-testid="conversation-row-sidebar"][data-cd-opt-sel="1"]');
    if (optRow && optRow.getAttribute("data-selected") === "true") {
      clearOptimisticOnly();
    }
  };

  _bus.splitHandlers.push(reconcileOptimisticSidebarSel);
  _bus.cascadeHandlers.push(reconcileOptimisticSidebarSel);

  function onSidebarPressMove(event) {
    if (!pressingRow && !pressingColBtn) return;
    if (pressingPointerId !== null && event.pointerId !== undefined && event.pointerId !== pressingPointerId) return;
    pressLastX = event.clientX;
    pressLastY = event.clientY;
    if (isDragThresholdExceeded(event, pressStartX, pressStartY) || hasNativeDragShield()) {
      pressDragged = true;
      cancelPendingRowNav();
      clearSidebarPressState();
      clearOptimisticOnly();
      restoreOriginAfterDrag();
      return;
    }
    if (pressingRow) {
      const inside = isPointerInsideRow(pressingRow, event);
      if (inside) {
        if (pressingRow.getAttribute("data-cd-pressing") !== "1") pressingRow.setAttribute("data-cd-pressing", "1");
      } else if (pressingRow.hasAttribute("data-cd-pressing")) {
        pressingRow.removeAttribute("data-cd-pressing");
      }
    }
  }

  function onSidebarPressCancel(event) {
    if (
      event &&
      event.type === "pointercancel" &&
      pressingPointerId !== null &&
      event.pointerId !== undefined &&
      event.pointerId !== pressingPointerId
    ) {
      return;
    }
    const isPtrCancel = !!(event && event.type === "pointercancel");
    cancelPendingRowNav();
    clearSidebarPressState();
    clearOptimisticOnly();
    if (isPtrCancel) restoreOriginAfterDrag();
    else {
      switchedDuringPress = false;
      pressOriginCid = "";
      pressOriginWasHome = false;
      pressOriginAnchor = null;
    }
  }

  function onSidebarPressUp(event) {
    if (!pressingRow && !pressingColBtn) {
      clearSidebarPressState();
      return;
    }
    if (pressingPointerId !== null && event.pointerId !== undefined && event.pointerId !== pressingPointerId) return;
    if (pressingRow) swallowClickUntil = performance.now() + 120;
    if (event.button !== undefined && event.button !== 0) return;
    const row = pressingRow;
    const anchor = pressingAnchor;
    const savedCid = pressingCid;
    const colBtn = pressingColBtn;
    const sx = pressStartX;
    const sy = pressStartY;
    const wasSwitched = switchedDuringPress;
    const dragged = pressDragged || isDragThresholdExceeded(event, sx, sy) || hasNativeDragShield();
    const insideTarget =
      !dragged &&
      (row ? row.isConnected && anchor && anchor.isConnected && isPointerInsideRow(row, event) : colBtn ? colBtn.isConnected && isPointerInsideRow(colBtn, event) : false);
    cancelPendingRowNav();
    clearSidebarPressState();
    if (dragged || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      clearOptimisticOnly();
      restoreOriginAfterDrag();
      return;
    }

    if (row && anchor) {
      const targetCid = savedCid || (row.getAttribute("data-cascade-id") || "").trim().toLowerCase();
      switchedDuringPress = false;
      pressOriginCid = "";
      pressOriginWasHome = false;
      pressOriginAnchor = null;
      if (wasSwitched) {
        suppressClickTarget = anchor;
        suppressClickUntil = performance.now() + 360;
      } else if (insideTarget) {
        commitRowNav(row, anchor, targetCid);
      } else {
        clearOptimisticOnly();
      }
      return;
    }

    if (colBtn) {
      if (!insideTarget || colBtn.disabled || colBtn.getAttribute("aria-disabled") === "true") return;
      suppressClickTarget = colBtn;
      suppressClickUntil = performance.now() + 360;
      inInstantPress = true;
      try {
        colBtn.click();
      } finally {
        inInstantPress = false;
      }
    }
  }

  const onInstantPointerDown = (event) => {
    if (
      inInstantPress ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.isPrimary === false ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    const tgt = event.target;
    if (!tgt || !tgt.closest) return;
    if (tgt.closest('input, textarea, [contenteditable="true"], [role="menuitem"], .agy-row-actions')) return;

    const row = tgt.closest('[data-testid="conversation-row-sidebar"]');
    if (row) {
      if (tgt.closest("button")) return;
      const anchor = row.querySelector('a[href^="/c/"]');
      if (!anchor) return;
      if (row.getAttribute("data-selected") === "true" && !row.hasAttribute("data-cd-split-secondary")) return;

      const targetCid = (row.getAttribute("data-cascade-id") || "").trim().toLowerCase();
      if (_bus.warmCascade) _bus.warmCascade(targetCid);

      cancelPendingRowNav();
      clearSidebarPressState();
      capturePressOrigin();
      pressingRow = row;
      pressingAnchor = anchor;
      pressingCid = targetCid;
      pressingPointerId = event.pointerId !== undefined ? event.pointerId : null;
      pressStartX = event.clientX;
      pressStartY = event.clientY;
      pressLastX = event.clientX;
      pressLastY = event.clientY;
      pressDragged = false;
      row.setAttribute("data-cd-pressing", "1");
      paintOptimisticRow(row);
      window.addEventListener("pointermove", onSidebarPressMove, true);
      window.addEventListener("pointerup", onSidebarPressUp, true);
      window.addEventListener("pointercancel", onSidebarPressCancel, true);
      window.addEventListener("blur", onSidebarPressCancel);
      schedulePressRowNav(row, anchor, targetCid);
      return;
    }

    const histLink = tgt.closest('[data-testid="conversation-row-history"] a[href^="/c/"], a[href^="/c/"]');
    if (histLink && !tgt.closest('[data-testid="conversation-view"]')) {
      const m = (histLink.getAttribute("href") || "").match(/^\/c\/([0-9a-f-]{36})/i);
      const targetCid = m ? m[1].toLowerCase() : "";
      if (targetCid && _bus.warmCascade) _bus.warmCascade(targetCid);
      return;
    }

    const colBtn = tgt.closest(
      '[data-testid="tool-group-collapsible"], [data-testid="thought-collapsible"], [data-testid="thinking-collapsible-trigger"], [data-testid="worked-for-collapsible"], [data-testid="subagent-group-collapsible"], [data-testid="progress-updates-collapsible"]'
    );
    if (colBtn && !colBtn.disabled && colBtn.getAttribute("aria-disabled") !== "true") {
      if (tgt.closest('a[href], [role="button"]:not([data-testid$="-collapsible"]):not([data-testid="thinking-collapsible-trigger"])')) return;
      clearSidebarPressState();
      pressingColBtn = colBtn;
      pressingPointerId = event.pointerId !== undefined ? event.pointerId : null;
      pressStartX = event.clientX;
      pressStartY = event.clientY;
      pressDragged = false;
      window.addEventListener("pointermove", onSidebarPressMove, true);
      window.addEventListener("pointerup", onSidebarPressUp, true);
      window.addEventListener("pointercancel", onSidebarPressCancel, true);
      window.addEventListener("blur", onSidebarPressCancel);
    }
  };

  const onSuppressDuplicateInstantClick = (event) => {
    if (inInstantPress) return;
    if (swallowClickUntil) {
      const live = performance.now() <= swallowClickUntil;
      swallowClickUntil = 0;
      if (live) {
        suppressClickTarget = null;
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
    }
    if (suppressClickTarget && performance.now() <= suppressClickUntil) {
      const tgt = event.target;
      if (
        tgt === suppressClickTarget ||
        (tgt && suppressClickTarget.contains && suppressClickTarget.contains(tgt))
      ) {
        suppressClickTarget = null;
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
    } else if (suppressClickTarget) {
      suppressClickTarget = null;
    }
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    const tgt = event.target;
    if (!tgt || !tgt.closest) return;
    const histLink = tgt.closest('[data-testid="conversation-row-history"] a[href^="/c/"], a[href^="/c/"]');
    if (
      histLink &&
      !tgt.closest('[data-testid="conversation-row-sidebar"]') &&
      !tgt.closest('[data-testid="conversation-view"]')
    ) {
      const m = (histLink.getAttribute("href") || "").match(/^\/c\/([0-9a-f-]{36})/i);
      const targetCid = m ? m[1].toLowerCase() : "";
      if (targetCid) {
        if (_bus.snapshotLeaveScrollState) _bus.snapshotLeaveScrollState();
        if (_bus.snapshotNewDividerBeforeLeave) _bus.snapshotNewDividerBeforeLeave();
        if (_bus.captureTargetUnread) _bus.captureTargetUnread(targetCid);
        if (_bus.parkTailEmbeds) _bus.parkTailEmbeds();
        if (_bus.warmCascade) _bus.warmCascade(targetCid);
        _bus.pendingSwitchTarget = { cid: targetCid, at: performance.now() };
        if (_bus.beginCascadeSwitch) _bus.beginCascadeSwitch(targetCid);
      }
    }
  };

  let hoverWarmTimer = 0;
  let lastHoverWarmCid = "";
  const onSidebarHoverPrewarm = (event) => {
    const tgt = event && event.target;
    if (!tgt || !tgt.closest || !_bus.warmCascade) return;
    let cid = "";
    const row = tgt.closest('[data-testid="conversation-row-sidebar"]');
    if (row) {
      if (row.getAttribute("data-selected") === "true") return;
      cid = (row.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    } else {
      const link = tgt.closest('[data-testid="conversation-row-history"] a[href^="/c/"]');
      if (link) {
        const m = (link.getAttribute("href") || "").match(/^\/c\/([0-9a-f-]{36})/i);
        if (m) cid = m[1].toLowerCase();
      }
    }
    if (!cid || cid === lastHoverWarmCid) return;
    lastHoverWarmCid = cid;
    if (hoverWarmTimer) window.clearTimeout(hoverWarmTimer);
    hoverWarmTimer = window.setTimeout(() => {
      hoverWarmTimer = 0;
      if (!document.hidden && _bus.warmCascade) _bus.warmCascade(cid);
    }, 8);
  };

  document.addEventListener("pointerdown", onInstantPointerDown, true);
  document.addEventListener("pointerover", onSidebarHoverPrewarm, { capture: true, passive: true });
  document.addEventListener("click", onSuppressDuplicateInstantClick, true);

  onClean(() => {
    if (hoverWarmTimer) window.clearTimeout(hoverWarmTimer);
    hoverWarmTimer = 0;
    lastHoverWarmCid = "";
    if (sbSpinRaf) cancelAnimationFrame(sbSpinRaf);
    sbSpinRaf = 0;
    if (sbNudgeTimer) clearTimeout(sbNudgeTimer);
    sbNudgeTimer = 0;
    sbNudgedOnce = false;
    clearOptimisticSidebarSel();
    if (navMsgCh) {
      try {
        navMsgCh.port1.onmessage = null;
        navMsgCh.port1.close();
        navMsgCh.port2.close();
      } catch {}
      navMsgCh = null;
    }
    document.removeEventListener("animationstart", onSidebarDotAnimStart, true);
    document.removeEventListener("pointerdown", onInstantPointerDown, true);
    document.removeEventListener("pointerover", onSidebarHoverPrewarm, true);
    document.removeEventListener("click", onSuppressDuplicateInstantClick, true);
    for (const tid of launchTimers) clearTimeout(tid);
    launchTimers.clear();
    lastNewest = null;
    pendingTurn = null;
    observedSidebar = null;
    titlebar = null;
    delete styleProto.appendChild;
    delete styleProto.insertBefore;
    document.querySelectorAll(".cd-bubble-enter").forEach((el) => el.classList.remove("cd-bubble-enter"));
    document.querySelectorAll("[data-cd-sending]").forEach((el) => el.removeAttribute("data-cd-sending"));
    document.querySelectorAll(".cd-turn-launched").forEach((el) => el.classList.remove("cd-turn-launched"));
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
    window.removeEventListener("keydown", onSendKeyDown, true);
    window.removeEventListener("click", onSendClick, true);
    window.removeEventListener("resize", writeSidebarWidth);
    resizeObserver.disconnect();
    if (titlebar) titlebar.style.removeProperty("--cd-sidebar-w");
    document.body.style.removeProperty("--cd-sidebar-w");
    document.body.removeAttribute("data-cd-page");
  });
})();


