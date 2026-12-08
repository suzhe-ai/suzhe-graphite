(function cdUserPatch() {
  const _patchGen = (window.__cdPatchGen = (window.__cdPatchGen || 0) + 1);
  if (typeof window.__cdSelfClean === "function") {
    try {
      window.__cdSelfClean();
    } catch {}
  }
  const _bus = {
    gen: _patchGen,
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
  let _winCtrlRaf = 0;
  const _syncWinControls = () => {
    _winCtrlRaf = 0;
    const ctrl = document.querySelector('[data-testid="custom-window-controls"]');
    const visible = !!(ctrl && ctrl.offsetWidth > 0);
    const next = visible ? "1" : "0";
    if (_rootEl.getAttribute("data-cd-win-controls") !== next) _rootEl.setAttribute("data-cd-win-controls", next);
  };
  const _ensureWinControlsReady = () => {
    if (_cdOs === "mac" || _rootEl.getAttribute("data-cd-win-controls") === "1") return;
    if (document.querySelector('[data-testid="custom-window-controls"]')) _queueWinControls();
  };
  const _queueWinControls = () => {
    if (_winCtrlRaf) return;
    _winCtrlRaf = requestAnimationFrame(_syncWinControls);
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
  _bus.slowTicks.push(_ensureWinControlsReady);
  window.setTimeout(_ensureWinControlsReady, 150);
  window.addEventListener("resize", _queueWinControls, { passive: true });
  onClean(() => {
    if (_winCtrlRaf) cancelAnimationFrame(_winCtrlRaf);
    window.removeEventListener("resize", _queueWinControls);
    _rootEl.removeAttribute("data-cd-os");
    _rootEl.removeAttribute("data-cd-win-controls");
  });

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
  let lastLaunchOrigin = null;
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

  const captureLaunchOrigin = (scope) => {
    const card =
      (scope && scope.querySelector && scope.querySelector('.surface-composer-card[data-cd-comp-card="1"]')) ||
      document.querySelector('.surface-composer-card[data-cd-comp-card="1"]');
    if (!card) return null;
    const r = card.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      lastLaunchOrigin = { left: r.left, top: r.top, width: r.width, height: r.height };
    }
    return card;
  };

  const fireComposerRecoil = (scope) => {
    const card = captureLaunchOrigin(scope);
    if (reduceMotion.matches || document.hidden || !card) return;
    if (card.classList.contains("cd-composer-fired")) return;
    card.classList.add("cd-composer-fired");
    scheduleLaunchTimer(() => card.classList.remove("cd-composer-fired"), 180);
  };

  const glidePrecedingTurns = (turnEl, pushPx) => {
    if (!turnEl || pushPx < 16) return;
    let prev = turnEl.previousElementSibling;
    let count = 0;
    while (prev && count < 4) {
      if (!prev.hasAttribute("data-ag-plugin-ui")) {
        const pr = prev.getBoundingClientRect();
        if (pr.height > 4 && pr.bottom > 42) {
          const target = prev;
          target.style.setProperty("--cd-stream-push", pushPx + "px");
          target.classList.add("cd-imessage-stream-shift");
          const cleanShift = () => {
            target.removeEventListener("animationend", cleanShift);
            target.classList.remove("cd-imessage-stream-shift");
            target.style.removeProperty("--cd-stream-push");
          };
          target.addEventListener("animationend", cleanShift);
          scheduleLaunchTimer(cleanShift, 410);
          count++;
        } else if (pr.bottom <= 42) {
          break;
        }
      }
      prev = prev.previousElementSibling;
    }
  };

  const applyFlightToBubble = (message, scrollDeltaHint, attempt) => {
    if (!message || !message.isConnected || reduceMotion.matches || document.hidden) return;
    const frame = message.querySelector(".agy-user-bubble-frame") || message;
    const view = message.closest('[data-testid="conversation-view"]');
    const card =
      (view && view.querySelector('.surface-composer-card[data-cd-comp-card="1"]')) ||
      document.querySelector('.surface-composer-card[data-cd-comp-card="1"]');
    const br = frame.getBoundingClientRect();
    const cr = (card && card.getBoundingClientRect()) || lastLaunchOrigin;
    if ((br.height < 8 || !cr || cr.height < 8) && (attempt || 0) < 2) {
      requestAnimationFrame(() => applyFlightToBubble(message, scrollDeltaHint, (attempt || 0) + 1));
      return;
    }
    let dx = -38;
    let dy = 152;
    if (br.height >= 8 && cr && cr.height >= 8) {
      dy = Math.round(Math.min(380, Math.max(96, cr.top - 4 - br.top)));
      const anchorX = cr.left + Math.min(br.width * 0.5 + 38, cr.width * 0.44);
      const centerX = br.left + br.width * 0.5;
      dx = Math.round(Math.max(-220, Math.min(0, (anchorX - centerX) * 0.58)));
    }
    frame.style.setProperty("--cd-fly-x", dx + "px");
    frame.style.setProperty("--cd-fly-y", dy + "px");
    frame.classList.add("cd-imessage-launch");
    const clearLaunch = (ev) => {
      if (ev && ev.animationName && ev.animationName !== "cd-imessage-glide") return;
      frame.removeEventListener("animationend", clearLaunch);
      frame.classList.remove("cd-imessage-launch");
      frame.style.removeProperty("--cd-fly-x");
      frame.style.removeProperty("--cd-fly-y");
    };
    frame.addEventListener("animationend", clearLaunch);
    scheduleLaunchTimer(() => clearLaunch(), 470);

    const vp = view && view.querySelector('[data-testid="autoscroll-viewport"]');
    const gap = vp && vp.querySelector('[data-quotable-root="true"] > .gap-y-3');
    if (gap && vp && vp.scrollTop > 12) {
      let turnEl = message;
      while (turnEl && turnEl.parentElement !== gap) turnEl = turnEl.parentElement;
      const autoDelta =
        view && view._cdAutoScrollAt && performance.now() - view._cdAutoScrollAt < 140
          ? view._cdAutoScrollDelta || 0
          : 0;
      const rawPush = Math.max(scrollDeltaHint || 0, autoDelta, Math.min(vp.scrollTop, Math.round(br.height + 24)));
      const pushPx = Math.round(Math.min(124, Math.max(36, rawPush)));
      glidePrecedingTurns(turnEl, pushPx);
    }

    if (view) {
      fireComposerRecoil(view);
      view.classList.add("cd-turn-launched");
      scheduleLaunchTimer(() => view.classList.remove("cd-turn-launched"), 620);
    }
  };

  const riseUserBubble = (message, scrollDeltaHint) => {
    if (!message || animatedBubbles.has(message) || reduceMotion.matches || document.hidden) return;
    animatedBubbles.add(message);
    applyFlightToBubble(message, scrollDeltaHint, 0);
  };

  const fadeInResponse = () => {};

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
    if (!vp) return 0;
    const contentHost = vp.querySelector(":scope > .mx-auto > div");
    if (contentHost && contentHost.style.minHeight) contentHost.style.minHeight = "";
    const prevTop = vp.scrollTop;
    const maxTop = Math.max(0, vp.scrollHeight - vp.clientHeight);
    if (maxTop > prevTop) vp.scrollTop = maxTop;
    const delta = Math.max(0, Math.round(vp.scrollTop - prevTop));
    requestAnimationFrame(() => {
      if (!message.isConnected || !vp.isConnected) return;
      if (contentHost && contentHost.style.minHeight) contentHost.style.minHeight = "";
      const mr = message.getBoundingClientRect();
      const vr = vp.getBoundingClientRect();
      if (mr.height > 0 && (mr.bottom < vr.top + 8 || mr.top > vr.bottom - 8)) {
        message.scrollIntoView({ block: "nearest", behavior: "instant" });
      }
    });
    return delta;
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
        const delta = stabilizeAfterSend(newest);
        riseUserBubble(newest, delta);
      }
      return;
    }
    if (
      newest &&
      newest !== lastNewest &&
      (recentSend || (now - viewSince > 700 && (count >= lastCount || newest.closest('[data-turn-content="latest"]'))))
    ) {
      if (_bus.clearNewDivider) _bus.clearNewDivider(newest.closest('[data-testid="conversation-view"]'), true);
      const delta = stabilizeAfterSend(newest);
      if (!reduceMotion.matches && (recentSend || count === lastCount + 1)) {
        lastSendIntentAt = 0;
        riseUserBubble(newest, delta);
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

  const onSendKeyDown = (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.altKey || event.isComposing) return;
    const tgt = event.target;
    const ed = tgt && tgt.closest && tgt.closest('.surface-composer-card [data-lexical-editor="true"]');
    if (!ed || !(ed.textContent || "").trim()) return;
    if (document.querySelector('[role="listbox"]:not(:empty):not([data-base-ui-inert]), [role="menu"]')) return;
    lastSendIntentAt = performance.now();
    fireComposerRecoil(ed.closest('[data-testid="conversation-view"]') || document);
  };

  const onSendClick = (event) => {
    const tgt = event.target;
    const btn = tgt && tgt.closest && tgt.closest('[data-testid="send-button"]:not(:disabled):not([aria-disabled="true"])');
    if (!btn) return;
    lastSendIntentAt = performance.now();
    fireComposerRecoil(btn.closest('[data-testid="conversation-view"]') || document);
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
  let sbNudgeTimer = 0;
  const nudgeSidebarVirtualizer = () => {
    const sc = document.querySelector('[data-sidebar-scroll-container="true"]');
    if (sc) sc.dispatchEvent(new Event("scroll"));
    window.dispatchEvent(new Event("resize"));
  };
  const scheduleSidebarNudge = () => {
    requestAnimationFrame(nudgeSidebarVirtualizer);
    if (sbNudgeTimer) clearTimeout(sbNudgeTimer);
    sbNudgeTimer = window.setTimeout(() => {
      sbNudgeTimer = 0;
      nudgeSidebarVirtualizer();
    }, 120);
  };
  _bus.styleHandlers.push(scheduleSidebarNudge);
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

  let optSelTimer = 0;
  let suppressClickTarget = null;
  let suppressClickUntil = 0;
  let inInstantPress = false;

  const clearOptimisticSidebarSel = () => {
    if (optSelTimer) {
      window.clearTimeout(optSelTimer);
      optSelTimer = 0;
    }
    document.querySelectorAll("[data-cd-opt-sel]").forEach((el) => el.removeAttribute("data-cd-opt-sel"));
    document.querySelectorAll("[data-cd-opt-desel]").forEach((el) => el.removeAttribute("data-cd-opt-desel"));
  };

  const reconcileOptimisticSidebarSel = () => {
    const optRow = document.querySelector('[data-testid="conversation-row-sidebar"][data-cd-opt-sel="1"]');
    if (!optRow || optRow.getAttribute("data-selected") === "true") {
      clearOptimisticSidebarSel();
    }
  };

  _bus.splitHandlers.push(reconcileOptimisticSidebarSel);
  _bus.cascadeHandlers.push(reconcileOptimisticSidebarSel);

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

      clearOptimisticSidebarSel();
      const list = row.closest('[data-testid="conversation-list-sidebar"]') || document;
      list
        .querySelectorAll('[data-testid="conversation-row-sidebar"][data-selected="true"]:not([data-cd-split-secondary])')
        .forEach((prev) => {
          if (prev !== row) prev.setAttribute("data-cd-opt-desel", "1");
        });
      row.setAttribute("data-cd-opt-sel", "1");
      optSelTimer = window.setTimeout(clearOptimisticSidebarSel, 420);

      suppressClickTarget = anchor;
      suppressClickUntil = performance.now() + 560;
      inInstantPress = true;
      try {
        anchor.click();
      } finally {
        inInstantPress = false;
      }
      return;
    }

    const colBtn = tgt.closest(
      '[data-testid="tool-group-collapsible"], [data-testid="thought-collapsible"], [data-testid="worked-for-collapsible"], [data-testid="subagent-group-collapsible"], [data-testid="progress-updates-collapsible"]'
    );
    if (colBtn && !colBtn.disabled && colBtn.getAttribute("aria-disabled") !== "true") {
      if (tgt.closest('a[href], [role="button"]:not([data-testid$="-collapsible"])')) return;
      suppressClickTarget = colBtn;
      suppressClickUntil = performance.now() + 560;
      inInstantPress = true;
      try {
        colBtn.click();
      } finally {
        inInstantPress = false;
      }
    }
  };

  const onSuppressDuplicateInstantClick = (event) => {
    if (inInstantPress) return;
    if (!suppressClickTarget || performance.now() > suppressClickUntil) {
      suppressClickTarget = null;
      return;
    }
    const tgt = event.target;
    if (
      tgt === suppressClickTarget ||
      (tgt && suppressClickTarget.contains && suppressClickTarget.contains(tgt))
    ) {
      suppressClickTarget = null;
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  };

  document.addEventListener("pointerdown", onInstantPointerDown, true);
  document.addEventListener("click", onSuppressDuplicateInstantClick, true);

  onClean(() => {
    if (sbSpinRaf) cancelAnimationFrame(sbSpinRaf);
    sbSpinRaf = 0;
    if (sbNudgeTimer) clearTimeout(sbNudgeTimer);
    sbNudgeTimer = 0;
    clearOptimisticSidebarSel();
    document.removeEventListener("pointerdown", onInstantPointerDown, true);
    document.removeEventListener("click", onSuppressDuplicateInstantClick, true);
    for (const tid of launchTimers) clearTimeout(tid);
    launchTimers.clear();
    lastNewest = null;
    pendingTurn = null;
    observedSidebar = null;
    titlebar = null;
    delete styleProto.appendChild;
    delete styleProto.insertBefore;
    document.querySelectorAll(".cd-imessage-launch").forEach((el) => {
      el.classList.remove("cd-imessage-launch");
      el.style.removeProperty("--cd-fly-x");
      el.style.removeProperty("--cd-fly-y");
    });
    document.querySelectorAll(".cd-imessage-stream-shift").forEach((el) => {
      el.classList.remove("cd-imessage-stream-shift");
      el.style.removeProperty("--cd-stream-push");
    });
    document.querySelectorAll(".cd-composer-fired").forEach((el) => el.classList.remove("cd-composer-fired"));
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


(function initUsageRail() {
  const LS_OPEN = "cd.rail.open.v2";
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
      quota: "Usage", geminiModels: "Gemini Models", claudeGptModels: "Claude and GPT models",
      weeklyLimit: "Weekly limit", dailyLimit: "Daily limit", timedLimit: "{n}{u} limit",
      pctLeft: "{p}% left", resetsIn: "Resets in {t}", resetsSoon: "Resets in <1m",
      unitD: "d", unitH: "h", unitM: "m", unitS: "s"
    },
    "zh-CN": {
      session: "会话", model: "模型", status: "状态", live: "生成中", idle: "空闲", turns: "轮次 / 调用",
      context: "上下文", instr: "指令与工具", conv: "对话内容", free: "剩余可用", window: "窗口占用",
      speed: "输出速度", stream: "流式速度", e2e: "端到端速度", ttft: "首字延迟", wait: "等待耗时", duration: "本次耗时",
      cache: "缓存", hitLast: "本次命中", cacheRead: "缓存读取", newIn: "新增输入", hitSession: "会话命中", cacheSession: "会话缓存读取",
      tokens: "Token 用量", inputLast: "本次输入", outLast: "本次输出", outTurn: "本轮输出", inSession: "会话新增输入", outSession: "会话总输出", subagents: "子 Agent",
      think: "思考", resp: "正文", merged: "思考与正文合并计数", steps: "步", outUnit: "输出",
      empty: "当前会话暂无用量数据，发送消息后会自动显示。", waiting: "正在读取用量数据…",
      updated: "更新于", gen: "第 {n} 次调用", toggle: "用量与额度面板 (Ctrl+Shift+U)", switchTitle: "切换用量面板语言",
      rawNote: "原始数据模式（数据格式已变更）",
      usageKicker: "实时用量", kpiCtx: "上下文", kpiSpeed: "速度", kpiCache: "缓存",
      collapseAll: "全部折叠", expandAll: "全部展开",
      quota: "模型额度", geminiModels: "Gemini 模型", claudeGptModels: "Claude 与 GPT 模型",
      weeklyLimit: "每周限额", dailyLimit: "每日限额", timedLimit: "{n} {u}限额",
      pctLeft: "剩余 {p}%", resetsIn: "{t}后重置", resetsSoon: "即将重置 (<1分)",
      unitD: "天", unitH: "小时", unitM: "分", unitS: "秒"
    },
    "zh-TW": {
      session: "工作階段", model: "模型", status: "狀態", live: "產生中", idle: "閒置", turns: "輪次 / 呼叫",
      context: "內容視窗", instr: "指令與工具", conv: "對話內容", free: "剩餘可用", window: "視窗佔用",
      speed: "輸出速度", stream: "串流速度", e2e: "端對端速度", ttft: "首字延遲", wait: "等待耗時", duration: "本次耗時",
      cache: "快取", hitLast: "本次命中", cacheRead: "快取讀取", newIn: "新增輸入", hitSession: "工作階段命中", cacheSession: "工作階段快取讀取",
      tokens: "Token 用量", inputLast: "本次輸入", outLast: "本次輸出", outTurn: "本輪輸出", inSession: "工作階段新增輸入", outSession: "工作階段總輸出", subagents: "子 Agent",
      think: "思考", resp: "本文", merged: "思考與本文合併計數", steps: "步", outUnit: "輸出",
      empty: "目前對話尚無用量資料，傳送訊息後將自動顯示。", waiting: "正在讀取用量資料…",
      updated: "更新於", gen: "第 {n} 次呼叫", toggle: "用量與額度面板 (Ctrl+Shift+U)", switchTitle: "切換用量面板語言",
      rawNote: "原始資料模式（資料格式已變更）",
      usageKicker: "即時用量", kpiCtx: "內容視窗", kpiSpeed: "速度", kpiCache: "快取",
      collapseAll: "全部摺疊", expandAll: "全部展開",
      quota: "模型額度", geminiModels: "Gemini 模型", claudeGptModels: "Claude 與 GPT 模型",
      weeklyLimit: "每週限額", dailyLimit: "每日限額", timedLimit: "{n} {u}限額",
      pctLeft: "剩餘 {p}%", resetsIn: "{t}後重置", resetsSoon: "即將重置 (<1分)",
      unitD: "天", unitH: "小時", unitM: "分", unitS: "秒"
    },
    ja: {
      session: "セッション", model: "モデル", status: "ステータス", live: "生成中", idle: "待機中", turns: "ターン / 呼出",
      context: "コンテキスト", instr: "指示とツール", conv: "会話", free: "空き", window: "使用量",
      speed: "速度", stream: "出力速度", e2e: "全体速度", ttft: "初回トークン", wait: "待機時間", duration: "所要時間",
      cache: "キャッシュ", hitLast: "ヒット率（直近）", cacheRead: "キャッシュ読込", newIn: "新規入力", hitSession: "ヒット率（累計）", cacheSession: "キャッシュ読込（累計）",
      tokens: "トークン", inputLast: "入力（直近）", outLast: "出力（直近）", outTurn: "出力（今ターン）", inSession: "新規入力（累計）", outSession: "総出力（累計）", subagents: "サブエージェント",
      think: "思考", resp: "応答", merged: "思考・応答合算", steps: "ステップ", outUnit: "出力",
      empty: "この会話の使用量データはまだありません。次の返信後に表示されます。", waiting: "使用量を読み込み中…",
      updated: "更新", gen: "呼出 #{n}", toggle: "使用量・利用枠パネル (Ctrl+Shift+U)", switchTitle: "使用量パネルの言語を切替",
      rawNote: "生データ表示（形式変更のため）",
      usageKicker: "使用量", kpiCtx: "コンテキスト", kpiSpeed: "速度", kpiCache: "キャッシュ",
      collapseAll: "すべて折りたたむ", expandAll: "すべて展開",
      quota: "利用枠", geminiModels: "Gemini モデル", claudeGptModels: "Claude & GPT モデル",
      weeklyLimit: "週間上限", dailyLimit: "日間上限", timedLimit: "{n}{u} 上限",
      pctLeft: "残り {p}%", resetsIn: "あと {t} でリセット", resetsSoon: "まもなくリセット",
      unitD: "日", unitH: "時間", unitM: "分", unitS: "秒"
    },
    ko: {
      session: "세션", model: "모델", status: "상태", live: "생성 중", idle: "유휴", turns: "턴 / 호출",
      context: "컨텍스트", instr: "지침 및 도구", conv: "대화", free: "여유", window: "사용량",
      speed: "속도", stream: "출력 속도", e2e: "종단 간 속도", ttft: "첫 토큰 지연", wait: "대기 시간", duration: "소요 시간",
      cache: "캐시", hitLast: "적중률 (최근)", cacheRead: "캐시 읽기", newIn: "신규 입력", hitSession: "적중률 (세션)", cacheSession: "캐시 읽기 (세션)",
      tokens: "토큰", inputLast: "입력 (최근)", outLast: "출력 (최근)", outTurn: "출력 (이번 턴)", inSession: "신규 입력 (세션)", outSession: "총 출력 (세션)", subagents: "하위 에이전트",
      think: "추론", resp: "응답", merged: "추론·응답 합산", steps: "단계", outUnit: "출력",
      empty: "이 대화의 사용량 데이터가 아직 없습니다. 다음 응답 후 표시됩니다.", waiting: "사용량 데이터 불러오는 중…",
      updated: "업데이트", gen: "호출 #{n}", toggle: "사용량 및 한도 패널 (Ctrl+Shift+U)", switchTitle: "사용량 패널 언어 전환",
      rawNote: "원본 데이터 모드 (형식 변경)",
      usageKicker: "사용량", kpiCtx: "컨텍스트", kpiSpeed: "속도", kpiCache: "캐시",
      collapseAll: "모두 접기", expandAll: "모두 펼치기",
      quota: "모델 한도", geminiModels: "Gemini 모델", claudeGptModels: "Claude 및 GPT 모델",
      weeklyLimit: "주간 한도", dailyLimit: "일간 한도", timedLimit: "{n}{u} 한도",
      pctLeft: "{p}% 남음", resetsIn: "{t} 후 초기화", resetsSoon: "곧 초기화 (<1분)",
      unitD: "일", unitH: "시간", unitM: "분", unitS: "초"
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
  const fastPctCache = new Map();
  const readFoldedCtxPct = (cid) => {
    const store = window.__ag_metrics_by_id;
    const payload = store && store[cid];
    if (!payload || !payload.hasData) return NaN;
    const sig = payload.sig || payload.tooltipHtml || "";
    const cached = parseCache.get(cid);
    if (cached && cached.sig === sig) {
      return cached.res.state === "data" && Number.isFinite(cached.res.data?.ctxPct) ? cached.res.data.ctxPct : NaN;
    }
    const fast = fastPctCache.get(cid);
    if (fast && fast.sig === sig) return fast.pct;
    const html = payload.tooltipHtml || "";
    const m = html.match(/ag-tt-hdr-meta[^>]*>[^<]*?(\d+)\s*%/);
    const pct = m ? parseInt(m[1], 10) : NaN;
    fastPctCache.set(cid, { sig, pct });
    if (fastPctCache.size > 24) fastPctCache.delete(fastPctCache.keys().next().value);
    return pct;
  };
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
      return localStorage.getItem(LS_OPEN) === "1";
    } catch {
      return false;
    }
  };
  let open = readOpen();
  const syncOpenAttr = () => document.documentElement.setAttribute("data-cd-rail", open ? "open" : "closed");

  let _hostStore = null;
  let _hostQuotaFn = null;
  let _localQuotaGroups = null;
  let _localQuotaAt = 0;
  let _quotaInFlight = false;
  let _quotaSig = "";

  const ensureHostBridges = () => {
    if (_hostStore && _hostQuotaFn) return;
    const root = document.getElementById("root") || document.body.firstElementChild;
    if (!root) return;
    const fk = Object.keys(root).find((k) => k.startsWith("__reactContainer$") || k.startsWith("__reactFiber$"));
    if (!fk) return;
    const queue = [root[fk]];
    const seen = new Set();
    let steps = 0;
    while (queue.length && steps < 600 && (!_hostStore || !_hostQuotaFn)) {
      const n = queue.shift();
      if (!n || seen.has(n)) continue;
      seen.add(n);
      steps++;
      const mp = n.memoizedProps;
      if (mp) {
        if (!_hostStore && mp.store && typeof mp.store.getState === "function") {
          _hostStore = mp.store;
        }
        const val = mp.value;
        if (!_hostQuotaFn && val && typeof val === "object") {
          if (typeof val.retrieveUserQuotaSummary === "function") {
            _hostQuotaFn = val.retrieveUserQuotaSummary.bind(val);
          } else if (val.core && val.core.cloudCodeService && typeof val.core.cloudCodeService.retrieveUserQuotaSummary === "function") {
            _hostQuotaFn = val.core.cloudCodeService.retrieveUserQuotaSummary.bind(val.core.cloudCodeService);
          }
        }
      }
      if (n.child) queue.push(n.child);
      if (n.sibling) queue.push(n.sibling);
    }
  };

  const computeQuotaSig = (groups) => {
    if (!Array.isArray(groups) || !groups.length) return "";
    return groups
      .map((g) => {
        const bs = (g.buckets || [])
          .map((b) => {
            const frac = b.remaining && b.remaining.case === "remainingFraction" ? Number(b.remaining.value || 0).toFixed(3) : "na";
            const sec = b.resetTime && b.resetTime.seconds != null ? String(b.resetTime.seconds) : "";
            return `${b.bucketId || b.window || ""}:${frac}:${b.disabled ? 1 : 0}:${sec}`;
          })
          .join(",");
        return `${g.displayName || ""}[${bs}]`;
      })
      .join(";");
  };

  const refreshQuotaIfNeeded = (force) => {
    if (Array.isArray(window.__cdMockQuotaGroups)) {
      _localQuotaGroups = window.__cdMockQuotaGroups;
      _quotaSig = computeQuotaSig(_localQuotaGroups);
      return _localQuotaGroups;
    }
    ensureHostBridges();
    let storeGroups = null;
    let storeAt = 0;
    if (_hostStore) {
      try {
        const qAll = _hostStore.getState()?.modelQuotaApi?.queries?.all;
        if (qAll && Array.isArray(qAll.data?.groups) && qAll.data.groups.length) {
          storeGroups = qAll.data.groups;
          storeAt = Number(qAll.fulfilledTimeStamp) || 0;
        }
      } catch {}
    }
    if (storeGroups && storeAt >= _localQuotaAt) {
      _localQuotaGroups = storeGroups;
      _localQuotaAt = storeAt || Date.now();
      _quotaSig = computeQuotaSig(_localQuotaGroups);
    }
    const now = Date.now();
    const stale = !_localQuotaGroups || now - _localQuotaAt > (force ? 4000 : 45000);
    if (open && stale && !_quotaInFlight && _hostQuotaFn) {
      _quotaInFlight = true;
      Promise.resolve(_hostQuotaFn(false))
        .then((resp) => {
          const groups = resp && resp.response && Array.isArray(resp.response.groups) ? resp.response.groups : null;
          if (groups && groups.length) {
            _localQuotaGroups = groups;
            _localQuotaAt = Date.now();
            const nextSig = computeQuotaSig(groups);
            if (nextSig !== _quotaSig) {
              _quotaSig = nextSig;
              kick();
            }
          }
        })
        .catch(() => {})
        .finally(() => {
          _quotaInFlight = false;
        });
    }
    return _localQuotaGroups;
  };

  const fmtQuotaGroupTitle = (name) => {
    const s = String(name || "").trim();
    if (/^gemini\s+models$/i.test(s)) return T.geminiModels;
    if (/^claude\s+and\s+gpt\s+models$/i.test(s)) return T.claudeGptModels;
    return s;
  };

  const fmtQuotaBucketTitle = (bucket) => {
    const w = String(bucket.window || "").trim().toLowerCase();
    if (w === "weekly") return T.weeklyLimit;
    if (w === "daily") return T.dailyLimit;
    const m = w.match(/^(\d+)([smhd])$/);
    if (m) {
      const uMap = { s: T.unitS, m: T.unitM, h: T.unitH, d: T.unitD };
      return T.timedLimit.replace("{n}", m[1]).replace("{u}", uMap[m[2]] || m[2]);
    }
    return bucket.displayName || w || "—";
  };

  const fmtQuotaReset = (bucket) => {
    if (bucket.disabled || !bucket.resetTime || bucket.resetTime.seconds == null) return "";
    const targetMs = Number(bucket.resetTime.seconds) * 1000;
    if (!Number.isFinite(targetMs)) return "";
    const diffMs = targetMs - Date.now();
    if (diffMs <= 60000) return T.resetsSoon;
    const totalMins = Math.floor(diffMs / 60000);
    const days = Math.floor(totalMins / 1440);
    const hours = Math.floor((totalMins % 1440) / 60);
    const mins = totalMins % 60;
    const sp = lang === "en" ? "" : " ";
    let span = "";
    if (days > 0) {
      span = hours > 0 ? `${days}${sp}${T.unitD} ${hours}${sp}${T.unitH}` : `${days}${sp}${T.unitD}`;
    } else if (hours > 0) {
      span = mins > 0 ? `${hours}${sp}${T.unitH} ${mins}${sp}${T.unitM}` : `${hours}${sp}${T.unitH}`;
    } else {
      span = `${mins}${sp}${T.unitM}`;
    }
    return T.resetsIn.replace("{t}", span);
  };

  const buildQuotaSection = (groups, modelLabel) => {
    if (!Array.isArray(groups) || !groups.length) return null;
    const valid = groups.filter((g) => Array.isArray(g.buckets) && g.buckets.length > 0);
    if (!valid.length) return null;
    const isGemModel = /gemini/i.test(modelLabel || "");
    let headlineFrac = null;
    let body = "";
    valid.forEach((grp) => {
      const grpName = fmtQuotaGroupTitle(grp.displayName);
      if (grpName) body += `<div class="cd-q-grp">${esc(grpName)}</div>`;
      const grpIsGem = /gemini/i.test(grp.displayName || "");
      (grp.buckets || []).forEach((b) => {
        const hasFrac = b.remaining && b.remaining.case === "remainingFraction" && Number.isFinite(Number(b.remaining.value));
        const frac = hasFrac ? Math.max(0, Math.min(1, Number(b.remaining.value))) : null;
        const pct = frac == null ? null : Math.round(frac * 100);
        const disabled = !!b.disabled;
        if (!disabled && frac != null) {
          if (headlineFrac == null || grpIsGem === isGemModel) {
            if (headlineFrac == null || String(b.window || "").toLowerCase() === "5h" || frac < headlineFrac) {
              headlineFrac = frac;
            }
          }
        }
        const title = fmtQuotaBucketTitle(b);
        const resetTxt = fmtQuotaReset(b);
        const pctTxt = pct == null ? "—" : T.pctLeft.replace("{p}", String(pct));
        const tier = disabled ? "dis" : frac == null ? "good" : frac < 0.1 ? "bad" : frac < 0.25 ? "warn" : "good";
        const barPct = disabled ? 0 : pct == null ? 0 : pct > 0 ? Math.max(4, pct) : 0;
        const valCls = disabled ? "cd-q-pct cd-q-dis" : pct === 0 ? "cd-q-pct cd-q-zero" : "cd-q-pct";
        const barHtml = frac == null ? "" : `<div class="cd-q-bar cd-q-bar-${tier}"><i style="transform:scaleX(${sx(barPct)})"></i></div>`;
        body += `<div class="cd-q-row${disabled ? " cd-q-row-dis" : ""}"><div class="cd-q-main"><span class="cd-q-lbl">${esc(title)}</span><span class="cd-q-right"><span class="${valCls}">${esc(pctTxt)}</span></span></div>${barHtml}${resetTxt ? `<div class="cd-q-sub">${esc(resetTxt)}</div>` : ""}</div>`;
      });
    });
    const hPct = headlineFrac == null ? null : Math.round(headlineFrac * 100);
    const hTier = headlineFrac == null ? "good" : headlineFrac < 0.1 ? "bad" : headlineFrac < 0.25 ? "warn" : "good";
    const meta =
      hPct == null
        ? ""
        : `<span>${hPct}%</span><span class="cd-minibar cd-tier-${hTier}"><i style="transform:scaleX(${sx(hPct > 0 ? Math.max(4, hPct) : 0)})"></i></span>`;
    return { meta, body };
  };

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
    const qSec = buildQuotaSection(info.quotaGroups, model);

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
        if (qSec) addSec("quota", T.quota, qSec.meta, qSec.body, "cd-sec-quota-bottom");
        parts.push(`<div class="cd-foot"><span>${esc(T.rawNote)}</span><button type="button" class="cd-lang-btn" data-cd-lang title="${esc(T.switchTitle)}">${esc(toggleBadge())}</button></div>`);
        return parts.join("");
      }
      parts.push(`<div class="cd-empty">${esc(res.state === "waiting" ? T.waiting : T.empty)}</div>`);
      if (qSec) addSec("quota", T.quota, qSec.meta, qSec.body, "cd-sec-quota-bottom");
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
    if (qSec) addSec("quota", T.quota, qSec.meta, qSec.body, "cd-sec-quota-bottom");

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

  const purgeStaleRails = (host, keep) => {
    host.querySelectorAll(":scope > .cd-rail").forEach((el) => {
      if (el === keep) return;
      if (el.hasAttribute("data-cd-gen")) {
        el.remove();
      } else if (el.getAttribute("data-cd-legacy-parked") !== "1") {
        el.setAttribute("data-cd-legacy-parked", "1");
        el.setAttribute("aria-hidden", "true");
      }
    });
  };

  const mountRail = (host) => {
    purgeStaleRails(host, null);
    const rail = document.createElement("aside");
    rail.className = "cd-rail";
    rail.setAttribute("data-cd-gen", String(_bus.gen || 1));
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
    if (window.__cdPatchGen && _bus.gen && window.__cdPatchGen !== _bus.gen) {
      state.rail.remove();
      return;
    }
    purgeStaleRails(host, state.rail);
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
    const quotaGroups = refreshQuotaIfNeeded(false);
    const resetMinBucket = Math.floor(Date.now() / 60000);
    const key = [cid, res.state, res.at || 0, model, live ? 1 : 0, ctxPct, lang, _quotaSig, resetMinBucket].join("|");
    if (key === state.key) return;
    const sk = [cid, model, live ? 1 : 0, lang, res.state, _quotaSig].join("|");
    const nowMs = performance.now();
    if (live && sk === state.sk && state.paintAt && nowMs - state.paintAt < 480) {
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
    const html = buildHtml({ res, model, live, officialCtxPct: ctxPct, quotaGroups });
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
      refreshQuotaIfNeeded(true);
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

  const toolbarCircleHtml = (pct) => {
    const r = 6;
    const circ = 2 * Math.PI * r;
    const clamped = Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : 0;
    const visFrac = clamped > 0 ? Math.max(0.06, clamped / 100) : 0;
    const offset = (circ * (1 - visFrac)).toFixed(2);
    return `<span class="cd-rail-ring-wrap"><svg class="cd-rail-ring-svg" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle class="cd-rail-ring-trk" cx="8" cy="8" r="${r}"/><circle class="cd-rail-ring-arc" cx="8" cy="8" r="${r}" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset}"/></svg></span>`;
  };
  const readActiveCtxPct = (bar) => {
    const pane = (bar && bar.closest && bar.closest('[data-testid="overview-panel-host"]')) || document;
    const direct = officialCtxPct(pane);
    if (Number.isFinite(direct)) return direct;
    const view = pane.querySelector('[data-testid="conversation-view"]');
    const cid = view ? (view.getAttribute("data-cascade-id") || "").toLowerCase() : "";
    if (cid) {
      if (!open) {
        const fastPct = readFoldedCtxPct(cid);
        if (Number.isFinite(fastPct)) return fastPct;
      }
      const parsed = getParsed(cid);
      if (parsed.state === "data" && Number.isFinite(parsed.data?.ctxPct)) return parsed.data.ctxPct;
    }
    return NaN;
  };
  const toolbarButtons = new Set();
  const updateToolbarButtons = () => {
    const active = open && !anyOverviewOpen();
    toolbarButtons.forEach((btn) => {
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.classList.toggle("cd-rail-btn-on", active);
      const bar = btn.closest && btn.closest('[data-testid="pane-titlebar-toolbar"]');
      const pct = readActiveCtxPct(bar);
      const tier = Number.isFinite(pct) ? (pct >= 90 ? "crit" : pct >= 75 ? "warn" : "ok") : "idle";
      if (btn.getAttribute("data-cd-ctx-tier") !== tier) btn.setAttribute("data-cd-ctx-tier", tier);
      const pctKey = Number.isFinite(pct) ? String(pct) : "na";
      if (btn.getAttribute("data-cd-ctx-pct") !== pctKey) {
        btn.setAttribute("data-cd-ctx-pct", pctKey);
        btn.innerHTML = toolbarCircleHtml(pct);
      }
      const tip = Number.isFinite(pct) ? `${T.context} ${pct}% · ${T.toggle}` : T.toggle;
      if (btn.getAttribute("aria-label") !== tip) {
        btn.setAttribute("aria-label", tip);
        btn.setAttribute("title", tip);
      }
    });
  };
  const ensureToolbarButtons = () => {
    document.querySelectorAll('[data-testid="pane-titlebar-toolbar"]').forEach((bar) => {
      const ref = bar.querySelector('[data-testid="toggle-overview-panel"]') || bar.querySelector("button:not(.cd-rail-btn)");
      const group = (ref && ref.parentElement) || bar.firstElementChild || bar;
      const existing = bar.querySelector(".cd-rail-btn");
      if (existing) {
        if (existing.parentElement !== group) {
          if (ref && ref.parentElement === group) group.insertBefore(existing, ref);
          else group.appendChild(existing);
        }
        return;
      }
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = (ref ? ref.className : "agy-button agy-button-icon-lg inline-flex items-center") + " cd-rail-btn";
      btn.setAttribute("aria-label", T.toggle);
      btn.setAttribute("title", T.toggle);
      btn.setAttribute("data-no-drag", "");
      btn.setAttribute("data-ag-no-i18n", "1");
      btn.innerHTML = toolbarCircleHtml(NaN);
      btn.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        toggleRailOpen(btn);
      });
      if (ref && ref.parentElement === group) group.insertBefore(btn, ref);
      else group.appendChild(btn);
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
    parseCache.clear();
    fastPctCache.clear();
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
  const contentState = new WeakMap();
  const contentObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const content = entry.target;
      const meta = contentState.get(content);
      if (!meta) continue;
      const { vp, view } = meta;
      if (!vp.isConnected || !view.isConnected) continue;
      const box = entry.borderBoxSize && entry.borderBoxSize[0];
      const newH = Math.round(box ? box.blockSize : content.offsetHeight);
      const prevH = meta.h;
      meta.h = newH;
      if (prevH <= 0 || newH === prevH) continue;
      const dh = newH - prevH;
      const prevScrollH = vp.scrollHeight - dh;
      const prevDist = prevScrollH - vp.scrollTop - vp.clientHeight;
      const now = performance.now();
      const freshSwitch = now - meta.enteredAt < 950;
      if (prevDist <= 36 || (freshSwitch && prevDist <= Math.max(96, Math.abs(dh) + 48))) {
        const targetTop = Math.max(0, vp.scrollHeight - vp.clientHeight);
        const oldTop = vp.scrollTop;
        if (Math.abs(oldTop - targetTop) > 0.5) {
          vp.scrollTop = targetTop;
          if (targetTop > oldTop) {
            view._cdAutoScrollDelta = Math.round(targetTop - oldTop);
            view._cdAutoScrollAt = now;
          }
        }
      }
    }
  });

  let compTaggedThisTurn = false;
  const markCompTagged = () => {
    if (compTaggedThisTurn) return;
    compTaggedThisTurn = true;
    queueMicrotask(() => {
      compTaggedThisTurn = false;
    });
  };

  const tagComposers = () => {
    markCompTagged();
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
        if (ch === footer || ch.hasAttribute("data-ag-plugin-ui")) continue;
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
      for (let i = 0; i < editorWrap.children.length; i++) {
        const ec = editorWrap.children[i];
        if (ec.hasAttribute("data-ag-plugin-ui")) continue;
        if (ec.querySelector('[data-lexical-editor="true"]')) {
          if (ec.getAttribute("data-cd-comp-lex") !== "1") ec.setAttribute("data-cd-comp-lex", "1");
          if (ec.hasAttribute("data-cd-comp-att")) ec.removeAttribute("data-cd-comp-att");
        } else if (!ec.classList || (!ec.classList.contains("absolute") && !ec.classList.contains("pointer-events-none"))) {
          attWraps.push(ec);
        }
      }
      for (const att of attWraps) {
        if (att.getAttribute("data-cd-comp-att") !== "1") att.setAttribute("data-cd-comp-att", "1");
      }
      if (leftGrp.getAttribute("data-cd-comp-flat") !== "1") leftGrp.setAttribute("data-cd-comp-flat", "1");
      if (rightGrp.getAttribute("data-cd-comp-flat") !== "1") rightGrp.setAttribute("data-cd-comp-flat", "1");
      if (addBtn.getAttribute("data-cd-comp-add") !== "1") addBtn.setAttribute("data-cd-comp-add", "1");
      if (modelWrap.getAttribute("data-cd-comp-model") !== "1") modelWrap.setAttribute("data-cd-comp-model", "1");
      if (actionsWrap.getAttribute("data-cd-comp-actions") !== "1") actionsWrap.setAttribute("data-cd-comp-actions", "1");
      const hasPerm = !!shell.querySelector('[data-testid="permissions-selector-trigger"]');
      const hasCtx = !!shell.querySelector('[data-testid="context-usage-indicator"]');
      const permVal = hasPerm ? "1" : "0";
      const ctxVal = hasCtx ? "1" : "0";
      if (card.getAttribute("data-cd-comp-perm") !== permVal) card.setAttribute("data-cd-comp-perm", permVal);
      if (card.getAttribute("data-cd-comp-ctx") !== ctxVal) card.setAttribute("data-cd-comp-ctx", ctxVal);
      const trig = modelWrap.getAttribute("data-testid") === "model-selector-trigger"
        ? modelWrap
        : modelWrap.querySelector('[data-testid="model-selector-trigger"]');
      syncModelIconFallback(trig);
      const lexEl = editorWrap.querySelector('[data-lexical-editor="true"]');
      if (lexEl) patchLexicalComposer(lexEl);
      syncPasteDocStrip(card, lexEl, actionsWrap, attWraps);
    });
  };

  const patchedEditors = new Map();
  const SIMPLE_REC_RE = /^\(\{editorState:[A-Za-z0-9_$]+\}\)=>\{[A-Za-z0-9_$]+=[A-Za-z0-9_$]+\([A-Za-z0-9_$]+\);[A-Za-z0-9_$]+\([A-Za-z0-9_$]+\)\}$/;

  const isSelOnlyUpdate = (arg) =>
    !!(arg && arg.dirtyElements && arg.dirtyLeaves && arg.dirtyElements.size === 0 && arg.dirtyLeaves.size === 0);

  const restorePatchedUpd = (st) => {
    st.flushAll && st.flushAll();
    if (st.lexEl && st.onFocusOut) st.lexEl.removeEventListener("focusout", st.onFocusOut);
    if (st.lexEl && st.onInputSync) st.lexEl.removeEventListener("input", st.onInputSync);
    if (st.isMap) {
      delete st.upd.set;
      delete st.upd.get;
      delete st.upd.delete;
      const entries = Array.from(st.upd.entries());
      st.upd.clear();
      for (let i = 0; i < entries.length; i++) {
        const orig = st.wrapToOrig.get(entries[i][0]) || entries[i][0];
        st.origSet.call(st.upd, orig, entries[i][1]);
      }
    } else {
      delete st.upd.add;
      delete st.upd.delete;
      const items = Array.from(st.upd);
      st.upd.clear();
      for (let i = 0; i < items.length; i++) {
        const orig = st.wrapToOrig.get(items[i]) || items[i];
        st.origAdd.call(st.upd, orig);
      }
    }
    st.origToWrap.clear();
    st.wrapToOrig.clear();
  };

  const patchLexicalComposer = (lexEl) => {
    const ed = lexEl && lexEl.__lexicalEditor;
    const upd = ed && ed._listeners && ed._listeners.update;
    const isMap = upd instanceof Map;
    const isSet = !isMap && upd instanceof Set;
    if (!ed || (!isMap && !isSet)) return;
    const existing = patchedEditors.get(ed);
    if (existing) {
      existing.lexEl = lexEl;
      return;
    }
    const origAdd = Set.prototype.add;
    const origSet = Map.prototype.set;
    const origGet = Map.prototype.get;
    const origDelete = isMap ? Map.prototype.delete : Set.prototype.delete;
    const origToWrap = new Map();
    const wrapToOrig = new Map();
    const flushes = [];
    const state = { lexEl, upd, isMap, origAdd, origSet, origGet, origDelete, origToWrap, wrapToOrig, flushes, onFocusOut: null };

    const wrapFn = (fn) => {
      if (typeof fn !== "function") return fn;
      if (wrapToOrig.has(fn)) return fn;
      if (origToWrap.has(fn)) return origToWrap.get(fn);
      let src = "";
      try {
        src = Function.prototype.toString.call(fn);
      } catch {
        return fn;
      }
      let wrapped = fn;
      if (src.includes("input-draft-sync")) {
        let timer = 0;
        let pendingArg = null;
        const flush = () => {
          if (!timer) return;
          window.clearTimeout(timer);
          timer = 0;
          const a = pendingArg;
          pendingArg = null;
          if (a) {
            try {
              fn(a);
            } catch {}
          }
        };
        flushes.push(flush);
        wrapped = (arg) => {
          if (isSelOnlyUpdate(arg)) return;
          if (timer) {
            window.clearTimeout(timer);
            timer = 0;
            pendingArg = null;
          }
          const len = (state.lexEl.textContent || "").length;
          if (len < 2400) return fn(arg);
          pendingArg = arg;
          timer = window.setTimeout(flush, 700);
        };
      } else if (src.includes("history-merge")) {
        wrapped = (arg) => {
          if (isSelOnlyUpdate(arg) && (state.lexEl.textContent || "").length >= 400) return;
          return fn(arg);
        };
      } else if (src.includes("wBd(") || SIMPLE_REC_RE.test(src)) {
        let timer = 0;
        let pendingArg = null;
        const flushRec = () => {
          if (!timer) return;
          window.clearTimeout(timer);
          timer = 0;
          const a = pendingArg;
          pendingArg = null;
          if (a) {
            try {
              fn(a);
            } catch {}
          }
        };
        flushes.push(flushRec);
        wrapped = (arg) => {
          if (isSelOnlyUpdate(arg)) return;
          if (timer) {
            window.clearTimeout(timer);
            timer = 0;
            pendingArg = null;
          }
          const el = state.lexEl;
          const len = (el.textContent || "").length;
          if (len < 600 || el.querySelector('[data-lexical-decorator="true"]')) return fn(arg);
          pendingArg = arg;
          timer = window.setTimeout(flushRec, 600);
        };
      }
      if (wrapped !== fn) {
        origToWrap.set(fn, wrapped);
        wrapToOrig.set(wrapped, fn);
      }
      return wrapped;
    };

    if (isMap) {
      const entries = Array.from(upd.entries());
      upd.clear();
      for (let i = 0; i < entries.length; i++) {
        origSet.call(upd, wrapFn(entries[i][0]), entries[i][1]);
      }
      upd.set = function (fn, val) {
        return origSet.call(this, wrapFn(fn), val);
      };
      upd.get = function (fn) {
        const key = origToWrap.get(fn) || fn;
        return origGet.call(this, key);
      };
      upd.delete = function (fn) {
        if (origToWrap.has(fn)) {
          const w = origToWrap.get(fn);
          origToWrap.delete(fn);
          wrapToOrig.delete(w);
          return origDelete.call(this, w);
        }
        if (wrapToOrig.has(fn)) {
          const o = wrapToOrig.get(fn);
          origToWrap.delete(o);
          wrapToOrig.delete(fn);
        }
        return origDelete.call(this, fn);
      };
    } else {
      const current = Array.from(upd);
      upd.clear();
      for (let i = 0; i < current.length; i++) {
        origAdd.call(upd, wrapFn(current[i]));
      }
      upd.add = function (fn) {
        return origAdd.call(this, wrapFn(fn));
      };
      upd.delete = function (fn) {
        if (origToWrap.has(fn)) {
          const w = origToWrap.get(fn);
          origToWrap.delete(fn);
          wrapToOrig.delete(w);
          return origDelete.call(this, w);
        }
        if (wrapToOrig.has(fn)) {
          const o = wrapToOrig.get(fn);
          origToWrap.delete(o);
          wrapToOrig.delete(fn);
        }
        return origDelete.call(this, fn);
      };
    }
    const flushAll = () => {
      for (let i = 0; i < flushes.length; i++) flushes[i]();
    };
    state.flushAll = flushAll;
    state.onFocusOut = () => flushAll();
    state.onInputSync = () => {
      const card = state.lexEl && state.lexEl.closest && state.lexEl.closest(".surface-composer-card");
      if (card && card.getAttribute("data-cd-has-paste-docs") === "1") {
        requestAnimationFrame(() => {
          if (card.isConnected) syncPasteDocStrip(card, state.lexEl);
        });
      }
    };
    lexEl.addEventListener("focusout", state.onFocusOut, { passive: true });
    lexEl.addEventListener("input", state.onInputSync, { passive: true });
    patchedEditors.set(ed, state);
  };

  const flushAllPatchedEditors = () => {
    for (const [ed, st] of patchedEditors) {
      st.flushAll && st.flushAll();
      if (!st.lexEl || !st.lexEl.isConnected) {
        restorePatchedUpd(st);
        patchedEditors.delete(ed);
      }
    }
  };

  const TXT_CHAR_THRESHOLD = 1200;
  const TXT_LINE_THRESHOLD = 28;
  const TXT_DOC_LABELS = {
    en: {
      untitled: "pasted-text.txt",
      meta: "TXT · {lines} lines · {size}",
      tileLines: "{lines}L",
      removeDoc: "Remove pasted document",
      restoreEdit: "Edit in input",
      closePreview: "Close",
      expand: "Expand",
      collapse: "Collapse",
      copy: "Copy",
      copied: "Copied",
      download: "Download .txt"
    },
    "zh-CN": {
      untitled: "长文本内容.txt",
      meta: "TXT · {lines} 行 · {size}",
      tileLines: "{lines} 行",
      removeDoc: "移除粘贴文档",
      restoreEdit: "放回输入框编辑",
      closePreview: "关闭",
      expand: "展开全文",
      collapse: "收起",
      copy: "复制",
      copied: "已复制",
      download: "下载 .txt"
    },
    "zh-TW": {
      untitled: "長文字內容.txt",
      meta: "TXT · {lines} 行 · {size}",
      tileLines: "{lines} 行",
      removeDoc: "移除貼上文件",
      restoreEdit: "放回輸入框編輯",
      closePreview: "關閉",
      expand: "展開全文",
      collapse: "收起",
      copy: "複製",
      copied: "已複製",
      download: "下載 .txt"
    },
    ja: {
      untitled: "長文テキスト.txt",
      meta: "TXT · {lines} 行 · {size}",
      tileLines: "{lines} 行",
      removeDoc: "貼り付けテキストを削除",
      restoreEdit: "入力欄に戻して編集",
      closePreview: "閉じる",
      expand: "全文を表示",
      collapse: "折りたたむ",
      copy: "コピー",
      copied: "コピー済み",
      download: ".txt を保存"
    },
    ko: {
      untitled: "장문-텍스트.txt",
      meta: "TXT · {lines}줄 · {size}",
      tileLines: "{lines}줄",
      removeDoc: "붙여넣은 문서 제거",
      restoreEdit: "입력창에서 편집",
      closePreview: "닫기",
      expand: "전문 펼치기",
      collapse: "접기",
      copy: "복사",
      copied: "복사됨",
      download: ".txt 다운로드"
    }
  };

  const getTxtLocale = () => {
    try {
      const saved = localStorage.getItem("cd.rail.lang");
      if (saved) {
        const norm = _bus.normLocale ? _bus.normLocale(saved) : saved === "zh" ? "zh-CN" : saved;
        if (TXT_DOC_LABELS[norm]) return norm;
      }
    } catch {}
    const host = _bus.getLocale ? _bus.getLocale() : "en";
    return TXT_DOC_LABELS[host] ? host : "en";
  };

  const getTxtCopy = () => TXT_DOC_LABELS[getTxtLocale()] || TXT_DOC_LABELS.en;

  const escHtml = (v) =>
    String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  const countLinesFast = (s) => {
    let n = 1;
    for (let i = 0; i < s.length; i++) {
      if (s.charCodeAt(i) === 10) n++;
    }
    return n;
  };

  const formatBytes = (bytes) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / 1048576).toFixed(2) + " MB";
  };

  const deriveTxtFileName = (raw, fallback) => {
    const lines = raw.split(/\r?\n/);
    for (let i = 0; i < Math.min(lines.length, 20); i++) {
      const cleaned = lines[i]
        .replace(/^[#>*\-\s`~]+/, "")
        .replace(/[\\/:*?"<>|\x00-\x1f]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (cleaned && /[\p{L}\p{N}]/u.test(cleaned)) {
        const chars = Array.from(cleaned);
        const stem = chars.length > 26 ? chars.slice(0, 26).join("").trim() + "…" : cleaned;
        return /\.(?:txt|log|md|json|csv|ya?ml|xml|ini|conf|sql|py|js|ts|sh|ps1)$/i.test(stem) ? stem : stem + ".txt";
      }
    }
    return fallback;
  };

  const buildPreviewSnippet = (raw) => {
    const lines = raw.split(/\r?\n/);
    const picked = [];
    for (let i = 0; i < lines.length && picked.length < 3; i++) {
      const t = lines[i].trim();
      if (t) picked.push(t);
    }
    return picked.join("  ").slice(0, 180);
  };

  const TXT_SVG_FILE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h6"/></svg>';
  const TXT_SVG_EXPAND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/></svg>';
  const TXT_SVG_COLLAPSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 20 5-5 5 5"/><path d="m7 4 5 5 5-5"/></svg>';
  const TXT_SVG_COPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
  const TXT_SVG_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  const TXT_SVG_DL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></svg>';
  const TXT_SVG_CLOSE = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
  const TXT_SVG_SEND = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 12.5v-9"/><path d="M4.25 7.25 8 3.5l3.75 3.75"/></svg>';
  const TXT_SVG_EDIT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';

  const pastedDocsByScope = new Map();
  const fallbackCardIds = new WeakMap();
  let nextPasteDocSeq = 1;
  let internalBypassPaste = false;
  let activePreviewModal = null;

  const getComposerScopeKey = (card) => {
    const view = card && card.closest && card.closest('[data-testid="conversation-view"]');
    if (view) {
      const cid = (view.getAttribute("data-cascade-id") || "").trim();
      if (cid) return "conv:" + cid;
    }
    if (document.body && document.body.getAttribute("data-cd-page") === "home") return "home";
    let fid = fallbackCardIds.get(card);
    if (!fid) {
      fid = "card:" + nextPasteDocSeq++;
      if (card) fallbackCardIds.set(card, fid);
    }
    return fid;
  };

  const getScopeDocs = (card) => pastedDocsByScope.get(getComposerScopeKey(card)) || [];

  const buildTileSnippet = (raw) => {
    const lines = raw.split(/\r?\n/);
    const out = [];
    for (let i = 0; i < lines.length && out.length < 4; i++) {
      const cleaned = lines[i].replace(/^[#>*\-\s`~]+/, "").replace(/\s+/g, " ").trim();
      if (cleaned) out.push(cleaned);
    }
    return (out.join(" ") || raw.replace(/\s+/g, " ").trim()).slice(0, 120);
  };

  const closePastePreview = () => {
    if (activePreviewModal) {
      activePreviewModal.remove();
      activePreviewModal = null;
    }
  };

  const insertPlainTextIntoLexical = (lexEl, textToInsert, prepend) => {
    const ed = lexEl && lexEl.__lexicalEditor;
    if (ed && typeof ed.update === "function" && ed._nodes && typeof ed._nodes.get === "function") {
      const pEntry = ed._nodes.get("paragraph");
      const tEntry = ed._nodes.get("text");
      if (pEntry && pEntry.klass && tEntry && tEntry.klass) {
        let ok = false;
        try {
          ed.update(
            () => {
              const st = ed._pendingEditorState || ed._editorState;
              const root = st && st._nodeMap && st._nodeMap.get("root");
              const wRoot = root && typeof root.getWritable === "function" ? root.getWritable() : root;
              if (!wRoot) return;
              const curTxt = typeof wRoot.getTextContent === "function" ? wRoot.getTextContent() : lexEl.textContent || "";
              const hasExisting = /\S/.test(curTxt) || !!lexEl.querySelector('[data-lexical-decorator="true"]');
              const pNode = new pEntry.klass();
              const payload = prepend && hasExisting ? textToInsert + "\n" : !prepend && hasExisting ? "\n" + textToInsert : textToInsert;
              const tNode = new tEntry.klass(payload);
              pNode.append(tNode);
              if (!hasExisting) {
                if (typeof wRoot.clear === "function") wRoot.clear();
                wRoot.append(pNode);
              } else if (prepend) {
                const first = typeof wRoot.getFirstChild === "function" ? wRoot.getFirstChild() : null;
                if (first && typeof first.insertBefore === "function") first.insertBefore(pNode);
                else wRoot.append(pNode);
              } else {
                wRoot.append(pNode);
              }
              ok = true;
            },
            { discrete: true, tag: "skip-dom-selection" }
          );
        } catch {}
        if (ok) return true;
      }
    }
    if (ed && ed._commands instanceof Map) {
      let moveStartCmd = null;
      let insertCmd = null;
      for (const [cmd] of ed._commands.entries()) {
        if (cmd && cmd.type === "MOVE_TO_START") moveStartCmd = cmd;
        if (cmd && cmd.type === "CONTROLLED_TEXT_INSERTION_COMMAND") insertCmd = cmd;
      }
      if (insertCmd) {
        const hasExisting = /\S/.test(lexEl.textContent || "");
        if (prepend && hasExisting && moveStartCmd) {
          try {
            ed.dispatchCommand(moveStartCmd, new KeyboardEvent("keydown", { key: "Home" }));
          } catch {}
        }
        try {
          ed.dispatchCommand(insertCmd, prepend && hasExisting ? textToInsert + "\n\n" : !prepend && hasExisting ? "\n\n" + textToInsert : textToInsert);
          return true;
        } catch {}
      }
    }
    if (lexEl) {
      internalBypassPaste = true;
      try {
        const dt = new DataTransfer();
        const cur = lexEl.textContent || "";
        const merged = prepend && /\S/.test(cur) ? textToInsert + "\n\n" + cur : !prepend && /\S/.test(cur) ? cur + "\n\n" + textToInsert : textToInsert;
        dt.setData("text/plain", merged);
        const pasted = !lexEl.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
        if (!pasted) {
          lexEl.textContent = merged;
          lexEl.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertFromPaste", data: merged }));
        }
        return true;
      } catch {} finally {
        internalBypassPaste = false;
      }
    }
    return false;
  };

  const syncPasteDocStrip = (card, lexElArg, actionsWrapArg, attWrapsArg) => {
    if (!card) return;
    const lexEl = lexElArg || card.querySelector('[data-lexical-editor="true"]');
    const actionsWrap = actionsWrapArg || card.querySelector('[data-cd-comp-actions="1"]');
    const docs = getScopeDocs(card);
    const copy = getTxtCopy();
    let strip = card.querySelector(".cd-paste-doc-strip");

    if (!docs.length) {
      if (strip) strip.remove();
      if (card.hasAttribute("data-cd-has-paste-docs")) card.removeAttribute("data-cd-has-paste-docs");
      const qBtn = actionsWrap && actionsWrap.querySelector(".cd-paste-queue-send-btn");
      if (qBtn) qBtn.remove();
      const sendBtn = card.querySelector('[data-testid="send-button"][data-cd-paste-ready="1"]');
      if (sendBtn) {
        sendBtn.removeAttribute("data-cd-paste-ready");
        const editorEmpty = !lexEl || !/\S/.test(lexEl.textContent || "");
        const hasNativeAtt = !!card.querySelector('[data-testid="input-attachment"]');
        if (editorEmpty && !hasNativeAtt) sendBtn.disabled = true;
      }
      return;
    }

    if (card.getAttribute("data-cd-has-paste-docs") !== "1") card.setAttribute("data-cd-has-paste-docs", "1");
    let nativeAttHost = null;
    if (attWrapsArg && attWrapsArg.length) {
      nativeAttHost = attWrapsArg[0];
    } else {
      nativeAttHost = card.querySelector('[data-cd-comp-att="1"]');
    }
    const desiredParent = nativeAttHost && nativeAttHost.isConnected ? nativeAttHost : card;

    if (!strip) {
      strip = document.createElement("div");
      strip.className = "cd-paste-doc-strip";
      strip.setAttribute("data-ag-plugin-ui", "1");
      strip.setAttribute("data-ag-no-i18n", "1");
    }
    if (strip.parentElement !== desiredParent) {
      desiredParent.appendChild(strip);
    }

    const sig = getTxtLocale() + "|" + docs.map((d) => d.id + ":" + d.lines).join(",");
    if (strip.getAttribute("data-cd-sig") !== sig) {
      strip.setAttribute("data-cd-sig", sig);
      let html = "";
      for (let i = 0; i < docs.length; i++) {
        const d = docs[i];
        const lineBadge = copy.tileLines.replace("{lines}", d.lines.toLocaleString());
        const tip = d.fileName + " (" + formatTxtMeta(copy, d.lines, d.sizeStr) + ")";
        html +=
          '<div class="cd-paste-doc-tile" role="button" tabindex="0" data-cd-paste-id="' + escHtml(d.id) + '" title="' + escHtml(tip) + '">' +
            '<div class="cd-paste-tile-top">' +
              '<span class="cd-paste-tile-badge">TXT</span>' +
              '<span class="cd-paste-tile-lines">' + escHtml(lineBadge) + "</span>" +
            "</div>" +
            '<div class="cd-paste-tile-body"><span>' + escHtml(d.snippet) + "</span></div>" +
            '<button type="button" class="cd-paste-tile-rm" data-cd-paste-rm="' + escHtml(d.id) + '" aria-label="' + escHtml(copy.removeDoc) + '" title="' + escHtml(copy.removeDoc) + '">' +
              TXT_SVG_CLOSE +
            "</button>" +
          "</div>";
      }
      strip.innerHTML = html;
    }

    const sendBtn = card.querySelector('[data-testid="send-button"]');
    const isBusy = !!card.querySelector('[data-testid="send-button-loading"], [data-testid="send-button-pending"]');
    if (sendBtn && !isBusy) {
      if (sendBtn.disabled || sendBtn.getAttribute("aria-disabled") === "true") {
        sendBtn.disabled = false;
        sendBtn.removeAttribute("aria-disabled");
        sendBtn.setAttribute("data-cd-paste-ready", "1");
      }
    }
    if (actionsWrap) {
      const cancelBtn = actionsWrap.querySelector('[data-testid="input-cancel-button"]');
      let qBtn = actionsWrap.querySelector(".cd-paste-queue-send-btn");
      if (!sendBtn && cancelBtn && !isBusy) {
        if (!qBtn) {
          qBtn = document.createElement("button");
          qBtn.type = "button";
          qBtn.className = "cd-paste-queue-send-btn";
          qBtn.setAttribute("data-ag-plugin-ui", "1");
          qBtn.setAttribute("data-cd-paste-qsend", "1");
          qBtn.innerHTML = TXT_SVG_SEND;
          actionsWrap.insertBefore(qBtn, cancelBtn);
        }
      } else if (qBtn) {
        qBtn.remove();
      }
    }
  };

  const commitPastedDocsToEditor = (card, lexEl) => {
    const key = getComposerScopeKey(card);
    const docs = pastedDocsByScope.get(key);
    if (!docs || !docs.length || !lexEl) return false;
    const mergedText = docs.map((d) => d.rawText).join("\n\n");
    pastedDocsByScope.delete(key);
    closePastePreview();
    syncPasteDocStrip(card, lexEl);
    return insertPlainTextIntoLexical(lexEl, mergedText, true);
  };

  const openPastePreviewModal = (card, docItem) => {
    closePastePreview();
    const copy = getTxtCopy();
    const backdrop = document.createElement("div");
    backdrop.className = "cd-paste-preview-backdrop";
    backdrop.setAttribute("data-ag-plugin-ui", "1");
    backdrop.setAttribute("data-ag-no-i18n", "1");
    backdrop.innerHTML =
      '<div class="cd-paste-preview-dialog" role="dialog" aria-modal="true">' +
        '<div class="cd-paste-preview-hd">' +
          '<div class="cd-txt-doc-head" style="min-width:0;flex:1;">' +
            '<span class="cd-txt-doc-icon">' + TXT_SVG_FILE + "</span>" +
            '<div class="cd-txt-doc-info">' +
              '<div class="cd-txt-doc-name">' + escHtml(docItem.fileName) + "</div>" +
              '<div class="cd-txt-doc-meta">' + escHtml(formatTxtMeta(copy, docItem.lines, docItem.sizeStr)) + "</div>" +
            "</div>" +
          "</div>" +
          '<button type="button" class="cd-txt-doc-btn" data-cd-pv-act="close">' + TXT_SVG_CLOSE + "<span>" + escHtml(copy.closePreview) + "</span></button>" +
        "</div>" +
        '<pre class="cd-paste-preview-body">' + escHtml(docItem.rawText) + "</pre>" +
        '<div class="cd-paste-preview-ft">' +
          '<button type="button" class="cd-txt-doc-btn" data-cd-pv-act="edit">' + TXT_SVG_EDIT + "<span>" + escHtml(copy.restoreEdit) + "</span></button>" +
          '<button type="button" class="cd-txt-doc-btn" data-cd-pv-act="copy">' + TXT_SVG_COPY + "<span>" + escHtml(copy.copy) + "</span></button>" +
          '<button type="button" class="cd-txt-doc-btn" data-cd-pv-act="download">' + TXT_SVG_DL + "<span>" + escHtml(copy.download) + "</span></button>" +
        "</div>" +
      "</div>";
    backdrop.addEventListener("click", (ev) => {
      if (ev.target === backdrop) {
        closePastePreview();
        return;
      }
      const actBtn = ev.target && ev.target.closest && ev.target.closest("[data-cd-pv-act]");
      if (!actBtn) return;
      ev.preventDefault();
      ev.stopPropagation();
      const act = actBtn.getAttribute("data-cd-pv-act");
      if (act === "close") {
        closePastePreview();
        return;
      }
      if (act === "copy") {
        const curCopy = getTxtCopy();
        writeClipboardText(docItem.rawText).then(() => {
          actBtn.setAttribute("data-cd-copied", "1");
          actBtn.innerHTML = TXT_SVG_CHECK + "<span>" + escHtml(curCopy.copied) + "</span>";
        });
        return;
      }
      if (act === "download") {
        const safeName = /\.txt$/i.test(docItem.fileName) ? docItem.fileName : docItem.fileName + ".txt";
        const blob = new Blob([docItem.rawText], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = safeName;
        a.style.display = "none";
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
        return;
      }
      if (act === "edit") {
        const key = getComposerScopeKey(card);
        const list = pastedDocsByScope.get(key) || [];
        const next = list.filter((x) => x.id !== docItem.id);
        if (next.length) pastedDocsByScope.set(key, next);
        else pastedDocsByScope.delete(key);
        closePastePreview();
        const lexEl = card && card.querySelector('[data-lexical-editor="true"]');
        syncPasteDocStrip(card, lexEl);
        if (lexEl) {
          insertPlainTextIntoLexical(lexEl, docItem.rawText, false);
          lexEl.focus();
        }
      }
    });
    document.body.appendChild(backdrop);
    activePreviewModal = backdrop;
  };

  const onComposerPasteCapture = (ev) => {
    if (internalBypassPaste) return;
    const lexEl = ev.target && ev.target.closest && ev.target.closest('.surface-composer-card [data-lexical-editor="true"]');
    if (!lexEl) return;
    const card = lexEl.closest(".surface-composer-card");
    const dt = ev.clipboardData;
    if (!card || !dt) return;
    const raw = dt.getData("text/plain") || "";
    const charLen = raw.length;
    const lines = charLen >= TXT_CHAR_THRESHOLD ? countLinesFast(raw) : charLen > 120 ? countLinesFast(raw) : 1;
    const isLargeText = charLen >= TXT_CHAR_THRESHOLD || lines >= TXT_LINE_THRESHOLD;
    if (!isLargeText) return;
    if (!raw.trim()) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
    const cleanText = raw.replace(/\r\n?/g, "\n");
    const cleanLines = countLinesFast(cleanText);
    const copy = getTxtCopy();
    const bytes = utf8Encoder ? utf8Encoder.encode(cleanText).length : cleanText.length;
    const docItem = {
      id: "pdoc-" + Date.now().toString(36) + "-" + nextPasteDocSeq++,
      rawText: cleanText,
      lines: cleanLines,
      sizeStr: formatBytes(bytes),
      fileName: deriveTxtFileName(cleanText, copy.untitled),
      snippet: buildTileSnippet(cleanText)
    };
    const key = getComposerScopeKey(card);
    const list = pastedDocsByScope.get(key) || [];
    list.push(docItem);
    pastedDocsByScope.set(key, list);
    syncPasteDocStrip(card, lexEl);
  };

  const isTypeaheadMenuOpen = (lexEl) => {
    if (lexEl && lexEl.hasAttribute("aria-controls")) return true;
    const lb = document.querySelector('[data-chat-mention-menu], [role="listbox"]:not(:empty):not([data-base-ui-inert])');
    return !!(lb && lb.offsetWidth > 0);
  };

  const onPasteDocKeyDownCapture = (ev) => {
    if (ev.key === "Escape" && activePreviewModal) {
      ev.preventDefault();
      ev.stopPropagation();
      closePastePreview();
      return;
    }
    if (ev.key !== "Enter" || ev.isComposing || ev.altKey) return;
    if (ev.shiftKey && !ev.ctrlKey && !ev.metaKey) return;
    const lexEl = ev.target && ev.target.closest && ev.target.closest('.surface-composer-card [data-lexical-editor="true"]');
    if (!lexEl || isTypeaheadMenuOpen(lexEl)) return;
    const card = lexEl.closest(".surface-composer-card");
    if (!card || !getScopeDocs(card).length) return;
    commitPastedDocsToEditor(card, lexEl);
  };

  const onPasteDocClickCapture = (ev) => {
    const t = ev.target;
    if (!t || !t.closest) return;
    const rmBtn = t.closest(".cd-paste-tile-rm[data-cd-paste-rm]");
    if (rmBtn) {
      ev.preventDefault();
      ev.stopPropagation();
      const card = rmBtn.closest(".surface-composer-card");
      if (!card) return;
      const id = rmBtn.getAttribute("data-cd-paste-rm");
      const key = getComposerScopeKey(card);
      const next = (pastedDocsByScope.get(key) || []).filter((d) => d.id !== id);
      if (next.length) pastedDocsByScope.set(key, next);
      else pastedDocsByScope.delete(key);
      syncPasteDocStrip(card);
      return;
    }
    const tile = t.closest(".cd-paste-doc-tile[data-cd-paste-id]");
    if (tile) {
      ev.preventDefault();
      ev.stopPropagation();
      const card = tile.closest(".surface-composer-card");
      if (!card) return;
      const id = tile.getAttribute("data-cd-paste-id");
      const docItem = getScopeDocs(card).find((d) => d.id === id);
      if (docItem) openPastePreviewModal(card, docItem);
      return;
    }
    const qSendBtn = t.closest(".cd-paste-queue-send-btn[data-cd-paste-qsend]");
    if (qSendBtn) {
      ev.preventDefault();
      ev.stopPropagation();
      const card = qSendBtn.closest(".surface-composer-card");
      const lexEl = card && card.querySelector('[data-lexical-editor="true"]');
      if (!card || !lexEl || !getScopeDocs(card).length) return;
      commitPastedDocsToEditor(card, lexEl);
      lexEl.focus();
      const ed = lexEl.__lexicalEditor;
      let dispatched = false;
      if (ed && ed._commands instanceof Map) {
        for (const [cmd] of ed._commands.entries()) {
          if (cmd && cmd.type === "KEY_ENTER_COMMAND") {
            dispatched = ed.dispatchCommand(cmd, new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
            break;
          }
        }
      }
      if (!dispatched) {
        lexEl.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true }));
      }
      return;
    }
    const sendBtn = t.closest('[data-testid="send-button"]');
    if (sendBtn && !sendBtn.disabled) {
      const card = sendBtn.closest(".surface-composer-card");
      const lexEl = card && card.querySelector('[data-lexical-editor="true"]');
      if (card && lexEl && getScopeDocs(card).length > 0) {
        commitPastedDocsToEditor(card, lexEl);
      }
    }
  };

  const seenTxtContents = new WeakMap();
  const utf8Encoder = typeof TextEncoder !== "undefined" ? new TextEncoder() : null;

  const formatTxtMeta = (copy, lines, sizeStr) =>
    copy.meta.replace("{lines}", lines.toLocaleString()).replace("{size}", sizeStr);

  const upgradeLargeUserMessages = (root) => {
    const scope = root || document;
    const nodes = scope.querySelectorAll('[data-testid="conversation-view"] [data-testid="user-message-content"]');
    if (!nodes.length) return;
    const copy = getTxtCopy();
    for (let i = 0; i < nodes.length; i++) {
      const contentEl = nodes[i];
      const host = contentEl.parentElement;
      if (!host) continue;
      const fc = contentEl.firstChild;
      const lc = contentEl.lastChild;
      const cnt = contentEl.childNodes.length;
      const fLen = fc && fc.nodeType === 3 ? fc.length : -1;
      const lLen = lc && lc.nodeType === 3 ? lc.length : -1;
      const prevSig = seenTxtContents.get(contentEl);
      if (
        prevSig &&
        prevSig.fc === fc &&
        prevSig.lc === lc &&
        prevSig.cnt === cnt &&
        prevSig.fLen === fLen &&
        prevSig.lLen === lLen &&
        (!prevSig.upgraded || host.querySelector(":scope > .cd-txt-doc-card"))
      ) {
        continue;
      }
      const raw = contentEl.textContent || "";
      const charLen = raw.length;
      const lines = charLen >= TXT_CHAR_THRESHOLD ? countLinesFast(raw) : charLen > 120 ? countLinesFast(raw) : 1;
      const shouldUpgrade = charLen >= TXT_CHAR_THRESHOLD || lines >= TXT_LINE_THRESHOLD;
      seenTxtContents.set(contentEl, { fc, lc, cnt, fLen, lLen, upgraded: shouldUpgrade });
      if (!shouldUpgrade) continue;
      const bytes = utf8Encoder ? utf8Encoder.encode(raw).length : charLen;
      const sizeStr = formatBytes(bytes);
      const fileName = deriveTxtFileName(raw, copy.untitled);
      const preview = buildPreviewSnippet(raw);
      if (host.getAttribute("data-cd-txt-host") !== "1") host.setAttribute("data-cd-txt-host", "1");
      if (!host.hasAttribute("data-cd-txt-collapsed")) host.setAttribute("data-cd-txt-collapsed", "1");
      const collapsed = host.getAttribute("data-cd-txt-collapsed") !== "0";
      let card = host.querySelector(":scope > .cd-txt-doc-card");
      if (!card) {
        card = document.createElement("div");
        card.className = "cd-txt-doc-card";
        card.setAttribute("data-ag-plugin-ui", "1");
        card.setAttribute("data-ag-no-i18n", "1");
        host.appendChild(card);
      }
      card.setAttribute("data-cd-lines", String(lines));
      card.setAttribute("data-cd-size", sizeStr);
      card.setAttribute("data-cd-filename", fileName);
      card.innerHTML =
        '<div class="cd-txt-doc-head">' +
          '<span class="cd-txt-doc-icon">' + TXT_SVG_FILE + "</span>" +
          '<div class="cd-txt-doc-info">' +
            '<div class="cd-txt-doc-name" title="' + escHtml(fileName) + '">' + escHtml(fileName) + "</div>" +
            '<div class="cd-txt-doc-meta">' + escHtml(formatTxtMeta(copy, lines, sizeStr)) + "</div>" +
          "</div>" +
        "</div>" +
        '<div class="cd-txt-doc-preview"><span>' + escHtml(preview) + "</span></div>" +
        '<div class="cd-txt-doc-actions">' +
          '<button type="button" class="cd-txt-doc-btn" data-cd-txt-act="toggle">' +
            (collapsed ? TXT_SVG_EXPAND : TXT_SVG_COLLAPSE) +
            "<span>" + escHtml(collapsed ? copy.expand : copy.collapse) + "</span>" +
          "</button>" +
          '<button type="button" class="cd-txt-doc-btn" data-cd-txt-act="copy">' +
            TXT_SVG_COPY +
            "<span>" + escHtml(copy.copy) + "</span>" +
          "</button>" +
          '<button type="button" class="cd-txt-doc-btn" data-cd-txt-act="download">' +
            TXT_SVG_DL +
            "<span>" + escHtml(copy.download) + "</span>" +
          "</button>" +
        "</div>";
    }
  };

  const syncTxtDocLabels = () => {
    const copy = getTxtCopy();
    document.querySelectorAll(".cd-txt-doc-card").forEach((card) => {
      const host = card.parentElement;
      const contentEl = host && host.querySelector(':scope > [data-testid="user-message-content"]');
      const raw = contentEl ? contentEl.textContent || "" : "";
      const lines = Number(card.getAttribute("data-cd-lines") || "1") || 1;
      const sizeStr = card.getAttribute("data-cd-size") || "0 B";
      const fileName = deriveTxtFileName(raw, copy.untitled);
      card.setAttribute("data-cd-filename", fileName);
      const nameEl = card.querySelector(".cd-txt-doc-name");
      if (nameEl) {
        nameEl.textContent = fileName;
        nameEl.setAttribute("title", fileName);
      }
      const metaEl = card.querySelector(".cd-txt-doc-meta");
      if (metaEl) metaEl.textContent = formatTxtMeta(copy, lines, sizeStr);
      const collapsed = !host || host.getAttribute("data-cd-txt-collapsed") !== "0";
      const tBtn = card.querySelector('[data-cd-txt-act="toggle"]');
      if (tBtn) {
        tBtn.innerHTML = (collapsed ? TXT_SVG_EXPAND : TXT_SVG_COLLAPSE) + "<span>" + escHtml(collapsed ? copy.expand : copy.collapse) + "</span>";
      }
      const cBtn = card.querySelector('[data-cd-txt-act="copy"]');
      if (cBtn && cBtn.getAttribute("data-cd-copied") !== "1") {
        cBtn.innerHTML = TXT_SVG_COPY + "<span>" + escHtml(copy.copy) + "</span>";
      }
      const dBtn = card.querySelector('[data-cd-txt-act="download"] > span');
      if (dBtn) dBtn.textContent = copy.download;
    });
    document.querySelectorAll('.surface-composer-card[data-cd-comp-card="1"]').forEach((card) => syncPasteDocStrip(card));
  };

  const writeClipboardText = async (text) => {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {}
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0;";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {}
    ta.remove();
    return ok;
  };

  const onTxtCardClick = (ev) => {
    const btn = ev.target && ev.target.closest && ev.target.closest(".cd-txt-doc-btn[data-cd-txt-act]");
    if (!btn) return;
    const card = btn.closest(".cd-txt-doc-card");
    const host = card && card.parentElement;
    const contentEl = host && host.querySelector(':scope > [data-testid="user-message-content"]');
    if (!card || !host || !contentEl) return;
    ev.preventDefault();
    ev.stopPropagation();
    const act = btn.getAttribute("data-cd-txt-act");
    const copy = getTxtCopy();
    if (act === "toggle") {
      const nextCollapsed = host.getAttribute("data-cd-txt-collapsed") === "0" ? "1" : "0";
      host.setAttribute("data-cd-txt-collapsed", nextCollapsed);
      const isCol = nextCollapsed === "1";
      btn.innerHTML = (isCol ? TXT_SVG_EXPAND : TXT_SVG_COLLAPSE) + "<span>" + escHtml(isCol ? copy.expand : copy.collapse) + "</span>";
      return;
    }
    const raw = contentEl.textContent || "";
    if (act === "copy") {
      writeClipboardText(raw).then(() => {
        btn.setAttribute("data-cd-copied", "1");
        btn.innerHTML = TXT_SVG_CHECK + "<span>" + escHtml(copy.copied) + "</span>";
        if (btn._cdCopyTimer) window.clearTimeout(btn._cdCopyTimer);
        btn._cdCopyTimer = window.setTimeout(() => {
          if (!btn.isConnected) return;
          btn.removeAttribute("data-cd-copied");
          const latest = getTxtCopy();
          btn.innerHTML = TXT_SVG_COPY + "<span>" + escHtml(latest.copy) + "</span>";
        }, 1400);
      });
      return;
    }
    if (act === "download") {
      const rawName = card.getAttribute("data-cd-filename") || copy.untitled;
      const safeName = /\.txt$/i.test(rawName) ? rawName : rawName + ".txt";
      const blob = new Blob([raw], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = safeName;
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    }
  };

  const onPageHideFlush = () => flushAllPatchedEditors();
  document.addEventListener("paste", onComposerPasteCapture, true);
  document.addEventListener("keydown", onPasteDocKeyDownCapture, true);
  document.addEventListener("click", onPasteDocClickCapture, true);
  document.addEventListener("click", onTxtCardClick, false);
  window.addEventListener("pagehide", onPageHideFlush, { passive: true });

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
  _bus.evalEmbed = (el) => {
    if (el && !seenEmbeds.has(el)) evalEmbeds(el.parentElement || el);
  };

  const scan = () => {
    if (document.hidden) return;
    try {
      if (!compTaggedThisTurn) tagComposers();
      upgradeLargeUserMessages(document);
      document.querySelectorAll('[data-testid="conversation-view"]').forEach((view) => {
        syncViewAuxTags(view);
        const region = view.lastElementChild;
        const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
        const content = vp ? vp.querySelector(":scope > .mx-auto > div") : null;
        const cid = view.getAttribute("data-cascade-id") || "";
        let st = viewState.get(view);
        if (st && st.region === region && st.vp === vp && st.content === content) {
          if (st.cid !== cid) {
            st.cid = cid;
            const meta = content ? contentState.get(content) : null;
            if (meta) {
              meta.enteredAt = performance.now();
              meta.h = content.offsetHeight;
            }
          }
          vp && vp.querySelectorAll('[data-testid="agent-embed"]').forEach((embed) => {
            if (!seenEmbeds.has(embed)) evalEmbeds(embed.parentElement || vp);
          });
          return;
        }
        if (st) {
          regionObserver.unobserve(st.region);
          if (st.vp) viewportObserver.unobserve(st.vp);
          if (st.content) contentObserver.unobserve(st.content);
        }
        if (!region || !region.classList.contains("flex-shrink-0")) {
          viewState.delete(view);
          return;
        }
        const initH = Math.round(region.getBoundingClientRect().height);
        st = { region, vp, content, cid, h: initH > 0 ? initH : -1 };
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
        if (content && vp) {
          contentState.set(content, { vp, view, h: content.offsetHeight, enteredAt: performance.now() });
          contentObserver.observe(content);
        }
      });
      for (const [view, st] of viewState) {
        if (!view.isConnected) {
          regionObserver.unobserve(st.region);
          if (st.vp) viewportObserver.unobserve(st.vp);
          if (st.content) contentObserver.unobserve(st.content);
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
  const pruneViews = () => {
    if (document.hidden) return;
    try {
      flushAllPatchedEditors();
      let needScan = false;
      const views = document.querySelectorAll('[data-testid="conversation-view"]');
      for (let i = 0; i < views.length; i++) {
        if (!viewState.has(views[i])) {
          needScan = true;
          break;
        }
      }
      if (needScan) {
        scan();
        return;
      }
      for (const [view, st] of viewState) {
        if (!view.isConnected) {
          regionObserver.unobserve(st.region);
          if (st.vp) viewportObserver.unobserve(st.vp);
          if (st.content) contentObserver.unobserve(st.content);
          viewState.delete(view);
        }
      }
    } catch {}
  };
  scan();
  queueMicrotask(scan);
  _bus.layoutKick = queueScan;
  _bus.tagComposers = tagComposers;
  _bus.cascadeHandlers.push(queueScan);
  _bus.langHandlers.push(syncTxtDocLabels);
  _bus.visHandlers.push(() => {
    if (document.hidden) flushAllPatchedEditors();
    else scan();
  });
  _bus.slowTicks.push(pruneViews);

  onClean(() => {
    document.removeEventListener("paste", onComposerPasteCapture, true);
    document.removeEventListener("keydown", onPasteDocKeyDownCapture, true);
    document.removeEventListener("click", onPasteDocClickCapture, true);
    document.removeEventListener("click", onTxtCardClick, false);
    window.removeEventListener("pagehide", onPageHideFlush);
    closePastePreview();
    pastedDocsByScope.clear();
    for (const [, st] of patchedEditors) {
      restorePatchedUpd(st);
    }
    patchedEditors.clear();
    document.querySelectorAll(".cd-txt-doc-card, .cd-paste-doc-strip, .cd-paste-queue-send-btn").forEach((el) => el.remove());
    document.querySelectorAll('[data-testid="send-button"][data-cd-paste-ready="1"]').forEach((btn) => {
      btn.removeAttribute("data-cd-paste-ready");
    });
    regionObserver.disconnect();
    viewportObserver.disconnect();
    contentObserver.disconnect();
    for (const view of viewState.keys()) {
      view.style.removeProperty("--cd-composer-h");
      view.removeAttribute("data-cd-odd-w");
      delete view._cdAutoScrollDelta;
      delete view._cdAutoScrollAt;
    }
    viewState.clear();
    document.querySelectorAll("[data-cd-gutter]").forEach((el) => el.removeAttribute("data-cd-gutter"));
    ["data-cd-comp-shell","data-cd-comp-card","data-cd-comp-editor","data-cd-comp-lex","data-cd-comp-att","data-cd-comp-flat","data-cd-comp-add","data-cd-comp-model","data-cd-comp-actions","data-cd-comp-perm","data-cd-comp-ctx","data-cd-model-fallback","data-cd-tail-spacer","data-cd-exp-rail","data-cd-txt-host","data-cd-txt-collapsed","data-cd-has-paste-docs"].forEach((a) => {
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
  let timerId = 0;
  const run = () => {
    scheduled = false;
    timerId = 0;
    if (window.__cdPatchGen && _bus.gen && window.__cdPatchGen !== _bus.gen) {
      queue.length = 0;
      return;
    }
    const t0 = performance.now();
    while (queue.length) {
      if (performance.now() - t0 > 4) break;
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
    timerId = window.setTimeout(run, 8);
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
    if (timerId) window.clearTimeout(timerId);
    scheduled = false;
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
    let added = false;
    for (const sheet of document.styleSheets) {
      if (seen.has(sheet)) continue;
      seen.add(sheet);
      added = true;
      try {
        collect(sheet);
      } catch {}
    }
    if (!added) return;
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
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const SVG_ROW3 = '<i class="cd-mdot"></i><i class="cd-mdot"></i><i class="cd-mdot"></i><i class="cd-mdot"></i>';

  const stateOfText = (t) => {
    const s = (t || "").trim();
    if (!s) return "thinking";
    if (/wait|approv|confirm|permission|input|ask|等待|确认|授权|批准|確認|承認|待機|대기|승인/i.test(s)) return "waiting";
    if (/edit|writ|updat|creat|modif|patch|refactor|format|save|编辑|修改|写入|创建|更新|重构|編輯|寫入|編集|作成|편집|수정|작성/i.test(s)) return "editing";
    if (/read|search|find|grep|list|inspect|view|explor|check|analy|fetch|scan|browse|load|读取|搜索|查找|查看|浏览|检查|分析|探索|讀取|搜尋|読み|検索|確認|읽기|검색|확인|분석/i.test(s)) return "reading";
    if (/run|exec|bash|shell|cmd|command|build|test|compil|install|deploy|start|verif|tool|call|generat|work|运行|执行|命令|构建|测试|安装|验证|调用|工具|工作|處理|处理|運行|執行|実行|ビルド|テスト|실행|빌드|테스트/i.test(s)) return "running";
    return "thinking";
  };

  const tracked = new Set();
  const trackDot = (el, text) => {
    if (!el) return;
    const next = stateOfText(text);
    if (el.getAttribute("data-cd-dot-state") !== next) el.setAttribute("data-cd-dot-state", next);
    tracked.add(el);
  };
  const pruneTracked = () => {
    for (const el of tracked) {
      if (!el.isConnected) tracked.delete(el);
    }
  };

  window.__cdDots = {
    mode: "css",
    count: () => {
      pruneTracked();
      return tracked.size;
    },
    running: () => {
      pruneTracked();
      return tracked.size > 0 && !document.hidden;
    },
    states: () => {
      pruneTracked();
      return [...tracked].map((el) => el.getAttribute("data-cd-dot-state") || "thinking");
    },
    stateOfText,
    track: trackDot
  };

  const makeDotEl = () => {
    const sp = document.createElement("span");
    sp.className = "cd-dot-ind";
    sp.setAttribute("data-cd-dot-mode", "row3");
    sp.setAttribute("data-cd-dot-state", "thinking");
    sp.setAttribute("data-ag-plugin-ui", "1");
    sp.setAttribute("data-ag-no-i18n", "1");
    sp.setAttribute("aria-hidden", "true");
    sp.innerHTML = SVG_ROW3;
    return sp;
  };

  const ensureDot = (host) => {
    if (!host) return null;
    if (!host.classList.contains("flex") && !host.classList.contains("inline-flex") && !host.classList.contains("cd-dot-host")) {
      const disp = getComputedStyle(host).display;
      if (!disp.includes("flex")) host.classList.add("cd-dot-host");
    }
    let dot = host.querySelector(":scope > .cd-dot-ind");
    if (!dot) {
      dot = makeDotEl();
      host.appendChild(dot);
    } else if (dot.childElementCount !== 4) {
      dot.setAttribute("data-cd-dot-mode", "row3");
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
      '<span class="cd-dot-ind" data-cd-dot-mode="row3" data-cd-dot-state="thinking" data-ag-plugin-ui="1" data-ag-no-i18n="1" aria-hidden="true">' +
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
          if (el.getAttribute("data-cd-stage") !== "row3") el.setAttribute("data-cd-stage", "row3");
          const dot = ensureDot(el.parentElement);
          if (dot) {
            activeDots.add(dot);
            trackDot(dot, el.textContent || el.getAttribute("title") || "");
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
            tracked.delete(dot);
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
        if (instDot) trackDot(instDot, "thinking");
      });
      for (const k of streamTrack.keys()) if (!activeCids.has(k)) streamTrack.delete(k);
      pruneTracked();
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
  sync();
  queueMicrotask(sync);

  onClean(() => {
    document.querySelectorAll("[data-cd-instant-loading]").forEach((el) => el.remove());
    document.querySelectorAll(".cd-dot-ind").forEach((el) => el.remove());
    document.querySelectorAll(".cd-dot-host").forEach((el) => el.classList.remove("cd-dot-host"));
    document.querySelectorAll("[data-cd-stage]").forEach((el) => el.removeAttribute("data-cd-stage"));
    document.querySelectorAll("[data-cd-active-step]").forEach((el) => el.removeAttribute("data-cd-active-step"));
    tracked.clear();
    streamTrack.clear();
    try {
      delete window.__cdDots;
    } catch {}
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
      return;
    }
    if ((modelHovered || modelFocusTip) && el.closest('button, [role="button"], [data-tooltip-id], a')) {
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

  const STATUS_HIT_SEL =
    '[data-testid="agent-loading"], [data-testid="ephemeral-tool-status"], [data-testid="status-loading-spinner"], [data-testid="input-cancel-button"], [data-testid="send-button"], [data-testid="ask-question-option"], [data-testid="permission-target-editor"], .animate-shimmer-text';
  const STATUS_REM_SEL = STATUS_HIT_SEL + ", .cd-dot-ind, [data-cd-stage]";

  const classifyTargetZone = (el) => {
    let flags = 0;
    for (let cur = el; cur && cur.nodeType === 1; cur = cur.parentElement) {
      if (cur.hasAttribute("data-ag-plugin-ui") || cur.getAttribute("data-lexical-editor") === "true") return 1;
      const tid = cur.getAttribute("data-testid");
      if (tid === "conversation-list-sidebar") flags |= 2;
      if (cur.hasAttribute("data-markdown-root")) flags |= 4;
      const cl = cur.classList;
      if (cl) {
        if (cl.contains("settings-modal-container")) flags |= 8;
        if (cl.contains("surface-composer")) flags |= 16;
        if (cl.contains("compact-tooltip")) flags |= 32;
      }
      if ((flags & 32) === 0 && cur.getAttribute("role") === "tooltip") flags |= 32;
    }
    return flags;
  };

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
    let prevTgt = null;
    let prevZone = 0;

    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      const tgt = r.target;
      let zone = 0;
      if (tgt && tgt.nodeType === 1) {
        if (tgt === prevTgt) {
          zone = prevZone;
        } else {
          zone = classifyTargetZone(tgt);
          prevTgt = tgt;
          prevZone = zone;
        }
        if (zone === 1) continue;
        if (zone & 2) {
          if (r.type === "childList" || (r.type === "attributes" && tgt.getAttribute("data-testid") === "status-loading-spinner")) {
            sbSpinChanged = true;
          }
          if (r.type === "attributes" && (r.attributeName === "data-selected" || r.attributeName === "data-pane-unfocused")) {
            splitChanged = true;
          }
          continue;
        }
      }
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
      const inMd = (zone & 4) !== 0;
      if (!inMd && tgt && tgt.nodeType === 1) {
        if (!settingsChanged && (zone & 8)) settingsChanged = true;
        if (!layoutChanged && (zone & 16)) layoutChanged = true;
        if (!railChanged && tgt.getAttribute("data-testid") === "overview-panel-host") railChanged = true;
        if (!tipChanged && (zone & 32)) tipChanged = true;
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
        if (node.hasAttribute("data-quotable-root")) layoutChanged = true;
        const tid = node.getAttribute("data-testid") || "";
        if (tid) {
          if (tid === "user-message") {
            layoutChanged = true;
            _bus.turnCheck && _bus.turnCheck();
            if (document.body.hasAttribute("data-cd-page")) _bus.tagHome && _bus.tagHome();
          } else if (tid === "home-greeting") {
            _bus.tagHome && _bus.tagHome();
          } else if (tid === "agent-embed") {
            _bus.evalEmbed && _bus.evalEmbed(node);
          } else if (tid === "conversation-view" || tid === "autoscroll-viewport") {
            layoutChanged = true;
            railChanged = true;
            statusChanged = true;
          } else if (tid === "overview-panel-host" || tid === "pane-titlebar-toolbar") {
            railChanged = true;
          } else if (tid === "permissions-selector-trigger" || tid === "context-usage-indicator") {
            layoutChanged = true;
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
            layoutChanged = true;
            _bus.turnCheck && _bus.turnCheck();
            if (document.body.hasAttribute("data-cd-page")) _bus.tagHome && _bus.tagHome();
          }
          if (node.querySelector('[data-testid="home-greeting"]')) _bus.tagHome && _bus.tagHome();
          if (!layoutChanged && node.querySelector('[data-testid="conversation-view"], [data-testid="autoscroll-viewport"], [data-quotable-root="true"], .surface-composer-card, [data-testid="permissions-selector-trigger"], [data-testid="context-usage-indicator"]')) {
            layoutChanged = true;
          } else if (_bus.evalEmbed) {
            const embeds = node.querySelectorAll('[data-testid="agent-embed"]');
            for (let e = 0; e < embeds.length; e++) _bus.evalEmbed(embeds[e]);
          }
          if (!railChanged && node.querySelector('[data-testid="overview-panel-host"], [data-testid="pane-titlebar-toolbar"], [data-testid="input-cancel-button"]')) railChanged = true;
          if (!statusChanged && node.querySelector(STATUS_HIT_SEL)) statusChanged = true;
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
            if (rtid === "permissions-selector-trigger" || rtid === "context-usage-indicator") {
              layoutChanged = true;
            }
            const directHit =
              rtid === "input-cancel-button" ||
              rtid === "agent-loading" ||
              rtid === "ephemeral-tool-status" ||
              rtid === "status-loading-spinner" ||
              rn.hasAttribute("data-cd-stage") ||
              (rn.classList && (rn.classList.contains("animate-shimmer-text") || rn.classList.contains("cd-dot-ind")));
            const subHit = !directHit && rn.firstElementChild && rn.querySelector(STATUS_REM_SEL);
            if (directHit || subHit) {
              statusChanged = true;
              if (rtid === "input-cancel-button" || (rn.firstElementChild && rn.querySelector('[data-testid="input-cancel-button"], [data-testid="overview-panel-host"], [data-testid="pane-titlebar-toolbar"]'))) {
                railChanged = true;
              }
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
  }, 4000);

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
    let activeSnapTimer = 0;

    const isWsCode = (c) =>
      c === 32 ||
      c === 10 ||
      c === 13 ||
      c === 9 ||
      c === 12 ||
      c === 11 ||
      c === 160 ||
      (c >= 0x2000 &&
        (c <= 0x200a || c === 0x2028 || c === 0x2029 || c === 0x202f || c === 0x205f || c === 0x3000 || c === 0xfeff));

    const headNormText = (root, maxLen) => {
      if (!root) return "";
      const walker = document.createTreeWalker(root, 4);
      let out = "";
      let pendingSpace = false;
      let node;
      while ((node = walker.nextNode())) {
        const val = node.nodeValue;
        if (!val) continue;
        for (let i = 0; i < val.length; i++) {
          if (isWsCode(val.charCodeAt(i))) {
            if (out.length > 0) pendingSpace = true;
          } else {
            if (pendingSpace) {
              out += " ";
              pendingSpace = false;
              if (out.length >= maxLen) return out;
            }
            out += val[i];
            if (out.length >= maxLen) return out;
          }
        }
      }
      return out;
    };

    const isShown = (v) => v.isConnected && !v.hidden && (v.offsetParent !== null || getComputedStyle(v).display !== "none");

    const getPrimaryView = () => {
      const views = document.querySelectorAll('[data-testid="conversation-view"]');
      if (views.length === 1) return views[0].isConnected && !views[0].hidden ? views[0] : null;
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
      const startIdx = kids.length > 16 ? kids.length - 16 : 0;
      for (let i = startIdx; i < kids.length; i++) {
        const turn = kids[i];
        if (turn.hasAttribute("data-ag-plugin-ui")) continue;
        const um = turn.querySelector('[data-testid="user-message-content"]');
        const ar = turn.querySelector('[data-testid="agent-response"]');
        if (!um && !ar) continue;
        const tIdx = turnCount++;
        const umFp = headNormText(um, 32);
        lastTurnUmFp = umFp;
        if (!ar) continue;
        const body = ar.querySelector(':scope > div:not([data-testid="turn-cards-container"])');
        if (!body) continue;
        const bKids = body.children;
        for (let j = 0; j < bKids.length; j++) {
          const el = bKids[j];
          if (el.hasAttribute("data-ag-plugin-ui")) continue;
          const txt = headNormText(el, 40);
          if (!txt) continue;
          const tag = el.getAttribute("data-testid") || el.tagName;
          const fp = umFp + "|" + tag + "|" + txt;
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

    const clearActiveSnapTimer = () => {
      if (activeSnapTimer) {
        window.clearTimeout(activeSnapTimer);
        activeSnapTimer = 0;
      }
    };

    const scheduleActiveSnap = (cidSnapshot) => {
      if (activeSnapTimer) return;
      activeSnapTimer = window.setTimeout(() => {
        activeSnapTimer = 0;
        if (document.hidden || activeCid !== cidSnapshot || dividerShownCid === cidSnapshot || pendingCheck) return;
        const v = getPrimaryView();
        if (!v || getCid(v) !== cidSnapshot) return;
        const col = collectBlocks(v);
        if (col.turnCount > 0 || col.fps.length > 0) remember(cidSnapshot, toSnap(col));
      }, 280);
    };

    const evaluate = () => {
      rafId = 0;
      if (document.hidden) return;
      const view = getPrimaryView();
      const cid = getCid(view);
      const now = performance.now();

      if (cid !== activeCid) {
        clearActiveSnapTimer();
        if (!cid) {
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
        }
        if (view) removeAllDividers(view, false);
        dividerShownCid = "";
        activeCid = cid;
        activeEnteredAt = now;
        candidateCid = null;
        pendingCheck = cid && seenMap.has(cid) ? { cid, base: seenMap.get(cid), deadline: now + 220 } : null;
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

      if (pendingCheck && pendingCheck.cid === cid) {
        const col = collectBlocks(view);
        if (col.turnCount === 0 && col.fps.length === 0 && now < pendingCheck.deadline) return;
        const firstNew = now <= pendingCheck.deadline ? findFirstNewItem(pendingCheck.base, col) : null;
        if (firstNew && firstNew.el.parentElement === firstNew.parent) {
          removeAllDividers(view, false);
          firstNew.parent.insertBefore(makeDivider(), firstNew.el);
          dividerShownCid = cid;
          pendingCheck = null;
          return;
        }
        if (col.turnCount > 0 || col.fps.length > 0 || now >= pendingCheck.deadline) {
          pendingCheck = null;
          if (col.turnCount > 0 || col.fps.length > 0) remember(cid, toSnap(col));
        }
        return;
      }

      if (dividerShownCid !== cid) {
        if (!seenMap.has(cid)) {
          const col = collectBlocks(view);
          if (col.turnCount > 0 || col.fps.length > 0) remember(cid, toSnap(col));
        } else {
          scheduleActiveSnap(cid);
        }
      }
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

    const onPointerDownCapture = (ev) => {
      const t = ev.target;
      if (!t || !t.closest) return;
      if (!t.closest('[data-testid="conversation-row-sidebar"], [data-testid="conversation-row-history"], [data-testid="new-conversation-button"], a[href]')) return;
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
      const navTurn = ev.target && ev.target.closest && ev.target.closest('[data-testid="conversation-navigator-turn"]');
      if (navTurn) {
        const nav = navTurn.closest('[data-testid="conversation-navigator"]');
        const view = (nav && nav.closest('[data-testid="conversation-view"]')) || getPrimaryView();
        if (nav && view) {
          const turns = Array.from(nav.querySelectorAll('[data-testid="conversation-navigator-turn"]'));
          const idx = turns.indexOf(navTurn);
          const msgs = view.querySelectorAll('[data-testid="user-message"]');
          const targetMsg = idx >= 0 && idx < msgs.length ? msgs[idx] : null;
          const bubble = (targetMsg && targetMsg.querySelector(".agy-user-bubble")) || targetMsg;
          if (bubble) {
            bubble.classList.remove("cd-scroll-flash");
            void bubble.offsetWidth;
            bubble.classList.add("cd-scroll-flash");
            bubble.addEventListener("animationend", () => bubble.classList.remove("cd-scroll-flash"), { once: true });
          }
        }
      }
    };

    const onDragOver = (ev) => {
      if (!ev.dataTransfer || !Array.from(ev.dataTransfer.types || []).includes("Files")) return;
      const comp = ev.target && ev.target.closest && ev.target.closest('.surface-composer[data-cd-comp-shell="1"]');
      if (comp && !comp.classList.contains("cd-drag-over")) comp.classList.add("cd-drag-over");
    };

    const onDragClear = (ev) => {
      if (ev.type === "dragleave" && ev.relatedTarget && ev.currentTarget && ev.relatedTarget.closest) {
        const comp = ev.target && ev.target.closest && ev.target.closest('.surface-composer[data-cd-comp-shell="1"]');
        if (comp && comp.contains(ev.relatedTarget)) return;
      }
      const active = document.querySelectorAll(".surface-composer.cd-drag-over");
      for (let i = 0; i < active.length; i++) active[i].classList.remove("cd-drag-over");
    };

    document.addEventListener("visibilitychange", onVisChange);
    document.addEventListener("pointerdown", onPointerDownCapture, true);
    document.addEventListener("keydown", onComposerKey, true);
    document.addEventListener("click", onSendClick, true);
    document.addEventListener("dragenter", onDragOver, true);
    document.addEventListener("dragleave", onDragClear, true);
    document.addEventListener("drop", onDragClear, true);

    _bus.clearNewDivider = clearNewDivider;
    _bus.dividerKick = scheduleEval;
    _bus.cascadeHandlers.push(scheduleEval);
    _bus.langHandlers.push(syncDividerLabels);

    window.__cdNewDivider = {
      seen: () => seenMap.size,
      active: () => activeCid,
      pending: () => (pendingCheck ? pendingCheck.cid : "")
    };

    onClean(() => {
      if (rafId) cancelAnimationFrame(rafId);
      if (recheckTimer) window.clearTimeout(recheckTimer);
      clearActiveSnapTimer();
      document.removeEventListener("visibilitychange", onVisChange);
      document.removeEventListener("pointerdown", onPointerDownCapture, true);
      document.removeEventListener("keydown", onComposerKey, true);
      document.removeEventListener("click", onSendClick, true);
      document.removeEventListener("dragenter", onDragOver, true);
      document.removeEventListener("dragleave", onDragClear, true);
      document.removeEventListener("drop", onDragClear, true);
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

  let _cleaned = false;
  const _runCleanup = () => {
    if (_cleaned) return;
    _cleaned = true;
    rootObserver.disconnect();
    window.clearInterval(fallbackTimer);
    document.removeEventListener("visibilitychange", onVisibility);
    for (let i = _bus.cleanups.length - 1; i >= 0; i--) {
      try {
        _bus.cleanups[i]();
      } catch {}
    }
    if (window.__cdSelfClean === _runCleanup) window.__cdSelfClean = null;
  };
  window.__cdSelfClean = _runCleanup;
  if (typeof ctx !== "undefined" && ctx && typeof ctx.onCleanup === "function") {
    ctx.onCleanup(_runCleanup);
  }
})();
