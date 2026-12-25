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
    statusSyncNow: null,
    runMetaKick: null,
    runMetaAttach: null,
    runMetaState: null,
    resolveAgentState: null,
    railKick: null,
    layoutKick: null,
    tagComposers: null,
    settingsKick: null,
    turnCheck: null,
    tagHome: null,
    checkPendingResponse: null,
    tagCodeHosts: null,
    syncNewDividerImmediate: null,
    snapshotNewDividerBeforeLeave: null,
    captureTargetUnread: null,
    parkTailEmbeds: null,
    syncMediaModalGallery: null,
    upgradeLargeUserMessagesImmediate: null,
    markSendIntent: null,
    holdSendFloor: null,
    flushSendFloor: null,
    armTailCardSendDismiss: null,
    flushTailCardSendDismiss: null,
    pinViewportBottomOnSend: null,
    cleanups: []
  };
  const onClean = (fn) => _bus.cleanups.push(fn);

  const _rootEl = document.documentElement;
  const _platRaw = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || navigator.userAgent || "";
  const _cdOs = /mac/i.test(_platRaw) ? "mac" : /win/i.test(_platRaw) ? "win" : "linux";
  const _agOs = _cdOs === "mac" ? "darwin" : _cdOs === "win" ? "win32" : "linux";
  if (_rootEl.getAttribute("data-cd-os") !== _cdOs) _rootEl.setAttribute("data-cd-os", _cdOs);
  if (_rootEl.getAttribute("data-ag-os") !== _agOs) _rootEl.setAttribute("data-ag-os", _agOs);
  const _syncHostThemeMode = () => {
    if (!document.body) return;
    const mode = document.body.classList.contains("dark") ? "dark" : "light";
    if (_rootEl.getAttribute("data-ag-theme-mode") !== mode) _rootEl.setAttribute("data-ag-theme-mode", mode);
  };
  const _syncHostHiddenAttr = () => {
    if (document.hidden) {
      if (_rootEl.getAttribute("data-ag-window-hidden") !== "1") _rootEl.setAttribute("data-ag-window-hidden", "1");
    } else if (_rootEl.hasAttribute("data-ag-window-hidden")) {
      _rootEl.removeAttribute("data-ag-window-hidden");
    }
  };
  _syncHostThemeMode();
  _syncHostHiddenAttr();
  _bus.classHandlers.push((el) => {
    if (el === document.body) {
      _syncHostThemeMode();
      _syncNativeOverlayTheme();
    }
  });
  document.addEventListener("visibilitychange", _syncHostHiddenAttr, { passive: true });
  let _winCtrlRaf = 0;
  let _lastOverlayKey = "";
  const _syncNativeOverlayTheme = () => {
    const en = window.electronNative;
    if (!en || typeof en.setTitleBarOverlay !== "function" || en.customWindowControls === true) return;
    const isDark = !!(document.body && document.body.classList.contains("dark"));
    const color = isDark ? "#191919" : "#FAF9F5";
    const symbolColor = isDark ? "#D4D4D4" : "#3D3B36";
    const key = color + "|" + symbolColor;
    if (key === _lastOverlayKey) return;
    _lastOverlayKey = key;
    try {
      en.setTitleBarOverlay({ color, symbolColor });
    } catch {}
  };
  const _syncWinControls = () => {
    _winCtrlRaf = 0;
    if (_cdOs === "mac") {
      if (_rootEl.getAttribute("data-cd-win-controls") !== "0") _rootEl.setAttribute("data-cd-win-controls", "0");
      _rootEl.style.removeProperty("--cd-win-reserve");
      return;
    }
    const nativeReserve = document.querySelector('[data-testid="window-controls-reserve"]');
    if (nativeReserve && nativeReserve.offsetWidth > 0) {
      if (_rootEl.getAttribute("data-cd-win-controls") !== "native") _rootEl.setAttribute("data-cd-win-controls", "native");
      _rootEl.style.removeProperty("--cd-win-reserve");
      _syncNativeOverlayTheme();
      return;
    }
    const ctrl = document.querySelector('[data-testid="custom-window-controls"]');
    if (ctrl && ctrl.offsetWidth > 0) {
      const w = Math.max(104, Math.ceil(ctrl.offsetWidth) + 4) + "px";
      if (_rootEl.getAttribute("data-cd-win-controls") !== "1") _rootEl.setAttribute("data-cd-win-controls", "1");
      if (_rootEl.style.getPropertyValue("--cd-win-reserve") !== w) _rootEl.style.setProperty("--cd-win-reserve", w);
      return;
    }
    const wco = navigator.windowControlsOverlay;
    const hasDesktopOverlay = !!(
      window.electronNative ||
      (wco && wco.visible) ||
      document.querySelector('[data-testid="legacy-window-controls-reserve"], [data-testid="title-menu-bar"]')
    );
    if (hasDesktopOverlay) {
      let px = 144;
      if (wco && wco.visible && typeof wco.getTitlebarAreaRect === "function") {
        const rect = wco.getTitlebarAreaRect();
        if (rect && rect.width > 0) px = Math.max(138, Math.ceil(window.innerWidth - rect.right) + 6);
      } else if (window.electronNative && typeof window.electronNative.getZoomLevel === "function") {
        try {
          const z = Number(window.electronNative.getZoomLevel());
          if (Number.isFinite(z) && z >= 0.25 && z <= 5) px = Math.ceil(138 / z) + 6;
        } catch {}
      }
      const val = px + "px";
      if (_rootEl.getAttribute("data-cd-win-controls") !== "1") _rootEl.setAttribute("data-cd-win-controls", "1");
      if (_rootEl.style.getPropertyValue("--cd-win-reserve") !== val) _rootEl.style.setProperty("--cd-win-reserve", val);
      _syncNativeOverlayTheme();
      return;
    }
    if (_rootEl.getAttribute("data-cd-win-controls") !== "0") _rootEl.setAttribute("data-cd-win-controls", "0");
    _rootEl.style.removeProperty("--cd-win-reserve");
  };
  const _ensureWinControlsReady = () => {
    if (_cdOs === "mac") return;
    _syncNativeOverlayTheme();
    const cur = _rootEl.getAttribute("data-cd-win-controls");
    if (
      (cur !== "native" && document.querySelector('[data-testid="window-controls-reserve"]')) ||
      (cur === "0" && document.querySelector('[data-testid="custom-window-controls"], [data-testid="legacy-window-controls-reserve"], [data-testid="title-menu-bar"]'))
    ) {
      _queueWinControls();
    }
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
  if (_rootEl.hasAttribute("data-cd-ui-lang")) _rootEl.removeAttribute("data-cd-ui-lang");
  _bus.getLocale = () => {
    try {
      const ui =
        typeof chrome !== "undefined" && chrome && chrome.i18n && typeof chrome.i18n.getUILanguage === "function"
          ? chrome.i18n.getUILanguage()
          : "";
      if (ui && ui.trim()) return _normLocale(ui);
    } catch {}
    if (_rootEl.lang && _rootEl.lang.trim()) return _normLocale(_rootEl.lang);
    const agLang = _rootEl.getAttribute("data-ag-lang");
    if (agLang && agLang.trim()) return _normLocale(agLang);
    if (typeof window.__ag_runtime_ui_lang === "string" && window.__ag_runtime_ui_lang.trim()) {
      return _normLocale(window.__ag_runtime_ui_lang);
    }
    return "en";
  };
  _bus.normLocale = _normLocale;
  const _SEASONAL_KEY = "jetski.seasonalTouches.enabled";
  const _SEASONAL_SEED = "graphite.seasonalTouches.defaultOffSeeded";
  const _seedSeasonalDefaultOff = () => {
    const dismissHolidayDom = () => {
      const btn = document.querySelector('[data-testid="holiday-frost-dismiss-button"]');
      if (btn && typeof btn.click === "function") {
        try {
          btn.click();
        } catch {}
      }
    };
    const ns = window.nativeStorage;
    if (ns && typeof ns.getItems === "function" && typeof ns.updateItems === "function") {
      Promise.resolve(ns.getItems())
        .then((items) => {
          if (_bus.gen !== window.__cdPatchGen) return;
          if (items && items[_SEASONAL_SEED] === "1") return;
          dismissHolidayDom();
          return ns.updateItems({ [_SEASONAL_KEY]: "false", [_SEASONAL_SEED]: "1" });
        })
        .catch(() => {});
      return;
    }
    try {
      if (window.localStorage && window.localStorage.getItem(_SEASONAL_SEED) !== "1") {
        dismissHolidayDom();
        window.localStorage.setItem(_SEASONAL_KEY, "false");
        window.localStorage.setItem(_SEASONAL_SEED, "1");
      }
    } catch {}
  };
  _seedSeasonalDefaultOff();
  _syncWinControls();
  _bus.slowTicks.push(_ensureWinControlsReady);
  _bus.styleHandlers.push(_syncNativeOverlayTheme);
  window.setTimeout(_queueWinControls, 150);
  window.addEventListener("resize", _queueWinControls, { passive: true });
  onClean(() => {
    if (_winCtrlRaf) cancelAnimationFrame(_winCtrlRaf);
    window.removeEventListener("resize", _queueWinControls);
    document.removeEventListener("visibilitychange", _syncHostHiddenAttr);
    _rootEl.removeAttribute("data-cd-os");
    _rootEl.removeAttribute("data-cd-win-controls");
    _rootEl.style.removeProperty("--cd-win-reserve");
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


(function initUsageRail() {
  const LS_OPEN = "cd.rail.open.v2";
  const LS_COLLAPSED = "cd.rail.collapsed";
  const RAIL_W = 320;
  const MIN_CHAT_W = 600;
  const sx = (pct) => (Math.max(0, Math.min(100, Number(pct) || 0)) / 100).toFixed(4);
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
      updated: "Updated", gen: "Call #{n}", toggle: "Usage panel (Ctrl+Shift+U)",
      rawNote: "Raw mode (data format changed)",
      usageKicker: "Usage", kpiCtx: "Context", kpiSpeed: "Speed", kpiCache: "Cache",
      collapseAll: "Collapse all", expandAll: "Expand all",
      quota: "Usage", geminiModels: "Gemini Models", claudeGptModels: "Claude and GPT models",
      weeklyLimit: "Weekly limit", dailyLimit: "Daily limit", timedLimit: "{n}{u} limit",
      pctLeft: "{p}% left", resetsIn: "Resets in {t}", resetsSoon: "Resets in <1m",
      unitD: "d", unitH: "h", unitM: "m", unitS: "s", compactedBadge: "Compacted",
      planLimits: "Plan usage limits", seeAll: "See all", pctUsed: "{p}% used",
      fiveHourLimit: "5-hour limit", weeklyAll: "Weekly · all models", resetsAt: "Resets {t}",
      viewLimits: "View usage limits", noQuotaData: "Usage limits will appear once synced."
    },
    "zh-CN": {
      session: "会话", model: "模型", status: "状态", live: "生成中", idle: "空闲", turns: "轮次 / 调用",
      context: "上下文", instr: "指令与工具", conv: "对话内容", free: "剩余可用", window: "窗口占用",
      speed: "输出速度", stream: "流式速度", e2e: "端到端速度", ttft: "首字延迟", wait: "等待耗时", duration: "本次耗时",
      cache: "缓存", hitLast: "本次命中", cacheRead: "缓存读取", newIn: "新增输入", hitSession: "会话命中", cacheSession: "会话缓存读取",
      tokens: "Token 用量", inputLast: "本次输入", outLast: "本次输出", outTurn: "本轮输出", inSession: "会话新增输入", outSession: "会话总输出", subagents: "子 Agent",
      think: "思考", resp: "正文", merged: "思考与正文合并计数", steps: "步", outUnit: "输出",
      empty: "当前会话暂无用量数据，发送消息后会自动显示。", waiting: "正在读取用量数据…",
      updated: "更新于", gen: "第 {n} 次调用", toggle: "用量与额度面板 (Ctrl+Shift+U)",
      rawNote: "原始数据模式（数据格式已变更）",
      usageKicker: "实时用量", kpiCtx: "上下文", kpiSpeed: "速度", kpiCache: "缓存",
      collapseAll: "全部折叠", expandAll: "全部展开",
      quota: "模型额度", geminiModels: "Gemini 模型", claudeGptModels: "Claude 与 GPT 模型",
      weeklyLimit: "每周限额", dailyLimit: "每日限额", timedLimit: "{n} {u}限额",
      pctLeft: "剩余 {p}%", resetsIn: "{t}后重置", resetsSoon: "即将重置 (<1分)",
      unitD: "天", unitH: "小时", unitM: "分", unitS: "秒", compactedBadge: "已压缩",
      planLimits: "套餐使用限额", seeAll: "查看全部", pctUsed: "已用 {p}%",
      fiveHourLimit: "5 小时限额", weeklyAll: "每周 · 全部模型", resetsAt: "{t} 重置",
      viewLimits: "查看使用限额", noQuotaData: "同步后将显示使用限额。"
    },
    "zh-TW": {
      session: "工作階段", model: "模型", status: "狀態", live: "產生中", idle: "閒置", turns: "輪次 / 呼叫",
      context: "內容視窗", instr: "指令與工具", conv: "對話內容", free: "剩餘可用", window: "視窗佔用",
      speed: "輸出速度", stream: "串流速度", e2e: "端對端速度", ttft: "首字延遲", wait: "等待耗時", duration: "本次耗時",
      cache: "快取", hitLast: "本次命中", cacheRead: "快取讀取", newIn: "新增輸入", hitSession: "工作階段命中", cacheSession: "工作階段快取讀取",
      tokens: "Token 用量", inputLast: "本次輸入", outLast: "本次輸出", outTurn: "本輪輸出", inSession: "工作階段新增輸入", outSession: "工作階段總輸出", subagents: "子 Agent",
      think: "思考", resp: "本文", merged: "思考與本文合併計數", steps: "步", outUnit: "輸出",
      empty: "目前對話尚無用量資料，傳送訊息後將自動顯示。", waiting: "正在讀取用量資料…",
      updated: "更新於", gen: "第 {n} 次呼叫", toggle: "用量與額度面板 (Ctrl+Shift+U)",
      rawNote: "原始資料模式（資料格式已變更）",
      usageKicker: "即時用量", kpiCtx: "內容視窗", kpiSpeed: "速度", kpiCache: "快取",
      collapseAll: "全部摺疊", expandAll: "全部展開",
      quota: "模型額度", geminiModels: "Gemini 模型", claudeGptModels: "Claude 與 GPT 模型",
      weeklyLimit: "每週限額", dailyLimit: "每日限額", timedLimit: "{n} {u}限額",
      pctLeft: "剩餘 {p}%", resetsIn: "{t}後重置", resetsSoon: "即將重置 (<1分)",
      unitD: "天", unitH: "小時", unitM: "分", unitS: "秒", compactedBadge: "已壓縮",
      planLimits: "方案使用限額", seeAll: "查看全部", pctUsed: "已用 {p}%",
      fiveHourLimit: "5 小時限額", weeklyAll: "每週 · 全部模型", resetsAt: "{t} 重置",
      viewLimits: "查看使用限額", noQuotaData: "同步後將顯示使用限額。"
    },
    ja: {
      session: "セッション", model: "モデル", status: "ステータス", live: "生成中", idle: "待機中", turns: "ターン / 呼出",
      context: "コンテキスト", instr: "指示とツール", conv: "会話", free: "空き", window: "使用量",
      speed: "速度", stream: "出力速度", e2e: "全体速度", ttft: "初回トークン", wait: "待機時間", duration: "所要時間",
      cache: "キャッシュ", hitLast: "ヒット率（直近）", cacheRead: "キャッシュ読込", newIn: "新規入力", hitSession: "ヒット率（累計）", cacheSession: "キャッシュ読込（累計）",
      tokens: "トークン", inputLast: "入力（直近）", outLast: "出力（直近）", outTurn: "出力（今ターン）", inSession: "新規入力（累計）", outSession: "総出力（累計）", subagents: "サブエージェント",
      think: "思考", resp: "応答", merged: "思考・応答合算", steps: "ステップ", outUnit: "出力",
      empty: "この会話の使用量データはまだありません。次の返信後に表示されます。", waiting: "使用量を読み込み中…",
      updated: "更新", gen: "呼出 #{n}", toggle: "使用量・利用枠パネル (Ctrl+Shift+U)",
      rawNote: "生データ表示（形式変更のため）",
      usageKicker: "使用量", kpiCtx: "コンテキスト", kpiSpeed: "速度", kpiCache: "キャッシュ",
      collapseAll: "すべて折りたたむ", expandAll: "すべて展開",
      quota: "利用枠", geminiModels: "Gemini モデル", claudeGptModels: "Claude & GPT モデル",
      weeklyLimit: "週間上限", dailyLimit: "日間上限", timedLimit: "{n}{u} 上限",
      pctLeft: "残り {p}%", resetsIn: "あと {t} でリセット", resetsSoon: "まもなくリセット",
      unitD: "日", unitH: "時間", unitM: "分", unitS: "秒", compactedBadge: "圧縮済",
      planLimits: "プラン利用枠", seeAll: "すべて表示", pctUsed: "{p}% 使用",
      fiveHourLimit: "5 時間上限", weeklyAll: "週間 · 全モデル", resetsAt: "{t} リセット",
      viewLimits: "利用枠を表示", noQuotaData: "同期後に利用枠が表示されます。"
    },
    ko: {
      session: "세션", model: "모델", status: "상태", live: "생성 중", idle: "유휴", turns: "턴 / 호출",
      context: "컨텍스트", instr: "지침 및 도구", conv: "대화", free: "여유", window: "사용량",
      speed: "속도", stream: "출력 속도", e2e: "종단 간 속도", ttft: "첫 토큰 지연", wait: "대기 시간", duration: "소요 시간",
      cache: "캐시", hitLast: "적중률 (최근)", cacheRead: "캐시 읽기", newIn: "신규 입력", hitSession: "적중률 (세션)", cacheSession: "캐시 읽기 (세션)",
      tokens: "토큰", inputLast: "입력 (최근)", outLast: "출력 (최근)", outTurn: "출력 (이번 턴)", inSession: "신규 입력 (세션)", outSession: "총 출력 (세션)", subagents: "하위 에이전트",
      think: "추론", resp: "응답", merged: "추론·응답 합산", steps: "단계", outUnit: "출력",
      empty: "이 대화의 사용량 데이터가 아직 없습니다. 다음 응답 후 표시됩니다.", waiting: "사용량 데이터 불러오는 중…",
      updated: "업데이트", gen: "호출 #{n}", toggle: "사용량 및 한도 패널 (Ctrl+Shift+U)",
      rawNote: "원본 데이터 모드 (형식 변경)",
      usageKicker: "사용량", kpiCtx: "컨텍스트", kpiSpeed: "속도", kpiCache: "캐시",
      collapseAll: "모두 접기", expandAll: "모두 펼치기",
      quota: "모델 한도", geminiModels: "Gemini 모델", claudeGptModels: "Claude 및 GPT 모델",
      weeklyLimit: "주간 한도", dailyLimit: "일간 한도", timedLimit: "{n}{u} 한도",
      pctLeft: "{p}% 남음", resetsIn: "{t} 후 초기화", resetsSoon: "곧 초기화 (<1분)",
      unitD: "일", unitH: "시간", unitM: "분", unitS: "초", compactedBadge: "압축됨",
      planLimits: "요금제 사용 한도", seeAll: "모두 보기", pctUsed: "{p}% 사용",
      fiveHourLimit: "5시간 한도", weeklyAll: "주간 · 전체 모델", resetsAt: "{t} 초기화",
      viewLimits: "사용 한도 보기", noQuotaData: "동기화 후 사용 한도가 표시됩니다."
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
  const detectLocale = () => (DICT[lastHostLocale] ? lastHostLocale : "en");
  let lang = detectLocale();
  let T = DICT[lang] || DICT.en;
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
  const nativeParseCache = new Map();
  const nativeAccByCid = new Map();
  const providerByCid = new Map();
  const subscribedProviders = new WeakSet();
  const providerDisposers = [];
  let parseSeq = 0;
  const tsSec = (ts) => {
    if (!ts || ts.seconds == null) return 0;
    const s = Number(ts.seconds);
    const n = Number(ts.nanos || 0);
    return Number.isFinite(s) && s > 0 ? s + (Number.isFinite(n) ? n / 1e9 : 0) : 0;
  };
  const getProviderCid = (prov) => {
    if (!prov || typeof prov.getState !== "function") return "";
    try {
      const st = prov.getState();
      return st && st.conversationId ? String(st.conversationId).trim().toLowerCase() : "";
    } catch {
      return "";
    }
  };
  const rememberProvider = (pCid, prov) => {
    if (!pCid || !prov) return;
    if (providerByCid.has(pCid)) providerByCid.delete(pCid);
    providerByCid.set(pCid, prov);
    if (providerByCid.size > 48) providerByCid.delete(providerByCid.keys().next().value);
  };
  const isProviderCidMounted = (pCid) => {
    if (!pCid) return true;
    const views = document.querySelectorAll('[data-testid="conversation-view"]');
    for (let i = 0; i < views.length; i++) {
      if ((views[i].getAttribute("data-cascade-id") || "").trim().toLowerCase() === pCid) return true;
    }
    return false;
  };
  const subscribeNativeProvider = (prov) => {
    if (!prov || subscribedProviders.has(prov)) return;
    subscribedProviders.add(prov);
    if (typeof prov.onDidChange === "function") {
      try {
        const sub = prov.onDidChange(() => {
          if (document.hidden) return;
          const pCid = getProviderCid(prov);
          if (isProviderCidMounted(pCid)) kick();
        });
        if (typeof sub === "function") providerDisposers.push(sub);
        else if (sub && typeof sub.dispose === "function") providerDisposers.push(() => sub.dispose());
      } catch {}
    }
  };
  const resolveAgentStateProvider = (scope, cid) => {
    const normCid = cid ? String(cid).trim().toLowerCase() : "";
    if (normCid) {
      const cached = providerByCid.get(normCid);
      if (cached && typeof cached.getState === "function" && getProviderCid(cached) === normCid) {
        try {
          const pst = cached.getState();
          if (
            pst &&
            (pst.contextWindowUsage ||
              (Array.isArray(pst.turns) && pst.turns.length > 0) ||
              (pst.trajectorySlice && Array.isArray(pst.trajectorySlice.stepsInSlice) && pst.trajectorySlice.stepsInSlice.length > 0))
          ) {
            return cached;
          }
        } catch {}
      }
    }
    const base = scope && scope.querySelector ? scope : document;
    const view =
      (normCid && base.querySelector(`[data-testid="conversation-view"][data-cascade-id="${normCid}" i]`)) ||
      base.querySelector('[data-testid="conversation-view"]');
    if (view) {
      const viewCid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
      if (!normCid || !viewCid || viewCid === normCid) {
        const anchors = [
          view.querySelector('[data-testid="autoscroll-viewport"]'),
          view.querySelector('[data-testid="agent-input-box"]'),
          view.querySelector('[data-testid="cascade-system-message-toolbar"]'),
          view.querySelector('[data-testid="context-usage-indicator"]'),
          view
        ];
        let matchedFallback = null;
        let looseCandidate = null;
        for (let a = 0; a < anchors.length; a++) {
          const el = anchors[a];
          if (!el) continue;
          const fk = Object.keys(el).find((k) => k.startsWith("__reactFiber$"));
          let cur = fk ? el[fk] : null;
          let guard = 0;
          while (cur && guard++ < 80) {
            const val = cur.memoizedProps && cur.memoizedProps.value;
            if (val && typeof val === "object") {
              const prov =
                (val.cascadeContext && val.cascadeContext.state && val.cascadeContext.state.agentStateProvider) ||
                (val.state && val.state.agentStateProvider) ||
                val.agentStateProvider;
              if (prov && typeof prov.getState === "function") {
                subscribeNativeProvider(prov);
                const pCid = getProviderCid(prov);
                if (pCid) rememberProvider(pCid, prov);
                if (!normCid || pCid === normCid) {
                  let hasLivePayload = false;
                  try {
                    const pst = prov.getState();
                    hasLivePayload = !!(
                      pst &&
                      (pst.contextWindowUsage ||
                        (Array.isArray(pst.turns) && pst.turns.length > 0) ||
                        (pst.trajectorySlice && Array.isArray(pst.trajectorySlice.stepsInSlice) && pst.trajectorySlice.stepsInSlice.length > 0))
                    );
                  } catch {}
                  if (hasLivePayload) return prov;
                  if (!matchedFallback) matchedFallback = prov;
                } else if (!pCid && !looseCandidate) {
                  looseCandidate = prov;
                }
              }
            }
            cur = cur.return;
          }
        }
        if (matchedFallback) return matchedFallback;
        if (looseCandidate) return looseCandidate;
      }
    }
    if (normCid) {
      const cached = providerByCid.get(normCid);
      if (cached && typeof cached.getState === "function" && getProviderCid(cached) === normCid) {
        return cached;
      }
    }
    return null;
  };
  const readContextSummaryObj = (cand) => {
    if (!cand || typeof cand !== "object") return null;
    const obj = Number(cand.maxTokens) > 0 && cand.usedTokens != null ? cand : cand.value && typeof cand.value === "object" && Number(cand.value.maxTokens) > 0 && cand.value.usedTokens != null ? cand.value : null;
    if (!obj) return null;
    const usedT = Math.max(0, Number(obj.usedTokens) || 0);
    const maxT = Math.max(1, Number(obj.maxTokens) || 1);
    const instrT = Math.max(0, Number(obj.instructionTokens) || 0);
    const convT = Math.max(0, obj.conversationTokens != null ? Number(obj.conversationTokens) || 0 : usedT - instrT);
    const freeT = Math.max(0, obj.freeTokens != null ? Number(obj.freeTokens) || 0 : maxT - usedT);
    return { usedT, maxT, instrT, convT, freeT };
  };
  const extractNativeContextFallback = (scope, cid) => {
    const normCid = cid ? String(cid).trim().toLowerCase() : "";
    const base = scope && scope.querySelector ? scope : document;
    if (normCid) {
      const view = base.querySelector('[data-testid="conversation-view"]');
      const viewCid = view ? (view.getAttribute("data-cascade-id") || "").trim().toLowerCase() : "";
      if (viewCid && viewCid !== normCid) return null;
    }
    const btn = base.querySelector('[data-testid="context-usage-indicator"]');
    if (!btn) return null;
    const fk = Object.keys(btn).find((k) => k.startsWith("__reactFiber$"));
    let cur = fk ? btn[fk] : null;
    let guard = 0;
    while (cur && guard++ < 16) {
      const fromProps = readContextSummaryObj(cur.memoizedProps) || readContextSummaryObj(cur.memoizedProps && cur.memoizedProps.summary);
      if (fromProps) return fromProps;
      let hs = cur.memoizedState;
      let hGuard = 0;
      while (hs && hGuard++ < 14) {
        const fromHook = readContextSummaryObj(hs.memoizedState);
        if (fromHook) return fromHook;
        hs = hs.next;
      }
      cur = cur.return;
    }
    return null;
  };
  const extractNativeMetrics = (cid, scope) => {
    const normCid = cid ? String(cid).trim().toLowerCase() : "";
    if (!normCid) return null;
    const prov = resolveAgentStateProvider(scope, normCid);
    const rawSt = prov ? prov.getState() : null;
    const stCid = rawSt && rawSt.conversationId ? String(rawSt.conversationId).trim().toLowerCase() : "";
    const st = rawSt && (!stCid || stCid === normCid) ? rawSt : null;
    const fbCtx = !st || !st.contextWindowUsage ? extractNativeContextFallback(scope, normCid) : null;
    if (!st && !fbCtx) return null;
    const turnsLen = st && Array.isArray(st.turns) ? st.turns.length : 0;
    const slice = st && st.trajectorySlice ? st.trajectorySlice : null;
    const steps = slice && Array.isArray(slice.stepsInSlice) ? slice.stepsInSlice : [];
    const totalCalls = Math.max(0, Number(slice && slice.totalGeneratorMetadataLength != null ? slice.totalGeneratorMetadataLength : 0) || 0);
    const cwu = st && st.contextWindowUsage ? st.contextWindowUsage : null;
    const cwuUsed = cwu && cwu.estimatedTokensUsed != null ? Number(cwu.estimatedTokensUsed) || 0 : fbCtx ? fbCtx.usedT : 0;
    const cwuMax = cwu && cwu.maxContextTokens != null ? Number(cwu.maxContextTokens) || 0 : fbCtx ? fbCtx.maxT : 0;
    const cwuLastStepIdx = cwu && cwu.lastStepIndex != null ? Number(cwu.lastStepIndex) : -1;
    const compactedArr = st && Array.isArray(st.compactedAtStepIndices) ? st.compactedAtStepIndices : [];
    const lastCompactedArrIdx = compactedArr.length ? Number(compactedArr[compactedArr.length - 1]) : -1;
    let cpStep = null;
    let cpStepIdx = -1;
    let postCpGenMu = null;
    for (let i = steps.length - 1; i >= 0; i--) {
      const s = steps[i];
      if (!s) continue;
      const sm = s.metadata;
      const ssi = sm && sm.sourceTrajectoryStepInfo;
      const sIdx = ssi && ssi.stepIndex != null ? Number(ssi.stepIndex) : -1;
      if (cwuLastStepIdx >= 0 && sIdx >= 0 && sIdx < cwuLastStepIdx) break;
      const isCp =
        (s.type === 23 || (s.step && s.step.case === "checkpoint")) &&
        s.status === 3 &&
        !(s.step && s.step.case === "checkpoint" && s.step.value && s.step.value.intentOnly);
      if (isCp) {
        cpStep = s;
        cpStepIdx = sIdx;
        break;
      }
      if (!postCpGenMu && sm && sm.modelUsage) {
        const postIn = Math.max(0, Number(sm.modelUsage.inputTokens || 0)) + Math.max(0, Number(sm.modelUsage.cacheReadTokens || 0));
        if (postIn > 0) postCpGenMu = sm.modelUsage;
      }
    }
    const hasPendingCompaction = !!(cpStep || (lastCompactedArrIdx >= 0 && cwuLastStepIdx >= 0 && lastCompactedArrIdx > cwuLastStepIdx));
    const lastStep = steps.length ? steps[steps.length - 1] : null;
    const lastStatus = lastStep && lastStep.status != null ? Number(lastStep.status) : 0;
    const lastMetaRaw = lastStep && lastStep.metadata ? lastStep.metadata : null;
    const lastSi = lastMetaRaw && lastMetaRaw.sourceTrajectoryStepInfo ? lastMetaRaw.sourceTrajectoryStepInfo : null;
    const lastTs = lastMetaRaw ? tsSec(lastMetaRaw.finishedGeneratingAt || lastMetaRaw.viewableAt || lastMetaRaw.createdAt) : 0;
    const lastOutSig = lastMetaRaw && lastMetaRaw.modelUsage ? String(lastMetaRaw.modelUsage.outputTokens || 0) : "";
    const sig = [
      turnsLen,
      totalCalls,
      cwuUsed,
      cwuMax,
      cwuLastStepIdx,
      cwu && cwu.estimatedAfterCompaction ? 1 : 0,
      lastCompactedArrIdx,
      cpStepIdx,
      steps.length,
      lastSi && lastSi.stepIndex != null ? lastSi.stepIndex : -1,
      lastStatus,
      lastTs,
      lastOutSig
    ].join(":");
    const hit = nativeParseCache.get(normCid);
    if (hit && hit.sig === sig) return hit.res;

    const d = { extra: [] };
    if (cwuMax > 0) {
      let convT = 0;
      let instrT = 0;
      let effUsed = cwuUsed;
      let approxCompacted = false;
      if (cwu && Array.isArray(cwu.tokenGroups)) {
        for (let i = 0; i < cwu.tokenGroups.length; i++) {
          const g = cwu.tokenGroups[i];
          if (g && (g.type === 7 || g.name === "Chat Messages")) {
            convT += Math.max(0, Number(g.numTokens) || 0);
          }
        }
        convT = Math.min(cwuUsed, convT);
        instrT = Math.max(0, cwuUsed - convT);
      } else if (fbCtx) {
        instrT = fbCtx.instrT;
        convT = fbCtx.convT;
      }
      if (hasPendingCompaction && !(cwu && cwu.estimatedAfterCompaction)) {
        if (postCpGenMu) {
          const exactIn = Math.max(0, Number(postCpGenMu.inputTokens || 0)) + Math.max(0, Number(postCpGenMu.cacheReadTokens || 0));
          if (exactIn > 0) {
            effUsed = Math.min(cwuMax, exactIn);
            instrT = Math.min(effUsed, instrT);
            convT = Math.max(0, effUsed - instrT);
          }
        } else {
          const cpMu = cpStep && cpStep.metadata ? cpStep.metadata.modelUsage : null;
          const cpSummaryT = cpMu ? Math.max(0, Number(cpMu.responseOutputTokens || cpMu.outputTokens || 0)) : 0;
          const estConv = Math.min(convT, cpSummaryT > 0 ? cpSummaryT : Math.min(8192, Math.round(cwuMax * 0.02)));
          convT = estConv;
          effUsed = Math.min(cwuUsed, instrT + convT);
          approxCompacted = true;
        }
      }
      const freeT = Math.max(0, cwuMax - effUsed);
      const pfx = approxCompacted ? "~" : "";
      d.approxCompacted = approxCompacted;
      d.compacted =
        approxCompacted ||
        (!!(cwu && cwu.estimatedAfterCompaction) && !postCpGenMu) ||
        (hasPendingCompaction && !postCpGenMu);
      d.ctxPct = Math.max(0, Math.min(100, Math.round((effUsed / cwuMax) * 100)));
      d.ctxUsed = pfx + fmtTok(effUsed);
      d.ctxLimit = fmtTok(cwuMax);
      d.barInstr = Number(((instrT / cwuMax) * 100).toFixed(2));
      d.barConv = Number(((convT / cwuMax) * 100).toFixed(2));
      d.ctxClass = d.ctxPct >= 90 ? "crit" : d.ctxPct >= 75 ? "warn" : "ok";
      d.legInstr = fmtTok(instrT);
      d.legConv = pfx + fmtTok(convT);
      d.legFree = pfx + fmtTok(freeT);
    }

    let acc = nativeAccByCid.get(normCid);
    if (!acc) {
      acc = { seen: new Map(), newIn: 0, cacheIn: 0, out: 0, think: 0, resp: 0 };
      nativeAccByCid.set(normCid, acc);
      if (nativeAccByCid.size > 32) nativeAccByCid.delete(nativeAccByCid.keys().next().value);
    }

    let lastGenStep = null;
    for (let i = 0; i < steps.length; i++) {
      const s = steps[i];
      const meta = s && s.metadata;
      const mu = meta && meta.modelUsage;
      if (!mu) continue;
      lastGenStep = s;
      const si = meta.sourceTrajectoryStepInfo;
      const key = si && si.stepIndex != null ? "s:" + String(si.stepIndex) : String(mu.messageId || meta.modelApiContentId || "i:" + i);
      const newT = Math.max(0, Number(mu.inputTokens || 0));
      const cacheT = Math.max(0, Number(mu.cacheReadTokens || 0));
      const outT = Math.max(0, Number(mu.outputTokens || 0));
      const thinkT = Math.max(0, Number(mu.thinkingOutputTokens || 0));
      const respT = Math.max(0, Number(mu.responseOutputTokens || 0));
      const prev = acc.seen.get(key);
      if (prev) {
        acc.newIn += newT - prev[0];
        acc.cacheIn += cacheT - prev[1];
        acc.out += outT - prev[2];
        acc.think += thinkT - prev[3];
        acc.resp += respT - prev[4];
      } else {
        if (acc.seen.size >= 4000) {
          const oldestKey = acc.seen.keys().next().value;
          acc.seen.delete(oldestKey);
        }
        acc.newIn += newT;
        acc.cacheIn += cacheT;
        acc.out += outT;
        acc.think += thinkT;
        acc.resp += respT;
      }
      acc.seen.set(key, [newT, cacheT, outT, thinkT, respT]);
    }

    let genCount = totalCalls;
    if (lastGenStep && lastGenStep.metadata) {
      const meta = lastGenStep.metadata;
      const mu = meta.modelUsage;
      const si = meta.sourceTrajectoryStepInfo;
      if (!genCount && si && si.metadataIndex != null) genCount = Number(si.metadataIndex) + 1;
      const newT = Math.max(0, Number(mu.inputTokens || 0));
      const cacheT = Math.max(0, Number(mu.cacheReadTokens || 0));
      const inTotal = newT + cacheT;
      if (inTotal > 0) {
        d.inLast = inTotal.toLocaleString("en-US");
        d.newLast = newT.toLocaleString("en-US");
        d.cacheLast = cacheT.toLocaleString("en-US");
        d.hitLast = (cacheT / inTotal) * 100;
      }
      const outT = Math.max(0, Number(mu.outputTokens || 0));
      const thinkT = Math.max(0, Number(mu.thinkingOutputTokens || 0));
      const respT = Math.max(0, Number(mu.responseOutputTokens || 0));
      if (outT > 0) {
        d.outLast = outT.toLocaleString("en-US");
        if (thinkT > 0) {
          d.outLastThink = thinkT.toLocaleString("en-US");
          d.outLastResp = respT.toLocaleString("en-US");
        }
      }
      const tStart = tsSec(meta.createdAt);
      const tFirst = tsSec(meta.viewableAt);
      const tEnd = tsSec(meta.finishedGeneratingAt || meta.completedAt);
      if (tFirst > tStart && tEnd >= tFirst + 0.4) {
        d.ttft = (tFirst - tStart).toFixed(2);
        d.isWait = false;
        if (outT > 0) d.tpsStream = (outT / (tEnd - tFirst)).toFixed(1);
      } else if (tFirst > tStart) {
        d.ttft = (tFirst - tStart).toFixed(2);
        d.isWait = true;
      } else if (tEnd > tStart) {
        d.ttft = (tEnd - tStart).toFixed(2);
        d.isWait = true;
      }
      if (tEnd > tStart) {
        d.callDur = (tEnd - tStart).toFixed(2);
        if (tEnd - tStart > 0.05 && outT > 0) d.tpsE2e = (outT / (tEnd - tStart)).toFixed(1);
      }
      const execId = meta.executionId || "";
      if (execId) {
        let execSteps = 0;
        let execOut = 0;
        let execStart = 0;
        let execEnd = 0;
        for (let i = 0; i < steps.length; i++) {
          const sm = steps[i] && steps[i].metadata;
          if (!sm || !sm.modelUsage || sm.executionId !== execId) continue;
          execSteps++;
          execOut += Math.max(0, Number(sm.modelUsage.outputTokens || 0));
          const cs = tsSec(sm.createdAt);
          const ce = tsSec(sm.finishedGeneratingAt || sm.completedAt);
          if (cs > 0 && (execStart === 0 || cs < execStart)) execStart = cs;
          if (ce > execEnd) execEnd = ce;
        }
        if (execOut > 0) {
          d.turnSteps = String(execSteps);
          d.outTurn = execOut.toLocaleString("en-US");
          if (execStart > 0 && execEnd > execStart) d.turnDur = (execEnd - execStart).toFixed(1);
        }
      }
    }

    if (turnsLen > 0 || genCount > 0) {
      d.turns = String(turnsLen);
      if (genCount > 0) {
        d.calls = String(genCount);
        d.gen = String(genCount);
      }
    }
    if (acc.newIn > 0 || acc.cacheIn > 0) {
      d.inSession = fmtTok(acc.newIn);
      d.cacheSession = fmtTok(acc.cacheIn);
      d.hitSession = (acc.cacheIn / (acc.newIn + acc.cacheIn)) * 100;
    }
    if (acc.out > 0) {
      d.outSession = fmtTok(acc.out);
      if (acc.think > 0) {
        d.outSessionThink = fmtTok(acc.think);
        d.outSessionResp = fmtTok(acc.resp);
      }
    }

    d.recognized = [d.ctxPct, d.tpsStream, d.tpsE2e, d.inLast, d.outLast, d.outTurn, d.inSession, d.outSession].filter(
      (v) => v != null && v !== "" && !(typeof v === "number" && Number.isNaN(v))
    ).length;
    const res = d.recognized > 0 ? { state: "data", data: d, at: Date.now(), seq: ++parseSeq } : { state: "empty" };
    nativeParseCache.set(normCid, { sig, res });
    if (nativeParseCache.size > 24) nativeParseCache.delete(nativeParseCache.keys().next().value);
    return res;
  };
  const readFoldedCtxPct = (cid, scope) => {
    const normCid = cid ? String(cid).trim().toLowerCase() : "";
    const hitNative = normCid ? nativeParseCache.get(normCid) : null;
    if (hitNative && hitNative.res.state === "data" && Number.isFinite(hitNative.res.data?.ctxPct)) {
      return hitNative.res.data.ctxPct;
    }
    const nativeRes = normCid ? extractNativeMetrics(normCid, scope) : null;
    if (nativeRes && nativeRes.state === "data" && Number.isFinite(nativeRes.data?.ctxPct)) {
      return nativeRes.data.ctxPct;
    }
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
  const getParsed = (cid, scope) => {
    const nativeRes = extractNativeMetrics(cid, scope);
    if (nativeRes && nativeRes.state === "data") return nativeRes;
    const store = window.__ag_metrics_by_id;
    const payload = store && store[cid];
    if (!payload) return nativeRes || { state: "empty" };
    if (!payload.hasData) return nativeRes || { state: payload.dbFound === false ? "waiting" : "empty" };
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
  let _hostStoreUnsub = null;
  let _hostQuotaFn = null;
  let _localQuotaGroups = null;
  let _localQuotaAt = 0;
  let _lastQueriesRef = null;
  let _lastStoreQuotaAt = 0;
  let _quotaInFlight = false;
  let _quotaSig = "";

  const readStoreQuotaEntry = (store) => {
    if (!store || typeof store.getState !== "function") return null;
    try {
      const queries = store.getState()?.modelQuotaApi?.queries;
      if (!queries || typeof queries !== "object") return null;
      let best = null;
      let bestAt = 0;
      const entries = Object.values(queries);
      for (let i = 0; i < entries.length; i++) {
        const q = entries[i];
        if (!q || q.data?.readFailed || !Array.isArray(q.data?.groups) || !q.data.groups.length) continue;
        const at = Number(q.fulfilledTimeStamp) || 0;
        if (at > bestAt || (!best && at === 0)) {
          best = q.data.groups;
          bestAt = at;
        }
      }
      return best ? { groups: best, at: bestAt } : null;
    } catch {
      return null;
    }
  };

  let _lastUserStatusRef = null;
  const subscribeHostStore = (store) => {
    if (!store || _hostStoreUnsub || typeof store.subscribe !== "function") return;
    try {
      const initSt = store.getState();
      _lastQueriesRef = initSt?.modelQuotaApi?.queries || null;
      _lastUserStatusRef = initSt?.userStatus || null;
      _hostStoreUnsub = store.subscribe(() => {
        let st = null;
        try {
          st = store.getState();
        } catch {
          return;
        }
        const nextUser = st?.userStatus || null;
        if (nextUser && nextUser !== _lastUserStatusRef) {
          _lastUserStatusRef = nextUser;
          kick();
        }
        const queries = st?.modelQuotaApi?.queries || null;
        if (!queries || queries === _lastQueriesRef) return;
        _lastQueriesRef = queries;
        const entry = readStoreQuotaEntry(store);
        if (!entry || entry.at <= 0 || entry.at <= _localQuotaAt || entry.at <= _lastStoreQuotaAt) return;
        _lastStoreQuotaAt = entry.at;
        _localQuotaGroups = entry.groups;
        _localQuotaAt = entry.at;
        const nextSig = computeQuotaSig(entry.groups);
        if (nextSig && nextSig !== _quotaSig) {
          _quotaSig = nextSig;
          kick();
        }
      });
    } catch {}
  };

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
          subscribeHostStore(_hostStore);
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
            const resetMin =
              b.resetTime && b.resetTime.seconds != null && Number.isFinite(Number(b.resetTime.seconds))
                ? String(Math.floor(Number(b.resetTime.seconds) / 60))
                : "";
            return `${b.bucketId || b.window || ""}:${frac}:${b.disabled ? 1 : 0}:${resetMin}`;
          })
          .join(",");
        return `${g.displayName || ""}[${bs}]`;
      })
      .join(";");
  };

  let sbUsageBtn = null;
  let sbUsagePop = null;
  let sbUsagePopOpen = false;
  let sbUsagePopSig = "";
  let sbAccSig = "";

  const normalizePlanLabel = (u) => {
    if (!u || typeof u !== "object") return "";
    const tierName = String(u.userTier?.name || "").trim();
    const tierId = String(u.userTier?.id || "").trim().toLowerCase();
    const planInfo = u.planStatus?.planInfo;
    const rawPlan = String(planInfo?.planName || "").trim();
    const g1 = String(u.g1Tier || "").trim();
    const combined = `${tierName} ${tierId} ${g1}`.toLowerCase();
    if (combined.includes("ultra")) return "Ultra";
    if (planInfo?.isEnterprise || combined.includes("enterprise")) return "Enterprise";
    if (planInfo?.isTeams || combined.includes("team")) return "Team";
    if (combined.includes("pro") || rawPlan.toLowerCase() === "pro" || u.pro === true) return "Pro";
    if (combined.includes("free") || combined.includes("standard") || rawPlan.toLowerCase() === "free") return "Free";
    const cleaned = (tierName || rawPlan || g1)
      .replace(/^(?:google\s+ai|antigravity|gemini)\s+/i, "")
      .replace(/\s+tier$/i, "")
      .trim();
    return cleaned.slice(0, 18);
  };

  const readHostAccountInfo = () => {
    if (window.__cdMockAccount && typeof window.__cdMockAccount === "object") {
      const m = window.__cdMockAccount;
      const mName = String(m.name || "").trim();
      const mPlan = String(m.plan || "").trim();
      if (!mName && !mPlan) return null;
      const mInitial = mName ? Array.from(mName)[0].toUpperCase() : "A";
      return { name: mName, plan: mPlan, photo: String(m.photo || "").trim(), initial: mInitial };
    }
    ensureHostBridges();
    if (!_hostStore || typeof _hostStore.getState !== "function") return null;
    let u = null;
    try {
      u = _hostStore.getState()?.userStatus || null;
    } catch {
      return null;
    }
    if (!u || typeof u !== "object") return null;
    let name = String(u.name || "").trim();
    if (!name && u.email) {
      const em = String(u.email).trim();
      const at = em.indexOf("@");
      name = at > 0 ? em.slice(0, at) : em;
    }
    const plan = normalizePlanLabel(u);
    if (!name && !plan) return null;
    const rawPhoto = String(u.profilePictureUrl || "").trim();
    const photo = /^(?:data:image\/|https?:\/\/)/i.test(rawPhoto) ? rawPhoto : "";
    const chars = Array.from(name || plan);
    const initial = chars.length ? chars[0].toUpperCase() : "A";
    return { name: name || plan, plan: name ? plan : "", photo, initial };
  };

  const ensureSidebarAccountFooter = (settingsBtn) => {
    if (!settingsBtn) return;
    const acc = readHostAccountInfo();
    if (!acc) {
      const oldUi = settingsBtn.querySelector('[data-cd-sb-acc-ui="1"]');
      if (oldUi) oldUi.remove();
      if (settingsBtn.hasAttribute("data-cd-sb-acc")) settingsBtn.removeAttribute("data-cd-sb-acc");
      sbAccSig = "";
      return;
    }
    const sig = `${acc.name}\x00${acc.plan}\x00${acc.initial}\x00${acc.photo ? acc.photo.length : 0}`;
    let wrap = settingsBtn.querySelector('[data-cd-sb-acc-ui="1"]');
    if (settingsBtn.getAttribute("data-cd-sb-acc") !== "1") settingsBtn.setAttribute("data-cd-sb-acc", "1");
    if (wrap && sbAccSig === sig) return;
    sbAccSig = sig;
    if (!wrap) {
      wrap = document.createElement("span");
      wrap.className = "cd-sb-acc-wrap";
      wrap.setAttribute("data-cd-sb-acc-ui", "1");
      wrap.setAttribute("data-ag-plugin-ui", "1");
      wrap.setAttribute("data-ag-no-i18n", "1");
      settingsBtn.appendChild(wrap);
    }
    const avHtml = acc.photo
      ? `<span class="cd-sb-acc-av" data-has-img="1"><img class="cd-sb-acc-img" src="${esc(acc.photo)}" alt="" draggable="false"></span>`
      : `<span class="cd-sb-acc-av"><span class="cd-sb-acc-init">${esc(acc.initial)}</span></span>`;
    const planHtml = acc.plan
      ? `<span class="cd-sb-acc-dot" aria-hidden="true">·</span><span class="cd-sb-acc-plan">${esc(acc.plan)}</span>`
      : "";
    wrap.innerHTML = `${avHtml}<span class="cd-sb-acc-words"><span class="cd-sb-acc-name">${esc(acc.name)}</span>${planHtml}</span><svg class="cd-sb-acc-caret" width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const imgEl = wrap.querySelector(".cd-sb-acc-img");
    if (imgEl) {
      imgEl.addEventListener(
        "error",
        () => {
          const av = imgEl.parentElement;
          if (!av) return;
          av.removeAttribute("data-has-img");
          av.innerHTML = `<span class="cd-sb-acc-init">${esc(acc.initial)}</span>`;
        },
        { once: true }
      );
    }
    const ariaTxt = acc.plan ? `${acc.name} · ${acc.plan}` : acc.name;
    if (settingsBtn.getAttribute("aria-label") !== ariaTxt) settingsBtn.setAttribute("aria-label", ariaTxt);
  };
  const refreshQuotaIfNeeded = (force) => {
    if (Array.isArray(window.__cdMockQuotaGroups)) {
      _localQuotaGroups = window.__cdMockQuotaGroups;
      _quotaSig = computeQuotaSig(_localQuotaGroups);
      return _localQuotaGroups;
    }
    ensureHostBridges();
    const storeEntry = readStoreQuotaEntry(_hostStore);
    if (storeEntry && ((storeEntry.at > 0 && storeEntry.at > _localQuotaAt) || !_localQuotaGroups)) {
      _localQuotaGroups = storeEntry.groups;
      if (storeEntry.at > _localQuotaAt) _localQuotaAt = storeEntry.at;
      if (storeEntry.at > _lastStoreQuotaAt) _lastStoreQuotaAt = storeEntry.at;
      _quotaSig = computeQuotaSig(_localQuotaGroups);
    }
    const now = Date.now();
    const stale = !_localQuotaGroups || now - _localQuotaAt > (force ? 4000 : 45000);
    if ((open || sbUsagePopOpen || !_localQuotaGroups) && stale && !_quotaInFlight && _hostQuotaFn) {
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

  const fmtQuotaBucketTitle = (bucket, singleGroup) => {
    const w = String(bucket.window || "").trim().toLowerCase();
    if (w === "5h") return T.fiveHourLimit;
    if (w === "weekly") return singleGroup ? T.weeklyAll : T.weeklyLimit;
    if (w === "daily") return T.dailyLimit;
    const m = w.match(/^(\d+)([smhd])$/);
    if (m) {
      const uMap = { s: T.unitS, m: T.unitM, h: T.unitH, d: T.unitD };
      return T.timedLimit.replace("{n}", m[1]).replace("{u}", uMap[m[2]] || m[2]);
    }
    return bucket.displayName || w || "—";
  };

  const fmtQuotaResetClock = (bucket) => {
    if (bucket.disabled || !bucket.resetTime || bucket.resetTime.seconds == null) return "";
    const targetMs = Number(bucket.resetTime.seconds) * 1000;
    if (!Number.isFinite(targetMs)) return "";
    if (targetMs - Date.now() <= 60000) return T.resetsSoon;
    try {
      const d = new Date(targetMs);
      const loc = lang === "en" ? "en-US" : lang;
      const dayPart = d.toLocaleDateString(loc, { weekday: "short" });
      const timePart = d.toLocaleTimeString(loc, {
        hour: "numeric",
        minute: "2-digit",
        hour12: lang === "en"
      });
      return T.resetsAt.replace("{t}", `${dayPart} ${timePart}`);
    } catch {
      return fmtQuotaReset(bucket);
    }
  };

  const collectQuotaBuckets = (groups, modelLabel) => {
    if (!Array.isArray(groups) || !groups.length) return { valid: [], peakUsed: null, peakTier: "accent" };
    const valid = groups.filter((g) => Array.isArray(g.buckets) && g.buckets.length > 0);
    if (!valid.length) return { valid: [], peakUsed: null, peakTier: "accent" };
    const isGemModel = /gemini/i.test(modelLabel || "");
    let peakUsed = null;
    valid.forEach((grp) => {
      const grpIsGem = /gemini/i.test(grp.displayName || "");
      (grp.buckets || []).forEach((b) => {
        if (b.disabled) return;
        const hasFrac = b.remaining && b.remaining.case === "remainingFraction" && Number.isFinite(Number(b.remaining.value));
        if (!hasFrac) return;
        const frac = Math.max(0, Math.min(1, Number(b.remaining.value)));
        const used = Math.round((1 - frac) * 100);
        if (peakUsed == null || (grpIsGem === isGemModel && used > peakUsed)) {
          peakUsed = used;
        }
      });
    });
    const peakTier = peakUsed == null ? "accent" : peakUsed >= 90 ? "bad" : peakUsed >= 75 ? "warn" : "accent";
    return { valid, peakUsed, peakTier };
  };

  const buildQuotaSection = (groups, modelLabel) => {
    const { valid, peakUsed, peakTier } = collectQuotaBuckets(groups, modelLabel);
    if (!valid.length) return null;
    const singleGroup = valid.length === 1;
    let body = "";
    valid.forEach((grp) => {
      const grpName = fmtQuotaGroupTitle(grp.displayName);
      if (grpName) body += `<div class="cd-q-grp">${esc(grpName)}</div>`;
      const sorted = [...(grp.buckets || [])].sort((a, b) => {
        const aw = String(a.window || "").toLowerCase();
        const bw = String(b.window || "").toLowerCase();
        if (aw === "5h" && bw !== "5h") return -1;
        if (bw === "5h" && aw !== "5h") return 1;
        return 0;
      });
      sorted.forEach((b) => {
        const hasFrac = b.remaining && b.remaining.case === "remainingFraction" && Number.isFinite(Number(b.remaining.value));
        const frac = hasFrac ? Math.max(0, Math.min(1, Number(b.remaining.value))) : null;
        const usedPct = frac == null ? null : Math.round((1 - frac) * 100);
        const disabled = !!b.disabled;
        const title = fmtQuotaBucketTitle(b, singleGroup);
        const resetTxt = fmtQuotaResetClock(b);
        const pctCompact = usedPct == null ? "—" : `${usedPct}%`;
        const pctFull = usedPct == null ? "—" : T.pctUsed.replace("{p}", String(usedPct));
        const tip = resetTxt ? `${pctFull} · ${resetTxt}` : pctFull;
        const tier = disabled ? "dis" : usedPct == null ? "accent" : usedPct >= 90 ? "bad" : usedPct >= 75 ? "warn" : "accent";
        const barPct = disabled ? 0 : usedPct == null ? 0 : usedPct > 0 ? Math.max(2, usedPct) : 0;
        const valCls = disabled
          ? "cd-q-pct cd-q-dis"
          : tier === "bad"
            ? "cd-q-pct cd-q-bad"
            : tier === "warn"
              ? "cd-q-pct cd-q-warn"
              : "cd-q-pct";
        const barHtml = frac == null ? "" : `<div class="cd-q-bar cd-q-bar-${tier}"><i style="transform:scaleX(${sx(barPct)})"></i></div>`;
        body += `<div class="cd-q-row${disabled ? " cd-q-row-dis" : ""}" title="${esc(tip)}"><div class="cd-q-main"><span class="cd-q-lbl">${esc(title)}</span><span class="cd-q-right">${resetTxt ? `<span class="cd-q-rst">${esc(resetTxt)}</span>` : ""}<span class="${valCls}">${esc(pctCompact)}</span></span></div>${barHtml}</div>`;
      });
    });
    const hTxtCls = peakTier === "accent" ? "cd-q-hd-pct" : `cd-q-hd-pct cd-tier-txt-${peakTier}`;
    const meta =
      peakUsed == null
        ? ""
        : `<span class="${hTxtCls}">${peakUsed}%</span><span class="cd-minibar cd-tier-${peakTier}"><i style="transform:scaleX(${sx(peakUsed > 0 ? Math.max(4, peakUsed) : 0)})"></i></span>`;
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
  const buildFootHtml = (metaText) => (metaText ? `<div class="cd-foot"><span>${esc(metaText)}</span></div>` : "");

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
        parts.push(buildFootHtml(T.rawNote));
        return parts.join("");
      }
      parts.push(`<div class="cd-empty">${esc(res.state === "waiting" ? T.waiting : T.empty)}</div>`);
      if (qSec) addSec("quota", T.quota, qSec.meta, qSec.body, "cd-sec-quota-bottom");
      parts.push(buildFootHtml(""));
      return parts.join("");
    }

    const hasDirectPct = Number.isFinite(d.ctxPct);
    const pct = hasDirectPct ? d.ctxPct : Number.isFinite(info.officialCtxPct) ? info.officialCtxPct : null;
    const ctxCls = d.ctxClass || (pct != null ? (pct >= 90 ? "crit" : pct >= 75 ? "warn" : "ok") : "ok");
    const compactedTag = d.compacted && T.compactedBadge ? `<span class="cd-tier-txt-good">${esc(T.compactedBadge)}</span>` : "";
    const pctPrefix = d.approxCompacted ? "~" : "";
    const ctxMeta =
      pct == null
        ? ""
        : `${compactedTag}<span>${pctPrefix}${pct}%</span><span class="cd-minibar cd-ctx-${ctxCls}"><i style="transform:scaleX(${sx(pct > 0 ? Math.max(4, pct) : 0)})"></i></span>`;
    const instrPct = Math.max(0, Math.min(100, Number(d.barInstr) || 0));
    const totalPct = hasDirectPct
      ? Math.max(instrPct, Math.min(100, instrPct + Math.max(0, Number(d.barConv) || 0)))
      : pct != null
        ? Math.max(0, Math.min(100, pct))
        : 0;
    if (pct != null || d.ctxUsed || d.legInstr || d.legConv) {
      let ctxBody = `<div class="cd-stack cd-ctx-${ctxCls}"><span class="cd-seg-conv" style="transform:scaleX(${sx(totalPct)})"></span><span class="cd-seg-instr" style="transform:scaleX(${sx(instrPct)})"></span></div>`;
      if (d.legInstr) ctxBody += row(null, T.instr, d.legInstr, { swatch: "instr" });
      if (d.legConv) ctxBody += row(null, T.conv, d.legConv, { swatch: "conv" });
      if (d.legFree) ctxBody += row(null, T.free, d.legFree, { swatch: "free" });
      if (d.ctxUsed) ctxBody += row("layers", T.window, "", { valueHtml: `<b>${esc(d.ctxUsed)}</b> / ${esc(d.ctxLimit)}` });
      addSec("context", T.context, ctxMeta, ctxBody, `cd-ctx-${ctxCls}`);
    }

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
    parts.push(buildFootHtml(`${T.updated} ${time}${genText}`));
    return parts.join("");
  };

  const rails = new Map();
  const onRailClick = (event) => {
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
      delete sec._cdPartHtml;
    });
    for (const [, state] of rails) state.html = "";
  };

  let pendingNarrowRaf = 0;
  const pendingNarrowUpdates = new Map();
  const flushNarrowUpdates = () => {
    pendingNarrowRaf = 0;
    if (document.hidden) {
      pendingNarrowUpdates.clear();
      return;
    }
    if (document.querySelector('[data-testid="pointer-drag-shield"]')) {
      pendingNarrowRaf = requestAnimationFrame(flushNarrowUpdates);
      return;
    }
    for (const [host, narrow] of pendingNarrowUpdates) {
      const state = rails.get(host);
      if (!state || !host.isConnected || narrow === state.narrow) continue;
      state.narrow = narrow;
      if (narrow) {
        state.rail.setAttribute("data-cd-narrow", "");
        host.removeAttribute("data-cd-rail-host");
      } else {
        state.rail.removeAttribute("data-cd-narrow");
        host.setAttribute("data-cd-rail-host", "");
      }
    }
    pendingNarrowUpdates.clear();
  };

  const resizeObserver = new ResizeObserver((entries) => {
    let anyChange = false;
    for (const entry of entries) {
      const state = rails.get(entry.target);
      if (!state) continue;
      const narrow = entry.contentRect.width < RAIL_W + MIN_CHAT_W;
      if (narrow !== state.narrow) {
        pendingNarrowUpdates.set(entry.target, narrow);
        anyChange = true;
      } else {
        pendingNarrowUpdates.delete(entry.target);
      }
    }
    if (anyChange && !pendingNarrowRaf) {
      pendingNarrowRaf = requestAnimationFrame(flushNarrowUpdates);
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

  const railScratchTpl = document.createElement("template");
  const railChildKey = (el) => {
    if (!el || el.nodeType !== 1) return "";
    const sec = el.getAttribute("data-cd-sec");
    return sec ? "sec:" + sec : "cls:" + (el.className || el.tagName);
  };
  const morphRailElement = (live, next) => {
    if (live.tagName !== next.tagName) {
      live.replaceWith(next.cloneNode(true));
      return;
    }
    const prevAttrs = live.attributes;
    for (let i = prevAttrs.length - 1; i >= 0; i--) {
      const name = prevAttrs[i].name;
      if (!next.hasAttribute(name)) live.removeAttribute(name);
    }
    const nextAttrs = next.attributes;
    for (let i = 0; i < nextAttrs.length; i++) {
      const a = nextAttrs[i];
      if (live.getAttribute(a.name) !== a.value) live.setAttribute(a.name, a.value);
    }
    const lNodes = live.childNodes;
    const nNodes = next.childNodes;
    if (lNodes.length !== nNodes.length) {
      live.replaceChildren(...Array.from(nNodes, (n) => n.cloneNode(true)));
      return;
    }
    for (let i = 0; i < nNodes.length; i++) {
      const ln = lNodes[i];
      const nn = nNodes[i];
      if (ln.nodeType !== nn.nodeType) {
        live.replaceChild(nn.cloneNode(true), ln);
      } else if (ln.nodeType === 3) {
        if (ln.nodeValue !== nn.nodeValue) ln.nodeValue = nn.nodeValue;
      } else if (ln.nodeType === 1) {
        if (ln.tagName !== nn.tagName) live.replaceChild(nn.cloneNode(true), ln);
        else morphRailElement(ln, nn);
      }
    }
  };
  const patchRailInner = (inner, html) => {
    if (!inner.firstElementChild) {
      inner.innerHTML = html;
      Array.from(inner.children).forEach((el) => {
        el._cdPartHtml = el.outerHTML;
      });
      return;
    }
    railScratchTpl.innerHTML = html;
    const nextKids = Array.from(railScratchTpl.content.children);
    const liveKids = Array.from(inner.children);
    let sameOrder = liveKids.length === nextKids.length;
    if (sameOrder) {
      for (let i = 0; i < nextKids.length; i++) {
        if (railChildKey(liveKids[i]) !== railChildKey(nextKids[i])) {
          sameOrder = false;
          break;
        }
      }
    }
    if (!sameOrder) {
      inner.replaceChildren(...nextKids);
      Array.from(inner.children).forEach((el) => {
        el._cdPartHtml = el.outerHTML;
      });
      return;
    }
    for (let i = 0; i < nextKids.length; i++) {
      const nextHtml = nextKids[i].outerHTML;
      if (liveKids[i]._cdPartHtml !== nextHtml) {
        morphRailElement(liveKids[i], nextKids[i]);
        liveKids[i]._cdPartHtml = nextHtml;
      }
    }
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
    const res = cid ? getParsed(cid, host) : { state: "empty" };
    const modelBtn = host.querySelector('[data-testid="model-selector-trigger"]');
    const model = modelBtn ? modelBtn.getAttribute("data-model-label") || modelBtn.textContent.trim() : "";
    const sidebarRow = cid ? document.querySelector(`[data-testid="conversation-row-sidebar"][data-cascade-id="${cid}"]`) : null;
    const live = !!(
      host.querySelector('[data-testid="input-cancel-button"], [data-testid="agent-loading"], [data-testid="ephemeral-tool-status"], [data-turn-content="latest"] .animate-shimmer-text') ||
      (sidebarRow && sidebarRow.querySelector('[data-testid="status-loading-spinner"]'))
    );
    const ctxPct = res.state === "data" && Number.isFinite(res.data?.ctxPct) ? NaN : officialCtxPct(host);
    const quotaGroups = refreshQuotaIfNeeded(false);
    const resetMinBucket = Math.floor(Date.now() / 60000);
    const key = [cid, res.state, res.seq || res.at || 0, model, live ? 1 : 0, ctxPct, lang, _quotaSig, resetMinBucket].join("|");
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
      patchRailInner(state.inner, html);
    }
  };

  const hasOverviewPanel = (host) => {
    const p = host.querySelector(':scope > .animate-overview-panel, [data-testid="overview-panel"]');
    return !!(p && p.offsetWidth > 0 && p.offsetHeight > 0);
  };
  const OVERVIEW_MODES = {
    "overview-panel-host-gutter": "gutter",
    "overview-panel-host-sibling": "sibling",
    "overview-panel-host-overlay": "overlay"
  };
  const syncOverviewMode = (host) => {
    const p = host.querySelector(":scope > .animate-overview-panel");
    let mode = p ? OVERVIEW_MODES[p.getAttribute("data-testid") || ""] || "" : "";
    if (mode && (p.classList.contains("bg-transparent") || p.getAttribute("data-cards-overlay") === "true")) mode = "cards";
    if (mode) {
      if (host.getAttribute("data-cd-overview-mode") !== mode) host.setAttribute("data-cd-overview-mode", mode);
    } else if (host.hasAttribute("data-cd-overview-mode")) {
      host.removeAttribute("data-cd-overview-mode");
    }
  };
  const syncOverviewState = (host, state, preOv) => {
    syncOverviewMode(host);
    const ov = typeof preOv === "boolean" ? preOv : hasOverviewPanel(host);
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

  const toolbarCircleOffset = (pct) => {
    const r = 6;
    const circ = 2 * Math.PI * r;
    const clamped = Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : 0;
    const visFrac = clamped > 0 ? Math.max(0.06, clamped / 100) : 0;
    return (circ * (1 - visFrac)).toFixed(2);
  };
  const toolbarCircleHtml = (pct) => {
    const r = 6;
    const circ = (2 * Math.PI * r).toFixed(2);
    const offset = toolbarCircleOffset(pct);
    return `<span class="cd-rail-ring-wrap"><svg class="cd-rail-ring-svg" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle class="cd-rail-ring-trk" cx="8" cy="8" r="${r}"/><circle class="cd-rail-ring-arc" cx="8" cy="8" r="${r}" stroke-dasharray="${circ}" stroke-dashoffset="${offset}"/></svg></span>`;
  };
  const readActiveCtxPct = (bar) => {
    const pane = (bar && bar.closest && bar.closest('[data-testid="overview-panel-host"]')) || document;
    const view = pane.querySelector('[data-testid="conversation-view"]');
    const cid = view ? (view.getAttribute("data-cascade-id") || "").toLowerCase() : "";
    if (cid) {
      if (!open) {
        const fastPct = readFoldedCtxPct(cid, pane);
        if (Number.isFinite(fastPct)) return fastPct;
      }
      const parsed = getParsed(cid, pane);
      if (parsed.state === "data" && Number.isFinite(parsed.data?.ctxPct)) return parsed.data.ctxPct;
    }
    const direct = officialCtxPct(pane);
    if (Number.isFinite(direct)) return direct;
    return NaN;
  };
  const toolbarButtons = new Set();
  const updateToolbarButtons = () => {
    const active = open && !anyOverviewOpen();
    const activeStr = active ? "true" : "false";
    toolbarButtons.forEach((btn) => {
      if (btn.getAttribute("aria-pressed") !== activeStr) btn.setAttribute("aria-pressed", activeStr);
      if (btn.classList.contains("cd-rail-btn-on") !== active) btn.classList.toggle("cd-rail-btn-on", active);
      const bar = btn.closest && btn.closest('[data-testid="pane-titlebar-toolbar"]');
      const pct = readActiveCtxPct(bar);
      const tier = Number.isFinite(pct) ? (pct >= 90 ? "crit" : pct >= 75 ? "warn" : "ok") : "idle";
      if (btn.getAttribute("data-cd-ctx-tier") !== tier) btn.setAttribute("data-cd-ctx-tier", tier);
      const pctKey = Number.isFinite(pct) ? String(pct) : "na";
      if (btn.getAttribute("data-cd-ctx-pct") !== pctKey) {
        btn.setAttribute("data-cd-ctx-pct", pctKey);
        const arc = btn.querySelector(".cd-rail-ring-arc");
        if (arc) arc.setAttribute("stroke-dashoffset", toolbarCircleOffset(pct));
        else btn.innerHTML = toolbarCircleHtml(pct);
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
  };

  const SB_RING_CIRC = 2 * Math.PI * 6;
  const sbRingOffset = (usedPct) => {
    const p = Number.isFinite(usedPct) ? Math.max(0, Math.min(100, usedPct)) : 0;
    return (SB_RING_CIRC * (1 - p / 100)).toFixed(2);
  };
  const closeSidebarQuotaPopover = () => {
    sbUsagePopOpen = false;
    sbUsagePopSig = "";
    if (sbUsageBtn) sbUsageBtn.setAttribute("aria-expanded", "false");
    if (sbUsagePop) {
      sbUsagePop.remove();
      sbUsagePop = null;
    }
    document.removeEventListener("pointerdown", onSbPopOutside, true);
    window.removeEventListener("keydown", onSbPopKey, true);
  };
  function onSbPopOutside(ev) {
    const t = ev && ev.target;
    if (!t) return;
    if (sbUsagePop && sbUsagePop.contains(t)) return;
    if (sbUsageBtn && sbUsageBtn.contains(t)) return;
    closeSidebarQuotaPopover();
  }
  function onSbPopKey(ev) {
    if (ev && ev.key === "Escape") closeSidebarQuotaPopover();
  }
  const renderSidebarQuotaPopover = () => {
    if (!sbUsagePopOpen || !sbUsageBtn || !sbUsageBtn.isConnected) return;
    const modelEl = document.querySelector('[data-testid="model-selector-trigger"]');
    const modelLabel = modelEl ? (modelEl.textContent || "").trim() : "";
    const groups = refreshQuotaIfNeeded(false);
    const { valid } = collectQuotaBuckets(groups, modelLabel);
    const accInfo = readHostAccountInfo();
    const popPlan = accInfo && accInfo.plan ? accInfo.plan : "";
    const sig = `${lang}|${popPlan}|${_quotaSig}|${valid.length}`;
    if (!sbUsagePop || !sbUsagePop.isConnected) {
      sbUsagePop = document.createElement("div");
      sbUsagePop.className = "cd-sb-usage-pop";
      sbUsagePop.setAttribute("data-cd-sb-usage-pop", "1");
      sbUsagePop.setAttribute("data-ag-no-i18n", "1");
      sbUsagePop.setAttribute("role", "dialog");
      sbUsagePop.setAttribute("aria-label", T.planLimits);
      document.body.appendChild(sbUsagePop);
      sbUsagePopSig = "";
    }
    const r = sbUsageBtn.getBoundingClientRect();
    const sb = sbUsageBtn.closest(".bg-sidebar");
    const sbRect = sb ? sb.getBoundingClientRect() : r;
    sbUsagePop.style.left = `${Math.max(10, Math.round(sbRect.left + 10))}px`;
    sbUsagePop.style.bottom = `${Math.max(46, Math.round(window.innerHeight - r.top + 8))}px`;
    if (sbUsagePopSig === sig) return;
    sbUsagePopSig = sig;
    let rowsHtml = "";
    if (!valid.length) {
      rowsHtml = `<div class="cd-sb-pop-empty">${esc(T.noQuotaData)}</div>`;
    } else {
      const singleGroup = valid.length === 1;
      valid.forEach((grp) => {
        const grpName = fmtQuotaGroupTitle(grp.displayName);
        if (!singleGroup && grpName) rowsHtml += `<div class="cd-sb-pop-grp">${esc(grpName)}</div>`;
        const sorted = [...(grp.buckets || [])].sort((a, b) => {
          const aw = String(a.window || "").toLowerCase();
          const bw = String(b.window || "").toLowerCase();
          if (aw === "5h" && bw !== "5h") return -1;
          if (bw === "5h" && aw !== "5h") return 1;
          return 0;
        });
        sorted.forEach((b) => {
          const hasFrac = b.remaining && b.remaining.case === "remainingFraction" && Number.isFinite(Number(b.remaining.value));
          const frac = hasFrac ? Math.max(0, Math.min(1, Number(b.remaining.value))) : null;
          const usedPct = frac == null ? null : Math.round((1 - frac) * 100);
          const disabled = !!b.disabled;
          const title = fmtQuotaBucketTitle(b, singleGroup);
          const resetTxt = fmtQuotaResetClock(b);
          const pctTxt = usedPct == null ? "—" : `${usedPct}%`;
          const tier = disabled ? "dis" : usedPct == null ? "accent" : usedPct >= 90 ? "bad" : usedPct >= 75 ? "warn" : "accent";
          const pctCls = tier === "bad" ? "cd-sb-pop-pct cd-q-bad" : tier === "warn" ? "cd-sb-pop-pct cd-q-warn" : "cd-sb-pop-pct";
          const barPct = disabled || usedPct == null ? 0 : usedPct > 0 ? Math.max(2, usedPct) : 0;
          rowsHtml += `<div class="cd-sb-pop-row"><div class="cd-sb-pop-meta"><span class="cd-sb-pop-lbl">${esc(title)}</span><span class="cd-sb-pop-rhs">${resetTxt ? `<span class="cd-sb-pop-rst">${esc(resetTxt)}</span>` : ""}<span class="${pctCls}">${esc(pctTxt)}</span></span></div><div class="cd-sb-pop-bar cd-q-bar-${tier}"><i style="transform:scaleX(${sx(barPct)})"></i></div></div>`;
        });
      });
    }
    const popTitleHtml = popPlan ? `${esc(T.planLimits)} · ${esc(popPlan)}` : esc(T.planLimits);
    sbUsagePop.innerHTML = `<div class="cd-sb-pop-hd"><span class="cd-sb-pop-title">${popTitleHtml}</span><button type="button" class="cd-sb-pop-all" data-cd-sb-see-all="1"><span>${esc(T.seeAll)}</span><span aria-hidden="true">→</span></button></div><div class="cd-sb-pop-bd">${rowsHtml}</div>`;
    const seeAllBtn = sbUsagePop.querySelector('[data-cd-sb-see-all="1"]');
    if (seeAllBtn) {
      seeAllBtn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        closeSidebarQuotaPopover();
        if (!open || anyOverviewOpen()) toggleRailOpen();
      });
    }
  };
  const ensureSidebarQuotaRing = () => {
    const settingsBtn = document.querySelector('[data-cd-sb-foot="1"] [data-testid="settings-button"], .bg-sidebar [data-testid="settings-button"]');
    const rowHost = settingsBtn && settingsBtn.parentElement;
    if (!rowHost) return;
    ensureSidebarAccountFooter(settingsBtn);
    if (!sbUsageBtn || !sbUsageBtn.isConnected || sbUsageBtn.parentElement !== rowHost) {
      const existing = rowHost.querySelector('[data-cd-sb-usage-btn="1"]');
      if (existing) {
        sbUsageBtn = existing;
      } else {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "cd-sb-usage-btn";
        btn.setAttribute("data-cd-sb-usage-btn", "1");
        btn.setAttribute("data-ag-no-i18n", "1");
        btn.setAttribute("aria-expanded", "false");
        btn.setAttribute("aria-label", T.viewLimits);
        btn.setAttribute("title", T.viewLimits);
        btn.innerHTML = `<svg class="cd-sb-usage-svg" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><circle class="cd-sb-usage-trk" cx="7" cy="7" r="6"/><circle class="cd-sb-usage-arc" cx="7" cy="7" r="6" stroke-dasharray="${SB_RING_CIRC.toFixed(2)}" stroke-dashoffset="${SB_RING_CIRC.toFixed(2)}"/></svg>`;
        btn.addEventListener("pointerenter", () => refreshQuotaIfNeeded(false), { passive: true });
        btn.addEventListener("click", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if (sbUsagePopOpen) {
            closeSidebarQuotaPopover();
          } else {
            sbUsagePopOpen = true;
            btn.setAttribute("aria-expanded", "true");
            refreshQuotaIfNeeded(true);
            renderSidebarQuotaPopover();
            document.addEventListener("pointerdown", onSbPopOutside, true);
            window.addEventListener("keydown", onSbPopKey, true);
          }
        });
        rowHost.appendChild(btn);
        sbUsageBtn = btn;
      }
    }
    const modelEl = document.querySelector('[data-testid="model-selector-trigger"]');
    const modelLabel = modelEl ? (modelEl.textContent || "").trim() : "";
    const groups = refreshQuotaIfNeeded(false);
    const { peakUsed, peakTier } = collectQuotaBuckets(groups, modelLabel);
    if (sbUsageBtn.getAttribute("data-tier") !== peakTier) sbUsageBtn.setAttribute("data-tier", peakTier);
    const arc = sbUsageBtn.querySelector(".cd-sb-usage-arc");
    if (arc) {
      const off = sbRingOffset(peakUsed);
      if (arc.getAttribute("stroke-dashoffset") !== off) arc.setAttribute("stroke-dashoffset", off);
    }
    const tip = peakUsed != null ? `${T.planLimits} · ${peakUsed}%` : T.viewLimits;
    if (sbUsageBtn.getAttribute("title") !== tip) {
      sbUsageBtn.setAttribute("title", tip);
      sbUsageBtn.setAttribute("aria-label", tip);
    }
    if (sbUsagePopOpen) renderSidebarQuotaPopover();
  };

  let switchDeferTimer = 0;
  const tick = (force) => {
    if (document.hidden && force !== true) return;
    if (force !== true) {
      const pendingSw = _bus.pendingSwitchTarget;
      const switching =
        (pendingSw && performance.now() - pendingSw.at < 260) ||
        !!document.querySelector('[data-testid="conversation-view"][data-cd-switching="1"], [data-testid="pointer-drag-shield"]');
      if (switching) {
        if (!switchDeferTimer) {
          switchDeferTimer = window.setTimeout(() => {
            switchDeferTimer = 0;
            kick();
          }, 48);
        }
        return;
      }
    }
    try {
      const hosts = document.querySelectorAll('[data-testid="overview-panel-host"]');
      const preOvList = [];
      for (let i = 0; i < hosts.length; i++) {
        const h = hosts[i];
        preOvList[i] = h.querySelector('[data-testid="conversation-view"]') ? hasOverviewPanel(h) : null;
      }
      ensureToolbarButtons();
      ensureSidebarQuotaRing();
      const seen = new Set();
      let ovChanged = false;
      for (let i = 0; i < hosts.length; i++) {
        const host = hosts[i];
        const preOv = preOvList[i];
        if (preOv === null) continue;
        seen.add(host);
        const state = rails.get(host) || mountRail(host);
        if (syncOverviewState(host, state, preOv)) ovChanged = true;
        if (open && !state.narrow && !state.overviewOpen) renderRail(host, state);
      }
      for (const [host, state] of rails) {
        if (!seen.has(host) || !host.isConnected) {
          resizeObserver.unobserve(host);
          host.removeAttribute("data-cd-rail-host");
          host.removeAttribute("data-cd-overview-open");
          host.removeAttribute("data-cd-overview-mode");
          state.rail.remove();
          rails.delete(host);
          ovChanged = true;
        }
      }
      updateToolbarButtons();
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
  let microQueued = false;
  let lastCascadeCid = "";
  const kickMicrotask = () => {
    if (microQueued || document.hidden) return;
    const pendingSw = _bus.pendingSwitchTarget;
    if (pendingSw && performance.now() - pendingSw.at < 600) {
      kick();
      return;
    }
    const view = document.querySelector('[data-testid="conversation-view"]');
    if (view && view.getAttribute("data-cd-switching") === "1") {
      kick();
      return;
    }
    const curCid = view ? (view.getAttribute("data-cascade-id") || "").trim().toLowerCase() : "";
    if (curCid && curCid === lastCascadeCid) {
      kick();
      return;
    }
    lastCascadeCid = curCid;
    microQueued = true;
    queueMicrotask(() => {
      microQueued = false;
      tick();
    });
  };
  const syncOverviewImmediate = () => {
    if (document.hidden) return false;
    let changed = false;
    try {
      const hosts = document.querySelectorAll('[data-testid="overview-panel-host"]');
      const preOvList = [];
      for (let i = 0; i < hosts.length; i++) {
        const state = rails.get(hosts[i]);
        preOvList[i] = state ? hasOverviewPanel(hosts[i]) : null;
      }
      for (let i = 0; i < hosts.length; i++) {
        const preOv = preOvList[i];
        if (preOv === null) continue;
        const state = rails.get(hosts[i]);
        if (state && syncOverviewState(hosts[i], state, preOv)) changed = true;
      }
    } catch {}
    return changed;
  };
  const syncUiLang = () => {
    const nextLocale = readHostLocale();
    if (nextLocale === lastHostLocale) return;
    lastHostLocale = nextLocale;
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
  tick(true);
  queueMicrotask(() => tick(true));
  wrapRender();
  _bus.resolveAgentState = resolveAgentStateProvider;
  _bus.railKick = kick;
  _bus.railSyncOverview = syncOverviewImmediate;
  _bus.cascadeHandlers.push(kickMicrotask);
  _bus.splitHandlers.push(kick);
  _bus.langHandlers.push(syncUiLang);
  _bus.visHandlers.push(tick);
  _bus.slowTicks.push(() => { syncUiLang(); wrapRender(); tick(); });

  onClean(() => {
    if (switchDeferTimer) {
      window.clearTimeout(switchDeferTimer);
      switchDeferTimer = 0;
    }
    if (pendingNarrowRaf) {
      cancelAnimationFrame(pendingNarrowRaf);
      pendingNarrowRaf = 0;
    }
    pendingNarrowUpdates.clear();
    window.removeEventListener("keydown", onRailShortcut, true);
    if (renderOrig && window.__ag_render_metrics && window.__ag_render_metrics.__cdWrapped) window.__ag_render_metrics = renderOrig;
    resizeObserver.disconnect();
    for (const [host, state] of rails) {
      state.rail.remove();
      host.removeAttribute("data-cd-rail-host");
      host.removeAttribute("data-cd-overview-open");
      host.removeAttribute("data-cd-overview-mode");
    }
    rails.clear();
    parseCache.clear();
    fastPctCache.clear();
    nativeParseCache.clear();
    nativeAccByCid.clear();
    providerByCid.clear();
    if (typeof _hostStoreUnsub === "function") {
      try {
        _hostStoreUnsub();
      } catch {}
      _hostStoreUnsub = null;
    }
    for (let i = providerDisposers.length - 1; i >= 0; i--) {
      try {
        providerDisposers[i]();
      } catch {}
    }
    providerDisposers.length = 0;
    toolbarButtons.forEach((btn) => btn.remove());
    toolbarButtons.clear();
    closeSidebarQuotaPopover();
    if (sbUsageBtn) {
      sbUsageBtn.remove();
      sbUsageBtn = null;
    }
    document.querySelectorAll('[data-cd-sb-usage-btn="1"], [data-cd-sb-usage-pop="1"], [data-cd-sb-acc-ui="1"]').forEach((el) => el.remove());
    document.querySelectorAll('[data-cd-sb-acc="1"]').forEach((el) => el.removeAttribute("data-cd-sb-acc"));
    sbAccSig = "";
    _lastUserStatusRef = null;
    document.documentElement.removeAttribute("data-cd-rail");
  });
})();

(function initLayoutFixes() {
  const viewState = new Map();
  const seenEmbeds = new WeakSet();
  const executedEmbedPrompts = new Set();
  const LEDGER_STORAGE_KEY = "graphite.handledEmbedActions.v2";
  const LEGACY_LEDGER_KEY = "graphite.handledEmbedActions.v1";
  const LEDGER_MAX_ITEMS = 400;
  const handledLedgerSet = new Set();
  const handledLedgerList = [];
  const composerCardSlotsByCid = new Map();
  const cardComposerDraftsByCid = new Map();
  const draftTrackerCleanups = [];
  const HAS_MOVE_BEFORE = typeof Element !== "undefined" && typeof Element.prototype.moveBefore === "function";
  const TAIL_POOL_MAX = 16;
  const tailPoolBySig = new Map();
  const tailPoolByCid = new Map();
  const seenTailSigs = new Set();
  let tailParkHost = null;
  let nextEmbedSlotSeq = 1;

  const movePreserveNode = (parent, node) => {
    if (!parent || !node) return;
    if (HAS_MOVE_BEFORE && node.isConnected && parent.isConnected && node.ownerDocument === parent.ownerDocument) {
      try {
        parent.moveBefore(node, null);
        return;
      } catch {}
    }
    parent.appendChild(node);
  };

  const getTailParkHost = (widthPx) => {
    if (tailParkHost && tailParkHost.isConnected) {
      if (widthPx >= 240 && widthPx <= 1600) {
        tailParkHost.style.width = Math.round(widthPx) + "px";
      }
      return tailParkHost;
    }
    if (!document.body) return null;
    const host = document.createElement("div");
    host.id = "cd-tail-embed-park";
    host.setAttribute("data-ag-plugin-ui", "1");
    host.setAttribute("data-ag-no-i18n", "1");
    host.setAttribute("aria-hidden", "true");
    const w = widthPx >= 240 && widthPx <= 1600 ? Math.round(widthPx) : 728;
    host.style.cssText =
      "position:fixed;left:-10000px;top:0;width:" +
      w +
      "px;visibility:hidden;pointer-events:none;opacity:0;z-index:-1;contain:style;";
    document.body.appendChild(host);
    tailParkHost = host;
    return host;
  };

  const evictPooledTail = (sig, cid, node) => {
    if (sig) {
      const rec = tailPoolBySig.get(sig);
      if (rec && (!node || rec.tailEmbed === node)) {
        tailPoolBySig.delete(sig);
        if (rec.cid && tailPoolByCid.get(rec.cid) === rec) tailPoolByCid.delete(rec.cid);
        if (rec.tailEmbed && rec.tailEmbed.parentElement === tailParkHost) rec.tailEmbed.remove();
      }
    }
    if (cid) {
      const cRec = tailPoolByCid.get(cid);
      if (cRec && (!node || cRec.tailEmbed === node)) {
        tailPoolByCid.delete(cid);
        if (cRec.sig && tailPoolBySig.get(cRec.sig) === cRec) tailPoolBySig.delete(cRec.sig);
        if (cRec.tailEmbed && cRec.tailEmbed.parentElement === tailParkHost) cRec.tailEmbed.remove();
      }
    }
    if (node) {
      for (const [k, rec] of tailPoolBySig) {
        if (rec.tailEmbed === node) {
          tailPoolBySig.delete(k);
          if (rec.cid && tailPoolByCid.get(rec.cid) === rec) tailPoolByCid.delete(rec.cid);
        }
      }
    }
  };

  const pruneTailPool = () => {
    while (tailPoolBySig.size > TAIL_POOL_MAX) {
      const firstKey = tailPoolBySig.keys().next().value;
      if (firstKey === undefined) break;
      const old = tailPoolBySig.get(firstKey);
      tailPoolBySig.delete(firstKey);
      if (old && old.cid && tailPoolByCid.get(old.cid) === old) tailPoolByCid.delete(old.cid);
      if (old && old.tailEmbed && old.tailEmbed.parentElement === tailParkHost) {
        old.tailEmbed.remove();
      }
    }
  };

  const takePooledTailBySig = (sig, themeMode) => {
    if (!HAS_MOVE_BEFORE || !sig || !tailParkHost) return null;
    const rec = tailPoolBySig.get(sig);
    if (!rec) return null;
    const te = rec.tailEmbed;
    if (
      !te ||
      !te.isConnected ||
      te.parentElement !== tailParkHost ||
      te.getAttribute("data-cd-embed-ready") !== "1" ||
      te.getAttribute("data-cd-embed-hidden") === "1" ||
      hasHandledKey(sig)
    ) {
      if (!te || !te.isConnected || te.getAttribute("data-cd-embed-hidden") === "1" || hasHandledKey(sig)) {
        evictPooledTail(sig, rec.cid, te);
      }
      return null;
    }
    if (themeMode && rec.themeMode && rec.themeMode !== themeMode) {
      evictPooledTail(sig, rec.cid, te);
      return null;
    }
    if (te._cdParkRestoreTimer) {
      window.clearTimeout(te._cdParkRestoreTimer);
      te._cdParkRestoreTimer = 0;
    }
    rec.at = performance.now();
    tailPoolBySig.delete(sig);
    tailPoolBySig.set(sig, rec);
    return rec;
  };

  const takePooledTailByCid = (cid, themeMode) => {
    if (!HAS_MOVE_BEFORE || !cid || cid === "global" || !tailParkHost) return null;
    const rec = tailPoolByCid.get(cid);
    if (!rec) return null;
    return takePooledTailBySig(rec.sig, themeMode);
  };

  const parkTailEmbeds = (scopeView) => {
    if (!HAS_MOVE_BEFORE) return;
    const view =
      (scopeView && scopeView.nodeType === 1 ? scopeView : null) ||
      document.querySelector('[data-testid="conversation-view"]:not([data-pane-unfocused])') ||
      document.querySelector('[data-testid="conversation-view"]');
    if (!view || !view.isConnected) return;
    const tails = view.querySelectorAll('.cd-turn-tail-embed[data-cd-embed-ready="1"]:not([data-cd-embed-hidden="1"])');
    if (!tails.length) return;
    const cid = getCascadeScopeId(view);
    const themeMode = getEmbedThemeMode();
    for (let i = 0; i < tails.length; i++) {
      const te = tails[i];
      const sig = te._cdEmbedSig || "";
      if (!sig || hasHandledKey(sig) || !te.isConnected) continue;
      const slot = te.parentElement;
      if (!slot || !slot.classList || !slot.classList.contains("cd-turn-tail-slot")) continue;
      const rect = te.getBoundingClientRect();
      const h = Math.max(24, Math.ceil(te._cdMeasuredH || rect.height || 0));
      const host = getTailParkHost(rect.width || slot.getBoundingClientRect().width || 728);
      if (!host) continue;
      const isLatest = !!(te.closest && te.closest('[data-turn-content="latest"]'));
      const ownerResp = te.closest && te.closest('[data-testid="agent-response"]');
      const respMd = ownerResp && ownerResp.querySelector("[data-markdown-root]");
      const respHead = respMd ? String(respMd.textContent || "").replace(/\s+/g, " ").trim().slice(0, 48) : "";
      if (te._cdEnterTimer) {
        window.clearTimeout(te._cdEnterTimer);
        te._cdEnterTimer = 0;
      }
      if (te.hasAttribute("data-cd-tail-fade")) te.removeAttribute("data-cd-tail-fade");
      if (te.hasAttribute("data-cd-tail-enter")) te.removeAttribute("data-cd-tail-enter");
      if (te.hasAttribute("data-cd-embed-holding")) te.removeAttribute("data-cd-embed-holding");
      te._cdTailEntered = 1;
      seenTailSigs.add(sig);
      slot.style.setProperty("--cd-room-h", h + "px");
      slot.setAttribute("data-cd-room-hold", "1");
      movePreserveNode(host, te);
      const prevRec = tailPoolBySig.get(sig);
      if (prevRec && prevRec.tailEmbed !== te && prevRec.tailEmbed && prevRec.tailEmbed.parentElement === host) {
        prevRec.tailEmbed.remove();
      }
      const rec = {
        tailEmbed: te,
        sig,
        cid: isLatest && cid && cid !== "global" ? cid : "",
        respHead,
        themeMode,
        height: h,
        at: performance.now()
      };
      tailPoolBySig.delete(sig);
      tailPoolBySig.set(sig, rec);
      if (rec.cid) tailPoolByCid.set(rec.cid, rec);
      if (te._cdParkRestoreTimer) window.clearTimeout(te._cdParkRestoreTimer);
      te._cdParkRestoreTimer = window.setTimeout(() => {
        te._cdParkRestoreTimer = 0;
        if (
          te.isConnected &&
          te.parentElement === tailParkHost &&
          slot.isConnected &&
          view.isConnected &&
          getCascadeScopeId(view) === cid &&
          !view.hasAttribute("data-cd-switching") &&
          !slot.querySelector('.cd-turn-tail-embed:not([data-cd-embed-hidden="1"])')
        ) {
          movePreserveNode(slot, te);
          clearSlotRoomHold(slot);
          syncTailSlotState(slot);
        }
      }, 220);
      pruneTailPool();
    }
  };
  _bus.parkTailEmbeds = parkTailEmbeds;

  try {
    if (window.localStorage) window.localStorage.removeItem(LEGACY_LEDGER_KEY);
  } catch {}

  const fnv1aHex = (str) => {
    const s = String(str == null ? "" : str);
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return "h" + (h >>> 0).toString(16).padStart(8, "0");
  };

  try {
    const savedRaw = window.localStorage && window.localStorage.getItem(LEDGER_STORAGE_KEY);
    if (savedRaw) {
      const parsed = JSON.parse(savedRaw);
      if (Array.isArray(parsed)) {
        for (let i = 0; i < parsed.length && handledLedgerList.length < LEDGER_MAX_ITEMS; i++) {
          const item = parsed[i];
          if (typeof item === "string" && /^h[0-9a-f]{8}$/.test(item) && !handledLedgerSet.has(item)) {
            handledLedgerSet.add(item);
            handledLedgerList.push(item);
          }
        }
      }
    }
  } catch {}

  const recordHandledKey = (rawKey) => {
    const hash = /^h[0-9a-f]{8}$/.test(rawKey) ? rawKey : fnv1aHex(rawKey);
    if (handledLedgerSet.has(hash)) return hash;
    handledLedgerSet.add(hash);
    handledLedgerList.push(hash);
    while (handledLedgerList.length > LEDGER_MAX_ITEMS) {
      const oldest = handledLedgerList.shift();
      if (oldest) handledLedgerSet.delete(oldest);
    }
    try {
      if (window.localStorage) {
        window.localStorage.setItem(LEDGER_STORAGE_KEY, JSON.stringify(handledLedgerList));
      }
    } catch {}
    return hash;
  };

  const hasHandledKey = (rawKey) => {
    const hash = /^h[0-9a-f]{8}$/.test(rawKey) ? rawKey : fnv1aHex(rawKey);
    return handledLedgerSet.has(hash);
  };

  const getCascadeScopeId = (el) => {
    const view =
      el && el.getAttribute && el.getAttribute("data-testid") === "conversation-view"
        ? el
        : el && el.closest && el.closest('[data-testid="conversation-view"]');
    return (view && (view.getAttribute("data-cascade-id") || "").trim()) || "global";
  };

  const extractBodySignatureSource = (rawInput) => {
    const clean = stripInjectedEmbedPatches(rawInput);
    if (!clean) return "";
    const bIdx = clean.indexOf("<body");
    const sub = bIdx !== -1 ? clean.slice(bIdx) : clean;
    return sub.replace(/\s+/g, " ").trim();
  };

  const getEmbedSigHash = (cid, rawInput) => {
    const bodySrc = extractBodySignatureSource(rawInput);
    if (!bodySrc) return "";
    return fnv1aHex(cid + "|emb|" + bodySrc.length + "|" + bodySrc.slice(0, 2400));
  };

  const normPromptPrefix = (s) =>
    String(s == null ? "" : s)
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 72);

  const getEmbedThemeMode = () => {
    const rootMode = document.documentElement && document.documentElement.getAttribute("data-ag-theme-mode");
    if (rootMode === "light") return "light";
    if (rootMode === "dark") return "dark";
    if (document.body) {
      if (document.body.getAttribute("data-agy-theme") === "light") return "light";
      if (!document.body.classList.contains("dark") && document.documentElement && !document.documentElement.classList.contains("dark")) {
        return "light";
      }
    }
    return "dark";
  };

  const stripInjectedEmbedPatches = (raw) => {
    if (!raw) return "";
    let s = raw;
    const stStart = s.indexOf('<style id="cd-embed-align-v1"');
    if (stStart !== -1) {
      const stEnd = s.indexOf("</style>", stStart);
      if (stEnd !== -1) s = s.slice(0, stStart) + s.slice(stEnd + 8);
    }
    const scStart = s.indexOf('<script id="cd-embed-lifecycle-v1">');
    if (scStart !== -1) {
      const scEnd = s.indexOf("<" + "/script>", scStart);
      if (scEnd !== -1) s = s.slice(0, scStart) + s.slice(scEnd + 9);
    }
    const psStart = s.indexOf('<style id="cd-embed-scheme-v1"');
    if (psStart !== -1) {
      const psEnd = s.indexOf("</style>", psStart);
      if (psEnd !== -1) s = s.slice(0, psStart) + s.slice(psEnd + 8);
    }
    const prStart = s.indexOf('<script id="cd-embed-resize-v1">');
    if (prStart !== -1) {
      const prEnd = s.indexOf("<" + "/script>", prStart);
      if (prEnd !== -1) s = s.slice(0, prStart) + s.slice(prEnd + 9);
    }
    return s.replace(/https:\/\/fonts\.googleapis\.com\/css2\?[^"'\s)]+/g, "data:text/css,");
  };

  const stripMarkupNoiseForCardDetect = (rawInput) => {
    const raw = stripInjectedEmbedPatches(rawInput);
    if (!raw) return "";
    return raw
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ");
  };

  const EMBED_CONTROL_TYPES = new Set([
    "RESIZE",
    "cd-embed-size",
    "cd-embed-ping-size",
    "cd-embed-visibility",
    "cd-embed-preclick",
    "cd-embed-row-handled",
    "cd-embed-sync-state",
    "cd-fill-composer-ack"
  ]);
  const EMBED_ACTION_MSG_RE =
    /\b(?:cd|suzhe|ag|graphite)[-_](?:fill[-_]?composer|turn[-_]?action|embed[-_]?action|card[-_]?action|task[-_]?action|next[-_]?step|send[-_]?prompt|action|send|prefill|exec)\b/i;
  const EMBED_ACTION_TYPE_RE =
    /^(?:cd|suzhe|ag|graphite)[-_](?:fill|turn|embed|card|task|chip|next|prompt|send|prefill|exec|action)/i;
  const knownEmbedFramesByWin = new WeakMap();

  const SRC_DOC_DESC =
    typeof HTMLIFrameElement !== "undefined"
      ? Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, "srcdoc")
      : null;

  const installEmbedSrcdocGuard = (frame) => {
    if (!frame || frame.nodeType !== 1 || frame._cdSrcdocGuardGen === _bus.gen) return;
    if (!SRC_DOC_DESC || typeof SRC_DOC_DESC.get !== "function" || typeof SRC_DOC_DESC.set !== "function") return;
    const minRev = Number(EMBED_ALIGN_REV) || 0;
    try {
      Object.defineProperty(frame, "srcdoc", {
        configurable: true,
        enumerable: true,
        get() {
          return SRC_DOC_DESC.get.call(this);
        },
        set(val) {
          if (typeof val === "string") {
            const m = /data-cd-align-rev="(\d+)"/.exec(val);
            if (m && Number(m[1]) < minRev) return;
          }
          SRC_DOC_DESC.set.call(this, val);
        }
      });
      frame._cdSrcdocGuardGen = _bus.gen;
    } catch {}
  };

  const registerEmbedFrame = (frame, origEmbed) => {
    if (!frame || frame.nodeType !== 1) return;
    installEmbedSrcdocGuard(frame);
    const view =
      (origEmbed && origEmbed.closest && origEmbed.closest('[data-testid="conversation-view"]')) ||
      (frame.closest && frame.closest('[data-testid="conversation-view"]')) ||
      null;
    if (view) frame._cdHostView = view;
    if (origEmbed) frame._cdOrigEmbed = origEmbed;
    try {
      if (frame.contentWindow) {
        knownEmbedFramesByWin.set(frame.contentWindow, frame);
      }
    } catch {}
  };

  const isDecisionOrPatrolCardHtml = (rawInput) => {
    const clean = stripMarkupNoiseForCardDetect(rawInput);
    if (!clean) return false;
    if (
      clean.indexOf("data-turn-next") !== -1 ||
      clean.indexOf("data-turn-box") !== -1 ||
      clean.indexOf("next-step-chip") !== -1 ||
      clean.indexOf("data-proposed-task-state") !== -1 ||
      clean.indexOf("suggested-card") !== -1
    ) {
      return false;
    }
    return (
      /\bclass\s*=\s*["'][^"']*\b(?:opt-btn|opts|status-pill|custom-row|quick-all)\b/i.test(clean) ||
      (/\bclass\s*=\s*["'][^"']*\bopt\b/i.test(clean) && /\b(?:data-text|data-opt)\s*=/i.test(clean)) ||
      /\bdata-opt\s*=/i.test(clean) ||
      clean.indexOf("\u5355\u51fb\u586b\u5165") !== -1 ||
      clean.indexOf("\u76f4\u586b\u5bf9\u8bdd\u6846") !== -1 ||
      clean.indexOf("Click to fill") !== -1
    );
  };

  const hasProposedTasksHtml = (rawInput) => {
    const clean = stripMarkupNoiseForCardDetect(rawInput);
    if (!clean || isDecisionOrPatrolCardHtml(rawInput)) return false;
    if (
      clean.indexOf("data-proposed-task-state") !== -1 ||
      clean.indexOf("suggested-card") !== -1 ||
      clean.indexOf('id="cardB"') !== -1 ||
      clean.indexOf("id='cardB'") !== -1 ||
      clean.indexOf('id="startAllBtn"') !== -1 ||
      clean.indexOf("id='startAllBtn'") !== -1 ||
      clean.indexOf('id="launchAll"') !== -1 ||
      clean.indexOf("id='launchAll'") !== -1 ||
      clean.indexOf("sc-start-all") !== -1 ||
      clean.indexOf('data-act="start-all"') !== -1
    ) {
      return true;
    }
    return (
      /\b\d+\s*(?:\u9879\u5efa\u8bae\u4efb\u52a1|suggested\s+tasks?)\b/i.test(clean) &&
      /(?:\u5168\u90e8\u542f\u52a8|\u5728\u6b64\u6267\u884c|Start\s+all|Do\s+it\s+here)/i.test(clean)
    );
  };

  const hasTurnWrapUpHtml = (rawInput) => {
    const clean = stripMarkupNoiseForCardDetect(rawInput);
    if (!clean || isDecisionOrPatrolCardHtml(rawInput) || hasProposedTasksHtml(rawInput)) return false;
    if (
      clean.indexOf("data-turn-next") !== -1 ||
      clean.indexOf("data-turn-box") !== -1 ||
      clean.indexOf("next-step-chip") !== -1 ||
      clean.indexOf("data-chip-prompt") !== -1 ||
      clean.indexOf("turn-box") !== -1 ||
      clean.indexOf("wrapup-card") !== -1 ||
      clean.indexOf('id="cardC"') !== -1 ||
      clean.indexOf("id='cardC'") !== -1 ||
      /\bclass\s*=\s*["'][^"']*\b(?:chip-primary|chip-pri)\b/i.test(clean)
    ) {
      return true;
    }
    const raw = stripInjectedEmbedPatches(rawInput);
    if (EMBED_ACTION_MSG_RE.test(raw) || raw.indexOf("cd-embed-visibility") !== -1) {
      if (
        /<kbd\b/i.test(clean) &&
        (clean.indexOf("Ctrl") !== -1 ||
          clean.indexOf("Cmd") !== -1 ||
          clean.indexOf("\u2318") !== -1 ||
          clean.indexOf("\u21b5") !== -1 ||
          clean.indexOf("&crarr;") !== -1 ||
          clean.indexOf("Enter") !== -1)
      ) {
        return true;
      }
    }
    return false;
  };

  const isTurnWrapUpOnlyHtml = (raw) => hasTurnWrapUpHtml(raw) && !hasProposedTasksHtml(raw);

  const isInteractiveActionCardHtml = (rawInput) => {
    const raw = stripInjectedEmbedPatches(rawInput);
    if (!raw) return false;
    return (
      EMBED_ACTION_MSG_RE.test(raw) ||
      raw.indexOf("cd-embed-visibility") !== -1 ||
      raw.indexOf("cd-embed-row-handled") !== -1 ||
      hasTurnWrapUpHtml(raw) ||
      hasProposedTasksHtml(raw)
    );
  };

  const extractCardIdentityTokens = (rawInput) => {
    const src = extractBodySignatureSource(rawInput);
    if (!src) return [];
    const textOnly = src
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ");
    const tokens = [];
    const addTok = (t) => {
      const low = String(t || "").trim().toLowerCase();
      if (low && tokens.indexOf(low) === -1) tokens.push(low);
    };
    const handleWithIdRe = /@([a-zA-Z0-9_]{3,32})\s*\((?:id\s*:\s*)?\d{5,}/gi;
    let m;
    while ((m = handleWithIdRe.exec(textOnly)) !== null) {
      addTok("@" + m[1]);
    }
    const numIdRe = /\b\d{7,15}\b/g;
    while ((m = numIdRe.exec(textOnly)) !== null) {
      addTok(m[0]);
    }
    const orderCodeRe = /\b[A-Z]{1,6}-[A-Z0-9]{3,20}(?:-[A-Z0-9]{2,12})?\b/g;
    while ((m = orderCodeRe.exec(textOnly)) !== null) {
      addTok(m[0]);
    }
    return tokens;
  };

  const getCanonicalEmbedRaw = (origEmbed) => {
    if (!origEmbed || origEmbed.nodeType !== 1) return "";
    const origFrame =
      origEmbed.querySelector &&
      origEmbed.querySelector('iframe[data-testid="agent-embed-iframe"], iframe[data-testid="artifact-dynamic-ui-iframe"], iframe');
    let liveRaw = "";
    try {
      liveRaw = (origFrame && (origFrame.srcdoc || origFrame.getAttribute("srcdoc"))) || "";
    } catch {}
    if (!liveRaw) return (origEmbed._cdRawCache && origEmbed._cdRawCache.clean) || "";
    if (origEmbed._cdRawCache && origEmbed._cdRawCache.rawKey === liveRaw) {
      return origEmbed._cdRawCache.clean;
    }
    const clean = stripInjectedEmbedPatches(liveRaw);
    const sb = origFrame && origFrame.getAttribute("sandbox");
    if (sb) origEmbed._cdOrigSandbox = sb;
    origEmbed._cdRawCache = { rawKey: liveRaw, clean };
    return clean;
  };

  const shouldDockCardToTurnTail = (origEmbed, rawHtml) => {
    if (!origEmbed || !rawHtml) return false;
    const agentResp = origEmbed.closest && origEmbed.closest('[data-testid="agent-response"]');
    if (!agentResp) return false;
    if (isDecisionOrPatrolCardHtml(rawHtml)) return false;
    return isTurnWrapUpOnlyHtml(rawHtml) || hasProposedTasksHtml(rawHtml);
  };

  const detectPrecedingProse = (agentResp, origEmbed) => {
    if (!agentResp || !origEmbed) return false;
    const roots = agentResp.querySelectorAll("[data-markdown-root]");
    let charCount = 0;
    for (let r = 0; r < roots.length; r++) {
      const root = roots[r];
      if (origEmbed.compareDocumentPosition(root) & 4 && !root.contains(origEmbed)) continue;
      const kids = root.children;
      for (let i = 0; i < kids.length; i++) {
        const ch = kids[i];
        if (!ch || ch === origEmbed) continue;
        const tg = ch.tagName;
        if (tg === "STYLE" || tg === "SCRIPT" || ch.getAttribute("data-testid") === "agent-embed") continue;
        if (origEmbed.compareDocumentPosition(ch) & 4 && !ch.contains(origEmbed)) continue;
        if (ch.contains(origEmbed)) {
          const clone = ch.cloneNode(true);
          clone.querySelectorAll('[data-testid="agent-embed"], style, script').forEach((n) => n.remove());
          charCount += (clone.textContent || "").trim().length;
        } else {
          if (tg === "PRE" || tg === "TABLE" || tg === "UL" || tg === "OL" || tg === "BLOCKQUOTE" || ch.querySelector("img, pre, table")) {
            return true;
          }
          charCount += (ch.textContent || "").trim().length;
        }
        if (charCount >= 6) return true;
      }
    }
    return charCount >= 6;
  };

  const hideEmptyEmbedWrapper = (embed) => {
    const p = embed && embed.parentElement;
    if (
      p &&
      (p.tagName === "P" || p.tagName === "DIV") &&
      !p.hasAttribute("data-testid") &&
      !p.hasAttribute("data-markdown-root") &&
      !p.hasAttribute("data-markdown-block-index") &&
      !p.hasAttribute("data-index") &&
      p.children.length === 1 &&
      (p.textContent || "").trim() === ""
    ) {
      p.setAttribute("data-cd-embed-wrap-hidden", "1");
    }
  };

  const syncTailSlotState = (slot) => {
    if (!slot || !slot.isConnected) return;
    const agentResp = slot.parentElement;
    if (agentResp && slot.nextElementSibling) {
      agentResp.appendChild(slot);
    }
    const tc = agentResp && agentResp.querySelector(':scope > [data-testid="turn-cards-container"]');
    if (tc && tc.children.length > 0) {
      if (slot.getAttribute("data-cd-after-cards") !== "1") slot.setAttribute("data-cd-after-cards", "1");
    } else if (slot.hasAttribute("data-cd-after-cards")) {
      slot.removeAttribute("data-cd-after-cards");
    }
    const visTail = slot.querySelector('.cd-turn-tail-embed:not([data-cd-embed-hidden="1"])');
    if (!visTail) {
      if (slot.getAttribute("data-cd-slot-hidden") !== "1") slot.setAttribute("data-cd-slot-hidden", "1");
    } else if (slot.hasAttribute("data-cd-slot-hidden")) {
      slot.removeAttribute("data-cd-slot-hidden");
    }
  };

  const ensureDockedTailEmbed = (origEmbed, embedSig) => {
    const agentResp = origEmbed && origEmbed.closest && origEmbed.closest('[data-testid="agent-response"]');
    if (!agentResp) return null;
    if (agentResp.getAttribute("data-cd-has-tail-slot") !== "1") {
      agentResp.setAttribute("data-cd-has-tail-slot", "1");
    }
    let slot = agentResp.querySelector(":scope > .cd-turn-tail-slot");
    if (!slot) {
      slot = document.createElement("div");
      slot.className = "cd-turn-tail-slot";
      slot.setAttribute("data-ag-plugin-ui", "1");
      slot.setAttribute("data-ag-no-i18n", "1");
      agentResp.appendChild(slot);
    }
    if (origEmbed.getAttribute("data-cd-embed-docked") !== "1") {
      origEmbed.setAttribute("data-cd-embed-docked", "1");
    }
    hideEmptyEmbedWrapper(origEmbed);
    const fromVirt = !!(origEmbed.closest && origEmbed.closest("[data-markdown-virtualized]"));
    let tailEmbed = origEmbed._cdTailEmbed;
    if ((!tailEmbed || !tailEmbed.isConnected || tailEmbed.parentElement !== slot) && embedSig) {
      const existing = slot.querySelectorAll(":scope > .cd-turn-tail-embed");
      for (let i = 0; i < existing.length; i++) {
        if (existing[i]._cdEmbedSig === embedSig && existing[i].getAttribute("data-cd-embed-hidden") !== "1") {
          tailEmbed = existing[i];
          delete tailEmbed._cdPreAttachedCid;
          delete tailEmbed._cdPreAttachedAt;
          tailEmbed._cdOrigEmbed = origEmbed;
          origEmbed._cdTailEmbed = tailEmbed;
          const exf = tailEmbed.querySelector("iframe");
          if (exf) {
            exf._cdOrigEmbed = origEmbed;
            registerEmbedFrame(exf, origEmbed);
          }
          break;
        }
      }
    }
    if ((!tailEmbed || !tailEmbed.isConnected || tailEmbed.parentElement !== slot) && embedSig) {
      const pooled = takePooledTailBySig(embedSig, getEmbedThemeMode());
      if (pooled && pooled.tailEmbed) {
        if (tailEmbed && tailEmbed !== pooled.tailEmbed && tailEmbed.isConnected) tailEmbed.remove();
        tailEmbed = pooled.tailEmbed;
        delete tailEmbed._cdPreAttachedCid;
        delete tailEmbed._cdPreAttachedAt;
        if (tailEmbed._cdEnterTimer) {
          window.clearTimeout(tailEmbed._cdEnterTimer);
          tailEmbed._cdEnterTimer = 0;
        }
        if (tailEmbed.hasAttribute("data-cd-tail-fade")) tailEmbed.removeAttribute("data-cd-tail-fade");
        if (tailEmbed.hasAttribute("data-cd-tail-enter")) tailEmbed.removeAttribute("data-cd-tail-enter");
        if (tailEmbed.hasAttribute("data-cd-embed-holding")) tailEmbed.removeAttribute("data-cd-embed-holding");
        tailEmbed._cdTailEntered = 1;
        seenTailSigs.add(embedSig);
        tailEmbed._cdOrigEmbed = origEmbed;
        origEmbed._cdTailEmbed = tailEmbed;
        movePreserveNode(slot, tailEmbed);
        clearSlotRoomHold(slot);
        const pf = tailEmbed.querySelector("iframe");
        if (pf) {
          pf._cdOrigEmbed = origEmbed;
          registerEmbedFrame(pf, origEmbed);
          pingFrameForSize(pf, tailEmbed);
        }
      }
    }
    if (!tailEmbed || !tailEmbed.isConnected || tailEmbed.parentElement !== slot) {
      if (tailEmbed && tailEmbed.isConnected) tailEmbed.remove();
      tailEmbed = document.createElement("div");
      tailEmbed.className = "cd-turn-tail-embed";
      tailEmbed.setAttribute("data-cd-tail-embed", "1");
      tailEmbed.setAttribute("data-ag-plugin-ui", "1");
      tailEmbed.setAttribute("data-ag-no-i18n", "1");
      const tailFrame = document.createElement("iframe");
      tailFrame.className = "cd-turn-tail-iframe";
      tailFrame.setAttribute(
        "sandbox",
        origEmbed._cdOrigSandbox || "allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox"
      );
      tailFrame.style.cssText = "width:100%;border:0;display:block;background:transparent;height:0px;min-height:0px;";
      tailEmbed.appendChild(tailFrame);
      tailEmbed._cdOrigEmbed = origEmbed;
      tailFrame._cdOrigEmbed = origEmbed;
      origEmbed._cdTailEmbed = tailEmbed;
      slot.appendChild(tailEmbed);
      registerEmbedFrame(tailFrame, origEmbed);
    } else {
      const tf = tailEmbed.querySelector("iframe");
      if (tf) registerEmbedFrame(tf, origEmbed);
    }
    if (fromVirt) tailEmbed._cdFromVirt = true;
    if (embedSig) tailEmbed._cdEmbedSig = embedSig;
    syncTailSlotState(slot);
    return { slot, tailEmbed, frame: tailEmbed.querySelector("iframe") };
  };

  const setEmbedHidden = (embed, hidden) => {
    const isTailEl = !!(embed && embed.nodeType === 1 && embed.classList && embed.classList.contains("cd-turn-tail-embed"));
    const orig = (embed && embed._cdOrigEmbed) || (isTailEl ? null : embed);
    const tail = (orig && orig._cdTailEmbed) || (isTailEl ? embed : null);
    if (!orig && !tail) return;
    if (hidden) {
      const hiddenCid = getCascadeScopeId(tail || orig);
      if (tail && tail._cdEmbedSig) {
        evictPooledTail(tail._cdEmbedSig, hiddenCid, tail);
      } else if (tail) {
        evictPooledTail("", hiddenCid, tail);
      }
      if (orig && orig.nodeType === 1) {
        if (orig.getAttribute("data-cd-embed-hidden") !== "1") {
          orig.setAttribute("data-cd-embed-hidden", "1");
        }
        if (orig.hasAttribute("data-cd-embed-holding")) orig.removeAttribute("data-cd-embed-holding");
        if (hiddenCid && orig.closest && orig.closest('[data-turn-content="latest"]')) {
          if (tailHeightByCid.delete(hiddenCid)) saveEmbedHeightCache();
        }
        hideEmptyEmbedWrapper(orig);
      } else if (tail && hiddenCid && tail.closest && tail.closest('[data-turn-content="latest"]')) {
        if (tailHeightByCid.delete(hiddenCid)) saveEmbedHeightCache();
      }
      if (tail) {
        if (tail._cdParkRestoreTimer) {
          window.clearTimeout(tail._cdParkRestoreTimer);
          tail._cdParkRestoreTimer = 0;
        }
        if (tail.hasAttribute("data-cd-embed-holding")) tail.removeAttribute("data-cd-embed-holding");
        if (tail.getAttribute("data-cd-embed-hidden") !== "1") {
          tail.setAttribute("data-cd-embed-hidden", "1");
        }
        const tf = tail.querySelector("iframe");
        if (tf) {
          if (orig) registerEmbedFrame(tf, orig);
          tf.style.height = "0px";
        }
        const par = tail.parentElement;
        if (par) syncTailSlotState(par);
        if (tail._cdRemoveTimer) window.clearTimeout(tail._cdRemoveTimer);
        tail._cdRemoveTimer = window.setTimeout(() => {
          tail._cdRemoveTimer = 0;
          if (tail.getAttribute("data-cd-embed-hidden") === "1") {
            const p = tail.parentElement;
            tail.remove();
            if (orig && orig._cdTailEmbed === tail) delete orig._cdTailEmbed;
            if (p) syncTailSlotState(p);
          }
        }, 380);
      }
    } else {
      if (orig && orig.nodeType === 1) {
        if (orig.hasAttribute("data-cd-embed-hidden")) orig.removeAttribute("data-cd-embed-hidden");
        if (orig.getAttribute("data-cd-embed-docked") !== "1") {
          const p = orig.parentElement;
          if (p && p.hasAttribute("data-cd-embed-wrap-hidden")) p.removeAttribute("data-cd-embed-wrap-hidden");
        } else {
          hideEmptyEmbedWrapper(orig);
        }
      }
      if (tail) {
        if (tail._cdRemoveTimer) {
          window.clearTimeout(tail._cdRemoveTimer);
          tail._cdRemoveTimer = 0;
        }
        if (tail.hasAttribute("data-cd-embed-hidden")) tail.removeAttribute("data-cd-embed-hidden");
        if (tail.parentElement) syncTailSlotState(tail.parentElement);
      }
    }
  };

  const getFollowingUserTurns = (view, embed) => {
    if (!view || !embed) return [];
    let steps = view.querySelectorAll('[data-testid="user-input-step"], [data-testid="user-message"]');
    if (!steps.length) {
      steps = view.querySelectorAll('[data-testid="user-message-bubble"], [data-testid="user-message-content"]');
    }
    const out = [];
    for (let i = 0; i < steps.length; i++) {
      if (embed.compareDocumentPosition(steps[i]) & 4) {
        out.push(steps[i]);
      }
    }
    return out;
  };

  const collectFollowingUserPrefixes = (view, embed, followingTurns) => {
    const out = Array.from(executedEmbedPrompts);
    const turns = followingTurns || getFollowingUserTurns(view, embed);
    for (let i = 0; i < turns.length; i++) {
      const rawTxt = String(turns[i].textContent || "");
      const blocks = rawTxt.split(/\n\s*\n/);
      for (let b = 0; b < blocks.length; b++) {
        const pref = normPromptPrefix(blocks[b]);
        if (pref && out.indexOf(pref) === -1) out.push(pref);
      }
      const wholePref = normPromptPrefix(rawTxt);
      if (wholePref && out.indexOf(wholePref) === -1) out.push(wholePref);
    }
    return out;
  };

  const EMBED_ALIGN_REV = "18";

  const buildEmbedAlignStyle = (themeMode) =>
    '<style id="cd-embed-align-v1" data-cd-align-rev="' +
    EMBED_ALIGN_REV +
    '" data-cd-embed-theme="' +
    themeMode +
    '">' +
    (typeof window.__suzheGraphiteFontCss === "string" ? window.__suzheGraphiteFontCss : "") +
    ":root{" +
    "color-scheme:" +
    (themeMode === "light" ? "light" : "dark") +
    "!important;" +
    "--cd-tw-ring:rgba(255,255,255,0.10);" +
    "--cd-tw-pri:rgba(255,255,255,0.93);" +
    "--cd-tw-sec:rgba(255,255,255,0.57);" +
    "--cd-tw-ghost-hv:rgba(255,255,255,0.075);" +
    "--cd-tw-chip-pri:#EFEFEF;" +
    "--cd-tw-chip-pri-hv:#D7D7D7;" +
    "--cd-tw-on-pri:#191919;" +
    "--cd-tw-chip-sec:rgba(255,255,255,0.10);" +
    "--cd-tw-chip-sec-hv:rgba(255,255,255,0.16);" +
    "--cd-tw-kbd-line:rgba(25,25,25,0.22);" +
    "--cd-dc-border:rgba(255,255,255,0.10);" +
    "--cd-dc-border-hv:rgba(255,255,255,0.20);" +
    "--cd-dc-bg:rgba(255,255,255,0.025);" +
    "--cd-dc-bg-sel:rgba(255,255,255,0.14);" +
    "--cd-dc-badge:rgba(255,255,255,0.10);" +
    "--cd-dc-ph:rgba(255,255,255,0.38);" +
    "}" +
    'html[data-cd-theme="dark"],html.dark{' +
    "color-scheme:dark!important;" +
    "}" +
    'html[data-cd-theme="light"],html.light,html.is-light{' +
    "color-scheme:light!important;" +
    "--cd-tw-ring:rgba(0,0,0,0.10);" +
    "--cd-tw-pri:rgba(0,0,0,0.90);" +
    "--cd-tw-sec:rgba(0,0,0,0.60);" +
    "--cd-tw-ghost-hv:rgba(0,0,0,0.05);" +
    "--cd-tw-chip-pri:#191919;" +
    "--cd-tw-chip-pri-hv:#3C3C3C;" +
    "--cd-tw-on-pri:#FFFFFF;" +
    "--cd-tw-chip-sec:rgba(0,0,0,0.055);" +
    "--cd-tw-chip-sec-hv:rgba(0,0,0,0.09);" +
    "--cd-tw-kbd-line:rgba(255,255,255,0.26);" +
    "--cd-dc-border:rgba(0,0,0,0.10);" +
    "--cd-dc-border-hv:rgba(0,0,0,0.22);" +
    "--cd-dc-bg:rgba(0,0,0,0.02);" +
    "--cd-dc-bg-sel:rgba(0,0,0,0.08);" +
    "--cd-dc-badge:rgba(0,0,0,0.07);" +
    "--cd-dc-ph:rgba(0,0,0,0.42);" +
    "}" +
    "html{margin:0!important;padding:0!important;width:100%!important;max-width:100%!important;height:auto!important;min-height:0!important;background:transparent!important;background-color:transparent!important;box-sizing:border-box!important;overflow-x:hidden!important;scrollbar-width:none!important;}" +
    "html::-webkit-scrollbar,body::-webkit-scrollbar{display:none!important;width:0!important;height:0!important;}" +
    '@font-face{font-family:"GraphiteCircled";font-style:normal;font-weight:100 900;src:local("PingFang SC"),local("Noto Sans SC"),local("Microsoft YaHei UI"),local("Microsoft YaHei"),local("Hiragino Sans"),local("Apple SD Gothic Neo");unicode-range:U+2460-24FF,U+2776-2793,U+3220-32FF;}' +
    'body{margin:0!important;padding:0!important;width:100%!important;max-width:100%!important;height:auto!important;min-height:0!important;background:transparent!important;background-color:transparent!important;box-sizing:border-box!important;overflow-x:hidden!important;scrollbar-width:none!important;font-family:"GraphiteCircled","Inter",-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Noto Sans SC",ui-sans-serif,system-ui,"Segoe UI",Roboto,Helvetica,Arial,"PingFang TC","Hiragino Sans","Apple SD Gothic Neo",sans-serif!important;-webkit-font-smoothing:antialiased!important;font-synthesis:none!important;}' +
    'html[data-cd-theme="dark"] body{font-variation-settings:"wght" 360!important;}' +
    'html[data-cd-theme="dark"] [data-cd-turn-chip="1"][data-cd-turn-primary="1"]{font-variation-settings:"wght" 460!important;}' +
    "body>div,body>section,body>main,body>div>div:only-child{width:100%!important;max-width:100%!important;margin-left:0!important;margin-right:0!important;box-sizing:border-box!important;}" +
    ".stack{padding:0!important;width:100%!important;max-width:100%!important;}" +
    '.suggested-card,.wrapup-card,.turn-box,.tasks-card,.task-card,.card,#cardB,#cardC,.stack>div,[data-turn-box],[data-turn-next],[data-cd-turn-wrapup="1"],[class*="max-w-"]{width:100%!important;max-width:100%!important;margin-left:0!important;margin-right:0!important;box-sizing:border-box!important;}' +
    '[data-cd-dismissed="1"]{display:none!important;height:0!important;margin:0!important;padding:0!important;}' +
    '[data-cd-turn-outer="1"],[data-cd-turn-outer="1"][data-cd-turn-wrapup="1"]{margin:0!important;padding:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;outline:none!important;background:transparent!important;background-color:transparent!important;}' +
    '[data-cd-turn-wrapup="1"]:not([data-cd-turn-outer="1"]):not([data-cd-dismissed="1"]):not([hidden]):not([style*="display: none"]):not([style*="display:none"]){position:relative!important;background:transparent!important;background-color:transparent!important;border:0!important;border-radius:12px!important;box-shadow:inset 0 0 0 1px var(--cd-tw-ring)!important;padding:16px!important;display:flex!important;flex-direction:column!important;gap:12px!important;}' +
    '[data-cd-turn-wrapup="1"] [data-turn-next]:not([data-cd-turn-top="1"]){padding:0!important;border:0!important;box-shadow:none!important;background:transparent!important;}' +
    '[data-cd-turn-wrapup="1"] [data-cd-turn-top="1"]{display:flex!important;flex-direction:row!important;align-items:flex-start!important;justify-content:space-between!important;gap:12px!important;width:100%!important;margin:0!important;padding:0!important;border:0!important;box-shadow:none!important;background:transparent!important;}' +
    '[data-cd-turn-recap="1"]{margin:0!important;padding:0!important;font-size:14px!important;line-height:20px!important;font-weight:400!important;color:var(--cd-tw-sec)!important;flex:1 1 auto!important;min-width:0!important;word-break:break-word!important;}' +
    'html[data-cd-after-answer="1"] [data-cd-turn-recap="1"]{display:none!important;}' +
    '[data-cd-turn-ask="1"],[data-cd-turn-ask="1"] strong,[data-cd-turn-ask="1"] b{margin:0!important;padding:0!important;font-size:14px!important;line-height:20px!important;font-weight:400!important;color:var(--cd-tw-pri)!important;word-break:break-word!important;}' +
    '[data-cd-turn-top="1"]>[data-cd-turn-ask="1"]{flex:1 1 auto!important;min-width:0!important;}' +
    '[data-cd-turn-dismiss="1"]{position:static!important;width:28px!important;height:28px!important;min-width:28px!important;padding:0!important;margin:-4px -6px -4px 0!important;border:0!important;border-radius:8px!important;box-shadow:none!important;background:transparent!important;color:var(--cd-tw-sec)!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;cursor:pointer!important;flex-shrink:0!important;transition:background-color 60ms cubic-bezier(0.32,0.72,0,1),color 60ms cubic-bezier(0.32,0.72,0,1),transform 50ms cubic-bezier(0.32,0.72,0,1)!important;}' +
    '[data-cd-turn-dismiss="1"]:hover{background:var(--cd-tw-ghost-hv)!important;color:var(--cd-tw-pri)!important;}' +
    '[data-cd-turn-dismiss="1"]:active{transform:scale(0.94)!important;}' +
    '[data-cd-turn-chips="1"]{display:flex!important;flex-wrap:wrap!important;align-items:center!important;gap:8px!important;margin:0!important;padding:0!important;width:100%!important;}' +
    '[data-cd-turn-chip="1"]{height:28px!important;min-height:28px!important;padding:0 10px!important;border-radius:8px!important;border:0!important;outline:none!important;box-shadow:none!important;background:var(--cd-tw-chip-sec)!important;color:var(--cd-tw-pri)!important;font-family:inherit!important;font-size:13px!important;line-height:18px!important;font-weight:400!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:6px!important;cursor:pointer!important;white-space:nowrap!important;max-width:100%!important;transition:background-color 60ms cubic-bezier(0.32,0.72,0,1),transform 50ms cubic-bezier(0.32,0.72,0,1)!important;}' +
    '[data-cd-turn-chip="1"]:hover{background:var(--cd-tw-chip-sec-hv)!important;}' +
    '[data-cd-turn-chip="1"]:active{transform:scale(0.975)!important;transition-duration:30ms!important;}' +
    '[data-cd-turn-chip="1"][data-cd-chip-primary="1"],[data-cd-turn-chip="1"].chip-primary,[data-cd-turn-chip="1"].chip-pri,[data-cd-turn-chip="1"].primary,[data-cd-turn-chip="1"][data-primary="1"]{background:var(--cd-tw-chip-pri)!important;color:var(--cd-tw-on-pri)!important;font-weight:500!important;}' +
    '[data-cd-turn-chip="1"][data-cd-chip-primary="1"]:hover,[data-cd-turn-chip="1"].chip-primary:hover,[data-cd-turn-chip="1"].chip-pri:hover,[data-cd-turn-chip="1"].primary:hover,[data-cd-turn-chip="1"][data-primary="1"]:hover{background:var(--cd-tw-chip-pri-hv)!important;}' +
    '[data-cd-turn-chip="1"][data-cd-chip-primary="1"] kbd,[data-cd-turn-chip="1"].chip-primary kbd,[data-cd-turn-chip="1"].chip-pri kbd{border-color:var(--cd-tw-kbd-line)!important;color:inherit!important;}' +
    '[data-cd-turn-chip="1"][data-cd-has-sc="1"]{padding-right:6px!important;}' +
    ".cd-chip-lbl{overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important;}" +
    ".cd-sc{display:inline-flex!important;align-items:center!important;gap:2px!important;margin-left:2px!important;flex-shrink:0!important;}" +
    ".cd-kbd{display:inline-flex!important;align-items:center!important;justify-content:center!important;height:18px!important;min-width:18px!important;padding:0 4px!important;border-radius:4px!important;background:transparent!important;border:1px solid var(--cd-tw-kbd-line)!important;color:inherit!important;font-family:inherit!important;font-size:11px!important;font-weight:500!important;line-height:1!important;box-sizing:border-box!important;}" +
    ".cd-kbd-sq{width:18px!important;padding:0!important;}" +
    ".cd-cust-row{width:100%!important;border:1px solid var(--cd-dc-border)!important;background:var(--cd-dc-bg)!important;border-radius:8px!important;padding:6px 10px!important;display:flex!important;align-items:center!important;gap:8px!important;box-sizing:border-box!important;margin-top:2px!important;}" +
    ".cd-cust-row:hover,.cd-cust-row:focus-within{border-color:var(--cd-dc-border-hv)!important;}" +
    '.cd-cust-row[data-cd-sel="1"]{background:var(--cd-dc-bg-sel)!important;border-color:var(--cd-dc-border-hv)!important;}' +
    '.cd-cust-row[data-cd-sel="1"] .cd-cust-btn,[data-cd-native-cust="1"][data-cd-sel="1"] button,[data-cd-native-cust="1"][data-cd-sel="1"] [role="button"]{background:var(--cd-tw-chip-pri)!important;color:var(--cd-tw-on-pri)!important;border-color:transparent!important;font-weight:500!important;}' +
    '[data-cd-native-cust="1"][data-cd-sel="1"] input,[data-cd-native-cust="1"][data-cd-sel="1"] textarea{border-color:var(--cd-dc-border-hv)!important;background:var(--cd-dc-bg-sel)!important;color:var(--cd-tw-pri)!important;}' +
    ".cd-cust-code{font-size:11px!important;font-weight:600!important;line-height:16px!important;padding:1px 6px!important;border-radius:5px!important;background:var(--cd-dc-badge)!important;color:var(--cd-tw-pri)!important;white-space:nowrap!important;flex-shrink:0!important;}" +
    ".cd-cust-inp{flex:1 1 auto!important;min-width:0!important;border:0!important;outline:none!important;background:transparent!important;color:var(--cd-tw-pri)!important;font-family:inherit!important;font-size:13px!important;line-height:18px!important;padding:1px 2px!important;}" +
    ".cd-cust-inp::placeholder{color:var(--cd-dc-ph)!important;}" +
    ".cd-cust-btn{flex-shrink:0!important;border:0!important;outline:none!important;border-radius:6px!important;padding:3px 9px!important;background:var(--cd-dc-badge)!important;color:var(--cd-tw-pri)!important;font-family:inherit!important;font-size:12px!important;line-height:16px!important;font-weight:500!important;cursor:pointer!important;white-space:nowrap!important;transition:background-color 60ms cubic-bezier(0.32,0.72,0,1),transform 50ms cubic-bezier(0.32,0.72,0,1)!important;}" +
    ".cd-cust-btn:hover{background:var(--cd-tw-chip-sec-hv)!important;}" +
    ".cd-cust-btn:active{transform:scale(0.97)!important;}" +
    ".opt-btn,.opt,.option,.choice,[data-opt]{transition:background-color 60ms cubic-bezier(0.32,0.72,0,1),border-color 60ms cubic-bezier(0.32,0.72,0,1),transform 50ms cubic-bezier(0.32,0.72,0,1)!important;}" +
    ".opt-btn:active,.opt:active,.option:active,.choice:active,[data-opt]:active{transform:scale(0.995)!important;transition-duration:30ms!important;}" +
    '.cd-clear-sel-btn{border:1px solid var(--cd-dc-border)!important;background:transparent!important;color:var(--cd-tw-sec)!important;border-radius:6px!important;padding:2px 8px!important;font-family:inherit!important;font-size:11px!important;line-height:16px!important;cursor:pointer!important;white-space:nowrap!important;display:none!important;transition:background-color 60ms cubic-bezier(0.32,0.72,0,1),border-color 60ms cubic-bezier(0.32,0.72,0,1),transform 50ms cubic-bezier(0.32,0.72,0,1)!important;}' +
    '.cd-clear-sel-btn[data-cd-vis="1"]{display:inline-flex!important;align-items:center!important;gap:4px!important;}' +
    ".cd-clear-sel-btn:hover{background:var(--cd-tw-ghost-hv)!important;color:var(--cd-tw-pri)!important;border-color:var(--cd-dc-border-hv)!important;}" +
    ".cd-clear-sel-btn:active{transform:scale(0.97)!important;}" +
    "</style>";

  const buildEmbedLifecycleScript = (themeMode, cidScope, embedSig, afterAnswer) =>
    '<script id="cd-embed-lifecycle-v1">' +
    "(function(){" +
    'var root=document.documentElement;if(root){root.setAttribute("data-cd-theme",' +
    JSON.stringify(themeMode) +
    ");" +
    (afterAnswer ? 'root.setAttribute("data-cd-after-answer","1");' : "") +
    "}" +
    "var CID=" +
    JSON.stringify(cidScope || "global") +
    ",SIG=" +
    JSON.stringify(embedSig || "") +
    ";" +
    'var X_SVG=\'<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>\';' +
    "var sentHide=false,hadTransientCard=false,lastActEl=null,pendingClick=null,selectedByGroup={},lastSentH=0,retryArmed=false;" +
    "function fnvHex(str){var s=String(str==null?'':str),h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}var x=(h>>>0).toString(16);while(x.length<8)x='0'+x;return 'h'+x;}" +
    "function normPref(s){return String(s==null?'':s).replace(/\\s+/g,' ').trim().slice(0,72);}" +
    "function measureDocHeight(){if(!document.body)return 0;var b=document.body,br=b.getBoundingClientRect?b.getBoundingClientRect():null;var maxB=br?Math.ceil(br.height):0;var bTop=br?br.top:0;var kids=b.children;for(var i=0;i<kids.length;i++){var ch=kids[i],tg=ch.tagName;if(tg==='SCRIPT'||tg==='STYLE'||tg==='LINK'||ch.getAttribute('data-cd-dismissed')==='1'||ch.hidden)continue;var cs=window.getComputedStyle?window.getComputedStyle(ch):null;if(cs&&cs.display==='none')continue;var cr=ch.getBoundingClientRect?ch.getBoundingClientRect():null;if(cr&&cr.height>0){var mb=cs?parseFloat(cs.marginBottom)||0:0;var endY=Math.ceil(cr.bottom-bTop+mb);if(endY>maxB)maxB=endY;}}var sh=Math.ceil(b.scrollHeight||0),oh=Math.ceil(b.offsetHeight||0);var raw=Math.max(maxB,oh);if(sh>raw&&sh-raw<=48)raw=sh;return raw;}" +
    "function armZeroHeightRetry(){if(retryArmed||sentHide)return;retryArmed=true;var ds=[80,220,550,1300,2800];for(var i=0;i<ds.length;i++){(function(ms,isLast){window.setTimeout(function(){if(isLast)retryArmed=false;if(sentHide||lastSentH>=20)return;postResize(true);},ms);})(ds[i],i===ds.length-1);}}" +
    "function postResize(force){if(!document.body||sentHide)return;var h=measureDocHeight();if(h>=20){if(force===true||Math.abs(h-lastSentH)>1){lastSentH=h;try{window.parent.postMessage({type:'cd-embed-size',height:h,sig:SIG,cid:CID},'*');}catch(e){}}}else{armZeroHeightRetry();}}" +
    "function postHideToParent(){try{window.parent.postMessage({type:'cd-embed-visibility',hidden:true,cid:CID,sig:SIG},'*');}catch(e){}}" +
    "function notifyHidden(){if(!sentHide){sentHide=true;if(document.body)document.body.style.display='none';}postHideToParent();}" +
    "function hideBox(el){if(!el)return;el.setAttribute('data-cd-dismissed','1');el.style.setProperty('display','none','important');}" +
    "function isVis(el){if(!el||el.getAttribute('data-cd-dismissed')==='1'||el.classList.contains('is-sent')||el.hidden)return false;var cs=window.getComputedStyle(el);return cs.display!=='none'&&cs.visibility!=='hidden';}" +
    "function isExecWordBtn(b){if(!b)return false;if(b.matches('[data-act=\"here\"],[data-act=\"new\"],.btn-here,.btn-start,.joined-main'))return true;var t=(b.textContent||'').replace(/\\s+/g,' ').trim();return /^(\\u5728\\u6b64\\u6267\\u884c|\\u5728\\u6b64\\u4f1a\\u8bdd\\u6267\\u884c|\\u542f\\u52a8|\\u7acb\\u5373\\u6267\\u884c|Do it here|Start|Run here)$/i.test(t);}" +
    "function isStartAllBtn(b){if(!b)return false;if(b.matches('#startAllBtn,.sc-start-all,[data-act=\"start-all\"]'))return true;var t=(b.textContent||'').replace(/\\s+/g,' ').trim();return /^(\\u5168\\u90e8\\u542f\\u52a8|\\u5168\\u90e8\\u6267\\u884c|Start all|Run all)$/i.test(t);}" +
    "function resolveTaskRow(btn){" +
    "if(!btn||!btn.closest)return null;" +
    "var ex=btn.closest('[data-cd-task-row=\"1\"],[data-proposed-task-state],.sc-row,.task-row,.task-item,.proposed-row');" +
    "if(ex){ex.setAttribute('data-cd-task-row','1');return ex;}" +
    "var btnClusterLen=(btn.parentElement?(btn.parentElement.textContent||'').length:0)+12;" +
    "var cur=btn.parentElement;" +
    "while(cur&&cur!==document.body){" +
    "var p=cur.parentElement;if(!p)break;" +
    "var sibRows=[],hasBannerSib=false;for(var i=0;i<p.children.length;i++){" +
    "var ch=p.children[i];if(!isVis(ch))continue;" +
    "var bs=ch.querySelectorAll('button');var hasEx=false;" +
    "for(var b=0;b<bs.length;b++){if(isExecWordBtn(bs[b])){hasEx=true;break;}}" +
    "if(hasEx)sibRows.push(ch);else if(/(\\u5efa\\u8bae\\u4efb\\u52a1|suggested task|\\u5168\\u90e8\\u542f\\u52a8|start all)/i.test(ch.textContent||''))hasBannerSib=true;" +
    "}" +
    "if((sibRows.length>=2||hasBannerSib)&&(cur.textContent||'').length>btnClusterLen){" +
    "for(var s=0;s<sibRows.length;s++)sibRows[s].setAttribute('data-cd-task-row','1');" +
    "return cur;" +
    "}" +
    "cur=p;" +
    "}" +
    "return null;" +
    "}" +
    "function findTaskRows(scope){" +
    "var rootEl=scope||document.body;if(!rootEl)return [];" +
    "var explicit=rootEl.querySelectorAll('[data-cd-task-row=\"1\"]:not([data-cd-dismissed=\"1\"]),[data-proposed-task-state=\"proposed\"],.sc-row:not(.is-sent):not([data-cd-dismissed=\"1\"]),.task-row:not([data-cd-dismissed=\"1\"]),.task-item:not([data-cd-dismissed=\"1\"])');" +
    "if(explicit.length){var arr=[];for(var i=0;i<explicit.length;i++){if(isVis(explicit[i])){explicit[i].setAttribute('data-cd-task-row','1');arr.push(explicit[i]);}}return arr;}" +
    "var allBtns=rootEl.querySelectorAll('button');var execBtns=[];" +
    "for(var j=0;j<allBtns.length;j++){if(isExecWordBtn(allBtns[j])&&isVis(allBtns[j]))execBtns.push(allBtns[j]);}" +
    "if(execBtns.length<1)return [];" +
    "var rows=[];" +
    "for(var k=0;k<execBtns.length;k++){" +
    "var r=resolveTaskRow(execBtns[k]);" +
    "if(r&&rows.indexOf(r)===-1&&isVis(r))rows.push(r);" +
    "}" +
    "return rows;" +
    "}" +
    "function getRowSig(row){" +
    "if(!row)return '';" +
    "var dp=normPref(row.getAttribute('data-prompt')||'');" +
    "if(dp)return dp;" +
    "var ttl=row.querySelector('.sc-title,.task-title,.title,strong,h3,h4');" +
    "var raw=ttl?(ttl.textContent||''):(row.textContent||'');" +
    "return normPref(raw);" +
    "}" +
    "function isDecisionCardDom(){if(!document.body)return false;if(document.querySelector('[data-cd-turn-wrapup=\"1\"],[data-turn-next],[data-turn-box],.next-step-chip,.wrapup-card,.turn-box,#cardC,.chip-primary,.chip-pri,.chips,[data-proposed-task-state],.suggested-card,#cardB'))return false;if(document.querySelector('.opt-btn,.opt,.option,.choice,[data-opt],[data-choice],.status-pill,.custom-row,.cd-cust-row,.other-row,.cust-row,[data-cd-native-cust=\"1\"]'))return true;if(findTaskRows(document.body).length>0)return false;var kbs=document.querySelectorAll('kbd,.kbd,.cd-kbd');for(var k=0;k<kbs.length;k++){if(/(?:Ctrl|Cmd|\\u2318|\\u21b5|\\u23ce|Enter)/i.test(kbs[k].textContent||''))return false;}if(document.querySelector('input:not([type=\"hidden\"]):not([type=\"checkbox\"]):not([type=\"radio\"]),textarea'))return true;var bs=document.body.querySelectorAll('button,[role=\"button\"],[data-prompt],[data-text]');var ocCnt=0;for(var i=0;i<bs.length;i++){if(getOptCode(bs[i])||bs[i].hasAttribute('data-prompt')||bs[i].hasAttribute('data-text'))ocCnt++;if(ocCnt>=2)return true;}return false;}" +
    "function hasVisibleCardNodes(){if(!document.body||!isVis(document.body))return false;var cur=document.body;for(var d=0;d<3;d++){var vk=visKids(cur);if(!vk.length)return false;if(vk.length===1&&(vk[0].getAttribute('data-cd-turn-outer')==='1'||vk[0].classList.contains('wrap')||vk[0].classList.contains('outer')||vk[0].classList.contains('wrapper')||vk[0].classList.contains('stack')))cur=vk[0];else return true;}return visKids(cur).length>0;}" +
    "function checkRemaining(){" +
    "if(!document.body||isDecisionCardDom()){return;}" +
    "var propRows=findTaskRows(document.body);" +
    "var tws=document.querySelectorAll('[data-cd-turn-wrapup=\"1\"],[data-turn-next],[data-turn-box]');" +
    "var anyTw=false;for(var i=0;i<tws.length;i++){if(isVis(tws[i]))anyTw=true;}" +
    "if(propRows.length>0||anyTw){hadTransientCard=true;return;}" +
    "var cards=document.querySelectorAll('.suggested-card,#cardB,[data-proposed-task-state],[data-cd-turn-wrapup=\"1\"],[data-turn-next],[data-turn-box]');" +
    "if(cards.length>0||(hadTransientCard&&!hasVisibleCardNodes())){notifyHidden();}" +
    "}" +
    "function syncProposedBanner(card){" +
    "var host=card||document.querySelector('.suggested-card,#cardB')||document.body;" +
    "var rem=findTaskRows(host);" +
    "if(!rem.length){if(card&&card!==document.body)hideBox(card);notifyHidden();return;}" +
    "var cnt=host.querySelector('#scCount,.sc-banner-title');" +
    "if(!cnt){var sp=host.querySelectorAll('span,div');for(var i=0;i<sp.length&&i<8;i++){if(/\\d+\\s*(\\u9879\\u5efa\\u8bae\\u4efb\\u52a1|suggested tasks)/i.test((sp[i].textContent||'').trim())&&!sp[i].children.length){cnt=sp[i];break;}}}" +
    "if(cnt){var txt=cnt.textContent||'';if(/Suggested|task/i.test(txt))cnt.textContent=rem.length>1?(rem.length+' suggested tasks'):'Suggested task';else cnt.textContent=rem.length>1?(rem.length+' \\u9879\\u5efa\\u8bae\\u4efb\\u52a1'):'\\u5efa\\u8bae\\u4efb\\u52a1';}" +
    "var sa=host.querySelector('#startAllBtn,.sc-start-all,[data-act=\"start-all\"]');" +
    "if(sa)sa.style.display=rem.length>1?'inline-flex':'none';" +
    "postResize();" +
    "}" +
    "function isBulkAllEl(el){" +
    "if(!el||!el.closest)return null;" +
    "var b=el.closest('#recAll,.rec-all,#btnAllRec,.quick-all,[data-opt=\"ALL\"],[data-act=\"fill-all\"]');" +
    "if(b)return b;" +
    "var bt=el.closest('button,[role=\"button\"]');if(!bt||bt.classList.contains('cd-clear-sel-btn'))return null;" +
    "var codeEl=bt.querySelector('.code,.keycap,.opt-code,kbd');" +
    "var codeTxt=codeEl?(codeEl.textContent||'').replace(/\\s+/g,' ').trim():'';" +
    "if(/^(\\u4e00\\u952e(?:\\u586b\\u5165|\\u5168\\u9009)(?:\\u5168\\u90e8|\\u63a8\\u8350)?|\\u5168\\u90e8(?:\\u63a8\\u8350|\\u586b\\u5165)|\\u586b\\u5165\\u5168\\u90e8|fill all|select all)$/i.test(codeTxt))return bt;" +
    "var raw=(bt.getAttribute('data-cd-init-label')||bt.textContent||'').replace(/\\s+/g,' ').trim();" +
    "return /^(\\u4e00\\u952e(?:\\u586b\\u5165|\\u5168\\u9009)(?:\\u5168\\u90e8|\\u63a8\\u8350)?|\\u5168\\u90e8\\u63a8\\u8350|\\u586b\\u5165\\u5168\\u90e8|fill all|select all)/i.test(raw)?bt:null;" +
    "}" +
    "function findNativeCustomRow(el){" +
    "if(!el||!el.closest)return null;" +
    "var cdCr=el.closest('.cd-cust-row');if(cdCr)return cdCr;" +
    "var ex=el.closest('.custom-row,.other-row,.cust-row,.custom-box,.other-box,.custom-wrap,.other-wrap,[data-custom-row],[data-cd-native-cust=\"1\"]');" +
    "if(ex){ex.setAttribute('data-cd-native-cust','1');return ex;}" +
    "var cur=el.tagName==='INPUT'||el.tagName==='TEXTAREA'||el.tagName==='BUTTON'?el.parentElement:el;" +
    "for(var d=0;d<4&&cur&&cur!==document.body;d++){" +
    "if(cur.hasAttribute&&cur.hasAttribute('data-cd-subcard-id'))break;" +
    "var inps=cur.querySelectorAll('input:not([type=\"hidden\"]):not([type=\"checkbox\"]):not([type=\"radio\"]),textarea');" +
    "if(inps.length===1){" +
    "var bts=cur.querySelectorAll('button,[role=\"button\"]');" +
    "if(bts.length>=1&&bts.length<=2&&(cur.textContent||'').length<160){" +
    "var hasOptB=false;" +
    "for(var bi=0;bi<bts.length;bi++){var bb=bts[bi];if(getOptCode(bb)||bb.hasAttribute('data-prompt')||bb.hasAttribute('data-text')||bb.hasAttribute('data-opt')){hasOptB=true;break;}}" +
    "if(!hasOptB){cur.setAttribute('data-cd-native-cust','1');return cur;}" +
    "}" +
    "}" +
    "cur=cur.parentElement;" +
    "}" +
    "return null;" +
    "}" +
    "function isCustomRowEl(el){" +
    "if(!el||!el.closest)return null;" +
    "var cr=findNativeCustomRow(el);" +
    "if(cr)return cr.querySelector('.cd-cust-btn,#customBtn,.custom-btn,.custom-send,.other-btn,button,[role=\"button\"]')||cr;" +
    "return el.closest('#customBtn,.custom-btn,.custom-send,#customInput,.custom-input,.other-btn,.other-input');" +
    "}" +
    "function getBoxHeader(box){" +
    "if(!box||!box.getAttribute)return '';" +
    "var dh=(box.getAttribute('data-header')||box.getAttribute('data-subject')||box.getAttribute('data-title')||'').trim();" +
    "if(dh)return dh;" +
    "var anc=box.closest&&box.closest('[data-header],[data-subject],[data-title]');" +
    "if(anc){var ah=(anc.getAttribute('data-header')||anc.getAttribute('data-subject')||anc.getAttribute('data-title')||'').trim();if(ah)return ah;}" +
    "return '';" +
    "}" +
    "function getOptPrompt(btn,box){" +
    "if(!btn||!btn.getAttribute)return '';" +
    "var direct=(btn.getAttribute('data-text')||btn.getAttribute('data-prompt')||btn.getAttribute('data-fill')||'').trim();" +
    "if(direct)return direct;" +
    "var dv=(btn.getAttribute('data-val')||btn.getAttribute('data-value')||'').trim();" +
    "if(!dv)return '';" +
    "var hostBox=box||(btn.closest&&btn.closest('.card,[data-cd-subcard-id],[data-group],[data-header]'));" +
    "var hdr=getBoxHeader(hostBox);" +
    "if(hdr&&dv.indexOf(hdr)===0)return dv;" +
    "return hdr?(hdr+'\\n'+dv):dv;" +
    "}" +
    "function rememberInitialOptionBadges(){" +
    "if(!document.body)return;" +
    "var stEl=document.querySelector('#status,.status:not(.opt-status):not(.status-pill)');" +
    "if(stEl&&!stEl.closest('button')&&!stEl.hasAttribute('data-cd-init-status')){" +
    "var initSt=(stEl.textContent||'').trim();" +
    "if(initSt)stEl.setAttribute('data-cd-init-status',initSt);" +
    "}" +
    "var els=document.body.querySelectorAll('span,div,button');" +
    "for(var i=0;i<els.length;i++){" +
    "var el=els[i];if(el.children.length>0)continue;" +
    "var t=(el.textContent||'').trim();" +
    "if((t==='\\u586b\\u5165'||t==='\\u5355\\u51fb\\u586b\\u5165'||t==='Click to fill'||t==='Fill'||t==='+ \\u586b\\u5165\\u5bf9\\u8bdd\\u6846')&&!el.hasAttribute('data-cd-init-badge')){" +
    "el.setAttribute('data-cd-init-badge',t);" +
    "}" +
    "}" +
    "var allInps=document.body.querySelectorAll('input:not([type=\"hidden\"]):not([type=\"checkbox\"]):not([type=\"radio\"]),textarea');" +
    "for(var ii=0;ii<allInps.length;ii++){findNativeCustomRow(allInps[ii]);}" +
    "var spBtns=document.body.querySelectorAll('#recAll,.rec-all,#btnAllRec,.quick-all,[data-opt=\"ALL\"],[data-act=\"fill-all\"],#customBtn,.custom-btn,.custom-send,.other-btn,.custom-row button,.other-row button,.cust-row button,[data-cd-native-cust=\"1\"] button');" +
    "for(var j=0;j<spBtns.length;j++){" +
    "var sb=spBtns[j];if(sb.children.length>0||sb.hasAttribute('data-cd-init-label'))continue;" +
    "var st=(sb.textContent||'').trim();" +
    "if(st&&!/\\u2713|\\u5df2\\u586b\\u5165|\\u5df2\\u590d\\u5236|Filled|Copied/i.test(st))sb.setAttribute('data-cd-init-label',st);" +
    "}" +
    "}" +
    "function visKids(el){" +
    "var out=[];if(!el||!el.children)return out;" +
    "for(var i=0;i<el.children.length;i++){var c=el.children[i];var tg=c.tagName;if(tg!=='SCRIPT'&&tg!=='STYLE'&&tg!=='LINK'&&tg!=='META'&&tg!=='SVG'&&isVis(c))out.push(c);}" +
    "return out;" +
    "}" +
    "function countOptBtns(box){" +
    "if(!box||!box.querySelectorAll)return 0;" +
    "var bs=box.querySelectorAll('.opt-btn,[data-opt],.opt,.option,.choice,[data-choice],[data-prompt],[data-text],button,[role=\"button\"],[onclick]');" +
    "var n=0;for(var i=0;i<bs.length;i++){var b=bs[i];if(!b.classList.contains('cd-cust-btn')&&!b.classList.contains('cd-clear-sel-btn')&&!isDismissBtn(b)&&!isBulkAllEl(b)&&!isCustomRowEl(b))n++;}" +
    "return n;" +
    "}" +
    "function collectBoxCandidates(box){" +
    "var out=[];if(!box||!box.querySelectorAll)return out;" +
    "var bs=box.querySelectorAll('.opt-btn,[data-opt],.opt,.option,.choice,[data-choice],[data-prompt],[data-text],button');" +
    "for(var i=0;i<bs.length;i++){" +
    "var b=bs[i];if(b.classList.contains('cd-cust-btn')||b.classList.contains('cd-clear-sel-btn')||isDismissBtn(b)||isBulkAllEl(b)||isCustomRowEl(b))continue;" +
    "var dp=getOptPrompt(b,box);" +
    "if(dp&&out.indexOf(dp)===-1)out.push(dp);" +
    "}" +
    "var crs=box.querySelectorAll('.cd-cust-row,.custom-row,.other-row,.cust-row,[data-cd-native-cust=\"1\"]');" +
    "for(var c=0;c<crs.length;c++){if(crs[c]._cdLastCustomPrompt&&out.indexOf(crs[c]._cdLastCustomPrompt)===-1)out.push(crs[c]._cdLastCustomPrompt);}" +
    "return out;" +
    "}" +
    "function isSubCardCandidate(kc){" +
    "if(!kc||kc.tagName==='HEADER'||kc.tagName==='FOOTER')return false;" +
    "if(kc.classList.contains('topbar')||kc.classList.contains('custom-row')||kc.classList.contains('cd-cust-row')||kc.classList.contains('other-row')||kc.classList.contains('cust-row')||kc.getAttribute('data-cd-native-cust')==='1')return false;" +
    "var cnt=countOptBtns(kc);" +
    "if(cnt>=2)return true;" +
    "return cnt>=1&&!!kc.querySelector('input:not([type=\"hidden\"]):not([type=\"checkbox\"]):not([type=\"radio\"]),textarea');" +
    "}" +
    "function getSubCards(){" +
    "if(!document.body)return [];" +
    "var container=document.body;" +
    "for(var d=0;d<5;d++){var vk=visKids(container);if(vk.length===1)container=vk[0];else break;}" +
    "var ck=visKids(container);var subCards=[];" +
    "for(var i=0;i<ck.length;i++){if(isSubCardCandidate(ck[i]))subCards.push(ck[i]);}" +
    "if(subCards.length<2){" +
    "for(var j=0;j<ck.length;j++){" +
    "var subCk=visKids(ck[j]);var nested=[];" +
    "for(var m=0;m<subCk.length;m++){if(isSubCardCandidate(subCk[m]))nested.push(subCk[m]);}" +
    "if(nested.length>=2){subCards=nested;break;}" +
    "for(var m2=0;m2<subCk.length&&subCards.length<2;m2++){" +
    "var subCk2=visKids(subCk[m2]);var nested2=[];" +
    "for(var n2=0;n2<subCk2.length;n2++){if(isSubCardCandidate(subCk2[n2]))nested2.push(subCk2[n2]);}" +
    "if(nested2.length>=2){subCards=nested2;break;}" +
    "}" +
    "if(subCards.length>=2)break;" +
    "}" +
    "}" +
    "if(subCards.length<2)return [];" +
    "for(var s=0;s<subCards.length;s++){if(!subCards[s].getAttribute('data-cd-subcard-id'))subCards[s].setAttribute('data-cd-subcard-id','sc'+s);subCards[s].setAttribute('data-cd-subcard-idx',String(s));}" +
    "return subCards;" +
    "}" +
    "function getOptCode(btn){" +
    "if(!btn||!btn.getAttribute)return null;" +
    "var da=(btn.getAttribute('data-opt')||btn.getAttribute('data-choice')||'').trim();" +
    "var m=/^(\\d+)([A-Za-z]+)$/.exec(da);" +
    "if(m)return{full:(m[1]+m[2]).toUpperCase(),num:m[1]};" +
    "var kc=btn.querySelector&&btn.querySelector('.keycap,.opt-code,.code,kbd,.badge,.tag,.num,.id');" +
    "if(kc){var kt=(kc.textContent||'').trim();var m2=/^(\\d+)([A-Za-z]+)(?:\\b|[\\s\\u00b7.\\uff1a:-])/.exec(kt);if(m2)return{full:(m2[1]+m2[2]).toUpperCase(),num:m2[1]};}" +
    "var rawT=(btn.textContent||'').trim();" +
    "var m3=/^(\\d+)([A-Fa-f])(?:\\b|[\\s\\u00b7.\\uff1a:-]|\\u63a8\\u8350)/.exec(rawT);" +
    "if(m3)return{full:(m3[1]+m3[2]).toUpperCase(),num:m3[1]};" +
    "return null;" +
    "}" +
    "function readCleanTitleNode(node){" +
    "if(!node)return '';" +
    "var ek=visKids(node);" +
    "if(ek.length>=2){" +
    "var t0=(ek[0].textContent||'').replace(/\\s+/g,' ').trim();" +
    "if(t0.length>=6&&/^(?:\\u7b2c\\s*)?\\d+\\s*[.\\u3001)\\uff09:\\uff1a-]/.test(t0))return t0;" +
    "if(/^(?:\\u7b2c\\s*)?\\d+\\s*[.\\u3001)\\uff09]?$/.test(t0)&&ek[1]){var t1=(ek[1].textContent||'').replace(/\\s+/g,' ').trim();if(t1.length>=3)return t0+' '+t1;}" +
    "}" +
    "var cl=node.cloneNode(true);" +
    "var junk=cl.querySelectorAll('.badge,.tag,.pill,.meta,.chip,.status,[class*=\"badge\"],[class*=\"tag\"],[class*=\"pill\"],button,input,textarea,svg');" +
    "for(var i=0;i<junk.length;i++){if(junk[i].parentNode)junk[i].parentNode.removeChild(junk[i]);}" +
    "return (cl.textContent||'').replace(/\\s+/g,' ').trim();" +
    "}" +
    "function extractSubCardHeader(box,subIdx,subCount){" +
    "if(!box)return '';" +
    "var qNum='';" +
    "var bs=box.querySelectorAll?box.querySelectorAll('.opt-btn,[data-opt],.opt,.option,.choice,[data-choice],[data-prompt],[data-text],button,[role=\"button\"]'):[];" +
    "var firstOpt=null,samplePrompts=[];" +
    "for(var i=0;i<bs.length;i++){" +
    "var b=bs[i];if(b.classList.contains('cd-cust-btn')||b.classList.contains('cd-clear-sel-btn')||isDismissBtn(b)||isBulkAllEl(b)||isCustomRowEl(b))continue;" +
    "if(!firstOpt)firstOpt=b;" +
    "if(!qNum){var oc=getOptCode(b);if(oc&&oc.num)qNum=oc.num;}" +
    "var sp=getOptPrompt(b,box);if(sp)samplePrompts.push(sp);" +
    "}" +
    "if(!qNum&&typeof subIdx==='number'&&subIdx>=0)qNum=String(subIdx+1);" +
    "if(!qNum&&box.getAttribute){" +
    "var idxA=box.getAttribute('data-cd-subcard-idx');" +
    "if(idxA!=null&&/^\\d+$/.test(idxA))qNum=String(parseInt(idxA,10)+1);" +
    "else{var sgM=/^sc(\\d+)$/.exec(box.getAttribute('data-cd-subcard-id')||'');if(sgM)qNum=String(parseInt(sgM[1],10)+1);}" +
    "}" +
    "var pColon=':';" +
    "if(samplePrompts.length){if(samplePrompts[0].indexOf('\\uff1a\\n')!==-1&&samplePrompts[0].indexOf(':\\n')===-1)pColon='\\uff1a';}" +
    "function finHdr(raw,keepExact){" +
    "var s=String(raw||'').replace(/\\s+/g,' ').trim();" +
    "if(!s)return '';" +
    "if(keepExact&&/[:\\uff1a]$/.test(s))return s;" +
    "s=s.replace(/[:\\uff1a]+$/,'').trim();" +
    "if(!s)return '';" +
    "if((subCount||1)>=2&&qNum&&!/^(?:\\u7b2c\\s*)?\\d+\\s*[.\\u3001:\\uff1a\\-\\u2014)\\uff09]|^[#Q]\\d+\\b/i.test(s))s=qNum+'. '+s;" +
    "return s+pColon;" +
    "}" +
    "var dh=getBoxHeader(box);" +
    "if(dh)return finHdr(dh,true);" +
    "for(var p=0;p<samplePrompts.length;p++){" +
    "var pr=samplePrompts[p];var nl=pr.indexOf('\\n');" +
    "if(nl>=4){" +
    "var l0=pr.slice(0,nl).trim();" +
    "if(l0.length>=4&&!/^\\d+[A-Za-z]\\s*[:\\uff1a\\-\\u2014.)\\uff09\\s]/.test(l0))return finHdr(l0,true);" +
    "}else{" +
    "var sm=/^((?:\\u7b2c\\s*)?\\d+\\s*[.\\u3001)\\uff09]\\s*[^\\n]{3,96}?)(?:\\s*[:\\uff1a]\\s*|\\s+[\\u2014\\-]+\\s*)(?:\\u9009\\s*)?\\d+[A-Za-z]\\b/.exec(pr);" +
    "if(sm)return finHdr(sm[1],false);" +
    "}" +
    "}" +
    "if(box.querySelectorAll){" +
    "var tCands=box.querySelectorAll('.q-title,.item-title,.sec-title,.card-title,.row-title,.q-head,.item-head,.sec-h,.subj,.subject,.topic,h2,h3,h4,h5,.title');" +
    "for(var ti=0;ti<tCands.length;ti++){" +
    "var tn=tCands[ti];" +
    "if((firstOpt&&(firstOpt.contains(tn)||(tn.compareDocumentPosition(firstOpt)&2)))||findNativeCustomRow(tn))continue;" +
    "var ht=readCleanTitleNode(tn);" +
    "if(ht.length>=3&&ht.length<=120)return finHdr(ht,false);" +
    "}" +
    "var preNodes=box.querySelectorAll('div,p,span,strong,b,header');" +
    "for(var ni=0;ni<preNodes.length;ni++){" +
    "var nd=preNodes[ni];" +
    "if(firstOpt&&(firstOpt.contains(nd)||nd.contains(firstOpt)||(nd.compareDocumentPosition(firstOpt)&2)))continue;" +
    "if(findNativeCustomRow(nd))continue;" +
    "var nt=readCleanTitleNode(nd);" +
    "if(nt.length>=4&&nt.length<=120&&/^(?:\\u7b2c\\s*)?\\d+\\s*[.\\u3001)\\uff09]\\s*\\S/.test(nt)&&!/^(?:\\u5b9e\\u65f6\\u6838\\u67e5|\\u80cc\\u666f|\\u8bf4\\u660e)[:\\uff1a]/.test(nt))return finHdr(nt,false);" +
    "}" +
    "}" +
    "if((subCount||1)>=2&&qNum){" +
    "var isEnF=/^en/i.test(document.documentElement.lang||'')&&!/[\\u4e00-\\u9fff]/.test(document.body.textContent||'');" +
    "return isEnF?('Question '+qNum+':'):('\\u7b2c '+qNum+' \\u9898:');" +
    "}" +
    "return '';" +
    "}" +
    "function resolveSubCardInfo(targetEl){" +
    "if(!document.body)return{subGroup:'sc0',subIndex:0,subCardCount:1};" +
    "var subCards=getSubCards();" +
    "var cdCust=targetEl&&targetEl.closest&&targetEl.closest('.cd-cust-row');" +
    "if(cdCust){var csg=cdCust.getAttribute('data-cd-cust-sg')||'sc0';var cBox=document.querySelector('[data-cd-subcard-id=\"'+csg+'\"]')||cdCust.parentElement||document.body;var cIdx=parseInt(cBox.getAttribute&&cBox.getAttribute('data-cd-subcard-idx')||'0',10)||0;return{subGroup:csg,subIndex:cIdx,subCardCount:Math.max(1,subCards.length),box:cBox,btn:cdCust.querySelector('.cd-cust-btn')||cdCust,isCustom:true};}" +
    "var bulk=isBulkAllEl(targetEl);" +
    "if(bulk)return{subGroup:'__ALL__',subIndex:-1,subCardCount:Math.max(2,subCards.length),btn:bulk};" +
    "var rawCr=findNativeCustomRow(targetEl);" +
    "var cust=rawCr?isCustomRowEl(rawCr):isCustomRowEl(targetEl);" +
    "if(cust){" +
    "var cb=(rawCr&&rawCr.querySelector('#customBtn,.custom-btn,.custom-send,.other-btn,button,[role=\"button\"]'))||((cust.tagName==='INPUT'&&cust.parentElement)?(cust.parentElement.querySelector('#customBtn,.custom-btn,.custom-send,.other-btn,button,[role=\"button\"]')||cust):cust);" +
    "if(subCards.length>=2){for(var cs=0;cs<subCards.length;cs++){if(subCards[cs].contains(cb)){return{subGroup:subCards[cs].getAttribute('data-cd-subcard-id')||('sc'+cs),subIndex:cs,subCardCount:subCards.length,box:subCards[cs],btn:cb,isCustom:true};}}}" +
    "var allOptsC=document.body.querySelectorAll('.opt-btn,[data-opt],.opt,.option,.choice,button');var numsC=[],nearNum='';" +
    "for(var kc=0;kc<allOptsC.length;kc++){var occ=getOptCode(allOptsC[kc]);if(occ){if(numsC.indexOf(occ.num)===-1)numsC.push(occ.num);if(cb&&(allOptsC[kc].compareDocumentPosition(cb)&4))nearNum=occ.num;}}" +
    "if(numsC.length>=2&&nearNum){return{subGroup:'pfx'+nearNum,subIndex:Math.max(0,parseInt(nearNum,10)-1),subCardCount:numsC.length,box:rawCr&&rawCr.parentElement?rawCr.parentElement:document.body,btn:cb,isCustom:true};}" +
    "return{subGroup:subCards.length>=2?'__CUSTOM__':'sc0',subIndex:0,subCardCount:Math.max(1,subCards.length),box:rawCr&&rawCr.parentElement?rawCr.parentElement:document.body,btn:cb,isCustom:true};" +
    "}" +
    "var actBtn=(targetEl&&targetEl.closest&&targetEl.closest('.opt-btn,[data-opt],.opt,.option,.choice,[data-choice],[data-prompt],[data-text],button,[role=\"button\"],[onclick]'))||targetEl;" +
    "if(subCards.length>=2){" +
    "for(var s=0;s<subCards.length;s++){" +
    "if(actBtn&&subCards[s].contains(actBtn))return{subGroup:subCards[s].getAttribute('data-cd-subcard-id'),subIndex:s,subCardCount:subCards.length,box:subCards[s],btn:actBtn};" +
    "}" +
    "return{subGroup:'sc0',subIndex:0,subCardCount:subCards.length,box:subCards[0],btn:actBtn};" +
    "}" +
    "var allOpts=document.body.querySelectorAll('.opt-btn,[data-opt],.opt,.option,.choice,button');var nums=[];" +
    "for(var k=0;k<allOpts.length;k++){var oc=getOptCode(allOpts[k]);if(oc&&nums.indexOf(oc.num)===-1)nums.push(oc.num);}" +
    "if(nums.length>=2){var mc=actBtn?getOptCode(actBtn):null;if(mc)return{subGroup:'pfx'+mc.num,subIndex:Math.max(0,parseInt(mc.num,10)-1),subCardCount:nums.length,box:document.body,btn:actBtn};}" +
    "return{subGroup:'sc0',subIndex:0,subCardCount:1,box:document.body,btn:actBtn};" +
    "}" +
    "function clearBtnSelectedUI(btn){" +
    "if(!btn)return;" +
    "btn.classList.remove('selected','is-selected','active','is-active','filled','is-filled','done');" +
    "btn.removeAttribute('data-selected');btn.removeAttribute('data-filled');btn.removeAttribute('data-cd-sel');" +
    "var custRow=findNativeCustomRow(btn);" +
    "if(custRow)custRow.removeAttribute('data-cd-sel');" +
    "if(btn.classList.contains('cd-cust-btn')){btn.textContent=btn.getAttribute('data-cd-init-badge')||'\\u586b\\u5165';return;}" +
    "if(btn.hasAttribute('data-cd-init-label')){btn.textContent=btn.getAttribute('data-cd-init-label');return;}" +
    "if(custRow&&!btn.children.length&&/^(?:\\u2713\\s*)?(?:\\u5df2\\u586b\\u5165|Filled)$|^(?:\\u00d7\\s*)?(?:\\u9000\\u56de|Undo)$/i.test((btn.textContent||'').trim())){btn.textContent='\\u586b\\u5165';return;}" +
    "var badges=btn.querySelectorAll('[data-cd-init-badge],.status-pill,.status,.opt-status,.fill-pill');" +
    "for(var i=0;i<badges.length;i++){badges[i].textContent=badges[i].getAttribute('data-cd-init-badge')||'\\u586b\\u5165';badges[i].classList.remove('done','selected','is-selected','active','is-active','filled','is-filled');badges[i].style.background='';badges[i].style.color='';badges[i].style.borderColor='';}" +
    "if(!badges.length){var leaves=btn.querySelectorAll('span,div');" +
    "for(var k=0;k<leaves.length;k++){if(!leaves[k].children.length&&/^(?:\\u2713\\s*)?(?:\\u5df2\\u586b\\u5165|\\u5df2\\u590d\\u5236|Filled|Copied)$|^(?:\\u00d7\\s*)?(?:\\u9000\\u56de|Undo)$/i.test((leaves[k].textContent||'').trim())){leaves[k].textContent=leaves[k].getAttribute('data-cd-init-badge')||'\\u586b\\u5165';leaves[k].classList.remove('done','selected','is-selected','active','filled','is-filled');leaves[k].style.background='';leaves[k].style.color='';leaves[k].style.borderColor='';}}}" +
    "}" +
    "function bindUndoHoverHint(btn,badge,filledText,undoText){" +
    "if(!btn||btn._cdHoverUndoBound)return;" +
    "btn._cdHoverUndoBound=true;" +
    "btn.addEventListener('mouseenter',function(){if(btn.getAttribute('data-cd-sel')==='1'&&badge&&badge.isConnected)badge.textContent=undoText;});" +
    "btn.addEventListener('mouseleave',function(){if(btn.getAttribute('data-cd-sel')==='1'&&badge&&badge.isConnected)badge.textContent=filledText;});" +
    "}" +
    "function applyBtnSelectedUI(btn){" +
    "if(!btn||!btn.isConnected)return;" +
    "btn.setAttribute('data-cd-sel','1');" +
    "var custRow=findNativeCustomRow(btn);" +
    "if(custRow)custRow.setAttribute('data-cd-sel','1');" +
    "if(btn.classList.contains('cd-cust-btn')){" +
    "var ib=btn.getAttribute('data-cd-init-badge')||'\\u586b\\u5165';" +
    "var fTxt=/Fill|Click/i.test(ib)?'\\u2713 Filled':'\\u2713 \\u5df2\\u586b\\u5165';" +
    "var uTxt=/Fill|Click/i.test(ib)?'\\u00d7 Undo':'\\u00d7 \\u9000\\u56de';" +
    "btn.textContent=fTxt;" +
    "bindUndoHoverHint(btn,btn,fTxt,uTxt);" +
    "return;" +
    "}" +
    "if(btn.hasAttribute('data-cd-init-label')||(custRow&&!btn.children.length)){" +
    "var il=btn.getAttribute('data-cd-init-label')||'\\u586b\\u5165';" +
    "var nf=/Fill|Click/i.test(il)?'\\u2713 Filled':'\\u2713 \\u5df2\\u586b\\u5165';" +
    "var nu=/Fill|Click/i.test(il)?'\\u00d7 Undo':'\\u00d7 \\u9000\\u56de';" +
    "btn.textContent=nf;btn.classList.add('done','selected','is-selected','filled');" +
    "if(custRow)bindUndoHoverHint(btn,btn,nf,nu);" +
    "return;" +
    "}" +
    "btn.classList.add('selected','is-selected','filled','done');btn.setAttribute('data-selected','true');btn.setAttribute('data-filled','1');" +
    "var badge=btn.querySelector('.status-pill,.status,[data-cd-init-badge],.opt-status,.fill-pill');" +
    "if(!badge){var leaves=btn.querySelectorAll('span,div');for(var i=leaves.length-1;i>=0;i--){if(!leaves[i].children.length&&/^(?:(?:\\+\\s*)?\\u586b\\u5165(?:\\u5bf9\\u8bdd\\u6846)?|\\u5355\\u51fb\\u586b\\u5165|(?:\\u2713\\s*)?\\u5df2\\u586b\\u5165|(?:\\u2713\\s*)?\\u5df2\\u590d\\u5236|(?:\\u00d7\\s*)?\\u9000\\u56de|Click to fill|Fill|(?:\\u2713\\s*)?Filled|(?:\\u00d7\\s*)?Undo)$/i.test((leaves[i].textContent||'').trim())){badge=leaves[i];break;}}}" +
    "if(badge){" +
    "var curT=(badge.textContent||'').trim();" +
    "if(!badge.hasAttribute('data-cd-init-badge')&&!/^(?:\\u2713|\\u00d7)|^(?:\\u5df2\\u586b\\u5165|\\u9000\\u56de|Filled|Undo)$/i.test(curT))badge.setAttribute('data-cd-init-badge',curT||'\\u586b\\u5165');" +
    "var initB=badge.getAttribute('data-cd-init-badge')||'';" +
    "var filledLbl=/Click|Fill/i.test(initB)?'\\u2713 Filled':'\\u2713 \\u5df2\\u586b\\u5165';" +
    "var undoLbl=/Click|Fill/i.test(initB)?'\\u00d7 Undo':'\\u00d7 \\u9000\\u56de';" +
    "badge.textContent=filledLbl;" +
    "badge.classList.add('done','selected','is-selected','filled');" +
    "bindUndoHoverHint(btn,badge,filledLbl,undoLbl);" +
    "}" +
    "}" +
    "function syncDecisionStatusBar(){" +
    "var stEl=document.querySelector('#status,.status:not(.opt-status):not(.status-pill)');" +
    "if(!stEl||stEl.closest('button'))return;" +
    "var keys=Object.keys(selectedByGroup);var cnt=0;" +
    "for(var i=0;i<keys.length;i++){if(selectedByGroup[keys[i]])cnt++;}" +
    "var isEn=/^en/i.test(document.documentElement.lang||'')&&!/[\\u4e00-\\u9fff]/.test(document.body.textContent||'');" +
    "if(cnt>0){" +
    "if(getSubCards().length>=2)stEl.textContent=isEn?('Filled '+cnt+' decisions (click selected item or edit composer to remove)'):('\\u5df2\\u7ec4\\u5408\\u586b\\u5165 '+cnt+' \\u9879\\u51b3\\u5b9a\\uff0c\\u53ef\\u76f4\\u63a5\\u56de\\u8f66\\u53d1\\u9001\\uff1b\\u518d\\u6b21\\u70b9\\u51fb\\u5df2\\u9009\\u9879\\u53ef\\u53d6\\u6d88');" +
    "else stEl.textContent=isEn?'Filled decision into composer (click again to undo)':'\\u5df2\\u586b\\u5165\\u5f53\\u524d\\u65b9\\u6848\\uff0c\\u53ef\\u76f4\\u63a5\\u56de\\u8f66\\u53d1\\u9001\\uff1b\\u518d\\u6b21\\u70b9\\u51fb\\u53ef\\u53d6\\u6d88';" +
    "}else{" +
    "stEl.textContent=stEl.getAttribute('data-cd-init-status')||(isEn?'Click any option to fill composer':'\\u5355\\u51fb\\u4efb\\u610f\\u9879\\u7acb\\u5373\\u586b\\u5165\\u5e95\\u90e8\\u5bf9\\u8bdd\\u6846\\uff1b\\u518d\\u6b21\\u70b9\\u51fb\\u53ef\\u53d6\\u6d88');" +
    "}" +
    "}" +
    "function syncClearSelBtnVisibility(){" +
    "var cb=document.querySelector('.cd-clear-sel-btn');if(!cb)return;" +
    "var hasAny=Object.keys(selectedByGroup).length>0||!!document.querySelector('[data-cd-sel=\"1\"]');" +
    "if(hasAny)cb.setAttribute('data-cd-vis','1');else cb.removeAttribute('data-cd-vis');" +
    "}" +
    "function resetAllOptionUI(){" +
    "if(!document.body)return;" +
    "var all=document.body.querySelectorAll('.opt-btn,[data-opt],.opt,.option,.cd-cust-btn,button,[data-cd-init-label],.selected,.is-selected,.filled,.is-filled,.done,[data-selected=\"true\"],[data-filled=\"1\"],[data-cd-sel=\"1\"]');" +
    "for(var i=0;i<all.length;i++){var el=all[i];if(!el.classList.contains('cd-clear-sel-btn')&&!isDismissBtn(el)&&!el.hasAttribute('data-cd-turn-chip'))clearBtnSelectedUI(el);}" +
    "}" +
    "function matchBtnForSlot(subGroup,promptText){" +
    "if(!document.body)return null;" +
    "if(subGroup==='__ALL__')return document.querySelector('#recAll,.rec-all,#btnAllRec,.quick-all,[data-opt=\"ALL\"],[data-act=\"fill-all\"]')||(function(){var bs=document.body.querySelectorAll('button');for(var i=0;i<bs.length;i++){if(isBulkAllEl(bs[i]))return bs[i];}return null;})();" +
    "if(subGroup==='__CUSTOM__')return document.querySelector('#customBtn,.custom-btn,.custom-send,.custom-row button');" +
    "getSubCards();" +
    "var scope=document.querySelector('[data-cd-subcard-id=\"'+subGroup+'\"]')||document.body;" +
    "var txt=String(promptText||'');" +
    "var custRow=scope.querySelector('.cd-cust-row[data-cd-cust-sg=\"'+subGroup+'\"],[data-cd-native-cust=\"1\"],.custom-row,.other-row,.cust-row')||document.querySelector('.cd-cust-row[data-cd-cust-sg=\"'+subGroup+'\"]');" +
    "if(custRow&&(/\\u5176\\u4ed6(?:\\uff08\\u81ea\\u5b9a\\u4e49\\uff09|\\(\\u81ea\\u5b9a\\u4e49\\))?[:\\uff1a]|\\u81ea\\u5b9a\\u4e49(?:\\u5904\\u7406|\\u51b3\\u5b9a)?[:\\uff1a]|Other(?: \\(Custom\\))?:|Custom:/i.test(txt)||custRow._cdLastCustomPrompt===txt)){" +
    "var cinp=custRow.querySelector('.cd-cust-inp,input,textarea');" +
    "if(cinp&&!cinp.value){var cm=/(?:\\u5176\\u4ed6(?:\\uff08\\u81ea\\u5b9a\\u4e49\\uff09|\\(\\u81ea\\u5b9a\\u4e49\\))?|\\u81ea\\u5b9a\\u4e49(?:\\u5904\\u7406|\\u51b3\\u5b9a)?|Other(?: \\(Custom\\))?|Custom)[:\\uff1a]\\s*([^\\n]+)$/.exec(txt);if(cm)cinp.value=cm[1].trim();}" +
    "return custRow.querySelector('.cd-cust-btn,#customBtn,.custom-btn,.custom-send,.other-btn,button,[role=\"button\"]');" +
    "}" +
    "var cands=scope.querySelectorAll('.opt-btn,[data-opt],.opt,.option,button');" +
    "var pfxNum=/^pfx(\\d+)$/.exec(subGroup||'');" +
    "var best=null,bestScore=0;" +
    "for(var i=0;i<cands.length;i++){" +
    "var b=cands[i];if(b.classList.contains('cd-cust-btn')||b.classList.contains('cd-clear-sel-btn')||isDismissBtn(b)||isBulkAllEl(b)||isCustomRowEl(b))continue;" +
    "var dt=getOptPrompt(b,scope);" +
    "if(dt&&txt&&(txt.indexOf(dt)!==-1||dt.indexOf(txt)!==-1))return b;" +
    "var oc=getOptCode(b);" +
    "if(pfxNum&&(!oc||oc.num!==pfxNum[1]))continue;" +
    "if(oc&&txt){" +
    "var re=new RegExp('(?:^|[\\\\s\\\\n(\\\\uff08\\\\u9009])'+oc.full+'(?=$|[\\\\s:\\\\uff1a)\\\\uff09.,\\\\uff0c])','i');" +
    "if(re.test(txt))return b;" +
    "}" +
    "var ttlEl=b.querySelector('.opt-main,.opt-title,strong,b')||b;" +
    "var ttl=(ttlEl.textContent||'').replace(/^\\s*[(\\uff08]?\\s*(?:\\u63a8\\u8350|Recommended)\\s*[)\\uff09]?\\s*/i,'').trim();" +
    "if(ttl&&txt){" +
    "var segs=ttl.split(/[\\s,\\uff0c.\\u3002;\\uff1b()/\\u2014-]+/);var sc=0;" +
    "for(var w=0;w<segs.length;w++){if(segs[w].length>=2&&txt.indexOf(segs[w])!==-1)sc+=segs[w].length;}" +
    "if(sc>bestScore){bestScore=sc;best=b;}" +
    "}" +
    "}" +
    "return bestScore>=3?best:null;" +
    "}" +
    "function reconcileMultiSelectDOM(activeGroups,activeSlots,composerText){" +
    "if(!document.body||document.querySelector('[data-cd-turn-wrapup=\"1\"],.suggested-card,#cardB,[data-proposed-task-state]'))return;" +
    "rememberInitialOptionBadges();" +
    "var act=Array.isArray(activeGroups)?activeGroups.slice():[];" +
    "if(Array.isArray(activeSlots)){" +
    "for(var i=0;i<activeSlots.length;i++){" +
    "var sl=activeSlots[i];if(!sl||!sl.subGroup)continue;" +
    "var matched=matchBtnForSlot(sl.subGroup,sl.text||'');" +
    "if(matched)selectedByGroup[sl.subGroup]=matched;" +
    "}" +
    "}" +
    "if(!act.length&&typeof composerText==='string'&&/\\S/.test(composerText)&&isDecisionCardDom()){" +
    "var cNorm=composerText.replace(/\\r\\n/g,'\\n');" +
    "var bulkBtn=matchBtnForSlot('__ALL__','');" +
    "var bulkDt=bulkBtn?getOptPrompt(bulkBtn,document.body):'';" +
    "var bulkNl=bulkDt.indexOf('\\n');" +
    "var bulkL0=bulkNl>=8?bulkDt.slice(0,bulkNl).trim():'';" +
    "if(bulkBtn&&((bulkDt&&cNorm.indexOf(bulkDt)!==-1)||(bulkL0&&cNorm.indexOf(bulkL0)!==-1))){" +
    "act=['__ALL__'];selectedByGroup['__ALL__']=bulkBtn;" +
    "}else{" +
    "var scList=getSubCards();" +
    "var boxes=scList.length>=2?scList:[document.body];" +
    "for(var bi=0;bi<boxes.length;bi++){" +
    "var bx=boxes[bi];var sgKey=scList.length>=2?(bx.getAttribute('data-cd-subcard-id')||('sc'+bi)):'sc0';" +
    "var candsIn=bx.querySelectorAll('.opt-btn,[data-opt],.opt,.option,button');var hitB=null,leadHitIdx=-1,leadStr='';" +
    "for(var ci=0;ci<candsIn.length;ci++){" +
    "var ob=candsIn[ci];if(ob.classList.contains('cd-cust-btn')||ob.classList.contains('cd-clear-sel-btn')||isDismissBtn(ob)||isBulkAllEl(ob)||isCustomRowEl(ob))continue;" +
    "var odt=getOptPrompt(ob,bx);" +
    "if(!odt)continue;" +
    "if(cNorm.indexOf(odt)!==-1){hitB=ob;break;}" +
    "var onl=odt.indexOf('\\n');if(onl>=8&&leadHitIdx===-1){var ol0=odt.slice(0,onl).trim();var li=cNorm.indexOf(ol0);if(li!==-1){leadHitIdx=li;leadStr=ol0;}}" +
    "}" +
    "if(!hitB&&leadHitIdx===-1){" +
    "var bh0=extractSubCardHeader(bx,bi,scList.length);" +
    "if(bh0){var bhi=cNorm.indexOf(bh0);if(bhi===-1){var bhCore=bh0.replace(/[:\\uff1a]$/,'').trim();if(bhCore)bhi=cNorm.indexOf(bhCore);}if(bhi!==-1){leadHitIdx=bhi;leadStr=bh0;}}" +
    "}" +
    "if(!hitB&&leadHitIdx!==-1){" +
    "var blkEnd=cNorm.indexOf('\\n\\n',leadHitIdx);" +
    "var seg=cNorm.slice(leadHitIdx,blkEnd!==-1?blkEnd:(leadHitIdx+leadStr.length+260));" +
    "hitB=matchBtnForSlot(sgKey,seg);" +
    "}" +
    "if(!hitB){var crw=bx.querySelector('.cd-cust-row,[data-cd-native-cust=\"1\"],.custom-row,.other-row,.cust-row');if(crw&&crw._cdLastCustomPrompt&&cNorm.indexOf(crw._cdLastCustomPrompt)!==-1)hitB=crw.querySelector('.cd-cust-btn,#customBtn,.custom-btn,.custom-send,.other-btn,button,[role=\"button\"]');}" +
    "if(hitB){act.push(sgKey);selectedByGroup[sgKey]=hitB;}" +
    "}" +
    "}" +
    "}" +
    "resetAllOptionUI();" +
    "var nextMap={};" +
    "for(var g=0;g<act.length;g++){" +
    "var sg=act[g];var btn=selectedByGroup[sg];" +
    "if(btn&&btn.isConnected){nextMap[sg]=btn;applyBtnSelectedUI(btn);}" +
    "}" +
    "selectedByGroup=nextMap;" +
    "syncClearSelBtnVisibility();" +
    "syncDecisionStatusBar();" +
    "}" +
    "function upgradeDecisionCustomInputs(){" +
    "if(!document.body||!isDecisionCardDom()||document.body.getAttribute('data-cd-cust-upgraded')==='1')return;" +
    "document.body.setAttribute('data-cd-cust-upgraded','1');" +
    "var isEn=/^en/i.test(document.documentElement.lang||'')&&!/[\\u4e00-\\u9fff]/.test(document.body.textContent||'');" +
    "var headBar=document.querySelector('.bar,.head,.topbar,.card-head,header');" +
    "if(headBar&&!headBar.querySelector('.cd-clear-sel-btn')){" +
    "var clrBtn=document.createElement('button');clrBtn.type='button';clrBtn.className='cd-clear-sel-btn';" +
    "clrBtn.textContent=isEn?'\\u21ba Reset':'\\u21ba \\u6e05\\u7a7a\\u5df2\\u9009';" +
    "clrBtn.addEventListener('click',function(ev){ev.preventDefault();ev.stopPropagation();selectedByGroup={};resetAllOptionUI();syncClearSelBtnVisibility();syncDecisionStatusBar();var allC=collectBoxCandidates(document.body);var bk=matchBtnForSlot('__ALL__','');var bdt=bk?getOptPrompt(bk,document.body):'';if(bdt&&allC.indexOf(bdt)===-1)allC.push(bdt);try{window.parent.postMessage({type:'cd-fill-composer',mode:'clear-card',text:'__CLEAR__',candidates:allC,replace:true,sig:SIG},'*');}catch(e){}});" +
    "headBar.appendChild(clrBtn);" +
    "}" +
    "var subCards=getSubCards();" +
    "var targets=subCards.length>=2?subCards:[document.body];" +
    "for(var idx=0;idx<targets.length;idx++){" +
    "var box=targets[idx];" +
    "if(box.querySelector('.cd-cust-row,.custom-row,.other-row,.cust-row,[data-cd-native-cust=\"1\"],input:not([type=\"hidden\"]):not([type=\"checkbox\"]):not([type=\"radio\"]),textarea'))continue;" +
    "var sgId=subCards.length>=2?(box.getAttribute('data-cd-subcard-id')||('sc'+idx)):'sc0';" +
    "var candBtns=box.querySelectorAll('.opt-btn,[data-opt],.opt,.option,.choice,button');var firstBtn=null,boxPrompts=[];" +
    "for(var b=0;b<candBtns.length;b++){var cb=candBtns[b];if(cb.classList.contains('cd-clear-sel-btn')||isDismissBtn(cb)||isBulkAllEl(cb)||isCustomRowEl(cb))continue;if(!firstBtn)firstBtn=cb;var dp=getOptPrompt(cb,box);if(dp)boxPrompts.push(dp);}" +
    "if(!firstBtn)continue;" +
    "var optsHost=firstBtn.parentElement||box;" +
    "var subjPrefix=deriveBoxCustomPrefix(box,idx,Math.max(1,subCards.length));" +
    "var sampleBadge=firstBtn.querySelector('.status,.status-pill,[data-cd-init-badge]');" +
    "var initFillLbl=sampleBadge?((sampleBadge.getAttribute('data-cd-init-badge')||sampleBadge.textContent||'').trim()||'\\u586b\\u5165'):(isEn?'Fill':'\\u586b\\u5165');" +
    "if(/\\u2713|\\u5df2\\u586b\\u5165|Filled/i.test(initFillLbl))initFillLbl=isEn?'Fill':'\\u586b\\u5165';" +
    "var row=document.createElement('div');row.className='cd-cust-row';row.setAttribute('data-cd-cust-sg',sgId);" +
    "var codeSp=document.createElement('span');codeSp.className='cd-cust-code';codeSp.textContent=isEn?'Other':'\\u5176\\u4ed6';" +
    "var inp=document.createElement('input');inp.type='text';inp.className='cd-cust-inp';inp.placeholder=isEn?'Type custom decision (Enter to fill)\\u2026':'\\u8f93\\u5165\\u672c\\u9898\\u81ea\\u5b9a\\u4e49\\u5904\\u7406\\u610f\\u89c1\\uff08\\u56de\\u8f66\\u586b\\u5165\\uff0c\\u518d\\u70b9\\u9000\\u56de\\uff09\\u2026';" +
    "var actB=document.createElement('button');actB.type='button';actB.className='cd-cust-btn';actB.setAttribute('data-cd-init-badge',initFillLbl);actB.textContent=initFillLbl;" +
    "row.appendChild(codeSp);row.appendChild(inp);row.appendChild(actB);optsHost.appendChild(row);" +
    "(function(rRef,iRef,bRef,sgRef,pfxRef,baseCands,scLen,boxRef,idxRef){" +
    "function fireCustom(fromBtnClick){" +
    "var val=(iRef.value||'').trim();" +
    "var curSel=bRef.getAttribute('data-cd-sel')==='1';" +
    "if(!val){if(curSel&&rRef._cdLastCustomPrompt){var gc0=baseCands.concat([rRef._cdLastCustomPrompt]);lastActEl=bRef;pendingClick={subGroup:sgRef,btn:bRef};try{window.parent.postMessage({type:'cd-embed-preclick',subGroup:sgRef,subCardCount:scLen,wasSelected:true,groupCandidates:gc0},'*');window.parent.postMessage({type:'cd-fill-composer',text:rRef._cdLastCustomPrompt,candidates:gc0,toggleOff:true,replace:true},'*');}catch(e){}}else{iRef.focus();}return;}" +
    "var full=pfxRef?(pfxRef+val):val;" +
    "var wantToggleOff=!!(fromBtnClick&&curSel&&rRef._cdLastCustomPrompt===full);" +
    "var cands=rRef._cdLastCustomPrompt?baseCands.concat([rRef._cdLastCustomPrompt]):baseCands;" +
    "rRef._cdLastCustomPrompt=full;" +
    "lastActEl=bRef;pendingClick={subGroup:sgRef,btn:bRef};" +
    "try{window.parent.postMessage({type:'cd-embed-preclick',subGroup:sgRef,subCardCount:scLen,wasSelected:wantToggleOff,wasCustomInput:true,groupCandidates:cands,groupHeader:extractSubCardHeader(boxRef,idxRef,scLen),sig:SIG},'*');window.parent.postMessage({type:'cd-fill-composer',subGroup:sgRef,subCardCount:scLen,text:full,candidates:cands,groupCandidates:cands,toggleOff:wantToggleOff,replace:true,sig:SIG},'*');if(!wantToggleOff)window.parent.postMessage({type:'PROMPT',prompt:full,_cdFallback:true},'*');}catch(e){}" +
    "}" +
    "rRef.addEventListener('click',function(ev){if(ev.target!==bRef&&ev.target!==iRef)iRef.focus();});" +
    "bRef.addEventListener('click',function(ev){ev.preventDefault();ev.stopPropagation();fireCustom(true);});" +
    "iRef.addEventListener('keydown',function(ev){if(ev.key==='Enter'&&!ev.isComposing){ev.preventDefault();ev.stopPropagation();fireCustom(false);}});" +
    "})(row,inp,actB,sgId,subjPrefix,boxPrompts,Math.max(1,subCards.length),box,idx);" +
    "}" +
    "postResize();" +
    "}" +
    "function extractFallbackAction(el,ev){" +
    "if(!el||!el.getAttribute||isDismissBtn(el))return null;" +
    "var txt=(el.getAttribute('data-prompt')||el.getAttribute('data-chip-prompt')||el.getAttribute('data-text')||el.getAttribute('data-fill')||'').trim();" +
    "if(!txt){var row=resolveTaskRow(el);if(row&&isExecWordBtn(el))txt=(row.getAttribute('data-prompt')||'').trim();}" +
    "if(!txt)return null;" +
    "var mode='';" +
    "if(el.getAttribute('data-prefill')==='1'||(ev&&(ev.ctrlKey||ev.metaKey)))mode='prefill';" +
    "else if(el.hasAttribute('data-cd-turn-chip')||(el.matches&&el.matches('.chip,.next-step-chip,[data-chip-prompt],.chip-primary,.chip-pri,.chip-sec'))||isExecWordBtn(el)){" +
    "var act=(el.getAttribute('data-act')||'').toLowerCase();" +
    "var btTxt=(el.textContent||'').replace(/\\s+/g,' ').trim();" +
    "mode=(act==='new'||/^(\\u542f\\u52a8|Start)$/i.test(btTxt))?'new-conversation':'send';" +
    "}" +
    "return mode?{text:txt,mode:mode}:null;" +
    "}" +
    "function deriveBoxCustomPrefix(box,subIdx,subCount){" +
    "var isEn=/^en/i.test(document.documentElement.lang||'')&&!/[\\u4e00-\\u9fff]/.test(document.body.textContent||'');" +
    "var hdr=extractSubCardHeader(box,subIdx,subCount);" +
    "var cLbl=isEn?'Custom: ':(/\\uff1a$/.test(hdr)?'\\u81ea\\u5b9a\\u4e49\\uff1a':'\\u81ea\\u5b9a\\u4e49: ');" +
    "if(hdr)return hdr+'\\n'+cLbl;" +
    "return cLbl;" +
    "}" +
    "function fireNativeCustomRow(custRow,fromBtnClick){" +
    "if(!custRow)return false;" +
    "var inp=custRow.querySelector('input:not([type=\"hidden\"]):not([type=\"checkbox\"]):not([type=\"radio\"]),textarea');" +
    "var btn=custRow.querySelector('#customBtn,.custom-btn,.custom-send,.other-btn,button,[role=\"button\"]')||custRow;" +
    "if(!inp)return false;" +
    "var info=resolveSubCardInfo(btn);" +
    "var box=info.box||custRow.parentElement||document.body;" +
    "var sg=info.subGroup||'sc0';" +
    "var sIdx=typeof info.subIndex==='number'?info.subIndex:0;" +
    "var scLen=info.subCardCount||1;" +
    "var val=(inp.value||'').trim();" +
    "var curSel=!!(btn.getAttribute('data-cd-sel')==='1'||selectedByGroup[sg]===btn);" +
    "var baseCands=collectBoxCandidates(box);" +
    "var gHdr=extractSubCardHeader(box,sIdx,scLen);" +
    "if(!val){" +
    "if(curSel&&custRow._cdLastCustomPrompt){" +
    "lastActEl=btn;pendingClick={subGroup:sg,btn:btn};" +
    "try{window.parent.postMessage({type:'cd-embed-preclick',subGroup:sg,subCardCount:scLen,wasSelected:true,wasCustomInput:true,groupCandidates:baseCands,groupHeader:gHdr,sig:SIG},'*');window.parent.postMessage({type:'cd-fill-composer',subGroup:sg,subCardCount:scLen,groupHeader:gHdr,text:custRow._cdLastCustomPrompt,candidates:baseCands,groupCandidates:baseCands,toggleOff:true,replace:true,sig:SIG},'*');}catch(e){}" +
    "}else{inp.focus();}" +
    "return true;" +
    "}" +
    "var pfx=deriveBoxCustomPrefix(box,sIdx,scLen);" +
    "var full=pfx?(pfx+val):val;" +
    "var wantToggleOff=!!(fromBtnClick&&curSel&&custRow._cdLastCustomPrompt===full);" +
    "var cands=custRow._cdLastCustomPrompt&&baseCands.indexOf(custRow._cdLastCustomPrompt)===-1?baseCands.concat([custRow._cdLastCustomPrompt]):baseCands;" +
    "custRow._cdLastCustomPrompt=full;" +
    "lastActEl=btn;pendingClick={subGroup:sg,btn:btn};" +
    "try{window.parent.postMessage({type:'cd-embed-preclick',subGroup:sg,subCardCount:scLen,wasSelected:wantToggleOff,wasCustomInput:true,groupCandidates:cands,groupHeader:gHdr,sig:SIG},'*');window.parent.postMessage({type:'cd-fill-composer',subGroup:sg,subCardCount:scLen,groupHeader:gHdr,text:full,candidates:cands,groupCandidates:cands,toggleOff:wantToggleOff,replace:true,sig:SIG},'*');if(!wantToggleOff)window.parent.postMessage({type:'PROMPT',prompt:full,_cdFallback:true},'*');}catch(e){}" +
    "return true;" +
    "}" +
    "window.addEventListener('click',function(ev){" +
    "var t=ev.target;if(!t)return;" +
    "if(t.closest&&t.closest('.cd-cust-row,.cd-clear-sel-btn'))return;" +
    "if(isDecisionCardDom()){" +
    "var rawCr=findNativeCustomRow(t);" +
    "if(rawCr){" +
    "if(t.tagName==='INPUT'||t.tagName==='TEXTAREA')return;" +
    "var crBtn=t.closest&&t.closest('button,[role=\"button\"],.custom-btn,#customBtn,.custom-send,.other-btn');" +
    "if(crBtn&&fireNativeCustomRow(rawCr,true)){ev.preventDefault();ev.stopPropagation();if(ev.stopImmediatePropagation)ev.stopImmediatePropagation();return;}" +
    "}" +
    "var candAct=(t.closest&&t.closest('button,[role=\"button\"],[data-act],[data-chip-prompt],[data-prompt],[data-text],[data-val],.opt-btn,[data-opt],.opt,.option,label,[onclick]'))||t;" +
    "var bulkEl=isBulkAllEl(candAct);" +
    "if(bulkEl){" +
    "var scs=getSubCards();" +
    "if(scs.length>=2){" +
    "var recItems=[];" +
    "for(var ri=0;ri<scs.length;ri++){" +
    "var scBox=scs[ri];var rsg=scBox.getAttribute('data-cd-subcard-id')||('sc'+ri);" +
    "var rBtn=scBox.querySelector('.opt.rec,.opt-btn.rec,[data-rec=\"1\"],.rec');if(!rBtn){var rbs=scBox.querySelectorAll('.opt-btn,[data-opt],.opt,.option,button');for(var rj=0;rj<rbs.length;rj++){if(!rbs[rj].classList.contains('cd-cust-btn')&&!rbs[rj].classList.contains('cd-clear-sel-btn')&&!isDismissBtn(rbs[rj])&&!isBulkAllEl(rbs[rj])&&!isCustomRowEl(rbs[rj])){rBtn=rbs[rj];break;}}}" +
    "var rp=rBtn?getOptPrompt(rBtn,scBox):'';" +
    "if(rBtn&&rp)recItems.push({subGroup:rsg,btn:rBtn,text:rp,groupCandidates:collectBoxCandidates(scBox)});" +
    "}" +
    "if(recItems.length>=2){" +
    "ev.preventDefault();ev.stopPropagation();if(ev.stopImmediatePropagation)ev.stopImmediatePropagation();" +
    "lastActEl=bulkEl;" +
    "var allAlready=true;" +
    "for(var ai=0;ai<recItems.length;ai++){if(selectedByGroup[recItems[ai].subGroup]!==recItems[ai].btn&&recItems[ai].btn.getAttribute('data-cd-sel')!=='1'){allAlready=false;break;}}" +
    "if(allAlready){" +
    "selectedByGroup={};resetAllOptionUI();syncClearSelBtnVisibility();syncDecisionStatusBar();" +
    "try{window.parent.postMessage({type:'cd-fill-composer',mode:'clear-card',text:'__CLEAR__',candidates:collectBoxCandidates(document.body),replace:true,sig:SIG},'*');}catch(e){}" +
    "}else{" +
    "selectedByGroup={};resetAllOptionUI();" +
    "for(var si=0;si<recItems.length;si++){selectedByGroup[recItems[si].subGroup]=recItems[si].btn;applyBtnSelectedUI(recItems[si].btn);}" +
    "syncClearSelBtnVisibility();syncDecisionStatusBar();" +
    "try{window.parent.postMessage({type:'cd-fill-composer',mode:'fill-batch-slots',batchSlots:recItems.map(function(x){return{subGroup:x.subGroup,text:x.text,groupCandidates:x.groupCandidates};}),subCardCount:scs.length,replace:true,sig:SIG},'*');}catch(e){}" +
    "}" +
    "return;" +
    "}" +
    "}" +
    "}else if(!isDismissBtn(candAct)&&!candAct.classList.contains('cd-clear-sel-btn')&&!isCustomRowEl(candAct)){" +
    "var dInfo=resolveSubCardInfo(candAct);" +
    "var dBtn=dInfo.btn||candAct;" +
    "var dPrompt=getOptPrompt(dBtn,dInfo.box);" +
    "if(dPrompt){" +
    "ev.preventDefault();ev.stopPropagation();if(ev.stopImmediatePropagation)ev.stopImmediatePropagation();" +
    "lastActEl=dBtn;" +
    "var dWasSel=!!(selectedByGroup[dInfo.subGroup]===dBtn||dBtn.getAttribute('data-cd-sel')==='1');" +
    "var dCands=(dInfo.box&&dInfo.subGroup!=='__ALL__'&&dInfo.subGroup!=='__CUSTOM__')?collectBoxCandidates(dInfo.box):collectBoxCandidates(document.body);" +
    "pendingClick={subGroup:dInfo.subGroup,btn:dBtn};" +
    "try{window.parent.postMessage({type:'cd-embed-preclick',subGroup:dInfo.subGroup,subCardCount:dInfo.subCardCount,wasSelected:dWasSel,groupCandidates:dCands,sig:SIG},'*');window.parent.postMessage({type:'cd-fill-composer',subGroup:dInfo.subGroup,subCardCount:dInfo.subCardCount,text:dPrompt,candidates:dCands,groupCandidates:dCands,toggleOff:dWasSel,replace:true,sig:SIG},'*');}catch(e){}" +
    "return;" +
    "}" +
    "}" +
    "}" +
    "lastActEl=(t.closest&&t.closest('button,[role=\"button\"],[data-act],[data-chip-prompt],[data-prompt],[data-text],.opt-btn,[data-opt],.opt,.option,label,[onclick]'))||t;" +
    "var info=resolveSubCardInfo(lastActEl);" +
    "var hitB=info.btn||lastActEl;" +
    "var wasSel=!!(hitB&&(hitB.getAttribute('data-cd-sel')==='1'||selectedByGroup[info.subGroup]===hitB));" +
    "var grpCands=(info.box&&info.subGroup!=='__ALL__'&&info.subGroup!=='__CUSTOM__')?collectBoxCandidates(info.box):null;" +
    "var grpHdr=(info.box&&info.subGroup!=='__ALL__')?extractSubCardHeader(info.box,info.subIndex,info.subCardCount):'';" +
    "var fb=extractFallbackAction(lastActEl,ev);" +
    "pendingClick={subGroup:info.subGroup,btn:hitB};" +
    "try{window.parent.postMessage({type:'cd-embed-preclick',subGroup:info.subGroup,subCardCount:info.subCardCount,wasSelected:wasSel,wasCustomInput:!!info.isCustom,groupCandidates:grpCands,groupHeader:grpHdr,fallbackText:fb?fb.text:'',fallbackMode:fb?fb.mode:'',sig:SIG},'*');}catch(e){}" +
    "},true);" +
    "window.addEventListener('keydown',function(ev){" +
    "if(ev.key!=='Enter'||ev.isComposing)return;" +
    "var t=ev.target;if(!t)return;" +
    "if(isDecisionCardDom()&&t.closest){" +
    "var rawCr=findNativeCustomRow(t);" +
    "if(rawCr&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA')&&fireNativeCustomRow(rawCr,false)){ev.preventDefault();ev.stopPropagation();if(ev.stopImmediatePropagation)ev.stopImmediatePropagation();return;}" +
    "}" +
    "lastActEl=t;" +
    "var info=resolveSubCardInfo(t);" +
    "var kHdr=(info.box&&info.subGroup!=='__ALL__')?extractSubCardHeader(info.box,info.subIndex,info.subCardCount):'';" +
    "var fb=extractFallbackAction(t,ev);" +
    "pendingClick={subGroup:info.subGroup,btn:info.btn||t};" +
    "try{window.parent.postMessage({type:'cd-embed-preclick',subGroup:info.subGroup,subCardCount:info.subCardCount,wasCustomInput:!!info.isCustom,groupHeader:kHdr,fallbackText:fb?fb.text:'',fallbackMode:fb?fb.mode:'',sig:SIG},'*');}catch(e){}" +
    "},true);" +
    "function isDismissBtn(b){" +
    "if(!b)return false;" +
    "if(b.matches('[data-turn-dismiss],#dismissC,.icon-x,[data-act=\"dismiss\"]'))return true;" +
    "var al=(b.getAttribute('aria-label')||b.getAttribute('title')||'').toLowerCase();" +
    "if(/dismiss|close|\\u5173\\u95ed|\\u5ffd\\u7565/.test(al))return true;" +
    "var t=(b.textContent||'').trim();" +
    "return t==='\\u00d7'||t==='\\u2715'||t==='\\u2716'||t==='x'||t==='X'||(t===''&&!!b.querySelector('svg')&&b.getBoundingClientRect().width<=36);" +
    "}" +
    "function upgradeTurnWrapUp(){" +
    "if(!document.body||isDecisionCardDom())return;" +
    "var tw=document.querySelector('[data-turn-box],#cardC,.turn-box,.wrapup-card,[data-turn-next],[data-cd-turn-wrapup=\"1\"]');" +
    "if(!tw&&!document.querySelector('[data-proposed-task-state],.suggested-card,#cardB')&&!findTaskRows(document.body).length){" +
    "var allBtns=document.querySelectorAll('button');" +
    "for(var i=0;i<allBtns.length;i++){" +
    "var bt=allBtns[i];" +
    "if(bt.matches('[data-testid=\"next-step-chip\"],[data-chip-prompt],.next-step-chip,.chip-primary,.chip-pri')||/(?:Ctrl|Cmd|\\u2318)\\s*\\+?\\s*(?:\\u21b5|\\u23ce|Enter)/i.test(bt.textContent||'')){" +
    "var cur=bt;while(cur&&cur.parentElement&&cur.parentElement!==document.body&&!cur.parentElement.classList.contains('stack')){cur=cur.parentElement;}" +
    "tw=cur;break;" +
    "}" +
    "}" +
    "}" +
    "while(tw){" +
    "var twKids=visKids(tw);" +
    "if(twKids.length===1&&(twKids[0].tagName==='DIV'||twKids[0].tagName==='SECTION'||twKids[0].tagName==='ARTICLE'||twKids[0].tagName==='MAIN')){" +
    "tw.removeAttribute('data-cd-turn-wrapup');" +
    "tw.setAttribute('data-cd-turn-outer','1');" +
    "tw=twKids[0];" +
    "}else{break;}" +
    "}" +
    "if(!tw||tw.getAttribute('data-cd-tw-upgraded')==='1')return;" +
    "tw.setAttribute('data-cd-tw-upgraded','1');" +
    "var anc=tw.parentElement;" +
    "while(anc&&anc!==document.body){anc.removeAttribute('data-cd-turn-wrapup');if(visKids(anc).length===1)anc.setAttribute('data-cd-turn-outer','1');anc=anc.parentElement;}" +
    "tw.setAttribute('data-cd-turn-wrapup','1');" +
    "var btns=Array.prototype.slice.call(tw.querySelectorAll('button'));" +
    "var dis=null,chips=[];" +
    "for(var j=0;j<btns.length;j++){if(!dis&&isDismissBtn(btns[j]))dis=btns[j];else chips.push(btns[j]);}" +
    "if(dis){dis.setAttribute('data-cd-turn-dismiss','1');dis.style.position='';dis.style.top='';dis.style.right='';dis.innerHTML=X_SVG;dis.addEventListener('click',function(ev){ev.stopPropagation();hideBox(tw);checkRemaining();});}" +
    "var chipsRow=chips.length?chips[0].parentElement:null;" +
    "if(chipsRow)chipsRow.setAttribute('data-cd-turn-chips','1');" +
    "var isMac=/mac|iphone|ipad|ipod/i.test(navigator.userAgent||'');" +
    "var modLbl=isMac?'\\u2318':'Ctrl';" +
    "var priIdx=0;" +
    "for(var p=0;p<chips.length;p++){if(chips[p].matches('[data-cd-chip-primary=\"1\"],.chip-primary,.chip-pri,.primary,[data-primary=\"1\"]')){priIdx=p;break;}}" +
    "for(var c=0;c<chips.length;c++){" +
    "var ch=chips[c];ch.setAttribute('data-cd-turn-chip','1');" +
    "if(c===priIdx){" +
    "ch.setAttribute('data-cd-chip-primary','1');" +
    "var kbds=ch.querySelectorAll('kbd,.kbd,.kbd-row,.cd-sc,[data-cds=\"Shortcut\"]');" +
    "for(var k=0;k<kbds.length;k++)kbds[k].remove();" +
    "var rawLbl=(ch.textContent||'').replace(/\\s*(?:Ctrl|Cmd|\\u2318|\\u2303)\\s*\\+?\\s*(?:\\u21b5|\\u23ce|Enter)\\s*$/i,'').trim();" +
    "if(rawLbl){ch.setAttribute('data-cd-has-sc','1');ch.innerHTML='<span class=\"cd-chip-lbl\"></span><span class=\"cd-sc\" aria-hidden=\"true\"><kbd class=\"cd-kbd\">'+modLbl+'</kbd><kbd class=\"cd-kbd cd-kbd-sq\">\\u21b5</kbd></span>';ch.querySelector('.cd-chip-lbl').textContent=rawLbl;}" +
    "}" +
    "(function(chipRef){chipRef.addEventListener('click',function(ev){if(ev.ctrlKey||ev.metaKey)return;window.setTimeout(function(){hideBox(tw);checkRemaining();},0);});})(ch);" +
    "}" +
    "var recapEl=tw.querySelector('[data-turn-recap],.tb-recap,.recap');" +
    "var askEl=tw.querySelector('[data-turn-ask],.tb-ask,.ask,.question');" +
    "if(!recapEl&&!askEl){" +
    "var cands=tw.querySelectorAll('p,div,h1,h2,h3,h4');var leaves=[];" +
    "for(var m=0;m<cands.length;m++){" +
    "var el=cands[m];" +
    "if(el===tw||el===chipsRow||(chipsRow&&(el.contains(chipsRow)||chipsRow.contains(el)))||(dis&&dis.contains(el)))continue;" +
    "var hasBlockChild=false;for(var q=0;q<el.children.length;q++){var tag=el.children[q].tagName;if((tag==='P'||tag==='DIV')&&el.children[q]!==dis&&(el.children[q].textContent||'').trim()){hasBlockChild=true;break;}}" +
    "if(!hasBlockChild&&(el.textContent||'').trim())leaves.push(el);" +
    "}" +
    "if(leaves.length>=2){recapEl=leaves[0];askEl=leaves[1];}else if(leaves.length===1){askEl=leaves[0];}" +
    "}" +
    "var recapOldPar=recapEl?recapEl.parentElement:null;" +
    "if(recapEl)recapEl.setAttribute('data-cd-turn-recap','1');" +
    "if(askEl)askEl.setAttribute('data-cd-turn-ask','1');" +
    "var isAfterAns=root&&root.getAttribute('data-cd-after-answer')==='1';" +
    "if(isAfterAns&&recapEl&&askEl){hideBox(recapEl);}" +
    "var leadEl=(!isAfterAns&&recapEl)||askEl||recapEl;" +
    "if(dis&&leadEl){" +
    "var lp=leadEl.parentElement;" +
    "if(lp&&lp!==tw&&lp.contains(dis)){lp.setAttribute('data-cd-turn-top','1');}else{" +
    "var topWrap=document.createElement('div');topWrap.setAttribute('data-cd-turn-top','1');" +
    "leadEl.parentElement.insertBefore(topWrap,leadEl);topWrap.appendChild(leadEl);topWrap.appendChild(dis);" +
    "}" +
    "}" +
    "if(isAfterAns&&recapOldPar&&recapOldPar!==tw&&!visKids(recapOldPar).length){hideBox(recapOldPar);}" +
    "}" +
    "function bindProposedTasks(){" +
    "if(!document.body||document.body.getAttribute('data-cd-prop-bound')==='1')return;" +
    "document.body.setAttribute('data-cd-prop-bound','1');" +
    "document.addEventListener('click',function(ev){" +
    "var t=ev.target;if(!t||!t.closest)return;" +
    "var disRowBtn=t.closest('[data-act=\"dismiss\"],.sc-row .icon-x');" +
    "if(!disRowBtn){var b=t.closest('button');if(b&&isDismissBtn(b)&&!b.closest('[data-cd-turn-wrapup=\"1\"]'))disRowBtn=b;}" +
    "if(disRowBtn){" +
    "var row=resolveTaskRow(disRowBtn)||disRowBtn.closest('[data-proposed-task-state],.sc-row,.task-row');" +
    "if(row){var sig=getRowSig(row);if(sig){try{window.parent.postMessage({type:'cd-embed-row-handled',rowSig:sig},'*');}catch(e){}}window.setTimeout(function(){if(row.isConnected)row.remove();syncProposedBanner(null);},0);}" +
    "}" +
    "});" +
    "}" +
    "function handleExecAck(d){" +
    "if(d.id==='start-all'||isStartAllBtn(lastActEl)){notifyHidden();return;}" +
    "var tw=lastActEl&&lastActEl.closest&&lastActEl.closest('[data-cd-turn-wrapup=\"1\"]');" +
    "if(tw){hideBox(tw);checkRemaining();return;}" +
    "var row=resolveTaskRow(lastActEl);" +
    "if(row){" +
    "var sig=getRowSig(row)||normPref(d.promptPrefix||'');" +
    "if(sig){try{window.parent.postMessage({type:'cd-embed-row-handled',rowSig:sig},'*');}catch(e){}}" +
    "hideBox(row);if(row.parentElement)row.remove();" +
    "syncProposedBanner(null);" +
    "return;" +
    "}" +
    "notifyHidden();" +
    "}" +
    "function boot(){rememberInitialOptionBadges();upgradeTurnWrapUp();getSubCards();upgradeDecisionCustomInputs();bindProposedTasks();if(!isDecisionCardDom()&&(document.querySelectorAll('.suggested-card,#cardB,[data-proposed-task-state],[data-cd-turn-wrapup=\"1\"],[data-turn-next],[data-turn-box]').length>0||hasVisibleCardNodes()))hadTransientCard=true;if(typeof ResizeObserver==='function'&&document.body){try{new ResizeObserver(function(){checkRemaining();postResize(false);}).observe(document.body);}catch(e){}}if(typeof IntersectionObserver==='function'&&document.body){try{new IntersectionObserver(function(es){for(var i=0;i<es.length;i++){if(es[i].isIntersecting){postResize(true);break;}}}).observe(document.body);}catch(e){}}window.addEventListener('load',function(){postResize(true);});window.addEventListener('focus',function(){postResize(true);});window.addEventListener('pageshow',function(){postResize(true);});window.addEventListener('resize',function(){postResize(false);});document.addEventListener('visibilitychange',function(){if(!document.hidden)postResize(true);});if(document.fonts&&document.fonts.ready){try{document.fonts.ready.then(function(){postResize(false);});}catch(e){}}postResize(true);window.setTimeout(function(){postResize(false);checkRemaining();},20);window.setTimeout(function(){postResize(false);},120);}" +
    "if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();" +
    "window.addEventListener('message',function(ev){" +
    "var d=ev&&ev.data;if(!d||typeof d!=='object')return;" +
    "if(d.type==='cd-embed-ping-size'){if(!sentHide){postResize(true);if(typeof requestAnimationFrame==='function')requestAnimationFrame(function(){postResize(false);});}return;}" +
    "if(d.type==='cd-fill-composer-ack'){" +
    "if(d.mode==='send'||d.mode==='new-conversation'){handleExecAck(d);return;}" +
    "var sg=d.subGroup||'sc0';" +
    "if(d.mode==='batch-prefill'){" +
    "selectedByGroup={};" +
    "}else if(d.mode==='toggled-off'){delete selectedByGroup[sg];}else{" +
    "var hitBtn=(pendingClick&&pendingClick.subGroup===sg&&pendingClick.btn)||lastActEl;" +
    "if(sg==='__ALL__'){selectedByGroup={'__ALL__':hitBtn};}else{delete selectedByGroup['__ALL__'];if(hitBtn)selectedByGroup[sg]=hitBtn;}" +
    "}" +
    "var actGroups=Array.isArray(d.activeSubGroups)?d.activeSubGroups:Object.keys(selectedByGroup);" +
    "var actSlots=Array.isArray(d.activeSlots)?d.activeSlots:null;" +
    "var ackComp=typeof d.composerText==='string'?d.composerText:'';" +
    "window.setTimeout(function(){reconcileMultiSelectDOM(actGroups,actSlots,ackComp);postResize();},0);" +
    "return;" +
    "}" +
    "if(d.type!=='cd-embed-sync-state')return;" +
    "if(d.theme&&root)root.setAttribute('data-cd-theme',d.theme);" +
    "if(d.afterAnswer&&root&&root.getAttribute('data-cd-after-answer')!=='1'){" +
    "root.setAttribute('data-cd-after-answer','1');" +
    "var rc=document.querySelector('[data-cd-turn-recap=\"1\"]');" +
    "var ak=document.querySelector('[data-cd-turn-ask=\"1\"]');" +
    "var dm=document.querySelector('[data-cd-turn-dismiss=\"1\"]');" +
    "if(rc&&ak){var rcp=rc.parentElement;hideBox(rc);if(dm&&ak.parentElement&&ak.parentElement.getAttribute('data-cd-turn-top')!=='1'){var twp=document.createElement('div');twp.setAttribute('data-cd-turn-top','1');ak.parentElement.insertBefore(twp,ak);twp.appendChild(ak);twp.appendChild(dm);}if(rcp&&!rcp.hasAttribute('data-cd-turn-wrapup')&&!visKids(rcp).length)hideBox(rcp);}" +
    "}" +
    "if(sentHide){postHideToParent();return;}" +
    "if(d.hasFollowingTurn&&!isDecisionCardDom()){var tws=document.querySelectorAll('[data-cd-turn-wrapup=\"1\"],.suggested-card,#cardB');for(var i=0;i<tws.length;i++)hideBox(tws[i]);notifyHidden();return;}" +
    "var rows=findTaskRows(document.body);var touched=false;" +
    "var usedP=Array.isArray(d.usedPrefixes)?d.usedPrefixes:[];" +
    "var usedH=Array.isArray(d.handledHashes)?d.handledHashes:[];" +
    "if(rows.length&&(usedP.length||usedH.length)){" +
    "for(var r=0;r<rows.length;r++){" +
    "var rowEl=rows[r];var p=normPref(rowEl.getAttribute('data-prompt')||'');var rs=getRowSig(rowEl);" +
    "var hit=(p&&usedP.indexOf(p)!==-1)||(rs&&usedP.indexOf(rs)!==-1)||(rs&&usedH.indexOf(fnvHex(CID+'|row|'+rs))!==-1)||(p&&usedH.indexOf(fnvHex(CID+'|row|'+p))!==-1);" +
    "if(hit){hideBox(rowEl);if(rowEl.parentElement)rowEl.remove();touched=true;}" +
    "}" +
    "}" +
    "if(Array.isArray(d.activeSubGroups)){reconcileMultiSelectDOM(d.activeSubGroups,d.activeSlots,d.composerText);}" +
    "if(touched)syncProposedBanner(null);else checkRemaining();" +
    "postResize();" +
    "});" +
    "})();" +
    "<" +
    "/script>";
  let internalCardFilling = false;

  const countViewUserTurns = (view) => {
    if (!view) return 0;
    let steps = view.querySelectorAll('[data-testid="user-input-step"], [data-testid="user-message"]');
    if (!steps.length) {
      steps = view.querySelectorAll('[data-testid="user-message-bubble"], [data-testid="user-message-content"]');
    }
    return steps.length;
  };

  const collectActiveEmbedSelection = (cid, embedId, curComposerText) => {
    const activeSubGroups = [];
    const activeSlots = [];
    const scopeCid = cid || "global";
    if (!embedId) return { activeSubGroups, activeSlots };
    const slots = composerCardSlotsByCid.get(scopeCid);
    if (!slots || !slots.size) return { activeSubGroups, activeSlots };
    const prefix = embedId + ":";
    const entries = Array.from(slots.entries());
    for (let idx = 0; idx < entries.length; idx++) {
      const [k, val] = entries[idx];
      const others = [];
      for (let j = 0; j < entries.length; j++) {
        if (j !== idx && entries[j][1]) others.push(entries[j][1]);
      }
      const liveMatch = curComposerText ? locateSlotBlockInText(curComposerText, val, null, others) : "";
      if (!val || !liveMatch) {
        if (curComposerText !== null) slots.delete(k);
        continue;
      }
      if (liveMatch !== val) slots.set(k, liveMatch);
      if (k.startsWith(prefix)) {
        const sg = k.slice(prefix.length);
        activeSubGroups.push(sg);
        activeSlots.push({ subGroup: sg, text: liveMatch });
      }
    }
    return { activeSubGroups, activeSlots };
  };

  const hasDecisionEmbedInView = (view) => {
    if (!view || !view.querySelectorAll) return false;
    const embeds = view.querySelectorAll('[data-testid="agent-embed"]');
    for (let i = 0; i < embeds.length; i++) {
      const el = embeds[i];
      if (!el || el._cdForceHidden || el.getAttribute("data-cd-embed-hidden") === "1") continue;
      const raw = getCanonicalEmbedRaw(el);
      if (raw && isDecisionOrPatrolCardHtml(raw)) return true;
    }
    return false;
  };

  const handleUserComposerMutation = (lexEl) => {
    if (_bus.gen !== window.__cdPatchGen || !lexEl || internalCardFilling) return;
    const view = lexEl.closest && lexEl.closest('[data-testid="conversation-view"]');
    const card = lexEl.closest && lexEl.closest(".surface-composer-card");
    const cid = getCascadeScopeId(view || lexEl);
    const scopeCid = cid || "global";
    const curTxt = readLexicalPlainText(lexEl);
    if (!curTxt) {
      const hadSlots = composerCardSlotsByCid.has(scopeCid) || cardComposerDraftsByCid.has(scopeCid);
      cardComposerDraftsByCid.delete(scopeCid);
      composerCardSlotsByCid.delete(scopeCid);
      if (view) view._cdUserClearedDraftCid = scopeCid;
      if (card) syncPasteDocStrip(card, lexEl);
      if (view && (hadSlots || hasDecisionEmbedInView(view))) {
        syncEmbedLifecycleForView(view);
      }
      return;
    }
    if (view && view._cdUserClearedDraftCid === scopeCid) {
      view._cdUserClearedDraftCid = "";
    }
    let pruned = false;
    if (cardComposerDraftsByCid.has(scopeCid) || composerCardSlotsByCid.has(scopeCid)) {
      if (scopeCid !== "global" && cardComposerDraftsByCid.has(scopeCid)) {
        cardComposerDraftsByCid.set(scopeCid, { text: curTxt, turnCount: countViewUserTurns(view) });
      }
      const slots = composerCardSlotsByCid.get(scopeCid);
      if (slots && slots.size) {
        const entries = Array.from(slots.entries());
        for (let i = 0; i < entries.length; i++) {
          const [k, val] = entries[i];
          const others = [];
          for (let j = 0; j < entries.length; j++) {
            if (j !== i && entries[j][1]) others.push(entries[j][1]);
          }
          const liveBlk = locateSlotBlockInText(curTxt, val, null, others);
          if (!val || !liveBlk) {
            slots.delete(k);
            pruned = true;
          } else if (liveBlk !== val) {
            slots.set(k, liveBlk);
            pruned = true;
          }
        }
        if (!slots.size) {
          composerCardSlotsByCid.delete(scopeCid);
          cardComposerDraftsByCid.delete(scopeCid);
        }
      }
    }
    if (view && (pruned || hasDecisionEmbedInView(view))) {
      syncEmbedLifecycleForView(view);
    }
  };

  const scheduleUserComposerMutation = (lexEl) => {
    if (_bus.gen !== window.__cdPatchGen || !lexEl || internalCardFilling || lexEl._cdDraftSyncQueued) return;
    lexEl._cdDraftSyncQueued = true;
    queueMicrotask(() => {
      lexEl._cdDraftSyncQueued = false;
      if (_bus.gen !== window.__cdPatchGen) return;
      if (lexEl.isConnected) handleUserComposerMutation(lexEl);
    });
  };

  const bindCardDraftEditTracker = (lexEl) => {
    if (!lexEl) return;
    if (lexEl._cdDraftTrackGen !== _bus.gen) {
      if (typeof lexEl._cdDraftCleanup === "function") {
        try {
          lexEl._cdDraftCleanup();
        } catch {}
      }
      lexEl._cdDraftTrackGen = _bus.gen;
      lexEl._cdDraftTrackBound = true;
      const onDomInput = () => {
        if (_bus.gen !== window.__cdPatchGen) return;
        scheduleUserComposerMutation(lexEl);
      };
      const onDomCut = () => {
        if (_bus.gen !== window.__cdPatchGen) return;
        scheduleUserComposerMutation(lexEl);
      };
      const onDomKeyUp = (ev) => {
        if (_bus.gen !== window.__cdPatchGen) return;
        if (
          ev.key === "Backspace" ||
          ev.key === "Delete" ||
          ((ev.ctrlKey || ev.metaKey) && (ev.key === "x" || ev.key === "X" || ev.key === "z" || ev.key === "Z"))
        ) {
          scheduleUserComposerMutation(lexEl);
        }
      };
      lexEl.addEventListener("input", onDomInput);
      lexEl.addEventListener("cut", onDomCut);
      lexEl.addEventListener("keyup", onDomKeyUp);
      const cleanDom = () => {
        lexEl.removeEventListener("input", onDomInput);
        lexEl.removeEventListener("cut", onDomCut);
        lexEl.removeEventListener("keyup", onDomKeyUp);
        if (lexEl._cdDraftTrackGen === _bus.gen) {
          delete lexEl._cdDraftTrackGen;
          delete lexEl._cdDraftTrackBound;
          delete lexEl._cdDraftCleanup;
        }
      };
      lexEl._cdDraftCleanup = cleanDom;
      draftTrackerCleanups.push(cleanDom);
    }
    const ed = lexEl.__lexicalEditor;
    if (ed && typeof ed.registerUpdateListener === "function" && lexEl._cdLexDraftGen !== _bus.gen) {
      if (typeof lexEl._cdLexDraftCleanup === "function") {
        try {
          lexEl._cdLexDraftCleanup();
        } catch {}
      }
      lexEl._cdLexDraftGen = _bus.gen;
      lexEl._cdLexDraftBound = true;
      let unsub = null;
      const onLexUpdate = (arg) => {
        if (_bus.gen !== window.__cdPatchGen) {
          if (typeof unsub === "function") {
            try {
              unsub();
            } catch {}
          }
          return;
        }
        if (internalCardFilling || isSelOnlyUpdate(arg)) return;
        scheduleUserComposerMutation(lexEl);
      };
      onLexUpdate._cdLexDraftGen = _bus.gen;
      unsub = ed.registerUpdateListener(onLexUpdate);
      const cleanLex = () => {
        if (typeof unsub === "function") {
          try {
            unsub();
          } catch {}
        }
        if (lexEl._cdLexDraftGen === _bus.gen) {
          delete lexEl._cdLexDraftGen;
          delete lexEl._cdLexDraftBound;
          delete lexEl._cdLexDraftCleanup;
        }
      };
      lexEl._cdLexDraftCleanup = cleanLex;
      draftTrackerCleanups.push(cleanLex);
    }
  };

  const maybeRestoreCardDraftForView = (view, cid, hasEmbedsHint) => {
    if (!view) return "";
    const localLex = view.querySelector('.surface-composer-card [data-lexical-editor="true"], [data-lexical-editor="true"]');
    if (!localLex) return "";
    bindCardDraftEditTracker(localLex);
    const hasSavedDraft = !!(cid && cid !== "global" && cardComposerDraftsByCid.has(cid));
    const hasSavedSlots = !!(cid && cid !== "global" && composerCardSlotsByCid.has(cid));
    if (!hasSavedDraft && !hasSavedSlots && hasEmbedsHint === false) {
      if (cid && cid !== "global" && localLex.__lexicalEditor) {
        localLex._cdRestoredForCid = cid;
      }
      return "";
    }
    let curTxt = readLexicalPlainText(localLex);
    if (!cid || cid === "global") return curTxt;
    const saved = cardComposerDraftsByCid.get(cid);
    if (saved) {
      const curTurns = countViewUserTurns(view);
      if (curTurns > saved.turnCount) {
        cardComposerDraftsByCid.delete(cid);
        composerCardSlotsByCid.delete(cid);
        localLex._cdRestoredForCid = cid;
        return curTxt;
      }
      if (
        !curTxt &&
        saved.text &&
        localLex.__lexicalEditor &&
        localLex._cdRestoredForCid !== cid &&
        view._cdUserClearedDraftCid !== cid
      ) {
        localLex._cdRestoredForCid = cid;
        internalCardFilling = true;
        try {
          if (fillPlainTextIntoLexical(localLex, saved.text, true)) {
            curTxt = saved.text;
            const scope = (localLex.closest && localLex.closest(".surface-composer-card")) || view;
            ensureComposerSendReady(localLex, false, scope);
          }
        } finally {
          internalCardFilling = false;
        }
        return curTxt;
      }
    }
    if (localLex.__lexicalEditor) {
      localLex._cdRestoredForCid = cid;
    }
    return curTxt;
  };

  const armTailCardSendDismiss = (scope, targetEmbed) => {
    const view =
      (scope && scope.getAttribute && scope.getAttribute("data-testid") === "conversation-view"
        ? scope
        : scope && scope.closest && scope.closest('[data-testid="conversation-view"]')) ||
      getActiveSwitchView();
    if (!view) return;
    const cid = getCascadeScopeId(view);
    const until = performance.now() + 380;
    let armedAny = false;
    const armOne = (embed) => {
      if (!embed || embed._cdForceHidden) return;
      const raw = getCanonicalEmbedRaw(embed);
      if (raw && isDecisionOrPatrolCardHtml(raw)) return;
      const isTransient = !!(raw && (isTurnWrapUpOnlyHtml(raw) || hasProposedTasksHtml(raw)));
      if (!isTransient && embed !== targetEmbed) return;
      const sig = raw ? getEmbedSigHash(cid, raw) : "";
      embed._cdPendingSendDismissUntil = until;
      embed._cdPendingSendDismissArmed = true;
      embed.setAttribute("data-cd-embed-dismissing", "1");
      if (embed._cdTailEmbed) {
        embed._cdTailEmbed._cdPendingSendDismissUntil = until;
        embed._cdTailEmbed.setAttribute("data-cd-embed-dismissing", "1");
      }
      if (sig) recordHandledKey(sig);
      armedAny = true;
    };
    const embeds = view.querySelectorAll('[data-testid="agent-embed"]');
    for (let i = 0; i < embeds.length; i++) armOne(embeds[i]);
    if (targetEmbed) armOne(targetEmbed);
    if (armedAny) {
      if (view._cdTailDismissTimer) window.clearTimeout(view._cdTailDismissTimer);
      view._cdTailDismissTimer = window.setTimeout(() => {
        view._cdTailDismissTimer = 0;
        if (view.isConnected) flushTailCardSendDismiss(view);
      }, 390);
    }
  };

  const flushTailCardSendDismiss = (scope) => {
    const view =
      (scope && scope.getAttribute && scope.getAttribute("data-testid") === "conversation-view"
        ? scope
        : scope && scope.closest && scope.closest('[data-testid="conversation-view"]')) ||
      getActiveSwitchView();
    if (!view) return;
    if (view._cdTailDismissTimer) {
      window.clearTimeout(view._cdTailDismissTimer);
      view._cdTailDismissTimer = 0;
    }
    const embeds = view.querySelectorAll('[data-testid="agent-embed"]');
    for (let i = 0; i < embeds.length; i++) {
      const embed = embeds[i];
      if (!embed) continue;
      if (embed._cdPendingSendDismissArmed || embed._cdPendingSendDismissUntil || embed.hasAttribute("data-cd-embed-dismissing")) {
        embed._cdPendingSendDismissArmed = false;
        embed._cdPendingSendDismissUntil = 0;
        embed.removeAttribute("data-cd-embed-dismissing");
        if (embed._cdTailEmbed) {
          embed._cdTailEmbed._cdPendingSendDismissUntil = 0;
          embed._cdTailEmbed.removeAttribute("data-cd-embed-dismissing");
        }
        embed._cdForceHidden = true;
        setEmbedHidden(embed, true);
      }
    }
    const invs = view.querySelectorAll(INV_EMBED_SEL);
    for (let j = 0; j < invs.length; j++) {
      const src = invs[j].getAttribute("data-cd-inv-src") || invs[j].textContent || "";
      if (TRANSIENT_EMBED_SRC_RE.test(src)) setInvalidEmbedHidden(invs[j], true);
    }
  };

  const dismissTransientTailCards = (scope) => {
    const view =
      (scope && scope.getAttribute && scope.getAttribute("data-testid") === "conversation-view"
        ? scope
        : scope && scope.closest && scope.closest('[data-testid="conversation-view"]')) ||
      getActiveSwitchView();
    if (!view) return;
    if (view._cdTailDismissTimer) {
      window.clearTimeout(view._cdTailDismissTimer);
      view._cdTailDismissTimer = 0;
    }
    const cid = getCascadeScopeId(view);
    const embeds = view.querySelectorAll('[data-testid="agent-embed"]');
    for (let i = 0; i < embeds.length; i++) {
      const embed = embeds[i];
      if (!embed || embed._cdForceHidden) continue;
      const raw = getCanonicalEmbedRaw(embed);
      if (!raw || isDecisionOrPatrolCardHtml(raw)) continue;
      if (isTurnWrapUpOnlyHtml(raw) || hasProposedTasksHtml(raw)) {
        const sig = getEmbedSigHash(cid, raw);
        embed._cdPendingSendDismissArmed = false;
        embed._cdPendingSendDismissUntil = 0;
        embed.removeAttribute("data-cd-embed-dismissing");
        if (embed._cdTailEmbed) {
          embed._cdTailEmbed._cdPendingSendDismissUntil = 0;
          embed._cdTailEmbed.removeAttribute("data-cd-embed-dismissing");
        }
        embed._cdForceHidden = true;
        if (sig) recordHandledKey(sig);
        setEmbedHidden(embed, true);
      }
    }
    const invs = view.querySelectorAll(INV_EMBED_SEL);
    for (let j = 0; j < invs.length; j++) {
      const src = invs[j].getAttribute("data-cd-inv-src") || invs[j].textContent || "";
      if (TRANSIENT_EMBED_SRC_RE.test(src)) setInvalidEmbedHidden(invs[j], true);
    }
  };

  const estimateEmbedFallbackHeight = (embed, afterAnswer) => {
    const raw = getCanonicalEmbedRaw(embed);
    if (!raw) return 112;
    const clean = stripMarkupNoiseForCardDetect(raw);
    if (isDecisionOrPatrolCardHtml(raw)) {
      const items = (clean.match(/\bdata-group\s*=|\bclass\s*=\s*["'][^"']*\b(?:item|subcard|q-card|question-box)\b/gi) || []).length;
      const opts = (clean.match(/\bclass\s*=\s*["'][^"']*\b(?:opt|opt-btn|option|choice)\b|\bdata-opt\s*=/gi) || []).length;
      return Math.min(1320, Math.max(240, 110 + Math.max(1, items) * 105 + Math.max(2, opts) * 46));
    }
    if (hasProposedTasksHtml(raw)) return 240;
    const hasRecapNode = /\b(?:data-turn-recap|class\s*=\s*["'][^"']*\b(?:tb-recap|recap)\b)/i.test(clean);
    const bodyOnly = clean.replace(/<head\b[\s\S]*?<\/head>/gi, " ").replace(/<button\b[\s\S]*?<\/button>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    let visualUnits = 0;
    for (let i = 0; i < bodyOnly.length; i++) {
      visualUnits += bodyOnly.charCodeAt(i) > 255 ? 2 : 1;
    }
    const lines = Math.min(3, Math.max(1, Math.ceil(visualUnits / 76)));
    return (afterAnswer || !hasRecapNode ? 72 : 96) + lines * 20;
  };

  const EMBED_HEIGHT_STORE_KEY = "graphite.embedHeights.v1";
  const embedHeightCacheBySig = new Map();
  const tailHeightByCid = new Map();
  let embedHeightSaveTimer = 0;
  const loadEmbedHeightCache = () => {
    try {
      const raw = window.localStorage && window.localStorage.getItem(EMBED_HEIGHT_STORE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.sigs)) {
        for (let i = 0; i < parsed.sigs.length; i++) {
          const entry = parsed.sigs[i];
          if (Array.isArray(entry) && typeof entry[0] === "string" && typeof entry[1] === "number" && entry[1] >= 24 && entry[1] <= 2400) {
            embedHeightCacheBySig.set(entry[0], entry[1]);
          }
        }
      }
      if (parsed && Array.isArray(parsed.cids)) {
        for (let i = 0; i < parsed.cids.length; i++) {
          const entry = parsed.cids[i];
          if (Array.isArray(entry) && typeof entry[0] === "string" && typeof entry[1] === "number" && entry[1] >= 24 && entry[1] <= 420) {
            tailHeightByCid.set(entry[0], entry[1]);
          }
        }
      }
    } catch {}
  };
  const flushEmbedHeightCache = () => {
    embedHeightSaveTimer = 0;
    try {
      if (!window.localStorage) return;
      const sigs = Array.from(embedHeightCacheBySig.entries()).slice(-180);
      const cids = Array.from(tailHeightByCid.entries()).slice(-80);
      window.localStorage.setItem(EMBED_HEIGHT_STORE_KEY, JSON.stringify({ sigs, cids }));
    } catch {}
  };
  const saveEmbedHeightCache = () => {
    if (embedHeightSaveTimer) return;
    embedHeightSaveTimer = window.setTimeout(flushEmbedHeightCache, 120);
  };
  loadEmbedHeightCache();

  const holdEmbedRoom = (embed, tailHost, heightPx) => {
    const clamped = Math.min(2400, Math.max(24, Math.ceil(heightPx || 0)));
    if (clamped < 24) return;
    const px = clamped + "px";
    const targets = [embed, tailHost];
    for (let i = 0; i < targets.length; i++) {
      const el = targets[i];
      if (!el || el.nodeType !== 1) continue;
      if (el.getAttribute("data-cd-embed-ready") === "1" || el.getAttribute("data-cd-embed-sized") === "1") continue;
      if (el.getAttribute("data-cd-embed-hidden") === "1") continue;
      if (el.style.getPropertyValue("--cd-embed-h") !== px) el.style.setProperty("--cd-embed-h", px);
      if (el.getAttribute("data-cd-embed-holding") !== "1") el.setAttribute("data-cd-embed-holding", "1");
    }
  };

  const clearSlotRoomHold = (slot) => {
    if (!slot || slot.nodeType !== 1) return;
    if (slot._cdRoomHoldTimer) {
      window.clearTimeout(slot._cdRoomHoldTimer);
      slot._cdRoomHoldTimer = 0;
    }
    if (slot.hasAttribute("data-cd-room-hold")) slot.removeAttribute("data-cd-room-hold");
    slot.style.removeProperty("--cd-room-h");
    syncTailSlotState(slot);
  };

  const EMBED_LOADING_PLACEHOLDER_SEL =
    '[data-turn-content="latest"] div.md-block-card.flex.items-center.justify-center[style*="height: 200px"]:not([data-testid])';

  const isPlaceholderAtAgentRespTail = (agentResp, placeholder) => {
    if (!agentResp || !placeholder) return false;
    const nodes = agentResp.querySelectorAll(
      '[data-markdown-root] > :not(style):not(script), [data-testid="tool-group-collapsible"], [data-testid="worked-for-collapsible"], [data-testid="step-plan"]'
    );
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n || n === placeholder || n.contains(placeholder) || placeholder.contains(n)) continue;
      if (n.offsetHeight <= 0) continue;
      if (placeholder.compareDocumentPosition(n) & 4) return false;
    }
    return true;
  };

  const syncPendingTailRoomHold = (view) => {
    if (!view || !view.isConnected) return;
    const cid = getCascadeScopeId(view);
    const latestTurn = view.querySelector('[data-turn-content="latest"]');
    const phs = latestTurn ? latestTurn.querySelectorAll(EMBED_LOADING_PLACEHOLDER_SEL) : [];
    const rawPh = phs.length ? phs[phs.length - 1] : null;
    const rawResp = rawPh && rawPh.closest && rawPh.closest('[data-testid="agent-response"]');
    const placeholder = rawPh && isPlaceholderAtAgentRespTail(rawResp, rawPh) ? rawPh : null;
    let agentResp = placeholder ? rawResp : null;
    if (!agentResp && latestTurn && cid && cid !== "global" && tailPoolByCid.has(cid)) {
      const resps = latestTurn.querySelectorAll('[data-testid="agent-response"]');
      if (resps.length) {
        const candResp = resps[resps.length - 1];
        if (
          candResp &&
          !candResp.querySelector('[data-testid="agent-embed"]') &&
          !candResp.querySelector('.cd-turn-tail-embed:not([data-cd-embed-hidden="1"])')
        ) {
          const recPeek = tailPoolByCid.get(cid);
          const candMd = candResp.querySelector("[data-markdown-root]");
          const candHead = candMd ? String(candMd.textContent || "").replace(/\s+/g, " ").trim().slice(0, 48) : "";
          if (recPeek && (!recPeek.respHead || (candHead && candHead === recPeek.respHead))) {
            agentResp = candResp;
          }
        }
      }
    }
    if (!placeholder && !agentResp) {
      view.querySelectorAll('.cd-turn-tail-slot[data-cd-room-hold="1"]').forEach((sl) => {
        clearSlotRoomHold(sl);
      });
      return;
    }
    if (!agentResp) return;
    const existingVisTail = agentResp.querySelector('.cd-turn-tail-embed:not([data-cd-embed-hidden="1"])');
    if (existingVisTail) return;
    const pooled = cid ? takePooledTailByCid(cid, getEmbedThemeMode()) : null;
    if (
      pooled &&
      pooled.tailEmbed &&
      !hasHandledKey(pooled.sig) &&
      getFollowingUserTurns(view, agentResp).length === 0
    ) {
      if (agentResp.getAttribute("data-cd-has-tail-slot") !== "1") {
        agentResp.setAttribute("data-cd-has-tail-slot", "1");
      }
      let slot = agentResp.querySelector(":scope > .cd-turn-tail-slot");
      if (!slot) {
        slot = document.createElement("div");
        slot.className = "cd-turn-tail-slot";
        slot.setAttribute("data-ag-plugin-ui", "1");
        slot.setAttribute("data-ag-no-i18n", "1");
        agentResp.appendChild(slot);
      }
      const te = pooled.tailEmbed;
      if (te._cdEnterTimer) {
        window.clearTimeout(te._cdEnterTimer);
        te._cdEnterTimer = 0;
      }
      if (te.hasAttribute("data-cd-tail-fade")) te.removeAttribute("data-cd-tail-fade");
      if (te.hasAttribute("data-cd-tail-enter")) te.removeAttribute("data-cd-tail-enter");
      if (te.hasAttribute("data-cd-embed-holding")) te.removeAttribute("data-cd-embed-holding");
      te._cdTailEntered = 1;
      te._cdPreAttachedCid = cid;
      te._cdPreAttachedAt = performance.now();
      movePreserveNode(slot, te);
      clearSlotRoomHold(slot);
      const pf = te.querySelector("iframe");
      if (pf) {
        pf._cdHostView = view;
        try {
          if (pf.contentWindow) knownEmbedFramesByWin.set(pf.contentWindow, pf);
        } catch {}
        pingFrameForSize(pf, te);
      }
      syncTailSlotState(slot);
      return;
    }
    if (!placeholder) {
      const staleSlot = agentResp.querySelector(':scope > .cd-turn-tail-slot[data-cd-room-hold="1"]');
      if (staleSlot) clearSlotRoomHold(staleSlot);
      return;
    }
    const heldH = (cid && tailHeightByCid.get(cid)) || 0;
    if (heldH < 24 || heldH > 420) return;
    if (agentResp.getAttribute("data-cd-has-tail-slot") !== "1") {
      agentResp.setAttribute("data-cd-has-tail-slot", "1");
    }
    let slot = agentResp.querySelector(":scope > .cd-turn-tail-slot");
    if (!slot) {
      slot = document.createElement("div");
      slot.className = "cd-turn-tail-slot";
      slot.setAttribute("data-ag-plugin-ui", "1");
      slot.setAttribute("data-ag-no-i18n", "1");
      agentResp.appendChild(slot);
    }
    const px = Math.min(420, Math.max(24, Math.ceil(heldH))) + "px";
    if (slot.style.getPropertyValue("--cd-room-h") !== px) slot.style.setProperty("--cd-room-h", px);
    if (slot.getAttribute("data-cd-room-hold") !== "1") slot.setAttribute("data-cd-room-hold", "1");
    syncTailSlotState(slot);
    if (slot._cdRoomHoldTimer) window.clearTimeout(slot._cdRoomHoldTimer);
    slot._cdRoomHoldTimer = window.setTimeout(() => {
      slot._cdRoomHoldTimer = 0;
      if (slot.isConnected && slot.hasAttribute("data-cd-room-hold")) {
        clearSlotRoomHold(slot);
      }
    }, 900);
  };

  const applyEmbedMeasuredHeight = (embed, tailHost, frame, rawHeight, sigHint, isProvisional) => {
    const clamped = Math.min(2400, Math.max(24, Math.ceil(rawHeight)));
    const px = clamped + "px";
    const effSig = sigHint || (frame && frame._cdStableId) || "";
    const activeCheck = tailHost || embed;
    if (
      isProvisional &&
      activeCheck &&
      activeCheck.nodeType === 1 &&
      activeCheck.getAttribute("data-cd-embed-sized") === "1" &&
      (activeCheck._cdMeasuredH || 0) >= 24
    ) {
      return;
    }
    if (!isProvisional && effSig && clamped >= 24) {
      if (embedHeightCacheBySig.size > 200) {
        const firstKey = embedHeightCacheBySig.keys().next().value;
        if (firstKey !== undefined) embedHeightCacheBySig.delete(firstKey);
      }
      const prevSigH = embedHeightCacheBySig.get(effSig);
      embedHeightCacheBySig.set(effSig, clamped);
      let dirtyCache = prevSigH !== clamped;
      if (
        tailHost &&
        tailHost.closest &&
        tailHost.closest('[data-turn-content="latest"]') &&
        tailHost.getAttribute("data-cd-embed-hidden") !== "1" &&
        clamped <= 420
      ) {
        const latestCid = getCascadeScopeId(tailHost);
        if (latestCid) {
          if (tailHeightByCid.get(latestCid) !== clamped) {
            if (tailHeightByCid.size > 90) {
              const firstCid = tailHeightByCid.keys().next().value;
              if (firstCid !== undefined) tailHeightByCid.delete(firstCid);
            }
            tailHeightByCid.set(latestCid, clamped);
            dirtyCache = true;
          }
        }
      }
      if (dirtyCache) saveEmbedHeightCache();
    }
    if (embed && embed.nodeType === 1) {
      if (embed.hasAttribute("data-cd-embed-holding")) embed.removeAttribute("data-cd-embed-holding");
      if (!isProvisional) {
        embed._cdMeasuredH = clamped;
        if (effSig) embed._cdSizedSig = effSig;
        if (embed.hasAttribute("data-cd-embed-provisional")) embed.removeAttribute("data-cd-embed-provisional");
        if (embed.getAttribute("data-cd-embed-sized") !== "1") {
          embed.setAttribute("data-cd-embed-sized", "1");
        }
      } else if (embed.getAttribute("data-cd-embed-sized") !== "1") {
        if (embed.getAttribute("data-cd-embed-provisional") !== "1") {
          embed.setAttribute("data-cd-embed-provisional", "1");
        }
      }
      if (embed.style.getPropertyValue("--cd-embed-h") !== px) {
        embed.style.setProperty("--cd-embed-h", px);
      }
      if (embed.getAttribute("data-cd-embed-ready") !== "1") {
        embed.setAttribute("data-cd-embed-ready", "1");
      }
    }
    if (tailHost && tailHost.nodeType === 1) {
      const wasHolding = tailHost.hasAttribute("data-cd-embed-holding");
      if (wasHolding) tailHost.removeAttribute("data-cd-embed-holding");
      const slotPar = tailHost.parentElement;
      if (slotPar && slotPar.hasAttribute && slotPar.hasAttribute("data-cd-room-hold")) {
        clearSlotRoomHold(slotPar);
      }
      if (!isProvisional) {
        tailHost._cdMeasuredH = clamped;
        if (effSig) tailHost._cdSizedSig = effSig;
        if (tailHost.hasAttribute("data-cd-embed-provisional")) tailHost.removeAttribute("data-cd-embed-provisional");
        if (tailHost.getAttribute("data-cd-embed-sized") !== "1") {
          tailHost.setAttribute("data-cd-embed-sized", "1");
        }
      } else if (tailHost.getAttribute("data-cd-embed-sized") !== "1") {
        if (tailHost.getAttribute("data-cd-embed-provisional") !== "1") {
          tailHost.setAttribute("data-cd-embed-provisional", "1");
        }
      }
      if (tailHost.style.getPropertyValue("--cd-embed-h") !== px) {
        tailHost.style.setProperty("--cd-embed-h", px);
      }
      if (tailHost.getAttribute("data-cd-embed-ready") !== "1") {
        tailHost.setAttribute("data-cd-embed-ready", "1");
        const wasSeenBefore = !!(effSig && seenTailSigs.has(effSig));
        if (effSig) seenTailSigs.add(effSig);
        if (!tailHost._cdTailEntered) {
          tailHost._cdTailEntered = 1;
          const thView = tailHost.closest && tailHost.closest('[data-testid="conversation-view"]');
          const nowT = performance.now();
          const recentlySwitched = !!(
            thView &&
            (thView.hasAttribute("data-cd-switching") ||
              thView.hasAttribute("data-cd-hydrating") ||
              settlingViews.has(thView) ||
              nowT - (thView._cdSwitchedAt || 0) < 1200)
          );
          if (
            thView &&
            !recentlySwitched &&
            !wasSeenBefore &&
            !wasHolding &&
            tailHost.closest('[data-turn-content="latest"]')
          ) {
            tailHost.setAttribute("data-cd-tail-enter", "1");
            tailHost._cdEnterTimer = window.setTimeout(() => {
              tailHost._cdEnterTimer = 0;
              if (tailHost.isConnected) tailHost.removeAttribute("data-cd-tail-enter");
            }, 240);
          }
        }
      } else if (effSig) {
        seenTailSigs.add(effSig);
      }
    }
    if (frame && frame.nodeType === 1) {
      const curH = parseFloat(frame.style.height || "0") || 0;
      if (Math.abs(curH - clamped) > 1 || frame.style.minHeight !== "0px") {
        frame.style.height = px;
        frame.style.minHeight = "0px";
      }
      const p = frame.parentElement;
      if (p && p !== embed && p !== tailHost && !p.hasAttribute("data-testid") && p.style && p.style.minHeight) {
        p.style.height = px;
        p.style.minHeight = "0px";
      }
    }
    const anchorHost = tailHost || embed;
    const vp = anchorHost && anchorHost.closest && anchorHost.closest('[data-testid="autoscroll-viewport"]');
    if (vp && vp.isConnected) {
      const view = vp.closest && vp.closest('[data-testid="conversation-view"]');
      const now = performance.now();
      const navLocked = !!(view && (view._cdNavDetached || now < (view._cdNavGuardUntil || 0)));
      const content = getScrollContentEl(vp);
      const meta = content ? contentState.get(content) : null;
      const inSettle = !!(view && (view.hasAttribute("data-cd-switching") || view.hasAttribute("data-cd-hydrating") || settlingViews.has(view)));
      const recentUser = now - (vp._cdLastUserInputAt || 0) < 350;
      if (!navLocked && !recentUser && !isVpScrollCooling(vp, now) && (inSettle || (meta && meta.atBottom))) {
        vp._cdLastDomShiftAt = now;
        pinBottomExact(vp, content, meta, false);
      }
      if (view && !view._cdSwitchSettled && view.hasAttribute("data-cd-switching")) {
        stepSwitchSettle(view, true);
      }
    }
  };

  const pingFrameForSize = (frame, hostEl) => {
    if (!frame || !frame.isConnected) return;
    const checkHost = hostEl || frame._cdOrigEmbed || frame.parentElement;
    if (checkHost && checkHost.hasAttribute && checkHost.hasAttribute("data-cd-embed-hidden")) return;
    try {
      if (frame.contentWindow) {
        frame.contentWindow.postMessage({ type: "cd-embed-ping-size" }, "*");
      }
    } catch {}
  };

  const armEmbedSizeWatch = (frame, embed, tailHost) => {
    if (!frame) return;
    const host = tailHost || embed;
    pingFrameForSize(frame, host);
    if (frame._cdSizeWatchTimers) {
      for (let i = 0; i < frame._cdSizeWatchTimers.length; i++) {
        window.clearTimeout(frame._cdSizeWatchTimers[i]);
      }
    }
    const delays = [35, 110, 280, 650, 1300, 2400, 4200];
    frame._cdSizeWatchTimers = delays.map((ms) =>
      window.setTimeout(() => {
        if (!frame.isConnected) return;
        if (host && host.getAttribute && host.getAttribute("data-cd-embed-sized") === "1" && (host._cdMeasuredH || 0) >= 24) {
          return;
        }
        pingFrameForSize(frame, host);
        if (
          ms >= 280 &&
          host &&
          host.isConnected &&
          !host.hasAttribute("data-cd-embed-hidden") &&
          host.getAttribute("data-cd-embed-sized") !== "1" &&
          host.getAttribute("data-cd-embed-ready") !== "1"
        ) {
          let sLen = 0;
          try {
            sLen = (frame.srcdoc || frame.getAttribute("srcdoc") || "").length;
          } catch {}
          if (sLen > 160) {
            const ownerRef = embed || (host && host._cdOrigEmbed) || host;
            const nativeH = (host._cdNativeResizeH || (ownerRef && ownerRef._cdNativeResizeH) || 0);
            const fbH = nativeH >= 40 ? nativeH : estimateEmbedFallbackHeight(ownerRef);
            applyEmbedMeasuredHeight(embed, tailHost, frame, fbH, frame._cdStableId || "", true);
          }
        }
      }, ms)
    );
  };

  const resetEmbedReadyIfUnsized = (hostEl, expectedSig) => {
    if (!hostEl || hostEl.nodeType !== 1) return;
    if (expectedSig && hostEl._cdSizedSig === expectedSig && (hostEl._cdMeasuredH || 0) >= 24 && hostEl.getAttribute("data-cd-embed-sized") === "1") {
      if (hostEl.getAttribute("data-cd-embed-ready") !== "1") hostEl.setAttribute("data-cd-embed-ready", "1");
      return;
    }
    hostEl._cdMeasuredH = 0;
    hostEl._cdSizedSig = "";
    if (hostEl.hasAttribute("data-cd-embed-sized")) hostEl.removeAttribute("data-cd-embed-sized");
    if (hostEl.hasAttribute("data-cd-embed-provisional")) hostEl.removeAttribute("data-cd-embed-provisional");
    if (hostEl.hasAttribute("data-cd-embed-ready")) hostEl.removeAttribute("data-cd-embed-ready");
    hostEl.style.removeProperty("--cd-embed-h");
  };

  const bindFrameLoadAlign = (frame, handler) => {
    if (!frame || typeof handler !== "function") return;
    if (frame._cdAlignLoadGen === _bus.gen) return;
    if (typeof frame._cdAlignLoadFn === "function") {
      try {
        frame.removeEventListener("load", frame._cdAlignLoadFn);
      } catch {}
    }
    const wrapped = () => {
      if (_bus.gen !== window.__cdPatchGen) return;
      handler();
    };
    frame._cdAlignLoadGen = _bus.gen;
    frame._cdAlignLoadFn = wrapped;
    frame._cdAlignBound = true;
    frame.addEventListener("load", wrapped);
  };

  const syncEmbedLifecycleForView = (view, singleEmbed) => {
    if (_bus.gen !== window.__cdPatchGen || !view) return;
    if (!singleEmbed) {
      syncInvalidEmbeds(view);
      const scopeCidNow = getCascadeScopeId(view);
      const nowPre = performance.now();
      view.querySelectorAll(".cd-turn-tail-embed").forEach((te) => {
        const origGone = !te._cdOrigEmbed || !te._cdOrigEmbed.isConnected || !view.contains(te._cdOrigEmbed);
        if (origGone) {
          const ownerResp = te.closest && te.closest('[data-testid="agent-response"]');
          const keepPreAttach = !!(
            te._cdPreAttachedCid &&
            te._cdPreAttachedCid === scopeCidNow &&
            nowPre - (te._cdPreAttachedAt || 0) < 1500 &&
            ownerResp &&
            ownerResp.isConnected &&
            view.contains(ownerResp) &&
            te.getAttribute("data-cd-embed-hidden") !== "1" &&
            !(te._cdEmbedSig && hasHandledKey(te._cdEmbedSig)) &&
            getFollowingUserTurns(view, ownerResp).length === 0
          );
          const keepVirt =
            keepPreAttach ||
            !!(
              te._cdFromVirt &&
              ownerResp &&
              ownerResp.isConnected &&
              view.contains(ownerResp) &&
              te.getAttribute("data-cd-embed-hidden") !== "1" &&
              !(te._cdEmbedSig && hasHandledKey(te._cdEmbedSig)) &&
              getFollowingUserTurns(view, ownerResp).length === 0
            );
          if (!keepVirt) {
            const par = te.parentElement;
            te.remove();
            if (par) syncTailSlotState(par);
          }
        }
      });
      view.querySelectorAll(".cd-turn-tail-slot").forEach((sl) => syncTailSlotState(sl));
      syncPendingTailRoomHold(view);
    }
    const cid = getCascadeScopeId(view);
    const allViewEmbeds = singleEmbed ? [singleEmbed] : view.querySelectorAll('[data-testid="agent-embed"]');
    const embeds = allViewEmbeds;
    const curComposerText = maybeRestoreCardDraftForView(view, cid, embeds.length > 0);
    if (!embeds.length) return;
    const isBusy = !!view.querySelector(
      '[data-testid="send-button-loading"], [data-testid="send-button-pending"], [data-testid="input-cancel-button"], [data-testid="agent-loading"]'
    );
    const themeMode = getEmbedThemeMode();
    for (let i = 0; i < embeds.length; i++) {
      const embed = embeds[i];
      if (!embed) continue;
      if (embed._cdPendingSendDismissUntil && performance.now() < embed._cdPendingSendDismissUntil) {
        if (getFollowingUserTurns(view, embed).length === 0) continue;
        embed._cdPendingSendDismissArmed = false;
        embed._cdPendingSendDismissUntil = 0;
        embed.removeAttribute("data-cd-embed-dismissing");
        if (embed._cdTailEmbed) {
          embed._cdTailEmbed._cdPendingSendDismissUntil = 0;
          embed._cdTailEmbed.removeAttribute("data-cd-embed-dismissing");
        }
        embed._cdForceHidden = true;
        setEmbedHidden(embed, true);
        continue;
      }
      if (embed._cdForceHidden) {
        setEmbedHidden(embed, true);
        continue;
      }
      const origFrame = embed.querySelector(
        'iframe[data-testid="agent-embed-iframe"], iframe[data-testid="artifact-dynamic-ui-iframe"], iframe'
      );
      if (origFrame) {
        registerEmbedFrame(origFrame, embed);
        bindFrameLoadAlign(origFrame, () => {
          registerEmbedFrame(origFrame, embed);
          const v = embed.closest && embed.closest('[data-testid="conversation-view"]');
          if (v) syncEmbedLifecycleForView(v, embed);
          else normalizeGraphiteCardEmbed(embed);
        });
        if (origFrame.getAttribute("src") && embed.getAttribute("data-cd-embed-ready") !== "1") {
          embed.setAttribute("data-cd-embed-ready", "1");
        }
      }
      const raw = getCanonicalEmbedRaw(embed);
      if (!raw) continue;
      if (!isInteractiveActionCardHtml(raw)) {
        if (origFrame) patchPassiveFrameSrcdoc(origFrame, raw, embed);
        continue;
      }
      const embedSigHash = getEmbedSigHash(cid, raw);
      if (embedSigHash && hasHandledKey(embedSigHash)) {
        embed._cdForceHidden = true;
        setEmbedHidden(embed, true);
        continue;
      }
      const followingTurns = getFollowingUserTurns(view, embed);
      const followingTurn = followingTurns.length > 0;
      if (isTurnWrapUpOnlyHtml(raw) || hasProposedTasksHtml(raw)) {
        if (followingTurn) {
          embed._cdForceHidden = true;
          if (embedSigHash) recordHandledKey(embedSigHash);
          setEmbedHidden(embed, true);
          continue;
        }
      } else {
        if (followingTurns.length >= 2) {
          embed._cdForceHidden = true;
          if (embedSigHash) recordHandledKey(embedSigHash);
          setEmbedHidden(embed, true);
          continue;
        }
        if (followingTurns.length === 1) {
          const replyLower = String(followingTurns[0].textContent || "").toLowerCase();
          const idTokens = extractCardIdentityTokens(raw);
          let matchedOwn = false;
          for (let t = 0; t < idTokens.length; t++) {
            if (replyLower.indexOf(idTokens[t]) !== -1) {
              matchedOwn = true;
              break;
            }
          }
          const replyTargetsSpecificId =
            /\b\d{7,15}\b/.test(replyLower) ||
            /\b[a-z]{1,6}-[a-z0-9]{3,20}(?:-[a-z0-9]{2,12})?\b/.test(replyLower) ||
            /(?:^|[\s\n(（])[1-9][a-f](?=$|[\s:：)）.,，])/i.test(replyLower);
          if (matchedOwn || !idTokens.length || !replyTargetsSpecificId) {
            embed._cdForceHidden = true;
            if (embedSigHash) recordHandledKey(embedSigHash);
            setEmbedHidden(embed, true);
            continue;
          }
        }
      }
      const docked = shouldDockCardToTurnTail(embed, raw) ? ensureDockedTailEmbed(embed, embedSigHash) : null;
      const frame =
        (docked && docked.frame) ||
        embed.querySelector('iframe[data-testid="agent-embed-iframe"], iframe[data-testid="artifact-dynamic-ui-iframe"], iframe');
      if (frame && embedSigHash) frame._cdStableId = embedSigHash;
      const agentResp = embed.closest && embed.closest('[data-testid="agent-response"]');
      const afterAnswer = !!(agentResp && isTurnWrapUpOnlyHtml(raw) && detectPrecedingProse(agentResp, embed));
      const isDecisionCard = isDecisionOrPatrolCardHtml(raw);
      if (frame) {
        registerEmbedFrame(frame, embed);
        patchCardFrameSrcdoc(frame, raw, embed, afterAnswer, docked && docked.tailEmbed);
        bindFrameLoadAlign(frame, () => {
          const curEmbed = frame._cdOrigEmbed || embed;
          const curTail = (frame.closest && frame.closest(".cd-turn-tail-embed")) || null;
          registerEmbedFrame(frame, curEmbed);
          pingFrameForSize(frame, curTail || curEmbed);
          const v =
            (curEmbed && curEmbed.closest && curEmbed.closest('[data-testid="conversation-view"]')) ||
            (curTail && curTail.closest && curTail.closest('[data-testid="conversation-view"]'));
          if (v) syncEmbedLifecycleForView(v, curEmbed && curEmbed.isConnected ? curEmbed : null);
        });
        const activeHost = (docked && docked.tailEmbed) || embed;
        if (!frame.getAttribute("src") && activeHost.getAttribute("data-cd-embed-sized") !== "1") {
          armEmbedSizeWatch(frame, embed, docked && docked.tailEmbed);
        }
      }
      if (!embed._cdForceHidden && (embed.hasAttribute("data-cd-embed-hidden") || (docked && docked.tailEmbed.hasAttribute("data-cd-embed-hidden")))) {
        setEmbedHidden(embed, false);
      }
      if (frame && frame.contentWindow) {
        const usedPrefixes = collectFollowingUserPrefixes(view, embed, followingTurns);
        const embedKey = embedSigHash || frame._cdStableId || frame._cdSlotId || "";
        const selState = collectActiveEmbedSelection(cid, embedKey, curComposerText);
        try {
          frame.contentWindow.postMessage(
            {
              type: "cd-embed-sync-state",
              hasFollowingTurn: followingTurn && !isDecisionCard,
              afterAnswer,
              isBusy,
              usedPrefixes,
              handledHashes: handledLedgerList,
              activeSubGroups: selState.activeSubGroups,
              activeSlots: selState.activeSlots,
              composerText: isDecisionCard ? curComposerText : "",
              theme: themeMode
            },
            "*"
          );
        } catch {}
      }
    }
  };

  const patchPassiveFrameSrcdoc = (frame, explicitBaseRaw, ownerEmbed) => {
    if (!frame || frame.nodeType !== 1) return;
    if (frame.getAttribute("src")) {
      if (ownerEmbed && ownerEmbed.getAttribute("data-cd-embed-ready") !== "1") {
        ownerEmbed.setAttribute("data-cd-embed-ready", "1");
      }
      return;
    }
    const themeMode = getEmbedThemeMode();
    const expectedTag = 'id="cd-embed-scheme-v1" data-cd-scheme-rev="4" data-cd-embed-theme="' + themeMode + '"';
    let curFrameRaw = "";
    try {
      curFrameRaw = frame.srcdoc || frame.getAttribute("srcdoc") || "";
    } catch {}
    if (curFrameRaw && curFrameRaw.indexOf(expectedTag) !== -1) {
      if (ownerEmbed && ownerEmbed.getAttribute("data-cd-embed-sized") !== "1") {
        armEmbedSizeWatch(frame, ownerEmbed, null);
      }
      return;
    }
    const raw = explicitBaseRaw || curFrameRaw;
    if (!raw) return;
    const baseRaw = stripInjectedEmbedPatches(raw);
    const cidScope = getCascadeScopeId(ownerEmbed || frame);
    const embedSig = getEmbedSigHash(cidScope, baseRaw);
    if (embedSig) frame._cdStableId = embedSig;
    if (ownerEmbed) resetEmbedReadyIfUnsized(ownerEmbed, embedSig);
    const cachedPassiveH = embedSig ? embedHeightCacheBySig.get(embedSig) : 0;
    if (cachedPassiveH >= 24) {
      holdEmbedRoom(ownerEmbed, null, cachedPassiveH);
    }
    const styleBlock =
      '<style id="cd-embed-scheme-v1" data-cd-scheme-rev="4" data-cd-embed-theme="' +
      themeMode +
      '">:root,html,body{color-scheme:' +
      (themeMode === "light" ? "light" : "dark") +
      "!important;}html,body{height:auto!important;min-height:0!important;background:transparent!important;background-color:transparent!important;}</style>";
    const resizeScript =
      '<script id="cd-embed-resize-v1">(function(){var SIG=' +
      JSON.stringify(embedSig || "") +
      ',lastH=0,ra=false;function mh(){if(!document.body)return 0;var b=document.body,br=b.getBoundingClientRect?b.getBoundingClientRect():null;var maxB=br?Math.ceil(br.height):0;var bTop=br?br.top:0;var kids=b.children;for(var i=0;i<kids.length;i++){var ch=kids[i],tg=ch.tagName;if(tg==="SCRIPT"||tg==="STYLE"||tg==="LINK"||ch.hidden)continue;var cs=window.getComputedStyle?window.getComputedStyle(ch):null;if(cs&&cs.display==="none")continue;var cr=ch.getBoundingClientRect?ch.getBoundingClientRect():null;if(cr&&cr.height>0){var mb=cs?parseFloat(cs.marginBottom)||0:0;var endY=Math.ceil(cr.bottom-bTop+mb);if(endY>maxB)maxB=endY;}}var sh=Math.ceil(b.scrollHeight||0),oh=Math.ceil(b.offsetHeight||0);var raw=Math.max(maxB,oh);if(sh>raw&&sh-raw<=48)raw=sh;return raw;}function retry0(){if(ra)return;ra=true;var ds=[80,240,650,1500,3000];for(var i=0;i<ds.length;i++){(function(ms,last){window.setTimeout(function(){if(last)ra=false;if(lastH<16)r(true);},ms);})(ds[i],i===ds.length-1);}}function r(force){if(!document.body)return;var h=mh();if(h>=16){if(force===true||Math.abs(h-lastH)>1){lastH=h;try{window.parent.postMessage({type:"cd-embed-size",height:h,sig:SIG},"*");}catch(e){}}}else{retry0();}}function boot(){r(true);if(typeof ResizeObserver==="function"&&document.body){try{new ResizeObserver(function(){r(false);}).observe(document.body);}catch(e){}}if(typeof IntersectionObserver==="function"&&document.body){try{new IntersectionObserver(function(es){for(var i=0;i<es.length;i++){if(es[i].isIntersecting){r(true);break;}}}).observe(document.body);}catch(e){}}window.setTimeout(function(){r(false);},30);window.setTimeout(function(){r(false);},140);}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();window.addEventListener("load",function(){r(true);});window.addEventListener("focus",function(){r(true);});window.addEventListener("pageshow",function(){r(true);});document.addEventListener("visibilitychange",function(){if(!document.hidden)r(true);});window.addEventListener("message",function(ev){var d=ev&&ev.data;if(d&&d.type==="cd-embed-ping-size"){r(true);if(typeof requestAnimationFrame==="function")requestAnimationFrame(function(){r(false);});}});})();<' +
      "/script>";
    const closeHead = baseRaw.indexOf("</head>");
    let patched =
      closeHead !== -1
        ? baseRaw.slice(0, closeHead) + styleBlock + baseRaw.slice(closeHead)
        : styleBlock + baseRaw;
    const closeBody = patched.lastIndexOf("</body>");
    patched =
      closeBody !== -1
        ? patched.slice(0, closeBody) + resizeScript + patched.slice(closeBody)
        : patched + resizeScript;
    try {
      frame.srcdoc = patched;
    } catch {}
    armEmbedSizeWatch(frame, ownerEmbed, null);
  };

  const patchCardFrameSrcdoc = (frame, explicitBaseRaw, ownerEmbed, afterAnswer, tailHost) => {
    if (_bus.gen !== window.__cdPatchGen || !frame || frame.nodeType !== 1) return;
    if (frame.getAttribute("src")) {
      if (ownerEmbed && ownerEmbed.getAttribute("data-cd-embed-ready") !== "1") {
        ownerEmbed.setAttribute("data-cd-embed-ready", "1");
      }
      return;
    }
    let curFrameRaw = "";
    try {
      curFrameRaw = frame.srcdoc || frame.getAttribute("srcdoc") || "";
    } catch {}
    const activeHost = tailHost || ownerEmbed;
    const curRevM = curFrameRaw ? /data-cd-align-rev="(\d+)"/.exec(curFrameRaw) : null;
    if (
      curRevM &&
      Number(curRevM[1]) >= Number(EMBED_ALIGN_REV) &&
      (!afterAnswer || curFrameRaw.indexOf('data-cd-after-answer","1"') !== -1)
    ) {
      if (activeHost && activeHost.getAttribute("data-cd-embed-sized") !== "1") {
        armEmbedSizeWatch(frame, ownerEmbed, tailHost);
      }
      return;
    }
    const raw = explicitBaseRaw || curFrameRaw;
    if (!raw) return;
    const baseRaw = raw.indexOf("cd-embed-align-v1") !== -1 ? stripInjectedEmbedPatches(raw) : raw;
    if (!isInteractiveActionCardHtml(baseRaw)) {
      return;
    }
    const sanitizedRaw = baseRaw.replace(/https:\/\/fonts\.googleapis\.com\/css2\?[^"'\s)]+/g, "data:text/css,");
    const themeMode = getEmbedThemeMode();
    const cidScope = getCascadeScopeId(ownerEmbed || frame);
    const embedSig = getEmbedSigHash(cidScope, sanitizedRaw);
    if (embedSig) frame._cdStableId = embedSig;
    if (ownerEmbed) resetEmbedReadyIfUnsized(ownerEmbed, embedSig);
    if (tailHost) resetEmbedReadyIfUnsized(tailHost, embedSig);
    const cachedCardH = embedSig ? embedHeightCacheBySig.get(embedSig) : 0;
    if (cachedCardH >= 24) {
      holdEmbedRoom(ownerEmbed, tailHost, cachedCardH);
    } else if (isTurnWrapUpOnlyHtml(sanitizedRaw) || hasProposedTasksHtml(sanitizedRaw)) {
      const estH = estimateEmbedFallbackHeight(ownerEmbed, !!afterAnswer);
      if (estH >= 24) holdEmbedRoom(ownerEmbed, tailHost, estH);
    }
    const styleBlock = buildEmbedAlignStyle(themeMode);
    const scriptBlock = buildEmbedLifecycleScript(themeMode, cidScope, embedSig, !!afterAnswer);
    const closeHead = sanitizedRaw.indexOf("</head>");
    let patched =
      closeHead !== -1
        ? sanitizedRaw.slice(0, closeHead) + styleBlock + sanitizedRaw.slice(closeHead)
        : styleBlock + sanitizedRaw;
    const closeBody = patched.lastIndexOf("</body>");
    patched =
      closeBody !== -1
        ? patched.slice(0, closeBody) + scriptBlock + patched.slice(closeBody)
        : patched + scriptBlock;
    try {
      frame.srcdoc = patched;
    } catch {}
    armEmbedSizeWatch(frame, ownerEmbed, tailHost);
  };

  const normalizeGraphiteCardEmbed = (embed) => {
    if (_bus.gen !== window.__cdPatchGen || !embed || !embed.querySelector) return;
    const view = embed.closest && embed.closest('[data-testid="conversation-view"]');
    if (view) {
      syncEmbedLifecycleForView(view, embed);
      return;
    }
    const origFrame = embed.querySelector('iframe[data-testid="agent-embed-iframe"], iframe[data-testid="artifact-dynamic-ui-iframe"], iframe');
    if (origFrame) {
      registerEmbedFrame(origFrame, embed);
      bindFrameLoadAlign(origFrame, () => normalizeGraphiteCardEmbed(embed));
      if (origFrame.getAttribute("src") && embed.getAttribute("data-cd-embed-ready") !== "1") {
        embed.setAttribute("data-cd-embed-ready", "1");
      }
    }
    const raw = getCanonicalEmbedRaw(embed);
    if (!raw) return;
    if (!isInteractiveActionCardHtml(raw)) {
      if (origFrame) patchPassiveFrameSrcdoc(origFrame, raw, embed);
      return;
    }
    const docked =
      !embed._cdForceHidden && shouldDockCardToTurnTail(embed, raw)
        ? ensureDockedTailEmbed(embed)
        : null;
    const frame = (docked && docked.frame) || origFrame;
    if (!frame) return;
    const agentResp = embed.closest && embed.closest('[data-testid="agent-response"]');
    const afterAnswer = !!(agentResp && isTurnWrapUpOnlyHtml(raw) && detectPrecedingProse(agentResp, embed));
    patchCardFrameSrcdoc(frame, raw, embed, afterAnswer, docked && docked.tailEmbed);
  };

  const evalEmbeds = (root) => {
    const ownEmbed =
      root &&
      root.nodeType === 1 &&
      ((root.getAttribute && root.getAttribute("data-testid") === "agent-embed" ? root : null) ||
        (root.closest && root.closest('[data-testid="agent-embed"]')));
    const scope = root && root.querySelectorAll ? root : document;
    const list = ownEmbed ? [ownEmbed] : scope.querySelectorAll('[data-testid="agent-embed"]');
    list.forEach((embed) => {
      normalizeGraphiteCardEmbed(embed);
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
  let lastKnownComposerH = 88;
  const applyComposerReserve = (view, st, h, holdFloorShrink) => {
    if (!view || !(h > 0)) return;
    lastKnownComposerH = h;
    const scrim =
      (st && st.scrim && st.scrim.isConnected && st.scrim) ||
      view.querySelector(":scope > .self-stretch > .absolute.bottom-0.pointer-events-none");
    if (scrim) {
      const sh = h + 42 + "px";
      if (scrim.style.height !== sh) scrim.style.height = sh;
      if (st) st.scrim = scrim;
    }
    const vp = (st && st.vp && st.vp.isConnected && st.vp) || view.querySelector('[data-testid="autoscroll-viewport"]');
    const mx = vp ? vp.querySelector(":scope > .mx-auto") : null;
    const content = (st && st.content && st.content.isConnected && st.content) || getScrollContentEl(vp);
    const floorHost = mx || content;
    if (floorHost) {
      const cushion = st && st.sendCushionPx > 0 ? st.sendCushionPx : 0;
      const fh = h + 64 + cushion + "px";
      if (content && floorHost !== content) {
        const oldIn = content.querySelector(":scope > .cd-composer-floor");
        if (oldIn) oldIn.remove();
      }
      let floor =
        (st && st.floor && st.floor.isConnected && st.floor.parentElement === floorHost && st.floor) ||
        floorHost.querySelector(":scope > .cd-composer-floor");
      if (!floor) {
        floor = document.createElement("div");
        floor.className = "cd-composer-floor";
        floor.setAttribute("data-ag-plugin-ui", "1");
        floor.setAttribute("data-ag-no-i18n", "1");
        floor.setAttribute("aria-hidden", "true");
        floor.style.height = fh;
        floorHost.appendChild(floor);
      } else {
        if (floor.nextElementSibling) floorHost.appendChild(floor);
        if (!holdFloorShrink && floor.style.height !== fh) floor.style.height = fh;
      }
      if (content && content.getAttribute("data-cd-floor") !== "1") content.setAttribute("data-cd-floor", "1");
      if (st) st.floor = floor;
    }
    const ovHost =
      (st && st.ovHost && st.ovHost.isConnected && st.ovHost) ||
      view.querySelector("[data-autoscroll-overlay-host]");
    if (ovHost) {
      const mb = h + "px";
      const kids = ovHost.children;
      for (let i = 0; i < kids.length; i++) {
        const ch = kids[i];
        if (ch.tagName === "BUTTON" && ch.style.getPropertyValue("margin-bottom") !== mb) {
          ch.style.setProperty("margin-bottom", mb, "important");
        }
      }
    }
    if (st) {
      if (holdFloorShrink) {
        st.pendingFloorH = h;
      } else {
        st.pendingFloorH = 0;
        st.h = h;
      }
      if (ovHost) st.ovHost = ovHost;
    }
  };
  const clearSendCushion = (view) => {
    const st = view ? viewState.get(view) : null;
    if (!st || !(st.sendCushionPx > 0)) return;
    st.sendCushionPx = 0;
    if (st.floor && st.floor.isConnected && st.h > 0) {
      const fh = st.h + 64 + "px";
      if (st.floor.style.height !== fh) st.floor.style.height = fh;
    }
  };
  const holdSendFloor = (view) => {
    if (!view || !view.isConnected) return;
    const now = performance.now();
    const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
    view._cdSendPreScrollH = vp ? vp.scrollHeight : 0;
    view._cdSendPreAtBottom = !!(vp && vp.scrollHeight - vp.scrollTop - vp.clientHeight <= 24);
    view._cdSendUntil = now + 900;
    view._cdSendHoldUntil = now + 360;
    if (view._cdSendHoldTimer) window.clearTimeout(view._cdSendHoldTimer);
    view._cdSendHoldTimer = window.setTimeout(() => {
      view._cdSendHoldTimer = 0;
      if (view.isConnected) flushSendFloor(view);
    }, 380);
  };
  const flushSendFloor = (view) => {
    if (!view) return;
    view._cdSendHoldUntil = 0;
    if (view._cdSendHoldTimer) {
      window.clearTimeout(view._cdSendHoldTimer);
      view._cdSendHoldTimer = 0;
    }
    const st = viewState.get(view);
    if (st && st.pendingFloorH > 0) {
      const nextH = st.pendingFloorH;
      st.pendingFloorH = 0;
      applyComposerReserve(view, st, nextH, false);
    }
  };
  const regionObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const region = entry.target;
      const view = region.parentElement;
      if (!view) continue;
      const box = entry.borderBoxSize && entry.borderBoxSize[0];
      const h = Math.round(box ? box.blockSize : region.getBoundingClientRect().height);
      const st = viewState.get(view);
      if (!st || (st.h === h && !st.pendingFloorH)) continue;
      const prevH = st.h;
      const vp = (st.vp && st.vp.isConnected && st.vp) || view.querySelector('[data-testid="autoscroll-viewport"]');
      const now = performance.now();
      const deferFloorShrink = !!(prevH > 0 && h < prevH && now < (view._cdSendHoldUntil || 0));
      const navLocked = !!(view._cdNavDetached || now < (view._cdNavGuardUntil || 0));
      const wasAtBottom =
        !navLocked && vp && prevH > 0 && h > prevH && vp.scrollHeight - vp.scrollTop - vp.clientHeight <= 24;
      applyComposerReserve(view, st, h, deferFloorShrink);
      if (wasAtBottom && !isVpScrollCooling(vp, now)) {
        const nextMax = Math.max(0, vp.scrollHeight - vp.clientHeight);
        if (nextMax > vp.scrollTop + 1.5) {
          vp._cdLastOwnWriteAt = now;
          vp.scrollTop = nextMax;
          vp._cdLastScrollTop = vp.scrollTop;
        }
      }
    }
  });
  const scheduleVpResizePolish = (vp, w) => {
    if (!vp) return;
    if (vp._cdResizePolishTimer) window.clearTimeout(vp._cdResizePolishTimer);
    vp._cdResizePolishTimer = window.setTimeout(() => {
      vp._cdResizePolishTimer = 0;
      if (!vp.isConnected || document.hidden) return;
      if (document.querySelector('[data-testid="pointer-drag-shield"]')) {
        scheduleVpResizePolish(vp, w);
        return;
      }
      if (w > 0 && Math.abs((vp._cdUmW || 0) - w) >= 24) {
        vp._cdUmW = w;
        upgradeLargeUserMessages(vp);
      }
      if (vp.querySelector('[data-testid="agent-embed"]')) evalEmbeds(vp);
    }, 160);
  };
  const viewportObserver = new ResizeObserver((entries) => {
    const now = performance.now();
    const dragging = !!document.querySelector('[data-testid="pointer-drag-shield"]');
    for (const entry of entries) {
      const vp = entry.target;
      const box = entry.borderBoxSize && entry.borderBoxSize[0];
      const w = Math.round(box ? box.inlineSize : vp.offsetWidth);
      const prevW = vp._cdLastObsW || 0;
      vp._cdLastObsW = w;
      if (prevW > 0 && Math.abs(prevW - w) >= 2) {
        vp._cdWidthResizingUntil = now + 240;
      }
      vp._cdLastDomShiftAt = now;
      if (!dragging) {
        const view = vp.closest && vp.closest('[data-testid="conversation-view"]');
        if (view) {
          const cs = getComputedStyle(view);
          const navRes = Math.round(parseFloat(cs.getPropertyValue("--conversation-nav-reserve")) || 0);
          const ovRes = Math.round(parseFloat(cs.getPropertyValue("--overview-panel-reserve")) || 0);
          const odd = ((w - navRes - ovRes) & 1) === 1;
          if (odd !== (view.getAttribute("data-cd-odd-w") === "1")) {
            if (odd) view.setAttribute("data-cd-odd-w", "1");
            else view.removeAttribute("data-cd-odd-w");
          }
        }
      }
      scheduleVpResizePolish(vp, w);
    }
  });
  const contentState = new WeakMap();
  const vpCleanups = new WeakMap();
  const settlingViews = new Set();
  const getScrollContentEl = (vp) =>
    (vp && (vp.querySelector(":scope > .mx-auto > div > div") || vp.querySelector(":scope > .mx-auto > div"))) || null;
  const resetVpScrollGuard = (vp) => {
    if (!vp) return;
    vp._cdScrollCooldownUntil = 0;
    vp._cdOscFlips = 0;
    vp._cdOscLastSign = 0;
    vp._cdOscLastAt = 0;
    vp._cdWriteCount = 0;
    vp._cdWriteWindowAt = 0;
  };
  const isVpScrollCooling = (vp, now) => !!(vp && (now || performance.now()) < (vp._cdScrollCooldownUntil || 0));
  const tripVpScrollCooldown = (vp, view, now) => {
    if (!vp) return;
    vp._cdScrollCooldownUntil = (now || performance.now()) + 2500;
    vp._cdOscFlips = 0;
    vp._cdWriteCount = 0;
    if (view) settlingViews.delete(view);
  };
  const recordVpScrollWrite = (vp, view, now) => {
    if (!vp) return false;
    const ts = now || performance.now();
    if (ts < (vp._cdScrollCooldownUntil || 0)) return false;
    if (!vp._cdWriteWindowAt || ts - vp._cdWriteWindowAt > 500) {
      vp._cdWriteWindowAt = ts;
      vp._cdWriteCount = 1;
    } else {
      vp._cdWriteCount = (vp._cdWriteCount || 0) + 1;
    }
    if (vp._cdWriteCount >= 6) {
      tripVpScrollCooldown(vp, view, ts);
      return false;
    }
    return true;
  };
  const recordVpResizeOsc = (vp, view, dh, now) => {
    if (!vp || !dh) return false;
    const ts = now || performance.now();
    const sign = dh > 0 ? 1 : -1;
    if (vp._cdOscLastAt && ts - vp._cdOscLastAt <= 700 && vp._cdOscLastSign && vp._cdOscLastSign !== sign) {
      vp._cdOscFlips = (vp._cdOscFlips || 0) + 1;
    } else if (!vp._cdOscLastAt || ts - vp._cdOscLastAt > 800) {
      vp._cdOscFlips = 0;
    }
    vp._cdOscLastSign = sign;
    vp._cdOscLastAt = ts;
    if ((vp._cdOscFlips || 0) >= 3) {
      tripVpScrollCooldown(vp, view, ts);
      return true;
    }
    return ts < (vp._cdScrollCooldownUntil || 0);
  };
  const syncVpPinned = (vp, pinned) => {
    if (!vp || !vp.isConnected) return;
    if (pinned) {
      if (vp.getAttribute("data-cd-pinned") !== "1") vp.setAttribute("data-cd-pinned", "1");
    } else if (vp.hasAttribute("data-cd-pinned")) {
      vp.removeAttribute("data-cd-pinned");
    }
  };
  const IMG_DIM_STORE_KEY = "graphite.imgDims.v1";
  const imgDimCacheBySrc = new Map();
  const IMG_DIM_CACHE_MAX = 600;
  let imgDimSaveTimer = 0;
  const loadImgDimCache = () => {
    try {
      const raw = window.localStorage && window.localStorage.getItem(IMG_DIM_STORE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      for (let i = 0; i < parsed.length; i++) {
        const e = parsed[i];
        if (Array.isArray(e) && typeof e[0] === "string" && e[0] && typeof e[1] === "number" && typeof e[2] === "number" && e[1] > 32 && e[2] > 32) {
          const renW = typeof e[3] === "number" && e[3] >= 24 ? e[3] : 0;
          const renH = typeof e[4] === "number" && e[4] >= 24 ? e[4] : 0;
          imgDimCacheBySrc.set(e[0], { natW: e[1], natH: e[2], renW, renH });
        }
      }
    } catch {}
  };
  const flushImgDimCache = () => {
    imgDimSaveTimer = 0;
    try {
      if (!window.localStorage) return;
      const out = [];
      const entries = Array.from(imgDimCacheBySrc.entries()).slice(-240);
      for (let i = 0; i < entries.length; i++) {
        const [k, v] = entries[i];
        if (!k || k.length > 380) continue;
        out.push([k, v.natW, v.natH, v.renW || 0, v.renH || 0]);
      }
      window.localStorage.setItem(IMG_DIM_STORE_KEY, JSON.stringify(out));
    } catch {}
  };
  const saveImgDimCache = () => {
    if (imgDimSaveTimer) return;
    imgDimSaveTimer = window.setTimeout(flushImgDimCache, 200);
  };
  loadImgDimCache();
  const releaseImgHold = (img) => {
    if (!img || img.nodeType !== 1) return;
    if (img._cdImgHoldTimer) {
      window.clearTimeout(img._cdImgHoldTimer);
      img._cdImgHoldTimer = 0;
    }
    if (img.hasAttribute("data-cd-img-hold")) {
      img.removeAttribute("data-cd-img-hold");
      if (img.style && img.style.minHeight) img.style.minHeight = "";
    }
  };
  const holdImgRenderedHeight = (img, renH) => {
    if (!img || img.nodeType !== 1 || img.complete) return;
    const clamped = Math.min(900, Math.max(24, Math.round(renH)));
    if (clamped < 24 || img.style.minHeight) return;
    img.style.minHeight = clamped + "px";
    img.setAttribute("data-cd-img-hold", "1");
    if (!img._cdImgErrBound) {
      img._cdImgErrBound = true;
      img.addEventListener("error", () => releaseImgHold(img), { once: true });
    }
    if (img._cdImgHoldTimer) window.clearTimeout(img._cdImgHoldTimer);
    img._cdImgHoldTimer = window.setTimeout(() => releaseImgHold(img), 2500);
  };
  const recordImgDim = (img) => {
    if (!img || img.tagName !== "IMG" || !img.complete) return;
    const nw = img.naturalWidth || 0;
    const nh = img.naturalHeight || 0;
    if (nw <= 32 || nh <= 32) return;
    const src = img.getAttribute("src") || "";
    if (!src || src.startsWith("data:") || src.startsWith("blob:")) return;
    const rect = img.getBoundingClientRect ? img.getBoundingClientRect() : null;
    const rw = rect && rect.width >= 24 ? Math.round(rect.width) : 0;
    const rh = rect && rect.height >= 24 ? Math.round(rect.height) : 0;
    const prev = imgDimCacheBySrc.get(src);
    const next = {
      natW: nw,
      natH: nh,
      renW: rw || (prev && prev.renW) || 0,
      renH: rh || (prev && prev.renH) || 0
    };
    const changed = !prev || prev.natW !== next.natW || prev.natH !== next.natH || Math.abs((prev.renH || 0) - (next.renH || 0)) >= 4;
    img._cdDimRecorded = src;
    if (imgDimCacheBySrc.has(src)) imgDimCacheBySrc.delete(src);
    imgDimCacheBySrc.set(src, next);
    if (imgDimCacheBySrc.size > IMG_DIM_CACHE_MAX) {
      const oldest = imgDimCacheBySrc.keys().next().value;
      if (oldest !== undefined) imgDimCacheBySrc.delete(oldest);
    }
    if (changed) saveImgDimCache();
  };
  const applyImgDimFromCache = (img) => {
    if (!img || img.tagName !== "IMG") return;
    if (img.closest && img.closest('.surface-composer, [data-testid="input-attachment"]')) return;
    if (img.decoding !== "async") img.decoding = "async";
    const src = img.getAttribute("src") || "";
    if (!src || src.startsWith("data:") || src.startsWith("blob:")) {
      if (img.complete) releaseImgHold(img);
      return;
    }
    if (img.complete && img.naturalWidth > 32 && img.naturalHeight > 32) {
      releaseImgHold(img);
      const existingDim = imgDimCacheBySrc.get(src);
      if (existingDim && existingDim.natW === img.naturalWidth && existingDim.natH === img.naturalHeight && existingDim.renH >= 24) {
        img._cdDimRecorded = src;
      } else if (img._cdDimRecorded !== src || !existingDim) {
        const hostView = img.closest && img.closest('[data-testid="conversation-view"]');
        if (hostView && hostView.hasAttribute("data-cd-switching")) {
          requestAnimationFrame(() => {
            if (img.isConnected) recordImgDim(img);
          });
        } else {
          recordImgDim(img);
        }
      }
      return;
    }
    const cached = imgDimCacheBySrc.get(src);
    if (!cached) return;
    const inMediaStrip = !!(img.closest && img.closest('[data-testid="media-card-frame"], [data-testid="image-strip"], [data-testid="media-link-preview-strip"]'));
    const cls = String(img.className || "");
    const constrainedCls = /\b(?:max-h-|object-contain|w-full)\b/.test(cls);
    const isTallShot = cached.natH > 640 || cached.natH / Math.max(1, cached.natW) > 1.8;
    if (inMediaStrip || constrainedCls || isTallShot) {
      if (cached.renH >= 24 && cached.renH <= 900) {
        holdImgRenderedHeight(img, cached.renH);
      }
      return;
    }
    if (img.getAttribute("width") || img.getAttribute("height")) return;
    img.setAttribute("width", String(cached.natW));
    img.setAttribute("height", String(cached.natH));
    if (!img.style.aspectRatio) {
      img.style.aspectRatio = cached.natW + " / " + cached.natH;
    }
  };
  const hasOlderMessagesAvailable = (view) => {
    if (!view) return false;
    const btn = view.querySelector('[data-testid="load-older-messages-button"]');
    return !!(btn && btn.getAttribute("aria-disabled") !== "true" && !btn.disabled);
  };
  const measureVpNaturalContentH = (view, vp, gapEl) => {
    const g = gapEl || (view && view.querySelector('[data-quotable-root="true"] > .gap-y-3'));
    if (!vp || !g) return vp ? vp.scrollHeight || 0 : 0;
    const qr = (g.parentElement && g.parentElement.hasAttribute("data-quotable-root") && g.parentElement) || g;
    const curPad = g._cdUnderfillPad || 0;
    const vpRect = vp.getBoundingClientRect();
    const qrRect = qr.getBoundingClientRect();
    const vpCs = getComputedStyle(vp);
    const borderTop = parseFloat(vpCs.borderTopWidth) || 0;
    const topOffset = Math.max(0, Math.round(qrRect.top - vpRect.top - borderTop + (vp.scrollTop || 0)));
    const qrNaturalH = Math.max(0, Math.round((qr.offsetHeight || 0) - curPad));
    const floor = vp.querySelector(".cd-composer-floor");
    const floorH = floor ? Math.round(floor.offsetHeight || 0) : 0;
    const mx = vp.querySelector(":scope > .mx-auto");
    const bottomPad = Math.round(
      (parseFloat(vpCs.paddingBottom) || 0) + (mx ? parseFloat(getComputedStyle(mx).paddingBottom) || 0 : 0)
    );
    return topOffset + qrNaturalH + floorH + bottomPad;
  };
  const syncOlderUnderfillPad = (view, vp) => {
    const gapEl = view && view.querySelector('[data-quotable-root="true"] > .gap-y-3');
    if (!gapEl || !vp || !vp.isConnected) return false;
    const curPad = gapEl._cdUnderfillPad || 0;
    const hasOlder = !view._cdNavDetached && hasOlderMessagesAvailable(view);
    if (!hasOlder) {
      if (curPad > 0 || gapEl.hasAttribute("data-cd-older-underfill")) {
        gapEl._cdUnderfillPad = 0;
        gapEl.style.paddingTop = "";
        gapEl.removeAttribute("data-cd-older-underfill");
      }
      if (view) view._cdLastNaturalAt = 0;
      return false;
    }
    const vpH = vp.clientHeight || 0;
    if (vpH <= 120) return curPad > 0;
    const naturalScrollH = measureVpNaturalContentH(view, vp, gapEl);
    if (view) {
      view._cdLastNaturalH = naturalScrollH;
      view._cdLastNaturalVpH = vpH;
      view._cdLastNaturalAt = performance.now();
    }
    const deficit = Math.round(vpH - naturalScrollH);
    if (deficit > 16) {
      if (Math.abs(deficit - curPad) > 1) {
        gapEl._cdUnderfillPad = deficit;
        gapEl.style.paddingTop = deficit + "px";
      }
      if (gapEl.getAttribute("data-cd-older-underfill") !== "1") {
        gapEl.setAttribute("data-cd-older-underfill", "1");
      }
      return true;
    }
    if (curPad > 0 || gapEl.hasAttribute("data-cd-older-underfill")) {
      gapEl._cdUnderfillPad = 0;
      gapEl.style.paddingTop = "";
      gapEl.removeAttribute("data-cd-older-underfill");
    }
    return false;
  };
  const pinBottomExact = (vp, content, meta, respectBudget) => {
    if (!vp || !vp.isConnected) return false;
    const now = performance.now();
    if (isVpScrollCooling(vp, now)) return false;
    const maxTop = Math.max(0, vp.scrollHeight - vp.clientHeight);
    const contentH = meta && content ? Math.round(content.offsetHeight) : meta ? meta.h : 0;
    const needSnap = Math.abs(vp.scrollTop - maxTop) > 1.5;
    if (needSnap) {
      if (respectBudget) {
        const cnt = vp._cdResnapCount || 0;
        if (cnt >= 3) return false;
        vp._cdResnapCount = cnt + 1;
        if (!vp._cdResnapResetRaf) {
          vp._cdResnapResetRaf = requestAnimationFrame(() => {
            vp._cdResnapResetRaf = 0;
            vp._cdResnapCount = 0;
          });
        }
      }
      const view = (meta && meta.view) || (vp.closest && vp.closest('[data-testid="conversation-view"]'));
      if (!recordVpScrollWrite(vp, view, now)) return false;
      const dprPad = (window.devicePixelRatio || 1) !== 1 ? 8 : 0;
      vp._cdLastOwnWriteAt = now;
      vp.scrollTop = maxTop + dprPad;
      vp._cdLastScrollTop = vp.scrollTop;
    }
    if (meta) {
      meta.h = contentH;
      meta.atBottom = true;
    }
    syncVpPinned(vp, true);
    return needSnap;
  };
  const pinViewportBottomOnSend = (view, message) => {
    const hostView =
      (view && view.isConnected && view) ||
      (message && message.closest && message.closest('[data-testid="conversation-view"]')) ||
      null;
    const turnRow = message && message.closest ? message.closest("[data-turn-content]")?.parentElement : null;
    if (turnRow && typeof turnRow.getAnimations === "function") {
      try {
        for (const anim of turnRow.getAnimations()) {
          const kfs = anim.effect && typeof anim.effect.getKeyframes === "function" ? anim.effect.getKeyframes() : [];
          if (kfs.some((k) => k && Object.prototype.hasOwnProperty.call(k, "minHeight"))) anim.cancel();
        }
      } catch {}
    }
    const preScrollH = hostView ? hostView._cdSendPreScrollH || 0 : 0;
    const preAtBottom = !!(hostView && hostView._cdSendPreAtBottom);
    if (hostView) {
      hostView._cdSendPreScrollH = 0;
      hostView._cdSendPreAtBottom = false;
      hostView._cdNavDetached = false;
      hostView._cdNavGuardUntil = 0;
      clearSendCushion(hostView);
      flushTailCardSendDismiss(hostView);
      flushSendFloor(hostView);
      if (_bus.statusSyncNow) _bus.statusSyncNow(hostView);
    }
    const vp =
      (message && message.closest && message.closest('[data-testid="autoscroll-viewport"]')) ||
      (hostView && hostView.querySelector('[data-testid="autoscroll-viewport"]')) ||
      null;
    if (!vp || !vp.isConnected) return 0;
    resetVpScrollGuard(vp);
    const contentHost = vp.querySelector(":scope > .mx-auto > div");
    if (contentHost && contentHost.style.minHeight) contentHost.style.minHeight = "";
    const content = getScrollContentEl(vp);
    const meta = content ? contentState.get(content) : null;
    const now = performance.now();
    vp._cdLastDomShiftAt = now;
    if (preAtBottom && preScrollH > vp.clientHeight && hostView) {
      const vst = viewState.get(hostView);
      const curScrollH = vp.scrollHeight;
      if (curScrollH < preScrollH - 1 && vst && vst.floor && vst.floor.isConnected && vst.h > 0) {
        const deficit = Math.min(Math.round(vp.clientHeight * 0.65), Math.round(preScrollH - curScrollH));
        if (deficit > 1) {
          vst.sendCushionPx = deficit;
          vst.floor.style.height = vst.h + 64 + deficit + "px";
        }
      }
    }
    syncVpPinned(vp, true);
    const prevTop = vp.scrollTop;
    const maxTop = Math.max(0, vp.scrollHeight - vp.clientHeight);
    if (Math.abs(maxTop - prevTop) > 1.5) {
      vp._cdLastOwnWriteAt = now;
      vp.scrollTop = maxTop;
      vp._cdLastScrollTop = vp.scrollTop;
    } else {
      vp._cdLastScrollTop = vp.scrollTop;
    }
    if (meta) {
      if (content) meta.h = Math.round(content.offsetHeight);
      meta.atBottom = true;
    }
    return Math.max(0, Math.round(vp.scrollTop - prevTop));
  };
  const detachViewAutoFollow = (view, vp, meta) => {
    if (!view) return;
    view._cdNavDetached = true;
    settlingViews.delete(view);
    clearSendCushion(view);
    syncOlderUnderfillPad(view, vp);
    if (meta) meta.atBottom = false;
    syncVpPinned(vp, false);
    if (view.hasAttribute("data-cd-switching") || view.hasAttribute("data-cd-hydrating")) {
      finishViewSwitch(view);
    }
  };
  const bindViewportTracker = (vp, view, meta, initScrollTop) => {
    const prev = vpCleanups.get(vp);
    if (prev) prev();
    const origScrollTo = typeof vp.scrollTo === "function" ? vp.scrollTo : null;
    const patchedScrollTo = origScrollTo
      ? function (arg0) {
          if (arg0 && typeof arg0 === "object" && arg0.behavior === "smooth") {
            const nowTs = performance.now();
            if (vp.getAttribute("data-cd-pinned") === "1" || nowTs < (view._cdSendUntil || 0)) {
              return origScrollTo.call(this, Object.assign({}, arg0, { behavior: "instant" }));
            }
          }
          return origScrollTo.apply(this, arguments);
        }
      : null;
    if (patchedScrollTo) vp.scrollTo = patchedScrollTo;
    vp._cdLastScrollTop = typeof initScrollTop === "number" ? initScrollTop : vp.scrollTop;
    const onVpScroll = () => {
      const now = performance.now();
      const curTop = vp.scrollTop;
      const prevTop = typeof vp._cdLastScrollTop === "number" ? vp._cdLastScrollTop : curTop;
      vp._cdLastScrollTop = curTop;
      const dist = vp.scrollHeight - curTop - vp.clientHeight;
      if (now - (vp._cdLastOwnWriteAt || 0) <= 80) {
        meta.atBottom = dist <= 16;
        syncVpPinned(vp, meta.atBottom);
        return;
      }
      if (view._cdNavDetached || now < (view._cdNavGuardUntil || 0)) {
        meta.atBottom = false;
        syncVpPinned(vp, false);
        return;
      }
      const scrolledUp = curTop < prevTop - 0.5;
      const recentUser = now - (vp._cdLastUserInputAt || 0) < 300;
      const explainedDomShift = !recentUser && now - (vp._cdLastDomShiftAt || 0) <= 120;
      if (scrolledUp && dist > 2) {
        if (settlingViews.has(view) && now <= (view._cdSettleGuardUntil || 0) && explainedDomShift && !isVpScrollCooling(vp, now)) {
          const content = getScrollContentEl(vp);
          pinBottomExact(vp, content, meta, true);
        } else {
          detachViewAutoFollow(view, vp, meta);
        }
        return;
      }
      if (dist > 24 && !explainedDomShift) {
        if (settlingViews.has(view)) {
          detachViewAutoFollow(view, vp, meta);
        } else {
          meta.atBottom = false;
          syncVpPinned(vp, false);
        }
        return;
      }
      meta.atBottom = dist <= 16;
      syncVpPinned(vp, meta.atBottom);
    };
    const onVpWheel = (ev) => {
      vp._cdLastUserInputAt = performance.now();
      if (ev.deltaY < 0) {
        detachViewAutoFollow(view, vp, meta);
      } else if (ev.deltaY > 0) {
        requestAnimationFrame(() => {
          if (!vp.isConnected) return;
          if (vp.scrollHeight - vp.scrollTop - vp.clientHeight <= 4) {
            view._cdNavDetached = false;
            view._cdNavGuardUntil = 0;
            meta.atBottom = true;
            syncVpPinned(vp, true);
          }
        });
      }
    };
    const onVpMediaLoad = (ev) => {
      const t = ev && ev.target;
      if (!t || t.tagName !== "IMG") return;
      releaseImgHold(t);
      recordImgDim(t);
      const now = performance.now();
      if (view._cdNavDetached || now < (view._cdNavGuardUntil || 0)) return;
      if (now - (vp._cdLastUserInputAt || 0) < 350 || isVpScrollCooling(vp, now)) return;
      const inSettle = view.hasAttribute("data-cd-switching") || view.hasAttribute("data-cd-hydrating") || settlingViews.has(view);
      if (!meta.atBottom && !inSettle) return;
      vp._cdLastDomShiftAt = now;
      const content = getScrollContentEl(vp);
      pinBottomExact(vp, content, meta, false);
      if (!view._cdSwitchSettled && view.hasAttribute("data-cd-switching")) {
        stepSwitchSettle(view, true);
      }
    };
    let touchY = null;
    const onVpTouchStart = (ev) => {
      vp._cdLastUserInputAt = performance.now();
      touchY = ev.touches && ev.touches.length === 1 ? ev.touches[0].clientY : null;
    };
    const onVpTouchMove = (ev) => {
      vp._cdLastUserInputAt = performance.now();
      if (touchY === null || !ev.touches || ev.touches.length !== 1) return;
      if (ev.touches[0].clientY - touchY > 2) {
        touchY = null;
        detachViewAutoFollow(view, vp, meta);
      }
    };
    vp.addEventListener("scroll", onVpScroll, { passive: true });
    vp.addEventListener("wheel", onVpWheel, { passive: true });
    vp.addEventListener("load", onVpMediaLoad, true);
    vp.addEventListener("touchstart", onVpTouchStart, { passive: true });
    vp.addEventListener("touchmove", onVpTouchMove, { passive: true });
    const clean = () => {
      vp.removeEventListener("scroll", onVpScroll);
      vp.removeEventListener("wheel", onVpWheel);
      vp.removeEventListener("load", onVpMediaLoad, true);
      vp.removeEventListener("touchstart", onVpTouchStart);
      vp.removeEventListener("touchmove", onVpTouchMove);
      if (patchedScrollTo && vp.scrollTo === patchedScrollTo) {
        try {
          delete vp.scrollTo;
        } catch {}
      }
      if (vp._cdResnapResetRaf) {
        cancelAnimationFrame(vp._cdResnapResetRaf);
        vp._cdResnapResetRaf = 0;
      }
      vp._cdResnapCount = 0;
      if (vp._cdCollapseFlushRaf) {
        cancelAnimationFrame(vp._cdCollapseFlushRaf);
        vp._cdCollapseFlushRaf = 0;
      }
      if (vp._cdResizePolishTimer) {
        window.clearTimeout(vp._cdResizePolishTimer);
        vp._cdResizePolishTimer = 0;
      }
      if (vp._cdCollapsePaintRaf) {
        cancelAnimationFrame(vp._cdCollapsePaintRaf);
        vp._cdCollapsePaintRaf = 0;
      }
      if (vp.style && vp.style.outline) vp.style.outline = "";
      if (vp._cdPaintedResp && vp._cdPaintedResp.style && vp._cdPaintedResp.style.outline) {
        vp._cdPaintedResp.style.outline = "";
      }
      vp._cdPaintedResp = null;
      syncVpPinned(vp, false);
      resetVpScrollGuard(vp);
      vpCleanups.delete(vp);
    };
    vpCleanups.set(vp, clean);
  };

  const NAV_JUMP_SEL =
    '[data-testid="conversation-navigator-turn"], [data-testid="conversation-navigator-group-card"] button, [data-testid="conversation-navigator-item"]';

  const onNavPointerDownCapture = (ev) => {
    const tgt = ev.target;
    if (!tgt || !tgt.closest) return;
    const navTurn = tgt.closest(NAV_JUMP_SEL);
    if (navTurn) {
      const view =
        navTurn.closest('[data-testid="conversation-view"]') ||
        document.querySelector('[data-testid="conversation-view"]');
      if (!view) return;
      view._cdNavDetached = true;
      view._cdNavGuardUntil = performance.now() + 6500;
      const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
      const content = getScrollContentEl(vp);
      const meta = content ? contentState.get(content) : null;
      if (meta) meta.atBottom = false;
      syncVpPinned(vp, false);
      if (vp && vp.scrollTop > 2 && vp.scrollHeight - vp.scrollTop - vp.clientHeight <= 84) {
        vp.scrollTop = Math.max(0, vp.scrollTop - 4);
        vp.dispatchEvent(new Event("scroll"));
      }
      return;
    }
    const sbHit = tgt.closest('[data-testid="overlay-scrollbar"], [data-overlay-scrollbar-track]');
    if (sbHit) {
      const view =
        sbHit.closest('[data-testid="conversation-view"]') ||
        document.querySelector('[data-testid="conversation-view"]');
      if (view) {
        const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
        if (vp) vp._cdLastUserInputAt = performance.now();
        const content = getScrollContentEl(vp);
        const meta = content ? contentState.get(content) : null;
        detachViewAutoFollow(view, vp, meta);
      }
      return;
    }
    if (ev.button === 1) {
      const midVp = tgt.closest('[data-testid="autoscroll-viewport"]');
      if (midVp) {
        midVp._cdLastUserInputAt = performance.now();
        const view = midVp.closest('[data-testid="conversation-view"]');
        const content = getScrollContentEl(midVp);
        const meta = content ? contentState.get(content) : null;
        detachViewAutoFollow(view, midVp, meta);
        return;
      }
    }
    const toBottomBtn = tgt.closest("[data-autoscroll-overlay-host] > button, .agy-scroll-bottom");
    if (toBottomBtn) {
      const view = toBottomBtn.closest('[data-testid="conversation-view"]');
      if (view) {
        view._cdNavDetached = false;
        view._cdNavGuardUntil = 0;
        const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
        resetVpScrollGuard(vp);
        const content = getScrollContentEl(vp);
        const meta = content ? contentState.get(content) : null;
        if (meta) meta.atBottom = true;
        syncVpPinned(vp, true);
      }
    }
  };

  const onNavClickCapture = (ev) => {
    const tgt = ev.target;
    if (!tgt || !tgt.closest) return;
    const navTurn = tgt.closest(NAV_JUMP_SEL);
    if (!navTurn) return;
    const view =
      navTurn.closest('[data-testid="conversation-view"]') ||
      document.querySelector('[data-testid="conversation-view"]');
    if (!view) return;
    view._cdNavDetached = true;
    view._cdNavGuardUntil = performance.now() + 6500;
    requestAnimationFrame(() => {
      const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
      if (!vp || !view._cdNavDetached) return;
      const maxTop = Math.max(0, vp.scrollHeight - vp.clientHeight);
      if (vp.scrollTop > 2 && maxTop - vp.scrollTop <= 70) {
        vp.scrollTop = Math.max(0, vp.scrollTop - 1);
        vp.dispatchEvent(new Event("scroll"));
      }
    });
  };

  const onNavKeyDownCapture = (ev) => {
    const k = ev.key;
    const isSpaceUp = k === " " && ev.shiftKey;
    const isSpaceDown = k === " " && !ev.shiftKey;
    if (
      k !== "PageUp" &&
      k !== "Home" &&
      k !== "ArrowUp" &&
      k !== "End" &&
      k !== "PageDown" &&
      k !== "ArrowDown" &&
      !isSpaceUp &&
      !isSpaceDown
    ) {
      return;
    }
    const tgt = ev.target;
    if (tgt && tgt.closest && tgt.closest('input, textarea, [contenteditable="true"]')) return;
    const view =
      (tgt && tgt.closest && tgt.closest('[data-testid="conversation-view"]')) ||
      document.querySelector('[data-testid="conversation-view"]');
    if (!view) return;
    const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
    if (vp) vp._cdLastUserInputAt = performance.now();
    if (k === "PageUp" || k === "Home" || k === "ArrowUp" || isSpaceUp) {
      const content = getScrollContentEl(vp);
      const meta = content ? contentState.get(content) : null;
      detachViewAutoFollow(view, vp, meta);
    } else {
      requestAnimationFrame(() => {
        const vp2 = view.querySelector('[data-testid="autoscroll-viewport"]');
        if (vp2 && vp2.scrollHeight - vp2.scrollTop - vp2.clientHeight <= 4) {
          view._cdNavDetached = false;
          view._cdNavGuardUntil = 0;
          resetVpScrollGuard(vp2);
          const content = getScrollContentEl(vp2);
          const meta = content ? contentState.get(content) : null;
          if (meta) meta.atBottom = true;
          syncVpPinned(vp2, true);
        }
      });
    }
  };

  document.addEventListener("pointerdown", onNavPointerDownCapture, true);
  document.addEventListener("click", onNavClickCapture, true);
  document.addEventListener("keydown", onNavKeyDownCapture, true);

  function flushViewportAfterCollapse(vp, snapBottom) {
    if (!vp || !vp.isConnected) return;
    if (snapBottom) vp._cdFlushSnapBottom = true;
    if (document.hidden) {
      vp._cdNeedsWakeFlush = true;
      return;
    }
    if (vp._cdCollapseFlushRaf) return;
    if (vp._cdCollapsePaintRaf) {
      cancelAnimationFrame(vp._cdCollapsePaintRaf);
      vp._cdCollapsePaintRaf = 0;
    }
    vp._cdCollapseFlushRaf = requestAnimationFrame(() => {
      vp._cdCollapseFlushRaf = 0;
      const doSnap = !!vp._cdFlushSnapBottom;
      vp._cdFlushSnapBottom = false;
      if (!vp.isConnected) {
        vp._cdNeedsWakeFlush = false;
        return;
      }
      if (document.hidden) {
        if (doSnap) vp._cdFlushSnapBottom = true;
        vp._cdNeedsWakeFlush = true;
        return;
      }
      vp._cdNeedsWakeFlush = false;
      const view = vp.closest && vp.closest('[data-testid="conversation-view"]');
      const content = getScrollContentEl(vp);
      const meta = content ? contentState.get(content) : null;
      const now = performance.now();
      const navLocked = !!(view && (view._cdNavDetached || now < (view._cdNavGuardUntil || 0)));
      const recentUser = now - (vp._cdLastUserInputAt || 0) < 350;
      if (doSnap && !navLocked && !recentUser && !isVpScrollCooling(vp, now)) {
        const maxBottom = Math.max(0, vp.scrollHeight - vp.clientHeight);
        if (Math.abs(vp.scrollTop - maxBottom) > 1.5 && recordVpScrollWrite(vp, view, now)) {
          vp._cdLastOwnWriteAt = now;
          vp.scrollTop = maxBottom;
          vp._cdLastScrollTop = vp.scrollTop;
        }
        if (meta) {
          meta.h = Math.round(content ? content.offsetHeight : meta.h);
          meta.atBottom = true;
        }
        syncVpPinned(vp, true);
      }
      const allResps = vp.querySelectorAll('[data-testid="agent-response"]');
      const latestResp =
        vp.querySelector('[data-turn-content="latest"] [data-testid="agent-response"]') ||
        (allResps.length ? allResps[allResps.length - 1] : null);
      vp.style.outline = "1px solid rgba(0, 0, 0, 0)";
      if (latestResp) latestResp.style.outline = "1px solid rgba(0, 0, 0, 0)";
      vp._cdPaintedResp = latestResp || null;
      vp._cdCollapsePaintRaf = requestAnimationFrame(() => {
        vp._cdCollapsePaintRaf = 0;
        if (vp.style && vp.style.outline) vp.style.outline = "";
        const paintedResp = vp._cdPaintedResp;
        vp._cdPaintedResp = null;
        if (paintedResp && paintedResp.style && paintedResp.style.outline) {
          paintedResp.style.outline = "";
        }
      });
    });
  }

  function pinSettlingViews() {
    if (!settlingViews.size) return;
    const now = performance.now();
    for (const view of settlingViews) {
      if (!view || !view.isConnected || view._cdNavDetached || now > (view._cdSettleGuardUntil || 0)) {
        settlingViews.delete(view);
        continue;
      }
      const target = view._cdSwitchTargetCid || "";
      if (target && (view.getAttribute("data-cascade-id") || "").trim().toLowerCase() !== target) continue;
      const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
      if (!vp || !vp.isConnected) continue;
      if (now - (vp._cdLastUserInputAt || 0) < 350 || isVpScrollCooling(vp, now)) {
        settlingViews.delete(view);
        continue;
      }
      vp._cdLastDomShiftAt = now;
      syncViewAuxTags(view);
      upgradeLargeUserMessages(view);
      markAsyncImages(vp);
      const content = getScrollContentEl(vp);
      const meta = content ? contentState.get(content) : null;
      syncOlderUnderfillPad(view, vp);
      pinBottomExact(vp, content, meta, true);
    }
  }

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
      const now = performance.now();
      const navLocked = !!(view._cdNavDetached || now < (view._cdNavGuardUntil || 0));
      const recentUser = now - (vp._cdLastUserInputAt || 0) < 350;
      const widthResizing = now < (vp._cdWidthResizingUntil || 0);
      const dh = newH - prevH;
      if (widthResizing) {
        if (!navLocked && !recentUser && meta.atBottom) {
          vp._cdLastDomShiftAt = now;
          const nextMax = Math.max(0, vp.scrollHeight - vp.clientHeight);
          if (Math.abs(vp.scrollTop - nextMax) > 1.5) {
            vp._cdLastOwnWriteAt = now;
            vp.scrollTop = nextMax;
            vp._cdLastScrollTop = vp.scrollTop;
          }
        }
        continue;
      }
      if (!navLocked && !recentUser) {
        const gapEl = view.querySelector('[data-quotable-root="true"] > .gap-y-3');
        const hadPad = !!(gapEl && (gapEl._cdUnderfillPad || 0) > 0);
        const stillUnderfill = syncOlderUnderfillPad(view, vp);
        if (hadPad && !stillUnderfill) {
          meta.h = Math.round(content.offsetHeight);
          vp._cdLastDomShiftAt = now;
          if (settlingViews.has(view) || meta.atBottom) {
            pinBottomExact(vp, content, meta, false);
          }
          continue;
        }
      }
      const cooling = recordVpResizeOsc(vp, view, dh, now);
      if (cooling) {
        if (navLocked || recentUser) {
          meta.atBottom = false;
          syncVpPinned(vp, false);
        }
        continue;
      }
      if (!recentUser) vp._cdLastDomShiftAt = now;
      const isSettling = !navLocked && !recentUser && settlingViews.has(view) && now <= (view._cdSettleGuardUntil || 0);
      if (dh <= 0) {
        if (navLocked || recentUser) {
          meta.atBottom = false;
          syncVpPinned(vp, false);
        }
        if (dh < 0) {
          const maxTopAfter = Math.max(0, vp.scrollHeight - vp.clientHeight);
          const clampedAtBottom = !navLocked && !recentUser && (isSettling || meta.atBottom || maxTopAfter - vp.scrollTop <= 40);
          if (clampedAtBottom) {
            if (isSettling) pinBottomExact(vp, content, meta, false);
            else {
              meta.atBottom = true;
              syncVpPinned(vp, true);
            }
          }
          if (dh <= -400 && clampedAtBottom && !view.hasAttribute("data-cd-hydrating")) {
            if (!document.hasFocus()) vp._cdCollapsedUnfocused = true;
            flushViewportAfterCollapse(vp, clampedAtBottom);
          }
        }
        continue;
      }
      if (navLocked || recentUser) {
        meta.atBottom = false;
        syncVpPinned(vp, false);
        continue;
      }
      const vst = viewState.get(view);
      let absorbedDh = 0;
      if (vst && vst.sendCushionPx > 0 && vst.floor && vst.floor.isConnected && vst.h > 0) {
        absorbedDh = Math.min(vst.sendCushionPx, dh);
        vst.sendCushionPx = Math.max(0, vst.sendCushionPx - absorbedDh);
        vst.floor.style.height = vst.h + 64 + vst.sendCushionPx + "px";
      }
      const effDh = dh - absorbedDh;
      const prevScrollH = vp.scrollHeight - effDh;
      const prevDist = prevScrollH - vp.scrollTop - vp.clientHeight;
      if (isSettling || (meta.atBottom && prevDist >= -16 && prevDist <= 28)) {
        const targetTop = Math.max(0, vp.scrollHeight - vp.clientHeight);
        const oldTop = vp.scrollTop;
        if (Math.abs(oldTop - targetTop) > 1.5) {
          pinBottomExact(vp, content, meta, false);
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
        if (ch === footer || ch.hasAttribute("data-ag-plugin-ui") || ch.hasAttribute("data-cd-comp-env")) continue;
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
        if (!addBtn && (ch.tagName === "BUTTON" || ch.getAttribute("data-testid") === "chat-composer-attach-wrapper" || (ch.querySelector && ch.querySelector('[data-testid="add-context-button"], [data-testid="chat-composer-attach"]')))) addBtn = ch;
        if (!modelWrap && (ch.getAttribute("data-testid") === "model-selector-trigger" || ch.querySelector('[data-testid="model-selector-trigger"]'))) {
          modelWrap = ch;
        }
      }
      let actionsWrap = null;
      for (let i = 0; i < rightGrp.children.length; i++) {
        const ch = rightGrp.children[i];
        if (ch.id === "ag-live-metrics-pill") continue;
        if (
          ch.querySelector(
            '[data-testid="send-button"], [data-testid="voice-start-button"], [data-testid="input-cancel-button"], button[data-tooltip-id="input-send-button-cancel-tooltip"], [data-testid="send-button-pending"], [data-testid="send-button-loading"], [data-testid="voice-live-pill"], button[aria-label*="voice" i], button[aria-label*="语音"]'
          )
        ) {
          actionsWrap = ch;
          break;
        }
      }
      if (!actionsWrap) {
        for (let i = rightGrp.children.length - 1; i >= 0; i--) {
          const ch = rightGrp.children[i];
          if (
            ch.tagName === "DIV" &&
            ch.id !== "ag-live-metrics-pill" &&
            !ch.hasAttribute("data-testid") &&
            !ch.querySelector('[data-testid="permissions-selector-trigger"], [data-testid="context-usage-indicator"]')
          ) {
            actionsWrap = ch;
            break;
          }
        }
      }
      if (!addBtn || !modelWrap || !actionsWrap) return;
      if (shell.getAttribute("data-cd-comp-shell") !== "1") shell.setAttribute("data-cd-comp-shell", "1");
      let hasBottomToolbar = false;
      for (let i = 0; i < shell.children.length; i++) {
        const sch = shell.children[i];
        if (sch === card || sch.hasAttribute("data-ag-plugin-ui")) continue;
        const isToolbar =
          sch.getAttribute("data-testid") === "input-box-bottom-toolbar" ||
          !!(sch.querySelector && sch.querySelector('[data-testid="input-box-bottom-toolbar"]'));
        if (isToolbar) {
          hasBottomToolbar = true;
          if (sch.getAttribute("data-cd-comp-toolbar") !== "1") sch.setAttribute("data-cd-comp-toolbar", "1");
        } else if (sch.hasAttribute("data-cd-comp-toolbar")) {
          sch.removeAttribute("data-cd-comp-toolbar");
        }
      }
      if (hasBottomToolbar) {
        if (shell.getAttribute("data-cd-has-toolbar") !== "1") shell.setAttribute("data-cd-has-toolbar", "1");
      } else if (shell.hasAttribute("data-cd-has-toolbar")) {
        shell.removeAttribute("data-cd-has-toolbar");
      }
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
      const permEl = shell.querySelector('[data-testid="permissions-selector-trigger"]');
      const hasPerm = !!permEl;
      const hasCtx = !!shell.querySelector('[data-testid="context-usage-indicator"]');
      const permVal = hasPerm ? "1" : "0";
      const ctxVal = hasCtx ? "1" : "0";
      if (card.getAttribute("data-cd-comp-perm") !== permVal) card.setAttribute("data-cd-comp-perm", permVal);
      if (card.getAttribute("data-cd-comp-ctx") !== ctxVal) card.setAttribute("data-cd-comp-ctx", ctxVal);
      if (permEl) {
        const permHint = (permEl.getAttribute("aria-label") || "") + " " + (permEl.textContent || "");
        const isTurbo = /\b(turbo|bypass|always\s*proceed|auto\s*approve)\b|极速|始终执行|自动批准/i.test(permHint);
        if (isTurbo) {
          if (permEl.getAttribute("data-cd-perm-turbo") !== "1") permEl.setAttribute("data-cd-perm-turbo", "1");
        } else if (permEl.hasAttribute("data-cd-perm-turbo")) {
          permEl.removeAttribute("data-cd-perm-turbo");
        }
      }
      const trig = modelWrap.getAttribute("data-testid") === "model-selector-trigger"
        ? modelWrap
        : modelWrap.querySelector('[data-testid="model-selector-trigger"]');
      syncModelIconFallback(trig);
      const lexEl = editorWrap.querySelector('[data-lexical-editor="true"]');
      if (lexEl) {
        patchLexicalComposer(lexEl);
        bindCardDraftEditTracker(lexEl);
      }
      syncPasteDocStrip(card, lexEl, actionsWrap, attWraps);
      syncComposerEnvBar(card);
    });
  };

  const ENV_LOCAL_LABELS = {
    en: "Local",
    "zh-CN": "本地",
    "zh-TW": "本機",
    ja: "ローカル",
    ko: "로컬"
  };

  const ENV_FOLDER_SVG =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/></svg>';

  const ENV_HOST_SVG =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M2 20h20"/></svg>';

  const readComposerWorkspaceMeta = (card) => {
    const view = card.closest && card.closest('[data-testid="conversation-view"]');
    const shell = card.parentElement;
    if (!view || document.body.getAttribute("data-cd-page") === "home" || (shell && shell.getAttribute("data-cd-has-toolbar") === "1")) return null;
    const pane = card.closest('[data-testid="overview-panel-host"]') || card.closest("[data-pane-id]") || document;
    const bar =
      pane.querySelector('[data-testid="pane-title-bar"]') ||
      document.querySelector("[data-main-content-header]");
    if (!bar) return null;
    const segs = bar.querySelectorAll('[data-testid="breadcrumb-segment"]');
    if (!segs || !segs.length) return null;
    const firstSeg = segs[0];
    if (segs.length < 2 && firstSeg.tagName !== "A") return null;
    const wsName = String(firstSeg.textContent || "").trim();
    if (!wsName) return null;
    const loc = _bus.getLocale ? _bus.getLocale() : "en";
    let hostLabel = ENV_LOCAL_LABELS[loc] || ENV_LOCAL_LABELS.en;
    const cards = document.querySelectorAll('[data-project-card="true"]');
    const wsLow = wsName.toLowerCase();
    for (let i = 0; i < cards.length; i++) {
      const txt = String(cards[i].textContent || "").replace(/\s+/g, " ").trim();
      const parts = txt.split("·");
      if (parts.length >= 2 && parts[0].trim().toLowerCase() === wsLow) {
        const sub = parts[1].trim();
        if (sub && !/^(this computer|local|本地|此电脑|本機|このコンピューター|이 컴퓨터)$/i.test(sub)) {
          hostLabel = sub;
        }
        break;
      }
    }
    return { wsName, hostLabel, segEl: firstSeg };
  };

  const ENV_MENU_COPY = {
    en: { reveal: "Show in Explorer", revealMac: "Reveal in Finder", revealLinux: "Show in File Manager", copy: "Copy path", copied: "Copied", open: "Open project" },
    "zh-CN": { reveal: "在资源管理器中显示", revealMac: "在访达中显示", revealLinux: "在文件管理器中显示", copy: "复制路径", copied: "已复制", open: "打开项目" },
    "zh-TW": { reveal: "在檔案總管中顯示", revealMac: "在 Finder 中顯示", revealLinux: "在檔案管理員中顯示", copy: "複製路徑", copied: "已複製", open: "開啟專案" },
    ja: { reveal: "エクスプローラーで表示", revealMac: "Finder で表示", revealLinux: "ファイルマネージャーで表示", copy: "パスをコピー", copied: "コピーしました", open: "プロジェクトを開く" },
    ko: { reveal: "탐색기에서 보기", revealMac: "Finder에서 보기", revealLinux: "파일 관리자에서 보기", copy: "경로 복사", copied: "복사됨", open: "프로젝트 열기" }
  };

  const ENV_MENU_ICONS = {
    reveal: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/><path d="M12 11v5M9.5 13.5 12 11l2.5 2.5"/></svg>',
    copy: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
    copied: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5 10 17l9-10"/></svg>',
    open: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/></svg>'
  };

  const readWorkspacePath = (wsName) => {
    const cards = document.querySelectorAll('[data-project-card="true"]');
    let cardEl = null;
    const targetLow = (wsName || "").toLowerCase();
    for (let i = 0; i < cards.length; i++) {
      const lbl = cards[i].getAttribute("data-project-label") || "";
      if (lbl === wsName || (targetLow && lbl.toLowerCase() === targetLow)) {
        cardEl = cards[i];
        break;
      }
    }
    if (!cardEl) return "";
    const fk = Object.keys(cardEl).find((k) => k.startsWith("__reactFiber"));
    let fib = fk ? cardEl[fk] : null;
    for (let n = 0; fib && n < 10; n++, fib = fib.return) {
      const p = fib.memoizedProps;
      const proj = p && p.project && (p.project.project || p.project);
      const res = proj && proj.projectResources && proj.projectResources.resources;
      if (!res || !res.length) continue;
      for (let i = 0; i < res.length; i++) {
        const v = res[i] && res[i].type && res[i].type.value;
        if (typeof v !== "string" || !v.startsWith("file://")) continue;
        let path = "";
        try {
          path = decodeURIComponent(v.replace(/^file:\/\/\/?/, ""));
        } catch (e) {
          path = "";
        }
        if (!path) continue;
        if (/^[a-zA-Z]:/.test(path)) return path.charAt(0).toUpperCase() + path.slice(1).replace(/\//g, "\\");
        return "/" + path.replace(/^\/+/, "");
      }
    }
    return "";
  };

  let envMenu = null;

  const closeEnvMenu = (instant) => {
    const m = envMenu;
    if (!m) return;
    envMenu = null;
    document.removeEventListener("pointerdown", m._cdOutside, true);
    document.removeEventListener("keydown", m._cdKey, true);
    window.removeEventListener("resize", m._cdDismiss);
    window.removeEventListener("blur", m._cdDismiss);
    if (m._cdAnchor) m._cdAnchor.setAttribute("aria-expanded", "false");
    if (m._cdCopyTimer) clearTimeout(m._cdCopyTimer);
    if (instant) {
      m.remove();
      return;
    }
    m.setAttribute("data-cd-closing", "1");
    setTimeout(() => m.remove(), 120);
  };

  const openEnvMenu = (anchor, card) => {
    if (envMenu) {
      const same = envMenu._cdAnchor === anchor;
      closeEnvMenu(false);
      if (same) return;
    }
    const meta = readComposerWorkspaceMeta(card);
    if (!meta) return;
    const loc = _bus.getLocale ? _bus.getLocale() : "en";
    const copy = ENV_MENU_COPY[loc] || ENV_MENU_COPY.en;
    const osTag = document.documentElement.getAttribute("data-cd-os") || "";
    const revealLabel = osTag === "mac" ? copy.revealMac : osTag === "linux" ? copy.revealLinux : copy.reveal;
    const path = readWorkspacePath(meta.wsName);
    const en = window.electronNative;
    const menu = document.createElement("div");
    menu.className = "cd-env-menu";
    menu.setAttribute("role", "menu");
    menu.setAttribute("data-ag-plugin-ui", "1");
    menu.setAttribute("data-ag-no-i18n", "1");
    const items = [];
    const addItem = (key, enabled, run, labelOverride) => {
      const it = document.createElement("div");
      it.className = "cd-env-menu-item";
      it.setAttribute("role", "menuitem");
      it.setAttribute("tabindex", "-1");
      if (!enabled) it.setAttribute("aria-disabled", "true");
      it.innerHTML = `<span class="cd-env-menu-ico">${ENV_MENU_ICONS[key]}</span><span class="cd-env-menu-txt"></span>`;
      it.querySelector(".cd-env-menu-txt").textContent = labelOverride || copy[key];
      it.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (!enabled) return;
        run(it);
      });
      it.addEventListener("pointermove", () => {
        if (document.activeElement !== it) it.focus({ preventScroll: true });
      });
      menu.appendChild(it);
      items.push(it);
    };
    addItem(
      "reveal",
      !!(path && en && typeof en.revealInFilePicker === "function"),
      () => {
        closeEnvMenu(false);
        try {
          const r = en.revealInFilePicker(path);
          if (r && typeof r.catch === "function") r.catch(() => {});
        } catch (e) {}
      },
      revealLabel
    );
    addItem("copy", !!(path && navigator.clipboard), (it) => {
      navigator.clipboard.writeText(path).then(() => {
        if (envMenu !== menu) return;
        it.querySelector(".cd-env-menu-ico").innerHTML = ENV_MENU_ICONS.copied;
        it.querySelector(".cd-env-menu-txt").textContent = copy.copied;
        it.setAttribute("data-cd-done", "1");
        menu._cdCopyTimer = setTimeout(() => {
          if (envMenu === menu) closeEnvMenu(false);
        }, 700);
      }, () => {});
    });
    const sep = document.createElement("div");
    sep.className = "cd-env-menu-sep";
    sep.setAttribute("role", "separator");
    menu.appendChild(sep);
    addItem("open", true, () => {
      closeEnvMenu(true);
      const cur = readComposerWorkspaceMeta(card);
      if (cur && cur.segEl && typeof cur.segEl.click === "function") cur.segEl.click();
    });
    if (path) menu.setAttribute("title", path);
    document.body.appendChild(menu);
    const ar = anchor.getBoundingClientRect();
    const mr = menu.getBoundingClientRect();
    let left = Math.max(8, Math.min(ar.left - 4, window.innerWidth - mr.width - 8));
    let top = ar.top - mr.height - 6;
    let side = "top";
    if (top < 8) {
      top = ar.bottom + 6;
      side = "bottom";
    }
    menu.style.left = left + "px";
    menu.style.top = top + "px";
    menu.setAttribute("data-side", side);
    anchor.setAttribute("aria-expanded", "true");
    menu._cdAnchor = anchor;
    menu._cdOutside = (ev) => {
      if (menu.contains(ev.target) || anchor.contains(ev.target)) return;
      closeEnvMenu(false);
    };
    menu._cdKey = (ev) => {
      const live = items.filter((x) => x.getAttribute("aria-disabled") !== "true");
      const idx = live.indexOf(document.activeElement);
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        closeEnvMenu(false);
        anchor.focus({ preventScroll: true });
      } else if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        ev.preventDefault();
        ev.stopPropagation();
        if (!live.length) return;
        const next = ev.key === "ArrowDown" ? (idx + 1) % live.length : (idx - 1 + live.length) % live.length;
        live[next].focus({ preventScroll: true });
      } else if ((ev.key === "Enter" || ev.key === " ") && idx >= 0) {
        ev.preventDefault();
        ev.stopPropagation();
        live[idx].click();
      }
    };
    menu._cdDismiss = () => closeEnvMenu(true);
    document.addEventListener("pointerdown", menu._cdOutside, true);
    document.addEventListener("keydown", menu._cdKey, true);
    window.addEventListener("resize", menu._cdDismiss);
    window.addEventListener("blur", menu._cdDismiss);
    envMenu = menu;
  };

  onClean(() => closeEnvMenu(true));

  const syncComposerEnvBar = (card) => {
    let bar = card.querySelector(':scope > [data-cd-comp-env="1"]');
    const shell0 = card.parentElement;
    if (bar) {
      if (document.body.getAttribute("data-cd-page") === "home" || (shell0 && shell0.getAttribute("data-cd-has-toolbar") === "1")) {
        bar.remove();
        return;
      }
      const pane0 = card.closest('[data-testid="overview-panel-host"]') || card.closest("[data-pane-id]") || document;
      const bar0 = pane0.querySelector('[data-testid="pane-title-bar"]') || document.querySelector("[data-main-content-header]");
      const seg0 = bar0 && bar0.querySelector('[data-testid="breadcrumb-segment"]');
      const ws0 = seg0 ? String(seg0.textContent || "").trim() : "";
      const loc0 = _bus.getLocale ? _bus.getLocale() : "en";
      if (ws0 && bar._cdFastKey === ws0 + "|" + loc0) return;
    }
    const meta = readComposerWorkspaceMeta(card);
    if (!meta) {
      if (bar) bar.remove();
      return;
    }
    const loc1 = _bus.getLocale ? _bus.getLocale() : "en";
    const key = `${meta.wsName}|${meta.hostLabel}`;
    if (!bar) {
      bar = document.createElement("div");
      bar.className = "cd-comp-env-bar";
      bar.setAttribute("data-cd-comp-env", "1");
      bar.setAttribute("data-ag-no-i18n", "1");
      const wsBtn = document.createElement("button");
      wsBtn.type = "button";
      wsBtn.className = "cd-comp-env-btn cd-comp-env-ws";
      wsBtn.setAttribute("aria-haspopup", "menu");
      wsBtn.setAttribute("aria-expanded", "false");
      wsBtn.innerHTML = `${ENV_FOLDER_SVG}<span class="cd-comp-env-txt"></span>`;
      wsBtn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        openEnvMenu(wsBtn, card);
      });
      const hostItem = document.createElement("span");
      hostItem.className = "cd-comp-env-item cd-comp-env-host";
      hostItem.innerHTML = `${ENV_HOST_SVG}<span class="cd-comp-env-txt"></span>`;
      bar.appendChild(wsBtn);
      bar.appendChild(hostItem);
      card.appendChild(bar);
    }
    bar._cdFastKey = meta.wsName + "|" + loc1;
    if (bar._cdEnvKey !== key) {
      bar._cdEnvKey = key;
      const wsSpan = bar.querySelector(".cd-comp-env-ws .cd-comp-env-txt");
      const wsBtn = bar.querySelector(".cd-comp-env-ws");
      const hostSpan = bar.querySelector(".cd-comp-env-host .cd-comp-env-txt");
      if (wsSpan) wsSpan.textContent = meta.wsName;
      if (wsBtn) wsBtn.setAttribute("title", meta.wsName);
      if (hostSpan) hostSpan.textContent = meta.hostLabel;
    }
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

    const isStaleDraftTrackerFn = (fn) => {
      if (typeof fn !== "function" || fn._cdLexDraftGen === _bus.gen) return false;
      try {
        return Function.prototype.toString.call(fn).includes("scheduleUserComposerMutation");
      } catch {
        return false;
      }
    };

    const wrapFn = (fn) => {
      if (typeof fn !== "function") return fn;
      if (wrapToOrig.has(fn)) return fn;
      const baseFn = typeof fn._cdOrigFn === "function" ? fn._cdOrigFn : fn;
      if (origToWrap.has(baseFn)) return origToWrap.get(baseFn);
      let src = "";
      try {
        src = Function.prototype.toString.call(baseFn);
      } catch {
        return baseFn;
      }
      let wrapped = baseFn;
      if (src.includes("input-draft-sync")) {
        let timer = 0;
        let pendingArg = null;
        let prevLen = 0;
        const flush = () => {
          if (!timer) return;
          window.clearTimeout(timer);
          timer = 0;
          const a = pendingArg;
          pendingArg = null;
          if (a) {
            try {
              baseFn(a);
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
          const shrank = len < prevLen;
          prevLen = len;
          if (shrank || len < 2400) return baseFn(arg);
          pendingArg = arg;
          timer = window.setTimeout(flush, 700);
        };
      } else if (src.includes("history-merge")) {
        wrapped = (arg) => {
          if (isSelOnlyUpdate(arg) && (state.lexEl.textContent || "").length >= 400) return;
          return baseFn(arg);
        };
      } else if (src.includes("wBd(") || SIMPLE_REC_RE.test(src)) {
        let timer = 0;
        let pendingArg = null;
        let prevLen = 0;
        const flushRec = () => {
          if (!timer) return;
          window.clearTimeout(timer);
          timer = 0;
          const a = pendingArg;
          pendingArg = null;
          if (a) {
            try {
              baseFn(a);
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
          const shrank = len < prevLen;
          prevLen = len;
          const isAudioSync = !!(arg && arg.tags && typeof arg.tags.has === "function" && arg.tags.has("audio-streaming-sync"));
          if (shrank || len < 600 || isAudioSync || el.querySelector('[data-lexical-decorator="true"]')) return baseFn(arg);
          pendingArg = arg;
          timer = window.setTimeout(flushRec, 600);
        };
      }
      if (wrapped !== baseFn) {
        wrapped._cdOrigFn = baseFn;
        wrapped._cdWrapGen = _bus.gen;
        origToWrap.set(baseFn, wrapped);
        wrapToOrig.set(wrapped, baseFn);
      }
      return wrapped;
    };

    if (isMap) {
      const entries = Array.from(upd.entries());
      upd.clear();
      for (let i = 0; i < entries.length; i++) {
        if (isStaleDraftTrackerFn(entries[i][0])) continue;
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
        if (isStaleDraftTrackerFn(current[i])) continue;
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
    state.onFocusOut = () => {
      if (_bus.gen !== window.__cdPatchGen) return;
      flushAll();
    };
    state.onInputSync = () => {
      if (_bus.gen !== window.__cdPatchGen) return;
      const card = state.lexEl && state.lexEl.closest && state.lexEl.closest(".surface-composer-card");
      if (
        card &&
        (card.getAttribute("data-cd-has-paste-docs") === "1" ||
          card.getAttribute("data-cd-has-unrecognized-text") === "1" ||
          !card.querySelector('[data-testid="send-button"]'))
      ) {
        requestAnimationFrame(() => {
          if (_bus.gen !== window.__cdPatchGen) return;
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
      showMore: "Show more",
      showLess: "Show less",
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
      showMore: "展开",
      showLess: "收起",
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
      showMore: "展開",
      showLess: "收起",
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
      showMore: "もっと見る",
      showLess: "折りたたむ",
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
      showMore: "더보기",
      showLess: "접기",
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

  const STEP_PLAN_LABELS = {
    en: {
      running: "Status · {rem} remaining",
      remaining: "Status · {rem} remaining",
      complete: "Status · {total} completed",
      cta: "+ Add to chat",
      filled: "✓ Added",
      promptPrefix: "Continue unfinished step: "
    },
    "zh-CN": {
      running: "状态 · 剩余 {rem} 项",
      remaining: "状态 · 尚余 {rem} 项",
      complete: "状态 · 全部 {total} 项已完成",
      cta: "+ 填入对话框",
      filled: "✓ 已填入",
      promptPrefix: "继续完成未完成步骤："
    },
    "zh-TW": {
      running: "狀態 · 剩餘 {rem} 項",
      remaining: "狀態 · 尚餘 {rem} 項",
      complete: "狀態 · 全部 {total} 項已完成",
      cta: "+ 填入對話框",
      filled: "✓ 已填入",
      promptPrefix: "繼續完成未完成步驟："
    },
    ja: {
      running: "ステータス · 残り {rem} 件",
      remaining: "ステータス · 残り {rem} 件",
      complete: "ステータス · 全 {total} 件完了",
      cta: "+ チャットに追加",
      filled: "✓ 追加済み",
      promptPrefix: "未完了のステップを続行："
    },
    ko: {
      running: "상태 · {rem}개 남음",
      remaining: "상태 · {rem}개 남음",
      complete: "상태 · 전체 {total}개 완료",
      cta: "+ 채팅에 추가",
      filled: "✓ 추가됨",
      promptPrefix: "미완료 단계 계속 진행: "
    }
  };

  const getStepPlanCopy = () => STEP_PLAN_LABELS[getTxtLocale()] || STEP_PLAN_LABELS.en;

  const COMPACT_RECEIPT_LABELS = {
    en: { running: "Compacting context…", done: "Context compacted" },
    "zh-CN": { running: "正在压缩上下文…", done: "上下文已压缩" },
    "zh-TW": { running: "正在壓縮內容視窗…", done: "內容視窗已壓縮" },
    ja: { running: "コンテキストを圧縮中…", done: "コンテキストを圧縮しました" },
    ko: { running: "컨텍스트 압축 중…", done: "컨텍스트가 압축되었습니다" }
  };

  const getCompactReceiptCopy = () => COMPACT_RECEIPT_LABELS[getTxtLocale()] || COMPACT_RECEIPT_LABELS.en;

  const COMPACT_CHECK_SVG =
    '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.5 6.5 11.5 12.5 4.5"/></svg>';

  const INVALID_EMBED_LABELS = {
    en: { unavailable: "Inline preview unavailable", dismiss: "Dismiss" },
    "zh-CN": { unavailable: "内嵌预览未加载", dismiss: "关闭" },
    "zh-TW": { unavailable: "內嵌預覽未載入", dismiss: "關閉" },
    ja: { unavailable: "埋め込みプレビュー未読込", dismiss: "閉じる" },
    ko: { unavailable: "인라인 미리보기 로드 안 됨", dismiss: "닫기" }
  };

  const getInvalidEmbedCopy = () => INVALID_EMBED_LABELS[getTxtLocale()] || INVALID_EMBED_LABELS.en;

  const MEDIA_GALLERY_LABELS = {
    en: {
      prev: "Previous image (↑ / ← / Scroll up)",
      next: "Next image (↓ / → / Scroll down)",
      hint: "Scroll or press Arrow keys to switch · Ctrl+Scroll to zoom",
      copied: "Copied"
    },
    "zh-CN": {
      prev: "上一张（↑ / ← / 滚轮向上）",
      next: "下一张（↓ / → / 滚轮向下）",
      hint: "滚轮上下或方向键切图 · Ctrl+滚轮缩放",
      copied: "已复制"
    },
    "zh-TW": {
      prev: "上一張（↑ / ← / 滾輪向上）",
      next: "下一張（↓ / → / 滾輪向下）",
      hint: "滾輪上下或方向鍵切圖 · Ctrl+滾輪縮放",
      copied: "已複製"
    },
    ja: {
      prev: "前の画像 (↑ / ← / 上スクロール)",
      next: "次の画像 (↓ / → / 下スクロール)",
      hint: "ホイールまたは矢印キーで切替 · Ctrl+ホイールで拡大",
      copied: "コピー済み"
    },
    ko: {
      prev: "이전 이미지 (↑ / ← / 위로 스크롤)",
      next: "다음 이미지 (↓ / → / 아래로 스크롤)",
      hint: "휠 또는 방향키로 전환 · Ctrl+휠로 확대",
      copied: "복사됨"
    }
  };

  const getGalleryCopy = () => MEDIA_GALLERY_LABELS[getTxtLocale()] || MEDIA_GALLERY_LABELS.en;

  const INV_EMBED_SEL = 'div.p-2.border.border-red-500.text-red-500.rounded, [data-testid="agent-embed-fallback"]';
  const TRANSIENT_EMBED_SRC_RE =
    /(?:wrap[-_]?up|turn[-_]?next|turn[-_]?box|suggest|proposed|next[-_]?step|follow[-_]?up|card[-_]?[bc]|todo)/i;
  const INV_ERR_SUFFIX_RE =
    /\s*\((?:\[unknown\]|Failed to read|failed to stat|ENOENT|Error|Not found|Invalid)[\s\S]*\)\s*$/i;
  const INV_WIDGET_SVG =
    '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.2" y="2.6" width="11.6" height="10.8" rx="2.2"/><path d="M2.4 6h11.2"/><circle cx="4.6" cy="4.3" r="0.6" fill="currentColor" stroke="none"/><circle cx="6.6" cy="4.3" r="0.6" fill="currentColor" stroke="none"/></svg>';
  const INV_X_SVG =
    '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>';

  const setInvalidEmbedHidden = (el, hidden) => {
    if (!el || el.nodeType !== 1) return;
    if (hidden) {
      if (el.getAttribute("data-cd-invalid-embed-hidden") !== "1") {
        el.setAttribute("data-cd-invalid-embed-hidden", "1");
      }
      const p = el.parentElement;
      if (
        p &&
        (p.tagName === "P" || p.tagName === "DIV") &&
        !p.hasAttribute("data-testid") &&
        !p.hasAttribute("data-markdown-root") &&
        p.children.length === 1
      ) {
        p.setAttribute("data-cd-embed-wrap-hidden", "1");
      }
    } else {
      if (el.hasAttribute("data-cd-invalid-embed-hidden")) el.removeAttribute("data-cd-invalid-embed-hidden");
      const p = el.parentElement;
      if (p && p.hasAttribute("data-cd-embed-wrap-hidden")) p.removeAttribute("data-cd-embed-wrap-hidden");
    }
  };

  const syncInvalidEmbeds = (root) => {
    const scope = root && root.nodeType === 1 ? root : document;
    const list =
      scope.matches && scope.matches(INV_EMBED_SEL)
        ? [scope]
        : scope.querySelectorAll
          ? scope.querySelectorAll(INV_EMBED_SEL)
          : [];
    if (!list.length) return;
    const locale = getTxtLocale();
    const copy = getInvalidEmbedCopy();
    for (let i = 0; i < list.length; i++) {
      const el = list[i];
      const view = el.closest && el.closest('[data-testid="conversation-view"]');
      if (!view) continue;
      const isFallbackCard = el.getAttribute("data-testid") === "agent-embed-fallback";
      if (!el.hasAttribute("data-cd-invalid-embed")) {
        if (isFallbackCard) {
          const linkEl = el.querySelector("a[href]");
          const titleEl = el.querySelector(".font-medium");
          const rawHref = (linkEl && linkEl.getAttribute("href")) || (titleEl && titleEl.textContent) || "";
          const srcClean = String(rawHref || "").trim();
          const baseClean = srcClean.split(/[\\/]/).pop().split(/[?#]/)[0].trim() || "widget.html";
          el.setAttribute("data-cd-inv-src", srcClean);
          el.setAttribute("data-cd-inv-base", baseClean);
          el.setAttribute("data-cd-invalid-embed", "1");
        } else {
          const origText = String(el.textContent || "").trim();
          const isMdCard = !!(el.classList && el.classList.contains("md-block-card"));
          const hasEmbedPrefix = /^Invalid embed:/i.test(origText);
          if (!hasEmbedPrefix && !(isMdCard && /(?:file:\/\/|\.html?\b)/i.test(origText))) {
            el.setAttribute("data-cd-invalid-embed", "pass");
            continue;
          }
          const rawDetail = hasEmbedPrefix
            ? origText.replace(/^Invalid embed:\s*/i, "").trim()
            : origText.replace(/^[^:：]{2,28}[:：]\s*/, "").trim();
          const srcPart = rawDetail.replace(INV_ERR_SUFFIX_RE, "").trim() || rawDetail;
          const baseName = srcPart.split(/[\\/]/).pop().split(/[?#]/)[0].trim() || "widget.html";
          el.setAttribute("data-cd-orig-inv-text", origText);
          el.setAttribute("data-cd-inv-src", srcPart);
          el.setAttribute("data-cd-inv-base", baseName);
          el.setAttribute("data-cd-invalid-embed", "1");
        }
      } else if (el.getAttribute("data-cd-invalid-embed") !== "1") {
        continue;
      }
      const srcPart = el.getAttribute("data-cd-inv-src") || "";
      const baseName = el.getAttribute("data-cd-inv-base") || "widget.html";
      const cid = getCascadeScopeId(view);
      const invKey = cid + "|inv|" + srcPart;
      const shouldHide =
        !srcPart ||
        TRANSIENT_EMBED_SRC_RE.test(srcPart) ||
        hasHandledKey(invKey) ||
        getFollowingUserTurns(view, el).length > 0;
      if (shouldHide) {
        setInvalidEmbedHidden(el, true);
        continue;
      }
      setInvalidEmbedHidden(el, false);
      if (el.getAttribute("data-cd-inv-lang") !== locale || !el.querySelector(".cd-inv-lbl")) {
        el.setAttribute("data-cd-inv-lang", locale);
        el.innerHTML =
          '<span class="cd-inv-ico">' +
          INV_WIDGET_SVG +
          "</span>" +
          '<span class="cd-inv-lbl">' +
          escHtml(copy.unavailable) +
          "</span>" +
          '<code class="cd-inv-file">' +
          escHtml(baseName) +
          "</code>" +
          '<button type="button" class="cd-inv-x" aria-label="' +
          escHtml(copy.dismiss) +
          '">' +
          INV_X_SVG +
          "</button>";
        const xBtn = el.querySelector(".cd-inv-x");
        if (xBtn) {
          xBtn.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            recordHandledKey(invKey);
            setInvalidEmbedHidden(el, true);
          });
        }
      }
    }
  };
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

  const CHAR_CODE_FN_RE = /^\(?([A-Za-z0-9_$]+)\)?\s*=>\s*\1\.charCodeAt\(0\)$/;
  const charCodeFnCache = new WeakMap();
  const isCharCodeAt0Fn = (fn) => {
    const hit = charCodeFnCache.get(fn);
    if (hit !== undefined) return hit;
    let ok = false;
    try {
      ok = CHAR_CODE_FN_RE.test(Function.prototype.toString.call(fn).trim());
    } catch {}
    charCodeFnCache.set(fn, ok);
    return ok;
  };
  const origUint8From =
    typeof Uint8Array !== "undefined" && typeof Uint8Array.from === "function"
      ? typeof Uint8Array.from._cdOrigFrom === "function"
        ? Uint8Array.from._cdOrigFrom
        : Uint8Array.from
      : null;
  let patchedUint8From = null;
  if (origUint8From) {
    patchedUint8From = function (source, mapFn, thisArg) {
      if (
        this === Uint8Array &&
        typeof source === "string" &&
        source.length >= 4096 &&
        typeof mapFn === "function" &&
        thisArg === undefined &&
        isCharCodeAt0Fn(mapFn)
      ) {
        const n = source.length;
        const out = new Uint8Array(n);
        for (let i = 0; i < n; i++) {
          const c = source.charCodeAt(i);
          if ((c & 0xf800) === 0xd800) return origUint8From.call(this, source, mapFn, thisArg);
          out[i] = c;
        }
        return out;
      }
      return origUint8From.apply(this, arguments);
    };
    patchedUint8From._cdOrigFrom = origUint8From;
    try {
      Uint8Array.from = patchedUint8From;
    } catch {}
  }

  const pastedDocsByScope = new Map();
  const fallbackCardIds = new WeakMap();
  let nextPasteDocSeq = 1;
  let internalBypassPaste = false;
  let activePreviewModal = null;

  const getComposerScopeKey = (card) => {
    if (
      (document.body && document.body.getAttribute("data-cd-page") === "home") ||
      !!document.querySelector('[data-testid="home-greeting"]')
    ) {
      return "home";
    }
    const view = card && card.closest && card.closest('[data-testid="conversation-view"]');
    if (view) {
      const cid = (view.getAttribute("data-cascade-id") || "").trim();
      if (cid) return "conv:" + cid;
    }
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

  const makeLexicalParagraphObj = (line) => ({
    children: line
      ? [
          {
            detail: 0,
            format: 0,
            mode: "normal",
            style: "",
            text: line,
            type: "text",
            version: 1
          }
        ]
      : [],
    direction: "ltr",
    format: "",
    indent: 0,
    textFormat: 0,
    textStyle: "paragraph",
    type: "paragraph",
    version: 1
  });

  const buildLexicalParagraphObjs = (rawText) => {
    const lines = String(rawText == null ? "" : rawText).replace(/\r\n?/g, "\n").split("\n");
    if (!lines.length) return [makeLexicalParagraphObj("")];
    const out = [];
    for (let i = 0; i < lines.length; i++) out.push(makeLexicalParagraphObj(lines[i]));
    return out;
  };

  const buildLexicalRootObj = (paragraphs) => ({
    root: {
      children: paragraphs && paragraphs.length ? paragraphs : [makeLexicalParagraphObj("")],
      direction: "ltr",
      format: "",
      indent: 0,
      type: "root",
      version: 1
    }
  });

  const hasSerializedContent = (rootChildren) => {
    if (!Array.isArray(rootChildren)) return false;
    for (let i = 0; i < rootChildren.length; i++) {
      const p = rootChildren[i];
      const ch = p && p.children;
      if (Array.isArray(ch) && ch.length > 0) {
        for (let j = 0; j < ch.length; j++) {
          const n = ch[j];
          if (!n) continue;
          if (n.type !== "text" || (typeof n.text === "string" && n.text.length > 0)) return true;
        }
      }
    }
    return false;
  };

  const applyTextViaLexicalState = (ed, textVal, mode) => {
    if (!ed || typeof ed.parseEditorState !== "function" || typeof ed.setEditorState !== "function") {
      return false;
    }
    try {
      const curSt = typeof ed.getEditorState === "function" ? ed.getEditorState() : ed._editorState;
      if (curSt && typeof curSt.isEmpty === "function" && curSt.isEmpty()) {
        const seed = ed.parseEditorState(JSON.stringify(buildLexicalRootObj([makeLexicalParagraphObj("")])));
        ed.setEditorState(seed);
      }
      const added = buildLexicalParagraphObjs(textVal);
      let nextObj = null;
      if (mode !== "replace") {
        const latestSt = typeof ed.getEditorState === "function" ? ed.getEditorState() : ed._editorState;
        const curJson = latestSt && typeof latestSt.toJSON === "function" ? latestSt.toJSON() : null;
        const curChildren = curJson && curJson.root && Array.isArray(curJson.root.children) ? curJson.root.children : null;
        if (curChildren && hasSerializedContent(curChildren)) {
          curJson.root.children = mode === "prepend" ? added.concat(curChildren) : curChildren.concat(added);
          nextObj = curJson;
        }
      }
      if (!nextObj) nextObj = buildLexicalRootObj(added);
      const parsed = ed.parseEditorState(JSON.stringify(nextObj));
      ed.setEditorState(parsed);
      return true;
    } catch {
      return false;
    }
  };

  const insertPlainTextIntoLexical = (lexEl, textToInsert, prepend) => {
    const ed = lexEl && lexEl.__lexicalEditor;
    if (applyTextViaLexicalState(ed, textToInsert, prepend ? "prepend" : "append")) {
      return true;
    }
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
      const sendBtnNow = card.querySelector('[data-testid="send-button"]');
      const isBusyNow = !!card.querySelector('[data-testid="send-button-loading"], [data-testid="send-button-pending"]');
      const rawLexTxt =
        lexEl && (!sendBtnNow || card.hasAttribute("data-cd-has-unrecognized-text") || sendBtnNow.getAttribute("data-cd-paste-ready") === "1")
          ? String(lexEl.textContent || "").replace(/\u200B/g, "").trim()
          : "";
      const needOrphanSend = !sendBtnNow && !isBusyNow && rawLexTxt.length > 0;
      if (needOrphanSend && actionsWrap) {
        if (card.getAttribute("data-cd-has-unrecognized-text") !== "1") {
          card.setAttribute("data-cd-has-unrecognized-text", "1");
        }
        const cancelBtn0 = actionsWrap.querySelector('[data-testid="input-cancel-button"], button[data-tooltip-id="input-send-button-cancel-tooltip"]');
        const voiceBtn0 = actionsWrap.querySelector('[data-testid="voice-start-button"]');
        const livePill0 = voiceBtn0 && voiceBtn0.closest ? voiceBtn0.closest('[data-testid="voice-live-pill"]') : null;
        const voiceAnchor0 = livePill0 || voiceBtn0;
        const voiceSlot0 =
          voiceAnchor0 && voiceAnchor0.parentElement && voiceAnchor0.parentElement !== actionsWrap && voiceAnchor0.parentElement.tagName === "SPAN"
            ? voiceAnchor0.parentElement
            : livePill0;
        if (voiceSlot0 && voiceSlot0.getAttribute("data-cd-voice-slot") !== "1") {
          voiceSlot0.setAttribute("data-cd-voice-slot", "1");
        }
        let qBtn0 = actionsWrap.querySelector(".cd-paste-queue-send-btn");
        const refNode0 = cancelBtn0 || voiceSlot0 || voiceBtn0;
        const hostBox0 = (refNode0 && refNode0.parentElement) || actionsWrap;
        if (!qBtn0) {
          qBtn0 = document.createElement("button");
          qBtn0.type = "button";
          qBtn0.className = "cd-paste-queue-send-btn";
          qBtn0.setAttribute("aria-label", "Send message");
          qBtn0.setAttribute("data-ag-plugin-ui", "1");
          qBtn0.setAttribute("data-cd-paste-qsend", "1");
          qBtn0.innerHTML = TXT_SVG_SEND;
        }
        if (cancelBtn0 && cancelBtn0.parentElement === hostBox0) {
          if (qBtn0.nextSibling !== cancelBtn0) hostBox0.insertBefore(qBtn0, cancelBtn0);
        } else if (qBtn0.parentElement !== hostBox0) {
          hostBox0.appendChild(qBtn0);
        }
        return;
      }
      if (card.hasAttribute("data-cd-has-unrecognized-text")) {
        card.removeAttribute("data-cd-has-unrecognized-text");
      }
      const qBtn = actionsWrap && actionsWrap.querySelector(".cd-paste-queue-send-btn");
      if (qBtn) qBtn.remove();
      const sendBtn = card.querySelector('[data-testid="send-button"][data-cd-paste-ready="1"]');
      if (sendBtn) {
        sendBtn.removeAttribute("data-cd-paste-ready");
        const editorEmpty = !rawLexTxt;
        const hasNativeAtt = !!card.querySelector('[data-testid="input-attachment"]');
        if (editorEmpty && !hasNativeAtt) sendBtn.disabled = true;
      }
      return;
    }

    if (card.hasAttribute("data-cd-has-unrecognized-text")) {
      card.removeAttribute("data-cd-has-unrecognized-text");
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
      const cancelBtn = actionsWrap.querySelector('[data-testid="input-cancel-button"], button[data-tooltip-id="input-send-button-cancel-tooltip"]');
      const voiceBtn = actionsWrap.querySelector('[data-testid="voice-start-button"]');
      const livePill = voiceBtn && voiceBtn.closest ? voiceBtn.closest('[data-testid="voice-live-pill"]') : null;
      const voiceAnchor = livePill || voiceBtn;
      const voiceSlot =
        voiceAnchor && voiceAnchor.parentElement && voiceAnchor.parentElement !== actionsWrap && voiceAnchor.parentElement.tagName === "SPAN"
          ? voiceAnchor.parentElement
          : livePill;
      if (voiceSlot && voiceSlot.getAttribute("data-cd-voice-slot") !== "1") {
        voiceSlot.setAttribute("data-cd-voice-slot", "1");
      }
      let qBtn = actionsWrap.querySelector(".cd-paste-queue-send-btn");
      if (!sendBtn && !isBusy) {
        const refNode = cancelBtn || voiceSlot || voiceBtn;
        const hostBox = (refNode && refNode.parentElement) || actionsWrap;
        if (!qBtn) {
          qBtn = document.createElement("button");
          qBtn.type = "button";
          qBtn.className = "cd-paste-queue-send-btn";
          qBtn.setAttribute("aria-label", "Send message");
          qBtn.setAttribute("data-ag-plugin-ui", "1");
          qBtn.setAttribute("data-cd-paste-qsend", "1");
          qBtn.innerHTML = TXT_SVG_SEND;
        }
        if (cancelBtn && cancelBtn.parentElement === hostBox) {
          if (qBtn.nextSibling !== cancelBtn) hostBox.insertBefore(qBtn, cancelBtn);
        } else if (qBtn.parentElement !== hostBox) {
          hostBox.appendChild(qBtn);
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
    if (_bus.markSendIntent) _bus.markSendIntent(card.closest('[data-testid="conversation-view"]'));
    pastedDocsByScope.delete(key);
    closePastePreview();
    syncPasteDocStrip(card, lexEl);
    card.setAttribute("data-cd-paste-committing", "1");
    if (card._cdCommitTimer) window.clearTimeout(card._cdCommitTimer);
    card._cdCommitTimer = window.setTimeout(() => {
      card._cdCommitTimer = 0;
      if (card.isConnected) card.removeAttribute("data-cd-paste-committing");
    }, 180);
    const ok = insertPlainTextIntoLexical(lexEl, mergedText, true);
    flushAllPatchedEditors();
    return ok;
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
    if (dt.types && Array.prototype.indexOf.call(dt.types, "text/plain") === -1) return;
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
      if (!card || !lexEl) return;
      const hasDocs = getScopeDocs(card).length > 0;
      const existingTxt = String(lexEl.textContent || "").replace(/\u200B/g, "").trim();
      if (!hasDocs && !existingTxt) return;
      if (_bus.markSendIntent) _bus.markSendIntent(card.closest('[data-testid="conversation-view"]'));
      if (hasDocs) {
        commitPastedDocsToEditor(card, lexEl);
      } else {
        fillPlainTextIntoLexical(lexEl, existingTxt, true);
        flushAllPatchedEditors();
      }
      lexEl.focus();
      const fireNativeOrEnter = (triesLeft) => {
        const liveSend = card.querySelector('[data-testid="send-button"]:not(:disabled):not([aria-disabled="true"])');
        if (liveSend) {
          liveSend.click();
          return;
        }
        if (triesLeft > 0) {
          window.setTimeout(() => fireNativeOrEnter(triesLeft - 1), 16);
          return;
        }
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
      };
      window.setTimeout(() => fireNativeOrEnter(3), 0);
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
  const UM_FOLD_THRESHOLD_PX = 300;
  const BLOCK_TAG_RE = /^(?:P|DIV|LI|UL|OL|PRE|BLOCKQUOTE|H[1-6]|TR|HR|SECTION|ARTICLE)$/;

  const extractBlockAwareText = (el) => {
    if (!el) return "";
    if (!el.firstElementChild) return el.textContent || "";
    const parts = [];
    let hasTrailingNl = true;
    const walk = (node) => {
      const nt = node.nodeType;
      if (nt === 3) {
        const v = node.nodeValue;
        if (v) {
          parts.push(v);
          hasTrailingNl = v.charCodeAt(v.length - 1) === 10;
        }
        return;
      }
      if (nt !== 1) return;
      if (node.hasAttribute("data-ag-plugin-ui")) return;
      const tag = node.tagName;
      if (tag === "BR") {
        parts.push("\n");
        hasTrailingNl = true;
        return;
      }
      const isBlk = BLOCK_TAG_RE.test(tag);
      if (isBlk && !hasTrailingNl && parts.length > 0) {
        parts.push("\n");
        hasTrailingNl = true;
      }
      for (let c = node.firstChild; c; c = c.nextSibling) walk(c);
      if (isBlk && !hasTrailingNl) {
        parts.push("\n");
        hasTrailingNl = true;
      }
    };
    walk(el);
    let out = parts.join("");
    if (out.endsWith("\n") && !(el.textContent || "").endsWith("\n")) {
      out = out.slice(0, -1);
    }
    return out;
  };

  const clearUmFoldState = (host) => {
    if (!host) return;
    if (host.hasAttribute("data-cd-um-host")) host.removeAttribute("data-cd-um-host");
    if (host.hasAttribute("data-cd-um-folded")) host.removeAttribute("data-cd-um-folded");
    const oldBtn = host.querySelector(":scope > .cd-um-fold-btn");
    if (oldBtn) oldBtn.remove();
  };

  const formatTxtMeta = (copy, lines, sizeStr) =>
    copy.meta.replace("{lines}", lines.toLocaleString()).replace("{size}", sizeStr);

  const upgradeLargeUserMessages = (root, txtOnlyArg) => {
    const txtOnly = !!txtOnlyArg;
    const scope = root || document;
    const isSelfContent =
      scope.nodeType === 1 && scope.getAttribute && scope.getAttribute("data-testid") === "user-message-content";
    const inView =
      scope.nodeType === 1 &&
      ((scope.matches && scope.matches('[data-testid="conversation-view"]')) ||
        (scope.closest && !!scope.closest('[data-testid="conversation-view"]')));
    const nodes = isSelfContent
      ? [scope]
      : scope.querySelectorAll(
          inView ? '[data-testid="user-message-content"]' : '[data-testid="conversation-view"] [data-testid="user-message-content"]'
        );
    if (!nodes.length) return;
    const copy = getTxtCopy();
    const scopeW = txtOnly
      ? 0
      : (scope.nodeType === 1 && scope.offsetWidth) ||
        (document.documentElement && document.documentElement.clientWidth) ||
        0;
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
        (!prevSig.upgraded || host.querySelector(":scope > .cd-txt-doc-card")) &&
        (!prevSig.folded || host.querySelector(":scope > .cd-um-fold-btn")) &&
        (!prevSig.mayOverflow || scopeW <= 0 || Math.abs((prevSig.w || 0) - scopeW) < 24)
      ) {
        continue;
      }
      const raw = extractBlockAwareText(contentEl);
      const charLen = raw.length;
      if (charLen > 0 && charLen < 96) {
        const mentions = contentEl.querySelectorAll(".context-scope-mention");
        const isSolePill = mentions.length === 1 && raw.trim() === (mentions[0].textContent || "").trim();
        if (isSolePill) {
          if (contentEl.getAttribute("data-cd-sole-pill") !== "1") contentEl.setAttribute("data-cd-sole-pill", "1");
        } else if (contentEl.hasAttribute("data-cd-sole-pill")) {
          contentEl.removeAttribute("data-cd-sole-pill");
        }
      } else if (contentEl.hasAttribute("data-cd-sole-pill")) {
        contentEl.removeAttribute("data-cd-sole-pill");
      }
      const lines = charLen > 80 || contentEl.firstElementChild ? countLinesFast(raw) : 1;
      const shouldUpgrade = charLen >= TXT_CHAR_THRESHOLD || lines >= TXT_LINE_THRESHOLD;
      if (!shouldUpgrade) {
        const mayOverflow = charLen >= 150 || lines >= 7;
        if (!mayOverflow) {
          clearUmFoldState(host);
          seenTxtContents.set(contentEl, { fc, lc, cnt, fLen, lLen, upgraded: false, folded: false, mayOverflow: false, w: 0 });
          continue;
        }
        if (txtOnly) continue;
        const cw = contentEl.offsetWidth;
        if (cw <= 0) continue;
        const wasFolded = host.getAttribute("data-cd-um-folded") === "1";
        if (wasFolded) host.setAttribute("data-cd-um-folded", "0");
        const sh = contentEl.scrollHeight;
        if (wasFolded) host.setAttribute("data-cd-um-folded", "1");
        if (sh <= UM_FOLD_THRESHOLD_PX) {
          clearUmFoldState(host);
          seenTxtContents.set(contentEl, { fc, lc, cnt, fLen, lLen, upgraded: false, folded: false, mayOverflow: true, w: scopeW });
          continue;
        }
        if (host.getAttribute("data-cd-um-host") !== "1") host.setAttribute("data-cd-um-host", "1");
        if (!host.hasAttribute("data-cd-um-folded")) host.setAttribute("data-cd-um-folded", "1");
        const isFolded = host.getAttribute("data-cd-um-folded") !== "0";
        let fBtn = host.querySelector(":scope > .cd-um-fold-btn");
        if (!fBtn) {
          fBtn = document.createElement("button");
          fBtn.type = "button";
          fBtn.className = "cd-um-fold-btn";
          fBtn.setAttribute("data-testid", "user-message-show-more");
          fBtn.setAttribute("data-ag-plugin-ui", "1");
          fBtn.setAttribute("data-ag-no-i18n", "1");
          host.appendChild(fBtn);
        }
        fBtn.setAttribute("aria-expanded", isFolded ? "false" : "true");
        fBtn.textContent = isFolded ? copy.showMore : copy.showLess;
        seenTxtContents.set(contentEl, { fc, lc, cnt, fLen, lLen, upgraded: false, folded: true, mayOverflow: true, w: scopeW });
        continue;
      }
      clearUmFoldState(host);
      seenTxtContents.set(contentEl, { fc, lc, cnt, fLen, lLen, upgraded: true, folded: false, mayOverflow: false, w: 0 });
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
      const raw = contentEl ? extractBlockAwareText(contentEl) : "";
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
    document.querySelectorAll(".cd-um-fold-btn").forEach((fBtn) => {
      const host = fBtn.parentElement;
      const isFolded = !host || host.getAttribute("data-cd-um-folded") !== "0";
      fBtn.setAttribute("aria-expanded", isFolded ? "false" : "true");
      fBtn.textContent = isFolded ? copy.showMore : copy.showLess;
    });
    document.querySelectorAll('.surface-composer-card[data-cd-comp-card="1"]').forEach((card) => syncPasteDocStrip(card));
    syncStepPlans(document);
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
    const foldBtn = ev.target && ev.target.closest && ev.target.closest(".cd-um-fold-btn");
    if (foldBtn) {
      const host = foldBtn.parentElement;
      if (!host) return;
      ev.preventDefault();
      ev.stopPropagation();
      const copy = getTxtCopy();
      const nextFolded = host.getAttribute("data-cd-um-folded") === "0" ? "1" : "0";
      host.setAttribute("data-cd-um-folded", nextFolded);
      const isFolded = nextFolded === "1";
      foldBtn.setAttribute("aria-expanded", isFolded ? "false" : "true");
      foldBtn.textContent = isFolded ? copy.showMore : copy.showLess;
      if (isFolded) {
        const rect = host.getBoundingClientRect();
        if (rect.top < 56 && typeof host.scrollIntoView === "function") {
          host.scrollIntoView({ block: "nearest" });
        }
      }
      return;
    }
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
    const raw = extractBlockAwareText(contentEl);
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
  const placeCaretAtLexicalEnd = (lexEl) => {
    try {
      lexEl.focus({ preventScroll: true });
      const sel = window.getSelection && window.getSelection();
      if (sel) {
        sel.selectAllChildren(lexEl);
        sel.collapseToEnd();
      }
    } catch {}
  };

  const mutateLexicalViaUpdate = (ed, rawText) => {
    if (!ed || typeof ed.update !== "function" || !ed._nodes || typeof ed._nodes.get !== "function") {
      return false;
    }
    const pEntry = ed._nodes.get("paragraph");
    const tEntry = ed._nodes.get("text");
    if (!pEntry || !pEntry.klass || !tEntry || !tEntry.klass) return false;
    let ok = false;
    try {
      ed.update(
        () => {
          const st = ed._pendingEditorState || ed._editorState;
          const root = st && st._nodeMap && st._nodeMap.get("root");
          const wRoot = root && typeof root.getWritable === "function" ? root.getWritable() : root;
          if (!wRoot || typeof wRoot.clear !== "function") return;
          wRoot.clear();
          const lines = rawText ? String(rawText).split("\n") : [""];
          for (let i = 0; i < lines.length; i++) {
            const pNode = new pEntry.klass();
            if (lines[i]) pNode.append(new tEntry.klass(lines[i]));
            wRoot.append(pNode);
          }
          if (typeof wRoot.selectEnd === "function") {
            try {
              wRoot.selectEnd();
            } catch {}
          }
          ok = true;
        },
        { discrete: true }
      );
    } catch {}
    if (ok) flushAllPatchedEditors();
    return ok;
  };

  const fillPlainTextIntoLexical = (lexEl, textToFill, replaceExisting) => {
    const cleanText = String(textToFill == null ? "" : textToFill).replace(/\r\n/g, "\n").trim();
    if (!cleanText || !lexEl) return false;
    if (!replaceExisting) {
      const okAppend = insertPlainTextIntoLexical(lexEl, cleanText, false);
      if (okAppend) placeCaretAtLexicalEnd(lexEl);
      return okAppend;
    }
    const ed = lexEl.__lexicalEditor;
    if (mutateLexicalViaUpdate(ed, cleanText)) {
      placeCaretAtLexicalEnd(lexEl);
      return true;
    }
    if (applyTextViaLexicalState(ed, cleanText, "replace")) {
      placeCaretAtLexicalEnd(lexEl);
      return true;
    }
    try {
      lexEl.focus({ preventScroll: true });
      const sel = window.getSelection && window.getSelection();
      if (sel) {
        const rng = document.createRange();
        rng.selectNodeContents(lexEl);
        sel.removeAllRanges();
        sel.addRange(rng);
      }
    } catch {}
    if (ed && ed._commands instanceof Map) {
      for (const [cmd] of ed._commands.entries()) {
        if (cmd && cmd.type === "CONTROLLED_TEXT_INSERTION_COMMAND") {
          try {
            ed.dispatchCommand(cmd, cleanText);
            placeCaretAtLexicalEnd(lexEl);
            return true;
          } catch {}
        }
      }
    }
    const headProbe = cleanText.split("\n")[0].slice(0, 24);
    try {
      if (
        document.execCommand &&
        document.execCommand("insertText", false, cleanText) &&
        (lexEl.textContent || "").indexOf(headProbe) !== -1
      ) {
        placeCaretAtLexicalEnd(lexEl);
        return true;
      }
    } catch {}
    internalBypassPaste = true;
    try {
      const dt = new DataTransfer();
      dt.setData("text/plain", cleanText);
      const pasted = !lexEl.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
      if (!pasted || (lexEl.textContent || "").indexOf(headProbe) === -1) {
        lexEl.textContent = cleanText;
        lexEl.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertFromPaste", data: cleanText }));
      }
      placeCaretAtLexicalEnd(lexEl);
      return true;
    } catch {} finally {
      internalBypassPaste = false;
    }
    return false;
  };

  const findEmbedFrameBySig = (sig) => {
    if (typeof sig !== "string" || !/^h[0-9a-f]{8}$/.test(sig)) return null;
    const allFrames = document.querySelectorAll(
      '.cd-turn-tail-iframe, [data-testid="agent-embed-iframe"], [data-testid="artifact-dynamic-ui-iframe"], [data-testid="agent-embed"] iframe'
    );
    for (let i = 0; i < allFrames.length; i++) {
      const cand = allFrames[i];
      if (cand._cdStableId === sig) return cand;
      let candRaw = "";
      try {
        candRaw = cand.srcdoc || cand.getAttribute("srcdoc") || "";
      } catch {}
      if (candRaw && getEmbedSigHash(getCascadeScopeId(cand), candRaw) === sig) {
        return cand;
      }
    }
    return null;
  };

  const resolveEmbedFrame = (srcWin, fallbackSig) => {
    if (!srcWin || srcWin === window) return findEmbedFrameBySig(fallbackSig);
    const cached = knownEmbedFramesByWin.get(srcWin);
    if (cached) return cached;
    let parentWin = null;
    try {
      parentWin = srcWin.parent;
    } catch {}
    if (parentWin && parentWin !== window) {
      const cachedParent = knownEmbedFramesByWin.get(parentWin);
      if (cachedParent) return cachedParent;
    }
    const frames = document.querySelectorAll(
      '.cd-turn-tail-iframe, [data-testid="agent-embed-iframe"], [data-testid="artifact-dynamic-ui-iframe"], [data-testid="agent-embed"] iframe, [data-testid="conversation-view"] iframe, [data-testid*="artifact"] iframe'
    );
    for (let i = 0; i < frames.length; i++) {
      const cw = frames[i].contentWindow;
      if (cw && (cw === srcWin || (parentWin && parentWin !== window && cw === parentWin))) {
        registerEmbedFrame(frames[i], frames[i]._cdOrigEmbed || (frames[i].closest && frames[i].closest('[data-testid="agent-embed"]')));
        return frames[i];
      }
    }
    const bySig = findEmbedFrameBySig(fallbackSig);
    if (bySig) {
      registerEmbedFrame(bySig, bySig._cdOrigEmbed || (bySig.closest && bySig.closest('[data-testid="agent-embed"]')));
      return bySig;
    }
    return null;
  };

  const resolveHostViewForEmbed = (frameEl) => {
    if (!frameEl) return null;
    return (
      (frameEl.closest && frameEl.closest('[data-testid="conversation-view"]')) ||
      (frameEl._cdOrigEmbed && frameEl._cdOrigEmbed.closest && frameEl._cdOrigEmbed.closest('[data-testid="conversation-view"]')) ||
      (frameEl._cdHostView && frameEl._cdHostView.isConnected ? frameEl._cdHostView : null)
    );
  };

  const resolveTargetLexicalForEmbed = (frameEl) => {
    const view = resolveHostViewForEmbed(frameEl);
    if (view) {
      const localLex = view.querySelector('.surface-composer-card [data-lexical-editor="true"], [data-lexical-editor="true"]');
      if (localLex) return localLex;
    }
    const allLex = document.querySelectorAll('.surface-composer-card [data-lexical-editor="true"], [data-lexical-editor="true"]');
    for (let i = 0; i < allLex.length; i++) {
      const r = allLex[i].getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return allLex[i];
    }
    return allLex[0] || null;
  };

  const extractLexicalNodeText = (node) => {
    if (!node || typeof node !== "object") return "";
    if (node.type === "linebreak") return "\n";
    if (node.type === "tab") return "\t";
    if (typeof node.text === "string") return node.text;
    if (Array.isArray(node.children)) {
      let buf = "";
      for (let i = 0; i < node.children.length; i++) {
        buf += extractLexicalNodeText(node.children[i]);
      }
      return buf;
    }
    return "";
  };

  const readLexicalPlainText = (lexEl) => {
    if (!lexEl) return "";
    const ed = lexEl.__lexicalEditor;
    if (ed) {
      try {
        const st = typeof ed.getEditorState === "function" ? ed.getEditorState() : ed._editorState;
        const json = st && typeof st.toJSON === "function" ? st.toJSON() : null;
        const rootCh = json && json.root && json.root.children;
        if (Array.isArray(rootCh) && rootCh.length > 0) {
          const lines = [];
          for (let i = 0; i < rootCh.length; i++) {
            lines.push(extractLexicalNodeText(rootCh[i]));
          }
          return lines
            .join("\n")
            .replace(/\u200B/g, "")
            .replace(/\r\n/g, "\n")
            .trim();
        }
      } catch {}
    }
    return String(extractBlockAwareText(lexEl) || lexEl.textContent || "")
      .replace(/\u200B/g, "")
      .replace(/\r\n/g, "\n")
      .trim();
  };

  const clearLexicalComposer = (lexEl) => {
    if (!lexEl) return false;
    const ed = lexEl.__lexicalEditor;
    if (mutateLexicalViaUpdate(ed, "")) {
      const card = lexEl.closest && lexEl.closest(".surface-composer-card");
      if (card) syncPasteDocStrip(card, lexEl);
      return true;
    }
    if (ed && typeof ed.parseEditorState === "function" && typeof ed.setEditorState === "function") {
      try {
        const emptyParsed = ed.parseEditorState(JSON.stringify(buildLexicalRootObj([makeLexicalParagraphObj("")])));
        ed.setEditorState(emptyParsed);
        flushAllPatchedEditors();
        const card = lexEl.closest && lexEl.closest(".surface-composer-card");
        if (card) syncPasteDocStrip(card, lexEl);
        return true;
      } catch {}
    }
    try {
      lexEl.textContent = "";
      lexEl.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "deleteContentBackward", data: "" }));
      const card = lexEl.closest && lexEl.closest(".surface-composer-card");
      if (card) syncPasteDocStrip(card, lexEl);
      return true;
    } catch {}
    return false;
  };

  const removeSubstringClean = (haystack, needle) => {
    if (!haystack || !needle) return haystack || "";
    const pos = haystack.indexOf(needle);
    if (pos === -1) return haystack;
    const before = haystack.slice(0, pos).replace(/\s+$/, "");
    const after = haystack.slice(pos + needle.length).replace(/^\s+/, "");
    return before && after ? before + "\n\n" + after : before || after;
  };

  const extractPromptSubjectLead = (text) => {
    if (!text) return "";
    let s = String(text).replace(/\r\n/g, "\n").trim();
    const batchIntro = /^按以下(?:决定批量|决定|自定义决定|全部推荐方案)处理[:：]?\s*\n+/.exec(s);
    if (batchIntro && s.slice(batchIntro[0].length).trim()) {
      s = s.slice(batchIntro[0].length).trim();
    }
    const nl = s.indexOf("\n");
    if (nl >= 6) {
      const l0 = s.slice(0, nl).trim();
      if (l0.length >= 6) return l0;
    }
    const customHdr = /^([^\n]{6,108}?(?:\s—\s自定义处理|\s-\sCustom)[:：])/.exec(s);
    if (customHdr) return customHdr[1].trim();
    return "";
  };

  const sharesSamePromptSubject = (a, b) => {
    if (!a || !b) return false;
    if (a === b) return true;
    const leadA = extractPromptSubjectLead(a);
    const leadB = extractPromptSubjectLead(b);
    return !!(leadA && leadB && leadA === leadB);
  };

  const MULTI_DECISION_BOUNDARY_RE =
    /按以下(?:决定批量|决定|自定义决定|全部推荐方案)处理|(?:\n|^)\d+\.\s+\S[^\n]{3,108}[:：]/g;

  const locateSlotBlockInText = (haystack, prevVal, probePrompt, otherVals) => {
    if (!haystack) return "";
    if (prevVal && haystack.indexOf(prevVal) !== -1) return prevVal;
    if (!prevVal && probePrompt && haystack.indexOf(probePrompt) !== -1) return probePrompt;
    const leads = [];
    const lPrev = extractPromptSubjectLead(prevVal);
    if (lPrev) leads.push(lPrev);
    const lProbe = extractPromptSubjectLead(probePrompt);
    if (lProbe && leads.indexOf(lProbe) === -1) leads.push(lProbe);
    for (let li = 0; li < leads.length; li++) {
      const lead = leads[li];
      const sIdx = haystack.indexOf(lead);
      if (sIdx === -1) continue;
      const afterLead = sIdx + lead.length;
      let eIdx = haystack.length;
      const blankRe = /\n[ \t]*\n/g;
      blankRe.lastIndex = afterLead;
      const bm = blankRe.exec(haystack);
      if (bm && bm.index < eIdx) eIdx = bm.index;
      MULTI_DECISION_BOUNDARY_RE.lastIndex = afterLead;
      const dm = MULTI_DECISION_BOUNDARY_RE.exec(haystack);
      if (dm && dm.index > sIdx && dm.index < eIdx) eIdx = dm.index;
      if (Array.isArray(otherVals)) {
        for (let oi = 0; oi < otherVals.length; oi++) {
          const ov = otherVals[oi];
          if (!ov) continue;
          const oLead = extractPromptSubjectLead(ov) || String(ov).trim();
          if (!oLead || oLead === lead) continue;
          const oIdx = haystack.indexOf(oLead, afterLead);
          if (oIdx !== -1 && oIdx < eIdx) eIdx = oIdx;
        }
      }
      const span = haystack.slice(sIdx, eIdx).trim();
      if (span) return span;
    }
    const blocks = haystack.split(/\n\s*\n/);
    for (let i = 0; i < blocks.length; i++) {
      const blk = blocks[i].trim();
      if (!blk) continue;
      if ((prevVal && sharesSamePromptSubject(blk, prevVal)) || (probePrompt && sharesSamePromptSubject(blk, probePrompt))) {
        return blk;
      }
    }
    return "";
  };

  const computeMultiCardComposerFill = (
    lexEl,
    cid,
    embedId,
    subGroup,
    rawText,
    candidates,
    subCardCount,
    isDirectSend,
    forceToggleOff,
    groupCandidates
  ) => {
    const nextPrompt = String(rawText == null ? "" : rawText).replace(/\r\n/g, "\n").trim();
    const scopeCid = cid || "global";
    const safeEmbedId = embedId || "f0";
    const safeSubGroup = subGroup || "sc0";
    const slotKey = safeEmbedId + ":" + safeSubGroup;
    const embedPrefix = safeEmbedId + ":";
    let slots = composerCardSlotsByCid.get(scopeCid);
    if (!slots) {
      slots = new Map();
      composerCardSlotsByCid.set(scopeCid, slots);
    }
    const collectOtherSlotVals = (excludeKey) => {
      const arr = [];
      for (const [k, v] of slots.entries()) {
        if (k !== excludeKey && v) arr.push(v);
      }
      return arr;
    };
    if (rawText === "__CLEAR__") {
      let curClear = readLexicalPlainText(lexEl);
      for (const [k, val] of Array.from(slots.entries())) {
        if (k.startsWith(embedPrefix)) {
          const hit = locateSlotBlockInText(curClear, val, null, collectOtherSlotVals(k));
          if (hit) curClear = removeSubstringClean(curClear, hit);
          slots.delete(k);
        }
      }
      if (Array.isArray(candidates)) {
        for (let ci = 0; ci < candidates.length && ci < 48; ci++) {
          if (typeof candidates[ci] !== "string") continue;
          const hitC = locateSlotBlockInText(curClear, candidates[ci].trim(), null);
          if (hitC) curClear = removeSubstringClean(curClear, hitC);
        }
      }
      return { text: curClear.trim(), action: "toggled-off", activeSubGroups: [], activeSlots: [] };
    }
    if (rawText === "__CLEAR_SUBGROUP__") {
      let curSub = readLexicalPlainText(lexEl);
      const prevSub = slots.get(slotKey);
      if (prevSub) {
        const hitSub = locateSlotBlockInText(curSub, prevSub, null, collectOtherSlotVals(slotKey));
        if (hitSub) curSub = removeSubstringClean(curSub, hitSub);
        slots.delete(slotKey);
      }
      const probeCands =
        Array.isArray(groupCandidates) && groupCandidates.length
          ? groupCandidates
          : (subCardCount || 1) <= 1
            ? candidates
            : null;
      if (Array.isArray(probeCands)) {
        const otherVals = collectOtherSlotVals(slotKey);
        for (let ci = 0; ci < probeCands.length && ci < 32; ci++) {
          if (typeof probeCands[ci] !== "string") continue;
          const hitC = locateSlotBlockInText(curSub, probeCands[ci].trim(), null, otherVals);
          if (hitC) curSub = removeSubstringClean(curSub, hitC);
        }
      }
      const trimmedSub = curSub.trim();
      const selAfter = collectActiveEmbedSelection(scopeCid, safeEmbedId, trimmedSub);
      return {
        text: trimmedSub,
        action: "toggled-off",
        activeSubGroups: selAfter.activeSubGroups,
        activeSlots: selAfter.activeSlots
      };
    }
    if (!nextPrompt) return { text: "", action: "noop", activeSubGroups: [], activeSlots: [] };
    if (isDirectSend) {
      slots.clear();
      cardComposerDraftsByCid.delete(scopeCid);
      return { text: nextPrompt, action: "send", activeSubGroups: [], activeSlots: [] };
    }
    let cur = readLexicalPlainText(lexEl);
    const snapshotEntries = Array.from(slots.entries());
    for (let si = 0; si < snapshotEntries.length; si++) {
      const [k, prevVal] = snapshotEntries[si];
      const others = [];
      for (let sj = 0; sj < snapshotEntries.length; sj++) {
        if (sj !== si && snapshotEntries[sj][1]) others.push(snapshotEntries[sj][1]);
      }
      const liveBlk = locateSlotBlockInText(cur, prevVal, null, others);
      if (!prevVal || !cur || !liveBlk) {
        slots.delete(k);
      } else if (liveBlk !== prevVal) {
        slots.set(k, liveBlk);
      }
    }
    const buildRet = (finalText, action) => {
      const sel = collectActiveEmbedSelection(scopeCid, safeEmbedId, finalText);
      return {
        text: finalText,
        action,
        activeSubGroups: sel.activeSubGroups,
        activeSlots: sel.activeSlots
      };
    };
    if (safeSubGroup === "__ALL__") {
      const prevAll = slots.get(slotKey);
      const hitAll = locateSlotBlockInText(cur, prevAll, nextPrompt, collectOtherSlotVals(slotKey));
      if (forceToggleOff || (hitAll && (prevAll || cur.indexOf(nextPrompt) !== -1))) {
        const targetRm = hitAll || nextPrompt;
        slots.delete(slotKey);
        return buildRet(removeSubstringClean(cur, targetRm), "toggled-off");
      }
      for (const [k, val] of Array.from(slots.entries())) {
        if (k.startsWith(embedPrefix) && k !== slotKey) {
          const hit = locateSlotBlockInText(cur, val, null, collectOtherSlotVals(k));
          if (hit) cur = removeSubstringClean(cur, hit);
          slots.delete(k);
        }
      }
      if (Array.isArray(candidates)) {
        const foreignOwned = new Set();
        for (const [k, val] of slots.entries()) {
          if (!k.startsWith(embedPrefix) && val) foreignOwned.add(val);
        }
        for (let i = 0; i < candidates.length && i < 32; i++) {
          if (typeof candidates[i] !== "string" || candidates[i].length > 65536) continue;
          const item = candidates[i].replace(/\r\n/g, "\n").trim();
          if (!item || item === nextPrompt || foreignOwned.has(item)) continue;
          const hitItem = locateSlotBlockInText(cur, item, null, Array.from(foreignOwned));
          if (hitItem) cur = removeSubstringClean(cur, hitItem);
        }
      }
    } else if (slots.has(embedPrefix + "__ALL__")) {
      const allVal = slots.get(embedPrefix + "__ALL__");
      const hitAll = locateSlotBlockInText(cur, allVal, null, collectOtherSlotVals(embedPrefix + "__ALL__"));
      if (hitAll) cur = removeSubstringClean(cur, hitAll);
      slots.delete(embedPrefix + "__ALL__");
    }
    if (!cur) {
      if (forceToggleOff) return buildRet("", "toggled-off");
      slots.set(slotKey, nextPrompt);
      return buildRet(nextPrompt, "added");
    }
    const otherValsForOwn = collectOtherSlotVals(slotKey);
    let ownPrev = locateSlotBlockInText(cur, slots.get(slotKey) || null, nextPrompt, otherValsForOwn) || null;
    if (!ownPrev && Array.isArray(groupCandidates) && groupCandidates.length > 0) {
      const foreignSet = new Set(otherValsForOwn);
      let bestGrp = "";
      for (let gi = 0; gi < groupCandidates.length && gi < 24; gi++) {
        if (typeof groupCandidates[gi] !== "string" || groupCandidates[gi].length > 65536) continue;
        const gItem = groupCandidates[gi].replace(/\r\n/g, "\n").trim();
        if (!gItem || foreignSet.has(gItem)) continue;
        const gHit = locateSlotBlockInText(cur, gItem, null, otherValsForOwn);
        if (gHit && !foreignSet.has(gHit) && gHit.length > bestGrp.length) {
          bestGrp = gHit;
        }
      }
      if (bestGrp) ownPrev = bestGrp;
    }
    if (!ownPrev && Array.isArray(candidates) && candidates.length > 0) {
      const foreignOwned = new Set(otherValsForOwn);
      let bestMatch = "";
      for (let i = 0; i < candidates.length && i < 32; i++) {
        if (typeof candidates[i] !== "string" || candidates[i].length > 65536) continue;
        const item = candidates[i].replace(/\r\n/g, "\n").trim();
        if (!item || foreignOwned.has(item)) continue;
        if ((subCardCount || 1) > 1 && !sharesSamePromptSubject(item, nextPrompt)) continue;
        const hitItem = cur.indexOf(item) !== -1 ? item : locateSlotBlockInText(cur, item, null, otherValsForOwn);
        if (!hitItem || foreignOwned.has(hitItem)) continue;
        if (hitItem.length > bestMatch.length) bestMatch = hitItem;
      }
      if (bestMatch) ownPrev = bestMatch;
    }
    if (ownPrev && cur.indexOf(ownPrev) !== -1) {
      const pos = cur.indexOf(ownPrev);
      if (forceToggleOff || ownPrev === nextPrompt) {
        slots.delete(slotKey);
        return buildRet(removeSubstringClean(cur, ownPrev), "toggled-off");
      }
      const updated = (cur.slice(0, pos) + nextPrompt + cur.slice(pos + ownPrev.length))
        .replace(/\n{3,}/g, "\n\n")
        .trim();
      slots.set(slotKey, nextPrompt);
      return buildRet(updated, "replaced");
    }
    if (forceToggleOff) {
      slots.delete(slotKey);
      return buildRet(removeSubstringClean(cur, nextPrompt), "toggled-off");
    }
    if (cur.indexOf(nextPrompt) !== -1) {
      slots.set(slotKey, nextPrompt);
      return buildRet(cur, "kept");
    }
    const combined = cur + "\n\n" + nextPrompt;
    slots.set(slotKey, nextPrompt);
    return buildRet(combined, "appended");
  };

  const ensureComposerSendReady = (lexEl, wantAutoSend, fallbackScope) => {
    if (!lexEl) return;
    flushAllPatchedEditors();
    placeCaretAtLexicalEnd(lexEl);
    const card = lexEl.closest && lexEl.closest(".surface-composer-card");
    if (card) syncPasteDocStrip(card, lexEl);
    let sent = false;
    const checkStep = (attempt) => {
      if (!lexEl.isConnected) return;
      const curCard = (lexEl.closest && lexEl.closest(".surface-composer-card")) || card;
      const curText = readLexicalPlainText(lexEl);
      if (!curText) return;
      const busy =
        curCard &&
        curCard.querySelector('[data-testid="send-button-loading"], [data-testid="send-button-pending"]');
      let liveSend =
        curCard &&
        curCard.querySelector('[data-testid="send-button"]:not([disabled]):not([aria-disabled="true"])');
      if (!liveSend && !busy) {
        if (applyTextViaLexicalState(lexEl.__lexicalEditor, curText, "replace")) {
          flushAllPatchedEditors();
          placeCaretAtLexicalEnd(lexEl);
        }
        if (curCard) syncPasteDocStrip(curCard, lexEl);
        liveSend =
          curCard &&
          curCard.querySelector('[data-testid="send-button"]:not([disabled]):not([aria-disabled="true"])');
      } else if (curCard) {
        syncPasteDocStrip(curCard, lexEl);
      }
      if (wantAutoSend && !sent && !busy) {
        const scope = curCard || fallbackScope || document;
        const btn =
          liveSend ||
          scope.querySelector('[data-testid="send-button"]:not([disabled]):not([aria-disabled="true"])') ||
          (attempt >= 2 && scope.querySelector(".cd-paste-queue-send-btn"));
        if (btn) {
          sent = true;
          btn.click();
          return;
        }
      }
    };
    window.requestAnimationFrame(() => checkStep(1));
    window.setTimeout(() => checkStep(2), 55);
    window.setTimeout(() => checkStep(3), 150);
  };

  const findFiberSendContext = (el) => {
    if (!el || typeof el !== "object") return null;
    let fiberKey = "";
    const keys = Object.keys(el);
    for (let i = 0; i < keys.length; i++) {
      if (keys[i].startsWith("__reactFiber$")) {
        fiberKey = keys[i];
        break;
      }
    }
    if (!fiberKey) return null;
    let f = el[fiberKey];
    let sendMessage = null;
    let cascadeId = "";
    let depth = 0;
    while (f && depth < 64) {
      const p = f.memoizedProps;
      if (p && typeof p === "object") {
        if (!sendMessage) {
          if (typeof p.sendMessage === "function") sendMessage = p.sendMessage;
          else if (p.value && typeof p.value === "object" && typeof p.value.sendMessage === "function") {
            sendMessage = p.value.sendMessage;
          }
        }
        if (!cascadeId) {
          if (typeof p.cascadeId === "string" && p.cascadeId) cascadeId = p.cascadeId;
          else if (p.value && typeof p.value === "object" && typeof p.value.cascadeId === "string" && p.value.cascadeId) {
            cascadeId = p.value.cascadeId;
          }
        }
        if (sendMessage && cascadeId) break;
      }
      f = f.return;
      depth++;
    }
    return sendMessage ? { sendMessage, cascadeId } : null;
  };

  const sendPromptDirectly = (viewEl, cleanPrompt, fallbackEl) => {
    if (!cleanPrompt) return null;
    const view =
      (viewEl && viewEl.isConnected && viewEl) ||
      (fallbackEl && fallbackEl.closest && fallbackEl.closest('[data-testid="conversation-view"]')) ||
      document.querySelector('[data-testid="conversation-view"]');
    if (!view) return null;
    const probes = [
      view.querySelector('[data-testid="autoscroll-viewport"]'),
      view.querySelector('[data-testid="agent-input-box"]'),
      view.querySelector(".surface-composer-card"),
      fallbackEl,
      view
    ];
    let ctx = null;
    for (let i = 0; i < probes.length; i++) {
      if (!probes[i]) continue;
      ctx = findFiberSendContext(probes[i]);
      if (ctx && typeof ctx.sendMessage === "function") break;
    }
    if (!ctx || typeof ctx.sendMessage !== "function") return null;
    const rawCid =
      (view.getAttribute("data-cascade-id") || "").trim() ||
      (ctx.cascadeId || "").trim();
    if (!rawCid || rawCid === "conversation") return null;
    const isBusy = !!view.querySelector(
      '[data-testid="input-cancel-button"], [data-testid="send-button-loading"], [data-testid="send-button-pending"]'
    );
    const payload = {
      type: 1,
      source: "inlineCard",
      cascadeId: rawCid,
      items: [{ $typeName: "exa.codeium_common_pb.TextOrScopeItem", chunk: { case: "text", value: cleanPrompt } }],
      media: [],
      deliveryStrategy: isBusy ? 2 : 1
    };
    try {
      return Promise.resolve(ctx.sendMessage(payload));
    } catch {
      return null;
    }
  };

  const hideComposerDuringAutoSend = (lexEl) => {
    const card = lexEl && lexEl.closest && lexEl.closest(".surface-composer-card");
    if (!card) return;
    card.setAttribute("data-cd-paste-committing", "1");
    if (card._cdCommitTimer) window.clearTimeout(card._cdCommitTimer);
    card._cdCommitTimer = window.setTimeout(() => {
      card._cdCommitTimer = 0;
      if (card.isConnected) card.removeAttribute("data-cd-paste-committing");
    }, 240);
  };

  const startInNewConversation = (cleanPrompt, autoSendNew, fallbackLex) => {
    const newBtn = document.querySelector('[data-testid="new-conversation-button"]');
    if (!newBtn) {
      if (fallbackLex) {
        if (autoSendNew) hideComposerDuringAutoSend(fallbackLex);
        if (fillPlainTextIntoLexical(fallbackLex, cleanPrompt, true)) {
          fallbackLex.__cdLastCardFill = cleanPrompt;
          ensureComposerSendReady(fallbackLex, autoSendNew);
          return true;
        }
      }
      return false;
    }
    try {
      newBtn.click();
    } catch {
      return false;
    }
    let tries = 0;
    const pollNewLex = () => {
      tries++;
      const allLex = document.querySelectorAll('.surface-composer-card [data-lexical-editor="true"], [data-lexical-editor="true"]');
      let targetLex = null;
      for (let i = 0; i < allLex.length; i++) {
        const r = allLex[i].getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          targetLex = allLex[i];
          break;
        }
      }
      const switched =
        tries >= 2 &&
        targetLex &&
        (!!targetLex.__lexicalEditor || tries >= 10) &&
        (targetLex !== fallbackLex ||
          !!document.querySelector('[data-testid="home-greeting"]') ||
          (tries >= 8 && readLexicalPlainText(targetLex) === ""));
      if (switched || (tries >= 28 && targetLex)) {
        if (autoSendNew) hideComposerDuringAutoSend(targetLex);
        if (fillPlainTextIntoLexical(targetLex, cleanPrompt, true)) {
          targetLex.__cdLastCardFill = cleanPrompt;
          const scope =
            (targetLex.closest && targetLex.closest(".surface-composer-card")) ||
            (targetLex.closest && targetLex.closest('[data-testid="conversation-view"]')) ||
            document;
          ensureComposerSendReady(targetLex, autoSendNew, scope);
        }
        return;
      }
      if (tries < 30) window.requestAnimationFrame(pollNewLex);
    };
    window.requestAnimationFrame(pollNewLex);
    return true;
  };

  const stepPlanTurnByCid = new Map();
  const MAX_SP_TURN_CACHE = 96;
  let nextSpTurnUid = 1;
  const computeStepPlanTurnSig = (view) => {
    if (!view) return "";
    const uSteps = view.querySelectorAll('[data-testid="user-message"], [data-testid="user-input-step"]');
    const lastU = uSteps.length ? uSteps[uSteps.length - 1] : null;
    if (!lastU) return "0|";
    if (!lastU._cdTurnUid) lastU._cdTurnUid = nextSpTurnUid++;
    const uTxt = String(lastU.textContent || "").replace(/\s+/g, " ").trim().slice(0, 48);
    return lastU._cdTurnUid + "|" + uTxt;
  };
  const isStepPlanViewActivelyRunning = (view) => {
    if (!view || !view.isConnected) return false;
    return !!view.querySelector(
      '[data-testid="input-cancel-button"], [data-testid="send-button-loading"], [data-testid="send-button-pending"], [data-testid="agent-loading"]:not([data-cd-loading-superseded="1"]), [data-testid="ephemeral-tool-status"], [data-turn-content="latest"] .animate-shimmer-text:not([data-cd-shimmer-muted="1"]), .cd-instant-row'
    );
  };
  const readStepPlanItemTitle = (it) => {
    const sp = it.children && it.children.length > 1 ? it.children[1] : it.querySelector("span:nth-child(2)");
    return String((sp ? sp.textContent : it.textContent) || "").trim();
  };

  const syncStepPlans = (root) => {
    const scope = root && root.nodeType === 1 ? root : document;
    if (scope !== document && scope.getAttribute("data-testid") !== "conversation-view") {
      const hostSwView = scope.closest && scope.closest('[data-testid="conversation-view"]');
      if (hostSwView && hostSwView.hasAttribute("data-cd-switching")) return;
    }
    const plans =
      scope.matches && scope.matches('[data-testid="step-plan"]')
        ? [scope]
        : scope.querySelectorAll
          ? scope.querySelectorAll('[data-testid="step-plan"]')
          : [];
    if (!plans.length) return;
    const spCopy = getStepPlanCopy();
    for (let p = 0; p < plans.length; p++) {
      const plan = plans[p];
      const items = plan.querySelectorAll('[data-testid="step-plan-item"]');
      const legacyHead = plan.querySelector(":scope > .cd-sp-head");
      if (legacyHead) legacyHead.remove();
      if (plan.hasAttribute("data-cd-sp-dismissed")) plan.removeAttribute("data-cd-sp-dismissed");
      if (!items.length) continue;
      const total = items.length;
      let activeCount = 0;
      let pendingCount = 0;
      let doneCount = 0;
      for (let i = 0; i < total; i++) {
        const s0 = items[i].getAttribute("data-status") || "";
        if (s0 === "in_progress") activeCount++;
        else if (s0 === "pending") pendingCount++;
        else if (s0 === "done" || s0 === "skipped") doneCount++;
      }
      const pView = plan.closest && plan.closest('[data-testid="conversation-view"]');
      const snapNoTrans = !!(pView && (pView.hasAttribute("data-cd-switching") || pView.hasAttribute("data-cd-hydrating")));
      if (snapNoTrans) {
        if (plan.getAttribute("data-cd-sp-snap") !== "1") plan.setAttribute("data-cd-sp-snap", "1");
        if (plan._cdSpSnapRaf) window.cancelAnimationFrame(plan._cdSpSnapRaf);
        plan._cdSpSnapRaf = window.requestAnimationFrame(() => {
          plan._cdSpSnapRaf = 0;
          if (plan.isConnected) plan.removeAttribute("data-cd-sp-snap");
        });
      }
      const curCid = pView ? (pView.getAttribute("data-cascade-id") || "").trim().toLowerCase() : "";
      const isFreshPlan = !plan._cdSpSeen;
      const cidChanged = !isFreshPlan && plan._cdSpCid !== curCid;
      const isInactiveTurn = !!(plan.closest && plan.closest('[data-turn-content]:not([data-turn-content="latest"])'));
      const reducedMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      const liveReady = !!(pView && !isInactiveTurn && _bus.isViewReadyForLiveAnims && _bus.isViewReadyForLiveAnims(pView));
      const turnSig = pView && !isInactiveTurn && curCid ? computeStepPlanTurnSig(pView) : "";
      const turnRec = turnSig ? stepPlanTurnByCid.get(curCid) : null;
      const sameTurn = !!(turnRec && turnRec.turnSig === turnSig);
      const canInitialUnfold = !!(
        isFreshPlan &&
        liveReady &&
        doneCount === 0 &&
        (activeCount > 0 || pendingCount > 0) &&
        (!sameTurn || !turnRec.unfolded)
      );
      if (isFreshPlan || cidChanged) {
        plan._cdSpSeen = 1;
        plan._cdSpCid = curCid;
        if (cidChanged) {
          if (plan._cdSpHeightAnim) {
            try { plan._cdSpHeightAnim.cancel(); } catch {}
            plan._cdSpHeightAnim = null;
          }
          if (plan._cdSpEnterTimer) {
            window.clearTimeout(plan._cdSpEnterTimer);
            plan._cdSpEnterTimer = 0;
          }
          plan.removeAttribute("data-cd-sp-enter");
          plan.style.removeProperty("--cd-sp-count");
          plan.style.removeProperty("--cd-sp-box-dur");
        }
        const fullH = canInitialUnfold ? Math.round(plan.offsetHeight) : 0;
        if (fullH > 0) plan._cdSpLastH = fullH;
        if (canInitialUnfold) {
          const cappedN = Math.min(total, 8);
          const stepMs = cappedN <= 5 ? 520 : Math.max(300, Math.round(2600 / cappedN));
          const rowGrowMs = Math.min(260, stepMs - 140);
          const unfoldDur = Math.max(340, (cappedN - 1) * stepMs + 320);
          const boxDur = Math.max(unfoldDur + 360, Math.round(unfoldDur / 0.8));
          plan.style.setProperty("--cd-sp-count", String(cappedN));
          plan.style.setProperty("--cd-sp-box-dur", boxDur + "ms");
          const planRect = plan.getBoundingClientRect();
          const rowBottoms = [];
          for (let i = 0; i < total; i++) {
            items[i].style.setProperty("--cd-sp-delay", Math.min(i, 7) * stepMs + "ms");
            if (i < cappedN && planRect.height > 0) {
              const ir = items[i].getBoundingClientRect();
              rowBottoms.push(Math.max(36, Math.min(fullH, Math.round(ir.bottom - planRect.top + 10))));
            }
          }
          plan.setAttribute("data-cd-sp-enter", "1");
          if (!reducedMotion && fullH > 54 && typeof plan.animate === "function") {
            const kfs = [
              {
                offset: 0,
                height: "0px",
                paddingTop: "0px",
                paddingBottom: "0px",
                marginTop: "0px",
                marginBottom: "0px",
                overflow: "clip",
                easing: "cubic-bezier(0.22, 1, 0.36, 1)"
              }
            ];
            for (let i = 0; i < cappedN; i++) {
              const isLast = i === cappedN - 1;
              const startAt = i * stepMs;
              const reachAt = isLast ? unfoldDur : Math.min(unfoldDur - 16, startAt + rowGrowMs);
              const hPx = isLast ? fullH : rowBottoms[i] || Math.round(((i + 1) / cappedN) * fullH);
              const padBot = isLast ? "12px" : "8px";
              if (i > 0) {
                const prevH = rowBottoms[i - 1] || Math.round((i / cappedN) * fullH);
                const holdOff = Math.min(0.985, Math.max(kfs[kfs.length - 1].offset + 0.004, startAt / unfoldDur));
                kfs.push({
                  offset: holdOff,
                  height: prevH + "px",
                  paddingTop: "12px",
                  paddingBottom: "8px",
                  marginTop: "12px",
                  marginBottom: "8px",
                  overflow: "clip",
                  easing: "cubic-bezier(0.22, 1, 0.36, 1)"
                });
              }
              const reachOff = isLast ? 1 : Math.min(0.99, Math.max(kfs[kfs.length - 1].offset + 0.01, reachAt / unfoldDur));
              kfs.push({
                offset: reachOff,
                height: hPx + "px",
                paddingTop: "12px",
                paddingBottom: padBot,
                marginTop: "12px",
                marginBottom: "8px",
                overflow: "clip",
                easing: "linear"
              });
            }
            try {
              if (plan._cdSpHeightAnim) plan._cdSpHeightAnim.cancel();
              plan._cdSpHeightAnim = plan.animate(kfs, { duration: unfoldDur });
            } catch {}
          }
          if (plan._cdSpEnterTimer) window.clearTimeout(plan._cdSpEnterTimer);
          plan._cdSpEnterTimer = window.setTimeout(() => {
            plan._cdSpEnterTimer = 0;
            if (!plan.isConnected) return;
            plan.removeAttribute("data-cd-sp-enter");
            plan.style.removeProperty("--cd-sp-count");
            plan.style.removeProperty("--cd-sp-box-dur");
            const curItems = plan.querySelectorAll('[data-testid="step-plan-item"]');
            for (let i = 0; i < curItems.length; i++) curItems[i].style.removeProperty("--cd-sp-delay");
          }, boxDur + 80);
        }
        for (let i = 0; i < total; i++) {
          const it = items[i];
          it._cdSpItemSeen = 1;
          if (cidChanged) {
            it._cdPrevStatus = it.getAttribute("data-status") || "";
            if (it.hasAttribute("data-cd-check-draw")) it.removeAttribute("data-cd-check-draw");
            if (it.hasAttribute("data-cd-sp-item-in")) it.removeAttribute("data-cd-sp-item-in");
          } else if (!canInitialUnfold && sameTurn && turnRec && turnRec.unfolded) {
            const titleKey = readStepPlanItemTitle(it);
            const prevRecordedSt = turnRec.statusByTitle.has(titleKey)
              ? turnRec.statusByTitle.get(titleKey)
              : turnRec.statusByIdx[i];
            if (prevRecordedSt !== undefined) {
              it._cdPrevStatus = prevRecordedSt;
            }
            if (liveReady && i >= turnRec.itemCount && !turnRec.statusByTitle.has(titleKey)) {
              it.setAttribute("data-cd-sp-item-in", "1");
              if (it._cdSpItemTimer) window.clearTimeout(it._cdSpItemTimer);
              it._cdSpItemTimer = window.setTimeout(() => {
                it._cdSpItemTimer = 0;
                if (it.isConnected) it.removeAttribute("data-cd-sp-item-in");
              }, 280);
            }
          }
        }
      } else {
        const allowAppendAnim = !!(liveReady && !plan.hasAttribute("data-cd-sp-enter"));
        let addedAny = false;
        for (let i = 0; i < total; i++) {
          const it = items[i];
          if (!it._cdSpItemSeen) {
            it._cdSpItemSeen = 1;
            addedAny = true;
            if (allowAppendAnim) {
              it.setAttribute("data-cd-sp-item-in", "1");
              if (it._cdSpItemTimer) window.clearTimeout(it._cdSpItemTimer);
              it._cdSpItemTimer = window.setTimeout(() => {
                it._cdSpItemTimer = 0;
                if (it.isConnected) it.removeAttribute("data-cd-sp-item-in");
              }, 280);
            }
          }
        }
        if (addedAny && allowAppendAnim && !reducedMotion && typeof plan.animate === "function") {
          const curH = Math.round(plan.offsetHeight);
          const prevH = plan._cdSpLastH || 0;
          plan._cdSpLastH = curH;
          if (prevH > 0 && curH > prevH) {
            try {
              if (plan._cdSpHeightAnim) plan._cdSpHeightAnim.cancel();
              plan._cdSpHeightAnim = plan.animate(
                [
                  { height: prevH + "px", overflow: "clip" },
                  { height: curH + "px", overflow: "clip" }
                ],
                { duration: 260, easing: "cubic-bezier(0.32, 0.72, 0, 1)" }
              );
            } catch {}
          }
        }
      }
      const viewPlans = pView ? pView.querySelectorAll('[data-testid="step-plan"]') : null;
      const isLatestPlanInView = !viewPlans || !viewPlans.length || viewPlans[viewPlans.length - 1] === plan;
      const viewRunning = !isInactiveTurn && isLatestPlanInView && isStepPlanViewActivelyRunning(pView);
      const isPlanRunning = activeCount > 0 || (viewRunning && pendingCount > 0);
      const runningVal = isPlanRunning ? "1" : "0";
      if (plan.getAttribute("data-cd-sp-running") !== runningVal) {
        plan.setAttribute("data-cd-sp-running", runningVal);
      }
      let firstPendingIdx = -1;
      if (activeCount === 0 && viewRunning && pendingCount > 0) {
        for (let i = 0; i < total; i++) {
          if ((items[i].getAttribute("data-status") || "") === "pending") {
            firstPendingIdx = i;
            break;
          }
        }
      }
      const allDoneVal = total > 0 && doneCount === total ? "1" : "0";
      if (plan.getAttribute("data-cd-sp-done") !== allDoneVal) {
        if (allDoneVal === "1") plan.setAttribute("data-cd-sp-done", "1");
        else plan.removeAttribute("data-cd-sp-done");
      }
      for (let i = 0; i < total; i++) {
        const it = items[i];
        const st = it.getAttribute("data-status") || "";
        const prevSt = it._cdPrevStatus;
        if (i === firstPendingIdx) {
          if (it.getAttribute("data-cd-sp-resumed") !== "1") it.setAttribute("data-cd-sp-resumed", "1");
        } else if (it.hasAttribute("data-cd-sp-resumed")) {
          it.removeAttribute("data-cd-sp-resumed");
        }
        if (!cidChanged && prevSt !== undefined && prevSt !== "done" && st === "done") {
          if (liveReady) {
            it.setAttribute("data-cd-check-draw", "1");
          }
        } else if (st !== "done" && it.hasAttribute("data-cd-check-draw")) {
          it.removeAttribute("data-cd-check-draw");
        }
        it._cdPrevStatus = st;
        if (isPlanRunning || st === "done" || st === "skipped" || st === "in_progress") {
          if (it.hasAttribute("data-cd-sp-cta")) it.removeAttribute("data-cd-sp-cta");
          if (it.hasAttribute("data-cd-sp-filled")) it.removeAttribute("data-cd-sp-filled");
        } else if (it.getAttribute("data-cd-sp-filled") !== "1" && it.getAttribute("data-cd-sp-cta") !== spCopy.cta) {
          it.setAttribute("data-cd-sp-cta", spCopy.cta);
        }
      }
      if (turnSig) {
        const statusByTitle = new Map();
        const statusByIdx = [];
        for (let i = 0; i < total; i++) {
          const stNow = items[i].getAttribute("data-status") || "";
          statusByIdx.push(stNow);
          const tk = readStepPlanItemTitle(items[i]);
          if (tk) statusByTitle.set(tk, stNow);
        }
        if (stepPlanTurnByCid.has(curCid)) stepPlanTurnByCid.delete(curCid);
        stepPlanTurnByCid.set(curCid, {
          turnSig,
          unfolded: true,
          itemCount: total,
          statusByTitle,
          statusByIdx
        });
        if (stepPlanTurnByCid.size > MAX_SP_TURN_CACHE) {
          const oldest = stepPlanTurnByCid.keys().next().value;
          if (oldest !== undefined) stepPlanTurnByCid.delete(oldest);
        }
      }
    }
  };

  const onStepPlanItemClick = (ev) => {
    const item = ev.target && ev.target.closest && ev.target.closest('[data-testid="step-plan-item"]');
    if (!item) return;
    const hostPlan = item.closest('[data-testid="step-plan"]');
    if (hostPlan && hostPlan.getAttribute("data-cd-sp-running") === "1") return;
    const st = item.getAttribute("data-status") || "";
    if (st !== "pending" && st !== "failed") return;
    const labelSpan = item.children && item.children.length > 1 ? item.children[1] : item.querySelector("span:nth-child(2)");
    const rawTitle = String((labelSpan ? labelSpan.textContent : item.textContent) || "").trim();
    if (!rawTitle) return;
    const lexEl = resolveTargetLexicalForEmbed(item);
    if (!lexEl) return;
    ev.preventDefault();
    ev.stopPropagation();
    const spCopy = getStepPlanCopy();
    const plan = item.closest('[data-testid="step-plan"]');
    if (plan && !plan._cdPlanSlotId) plan._cdPlanSlotId = "sp" + nextEmbedSlotSeq++;
    let itemIdx = 0;
    if (plan) {
      const sibs = plan.querySelectorAll('[data-testid="step-plan-item"]');
      for (let i = 0; i < sibs.length; i++) {
        if (sibs[i] === item) {
          itemIdx = i;
          break;
        }
      }
    }
    const spView = item.closest && item.closest('[data-testid="conversation-view"]');
    const spCid = getCascadeScopeId(spView || item);
    const planId = plan ? plan._cdPlanSlotId : "sp0";
    const cleanPrompt = spCopy.promptPrefix + rawTitle;
    const wantClickSend = ev.ctrlKey || ev.metaKey;
    if (wantClickSend) {
      if (_bus.markSendIntent) _bus.markSendIntent(spView);
      const directSp = sendPromptDirectly(spView, cleanPrompt, item);
      if (directSp) {
        item.setAttribute("data-cd-sp-filled", "1");
        item.setAttribute("data-cd-sp-cta", spCopy.filled);
        if (item._cdSpTimer) window.clearTimeout(item._cdSpTimer);
        item._cdSpTimer = window.setTimeout(() => {
          if (!item.isConnected) return;
          item.removeAttribute("data-cd-sp-filled");
          const curSt = item.getAttribute("data-status") || "";
          if (curSt === "pending" || curSt === "failed") {
            item.setAttribute("data-cd-sp-cta", getStepPlanCopy().cta);
          } else {
            item.removeAttribute("data-cd-sp-cta");
          }
        }, 1300);
        return;
      }
    }
    const fillPlan = computeMultiCardComposerFill(lexEl, spCid, planId, "item" + itemIdx, cleanPrompt, null, 2, wantClickSend, false);
    if (wantClickSend) hideComposerDuringAutoSend(lexEl);
    const applied =
      fillPlan.action === "toggled-off" && !fillPlan.text
        ? clearLexicalComposer(lexEl)
        : fillPlainTextIntoLexical(lexEl, fillPlan.text, true);
    if (applied) {
      if (fillPlan.action === "toggled-off") {
        if (item._cdSpTimer) window.clearTimeout(item._cdSpTimer);
        item.removeAttribute("data-cd-sp-filled");
        item.setAttribute("data-cd-sp-cta", spCopy.cta);
        return;
      }
      const scope =
        (lexEl.closest && lexEl.closest(".surface-composer-card")) ||
        (item.closest && item.closest('[data-testid="conversation-view"]')) ||
        document;
      ensureComposerSendReady(lexEl, wantClickSend, scope);
      item.setAttribute("data-cd-sp-filled", "1");
      item.setAttribute("data-cd-sp-cta", spCopy.filled);
      if (item._cdSpTimer) window.clearTimeout(item._cdSpTimer);
      item._cdSpTimer = window.setTimeout(() => {
        if (!item.isConnected) return;
        item.removeAttribute("data-cd-sp-filled");
        const curSt = item.getAttribute("data-status") || "";
        if (curSt === "pending" || curSt === "failed") {
          item.setAttribute("data-cd-sp-cta", getStepPlanCopy().cta);
        } else {
          item.removeAttribute("data-cd-sp-cta");
        }
      }, 1300);
    }
  };

  const TERMINAL_NOOP_CHOICE_RE =
    /(?:保持现状|维持现状|保留现状|不动现状|先不改|暂不改|暂不修改|不做修改|不作修改|不用改|无需修改|暂不处理|暂不执行|暂不操作|停止当前步骤|终止执行|取消操作|取消执行|先停下|到此为止|\bkeep\s+(?:it\s+|things\s+|current\s+state\s+)?as[- ]?is\b|\bleave\s+(?:it\s+)?(?:as[- ]?is|unchanged|alone)\b|\bdo\s+nothing\b|\bno\s+changes?\s+needed\b|\bdon'?t\s+(?:change|modify)\b|\bstop\s+(?:here|current\s+step)\b|\bcancel\s+and\s+stop\b)/i;
  const TERMINAL_ACTION_EXCLUDE_RE =
    /(?:先改好|改好备份|完成验证|立即修复|现在修复|按这个方案改|继续执行|重新刷新|切换账号|改为|改成|替换|部署|上线|重启|提交|推送|回滚|\bfix\s+now\b|\bapply\b|\bdeploy\b|\brestart\b|\bcontinue\b|\bproceed\b|\bcommit\b|\bpush\b)/i;
  const isTerminalNoOpChoice = (rawText) => {
    const t = String(rawText || "")
      .replace(/^\s*(?:\(Recommended\)|（推荐）|\[Recommended\]|推荐)\s*/i, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!t || t.length > 96) return false;
    if (TERMINAL_ACTION_EXCLUDE_RE.test(t)) return false;
    return TERMINAL_NOOP_CHOICE_RE.test(t);
  };
  _bus.isTerminalNoOpChoice = isTerminalNoOpChoice;

  const clearPendingEmbedFallback = (frameEl) => {
    if (!frameEl || !frameEl._cdPendingFallback) return;
    if (frameEl._cdPendingFallback.timer) window.clearTimeout(frameEl._cdPendingFallback.timer);
    frameEl._cdPendingFallback = null;
  };

  const executeEmbedComposerAction = (frameEl, replyTargetWin, data, rawPayloadText) => {
    const isBatchSlots = data && data.mode === "fill-batch-slots" && Array.isArray(data.batchSlots) && data.batchSlots.length > 0;
    if (!frameEl || (!isBatchSlots && (typeof rawPayloadText !== "string" || !/\S/.test(rawPayloadText) || rawPayloadText.length > 65536))) return;
    clearPendingEmbedFallback(frameEl);
    if (!frameEl._cdSlotId) frameEl._cdSlotId = "f" + nextEmbedSlotSeq++;
    const subGroup =
      (typeof data.subGroup === "string" && data.subGroup ? data.subGroup : "") ||
      frameEl._cdLastSubGroup ||
      "sc0";
    const subCount =
      (typeof data.subCardCount === "number" && data.subCardCount > 0 ? data.subCardCount : 0) ||
      frameEl._cdLastSubCount ||
      1;
    const hostEmbed =
      frameEl._cdOrigEmbed ||
      (frameEl.closest && frameEl.closest('[data-testid="agent-embed"]'));
    const viewEl = resolveHostViewForEmbed(frameEl);
    const cid = getCascadeScopeId(viewEl || hostEmbed || frameEl);
    let rawDoc = hostEmbed ? getCanonicalEmbedRaw(hostEmbed) : "";
    if (!rawDoc) {
      try {
        rawDoc = frameEl.srcdoc || frameEl.getAttribute("srcdoc") || "";
      } catch {}
    }
    const embedSig = getEmbedSigHash(cid, rawDoc);
    if (embedSig) frameEl._cdStableId = embedSig;
    const embedId = frameEl._cdStableId || frameEl._cdSlotId;
    const lexEl = resolveTargetLexicalForEmbed(frameEl);
    let cleanPrompt = String(rawPayloadText || "").replace(/\r\n/g, "\n").trim();
    const grpHeader =
      (typeof data.groupHeader === "string" && data.groupHeader.trim()) ||
      frameEl._cdLastGroupHeader ||
      "";
    const wasCustomInput = data.wasCustomInput === true || frameEl._cdLastWasCustom === true;
    frameEl._cdLastGroupHeader = "";
    frameEl._cdLastWasCustom = false;
    if (
      cleanPrompt &&
      cleanPrompt !== "__CLEAR__" &&
      cleanPrompt !== "__CLEAR_SUBGROUP__" &&
      data.mode !== "send" &&
      data.mode !== "new-conversation" &&
      subGroup !== "__ALL__" &&
      grpHeader &&
      (subCount >= 2 || /^pfx\d+$/.test(subGroup))
    ) {
      const bareCustomRe = /^(?:其他(?:（自定义）|\(自定义\))?|自定义(?:处理|决定)?|Other(?:\s*\(Custom\))?|Custom)\s*[:：]\s*\S/i;
      const isBareCustom = bareCustomRe.test(cleanPrompt);
      const isUnmarkedCustom =
        wasCustomInput &&
        cleanPrompt.indexOf("\n") === -1 &&
        !/^(?:第\s*)?\d+\s*[.、:：\-\u2014)\uff09A-Za-z]/.test(cleanPrompt);
      if (isBareCustom || isUnmarkedCustom) {
        const hdrCore = grpHeader.replace(/[:：]\s*$/, "").trim();
        if (hdrCore && cleanPrompt.indexOf(hdrCore) === -1) {
          const bodyLine = isBareCustom
            ? cleanPrompt
            : (/^Question\s+\d+/i.test(grpHeader) ? "Custom: " : "自定义: ") + cleanPrompt;
          cleanPrompt = grpHeader + "\n" + bodyLine;
        }
      }
    }
    if (isBatchSlots) {
      if (!lexEl) return;
      bindCardDraftEditTracker(lexEl);
      const scopeCid = cid || "global";
      const embedPrefix = embedId + ":";
      let slots = composerCardSlotsByCid.get(scopeCid);
      if (!slots) {
        slots = new Map();
        composerCardSlotsByCid.set(scopeCid, slots);
      }
      let curBatch = readLexicalPlainText(lexEl);
      for (const [k, val] of Array.from(slots.entries())) {
        if (k.startsWith(embedPrefix)) {
          const others = [];
          for (const [okK, okV] of slots.entries()) {
            if (okK !== k && okV) others.push(okV);
          }
          const hit = locateSlotBlockInText(curBatch, val, null, others);
          if (hit) curBatch = removeSubstringClean(curBatch, hit);
          slots.delete(k);
        }
      }
      const batchBlocks = [];
      for (let bi = 0; bi < data.batchSlots.length && bi < 24; bi++) {
        const item = data.batchSlots[bi];
        if (!item || typeof item.text !== "string") continue;
        const bTxt = item.text.replace(/\r\n/g, "\n").trim();
        if (!bTxt) continue;
        const bSg = typeof item.subGroup === "string" && item.subGroup ? item.subGroup : "sc" + bi;
        if (Array.isArray(item.groupCandidates)) {
          for (let ci = 0; ci < item.groupCandidates.length && ci < 24; ci++) {
            const cStr = typeof item.groupCandidates[ci] === "string" ? item.groupCandidates[ci].replace(/\r\n/g, "\n").trim() : "";
            if (cStr) {
              const hitC = locateSlotBlockInText(curBatch, cStr, null);
              if (hitC) curBatch = removeSubstringClean(curBatch, hitC);
            }
          }
        }
        slots.set(embedPrefix + bSg, bTxt);
        batchBlocks.push(bTxt);
      }
      const nextFull = (curBatch.trim() ? curBatch.trim() + "\n\n" : "") + batchBlocks.join("\n\n");
      internalCardFilling = true;
      let okBatch = false;
      try {
        okBatch = nextFull ? fillPlainTextIntoLexical(lexEl, nextFull, true) : clearLexicalComposer(lexEl);
      } finally {
        internalCardFilling = false;
      }
      if (okBatch) {
        if (viewEl) viewEl._cdUserClearedDraftCid = "";
        if (cid && cid !== "global") {
          lexEl._cdRestoredForCid = cid;
          if (nextFull) {
            cardComposerDraftsByCid.set(cid, { text: nextFull, turnCount: countViewUserTurns(viewEl) });
          } else {
            cardComposerDraftsByCid.delete(cid);
          }
        }
        const scope = (lexEl.closest && lexEl.closest(".surface-composer-card")) || viewEl || document;
        if (nextFull) ensureComposerSendReady(lexEl, false, scope);
        const selBatch = collectActiveEmbedSelection(scopeCid, embedId, nextFull);
        if (replyTargetWin) {
          try {
            replyTargetWin.postMessage(
              {
                type: "cd-fill-composer-ack",
                ok: true,
                mode: "batch-prefill",
                id: data.id || "",
                subGroup: "__ALL__",
                activeSubGroups: selBatch.activeSubGroups,
                activeSlots: selBatch.activeSlots,
                composerText: nextFull,
                promptPrefix: ""
              },
              "*"
            );
          } catch {}
        }
      }
      return;
    }
    const isExecAction = data.mode === "send" || data.mode === "new-conversation";
    const shouldDismissWholeCard = !!(hostEmbed && (isTurnWrapUpOnlyHtml(rawDoc) || data.id === "chip" || data.id === "start-all"));
    if (isExecAction) {
      const pref = normPromptPrefix(cleanPrompt);
      if (pref) {
        executedEmbedPrompts.add(pref);
        recordHandledKey(cid + "|row|" + pref);
      }
      if (data.mode === "send" && hostEmbed && isTurnWrapUpOnlyHtml(rawDoc) && isTerminalNoOpChoice(cleanPrompt)) {
        hostEmbed._cdForceHidden = true;
        setEmbedHidden(hostEmbed, true);
        if (embedSig) recordHandledKey(embedSig);
        if (replyTargetWin) {
          try {
            replyTargetWin.postMessage(
              {
                type: "cd-fill-composer-ack",
                ok: true,
                mode: "dismissed",
                id: data.id || "",
                subGroup,
                activeSubGroups: [],
                activeSlots: [],
                composerText: "",
                promptPrefix: normPromptPrefix(cleanPrompt)
              },
              "*"
            );
          } catch {}
        }
        return;
      }
      if (hostEmbed && data.mode === "new-conversation" && shouldDismissWholeCard) {
        hostEmbed._cdForceHidden = true;
        setEmbedHidden(hostEmbed, true);
        if (embedSig) recordHandledKey(embedSig);
      }
    }
    if (data.mode === "new-conversation") {
      const okNew = startInNewConversation(cleanPrompt, data.autoSend !== false, lexEl);
      if (okNew && replyTargetWin) {
        try {
          replyTargetWin.postMessage(
            {
              type: "cd-fill-composer-ack",
              ok: true,
              mode: "new-conversation",
              id: data.id || "",
              subGroup,
              promptPrefix: normPromptPrefix(cleanPrompt)
            },
            "*"
          );
        } catch {}
      }
      return;
    }
    if (data.mode === "send") {
      if (hostEmbed) {
        const holdUntil = performance.now() + 380;
        hostEmbed._cdPendingSendDismissUntil = holdUntil;
        if (hostEmbed._cdTailEmbed) hostEmbed._cdTailEmbed._cdPendingSendDismissUntil = holdUntil;
        if (shouldDismissWholeCard) {
          armTailCardSendDismiss(viewEl, hostEmbed);
        } else if (embedSig && isTurnWrapUpOnlyHtml(rawDoc)) {
          recordHandledKey(embedSig);
        }
      }
      if (_bus.markSendIntent) {
        _bus.markSendIntent(viewEl, { skipArmTail: !shouldDismissWholeCard, targetEmbed: shouldDismissWholeCard ? hostEmbed : null });
      }
      const scopeCid = cid || "global";
      const slotsToClear = composerCardSlotsByCid.get(scopeCid);
      if (slotsToClear) slotsToClear.clear();
      const sendFallbackViaComposer = () => {
        if (!lexEl || !lexEl.isConnected) return false;
        bindCardDraftEditTracker(lexEl);
        hideComposerDuringAutoSend(lexEl);
        internalCardFilling = true;
        let okFb = false;
        try {
          okFb = fillPlainTextIntoLexical(lexEl, cleanPrompt, true);
        } finally {
          internalCardFilling = false;
        }
        if (okFb) {
          if (cid && cid !== "global") {
            lexEl._cdRestoredForCid = cid;
            cardComposerDraftsByCid.delete(cid);
          }
          const scopeFb = (lexEl.closest && lexEl.closest(".surface-composer-card")) || viewEl || document;
          ensureComposerSendReady(lexEl, true, scopeFb);
        }
        return okFb;
      };
      const directPromise = sendPromptDirectly(viewEl, cleanPrompt, frameEl);
      if (directPromise) {
        directPromise.then(
          (res) => {
            if (res && (res.status === "failed" || res.status === "empty")) {
              sendFallbackViaComposer();
            }
          },
          () => {
            sendFallbackViaComposer();
          }
        );
        if (replyTargetWin) {
          try {
            replyTargetWin.postMessage(
              {
                type: "cd-fill-composer-ack",
                ok: true,
                mode: "send",
                id: data.id || "",
                subGroup,
                activeSubGroups: [],
                activeSlots: [],
                composerText: "",
                promptPrefix: normPromptPrefix(cleanPrompt)
              },
              "*"
            );
          } catch {}
        }
        return;
      }
      if (sendFallbackViaComposer() && replyTargetWin) {
        try {
          replyTargetWin.postMessage(
            {
              type: "cd-fill-composer-ack",
              ok: true,
              mode: "send",
              id: data.id || "",
              subGroup,
              activeSubGroups: [],
              activeSlots: [],
              composerText: "",
              promptPrefix: normPromptPrefix(cleanPrompt)
            },
            "*"
          );
        } catch {}
      }
      return;
    }
    if (!lexEl) return;
    bindCardDraftEditTracker(lexEl);
    const isClearSub = cleanPrompt === "__CLEAR_SUBGROUP__";
    const isClearCard = data.mode === "clear-card" || cleanPrompt === "__CLEAR__";
    const wantSend = false;
    const wantToggleOff = !wantSend && (isClearSub || data.toggleOff === true || frameEl._cdLastWasSelected === true);
    const grpCandidates = Array.isArray(data.groupCandidates) ? data.groupCandidates : frameEl._cdLastGroupCandidates;
    frameEl._cdLastWasSelected = false;
    frameEl._cdLastGroupCandidates = null;
    const replaceExisting = data.replace !== false;
    const fillRes = replaceExisting
      ? computeMultiCardComposerFill(
          lexEl,
          cid,
          embedId,
          subGroup,
          isClearCard ? "__CLEAR__" : isClearSub ? "__CLEAR_SUBGROUP__" : cleanPrompt,
          data.candidates,
          subCount,
          wantSend,
          wantToggleOff,
          grpCandidates
        )
      : { text: cleanPrompt, action: "append-raw", activeSubGroups: [subGroup], activeSlots: [{ subGroup, text: cleanPrompt }] };
    internalCardFilling = true;
    let ok = false;
    try {
      ok =
        fillRes.action === "toggled-off" && !fillRes.text
          ? clearLexicalComposer(lexEl)
          : fillPlainTextIntoLexical(lexEl, fillRes.text, replaceExisting);
    } finally {
      internalCardFilling = false;
    }
    if (ok) {
      if (viewEl) {
        viewEl._cdUserClearedDraftCid = !wantSend && !fillRes.text ? cid || "" : "";
      }
      if (cid && cid !== "global") {
        lexEl._cdRestoredForCid = cid;
        if (wantSend || !fillRes.text) {
          cardComposerDraftsByCid.delete(cid);
        } else {
          cardComposerDraftsByCid.set(cid, {
            text: fillRes.text,
            turnCount: countViewUserTurns(viewEl)
          });
        }
      }
      const scope =
        (lexEl.closest && lexEl.closest(".surface-composer-card")) ||
        viewEl ||
        document;
      if (fillRes.action !== "toggled-off" || fillRes.text) {
        ensureComposerSendReady(lexEl, wantSend, scope);
      }
      const ackMode = wantSend ? "send" : fillRes.action === "toggled-off" ? "toggled-off" : "prefill";
      if (replyTargetWin) {
        try {
          replyTargetWin.postMessage(
            {
              type: "cd-fill-composer-ack",
              ok: true,
              mode: ackMode,
              id: data.id || "",
              subGroup,
              activeSubGroups: fillRes.activeSubGroups || [],
              activeSlots: fillRes.activeSlots || [],
              composerText: wantSend ? "" : fillRes.text || "",
              promptPrefix: normPromptPrefix(cleanPrompt)
            },
            "*"
          );
        } catch {}
      }
    }
  };

  const onEmbedFillMessage = (ev) => {
    const data = ev && ev.data;
    if (!data || typeof data !== "object") return;
    if (data.type === "PROMPT" && data._cdFallback === true) {
      if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
      return;
    }
    if (
      (data.type === "cd-embed-size" || data.type === "RESIZE") &&
      typeof data.height === "number" &&
      Number.isFinite(data.height)
    ) {
      const rFrame = resolveEmbedFrame(ev.source, data.sig);
      const rEmbed = (rFrame && rFrame._cdOrigEmbed) || (rFrame && rFrame.closest && rFrame.closest('[data-testid="agent-embed"]'));
      const tailHost = rFrame && rFrame.closest && rFrame.closest(".cd-turn-tail-embed");
      if (rEmbed && rEmbed.getAttribute("data-cd-embed-docked") === "1" && !tailHost) return;
      if (rEmbed && rEmbed._cdPendingSendDismissUntil && performance.now() < rEmbed._cdPendingSendDismissUntil) return;
      if (
        rFrame &&
        rEmbed &&
        !rEmbed.hasAttribute("data-cd-embed-hidden") &&
        (!tailHost || !tailHost.hasAttribute("data-cd-embed-hidden"))
      ) {
        if (data.type === "cd-embed-size") {
          if (data.height < 16) return;
          rFrame._cdHasOwnSizer = true;
          applyEmbedMeasuredHeight(rEmbed, tailHost, rFrame, data.height, typeof data.sig === "string" ? data.sig : "");
          return;
        }
        if (data.height > 26) {
          rEmbed._cdNativeResizeH = data.height;
          if (tailHost) tailHost._cdNativeResizeH = data.height;
        }
        if (rFrame._cdHasOwnSizer) return;
        if (data.height <= 26) {
          pingFrameForSize(rFrame, tailHost || rEmbed);
          return;
        }
        applyEmbedMeasuredHeight(rEmbed, tailHost, rFrame, data.height, typeof data.sig === "string" ? data.sig : "");
      }
      return;
    }
    if (data.type === "cd-embed-preclick") {
      const preFrame = resolveEmbedFrame(ev.source, data.sig);
      if (preFrame) {
        preFrame._cdLastSubGroup = typeof data.subGroup === "string" && data.subGroup ? data.subGroup : "sc0";
        preFrame._cdLastSubCount = typeof data.subCardCount === "number" && data.subCardCount > 0 ? data.subCardCount : 1;
        preFrame._cdLastWasSelected = data.wasSelected === true;
        preFrame._cdLastWasCustom = data.wasCustomInput === true;
        preFrame._cdLastGroupCandidates = Array.isArray(data.groupCandidates) ? data.groupCandidates : null;
        preFrame._cdLastGroupHeader = typeof data.groupHeader === "string" ? data.groupHeader.trim() : "";
        clearPendingEmbedFallback(preFrame);
        const fbTxt = typeof data.fallbackText === "string" ? data.fallbackText.trim() : "";
        const fbMode = typeof data.fallbackMode === "string" ? data.fallbackMode : "";
        if (fbTxt && (fbMode === "send" || fbMode === "prefill" || fbMode === "new-conversation")) {
          const srcWin = ev.source;
          preFrame._cdPendingFallback = {
            text: fbTxt,
            mode: fbMode,
            srcWin,
            timer: window.setTimeout(() => {
              const pend = preFrame._cdPendingFallback;
              preFrame._cdPendingFallback = null;
              if (pend) {
                executeEmbedComposerAction(
                  preFrame,
                  pend.srcWin,
                  { type: "cd-fill-composer", mode: pend.mode, replace: true },
                  pend.text
                );
              }
            }, 65)
          };
        }
      }
      return;
    }
    if (data.type === "cd-embed-row-handled") {
      const rowFrame = resolveEmbedFrame(ev.source, data.sig);
      if (rowFrame && typeof data.rowSig === "string" && data.rowSig.trim()) {
        const cid = getCascadeScopeId(resolveHostViewForEmbed(rowFrame) || rowFrame);
        recordHandledKey(cid + "|row|" + normPromptPrefix(data.rowSig));
      }
      return;
    }
    if (data.type === "cd-embed-visibility") {
      const visFrame = resolveEmbedFrame(ev.source, data.sig);
      const visTail = visFrame && visFrame.closest && visFrame.closest(".cd-turn-tail-embed");
      const visEmbed =
        (visFrame && visFrame._cdOrigEmbed) ||
        (visFrame && visFrame.closest && visFrame.closest('[data-testid="agent-embed"]'));
      const visTarget = visEmbed || visTail;
      if (visTarget && data.hidden === true) {
        const rawVis = visEmbed ? getCanonicalEmbedRaw(visEmbed) : "";
        if (rawVis && isDecisionOrPatrolCardHtml(rawVis)) return;
        const hostView = resolveHostViewForEmbed(visFrame);
        const sig =
          (typeof data.sig === "string" && /^h[0-9a-f]{8}$/.test(data.sig) ? data.sig : "") ||
          (visTail && visTail._cdEmbedSig) ||
          getEmbedSigHash(getCascadeScopeId(hostView || visTarget), rawVis);
        if (sig) recordHandledKey(sig);
        if (visEmbed && visEmbed._cdPendingSendDismissUntil && performance.now() < visEmbed._cdPendingSendDismissUntil) {
          armTailCardSendDismiss(hostView || visEmbed, visEmbed);
          return;
        }
        if (visEmbed) visEmbed._cdForceHidden = true;
        setEmbedHidden(visTarget, true);
      }
      return;
    }
    const msgType = typeof data.type === "string" ? data.type : "";
    if (EMBED_CONTROL_TYPES.has(msgType)) return;
    const hasExplicitTextField =
      typeof data.text === "string" ||
      typeof data.prompt === "string" ||
      typeof data.command === "string" ||
      typeof data.value === "string";
    const rawPayloadText =
      typeof data.text === "string"
        ? data.text
        : typeof data.prompt === "string"
          ? data.prompt
          : typeof data.command === "string"
            ? data.command
            : typeof data.value === "string"
              ? data.value
              : "";
    if (rawPayloadText.length > 65536) return;
    const frameEl = resolveEmbedFrame(ev.source, data.sig);
    if (!frameEl) return;
    const isBatchSlotsMsg = data.mode === "fill-batch-slots" && Array.isArray(data.batchSlots) && data.batchSlots.length > 0;
    const isEmptyClearSignal =
      !isBatchSlotsMsg &&
      hasExplicitTextField &&
      !/\S/.test(rawPayloadText) &&
      data.mode !== "send" &&
      data.mode !== "new-conversation" &&
      (EMBED_ACTION_TYPE_RE.test(msgType) || data.mode === "clear-card" || data.toggleOff === true || data.replace === true);
    if (!isBatchSlotsMsg && !/\S/.test(rawPayloadText) && !isEmptyClearSignal) return;
    const isRecognizedAction =
      isBatchSlotsMsg ||
      EMBED_ACTION_TYPE_RE.test(msgType) ||
      data.mode === "send" ||
      data.mode === "prefill" ||
      data.mode === "new-conversation" ||
      data.mode === "clear-card" ||
      data.toggleOff === true ||
      data.replace === true ||
      Array.isArray(data.candidates);
    if (!isRecognizedAction) return;
    executeEmbedComposerAction(frameEl, ev.source, data, isEmptyClearSignal ? "__CLEAR_SUBGROUP__" : rawPayloadText);
  };

  const onPageHideFlush = () => flushAllPatchedEditors();
  document.addEventListener("paste", onComposerPasteCapture, true);
  document.addEventListener("keydown", onPasteDocKeyDownCapture, true);
  document.addEventListener("click", onPasteDocClickCapture, true);
  document.addEventListener("click", onTxtCardClick, false);
  document.addEventListener("click", onStepPlanItemClick, false);
  window.addEventListener("message", onEmbedFillMessage, true);
  window.addEventListener("pagehide", onPageHideFlush, { passive: true });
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
    const kind = /gemini|orchestrator/i.test(label) ? "gemini" : "";
    if (kind) {
      if (trigger.getAttribute("data-cd-model-fallback") !== kind) trigger.setAttribute("data-cd-model-fallback", kind);
    } else if (trigger.hasAttribute("data-cd-model-fallback")) {
      trigger.removeAttribute("data-cd-model-fallback");
    }
  };

  const EXP_RAIL_SEL = '[data-testid="tool-group-collapsible"], [data-testid="thought-collapsible"], [data-testid="thinking-collapsible-trigger"], [data-testid="subagent-group-collapsible"], [data-testid="progress-updates-collapsible"]';
  const HOVER_CARD_TITLE_SEL = '[data-testid="sidebar-agent-hover-card"], [data-testid="sidebar-agent-hover-card-title"], [data-testid="coordinator-hover-card-title"], [data-testid="context-provider-hover-card-title"], [data-testid="ask-question-option-hover-card"]';
  const ASK_PRIMARY_RE = /\(Recommended\)|（推荐）|\bRecommended\b|已完成登录|已登录|继续执行|Continue/i;

  const isPositionerNode = (el) => {
    if (!el || el.nodeType !== 1) return false;
    if (
      el.hasAttribute("data-side") ||
      el.hasAttribute("data-radix-popper-content-wrapper") ||
      el.getAttribute("role") === "presentation"
    ) {
      return true;
    }
    const st = el.getAttribute("style") || "";
    return st.includes("position:") && (st.includes("fixed") || st.includes("absolute") || st.includes("translate"));
  };

  const tagSingleHoverPopup = (popupEl) => {
    if (!popupEl || popupEl.nodeType !== 1) return;
    if (popupEl.getAttribute("data-cd-hover-card") !== "1") {
      popupEl.setAttribute("data-cd-hover-card", "1");
    }
    let cur = popupEl.parentElement;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (cur.classList && cur.classList.contains("bg-sidebar")) break;
      if (cur.getAttribute("data-cd-hover-shell") !== "1") {
        cur.setAttribute("data-cd-hover-shell", "1");
      }
      cur = cur.parentElement;
    }
  };

  const tagSingleHoverTitle = (titleEl) => {
    if (!titleEl || titleEl.nodeType !== 1) return;
    const directPopup = titleEl.closest && titleEl.closest("[data-hover-card-popup]");
    if (directPopup) {
      tagSingleHoverPopup(directPopup);
      return;
    }
    const chain = [];
    let cur = titleEl.parentElement;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (cur.classList && cur.classList.contains("bg-sidebar")) break;
      chain.push(cur);
      cur = cur.parentElement;
    }
    if (!chain.length) return;
    let posIdx = chain.length;
    for (let i = 0; i < chain.length; i++) {
      if (isPositionerNode(chain[i])) {
        posIdx = i;
        break;
      }
    }
    const titleLen = (titleEl.textContent || "").trim().length;
    let cardIdx = 0;
    const limit = Math.max(1, posIdx);
    for (let i = 0; i < limit; i++) {
      const cand = chain[i];
      const candLen = (cand.textContent || "").trim().length;
      if (cand.children.length >= 2 || candLen > titleLen + 2) {
        cardIdx = i;
        break;
      }
      cardIdx = i;
    }
    const cardEl = chain[cardIdx];
    if (cardEl && cardEl.getAttribute("data-cd-hover-card") !== "1") {
      cardEl.setAttribute("data-cd-hover-card", "1");
    }
    for (let i = cardIdx + 1; i < chain.length; i++) {
      if (chain[i].getAttribute("data-cd-hover-shell") !== "1") {
        chain[i].setAttribute("data-cd-hover-shell", "1");
      }
    }
  };

  const tagAskQuestionCards = (root) => {
    let scope = document;
    if (root && root.nodeType === 1) {
      scope =
        (root.closest &&
          root.closest(
            '[data-testid="interaction-takeover-card"], [data-testid="battle-winner-survey"], .agy-takeover-frame, .agy-takeover-card, [data-cd-ask-card="1"]'
          )) ||
        (root.parentElement && root.parentElement.parentElement) ||
        root;
    }
    const markDockEnter = (el) => {
      if (!el || el._cdDockEnterSeen) return;
      el._cdDockEnterSeen = 1;
      const dView = el.closest && el.closest('[data-testid="conversation-view"]');
      if (dView && _bus.isViewReadyForLiveAnims && _bus.isViewReadyForLiveAnims(dView)) {
        el.setAttribute("data-cd-dock-enter", "1");
        if (el._cdDockEnterTimer) window.clearTimeout(el._cdDockEnterTimer);
        el._cdDockEnterTimer = window.setTimeout(() => {
          el._cdDockEnterTimer = 0;
          if (el.isConnected) el.removeAttribute("data-cd-dock-enter");
        }, 240);
      }
    };
    const frames = scope.querySelectorAll('.agy-takeover-frame, [data-testid="interaction-takeover-card"], [data-testid="battle-winner-survey"]');
    for (let i = 0; i < frames.length; i++) {
      if (frames[i].getAttribute("data-cd-ask-frame") !== "1") {
        frames[i].setAttribute("data-cd-ask-frame", "1");
        markDockEnter(frames[i]);
      }
    }
    if (
      scope !== document &&
      scope.matches &&
      scope.matches('.agy-takeover-frame, [data-testid="interaction-takeover-card"], [data-testid="battle-winner-survey"]') &&
      scope.getAttribute("data-cd-ask-frame") !== "1"
    ) {
      scope.setAttribute("data-cd-ask-frame", "1");
      markDockEnter(scope);
    }
    const headers = scope.querySelectorAll('[data-testid="ask-question-header-text"]');
    for (let i = 0; i < headers.length; i++) {
      const hdr = headers[i];
      let headRow = hdr.parentElement;
      for (let s = 0; headRow && s < 4 && headRow !== document.body; s++) {
        if (headRow.classList && headRow.classList.contains("justify-between")) {
          if (headRow.getAttribute("data-cd-ask-head") !== "1") headRow.setAttribute("data-cd-ask-head", "1");
          const headWrap = headRow.parentElement;
          if (
            headWrap &&
            headWrap !== document.body &&
            headWrap.children.length === 1 &&
            headWrap.getAttribute("data-cd-ask-head-wrap") !== "1"
          ) {
            headWrap.setAttribute("data-cd-ask-head-wrap", "1");
          }
          break;
        }
        headRow = headRow.parentElement;
      }
      const takeoverCard =
        hdr.closest &&
        hdr.closest('.agy-takeover-card, [data-testid="battle-winner-survey"] > div');
      let innerRoot = hdr.parentElement;
      for (let s = 0; innerRoot && s < 6 && innerRoot !== document.body; s++) {
        if (innerRoot === takeoverCard) {
          innerRoot = null;
          break;
        }
        if (
          innerRoot.querySelector &&
          (innerRoot.querySelector('[data-testid="ask-question-option"]') ||
            innerRoot.querySelector('[data-testid="ask-question-writein"]') ||
            innerRoot.querySelector('[data-testid="permission-target-editor"]'))
        ) {
          break;
        }
        innerRoot = innerRoot.parentElement;
      }
      const surfaceEl = takeoverCard || innerRoot;
      if (surfaceEl) {
        if (surfaceEl.getAttribute("data-cd-ask-card") !== "1") {
          surfaceEl.setAttribute("data-cd-ask-card", "1");
          if (!surfaceEl.closest('[data-cd-ask-frame="1"]')) markDockEnter(surfaceEl);
        }
        if (surfaceEl.hasAttribute("data-cd-ask-inner")) surfaceEl.removeAttribute("data-cd-ask-inner");
        const isQuestionOnly =
          !!surfaceEl.querySelector('[data-testid="ask-question-option"]') &&
          !surfaceEl.querySelector('[data-testid="permission-target-editor"]');
        if (isQuestionOnly) {
          if (surfaceEl.getAttribute("data-cd-ask-kind") !== "question") surfaceEl.setAttribute("data-cd-ask-kind", "question");
          const isMulti = !!surfaceEl.querySelector('input[type="checkbox"], [role="checkbox"]');
          if (isMulti) {
            if (surfaceEl.getAttribute("data-cd-ask-multi") !== "1") surfaceEl.setAttribute("data-cd-ask-multi", "1");
          } else if (surfaceEl.hasAttribute("data-cd-ask-multi")) {
            surfaceEl.removeAttribute("data-cd-ask-multi");
          }
        } else {
          if (surfaceEl.hasAttribute("data-cd-ask-kind")) surfaceEl.removeAttribute("data-cd-ask-kind");
          if (surfaceEl.hasAttribute("data-cd-ask-multi")) surfaceEl.removeAttribute("data-cd-ask-multi");
        }
      }
      if (takeoverCard && innerRoot && innerRoot !== takeoverCard) {
        if (innerRoot.hasAttribute("data-cd-ask-card")) innerRoot.removeAttribute("data-cd-ask-card");
        if (innerRoot.getAttribute("data-cd-ask-inner") !== "1") innerRoot.setAttribute("data-cd-ask-inner", "1");
      }
    }
    const writeIns = scope.querySelectorAll('[data-testid="ask-question-writein"]');
    const writeInActiveCards = new WeakSet();
    for (let i = 0; i < writeIns.length; i++) {
      const ta = writeIns[i];
      const lbl = ta.closest("label");
      if (lbl) {
        if (lbl.getAttribute("data-cd-ask-writein-row") !== "1") lbl.setAttribute("data-cd-ask-writein-row", "1");
        const hostCard = lbl.closest('[data-cd-ask-card="1"], [data-cd-ask-frame="1"]');
        const isMultiCard = !!(hostCard && hostCard.getAttribute("data-cd-ask-multi") === "1");
        const wInp = lbl.querySelector("input");
        const hasTyped = ((ta.value || "").trim().length > 0);
        const isFocused = document.activeElement === ta;
        const wExplicit =
          isFocused ||
          !!(wInp && wInp.checked) ||
          lbl.classList.contains("bg-secondary") ||
          lbl.getAttribute("data-selected") === "true" ||
          lbl.getAttribute("aria-checked") === "true" ||
          lbl.getAttribute("data-state") === "checked";
        const wSel =
          wExplicit ||
          (!isMultiCard && hasTyped && !(hostCard && hostCard._cdWriteInSuppressedByOption));
        if (wSel) {
          if (lbl.getAttribute("data-cd-ask-sel") !== "1") lbl.setAttribute("data-cd-ask-sel", "1");
          if (hostCard && !isMultiCard) writeInActiveCards.add(hostCard);
        } else if (lbl.hasAttribute("data-cd-ask-sel")) {
          lbl.removeAttribute("data-cd-ask-sel");
        }
        const wrap = lbl.parentElement;
        if (wrap) {
          if (wrap.getAttribute("data-cd-ask-bottom") !== "1") wrap.setAttribute("data-cd-ask-bottom", "1");
          if (wSel) {
            if (wrap.getAttribute("data-cd-ask-writein-sel") !== "1") wrap.setAttribute("data-cd-ask-writein-sel", "1");
          } else if (wrap.hasAttribute("data-cd-ask-writein-sel")) {
            wrap.removeAttribute("data-cd-ask-writein-sel");
          }
        }
      }
    }
    const allAskCards = scope.querySelectorAll('[data-cd-ask-card="1"], [data-cd-ask-frame="1"]');
    for (let i = 0; i < allAskCards.length; i++) {
      if (writeInActiveCards.has(allAskCards[i])) {
        if (allAskCards[i].getAttribute("data-cd-writein-active") !== "1") {
          allAskCards[i].setAttribute("data-cd-writein-active", "1");
        }
      } else if (allAskCards[i].hasAttribute("data-cd-writein-active")) {
        allAskCards[i].removeAttribute("data-cd-writein-active");
      }
    }
    if (scope !== document && scope.hasAttribute && (scope.hasAttribute("data-cd-ask-card") || scope.hasAttribute("data-cd-ask-frame"))) {
      if (writeInActiveCards.has(scope)) {
        if (scope.getAttribute("data-cd-writein-active") !== "1") scope.setAttribute("data-cd-writein-active", "1");
      } else if (scope.hasAttribute("data-cd-writein-active")) {
        scope.removeAttribute("data-cd-writein-active");
      }
    }
    const submitBtns = scope.querySelectorAll('[data-testid="interaction-continue-button"], [data-testid="interaction-skip-button"]');
    for (let i = 0; i < submitBtns.length; i++) {
      const bar = submitBtns[i].parentElement;
      if (bar && bar.tagName === "DIV" && bar.getAttribute("data-cd-ask-footer") !== "1") {
        bar.setAttribute("data-cd-ask-footer", "1");
      }
    }
    const opts = scope.querySelectorAll('[data-testid="ask-question-option"]');
    const seenGroups = new WeakSet();
    for (let i = 0; i < opts.length; i++) {
      const opt = opts[i];
      let grp = opt.parentElement;
      if (grp && grp.parentElement && grp.parentElement.getAttribute("role") === "radiogroup") {
        grp = grp.parentElement;
      }
      if (!grp || seenGroups.has(grp)) continue;
      seenGroups.add(grp);
      if (grp.getAttribute("data-cd-ask-list") !== "1") grp.setAttribute("data-cd-ask-list", "1");
      if (
        grp.parentElement &&
        grp.parentElement !== document.body &&
        grp.parentElement.getAttribute("data-cd-ask-card") !== "1" &&
        grp.parentElement.getAttribute("data-cd-ask-inner") !== "1" &&
        grp.parentElement.getAttribute("data-cd-ask-body") !== "1"
      ) {
        grp.parentElement.setAttribute("data-cd-ask-body", "1");
      }
      const hostCard = grp.closest('[data-cd-ask-card="1"], [data-cd-ask-frame="1"]');
      const suppressPresetSel = !!(
        hostCard &&
        hostCard.getAttribute("data-cd-ask-multi") !== "1" &&
        writeInActiveCards.has(hostCard)
      );
      const list = grp.querySelectorAll('[data-testid="ask-question-option"]');
      let marked = false;
      for (let j = 0; j < list.length; j++) {
        const itemHost =
          list[j].parentElement && list[j].parentElement !== grp && list[j].parentElement.tagName === "DIV"
            ? list[j].parentElement
            : list[j];
        if (itemHost.getAttribute("data-cd-ask-opt-item") !== "1") {
          itemHost.setAttribute("data-cd-ask-opt-item", "1");
        }
        const inp = list[j].querySelector("input");
        const isSel =
          !suppressPresetSel &&
          (!!(inp && inp.checked) ||
            list[j].classList.contains("bg-secondary") ||
            list[j].getAttribute("aria-checked") === "true" ||
            list[j].getAttribute("data-selected") === "true" ||
            list[j].getAttribute("data-state") === "checked");
        if (isSel) {
          if (list[j].getAttribute("data-cd-ask-sel") !== "1") list[j].setAttribute("data-cd-ask-sel", "1");
          if (itemHost.getAttribute("data-cd-ask-sel") !== "1") itemHost.setAttribute("data-cd-ask-sel", "1");
        } else {
          if (list[j].hasAttribute("data-cd-ask-sel")) list[j].removeAttribute("data-cd-ask-sel");
          if (itemHost.hasAttribute("data-cd-ask-sel")) itemHost.removeAttribute("data-cd-ask-sel");
        }
        const optTxtEl = list[j].querySelector('[data-testid="ask-question-option-text"]');
        if (optTxtEl && optTxtEl.getAttribute("data-cd-rec-upgraded") !== "1") {
          const walker = document.createTreeWalker(optTxtEl, NodeFilter.SHOW_TEXT);
          const firstTn = walker.nextNode();
          if (firstTn && firstTn.nodeValue) {
            const m = firstTn.nodeValue.match(/^\s*(\(Recommended\)|（推荐）|\[Recommended\])\s*/i);
            if (m && firstTn.parentNode) {
              const rest = firstTn.nodeValue.slice(m[0].length);
              const isCjk = /[\u4e00-\u9fff]/.test(m[1] + rest);
              optTxtEl.setAttribute("data-cd-rec-upgraded", "1");
              firstTn._cdOrigRecPrefix = m[0];
              firstTn.nodeValue = rest;
              const pill = document.createElement("span");
              pill.className = "cd-ask-rec-pill";
              pill.setAttribute("data-ag-plugin-ui", "1");
              pill.setAttribute("data-ag-no-i18n", "1");
              pill.textContent = isCjk ? "推荐" : "Recommended";
              firstTn.parentNode.insertBefore(pill, firstTn);
            }
          }
        }
        const txt = (list[j].textContent || "").trim();
        if (!marked && ASK_PRIMARY_RE.test(txt)) {
          if (list[j].getAttribute("data-cd-ask-primary") !== "1") list[j].setAttribute("data-cd-ask-primary", "1");
          marked = true;
        } else if (list[j].hasAttribute("data-cd-ask-primary")) {
          list[j].removeAttribute("data-cd-ask-primary");
        }
      }
    }
    const receipts =
      scope.getAttribute && scope.getAttribute("data-testid") === "ask-question-entry-readonly"
        ? [scope]
        : scope.querySelectorAll
          ? scope.querySelectorAll('[data-testid="ask-question-entry-readonly"]')
          : [];
    for (let i = 0; i < receipts.length; i++) {
      const entry = receipts[i];
      const listBox = entry.parentElement;
      const box =
        listBox && listBox.classList && listBox.classList.contains("rounded-xl")
          ? listBox
          : listBox && listBox.parentElement && listBox.parentElement.classList && listBox.parentElement.classList.contains("rounded-xl")
            ? listBox.parentElement
            : null;
      if (box && box.getAttribute("data-cd-ask-receipt") !== "1") {
        box.setAttribute("data-cd-ask-receipt", "1");
        const firstCh = box.firstElementChild;
        if (firstCh && firstCh !== listBox && box !== listBox && firstCh.getAttribute("data-cd-ask-receipt-head") !== "1") {
          firstCh.setAttribute("data-cd-ask-receipt-head", "1");
        }
        if (box === listBox) {
          box.setAttribute("data-cd-ask-receipt-inline", "1");
          let cur = box.parentElement;
          for (let step = 0; cur && step < 6 && cur !== document.body; step++) {
            if (cur.classList && (cur.classList.contains("pl-2") || cur.classList.contains("pl-3"))) {
              if (cur.getAttribute("data-cd-ask-receipt-wrap") !== "1") cur.setAttribute("data-cd-ask-receipt-wrap", "1");
            }
            const prevSib = cur.previousElementSibling;
            if (prevSib && prevSib.getAttribute("role") === "button" && prevSib.hasAttribute("aria-expanded")) {
              if (prevSib.getAttribute("data-cd-ask-toggle") !== "1") prevSib.setAttribute("data-cd-ask-toggle", "1");
              break;
            }
            cur = cur.parentElement;
          }
        }
        const rView = box.closest && box.closest('[data-testid="conversation-view"]');
        if (
          rView &&
          !rView.hasAttribute("data-cd-switching") &&
          !rView.hasAttribute("data-cd-hydrating") &&
          box.closest('[data-turn-content="latest"]')
        ) {
          box.setAttribute("data-cd-receipt-enter", "1");
          box._cdRecEnterTimer = window.setTimeout(() => {
            box._cdRecEnterTimer = 0;
            if (box.isConnected) box.removeAttribute("data-cd-receipt-enter");
          }, 240);
        }
      }
      const ansDiv = entry.lastElementChild;
      if (ansDiv && ansDiv !== entry.firstElementChild && ansDiv.getAttribute("data-cd-rec-upgraded") !== "1") {
        const walker = document.createTreeWalker(ansDiv, NodeFilter.SHOW_TEXT);
        const firstTn = walker.nextNode();
        if (firstTn && firstTn.nodeValue) {
          const m = firstTn.nodeValue.match(/^\s*(\(Recommended\)|（推荐）|\[Recommended\])\s*/i);
          if (m && firstTn.parentNode) {
            const rest = firstTn.nodeValue.slice(m[0].length);
            const isCjk = /[\u4e00-\u9fff]/.test(m[1] + rest);
            ansDiv.setAttribute("data-cd-rec-upgraded", "1");
            firstTn._cdOrigRecPrefix = m[0];
            firstTn.nodeValue = rest;
            const pill = document.createElement("span");
            pill.className = "cd-ask-rec-pill";
            pill.setAttribute("data-ag-plugin-ui", "1");
            pill.setAttribute("data-ag-no-i18n", "1");
            pill.textContent = isCjk ? "推荐" : "Recommended";
            firstTn.parentNode.insertBefore(pill, firstTn);
          }
        }
      }
    }
  };

  const tagPortalCards = (root) => {
    const scope = root && root.nodeType === 1 ? root : document;
    if (scope.hasAttribute && scope.hasAttribute("data-hover-card-popup")) {
      tagSingleHoverPopup(scope);
    }
    if (scope.matches && scope.matches(HOVER_CARD_TITLE_SEL)) {
      tagSingleHoverTitle(scope);
    }
    if (scope.querySelectorAll) {
      const popups = scope.querySelectorAll("[data-hover-card-popup]");
      for (let i = 0; i < popups.length; i++) tagSingleHoverPopup(popups[i]);
      const titles = scope.querySelectorAll(HOVER_CARD_TITLE_SEL);
      for (let i = 0; i < titles.length; i++) tagSingleHoverTitle(titles[i]);
    }
    tagAskQuestionCards(scope);
  };

  const scheduleAskCardSync = (card) => {
    if (!card) return;
    tagAskQuestionCards(card);
    if (!card._cdAskRaf) {
      card._cdAskRaf = window.requestAnimationFrame(() => {
        card._cdAskRaf = 0;
        if (card.isConnected) tagAskQuestionCards(card);
      });
    }
  };

  const pendingAskStopTimers = new Set();
  const clearTerminalAskStop = (view) => {
    if (!view || !view._cdAskStopTimer) return;
    window.clearTimeout(view._cdAskStopTimer);
    pendingAskStopTimers.delete(view._cdAskStopTimer);
    view._cdAskStopTimer = 0;
  };
  const isSingleQuestionAskCard = (card) => {
    if (!card || card.getAttribute("data-cd-ask-multi") === "1") return false;
    if (card.querySelector('[data-testid="permission-target-editor"]')) return false;
    if (card.querySelectorAll('[data-cd-ask-list="1"]').length > 1) return false;
    const hdr = card.querySelector('[data-testid="ask-question-header-text"]');
    if (hdr && /^[2-9]\d*\s*(?:questions?|个问题|道问题|个提问)/i.test((hdr.textContent || "").trim())) return false;
    return true;
  };
  const readAskOptionCleanText = (optEl) => {
    if (!optEl) return "";
    const holder = optEl.querySelector('[data-testid="ask-question-option-text"]') || optEl;
    const cl = holder.cloneNode(true);
    cl.querySelectorAll(".cd-ask-rec-pill").forEach((p) => p.remove());
    return String(cl.textContent || "").replace(/\s+/g, " ").trim();
  };
  const armTerminalAskStop = (view) => {
    if (!view || !view.isConnected) return;
    clearTerminalAskStop(view);
    const scope0 = view.querySelector('[data-turn-content="latest"]') || view;
    const baseReceipts = scope0.querySelectorAll('[data-testid="ask-question-entry-readonly"]').length;
    const armedAt = performance.now();
    let receiptSeenAt = 0;
    const scheduleNext = () => {
      const tid = window.setTimeout(() => {
        pendingAskStopTimers.delete(tid);
        if (view._cdAskStopTimer === tid) view._cdAskStopTimer = 0;
        poll();
      }, 45);
      pendingAskStopTimers.add(tid);
      view._cdAskStopTimer = tid;
    };
    const poll = () => {
      if (!view.isConnected || performance.now() - armedAt > 4200) {
        clearTerminalAskStop(view);
        return;
      }
      const scope = view.querySelector('[data-turn-content="latest"]') || view;
      const liveOpt = scope.querySelector(
        '[data-testid="ask-question-option"]:not(:disabled):not([aria-disabled="true"]):not(.cursor-not-allowed)'
      );
      if (liveOpt) {
        if (performance.now() - armedAt > 900) {
          clearTerminalAskStop(view);
          return;
        }
        scheduleNext();
        return;
      }
      const receipts = scope.querySelectorAll('[data-testid="ask-question-entry-readonly"]');
      if (receipts.length > baseReceipts) {
        const lastR = receipts[receipts.length - 1];
        const ansEl = lastR && lastR.lastElementChild;
        const ansTxt = ansEl && ansEl !== lastR.firstElementChild ? String(ansEl.textContent || "").trim() : "";
        if (ansTxt && (/\(write-in\)/i.test(ansTxt) || (_bus.isTerminalNoOpChoice && !_bus.isTerminalNoOpChoice(ansTxt)))) {
          clearTerminalAskStop(view);
          return;
        }
        if (!receiptSeenAt) receiptSeenAt = performance.now();
      } else if (!receiptSeenAt && performance.now() - armedAt >= 180) {
        receiptSeenAt = performance.now();
      }
      const cancelBtn = view.querySelector(
        '[data-testid="input-cancel-button"], button.agy-stop-button, button[data-tooltip-id="input-send-button-cancel-tooltip"]'
      );
      const hasDoneBar = !!scope.querySelector('[data-testid="cascade-system-message-toolbar"], fieldset[aria-label="Response actions"]');
      if (hasDoneBar && !cancelBtn) {
        clearTerminalAskStop(view);
        return;
      }
      if (receiptSeenAt > 0 && performance.now() - receiptSeenAt >= 65 && cancelBtn) {
        clearTerminalAskStop(view);
        try {
          cancelBtn.click();
        } catch {}
        const flushTid = window.setTimeout(() => {
          pendingAskStopTimers.delete(flushTid);
          if (!view.isConnected) return;
          if (_bus.statusKick) _bus.statusKick();
          if (_bus.syncStepPlans) _bus.syncStepPlans(view);
          const qCard = view.querySelector('[data-testid="queued-messages-card"]');
          if (qCard) {
            const sendNow = qCard.querySelector(
              'button[aria-label*="send" i], button[aria-label*="发送"], button[data-testid*="send" i], button[data-tooltip-id*="send" i]'
            );
            if (sendNow && !sendNow.disabled) {
              try {
                sendNow.click();
              } catch {}
            }
          }
        }, 180);
        pendingAskStopTimers.add(flushTid);
        return;
      }
      scheduleNext();
    };
    scheduleNext();
  };

  const onAskCardEvent = (event) => {
    const tgt = event && event.target;
    if (!tgt || !tgt.closest) return;
    const card = tgt.closest('[data-cd-ask-card="1"], [data-cd-ask-frame="1"]');
    if (!card) return;
    const isMulti = card.getAttribute("data-cd-ask-multi") === "1";
    if (!isMulti) {
      if (tgt.closest('[data-cd-ask-writein-row="1"], [data-testid="ask-question-writein"]')) {
        card._cdWriteInSuppressedByOption = false;
        card._cdPickedNoOp = false;
      } else if (
        (event.type === "pointerdown" || event.type === "click" || event.type === "change") &&
        tgt.closest('[data-testid="ask-question-option"]')
      ) {
        card._cdWriteInSuppressedByOption = true;
        const ta = card.querySelector('[data-testid="ask-question-writein"]');
        if (ta && document.activeElement === ta) ta.blur();
        card.removeAttribute("data-cd-writein-active");
      }
    }
    if (event.type === "click" && isSingleQuestionAskCard(card) && card.getAttribute("data-cd-writein-active") !== "1") {
      const optEl = tgt.closest('[data-testid="ask-question-option"]');
      if (optEl) {
        const optTxt = readAskOptionCleanText(optEl);
        card._cdPickedNoOp = !!(_bus.isTerminalNoOpChoice && _bus.isTerminalNoOpChoice(optTxt));
        if (card._cdPickedNoOp && !card.querySelector('[data-testid="interaction-continue-button"]')) {
          armTerminalAskStop(card.closest('[data-testid="conversation-view"]'));
        }
      } else if (tgt.closest('[data-testid="interaction-continue-button"]')) {
        const selOpt = card.querySelector('[data-testid="ask-question-option"][data-cd-ask-sel="1"]');
        const selTxt = selOpt ? readAskOptionCleanText(selOpt) : "";
        if ((selTxt && _bus.isTerminalNoOpChoice && _bus.isTerminalNoOpChoice(selTxt)) || (!selOpt && card._cdPickedNoOp)) {
          armTerminalAskStop(card.closest('[data-testid="conversation-view"]'));
        }
      }
    }
    scheduleAskCardSync(card);
  };
  const onAskCardKeydown = (event) => {
    if (!event || event.key !== "Enter" || event.shiftKey || event.isComposing) return;
    const tgt = event.target;
    if (!tgt || !tgt.closest || tgt.closest('[data-testid="ask-question-writein"]')) return;
    const card = tgt.closest('[data-cd-ask-card="1"], [data-cd-ask-frame="1"]');
    if (!card || !isSingleQuestionAskCard(card) || card.getAttribute("data-cd-writein-active") === "1") return;
    const selOpt = card.querySelector('[data-testid="ask-question-option"][data-cd-ask-sel="1"]');
    const selTxt = selOpt ? readAskOptionCleanText(selOpt) : "";
    if ((selTxt && _bus.isTerminalNoOpChoice && _bus.isTerminalNoOpChoice(selTxt)) || (!selOpt && card._cdPickedNoOp)) {
      armTerminalAskStop(card.closest('[data-testid="conversation-view"]'));
    }
  };
  document.addEventListener("change", onAskCardEvent, true);
  document.addEventListener("input", onAskCardEvent, true);
  document.addEventListener("click", onAskCardEvent, true);
  document.addEventListener("pointerdown", onAskCardEvent, true);
  document.addEventListener("focusin", onAskCardEvent, true);
  document.addEventListener("focusout", onAskCardEvent, true);
  document.addEventListener("keydown", onAskCardKeydown, true);
  _bus.classHandlers.push((el) => {
    const tid = el.getAttribute("data-testid") || "";
    if (tid === "ask-question-option" || el.hasAttribute("data-cd-ask-writein-row")) {
      const card = el.closest('[data-cd-ask-card="1"], [data-cd-ask-frame="1"]');
      if (card) scheduleAskCardSync(card);
    }
  });
  const isViewReadyForLiveAnims = (view) => {
    if (!view || !view.isConnected) return false;
    if (view.hasAttribute("data-cd-switching") || view.hasAttribute("data-cd-hydrating")) return false;
    const now = performance.now();
    const curCid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    if (!view._cdCidEnteredAt || view._cdAnimCid !== curCid) {
      view._cdAnimCid = curCid;
      view._cdCidEnteredAt = now;
      if (view._cdUserSentAt && now - view._cdUserSentAt < 6000) return true;
      return false;
    }
    if (view._cdUserSentAt && now - view._cdUserSentAt < 6000) return true;
    if (now - view._cdCidEnteredAt < 900) return false;
    if (view._cdSwitchSettledAt && now - view._cdSwitchSettledAt < 900) return false;
    return true;
  };
  _bus.isViewReadyForLiveAnims = isViewReadyForLiveAnims;

  const getActiveSwitchView = () => {
    const views = document.querySelectorAll('[data-testid="conversation-view"]');
    if (views.length === 1) return views[0];
    for (let i = 0; i < views.length; i++) {
      if (!views[i].closest("[data-pane-unfocused]")) return views[i];
    }
    return views[0] || null;
  };

  const cancelSwitchBounceAnims = (view) => {
    const gap = view && view.querySelector && view.querySelector('[data-quotable-root="true"] > .gap-y-3');
    if (!gap) return;
    try {
      const kids = gap.children;
      for (let k = 0; k < kids.length; k++) {
        const row = kids[k];
        if (!row || typeof row.getAnimations !== "function") continue;
        const anims = row.getAnimations();
        for (let i = 0; i < anims.length; i++) {
          const a = anims[i];
          if (!a || a.animationName || a.transitionProperty) continue;
          a.finish();
        }
      }
    } catch {}
  };

  const clearRowsEnter = (view) => {
    if (!view) return;
    if (view._cdRowsEnterTimer) {
      window.clearTimeout(view._cdRowsEnterTimer);
      view._cdRowsEnterTimer = 0;
    }
    if (view._cdRowsEnterEl && view._cdRowsEnterEnd) {
      view._cdRowsEnterEl.removeEventListener("animationend", view._cdRowsEnterEnd);
    }
    view._cdRowsEnterEl = null;
    view._cdRowsEnterEnd = null;
    if (view.hasAttribute("data-cd-rows-enter")) view.removeAttribute("data-cd-rows-enter");
  };

  const setViewHydrating = (view, on) => {
    if (!view) return;
    const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
    if (on) {
      if (view.getAttribute("data-cd-hydrating") !== "1") view.setAttribute("data-cd-hydrating", "1");
      if (vp && vp.getAttribute("data-cd-vp-hydrating") !== "1") vp.setAttribute("data-cd-vp-hydrating", "1");
    } else {
      if (view.hasAttribute("data-cd-hydrating")) view.removeAttribute("data-cd-hydrating");
      if (vp && vp.hasAttribute("data-cd-vp-hydrating")) vp.removeAttribute("data-cd-vp-hydrating");
    }
  };

  const syncViewOddWidth = (view, vp) => {
    if (!view || !vp || !vp.isConnected) return;
    const w = Math.round(vp.offsetWidth);
    if (w <= 0) return;
    const cs = getComputedStyle(view);
    const navRes = Math.round(parseFloat(cs.getPropertyValue("--conversation-nav-reserve")) || 0);
    const ovRes = Math.round(parseFloat(cs.getPropertyValue("--overview-panel-reserve")) || 0);
    const odd = ((w - navRes - ovRes) & 1) === 1;
    if (odd !== (view.getAttribute("data-cd-odd-w") === "1")) {
      if (odd) view.setAttribute("data-cd-odd-w", "1");
      else view.removeAttribute("data-cd-odd-w");
    }
  };

  let cachedTrajPool = null;
  const warmSubs = new Map();
  const visitedCids = new Set();
  const MAX_WARM_SUBS = 64;
  const idleWarmTimers = [];
  let prewarmSbEl = null;
  let prewarmSbScrollTimer = 0;
  const findTrajectoriesPool = () => {
    if (cachedTrajPool && typeof cachedTrajPool.subscribe === "function" && typeof cachedTrajPool.getAgentStates === "function") {
      return cachedTrajPool;
    }
    const anchor =
      document.querySelector('[data-testid="conversation-view"]') ||
      document.querySelector("[data-main-content-body]") ||
      document.querySelector('[data-testid="conversation-list-sidebar"]');
    if (!anchor) return null;
    const fk = Object.keys(anchor).find((k) => k.startsWith("__reactFiber$"));
    let cur = fk ? anchor[fk] : null;
    for (let i = 0; cur && i < 220; i++, cur = cur.return) {
      const val = cur.memoizedProps && cur.memoizedProps.value;
      if (
        val &&
        typeof val === "object" &&
        typeof val.subscribe === "function" &&
        typeof val.peek === "function" &&
        typeof val.getAgentStates === "function"
      ) {
        cachedTrajPool = val;
        return val;
      }
    }
    return null;
  };
  const warmCascade = (rawCid) => {
    const rawTrim = String(rawCid || "").trim();
    const cid = rawTrim.toLowerCase();
    if (!cid || cid === "conversation" || cid.indexOf("+") !== -1) return false;
    if (warmSubs.has(cid)) {
      const rec = warmSubs.get(cid);
      rec.at = performance.now();
      warmSubs.delete(cid);
      warmSubs.set(cid, rec);
      return true;
    }
    const pool = findTrajectoriesPool();
    if (!pool) return false;
    let sub = null;
    try {
      sub = pool.subscribe(rawTrim);
    } catch {
      return false;
    }
    if (!sub || typeof sub.unsubscribe !== "function") return false;
    warmSubs.set(cid, { sub, at: performance.now() });
    const activeCids = new Set();
    document.querySelectorAll('[data-testid="conversation-view"]').forEach((v) => {
      const vc = (v.getAttribute("data-cascade-id") || "").trim().toLowerCase();
      if (vc) activeCids.add(vc);
    });
    for (const [oldCid, rec] of warmSubs) {
      if (warmSubs.size <= MAX_WARM_SUBS) break;
      if (oldCid === cid || activeCids.has(oldCid)) continue;
      warmSubs.delete(oldCid);
      try {
        rec.sub.unsubscribe();
      } catch {}
    }
    return true;
  };
  const isCascadeWarmInPool = (rawCid) => {
    const cid = String(rawCid || "").trim().toLowerCase();
    if (!cid || cid === "conversation") return false;
    const pool = findTrajectoriesPool();
    if (!pool || typeof pool.peek !== "function") return true;
    let prov = null;
    try {
      prov = pool.peek(cid);
    } catch {}
    if (!prov && typeof pool.getAgentStates === "function") {
      try {
        const states = pool.getAgentStates();
        if (states && typeof states.get === "function") {
          const rec = states.get(cid);
          prov = rec && rec.provider;
        }
      } catch {}
    }
    if (!prov || typeof prov.getState !== "function") return false;
    try {
      const st = prov.getState();
      return !!(st && Array.isArray(st.turns) && st.turns.length > 0);
    } catch {
      return false;
    }
  };
  const schedulePinnedPrewarm = (initialDelayMs) => {
    if (document.hidden) return;
    const sb = document.querySelector('[data-testid="conversation-list-sidebar"]');
    const sbRect = sb && sb.getBoundingClientRect ? sb.getBoundingClientRect() : null;
    const rows = (sb || document).querySelectorAll('[data-testid="conversation-row-sidebar"][data-cascade-id]');
    const targets = [];
    const seen = new Set();
    for (let i = 0; i < rows.length && targets.length < 42; i++) {
      const r = rows[i];
      if (r.getAttribute("data-selected") === "true") continue;
      const c = (r.getAttribute("data-cascade-id") || "").trim();
      const lc = c.toLowerCase();
      if (!lc || seen.has(lc) || warmSubs.has(lc)) continue;
      if (sbRect && sbRect.height > 80) {
        const rr = r.getBoundingClientRect();
        if (rr.height > 0 && (rr.bottom < sbRect.top - 160 || rr.top > sbRect.bottom + 360)) continue;
      }
      seen.add(lc);
      targets.push(c);
    }
    const baseDelay = typeof initialDelayMs === "number" ? initialDelayMs : 400;
    for (let i = 0; i < targets.length; i++) {
      const tCid = targets[i];
      const tid = window.setTimeout(() => {
        if (!document.hidden) warmCascade(tCid);
      }, baseDelay + i * 80);
      idleWarmTimers.push(tid);
    }
  };
  const onSidebarPrewarmScroll = () => {
    if (document.hidden) return;
    if (prewarmSbScrollTimer) window.clearTimeout(prewarmSbScrollTimer);
    prewarmSbScrollTimer = window.setTimeout(() => {
      prewarmSbScrollTimer = 0;
      schedulePinnedPrewarm(80);
    }, 320);
  };
  const bindSidebarPrewarmScroll = () => {
    const sb = document.querySelector('[data-testid="conversation-list-sidebar"]');
    if (!sb || sb === prewarmSbEl) return;
    if (prewarmSbEl) prewarmSbEl.removeEventListener("scroll", onSidebarPrewarmScroll, true);
    prewarmSbEl = sb;
    sb.addEventListener("scroll", onSidebarPrewarmScroll, { capture: true, passive: true });
    schedulePinnedPrewarm(500);
  };

  const syncViewComposerReserve = (view) => {
    if (!view || !view.isConnected) return;
    const lastCh = view.lastElementChild;
    const region =
      lastCh && lastCh.classList && lastCh.classList.contains("flex-shrink-0")
        ? lastCh
        : view.querySelector(":scope > .flex-shrink-0");
    if (!region) return;
    const st = viewState.get(view);
    if (st && st.region === region && st.h > 0) {
      if (!st.floor || !st.floor.isConnected || !st.floor.style.height) {
        applyComposerReserve(view, st, st.h);
      }
      return;
    }
    if (view.hasAttribute("data-cd-switching") && lastKnownComposerH > 0) {
      applyComposerReserve(view, st && st.region === region ? st : null, lastKnownComposerH);
      return;
    }
    const h = Math.round(region.getBoundingClientRect().height);
    if (h > 0) {
      applyComposerReserve(view, st && st.region === region ? st : null, h);
    }
  };

  const finishViewSwitch = (view) => {
    if (!view) return;
    if (view._cdHydrateTimer) {
      window.clearTimeout(view._cdHydrateTimer);
      view._cdHydrateTimer = 0;
    }
    if (view._cdSwitchEndTimer) {
      window.clearTimeout(view._cdSwitchEndTimer);
      view._cdSwitchEndTimer = 0;
    }
    if (view._cdSettleRaf) {
      window.cancelAnimationFrame(view._cdSettleRaf);
      view._cdSettleRaf = 0;
    }
    clearRowsEnter(view);
    view._cdSwitchingUntil = 0;
    view._cdSettleGuardUntil = 0;
    view._cdSwitchTargetCid = "";
    view._cdSwitchPressAt = 0;
    view._cdSwitchSettled = false;
    view._cdBodySeenAt = 0;
    view._cdStableSince = 0;
    view._cdLastSettleH = -1;
    view._cdColdGated = false;
    view._cdPreparedCid = "";
    view._cdPostSwitchCid = "";
    if (view._cdPostSwitchRaf) {
      window.cancelAnimationFrame(view._cdPostSwitchRaf);
      view._cdPostSwitchRaf = 0;
    }
    settlingViews.delete(view);
    const finNow = performance.now();
    const finCid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    view._cdSwitchSettledAt = finNow;
    view._cdAnimCid = finCid;
    if (!view._cdCidEnteredAt) view._cdCidEnteredAt = finNow;
    setViewHydrating(view, false);
    if (view.hasAttribute("data-cd-switching")) view.removeAttribute("data-cd-switching");
    if (view.isConnected) syncEmbedLifecycleForView(view);
  };

  const COLD_SETTLE_STABLE_MS = 16;
  const COLD_SETTLE_CAP_MS = 64;
  const COLD_EMBED_CAP_MS = 120;
  const COLD_OLDER_FILL_CAP_MS = 110;
  const hasRealTurnSteps = (view) => {
    if (!view) return false;
    if (
      view.querySelector(
        '[data-quotable-root="true"] [data-testid="user-message"], [data-quotable-root="true"] [data-testid="agent-response"], [data-quotable-root="true"] [data-turn-content]'
      )
    ) {
      return true;
    }
    const rows = view.querySelectorAll(
      '[data-quotable-root="true"] > .gap-y-3 > :not([data-testid="hidden-slice-loading"]):not(.animate-pulse):not([role="status"]):not([data-ag-plugin-ui])'
    );
    for (let i = 0; i < rows.length; i++) {
      if (rows[i].offsetHeight >= 16) return true;
    }
    return false;
  };
  const hasPendingColdAssets = (view, vp) => {
    let pendingEmbed = false;
    let pendingImg = false;
    let pendingOlderFill = false;
    if (!view._cdNavDetached && hasOlderMessagesAvailable(view) && vp) {
      const nowNat = performance.now();
      const useCachedNat =
        view._cdLastNaturalAt > 0 &&
        nowNat - view._cdLastNaturalAt < 24 &&
        typeof view._cdLastNaturalH === "number" &&
        typeof view._cdLastNaturalVpH === "number";
      const vpH = useCachedNat ? view._cdLastNaturalVpH : vp.clientHeight;
      if (vpH > 120) {
        const gapEl = view.querySelector('[data-quotable-root="true"] > .gap-y-3');
        const naturalH = useCachedNat ? view._cdLastNaturalH : measureVpNaturalContentH(view, vp, gapEl);
        const loadBtn = view.querySelector('[data-testid="load-older-messages-button"]');
        const olderBusy =
          !!(loadBtn && loadBtn.getAttribute("aria-busy") === "true") ||
          !!view.querySelector('[data-testid="load-more-status-pill"]');
        if (
          naturalH <= vpH + 24 &&
          (olderBusy || !view._cdBodySeenAt || nowNat - view._cdBodySeenAt < COLD_OLDER_FILL_CAP_MS)
        ) {
          pendingOlderFill = true;
        }
      }
    }
    const latestTurn = view.querySelector('[data-turn-content="latest"]');
    if (latestTurn) {
      const hasReadyTail = !!latestTurn.querySelector('.cd-turn-tail-embed[data-cd-embed-ready="1"]:not([data-cd-embed-hidden="1"])');
      if (latestTurn.querySelector(EMBED_LOADING_PLACEHOLDER_SEL) && !hasReadyTail) {
        pendingEmbed = true;
      }
      if (!pendingEmbed) {
        const embeds = latestTurn.querySelectorAll('[data-testid="agent-embed"], .cd-turn-tail-embed');
        for (let i = 0; i < embeds.length; i++) {
          const em = embeds[i];
          if (
            em.getAttribute("data-cd-embed-hidden") === "1" ||
            em.getAttribute("data-cd-embed-docked") === "1" ||
            em.getAttribute("data-cd-embed-ready") === "1"
          ) {
            continue;
          }
          if (em.querySelector('iframe[data-testid="agent-embed-iframe"], iframe')) {
            pendingEmbed = true;
            break;
          }
        }
      }
    }
    if (latestTurn) {
      const imgs = latestTurn.querySelectorAll("img");
      for (let i = 0; i < imgs.length; i++) {
        const im = imgs[i];
        if (!im.complete && !im.hasAttribute("data-cd-img-hold") && !im.getAttribute("height") && !(im.offsetHeight > 0)) {
          pendingImg = true;
          break;
        }
      }
    }
    return { pendingEmbed, pendingImg, pendingOlderFill };
  };
  const schedulePostSwitchPolish = (view, cid) => {
    if (!view || !view.isConnected) return;
    if (cid && view._cdPostSwitchCid === cid) return;
    view._cdPostSwitchCid = cid || "";
    if (view._cdPostSwitchRaf) window.cancelAnimationFrame(view._cdPostSwitchRaf);
    view._cdPostSwitchRaf = window.requestAnimationFrame(() => {
      view._cdPostSwitchRaf = 0;
      if (!view.isConnected) return;
      const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
      let preW = 0;
      let preNavRes = 0;
      let preOvRes = 0;
      if (vp) {
        preW = Math.round(vp.offsetWidth);
        if (preW > 0) {
          const cs = getComputedStyle(view);
          preNavRes = Math.round(parseFloat(cs.getPropertyValue("--conversation-nav-reserve")) || 0);
          preOvRes = Math.round(parseFloat(cs.getPropertyValue("--overview-panel-reserve")) || 0);
        }
      }
      const ovChanged = _bus.railSyncOverview ? !!_bus.railSyncOverview() : false;
      if (_bus.railKick) _bus.railKick();
      if (vp) {
        if (ovChanged) {
          syncViewOddWidth(view, vp);
        } else if (preW > 0) {
          const odd = ((preW - preNavRes - preOvRes) & 1) === 1;
          if (odd !== (view.getAttribute("data-cd-odd-w") === "1")) {
            if (odd) view.setAttribute("data-cd-odd-w", "1");
            else view.removeAttribute("data-cd-odd-w");
          }
        }
      }
      if (!cid || view._cdPreparedCid !== cid) {
        syncStepPlans(view);
      }
      if (view._cdIdlePolishTimer) {
        window.clearTimeout(view._cdIdlePolishTimer);
        view._cdIdlePolishTimer = 0;
      }
      const runIdleSweep = () => {
        view._cdIdlePolishTimer = 0;
        if (!view.isConnected || document.hidden || view.hasAttribute("data-cd-switching")) return;
        if (document.querySelector('[data-testid="pointer-drag-shield"]')) return;
        const curVp = view.querySelector('[data-testid="autoscroll-viewport"]');
        if (curVp) sanitizeEscapedCurrencyCodes(curVp);
        upgradeLargeUserMessages(view);
        syncViewAuxTags(view);
      };
      if (typeof window.requestIdleCallback === "function") {
        view._cdIdlePolishTimer = window.setTimeout(runIdleSweep, 140);
        window.requestIdleCallback(() => {
          if (view._cdIdlePolishTimer) {
            window.clearTimeout(view._cdIdlePolishTimer);
            runIdleSweep();
          }
        }, { timeout: 120 });
      } else {
        view._cdIdlePolishTimer = window.setTimeout(runIdleSweep, 48);
      }
    });
  };

  const prepareSwitchSilent = (view) => {
    if (!view || !view.isConnected) return null;
    const curCid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    const firstForCid = !curCid || view._cdPreparedCid !== curCid;
    if (firstForCid && _bus.railSyncOverview) _bus.railSyncOverview();
    syncViewComposerReserve(view);
    if (firstForCid) {
      if (curCid) view._cdPreparedCid = curCid;
      const qr = view.querySelector('[data-quotable-root="true"]');
      if (qr) {
        const gap = qr.firstElementChild;
        const hr = gap && gap.classList && gap.classList.contains("gap-y-3") ? gap.nextElementSibling : qr.querySelector(":scope > .gap-y-3")?.nextElementSibling;
        const sp = hr && hr.classList && hr.classList.contains("h-px") ? hr.nextElementSibling : null;
        if (sp && sp.tagName === "DIV" && !sp.hasAttribute("data-testid") && sp.getAttribute("data-cd-tail-spacer") !== "1") {
          sp.setAttribute("data-cd-tail-spacer", "1");
        }
      }
    }
    if (_bus.syncNewDividerImmediate) _bus.syncNewDividerImmediate(view);
    const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
    if (firstForCid && vp) {
      const refG = vp.querySelector(":scope > .mx-auto > div");
      if (refG && refG.style && refG.style.minHeight) refG.style.minHeight = "";
    }
    if (vp) {
      markAsyncImages(vp);
      if (vp.querySelector('[data-testid="agent-embed"]')) evalEmbeds(vp);
      syncEmbedLifecycleForView(view);
    } else {
      syncEmbedLifecycleForView(view);
    }
    if (firstForCid) {
      upgradeLargeUserMessages(view, true);
      syncStepPlans(view);
      cancelSwitchBounceAnims(view);
    }
    if (vp && !view._cdNavDetached) {
      vp._cdLastDomShiftAt = performance.now();
      syncOlderUnderfillPad(view, vp);
      const content = getScrollContentEl(vp);
      const meta = content ? contentState.get(content) : null;
      pinBottomExact(vp, content, meta, false);
    }
    return vp;
  };

  const isSwitchFastReady = (view, curCid) => {
    if (!curCid || !isCascadeWarmInPool(curCid)) return false;
    const latestTurn = view.querySelector('[data-turn-content="latest"]');
    if (latestTurn && latestTurn.querySelector(EMBED_LOADING_PLACEHOLDER_SEL)) {
      const hasReadyTail = !!latestTurn.querySelector('.cd-turn-tail-embed[data-cd-embed-ready="1"]:not([data-cd-embed-hidden="1"])');
      if (!hasReadyTail) return false;
    }
    return true;
  };

  const pinAndRevealSwitch = (view, preVp) => {
    if (!view || !view.isConnected) return;
    if (view._cdHydrateTimer) {
      window.clearTimeout(view._cdHydrateTimer);
      view._cdHydrateTimer = 0;
    }
    if (view._cdSettleRaf) {
      window.cancelAnimationFrame(view._cdSettleRaf);
      view._cdSettleRaf = 0;
    }
    const now = performance.now();
    const curCid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    const pendingSw = _bus.pendingSwitchTarget;
    if (pendingSw && (!pendingSw.cid || pendingSw.cid === curCid)) {
      _bus.pendingSwitchTarget = null;
    }
    const waitMs = view._cdSwitchPressAt ? now - view._cdSwitchPressAt : 0;
    view._cdSwitchSettled = true;
    view._cdSwitchSettledAt = now;
    view._cdAnimCid = curCid;
    view._cdCidEnteredAt = now;
    view._cdSwitchPressAt = 0;
    view._cdColdGated = false;
    const isHome = !!view.querySelector('[data-testid="home-greeting"]');
    const vp = preVp !== undefined ? preVp : prepareSwitchSilent(view);
    if (vp && !view._cdNavDetached) {
      const content = getScrollContentEl(vp);
      const meta = content ? contentState.get(content) : null;
      if (meta) meta.enteredAt = now;
    }
    if (!isHome && curCid && curCid !== "conversation") {
      visitedCids.add(curCid);
      warmCascade(curCid);
    }
    const wasHydrating = view.getAttribute("data-cd-hydrating") === "1";
    setViewHydrating(view, false);
    clearRowsEnter(view);
    if (!isHome && !view._cdNavDetached && wasHydrating && waitMs >= 100) {
      const rowsEl = view.querySelector('[data-quotable-root="true"] > .gap-y-3');
      if (rowsEl) {
        view.setAttribute("data-cd-rows-enter", "1");
        const onEnd = (ev) => {
          if (ev && ev.target !== rowsEl) return;
          clearRowsEnter(view);
        };
        view._cdRowsEnterEl = rowsEl;
        view._cdRowsEnterEnd = onEnd;
        rowsEl.addEventListener("animationend", onEnd);
        view._cdRowsEnterTimer = window.setTimeout(() => clearRowsEnter(view), 180);
      }
    }
    schedulePostSwitchPolish(view, curCid);
    if (view._cdSwitchEndTimer) window.clearTimeout(view._cdSwitchEndTimer);
    if (view._cdNavDetached) {
      finishViewSwitch(view);
      return;
    }
    view._cdSwitchingUntil = now + 260;
    view._cdSettleGuardUntil = now + 1400;
    settlingViews.add(view);
    view._cdSwitchEndTimer = window.setTimeout(() => {
      view._cdSwitchEndTimer = 0;
      if (!view.isConnected) return;
      if (view.hasAttribute("data-cd-switching")) view.removeAttribute("data-cd-switching");
      setViewHydrating(view, false);
      view._cdSwitchingUntil = 0;
      view._cdSwitchSettled = false;
      syncEmbedLifecycleForView(view);
      scheduleIdleUmSweep();
    }, 260);
  };

  const stepSwitchSettle = (view, fromMicrotask) => {
    if (!fromMicrotask) view._cdSettleRaf = 0;
    if (!view || !view.isConnected || view._cdSwitchSettled || !view.hasAttribute("data-cd-switching")) return;
    if (view._cdNavDetached) {
      pinAndRevealSwitch(view);
      return;
    }
    const curCid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    const target = view._cdSwitchTargetCid || "";
    const targetMatched = !target || curCid === target;
    if (!targetMatched) return;
    const isHome = !!view.querySelector('[data-testid="home-greeting"]');
    if (isHome) {
      pinAndRevealSwitch(view);
      return;
    }
    const hasSteps = hasRealTurnSteps(view);
    if (hasSteps) {
      const now = performance.now();
      const vp = prepareSwitchSilent(view);
      if (isSwitchFastReady(view, curCid, vp)) {
        pinAndRevealSwitch(view, vp);
        return;
      }
      if (!view._cdBodySeenAt) {
        view._cdBodySeenAt = now;
        view._cdStableSince = 0;
        view._cdLastSettleH = -1;
      }
      const content = getScrollContentEl(vp);
      const curH = content ? Math.round(content.offsetHeight) : 0;
      const pending = hasPendingColdAssets(view, vp);
      const hasPending = pending.pendingEmbed || pending.pendingImg || pending.pendingOlderFill;
      const elapsedBody = now - view._cdBodySeenAt;
      const capMs = pending.pendingOlderFill
        ? COLD_OLDER_FILL_CAP_MS
        : pending.pendingEmbed
          ? COLD_EMBED_CAP_MS
          : COLD_SETTLE_CAP_MS;
      if (curH > 0) {
        if (curH !== view._cdLastSettleH) {
          view._cdLastSettleH = curH;
          view._cdStableSince = hasPending ? 0 : now;
        } else if (!hasPending && !view._cdStableSince) {
          view._cdStableSince = now;
        }
      } else {
        view._cdLastSettleH = -1;
        view._cdStableSince = 0;
      }
      const stableReady = !hasPending && view._cdStableSince > 0 && now - view._cdStableSince >= COLD_SETTLE_STABLE_MS;
      if (stableReady || elapsedBody >= capMs) {
        pinAndRevealSwitch(view, vp);
        return;
      }
      view._cdColdGated = true;
      if (vp) setViewHydrating(view, true);
      if (!view._cdSettleRaf) {
        view._cdSettleRaf = window.requestAnimationFrame(() => stepSwitchSettle(view, false));
      }
      return;
    }
    if (!hasSteps) {
      if (view.querySelector('[data-testid="autoscroll-viewport"]')) {
        setViewHydrating(view, true);
      }
    }
    if (!fromMicrotask && !view._cdSettleRaf) {
      view._cdSettleRaf = window.requestAnimationFrame(() => stepSwitchSettle(view, false));
    }
  };

  const scheduleSwitchSettle = (view) => {
    if (!view || view._cdSettleRaf) return;
    view._cdSettleRaf = window.requestAnimationFrame(() => stepSwitchSettle(view, false));
  };

  const armViewSwitch = (view, targetCid) => {
    if (!view) return;
    if (view._cdHydrateTimer) window.clearTimeout(view._cdHydrateTimer);
    if (view._cdSwitchEndTimer) window.clearTimeout(view._cdSwitchEndTimer);
    if (view._cdSettleRaf) {
      window.cancelAnimationFrame(view._cdSettleRaf);
      view._cdSettleRaf = 0;
    }
    clearSendCushion(view);
    clearRowsEnter(view);
    const now = performance.now();
    const normTarget = (targetCid || "").trim().toLowerCase();
    const pendingSw = _bus.pendingSwitchTarget;
    const pressAt =
      pendingSw && now - pendingSw.at < 1500 && (!pendingSw.cid || !normTarget || pendingSw.cid === normTarget)
        ? pendingSw.at
        : now;
    view._cdNavDetached = false;
    view._cdNavGuardUntil = 0;
    const prevVp = view.querySelector('[data-testid="autoscroll-viewport"]');
    if (prevVp) {
      prevVp._cdLastUserInputAt = 0;
      resetVpScrollGuard(prevVp);
      syncVpPinned(prevVp, true);
    }
    view._cdSwitchedAt = now;
    view._cdAnimCid = normTarget || (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    view._cdCidEnteredAt = now;
    view._cdSwitchPressAt = pressAt;
    view._cdSwitchSettled = false;
    view._cdSwitchingUntil = now + 1800;
    view._cdSettleGuardUntil = now + 1800;
    view._cdSwitchTargetCid = normTarget;
    view._cdBodySeenAt = 0;
    view._cdStableSince = 0;
    view._cdLastSettleH = -1;
    view._cdColdGated = false;
    view._cdPreparedCid = "";
    view._cdPostSwitchCid = "";
    settlingViews.add(view);
    if (view.getAttribute("data-cd-switching") !== "1") view.setAttribute("data-cd-switching", "1");
    const curCid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    const targetMatched = !normTarget || curCid === normTarget;
    const leaveAlreadyDone = !!(
      pendingSw &&
      pendingSw.leavePrepared &&
      now - pendingSw.at < 120 &&
      (!pendingSw.cid || !normTarget || pendingSw.cid === normTarget)
    );
    if (curCid && normTarget && curCid !== normTarget && !leaveAlreadyDone) {
      if (_bus.snapshotNewDividerBeforeLeave) _bus.snapshotNewDividerBeforeLeave(view);
      if (_bus.captureTargetUnread) _bus.captureTargetUnread(normTarget);
      parkTailEmbeds(view);
    }
    if (targetMatched) {
      const isHome = !!view.querySelector('[data-testid="home-greeting"]');
      if (isHome) {
        pinAndRevealSwitch(view);
        return;
      }
      if (hasRealTurnSteps(view)) {
        stepSwitchSettle(view, true);
      } else if (view.querySelector('[data-testid="autoscroll-viewport"]')) {
        setViewHydrating(view, true);
      }
    } else {
      setViewHydrating(view, false);
    }
    if (!view._cdSwitchSettled) {
      if (targetMatched) scheduleSwitchSettle(view);
      view._cdHydrateTimer = window.setTimeout(() => {
        if (!view._cdSwitchSettled) pinAndRevealSwitch(view);
      }, 1200);
      view._cdSwitchEndTimer = window.setTimeout(() => finishViewSwitch(view), 1800);
    }
  };

  const beginCascadeSwitch = (targetCid) => {
    const view = getActiveSwitchView();
    if (!view) return;
    const curCid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    const normTarget = (targetCid || "").trim().toLowerCase();
    if (normTarget && normTarget === curCid) return;
    armViewSwitch(view, normTarget);
  };

  const checkSwitchProgress = () => {
    const now = performance.now();
    const pendingSw = _bus.pendingSwitchTarget;
    if (pendingSw && now - pendingSw.at < 1500) {
      const allViews = document.querySelectorAll('[data-testid="conversation-view"]');
      for (let i = 0; i < allViews.length; i++) {
        const v = allViews[i];
        const vCid = (v.getAttribute("data-cascade-id") || "").trim().toLowerCase();
        if (
          vCid &&
          vCid !== "conversation" &&
          (!pendingSw.cid || vCid === pendingSw.cid) &&
          !v.hasAttribute("data-cd-switching") &&
          !v._cdSwitchSettled
        ) {
          armViewSwitch(v, vCid);
        }
      }
    }
    const views = document.querySelectorAll('[data-testid="conversation-view"][data-cd-switching="1"]');
    for (let i = 0; i < views.length; i++) {
      const view = views[i];
      if (view._cdNavDetached || now > (view._cdSwitchingUntil || 0)) {
        finishViewSwitch(view);
        continue;
      }
      if (!view._cdSwitchSettled) {
        stepSwitchSettle(view, true);
      }
    }
  };

  const ESCAPED_CURRENCY_CODE_RE =
    /^(?:[~≈±+\-]?\s*\\\$\d[\d,]*(?:\.\d+)?(?:[kKmMbB]|\/(?:mo|yr|month|year|天|月|年))?(?:\s*(?:USD|USDT|CAD|AUD|SGD|HKD))?)(?:\s*(?:\/|~|-|–|—|→|←|↔|⇒|->|=>|\+|±|vs\.?|至|到|\||,|、)\s*[~≈±+\-]?\s*\\\$\d[\d,]*(?:\.\d+)?(?:[kKmMbB]|\/(?:mo|yr|month|year|天|月|年))?(?:\s*(?:USD|USDT|CAD|AUD|SGD|HKD))?)*$/;

  const sanitizeSingleCurrencyCode = (code) => {
    const tn = code.firstChild;
    if (!tn || tn !== code.lastChild || tn.nodeType !== 3) return;
    const raw = tn.nodeValue || "";
    if (raw.indexOf("\\$") === -1) return;
    if (!code.closest || !code.closest("[data-markdown-root]") || code.closest("pre, .md-code-surface")) return;
    if (!ESCAPED_CURRENCY_CODE_RE.test(raw.trim())) return;
    if (typeof code._cdOrigEscCode !== "string") code._cdOrigEscCode = raw;
    tn.nodeValue = raw.replace(/\\\$(?=\d)/g, "$");
  };

  const sanitizeEscapedCurrencyCodes = (root) => {
    const scope = root && root.nodeType === 1 ? root : document;
    if (scope.tagName === "CODE") {
      sanitizeSingleCurrencyCode(scope);
      return;
    }
    if (!scope.querySelectorAll) return;
    const codes = scope.querySelectorAll(
      scope === document ? '[data-testid="conversation-view"] [data-markdown-root] code' : "code"
    );
    for (let i = 0; i < codes.length; i++) sanitizeSingleCurrencyCode(codes[i]);
  };
  const markAsyncImages = (root) => {
    const scope = root && root.nodeType === 1 ? root : document;
    if (scope.tagName === "IMG") {
      applyImgDimFromCache(scope);
      return;
    }
    if (!scope.querySelectorAll) return;
    const imgs = scope.querySelectorAll(
      scope === document ? '[data-testid="conversation-view"] img' : "img"
    );
    for (let i = 0; i < imgs.length; i++) {
      applyImgDimFromCache(imgs[i]);
    }
  };

  const isModalZoomState = (v) =>
    !!(v && typeof v === "object" && typeof v.zoom === "number" && v.pan && typeof v.pan.x === "number" && typeof v.pan.y === "number");

  const findMediaModalZoomHook = (img) => {
    if (!img) return null;
    const fk = Object.keys(img).find((k) => k.startsWith("__reactFiber$"));
    let cur = fk ? img[fk] : null;
    for (let i = 0; cur && i < 14; i++, cur = cur.return) {
      let h = cur.memoizedState;
      let found = null;
      const refs = [];
      for (let j = 0; h && j < 18; j++, h = h.next) {
        const ms = h.memoizedState;
        if (!found && isModalZoomState(ms) && h.queue && typeof h.queue.dispatch === "function") {
          found = { state: ms, dispatch: h.queue.dispatch, isV242: typeof ms.animated === "boolean", refs };
        } else if (ms && typeof ms === "object" && Object.prototype.hasOwnProperty.call(ms, "current") && isModalZoomState(ms.current)) {
          refs.push(ms);
        }
      }
      if (found) return found;
    }
    return null;
  };

  const readModalLiveState = (hook, img) => {
    if (hook && hook.refs && hook.refs.length) {
      const live = hook.refs[hook.refs.length - 1].current;
      if (isModalZoomState(live)) return live;
    }
    if (hook && isModalZoomState(hook.state)) return hook.state;
    return parseModalTransform(img);
  };

  const applyModalZoomState = (hook, nextState) => {
    if (!hook || !nextState) return;
    if (hook.refs && hook.refs.length) {
      for (let i = 0; i < hook.refs.length; i++) {
        hook.refs[i].current = nextState;
      }
    }
    hook.dispatch(nextState);
  };

  const clampModalPanAxis = (panVal, scaledDim, centerCoord, boundMin, boundMax) => {
    const viewSpan = boundMax - boundMin;
    if (!Number.isFinite(scaledDim) || !Number.isFinite(viewSpan) || scaledDim <= 0 || viewSpan <= 0) {
      return panVal === 0 ? 0 : panVal;
    }
    const margin = Math.min(64, scaledDim / 2, viewSpan / 2);
    const half = scaledDim / 2;
    return Math.min(boundMax - margin - centerCoord + half, Math.max(boundMin + margin - centerCoord - half, panVal)) || 0;
  };

  const computeV242ModalGeom = (img, prev) => {
    const rect = img.getBoundingClientRect();
    const stage = img.closest && img.closest('[data-testid="media-modal-stage"]');
    const stageRect = stage ? stage.getBoundingClientRect() : null;
    let liveZoom = Math.max(0.1, Number(prev.zoom) || 1);
    let livePanX = liveZoom > 1 && prev.pan ? Number(prev.pan.x) || 0 : 0;
    let livePanY = liveZoom > 1 && prev.pan ? Number(prev.pan.y) || 0 : 0;
    if (prev.animated && typeof DOMMatrixReadOnly === "function") {
      try {
        const tf = getComputedStyle(img).transform;
        if (tf && tf !== "none") {
          const mat = new DOMMatrixReadOnly(tf);
          if (Number.isFinite(mat.a) && mat.a > 0 && Number.isFinite(mat.e) && Number.isFinite(mat.f)) {
            liveZoom = mat.a;
            livePanX = mat.e;
            livePanY = mat.f;
          }
        }
      } catch {}
    }
    const baseW = rect.width > 0 ? rect.width / liveZoom : 0;
    const baseH = rect.height > 0 ? rect.height / liveZoom : 0;
    const cx = rect.left + rect.width / 2 - livePanX;
    const cy = rect.top + rect.height / 2 - livePanY;
    return { rect, stageRect, baseW, baseH, cx, cy, liveZoom, livePanX, livePanY };
  };

  const computeV242NextState = (img, prev, r2, clientX, clientY, animated) => {
    const g = computeV242ModalGeom(img, prev);
    const r1 = prev.animated ? g.liveZoom : Math.max(0.1, Number(prev.zoom) || 1);
    const tx1 = prev.animated ? g.livePanX : r1 > 1 && prev.pan ? Number(prev.pan.x) || 0 : 0;
    const ty1 = prev.animated ? g.livePanY : r1 > 1 && prev.pan ? Number(prev.pan.y) || 0 : 0;
    if (r2 <= 1) {
      return { zoom: r2, pan: { x: 0, y: 0 }, animated: !!animated };
    }
    const ratio = r2 / r1;
    const offX = clientX - g.cx;
    const offY = clientY - g.cy;
    let nx = offX - (offX - tx1) * ratio || 0;
    let ny = offY - (offY - ty1) * ratio || 0;
    if (g.stageRect && g.baseW > 0 && g.baseH > 0) {
      nx = clampModalPanAxis(nx, g.baseW * r2, g.cx, g.stageRect.left, g.stageRect.right);
      ny = clampModalPanAxis(ny, g.baseH * r2, g.cy, g.stageRect.top, g.stageRect.bottom);
    }
    return { zoom: r2, pan: { x: nx, y: ny }, animated: !!animated };
  };

  const parseModalTransform = (img) => {
    const tf = (img && img.style && img.style.transform) || "";
    const sm = tf.match(/scale\(\s*([\d.]+)\s*\)/);
    const tm = tf.match(/translate\(\s*([-\d.]+)px\s*,\s*([-\d.]+)px\s*\)/);
    return {
      zoom: sm ? Math.max(0.1, Number(sm[1]) || 1) : 1,
      pan: {
        x: tm ? Number(tm[1]) || 0 : 0,
        y: tm ? Number(tm[2]) || 0 : 0
      }
    };
  };

  let modalPress = null;
  let lastModalZoomClickAt = 0;
  let modalWheelTimer = 0;
  let inSyntheticModalWheel = false;
  let lastMediaTrigger = null;
  let activeGallery = null;
  let gallerySyncQueued = false;
  let modalWheelAccum = 0;
  let modalWheelLastEvAt = 0;
  let modalWheelCooldownUntil = 0;
  let modalZoomResetLatchUntil = 0;

  const GAL_SVG_PREV =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
  const GAL_SVG_NEXT =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
  const GAL_SVG_MINI_PREV =
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
  const GAL_SVG_MINI_NEXT =
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
  const GAL_ICON_SKIP_RE = /\/symbols-icons\/|favicon|gstatic\.com\/antigravity\/logos/i;
  const GAL_GENERIC_ALT_RE = /^(?:image|img|photo|picture|preview|attachment|screenshot|图片|图像|预览)$/i;
  const galPreloadCache = new Set();

  const normalizeMediaSrcKey = (raw) => {
    const s = String(raw || "").trim();
    if (!s) return "";
    if (/^(?:data:|blob:)/i.test(s)) return s;
    try {
      const u = new URL(s, location.href);
      return u.origin + u.pathname;
    } catch {
      return s.split("?")[0].split("#")[0];
    }
  };

  const deriveMediaFileName = (rawSrc, fallback) => {
    const clean = String(rawSrc || "").split("?")[0].split("#")[0];
    const seg = clean.split("/").pop() || "";
    try {
      const dec = decodeURIComponent(seg).trim();
      if (dec && /\.[a-z0-9]{2,5}$/i.test(dec)) return dec;
    } catch {}
    return fallback || "image.png";
  };

  const isPreviewableConvImg = (img) => {
    if (!img || img.tagName !== "IMG") return false;
    if (
      img.hasAttribute("data-icon") ||
      img.getAttribute("aria-hidden") === "true" ||
      img.closest(
        '.surface-composer, [data-ag-plugin-ui], [data-testid="agent-embed"], [data-testid="pane-title-bar"], [data-main-content-header], [data-testid="model-selector-trigger"], [data-testid="model-selector-icon"]'
      )
    ) {
      return false;
    }
    const rawSrc = img.getAttribute("src") || img.currentSrc || "";
    if (!rawSrc || GAL_ICON_SKIP_RE.test(rawSrc)) return false;
    const inFrame = !!img.closest('[data-testid="media-card-frame"], [data-testid="feed-image-preview-trigger"], [data-carousel-media-src]');
    const inUser = !!img.closest('[data-testid="user-message"], [data-testid="user-input-step"], [data-testid="user-message-bubble"]');
    const inMd = !!img.closest("[data-markdown-root]");
    if (!inFrame && !inUser && !inMd) return false;
    if (!inFrame) {
      const clickable = !!img.closest('button, [role="button"], .cursor-pointer, .cursor-zoom-in');
      if (!clickable) return false;
      const nw = img.naturalWidth || 0;
      const nh = img.naturalHeight || 0;
      if (nw > 0 && nh > 0 && nw < 44 && nh < 44) return false;
      if (!inUser) {
        const r = img.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && r.width < 32 && r.height < 32) return false;
      }
    }
    return true;
  };

  const readConvImgCaption = (img) => {
    const frame = img.closest && img.closest('[data-testid="media-card-frame"]');
    if (frame && frame.nextElementSibling && frame.nextElementSibling.tagName === "DIV") {
      const sib = frame.nextElementSibling;
      if (!sib.querySelector("button, img, video") && !sib.hasAttribute("data-testid")) {
        const capTxt = (sib.textContent || "").trim();
        if (capTxt && capTxt.length <= 240) return capTxt;
      }
    }
    const alt = (img.getAttribute("alt") || "").trim();
    if (alt && !GAL_GENERIC_ALT_RE.test(alt)) return alt;
    return "";
  };

  const collectConversationMediaItems = (view) => {
    if (!view || !view.querySelectorAll) return [];
    const imgs = view.querySelectorAll("img");
    const items = [];
    const seenFrames = new WeakSet();
    for (let i = 0; i < imgs.length; i++) {
      const img = imgs[i];
      if (!isPreviewableConvImg(img)) continue;
      const frame = img.closest && img.closest('[data-testid="media-card-frame"]');
      if (frame) {
        if (seenFrames.has(frame)) continue;
        seenFrames.add(frame);
      }
      const src = img.getAttribute("src") || img.currentSrc || "";
      const absSrc = img.currentSrc || img.src || src;
      const key = normalizeMediaSrcKey(absSrc || src);
      const alt = (img.getAttribute("alt") || "").trim();
      const caption = readConvImgCaption(img);
      items.push({ el: img, src, absSrc, key, alt, caption });
    }
    return items;
  };

  const preloadGalleryNeighbors = (items, idx) => {
    if (!items || !items.length || typeof Image === "undefined") return;
    const offsets = [-1, 1, 2];
    for (let i = 0; i < offsets.length; i++) {
      const t = items[idx + offsets[i]];
      if (!t || !t.src || galPreloadCache.has(t.src)) continue;
      if (galPreloadCache.size > 48) galPreloadCache.clear();
      galPreloadCache.add(t.src);
      const im = new Image();
      im.decoding = "async";
      im.src = t.src;
    }
  };

  const findNativeGalleryNav = (modal) => {
    if (!modal || !modal.querySelector) return null;
    const prev = modal.querySelector('[data-testid="media-modal-previous"]:not([data-cd-gallery-nav="1"]), [data-testid="lightbox-prev"]');
    const next = modal.querySelector('[data-testid="media-modal-next"]:not([data-cd-gallery-nav="1"]), [data-testid="lightbox-next"]');
    return prev || next ? { prev, next } : null;
  };

  const findActiveLightboxModal = () => {
    const mm = document.querySelector('[data-testid="media-modal"]');
    if (mm && mm.isConnected) return mm;
    const lb = document.querySelector('[data-testid$="lightbox"][aria-modal="true"]');
    return lb && lb.isConnected ? lb : null;
  };

  const clearActiveGalleryUi = () => {
    const prev = activeGallery;
    activeGallery = null;
    modalWheelAccum = 0;
    modalWheelCooldownUntil = 0;
    modalZoomResetLatchUntil = 0;
    if (!prev) return;
    if (prev.prevBtn && prev.prevBtn.isConnected) prev.prevBtn.remove();
    if (prev.nextBtn && prev.nextBtn.isConnected) prev.nextBtn.remove();
    if (prev.pill && prev.pill.isConnected) prev.pill.remove();
    if (prev.modal && prev.modal.isConnected) {
      prev.modal.removeAttribute("data-cd-gallery");
      const titleWrap = prev.modal.querySelector('[data-testid="media-modal-title"]');
      if (titleWrap && titleWrap.hasAttribute("data-cd-gal-title-empty")) {
        titleWrap.removeAttribute("data-cd-gal-title-empty");
      }
    }
  };

  const syncGalleryChrome = (st) => {
    if (!st || !st.modal || !st.modal.isConnected) return;
    const copy = getGalleryCopy();
    const total = st.items.length;
    const idx = st.idx;
    const cur = st.items[idx];
    const atStart = idx <= 0;
    const atEnd = idx >= total - 1;
    if (st.prevBtn) {
      st.prevBtn.disabled = atStart;
      st.prevBtn.setAttribute("aria-label", copy.prev);
      st.prevBtn.setAttribute("title", copy.prev);
    }
    if (st.nextBtn) {
      st.nextBtn.disabled = atEnd;
      st.nextBtn.setAttribute("aria-label", copy.next);
      st.nextBtn.setAttribute("title", copy.next);
    }
    if (st.miniPrev) {
      st.miniPrev.disabled = atStart;
      st.miniPrev.setAttribute("aria-label", copy.prev);
      st.miniPrev.setAttribute("title", copy.prev);
    }
    if (st.miniNext) {
      st.miniNext.disabled = atEnd;
      st.miniNext.setAttribute("aria-label", copy.next);
      st.miniNext.setAttribute("title", copy.next);
    }
    if (st.countEl) {
      st.countEl.textContent = `${idx + 1} / ${total}`;
      st.countEl.setAttribute("title", copy.hint);
    }
    const titleWrap = st.modal.querySelector('[data-testid="media-modal-title"]');
    const capText = (cur && (cur.caption || cur.alt)) || "";
    if (titleWrap) {
      const titleBox = titleWrap.firstElementChild;
      const titleLine = titleBox && titleBox.firstElementChild;
      if (capText) {
        titleWrap.removeAttribute("data-cd-gal-title-empty");
        if (titleLine && titleLine.textContent !== capText) titleLine.textContent = capText;
      } else {
        titleWrap.setAttribute("data-cd-gal-title-empty", "1");
      }
      if (st.capSep) st.capSep.style.display = "none";
      if (st.capEl) {
        st.capEl.textContent = "";
        st.capEl.style.display = "none";
      }
    } else if (st.capEl && st.capSep) {
      const label = capText || deriveMediaFileName(cur && cur.src, "");
      if (label) {
        st.capSep.style.display = "";
        st.capEl.style.display = "";
        st.capEl.textContent = label;
        st.capEl.setAttribute("title", label);
      } else {
        st.capSep.style.display = "none";
        st.capEl.style.display = "none";
      }
    }
  };

  const applyGalleryItemToModal = (st, nextIdx, animateSwitch) => {
    if (!st || !st.modal || !st.modal.isConnected) return false;
    const total = st.items.length;
    if (total < 2) return false;
    const clamped = Math.max(0, Math.min(total - 1, nextIdx));
    if (clamped === st.idx && animateSwitch) return false;
    const img = st.modal.querySelector('[data-testid="media-modal-image"]');
    if (!img) return false;
    const item = st.items[clamped];
    if (!item || !item.src) return false;
    st.idx = clamped;
    const hook = findMediaModalZoomHook(img);
    if (hook) {
      const curZoom = readModalLiveState(hook, img);
      if ((Number(curZoom && curZoom.zoom) || 1) !== 1 || (curZoom && curZoom.pan && (curZoom.pan.x !== 0 || curZoom.pan.y !== 0))) {
        applyModalZoomState(hook, hook.isV242 ? { zoom: 1, pan: { x: 0, y: 0 }, animated: false } : { zoom: 1, pan: { x: 0, y: 0 } });
      }
    }
    if (img.getAttribute("src") !== item.src) img.setAttribute("src", item.src);
    const nextAlt = item.alt || item.caption || "";
    if (img.getAttribute("alt") !== nextAlt) img.setAttribute("alt", nextAlt);
    const copyBtn = st.modal.querySelector('[data-testid="media-modal-copy"]');
    if (copyBtn && copyBtn.hasAttribute("data-cd-gal-copied")) {
      copyBtn.removeAttribute("data-cd-gal-copied");
    }
    if (
      animateSwitch &&
      typeof img.animate === "function" &&
      !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    ) {
      try {
        if (img._cdGalFade) img._cdGalFade.cancel();
        img._cdGalFade = img.animate([{ opacity: 0.72 }, { opacity: 1 }], {
          duration: 120,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)"
        });
      } catch {}
    }
    syncGalleryChrome(st);
    preloadGalleryNeighbors(st.items, clamped);
    queueMicrotask(() => {
      if (activeGallery !== st || !st.modal.isConnected) return;
      const liveImg = st.modal.querySelector('[data-testid="media-modal-image"]');
      const curItem = st.items[st.idx];
      if (liveImg && curItem && liveImg.getAttribute("src") !== curItem.src) {
        liveImg.setAttribute("src", curItem.src);
      }
    });
    return true;
  };

  const stepActiveMediaGallery = (modal, delta) => {
    if (!modal || !delta) return false;
    const nativeNav = findNativeGalleryNav(modal);
    if (nativeNav) {
      const btn = delta < 0 ? nativeNav.prev : nativeNav.next;
      if (btn && !btn.disabled) {
        btn.click();
        return true;
      }
      return false;
    }
    if (!activeGallery || activeGallery.modal !== modal) syncMediaModalGallery();
    if (!activeGallery || activeGallery.modal !== modal || activeGallery.items.length < 2) return false;
    return applyGalleryItemToModal(activeGallery, activeGallery.idx + (delta > 0 ? 1 : -1), true);
  };

  const mountGalleryControls = (st) => {
    const modal = st.modal;
    const stage = modal.querySelector('[data-testid="media-modal-stage"]');
    if (!stage) return;
    const stageHost = stage.parentElement;
    const zoomBar = modal.querySelector('[data-testid="media-modal-zoom-controls"]');
    const footerRow = zoomBar && zoomBar.parentElement;
    modal.setAttribute("data-cd-gallery", "1");

    const makeArrow = (cls, svgHtml, stepDelta) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "cd-gal-arrow " + cls;
      b.setAttribute("data-cd-gallery-nav", "1");
      b.setAttribute("data-ag-plugin-ui", "1");
      b.setAttribute("data-ag-no-i18n", "1");
      b.innerHTML = svgHtml;
      b.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        stepActiveMediaGallery(modal, stepDelta);
      });
      return b;
    };

    const prevBtn = makeArrow("cd-gal-prev", GAL_SVG_PREV, -1);
    const nextBtn = makeArrow("cd-gal-next", GAL_SVG_NEXT, 1);
    (stageHost || stage).appendChild(prevBtn);
    (stageHost || stage).appendChild(nextBtn);
    st.prevBtn = prevBtn;
    st.nextBtn = nextBtn;

    if (footerRow) {
      const pill = document.createElement("div");
      pill.className = "cd-gal-pill";
      pill.setAttribute("role", "group");
      pill.setAttribute("data-cd-gallery-pill", "1");
      pill.setAttribute("data-ag-plugin-ui", "1");
      pill.setAttribute("data-ag-no-i18n", "1");

      const miniPrev = document.createElement("button");
      miniPrev.type = "button";
      miniPrev.className = "cd-gal-mini-btn";
      miniPrev.innerHTML = GAL_SVG_MINI_PREV;
      miniPrev.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        stepActiveMediaGallery(modal, -1);
      });

      const countEl = document.createElement("span");
      countEl.className = "cd-gal-count";

      const miniNext = document.createElement("button");
      miniNext.type = "button";
      miniNext.className = "cd-gal-mini-btn";
      miniNext.innerHTML = GAL_SVG_MINI_NEXT;
      miniNext.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        stepActiveMediaGallery(modal, 1);
      });

      const capSep = document.createElement("span");
      capSep.className = "cd-gal-sep";
      capSep.setAttribute("aria-hidden", "true");
      capSep.style.display = "none";

      const capEl = document.createElement("span");
      capEl.className = "cd-gal-cap";
      capEl.style.display = "none";

      pill.appendChild(miniPrev);
      pill.appendChild(countEl);
      pill.appendChild(miniNext);
      pill.appendChild(capSep);
      pill.appendChild(capEl);
      pill.addEventListener("click", (ev) => ev.stopPropagation());
      footerRow.insertBefore(pill, zoomBar);

      st.pill = pill;
      st.miniPrev = miniPrev;
      st.miniNext = miniNext;
      st.countEl = countEl;
      st.capSep = capSep;
      st.capEl = capEl;
    }
  };

  const syncMediaModalGallery = () => {
    const modal = document.querySelector('[data-testid="media-modal"]');
    if (!modal || !modal.isConnected) {
      if (activeGallery) clearActiveGalleryUi();
      return;
    }
    const img = modal.querySelector('[data-testid="media-modal-image"]');
    if (!img) {
      if (activeGallery) clearActiveGalleryUi();
      return;
    }
    if (findNativeGalleryNav(modal)) {
      if (activeGallery) clearActiveGalleryUi();
      return;
    }
    if (activeGallery && activeGallery.modal === modal) {
      const curItem = activeGallery.items[activeGallery.idx];
      if (curItem && activeGallery.idx !== activeGallery.originIdx && img.getAttribute("src") !== curItem.src) {
        img.setAttribute("src", curItem.src);
        img.setAttribute("alt", curItem.alt || curItem.caption || "");
      }
      if (!activeGallery.prevBtn || !activeGallery.prevBtn.isConnected) {
        mountGalleryControls(activeGallery);
      }
      syncGalleryChrome(activeGallery);
      return;
    }
    if (activeGallery) clearActiveGalleryUi();

    let view = null;
    if (lastMediaTrigger && lastMediaTrigger.viewEl && lastMediaTrigger.viewEl.isConnected && performance.now() - lastMediaTrigger.at < 8000) {
      view = lastMediaTrigger.viewEl;
    }
    if (!view) {
      view =
        document.querySelector('[data-testid="conversation-view"]:not([data-pane-unfocused])') ||
        document.querySelector('[data-testid="conversation-view"]');
    }
    if (!view) return;
    const items = collectConversationMediaItems(view);
    if (items.length < 2) return;

    const modalSrc = img.getAttribute("src") || img.currentSrc || "";
    const modalKey = normalizeMediaSrcKey(img.currentSrc || modalSrc);
    let startIdx = -1;
    if (lastMediaTrigger && lastMediaTrigger.imgEl && performance.now() - lastMediaTrigger.at < 8000) {
      const trigIdx = items.findIndex((it) => it.el === lastMediaTrigger.imgEl);
      if (trigIdx >= 0 && (!modalKey || items[trigIdx].key === modalKey || items[trigIdx].src === modalSrc)) {
        startIdx = trigIdx;
      }
    }
    if (startIdx < 0) startIdx = items.findIndex((it) => it.src === modalSrc || it.absSrc === img.currentSrc);
    if (startIdx < 0 && modalKey) startIdx = items.findIndex((it) => it.key === modalKey);
    if (startIdx < 0) return;

    const st = {
      modal,
      view,
      items,
      originIdx: startIdx,
      idx: startIdx,
      prevBtn: null,
      nextBtn: null,
      pill: null,
      miniPrev: null,
      miniNext: null,
      countEl: null,
      capSep: null,
      capEl: null
    };
    activeGallery = st;
    mountGalleryControls(st);
    syncGalleryChrome(st);
    preloadGalleryNeighbors(items, startIdx);
  };

  const queueMediaModalGallerySync = () => {
    if (gallerySyncQueued) return;
    gallerySyncQueued = true;
    queueMicrotask(() => {
      gallerySyncQueued = false;
      syncMediaModalGallery();
    });
  };
  _bus.syncMediaModalGallery = queueMediaModalGallerySync;

  const copyGalleryImageToClipboard = async (imgEl, srcUrl) => {
    if (typeof ClipboardItem === "undefined" || !navigator.clipboard || !navigator.clipboard.write) return false;
    let blob = null;
    if (imgEl && imgEl.complete && imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
      try {
        const cvs = document.createElement("canvas");
        cvs.width = imgEl.naturalWidth;
        cvs.height = imgEl.naturalHeight;
        const c2d = cvs.getContext("2d");
        if (c2d) {
          c2d.drawImage(imgEl, 0, 0);
          blob = await new Promise((res) => cvs.toBlob((b) => res(b), "image/png"));
        }
      } catch {}
    }
    if (!blob && srcUrl) {
      try {
        const r = await fetch(srcUrl);
        if (r.ok) {
          const b0 = await r.blob();
          blob = b0.type === "image/png" ? b0 : null;
        }
      } catch {}
    }
    if (!blob) return false;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      return true;
    } catch {
      return false;
    }
  };

  const downloadGalleryImage = async (srcUrl) => {
    if (!srcUrl) return;
    const fname = deriveMediaFileName(srcUrl, "image.png");
    let objUrl = "";
    try {
      const r = await fetch(srcUrl);
      if (r.ok) {
        const blob = await r.blob();
        objUrl = URL.createObjectURL(blob);
      }
    } catch {}
    const a = document.createElement("a");
    a.href = objUrl || srcUrl;
    a.download = fname;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (objUrl) window.setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
  };

  const onConversationImgTriggerCapture = (ev) => {
    const t = ev.target;
    if (!t || !t.closest) return;
    if (t.closest('[data-testid="media-modal"]')) return;
    const view = t.closest('[data-testid="conversation-view"]');
    if (!view) return;
    let img = t.tagName === "IMG" ? t : null;
    if (!img) {
      const host = t.closest('[data-testid="media-card-frame"], [data-testid="feed-image-preview-trigger"], [data-carousel-media-src], button, [role="button"], .cursor-pointer');
      if (host && view.contains(host)) img = host.querySelector("img");
    }
    if (img && isPreviewableConvImg(img)) {
      lastMediaTrigger = { imgEl: img, viewEl: view, at: performance.now() };
    }
  };

  const onModalActionClickCapture = (ev) => {
    const t = ev.target;
    if (!t || !t.closest) return;
    const modal = t.closest('[data-testid="media-modal"]');
    if (!modal) return;
    if (!activeGallery || activeGallery.modal !== modal || activeGallery.idx === activeGallery.originIdx) return;
    const cur = activeGallery.items[activeGallery.idx];
    if (!cur || !cur.src) return;
    const dlBtn = t.closest('[data-testid="media-modal-download"]');
    if (dlBtn) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      downloadGalleryImage(cur.src);
      return;
    }
    const cpBtn = t.closest('[data-testid="media-modal-copy"]');
    if (cpBtn) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      const img = modal.querySelector('[data-testid="media-modal-image"]');
      copyGalleryImageToClipboard(img, cur.src).then((ok) => {
        if (!ok || !cpBtn.isConnected) return;
        cpBtn.setAttribute("data-cd-gal-copied", "1");
        const prevTitle = cpBtn.getAttribute("aria-label") || "";
        const copyLbl = getGalleryCopy().copied;
        if (copyLbl) cpBtn.setAttribute("title", copyLbl);
        window.setTimeout(() => {
          if (cpBtn.isConnected) {
            cpBtn.removeAttribute("data-cd-gal-copied");
            if (prevTitle) cpBtn.setAttribute("title", prevTitle);
          }
        }, 1500);
      });
    }
  };

  const onModalGalleryKeyDownCapture = (ev) => {
    if (ev.defaultPrevented || ev.isComposing || ev.ctrlKey || ev.metaKey || ev.altKey || ev.shiftKey) return;
    const key = ev.key;
    if (
      key !== "ArrowLeft" &&
      key !== "ArrowRight" &&
      key !== "ArrowUp" &&
      key !== "ArrowDown" &&
      key !== "PageUp" &&
      key !== "PageDown" &&
      key !== "Home" &&
      key !== "End"
    ) {
      return;
    }
    const modal = findActiveLightboxModal();
    if (!modal) return;
    const tgt = ev.target;
    if (
      tgt instanceof HTMLElement &&
      (tgt.isContentEditable || tgt.tagName === "INPUT" || tgt.tagName === "TEXTAREA" || tgt.closest('[role="menu"]'))
    ) {
      return;
    }
    const nativeNav = findNativeGalleryNav(modal);
    if (nativeNav) {
      if (key === "ArrowLeft" || key === "ArrowUp" || key === "PageUp") {
        if (nativeNav.prev && !nativeNav.prev.disabled) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          nativeNav.prev.click();
        }
      } else if (key === "ArrowRight" || key === "ArrowDown" || key === "PageDown") {
        if (nativeNav.next && !nativeNav.next.disabled) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          nativeNav.next.click();
        }
      }
      return;
    }
    if (modal.getAttribute("data-testid") !== "media-modal") return;
    if (!activeGallery || activeGallery.modal !== modal) syncMediaModalGallery();
    if (!activeGallery || activeGallery.modal !== modal || activeGallery.items.length < 2) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    if (key === "Home") {
      applyGalleryItemToModal(activeGallery, 0, true);
    } else if (key === "End") {
      applyGalleryItemToModal(activeGallery, activeGallery.items.length - 1, true);
    } else if (key === "ArrowLeft" || key === "ArrowUp" || key === "PageUp") {
      applyGalleryItemToModal(activeGallery, activeGallery.idx - 1, true);
    } else {
      applyGalleryItemToModal(activeGallery, activeGallery.idx + 1, true);
    }
  };

  const stepGalleryFromWheel = (modal, ev) => {
    const now = performance.now();
    if (now < modalZoomResetLatchUntil) return;
    const useX = Math.abs(ev.deltaX) > Math.abs(ev.deltaY) && Math.abs(ev.deltaX) >= 12;
    const primaryRaw = useX ? ev.deltaX : ev.deltaY;
    const rawDelta = ev.deltaMode === 1 ? primaryRaw * 32 : ev.deltaMode === 2 ? primaryRaw * 320 : primaryRaw;
    if (!rawDelta) return;
    const dir = rawDelta > 0 ? 1 : -1;
    const isDiscrete = ev.deltaMode !== 0 || (!useX && Number.isInteger(ev.deltaY) && Math.abs(ev.deltaY) >= 48);
    if (now < modalWheelCooldownUntil) return;
    if (isDiscrete) {
      modalWheelAccum = 0;
      modalWheelLastEvAt = now;
      modalWheelCooldownUntil = now + 130;
      stepActiveMediaGallery(modal, dir);
      return;
    }
    if (now - modalWheelLastEvAt > 180 || (modalWheelAccum !== 0 && Math.sign(modalWheelAccum) !== dir)) {
      modalWheelAccum = 0;
    }
    modalWheelLastEvAt = now;
    modalWheelAccum += rawDelta;
    if (Math.abs(modalWheelAccum) >= 56) {
      modalWheelAccum = 0;
      modalWheelCooldownUntil = now + 220;
      stepActiveMediaGallery(modal, dir);
    }
  };

  const stepModalImageZoom = (img, clientX, clientY) => {
    if (!img || !img.isConnected) return;
    const hook = findMediaModalZoomHook(img);
    if (hook && hook.isV242) {
      const prev = readModalLiveState(hook, img);
      const g = computeV242ModalGeom(img, prev);
      const r1 = Math.max(0.1, Number(prev.zoom) || 1);
      const natRatioW = img.naturalWidth > 0 && g.baseW > 0 ? img.naturalWidth / g.baseW : 0;
      const natRatioH = img.naturalHeight > 0 && g.baseH > 0 ? img.naturalHeight / g.baseH : 0;
      const natRatio = Math.max(natRatioW, natRatioH, 2);
      let r2 = 1;
      if (r1 < 1.85) {
        r2 = 2;
      } else if (natRatio > 2.35 && r1 < Math.min(4, natRatio) - 0.25) {
        r2 = Math.min(4, Math.max(3, Math.round(natRatio * 2) / 2));
      } else {
        r2 = 1;
      }
      applyModalZoomState(hook, computeV242NextState(img, prev, r2, clientX, clientY, true));
      return;
    }
    const rect = img.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    if (hook) {
      hook.dispatch((prev) => {
        const pObj = prev && typeof prev === "object" ? prev : { zoom: 1, pan: { x: 0, y: 0 } };
        const r1 = Math.max(0.1, Number(pObj.zoom) || 1);
        const tx1 = r1 > 1 && pObj.pan ? Number(pObj.pan.x) || 0 : 0;
        const ty1 = r1 > 1 && pObj.pan ? Number(pObj.pan.y) || 0 : 0;
        const baseW = rect.width > 0 ? rect.width / r1 : 0;
        const baseH = rect.height > 0 ? rect.height / r1 : 0;
        const natRatioW = img.naturalWidth > 0 && baseW > 0 ? img.naturalWidth / baseW : 0;
        const natRatioH = img.naturalHeight > 0 && baseH > 0 ? img.naturalHeight / baseH : 0;
        const natRatio = Math.max(natRatioW, natRatioH, 2);
        let r2 = 1;
        if (r1 < 1.85) {
          r2 = 2;
        } else if (natRatio > 2.35 && r1 < Math.min(4.5, natRatio) - 0.25) {
          r2 = Math.min(4.5, Math.max(3, Math.round(natRatio * 2) / 2));
        } else {
          r2 = 1;
        }
        const nextPan =
          r2 <= 1
            ? { x: 0, y: 0 }
            : {
                x: tx1 * (r1 / r2) + (clientX - cx) * (1 / r2 - 1 / r1),
                y: ty1 * (r1 / r2) + (clientY - cy) * (1 / r2 - 1 / r1)
              };
        return { zoom: r2, pan: nextPan };
      });
      return;
    }
    img.dispatchEvent(
      new MouseEvent("dblclick", {
        bubbles: true,
        cancelable: true,
        clientX,
        clientY
      })
    );
  };

  const onModalPointerDownCapture = (ev) => {
    if (ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.altKey) {
      modalPress = null;
      return;
    }
    const tgt = ev.target;
    const img = tgt && tgt.closest ? tgt.closest('[data-testid="media-modal-image"]') : null;
    if (!img) {
      modalPress = null;
      return;
    }
    modalPress = {
      img,
      pointerId: ev.pointerId,
      x: ev.clientX,
      y: ev.clientY,
      at: performance.now(),
      moved: false
    };
  };

  const onModalPointerMoveCapture = (ev) => {
    if (!modalPress || ev.pointerId !== modalPress.pointerId) return;
    if (!modalPress.moved && Math.hypot(ev.clientX - modalPress.x, ev.clientY - modalPress.y) > 5) {
      modalPress.moved = true;
    }
  };

  const onModalPointerUpCapture = (ev) => {
    if (!modalPress || ev.pointerId !== modalPress.pointerId) return;
    const press = modalPress;
    modalPress = null;
    if (press.moved || ev.button !== 0 || !press.img.isConnected) return;
    const now = performance.now();
    if (now - press.at > 600) return;
    if (now - lastModalZoomClickAt < 320) return;
    lastModalZoomClickAt = now;
    const cx = ev.clientX;
    const cy = ev.clientY;
    queueMicrotask(() => stepModalImageZoom(press.img, cx, cy));
  };

  const onModalDblClickCapture = (ev) => {
    const tgt = ev.target;
    if (!tgt || !tgt.closest || !tgt.closest('[data-testid="media-modal-image"]')) return;
    if (performance.now() - lastModalZoomClickAt < 450) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
    }
  };

  const onModalWheelCapture = (ev) => {
    if (inSyntheticModalWheel) return;
    const tgt = ev.target;
    if (!tgt || !tgt.closest) return;
    const modal = tgt.closest('[data-testid="media-modal"], [data-testid$="lightbox"][aria-modal="true"]');
    if (!modal || tgt.closest('[data-testid="media-modal-side-panel"]')) return;
    const stage = tgt.closest('[data-testid="media-modal-stage"]') || modal.querySelector('[data-testid="media-modal-stage"]');
    const img = (stage && stage.querySelector('[data-testid="media-modal-image"]')) || modal.querySelector('[data-testid="media-modal-image"]');
    const plainWheel = !ev.ctrlKey && !ev.metaKey && !ev.altKey && !ev.shiftKey;
    if (plainWheel) {
      const hasNative = !!findNativeGalleryNav(modal);
      if (!hasNative && modal.getAttribute("data-testid") === "media-modal" && (!activeGallery || activeGallery.modal !== modal)) {
        syncMediaModalGallery();
      }
      const hasGallery = hasNative || !!(activeGallery && activeGallery.modal === modal && activeGallery.items.length >= 2);
      if (hasGallery) {
        const hook0 = img ? findMediaModalZoomHook(img) : null;
        const zoom0 = img ? Math.max(0.1, Number((readModalLiveState(hook0, img) || {}).zoom) || 1) : 1;
        if (zoom0 <= 1.02) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          stepGalleryFromWheel(modal, ev);
          return;
        }
      }
    }
    if (!stage || !img) return;
    const hook = findMediaModalZoomHook(img);
    if (hook && hook.isV242) {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.shiftKey) return;
      if (Math.abs(ev.deltaX) > 0) return;
      const prev = readModalLiveState(hook, img);
      const r1 = Math.max(0.1, Number(prev.zoom) || 1);
      if (r1 > 1 && ev.deltaMode === 0 && (!Number.isInteger(ev.deltaY) || Math.abs(ev.deltaY) < 48)) return;
      const rawDelta = ev.deltaMode === 1 ? ev.deltaY * 32 : ev.deltaMode === 2 ? ev.deltaY * 320 : ev.deltaY;
      if (!rawDelta) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      const clamped = Math.max(-64, Math.min(64, rawDelta));
      let r2 = Math.min(6, Math.max(0.5, r1 * Math.exp(-clamped * 0.0045)));
      if (((r1 > 1 && r2 < 1) || (r1 < 1 && r2 > 1)) && Math.abs(r2 - 1) < 0.03) r2 = 1;
      if (r1 > 1.02 && r2 <= 1.02 && (findNativeGalleryNav(modal) || (activeGallery && activeGallery.modal === modal && activeGallery.items.length >= 2))) {
        r2 = 1;
        modalZoomResetLatchUntil = performance.now() + 340;
      }
      if (Math.abs(r2 - r1) < 1e-4) return;
      applyModalZoomState(hook, computeV242NextState(img, prev, r2, ev.clientX, ev.clientY, false));
      return;
    }
    ev.preventDefault();
    ev.stopImmediatePropagation();
    const rawDelta = ev.deltaMode === 1 ? ev.deltaY * 32 : ev.deltaMode === 2 ? ev.deltaY * 320 : ev.deltaY;
    if (!rawDelta) return;
    const clamped = Math.max(-64, Math.min(64, rawDelta));
    if (hook) {
      const rect = img.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const evX = ev.clientX;
      const evY = ev.clientY;
      img.style.transition = "none";
      if (modalWheelTimer) window.clearTimeout(modalWheelTimer);
      modalWheelTimer = window.setTimeout(() => {
        modalWheelTimer = 0;
        if (img.isConnected) img.style.transition = "";
      }, 140);
      hook.dispatch((prev) => {
        const pObj = prev && typeof prev === "object" ? prev : parseModalTransform(img);
        const r1 = Math.max(0.1, Number(pObj.zoom) || 1);
        const tx1 = r1 > 1 && pObj.pan ? Number(pObj.pan.x) || 0 : 0;
        const ty1 = r1 > 1 && pObj.pan ? Number(pObj.pan.y) || 0 : 0;
        let r2 = Math.min(6, Math.max(0.5, r1 * Math.exp(-clamped * 0.0045)));
        if (((r1 > 1 && r2 < 1) || (r1 < 1 && r2 > 1)) && Math.abs(r2 - 1) < 0.03) r2 = 1;
        if (Math.abs(r2 - r1) < 1e-4) return pObj;
        const nextPan =
          r2 <= 1
            ? { x: 0, y: 0 }
            : {
                x: tx1 * (r1 / r2) + (evX - cx) * (1 / r2 - 1 / r1),
                y: ty1 * (r1 / r2) + (evY - cy) * (1 / r2 - 1 / r1)
              };
        return { zoom: r2, pan: nextPan };
      });
      return;
    }
    inSyntheticModalWheel = true;
    try {
      stage.dispatchEvent(
        new WheelEvent("wheel", {
          bubbles: false,
          cancelable: true,
          ctrlKey: true,
          deltaY: clamped * 0.45,
          clientX: ev.clientX,
          clientY: ev.clientY
        })
      );
    } finally {
      inSyntheticModalWheel = false;
    }
  };

  document.addEventListener("pointerdown", onConversationImgTriggerCapture, { capture: true, passive: true });
  document.addEventListener("click", onModalActionClickCapture, true);
  document.addEventListener("keydown", onModalGalleryKeyDownCapture, true);
  document.addEventListener("pointerdown", onModalPointerDownCapture, true);
  document.addEventListener("pointermove", onModalPointerMoveCapture, true);
  document.addEventListener("pointerup", onModalPointerUpCapture, true);
  document.addEventListener("dblclick", onModalDblClickCapture, true);
  document.addEventListener("wheel", onModalWheelCapture, { capture: true, passive: false });

  _bus.tagPortalCards = tagPortalCards;
  _bus.markAsyncImages = markAsyncImages;
  _bus.sanitizeCurrencyCodes = sanitizeEscapedCurrencyCodes;
  _bus.beginCascadeSwitch = beginCascadeSwitch;
  _bus.checkSwitchProgress = checkSwitchProgress;
  const readMentionCmd = (m) => {
    const sel = m.querySelector(".select-text, [data-pill-label]");
    if (sel) return (sel.textContent || "").trim();
    let out = "";
    const walk = (n) => {
      if (!n) return;
      if (n.nodeType === 3) {
        out += n.nodeValue || "";
        return;
      }
      if (n.nodeType !== 1) return;
      const tag = (n.tagName || "").toUpperCase();
      if (tag === "SVG" || tag === "STYLE") return;
      if (n.getAttribute("aria-hidden") === "true") return;
      if (n.classList && (n.classList.contains("google-symbols") || n.classList.contains("codicon"))) return;
      for (let c = n.firstChild; c; c = c.nextSibling) walk(c);
    };
    walk(m);
    return out.trim();
  };

  const syncCompactReceipts = (view) => {
    if (!view || !view.querySelector) return;
    const qr = view.querySelector('[data-quotable-root="true"]');
    const gap =
      qr &&
      (qr.firstElementChild && qr.firstElementChild.classList && qr.firstElementChild.classList.contains("gap-y-3")
        ? qr.firstElementChild
        : qr.querySelector(".gap-y-3"));
    if (!gap) return;
    const kids = gap.children;
    if (!kids.length) return;
    let lastTurnWrap = null;
    for (let i = kids.length - 1; i >= 0; i--) {
      const k = kids[i];
      if (k.tagName === "H1" || k.hasAttribute("data-ag-plugin-ui")) continue;
      lastTurnWrap = k;
      break;
    }
    const cid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    const sbSpin = cid
      ? !!document.querySelector(`[data-testid="conversation-row-sidebar"][data-cascade-id="${cid}" i] [data-testid="status-loading-spinner"]`)
      : false;
    const viewBusy = !!view.querySelector('[data-testid="input-cancel-button"]') || sbSpin;
    const locale = getTxtLocale();
    const copy = COMPACT_RECEIPT_LABELS[locale] || COMPACT_RECEIPT_LABELS.en;
    for (let i = 0; i < kids.length; i++) {
      const wrap = kids[i];
      if (wrap.tagName === "H1" || wrap.hasAttribute("data-ag-plugin-ui")) continue;
      const um = wrap.querySelector('[data-testid="user-message"]');
      const turnCol = um ? um.parentElement : null;
      if (!turnCol) continue;
      const contentEl = um.querySelector('[data-testid="user-message-content"]');
      let isCompact = false;
      if (contentEl && !contentEl.hasAttribute("data-cd-txt-upgraded")) {
        const rawTxt = (contentEl.textContent || "").trim();
        if (rawTxt.length > 0 && rawTxt.length <= 48) {
          const mentions = contentEl.querySelectorAll(".context-scope-mention");
          if (mentions.length === 1) {
            if (rawTxt === (mentions[0].textContent || "").trim()) {
              isCompact = /^\/?compact$/i.test(readMentionCmd(mentions[0]));
            }
          } else if (mentions.length === 0) {
            isCompact = /^\/compact$/i.test(rawTxt);
          }
        }
      }
      const existing = turnCol.querySelector(':scope > [data-testid="cd-compact-receipt"]');
      if (
        !isCompact ||
        turnCol.querySelector('[role="alert"], [data-testid="error-message"], [data-testid="planner-response-text"], [data-markdown-root]')
      ) {
        if (existing) existing.remove();
        continue;
      }
      const isLatest = wrap === lastTurnWrap;
      const hasNativeLoading = !!turnCol.querySelector(
        '[data-testid="agent-loading"], [data-testid="ephemeral-tool-status"], .animate-shimmer-text'
      );
      let desired = "done";
      if (isLatest && (viewBusy || hasNativeLoading)) {
        desired = hasNativeLoading ? "hide" : "running";
      }
      if (desired === "hide") {
        if (existing) existing.remove();
        continue;
      }
      const labelTxt = desired === "running" ? copy.running : copy.done;
      let el = existing;
      if (!el) {
        el = document.createElement("div");
        el.className = "cd-compact-receipt";
        el.setAttribute("data-testid", "cd-compact-receipt");
        el.setAttribute("data-ag-plugin-ui", "1");
        el.setAttribute("data-ag-no-i18n", "1");
        um.insertAdjacentElement("afterend", el);
      } else if (um.nextElementSibling !== el) {
        um.insertAdjacentElement("afterend", el);
      }
      if (el.getAttribute("data-cd-compact-state") !== desired || el.getAttribute("data-cd-lang") !== locale) {
        el.setAttribute("data-cd-compact-state", desired);
        el.setAttribute("data-cd-lang", locale);
        el.innerHTML =
          desired === "running"
            ? `<span class="cd-compact-ic cd-compact-ic-run" aria-hidden="true"></span><span class="cd-compact-lbl"></span>`
            : `<span class="cd-compact-ic cd-compact-ic-done" aria-hidden="true">${COMPACT_CHECK_SVG}</span><span class="cd-compact-lbl"></span>`;
        const lblNode = el.lastElementChild;
        if (lblNode) lblNode.textContent = labelTxt;
      }
    }
  };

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
    syncCompactReceipts(view);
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
  _bus.syncStepPlans = syncStepPlans;
  _bus.syncInvalidEmbeds = syncInvalidEmbeds;
  _bus.dismissTransientTailCards = dismissTransientTailCards;
  _bus.armTailCardSendDismiss = armTailCardSendDismiss;
  _bus.flushTailCardSendDismiss = flushTailCardSendDismiss;
  _bus.holdSendFloor = holdSendFloor;
  _bus.flushSendFloor = flushSendFloor;
  _bus.pinViewportBottomOnSend = pinViewportBottomOnSend;
  _bus.upgradeLargeUserMessagesImmediate = (root) => upgradeLargeUserMessages(root, true);
  _bus.evalEmbed = (el) => {
    if (!el) return;
    const embed =
      el.getAttribute && el.getAttribute("data-testid") === "agent-embed"
        ? el
        : el.closest && el.closest('[data-testid="agent-embed"]');
    if (embed) normalizeGraphiteCardEmbed(embed);
    if (!embed || !seenEmbeds.has(embed)) evalEmbeds((embed && embed.parentElement) || el.parentElement || el);
  };

  let dragDeferScanTimer = 0;
  let idleUmTimer = 0;
  const scheduleIdleUmSweep = () => {
    if (idleUmTimer || document.hidden) return;
    idleUmTimer = window.setTimeout(() => {
      idleUmTimer = 0;
      if (document.hidden || document.querySelector('[data-testid="pointer-drag-shield"]')) return;
      if (document.querySelector('[data-testid="conversation-view"][data-cd-switching="1"]')) return;
      upgradeLargeUserMessages(document);
    }, 90);
  };

  const scan = (force) => {
    if (document.hidden && !force) return;
    if (scanRaf) {
      window.cancelAnimationFrame(scanRaf);
      scanRaf = 0;
    }
    if (!force && document.querySelector('[data-testid="pointer-drag-shield"]')) {
      if (!dragDeferScanTimer) {
        dragDeferScanTimer = window.setTimeout(() => {
          dragDeferScanTimer = 0;
          if (!document.hidden) scan();
        }, 80);
      }
      return;
    }
    try {
      if (!compTaggedThisTurn) tagComposers();
      const views = document.querySelectorAll('[data-testid="conversation-view"]');
      const scanNow = performance.now();
      const pendingSwGlobal = _bus.pendingSwitchTarget;
      let anySwitching = !!(pendingSwGlobal && scanNow - pendingSwGlobal.at < 800);
      if (!anySwitching) {
        for (let i = 0; i < views.length; i++) {
          const v = views[i];
          const vst = viewState.get(v);
          if (v.hasAttribute("data-cd-switching") || (vst && vst.cid !== (v.getAttribute("data-cascade-id") || ""))) {
            anySwitching = true;
            break;
          }
        }
      }
      if (!anySwitching) {
        syncStepPlans(document);
        scheduleIdleUmSweep();
      }
      for (let vi = 0; vi < views.length; vi++) {
        const view = views[vi];
        const lastCh = view.lastElementChild;
        const region =
          lastCh && lastCh.classList && lastCh.classList.contains("flex-shrink-0")
            ? lastCh
            : view.querySelector(":scope > .flex-shrink-0");
        const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
        const content = getScrollContentEl(vp);
        const cid = view.getAttribute("data-cascade-id") || "";
        let st = viewState.get(view);
        const prevCid = st ? st.cid : "";
        const normCid = cid.trim().toLowerCase();
        const pendingSw = _bus.pendingSwitchTarget;
        const freshMountedSwitch =
          !st &&
          !!normCid &&
          normCid !== "conversation" &&
          !!(pendingSw && performance.now() - pendingSw.at < 1500 && (!pendingSw.cid || pendingSw.cid === normCid));
        const willSwitch = (st && prevCid !== cid) || freshMountedSwitch;
        const needFullMount = !(st && st.region === region && st.vp === vp && st.content === content);
        const isSwitchingView = view.hasAttribute("data-cd-switching") || willSwitch;

        let initH = 0;
        let vpW = 0;
        let navRes = 0;
        let ovRes = 0;
        let initContentH = 0;
        let initScrollTop = 0;
        let initNearBottom = false;
        if (needFullMount && region && region.classList.contains("flex-shrink-0")) {
          if (isSwitchingView && lastKnownComposerH > 0) {
            initH = lastKnownComposerH;
          } else {
            initH = Math.round(region.getBoundingClientRect().height);
            if (vp) {
              vpW = Math.round(vp.offsetWidth);
              const cs = getComputedStyle(view);
              navRes = Math.round(parseFloat(cs.getPropertyValue("--conversation-nav-reserve")) || 0);
              ovRes = Math.round(parseFloat(cs.getPropertyValue("--overview-panel-reserve")) || 0);
              initScrollTop = vp.scrollTop;
              if (!view.hasAttribute("data-cd-hydrating")) {
                initNearBottom = vp.scrollHeight - initScrollTop - vp.clientHeight <= 36;
              }
            }
            if (content) {
              initContentH = content.offsetHeight;
            }
          }
        } else if (!needFullMount && st && st.cid !== cid) {
          if (content && !isSwitchingView) initContentH = content.offsetHeight;
          if (vp && !isSwitchingView && !view.hasAttribute("data-cd-hydrating")) {
            initNearBottom = vp.scrollHeight - vp.scrollTop - vp.clientHeight <= 36;
          }
        }

        if (!isSwitchingView) syncViewAuxTags(view);
        if (willSwitch) {
          const hadPrevCid = !!(st && prevCid);
          view._cdNavDetached = false;
          view._cdNavGuardUntil = 0;
          if ((hadPrevCid || freshMountedSwitch) && !view.hasAttribute("data-cd-switching")) {
            armViewSwitch(view, cid);
          } else if (view.hasAttribute("data-cd-switching")) {
            checkSwitchProgress();
          }
          if (freshMountedSwitch && _bus.pendingSwitchTarget === pendingSw) _bus.pendingSwitchTarget = null;
        }
        if (!needFullMount) {
          if (st.cid !== cid) {
            st.cid = cid;
            const meta = content ? contentState.get(content) : null;
            if (meta) {
              meta.enteredAt = performance.now();
              if (initContentH > 0) meta.h = initContentH;
              meta.atBottom =
                !view._cdNavDetached &&
                (view.hasAttribute("data-cd-switching") ||
                  view.hasAttribute("data-cd-hydrating") ||
                  !vp ||
                  initNearBottom);
              syncVpPinned(vp, meta.atBottom);
            }
          }
          if (normCid && normCid !== "conversation" && !view.hasAttribute("data-cd-switching") && !view.hasAttribute("data-cd-hydrating")) {
            visitedCids.add(normCid);
            warmCascade(normCid);
          }
          bindSidebarPrewarmScroll();
          const embedScope = vp || view;
          embedScope.querySelectorAll('[data-testid="agent-embed"]').forEach((embed) => {
            normalizeGraphiteCardEmbed(embed);
            if (!seenEmbeds.has(embed)) evalEmbeds(embed.parentElement || embedScope);
          });
          syncEmbedLifecycleForView(view);
          if (!isSwitchingView && vp) {
            const gapEl = view.querySelector('[data-quotable-root="true"] > .gap-y-3');
            const hadPad = !!(gapEl && (gapEl._cdUnderfillPad || 0) > 0);
            const stillUnder = syncOlderUnderfillPad(view, vp);
            const meta = content ? contentState.get(content) : null;
            if (meta && content) {
              meta.h = Math.round(content.offsetHeight);
              if (hadPad && !stillUnder && meta.atBottom) {
                pinBottomExact(vp, content, meta, false);
              }
            }
          }
          continue;
        }
        if (st) {
          regionObserver.unobserve(st.region);
          if (st.vp) {
            viewportObserver.unobserve(st.vp);
            const cleanVp = vpCleanups.get(st.vp);
            if (cleanVp) cleanVp();
          }
          if (st.content) contentObserver.unobserve(st.content);
        }
        if (!region || !region.classList.contains("flex-shrink-0")) {
          evalEmbeds(vp || view);
          if (!isSwitchingView) sanitizeEscapedCurrencyCodes(vp || view);
          syncEmbedLifecycleForView(view);
          viewState.delete(view);
          continue;
        }
        st = { region, vp, content, cid, h: initH > 0 ? initH : -1, ovHost: null, floor: null };
        if (initH > 0) {
          applyComposerReserve(view, st, initH);
        }
        if (vp && vpW > 0) {
          const odd = ((vpW - navRes - ovRes) & 1) === 1;
          if (odd !== (view.getAttribute("data-cd-odd-w") === "1")) {
            if (odd) view.setAttribute("data-cd-odd-w", "1");
            else view.removeAttribute("data-cd-odd-w");
          }
        }
        evalEmbeds(vp || view);
        if (!isSwitchingView) sanitizeEscapedCurrencyCodes(vp || view);
        syncEmbedLifecycleForView(view);
        if (vp) {
          syncOlderUnderfillPad(view, vp);
          if (content) initContentH = Math.round(content.offsetHeight);
        }
        viewState.set(view, st);
        regionObserver.observe(region);
        if (vp) viewportObserver.observe(vp);
        if (content && vp) {
          const initAtBottom =
            !view._cdNavDetached &&
            (view.hasAttribute("data-cd-switching") ||
              view.hasAttribute("data-cd-hydrating") ||
              initNearBottom);
          const meta = { vp, view, h: initContentH, enteredAt: performance.now(), atBottom: initAtBottom };
          contentState.set(content, meta);
          syncVpPinned(vp, initAtBottom);
          bindViewportTracker(vp, view, meta, initScrollTop);
          contentObserver.observe(content);
          if (normCid && normCid !== "conversation" && !view.hasAttribute("data-cd-switching") && !view.hasAttribute("data-cd-hydrating")) {
            visitedCids.add(normCid);
            warmCascade(normCid);
          }
          bindSidebarPrewarmScroll();
          if (view.hasAttribute("data-cd-switching") || view.hasAttribute("data-cd-hydrating")) {
            checkSwitchProgress();
          }
        }
      }
      for (const [view, st] of viewState) {
        if (!view.isConnected) {
          regionObserver.unobserve(st.region);
          if (st.vp) {
            viewportObserver.unobserve(st.vp);
            const cleanVp = vpCleanups.get(st.vp);
            if (cleanVp) cleanVp();
          }
          if (st.content) contentObserver.unobserve(st.content);
          viewState.delete(view);
        }
      }
    } catch {}
  };

  const UNREADY_ACTIVE_EMBED_SEL =
    '[data-testid="agent-embed"]:not([data-cd-embed-sized="1"]):not([data-cd-embed-hidden="1"]):not([data-cd-embed-docked="1"]), .cd-turn-tail-embed:not([data-cd-embed-sized="1"]):not([data-cd-embed-hidden="1"])';

  let scanQueued = false;
  let scanRaf = 0;
  const queueScan = () => {
    if (scanQueued || document.hidden) return;
    if (document.querySelector('[data-testid="conversation-view"][data-cd-switching="1"]')) {
      if (scanRaf) return;
      scanRaf = window.requestAnimationFrame(() => {
        scanRaf = 0;
        if (!document.hidden) scan();
      });
      return;
    }
    scanQueued = true;
    queueMicrotask(() => {
      scanQueued = false;
      if (document.hidden) return;
      if (document.querySelector('[data-testid="conversation-view"][data-cd-switching="1"]')) {
        if (!scanRaf) {
          scanRaf = window.requestAnimationFrame(() => {
            scanRaf = 0;
            if (!document.hidden) scan();
          });
        }
        return;
      }
      scan();
    });
  };
  const flushPendingViewports = () => {
    if (document.hidden) return;
    const vps = document.querySelectorAll('[data-testid="autoscroll-viewport"]');
    for (let i = 0; i < vps.length; i++) {
      const vp = vps[i];
      if (vp._cdNeedsWakeFlush || vp._cdCollapsedUnfocused) {
        vp._cdCollapsedUnfocused = false;
        flushViewportAfterCollapse(vp, !!vp._cdFlushSnapBottom);
      }
    }
  };
  const onWinFocusWakeEmbeds = () => {
    if (!document.hidden) {
      flushPendingViewports();
      if (document.querySelector(UNREADY_ACTIVE_EMBED_SEL)) {
        queueScan();
      }
    }
  };
  window.addEventListener("focus", onWinFocusWakeEmbeds, { passive: true });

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
      if (!needScan && document.querySelector(UNREADY_ACTIVE_EMBED_SEL)) {
        needScan = true;
      }
      if (needScan) {
        scan();
        return;
      }
      for (const [view, st] of viewState) {
        if (!view.isConnected) {
          regionObserver.unobserve(st.region);
          if (st.vp) {
            viewportObserver.unobserve(st.vp);
            const cleanVp = vpCleanups.get(st.vp);
            if (cleanVp) cleanVp();
          }
          if (st.content) contentObserver.unobserve(st.content);
          viewState.delete(view);
        }
      }
    } catch {}
  };
  scan(true);
  tagPortalCards(document);
  markAsyncImages(document);
  sanitizeEscapedCurrencyCodes(document);
  syncMediaModalGallery();
  queueMicrotask(() => scan(true));
  _bus.layoutKick = queueScan;
  _bus.tagComposers = tagComposers;
  _bus.syncOverlayButtons = (ovHost) => {
    if (!ovHost || !ovHost.isConnected) return;
    const view = ovHost.closest && ovHost.closest('[data-testid="conversation-view"]');
    const st = view && viewState.get(view);
    if (st && st.h > 0) applyComposerReserve(view, st, st.h);
  };
  _bus.pinSettlingViews = pinSettlingViews;
  _bus.syncPendingTailRoomHold = syncPendingTailRoomHold;
  _bus.pinViewToBottomIfAtBottom = (view) => {
    if (!view || !view.isConnected) return;
    const now = performance.now();
    if (view._cdNavDetached || now < (view._cdNavGuardUntil || 0)) return;
    const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
    if (!vp || now - (vp._cdLastUserInputAt || 0) < 350 || isVpScrollCooling(vp, now)) return;
    const content = getScrollContentEl(vp);
    const meta = content ? contentState.get(content) : null;
    const maxT = Math.max(0, vp.scrollHeight - vp.clientHeight);
    if ((meta && meta.atBottom) || maxT - vp.scrollTop <= 56) {
      vp._cdLastDomShiftAt = now;
      pinBottomExact(vp, content, meta, false);
    }
  };
  _bus.warmCascade = warmCascade;
  schedulePinnedPrewarm();
  _bus.onCollapsibleShrink = (el, snapHint) => {
    const vp = el && el.closest && el.closest('[data-testid="autoscroll-viewport"]');
    if (!vp) return;
    const view = vp.closest && vp.closest('[data-testid="conversation-view"]');
    if (view && view.hasAttribute("data-cd-hydrating")) return;
    const now = performance.now();
    if (isVpScrollCooling(vp, now)) return;
    if (!document.hasFocus()) vp._cdCollapsedUnfocused = true;
    const navLocked = !!(view && (view._cdNavDetached || now < (view._cdNavGuardUntil || 0)));
    const content = getScrollContentEl(vp);
    const meta = content ? contentState.get(content) : null;
    const maxT = Math.max(0, vp.scrollHeight - vp.clientHeight);
    const shouldSnap = !!(snapHint && !navLocked && ((meta && meta.atBottom) || maxT - vp.scrollTop <= 40));
    flushViewportAfterCollapse(vp, shouldSnap);
  };
  _bus.cascadeHandlers.push(queueScan);
  _bus.langHandlers.push(syncTxtDocLabels);
  _bus.langHandlers.push(() => syncInvalidEmbeds(document));
  _bus.langHandlers.push(() => {
    document.querySelectorAll('[data-testid="conversation-view"]').forEach(syncCompactReceipts);
    if (activeGallery) syncGalleryChrome(activeGallery);
  });
  _bus.visHandlers.push(() => {
    if (document.hidden) flushAllPatchedEditors();
    else {
      scan();
      flushPendingViewports();
    }
  });
  _bus.slowTicks.push(pruneViews);

  onClean(() => {
    const safeRun = (fn) => {
      try {
        fn();
      } catch {}
    };
    while (draftTrackerCleanups.length) {
      safeRun(draftTrackerCleanups.pop());
    }
    for (const [, st] of patchedEditors) {
      safeRun(() => restorePatchedUpd(st));
    }
    patchedEditors.clear();
    safeRun(() => {
      document.removeEventListener("pointerdown", onNavPointerDownCapture, true);
      document.removeEventListener("click", onNavClickCapture, true);
      document.removeEventListener("keydown", onNavKeyDownCapture, true);
      document.removeEventListener("paste", onComposerPasteCapture, true);
      document.removeEventListener("keydown", onPasteDocKeyDownCapture, true);
      document.removeEventListener("click", onPasteDocClickCapture, true);
      document.removeEventListener("click", onTxtCardClick, false);
      document.removeEventListener("click", onStepPlanItemClick, false);
      document.removeEventListener("change", onAskCardEvent, true);
      document.removeEventListener("input", onAskCardEvent, true);
      document.removeEventListener("click", onAskCardEvent, true);
      document.removeEventListener("pointerdown", onAskCardEvent, true);
      document.removeEventListener("focusin", onAskCardEvent, true);
      document.removeEventListener("focusout", onAskCardEvent, true);
      document.removeEventListener("keydown", onAskCardKeydown, true);
      for (const tid of pendingAskStopTimers) window.clearTimeout(tid);
      pendingAskStopTimers.clear();
      document.removeEventListener("pointerdown", onConversationImgTriggerCapture, true);
      document.removeEventListener("click", onModalActionClickCapture, true);
      document.removeEventListener("keydown", onModalGalleryKeyDownCapture, true);
      document.removeEventListener("pointerdown", onModalPointerDownCapture, true);
      document.removeEventListener("pointermove", onModalPointerMoveCapture, true);
      document.removeEventListener("pointerup", onModalPointerUpCapture, true);
      document.removeEventListener("dblclick", onModalDblClickCapture, true);
      document.removeEventListener("wheel", onModalWheelCapture, true);
      clearActiveGalleryUi();
      lastMediaTrigger = null;
      galPreloadCache.clear();
      if (modalWheelTimer) window.clearTimeout(modalWheelTimer);
      modalWheelTimer = 0;
      if (dragDeferScanTimer) window.clearTimeout(dragDeferScanTimer);
      dragDeferScanTimer = 0;
      if (idleUmTimer) window.clearTimeout(idleUmTimer);
      idleUmTimer = 0;
      modalPress = null;
      window.removeEventListener("message", onEmbedFillMessage, true);
      window.removeEventListener("focus", onWinFocusWakeEmbeds);
      window.removeEventListener("pagehide", onPageHideFlush);
    });
    safeRun(() => {
      if (patchedUint8From && origUint8From && Uint8Array.from === patchedUint8From) {
        Uint8Array.from = origUint8From;
      }
      closePastePreview();
      pastedDocsByScope.clear();
      composerCardSlotsByCid.clear();
      cardComposerDraftsByCid.clear();
    });
    document.querySelectorAll('[data-markdown-root] code').forEach((code) => {
      if (typeof code._cdOrigEscCode === "string") {
        if (code.firstChild && code.firstChild === code.lastChild && code.firstChild.nodeType === 3) {
          code.firstChild.nodeValue = code._cdOrigEscCode;
        }
        delete code._cdOrigEscCode;
      }
    });
    document.querySelectorAll(".cd-txt-doc-card, .cd-um-fold-btn, .cd-paste-doc-strip, .cd-paste-queue-send-btn, .cd-sp-head, .cd-ask-rec-pill, .cd-compact-receipt").forEach((el) => {
      if (el.classList.contains("cd-ask-rec-pill")) {
        const ns = el.nextSibling;
        if (ns && ns.nodeType === 3 && typeof ns._cdOrigRecPrefix === "string") {
          ns.nodeValue = ns._cdOrigRecPrefix + ns.nodeValue;
          delete ns._cdOrigRecPrefix;
        }
      }
      el.remove();
    });
    document.querySelectorAll("[data-cd-ask-receipt]").forEach((bx) => {
      if (bx._cdRecEnterTimer) window.clearTimeout(bx._cdRecEnterTimer);
      bx.removeAttribute("data-cd-ask-receipt");
      bx.removeAttribute("data-cd-receipt-enter");
    });
    document.querySelectorAll("[data-cd-ask-receipt-head]").forEach((hd) => {
      hd.removeAttribute("data-cd-ask-receipt-head");
    });
    document.querySelectorAll('[data-testid="step-plan"]').forEach((pl) => {
      if (pl._cdSpEnterTimer) window.clearTimeout(pl._cdSpEnterTimer);
      if (pl._cdSpSnapRaf) window.cancelAnimationFrame(pl._cdSpSnapRaf);
      delete pl._cdSpSeen;
      pl.removeAttribute("data-cd-sp-enter");
      pl.removeAttribute("data-cd-sp-running");
      pl.removeAttribute("data-cd-sp-snap");
    });
    document.querySelectorAll('[data-testid="step-plan-item"]').forEach((el) => {
      if (el._cdSpTimer) window.clearTimeout(el._cdSpTimer);
      delete el._cdPrevStatus;
      el.removeAttribute("data-cd-sp-cta");
      el.removeAttribute("data-cd-sp-filled");
      el.removeAttribute("data-cd-sp-resumed");
      el.removeAttribute("data-cd-check-draw");
    });
    document.querySelectorAll('[data-testid="send-button"][data-cd-paste-ready="1"]').forEach((btn) => {
      btn.removeAttribute("data-cd-paste-ready");
    });
    document.querySelectorAll(".cd-turn-tail-embed").forEach((te) => {
      if (te._cdRemoveTimer) window.clearTimeout(te._cdRemoveTimer);
      if (te._cdEnterTimer) window.clearTimeout(te._cdEnterTimer);
      if (te._cdParkRestoreTimer) window.clearTimeout(te._cdParkRestoreTimer);
      delete te._cdPreAttachedCid;
      delete te._cdPreAttachedAt;
      te.removeAttribute("data-cd-tail-enter");
      te.removeAttribute("data-cd-tail-fade");
      te.removeAttribute("data-cd-embed-holding");
    });
    for (const [, rec] of tailPoolBySig) {
      if (rec && rec.tailEmbed && rec.tailEmbed._cdParkRestoreTimer) {
        window.clearTimeout(rec.tailEmbed._cdParkRestoreTimer);
      }
    }
    tailPoolBySig.clear();
    tailPoolByCid.clear();
    seenTailSigs.clear();
    if (tailParkHost && tailParkHost.isConnected) tailParkHost.remove();
    tailParkHost = null;
    document.querySelectorAll(".cd-turn-tail-slot").forEach((sl) => {
      if (sl._cdRoomHoldTimer) window.clearTimeout(sl._cdRoomHoldTimer);
      sl.removeAttribute("data-cd-room-hold");
      sl.style.removeProperty("--cd-room-h");
    });
    document.querySelectorAll(".cd-turn-tail-iframe, [data-testid=\"agent-embed\"] iframe").forEach((fr) => {
      clearPendingEmbedFallback(fr);
      if (typeof fr._cdAlignLoadFn === "function") {
        try {
          fr.removeEventListener("load", fr._cdAlignLoadFn);
        } catch {}
        delete fr._cdAlignLoadFn;
        delete fr._cdAlignLoadGen;
        delete fr._cdAlignBound;
      }
      if (fr._cdSrcdocGuardGen) {
        try {
          delete fr.srcdoc;
        } catch {}
        delete fr._cdSrcdocGuardGen;
      }
    });
    document.querySelectorAll('[data-testid="agent-embed"][data-cd-embed-docked="1"]').forEach((el) => {
      delete el._cdRawCache;
      delete el._cdOrigSandbox;
      delete el._cdTailEmbed;
      el.removeAttribute("data-cd-embed-docked");
    });
    document.querySelectorAll('[data-testid="agent-embed"]').forEach((el) => {
      delete el._cdRawCache;
    });
    document.querySelectorAll(".cd-turn-tail-slot").forEach((el) => el.remove());
    document.querySelectorAll('[data-testid="agent-embed"][data-cd-embed-hidden="1"]').forEach((el) => {
      delete el._cdForceHidden;
      el.removeAttribute("data-cd-embed-hidden");
    });
    document.querySelectorAll('[data-cd-invalid-embed="1"]').forEach((el) => {
      const orig = el.getAttribute("data-cd-orig-inv-text");
      if (orig !== null) el.textContent = orig;
      el.removeAttribute("data-cd-invalid-embed");
      el.removeAttribute("data-cd-invalid-embed-hidden");
      el.removeAttribute("data-cd-orig-inv-text");
      el.removeAttribute("data-cd-inv-src");
      el.removeAttribute("data-cd-inv-base");
      el.removeAttribute("data-cd-inv-lang");
    });
    document.querySelectorAll('[data-cd-embed-wrap-hidden="1"]').forEach((el) => {
      el.removeAttribute("data-cd-embed-wrap-hidden");
    });
    regionObserver.disconnect();
    viewportObserver.disconnect();
    contentObserver.disconnect();
    for (const [view, st] of viewState.entries()) {
      if (st.vp) {
        const cleanVp = vpCleanups.get(st.vp);
        if (cleanVp) cleanVp();
        delete st.vp._cdUmW;
      }
      finishViewSwitch(view);
      view.style.removeProperty("--cd-composer-h");
      if (st.scrim && st.scrim.isConnected) st.scrim.style.removeProperty("height");
      if (st.floor && st.floor.isConnected) st.floor.remove();
      if (st.content) {
        st.content.style.removeProperty("padding-bottom");
        st.content.removeAttribute("data-cd-floor");
      }
      const leftoverOv = st.ovHost || view.querySelector("[data-autoscroll-overlay-host]");
      if (leftoverOv) {
        leftoverOv.style.removeProperty("--cd-composer-h");
        const ovKids = leftoverOv.children;
        for (let oi = 0; oi < ovKids.length; oi++) {
          if (ovKids[oi].tagName === "BUTTON") ovKids[oi].style.removeProperty("margin-bottom");
        }
      }
      view.removeAttribute("data-cd-odd-w");
      delete view._cdAutoScrollDelta;
      delete view._cdAutoScrollAt;
      delete view._cdNavDetached;
      delete view._cdNavGuardUntil;
      delete view._cdSwitchingUntil;
      delete view._cdSettleGuardUntil;
      delete view._cdSwitchedAt;
      delete view._cdSwitchPressAt;
      delete view._cdSwitchSettled;
      delete view._cdSwitchSettledAt;
      delete view._cdSwitchTargetCid;
      delete view._cdHydrateTimer;
      delete view._cdSwitchEndTimer;
      delete view._cdSettleRaf;
      delete view._cdRowsEnterTimer;
      delete view._cdRowsEnterEl;
      delete view._cdRowsEnterEnd;
      delete view._cdBodySeenAt;
      delete view._cdStableSince;
      delete view._cdLastSettleH;
      delete view._cdColdGated;
      delete view._cdPreparedCid;
      delete view._cdPostSwitchCid;
      delete view._cdPostSwitchRaf;
      clearTerminalAskStop(view);
      delete view._cdAskStopTimer;
    }
    if (scanRaf) {
      window.cancelAnimationFrame(scanRaf);
      scanRaf = 0;
    }
    settlingViews.clear();
    if (embedHeightSaveTimer) {
      window.clearTimeout(embedHeightSaveTimer);
      flushEmbedHeightCache();
    }
    if (imgDimSaveTimer) {
      window.clearTimeout(imgDimSaveTimer);
      flushImgDimCache();
    }
    if (prewarmSbScrollTimer) {
      window.clearTimeout(prewarmSbScrollTimer);
      prewarmSbScrollTimer = 0;
    }
    if (prewarmSbEl) {
      prewarmSbEl.removeEventListener("scroll", onSidebarPrewarmScroll, true);
      prewarmSbEl = null;
    }
    embedHeightCacheBySig.clear();
    tailHeightByCid.clear();
    imgDimCacheBySrc.clear();
    visitedCids.clear();
    stepPlanTurnByCid.clear();
    document.querySelectorAll('[data-cd-older-underfill="1"]').forEach((el) => {
      el.style.paddingTop = "";
      el._cdUnderfillPad = 0;
      el.removeAttribute("data-cd-older-underfill");
    });
    document.querySelectorAll('[data-cd-img-hold="1"]').forEach((im) => releaseImgHold(im));
    while (idleWarmTimers.length) {
      window.clearTimeout(idleWarmTimers.pop());
    }
    for (const [, rec] of warmSubs) {
      try {
        rec.sub.unsubscribe();
      } catch {}
    }
    warmSubs.clear();
    cachedTrajPool = null;
    viewState.clear();
    document.querySelectorAll('[data-cd-comp-env="1"], .cd-composer-floor').forEach((el) => el.remove());
    document.querySelectorAll("[data-cd-floor]").forEach((el) => el.removeAttribute("data-cd-floor"));
    document.querySelectorAll("[data-cd-gutter]").forEach((el) => el.removeAttribute("data-cd-gutter"));
    document.querySelectorAll('[data-cd-paste-committing="1"]').forEach((c) => {
      if (c._cdCommitTimer) window.clearTimeout(c._cdCommitTimer);
      c._cdCommitTimer = 0;
      c.removeAttribute("data-cd-paste-committing");
    });
    document.querySelectorAll('[data-testid="conversation-view"]').forEach((v) => {
      if (v._cdSendHoldTimer) window.clearTimeout(v._cdSendHoldTimer);
      v._cdSendHoldTimer = 0;
      v._cdSendHoldUntil = 0;
      if (v._cdTailDismissTimer) window.clearTimeout(v._cdTailDismissTimer);
      v._cdTailDismissTimer = 0;
    });
    ["data-cd-comp-shell","data-cd-has-toolbar","data-cd-comp-toolbar","data-cd-comp-card","data-cd-comp-editor","data-cd-comp-lex","data-cd-comp-att","data-cd-comp-flat","data-cd-comp-add","data-cd-comp-model","data-cd-comp-actions","data-cd-voice-slot","data-cd-comp-perm","data-cd-perm-turbo","data-cd-comp-ctx","data-cd-model-fallback","data-cd-tail-spacer","data-cd-exp-rail","data-cd-txt-host","data-cd-txt-collapsed","data-cd-um-host","data-cd-um-folded","data-cd-has-paste-docs","data-cd-has-unrecognized-text","data-cd-paste-committing","data-cd-hover-card","data-cd-hover-shell","data-cd-ask-frame","data-cd-ask-card","data-cd-ask-inner","data-cd-ask-kind","data-cd-ask-multi","data-cd-ask-head","data-cd-ask-head-wrap","data-cd-ask-body","data-cd-ask-list","data-cd-ask-opt-item","data-cd-ask-sel","data-cd-ask-bottom","data-cd-ask-writein-sel","data-cd-ask-writein-row","data-cd-writein-active","data-cd-rec-upgraded","data-cd-ask-footer","data-cd-ask-primary","data-cd-ask-receipt-inline","data-cd-ask-receipt-wrap","data-cd-ask-toggle","data-cd-sp-item-in","data-cd-sp-snap","data-cd-switching","data-cd-hydrating","data-cd-vp-hydrating","data-cd-dock-enter","data-cd-stop-enter","data-cd-rows-enter","data-cd-pinned","data-cd-img-hold","data-cd-has-tail-slot","data-cd-embed-ready","data-cd-embed-provisional","data-cd-embed-sized","data-cd-embed-holding","data-cd-embed-dismissing","data-cd-room-hold","data-cd-tail-fade"].forEach((a) => {
      document.querySelectorAll("[" + a + "]").forEach((el) => el.removeAttribute(a));
    });
  });
})();


(function initSelectorOptimizer() {
  const TARGET_SHEET = /^(ag-|cd-md-shared$|suzhe-graphite-style$|antigravity-user-custom-style$)/;
  const MAX_VARIANTS = 36;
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
          void 0;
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

  function expandOnce(sel) {
    let at = -1;
    scanTop(sel, (c, i) => {
      if (c === ":" && sel[i - 1] !== ":" && /^:is\(/i.test(sel.slice(i, i + 4))) {
        at = i;
        return false;
      }
    });
    if (at < 0) return { out: [sel], dummy: true };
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
      if (!freeLeft) return null;
      if (pre.trim()) {
        if (/[>+~]\s*$/.test(pre)) return null;
        const p = pre.trim();
        if (!/^(html|body)(?![\w-])/i.test(p)) return null;
        if (args.some((a) => /^(html|body)(?![\w-])/i.test(a.trim()))) return null;
      }
    }
    const out = [];
    let liveCount = 0;
    let onlyStarDummy = true;
    for (const arg of args) {
      if (DUMMY_ARG.test(arg)) continue;
      liveCount++;
      if (arg !== "*") onlyStarDummy = false;
      const s = spec(arg);
      const d = [target[0] - s[0], target[1] - s[1], target[2] - s[2]];
      if (d.some((x) => x < 0)) return null;
      let body = arg;
      if (arg === "*") body = freeLeft && freeRight ? "*" : "";
      else if (!freeLeft && /^[A-Za-z_\-\\*]/.test(arg)) return null;
      if (!body && !pre && !post) body = "*";
      out.push(pre + body + pad(d) + post);
    }
    return { out, dummy: liveCount === 1 && onlyStarDummy && args.length >= 2 };
  }
  function expandAll(sel) {
    let list = [sel];
    let anyChanged = false;
    let onlyDummy = true;
    for (let round = 0; round < 4; round++) {
      const next = [];
      let changed = false;
      let aborted = false;
      let roundDummy = true;
      for (const s of list) {
        const res = expandOnce(s);
        if (res === null) {
          aborted = true;
          break;
        }
        const r = res.out;
        if (r.length !== 1 || r[0] !== s) {
          changed = true;
          if (!res.dummy) roundDummy = false;
        }
        next.push(...r);
        if (next.length > MAX_VARIANTS) {
          aborted = true;
          break;
        }
      }
      if (aborted) return anyChanged ? { list, onlyDummy } : null;
      list = next;
      if (!changed) break;
      anyChanged = true;
      if (!roundDummy) onlyDummy = false;
    }
    return { list, onlyDummy };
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
    let allDummy = true;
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
      if (!r.onlyDummy) allDummy = false;
      outItems.push(...r.list);
    }
    if (!outItems.length) return;
    const newSel = [...new Set(outItems)].join(", ");
    if (newSel === sel) return;
    if (!allDummy && !sameMatches(sel, newSel)) {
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
  const FRAME_MS = 33.333333333333336;
  const DEPART_MS = 260;
  const HANDOVER_MS = 900;
  const SHIMMER_PERIOD_MS = 3000;
  const SHIMMER_INITIAL_PHASE_MS = 450;
  const SHIMMER_HANDOVER_MS = 2400;
  const MIN_TAIL_ELAPSED_MS = 1800;
  const TAIL_REMAIN_THRESHOLD_MS = 1500;
  const TAIL_FRAMES = 20;
  const MARK_INNER =
    '<span class="cd-wm-layer" data-cd-wm-slot="a" data-cd-wm-active="1"><span class="cd-wm-box"><span class="cd-wm-strip"></span></span></span>' +
    '<span class="cd-wm-layer" data-cd-wm-slot="b"><span class="cd-wm-box"><span class="cd-wm-strip"></span></span></span>';

  const SHEETS = {"grow":{"frames":10},"default.in":{"frames":16},"default.loop":{"frames":40,"rest":38},"default.out":{"frames":14},"think.in":{"frames":16},"think.loop":{"frames":110,"seams":[54],"rest":95},"think.out":{"frames":15},"search.in":{"frames":16},"search.loop":{"frames":20,"rest":4},"search.out":{"frames":14},"read.in":{"frames":21},"read.loop":{"frames":60,"rest":44},"read.out":{"frames":19},"code.in":{"frames":16},"code.loop":{"frames":75,"seams":[18,37,56],"rest":74},"code.out":{"frames":9},"write.in":{"frames":31},"write.loop":{"frames":60,"rest":36},"write.out":{"frames":14},"compose.in":{"frames":16},"compose.loop":{"frames":62,"rest":49},"compose.out":{"frames":12},"blocked.in":{"frames":16},"blocked.loop":{"frames":30,"rest":0,"held":true},"blocked.out":{"frames":16}};
  const SHEET_URLS = {"grow":"data:image/webp;base64,UklGRkYEAABXRUJQVlA4TDoEAAAvL8B3EL/kNJIkR8o+BY+/cOv954+eymk3XEWSJCvZ+7hkYQD/AnAAf++YdhVJtqv03kdwgRZMIB4R+e/FdRzbVtsMH/MG5bRzJe7Ijbktb/NK+fMlPqHMw4PuXzgOQJOBFPBPIWvQXKNgHxoZUBaMMsjoAmgFKiwhaUZn1RVBQxx8MCiUhlAmQg2rvVAFkCUs/mqnrBBgGQdIqCMjM15C5CDJ3Klm7OQaEAlynNOJ8TIp1hxmcZrnLH9nSF97tq3hdXtCQsJKtRh4ZQEgYiBQCBKVksiMNSSocAAl7MqCCosMRP4hYaWKQxEELCKEBIjKQCXiQAMnIpgGnFBVBIFKhlaNhrLQ4BTEjbhw78jS+fHPIb/r6k4E4nHx7ifxeNFrnzDHvL9/N738n8n7rs/PXx3SZmszJMmetW3bu2PPdK9t27aZaw36B3flm5FP7Cd0RGb2m/VG9H8Ccn/H/9wwybUM4NTe6FfMHB71gozYobRhIkS6i4luAoAPTM7U2LuhDO9YG8iY9P+0tYGNW2xNMptqa5XZeFvBrN7WQMYk42zJI5NnYr03Q9vRZk8m7KK4yYIYM7odQTBrnmXydtwu5mAH6lc5HpD/yVeP3hyB3MKTipkPf/oOUnVCaY/XQVTtV8TtAWDgBJPT7/YWsuF8e8dMjliLbNxja5PZaFtsNspWtdHuHlty2ORozvp8k+n2vh+nnXb2pG47pbhFEEOqO+0F080/kndm+nfBjZvlc+4/\/t9WX7sQJaQwyw9yYnYSyBImzoJYzmQH8O0gbVu3vTXKcIq9ByYv7Z03eW8vmry2d83kob3VJsvtpVnatm574mhTBXEWZbFgumySnyqo3eseXoheOFdAsWyLj0hj3nxQ3HexGWXosdLeK8W4qYgvIFImj0F4Q3sL8CvQfJm9DjZstxdNKu398rQ9ZfbkIu2SAI6kNSLIPcpTgSx9obtVxBDZ+LZP8Z5LGwS4rEN+5gpZfh+zNjYOAk07wMx88CPMXdbeBJmmiMsg3AFKcRBhPZMbESJtJcJc2jSEMbRmhHCQkg0I8pGyQjBv6p4L6rKDedkouIONc4vNQ1LAtXbOdbeoFmjGHmbmnQtgAmsdSEWqS3sxFjExYLykXMd4SLmPUaQEjNqdur29GLJAt1BQXZoXveD2zrzuuCZXwLjxyjb/qhlozm7FzH4mTKNXiX4jyhWldSgHddtQsrqtKE53GaV5d5IfiSIzd+f5GYK70W3zl0dKIemvY10X0vCSPYp3zoo4SzhxFszXYtLOgOJY2/SnCmlS+htFZiXNzsEOpzuZ09kRRyS4pt9SyPvHk3P+1g+g8kPMzNHjvODEFOdckoc7jvMk6RbOj0N50eOIv3XuePwhBdRLpl193Ap1QzHvmgc0TuX3deK8S+ApOGeTluK8TGrA6diX934YR1pPcebpF4H+Jv9MAw==","default.in":"data:image/webp;base64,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","default.loop":"data:image/webp;base64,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","default.out":"data:image/webp;base64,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","think.in":"data:image/webp;base64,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","think.loop":"data:image/webp;base64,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","think.out":"data:image/webp;base64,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","search.in":"data:image/webp;base64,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","search.loop":"data:image/webp;base64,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","search.out":"data:image/webp;base64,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","read.in":"data:image/webp;base64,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","read.loop":"data:image/webp;base64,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","read.out":"data:image/webp;base64,UklGRkoJAABXRUJQVlA4TD4JAAAvL8DjEJfnKJIk1creDwL+jWx9/0dygNufRDiOJMlRsgetrMEO/I/giw28TjSESLJdVT1EDShAEf498HNcyJEkOW7i5g4FrTV+IOl/BO2gD3RAn8b2HmYJJG0CbPtrqOzoYYcf1guwzg4cUyW+UmQONie9docUKfTfA40pKA3KSuWgCAQCMLEuYl5EihKkep0XsWWRWKu5ZIEAGWBjgAlzjAFM5ABgCjACmAJA2d+CkgFYKFSCY4BDSKiYgZIgxJAgOEU4BjhCyTDC7LdOGDM8QkLEHFPQekJY0EN8sgKmWghlyCAkVGQIcAzwkjBjDomIAQ4h4EGGgAeZrsAcYMocEUIPFQ3EHoqAUU4A0hAqiJbheyrVxvzXUdD5RK1yFAMCaaFSQ1PCrSGzNtk629706EXD7gZ/v7H+cQUW8fjthuBqC5ADVoeD+IAQIfRpRRzemzSTXpO6/nm25sNof+sXGus1rOafcWyyOmqdTvJ/d3Cbn/Er/7pfy+fy1W8ep9z3RafXPdu+b8/r5+nwtm3b8qbatqU2zkB7UqxQirtbcHdZkyruXspoKri7u7u71IucgxLc3Su4pjgh21849v3Yj27nt3M6M00R/Z8A+l/SryXfuQ35ejZrx0cj/jQeD0z6jwGBfwOIrmHAPWit25R8xkA73k+pKMQJPir1IW6utESCXSpLJe2VbsuyVVZIhim1lK1SOd1TtEppn6ykCq0SDPmi9GeEaC6pV+yEsMU/SP17aytgt3gZQJTvImPfBZf6QdKagbo41kLcS15l2FFgAHn+LJm7rNwbThcSAXSrbcDpK2Mib6UYkAWhrZpSegQAjH2p9CtahCFKsyBso/QXpIk/VKJEtnyVwzJkqnQWwV8lQDbepbJR1JGUO0gWkqq5rybxiFqpUMEosxI52wAxIWRgkRtWhM9/S0aa/dxk7O9MF0m9yp/Vw7I+cJhXFnCIl9f+YPL4mdJsZMdLpxnt7wEA9hoGfK16Nt2IQt0hTHAqHRsNWB+41BpBulLFJxbabLVrstsquyEc/0tpqGy6Sp4I75XmyywqNUU9vimdTBSFJqmYbgrmkXpDga0OKb+dBmDqNwOo+LRe/VqeIiNTK1angk9/\/DBTxnMaMIdXO3anF9x/w8sT5dcLvZDQMpPPl7bQRiezyYN4kJpfoyVlvQwwxUgQqFIlHsCNH2r+kO9WcHWBdqPaZx3/KPwbwr5q1Fli9VM4JRptQH3JTFJ0TxS0NMB0SfDkhwqdiQUQ+9oAotL3n7TcbyLxn+BSJgH5r7u3/g0VuPsJcE/EtCoAvOIUzM59B9aLxDujMHk+9MrnFTQjDKNf/OZTbTy0zz5x+TQG4ktcykPa45PK8Y0bThmyQYa/FFYkArZ9RpzXkaYv2QoAYW8MCJRNcuurAGEVA2i2KK4q6a8qOm7E13lWANFnSdHdSdPWbQTRqdxm231I+rHellNERMmdgBtvqODNnYHQM0RE7hNBxDEXAJZruOZo1nAq1AeI/MyJ8nfv8CGPh05fXmX7Ab3XuPg0hPCpm0tJmwhZXJ5DOorLVZnVpc9dOuSMQXNk0aTb9RhAE2NqyS7oOwhtoCE0QzTgp75sQT1jfi+yAZj+gfRvFxwxhuhdhb3/InlGo4vViH5EAhjhMkr/y3AgsQaR74LJc/yJYzMAeECMF2mWcjrRDYh4z4l88xr4kqdDV9JrNyfTubFATD1GDyDMYVMc0mAus2SPuAyXTeLyWHZd4adxe2QVdSW1R7+aRpkeiWaZdD0BEJtvEH1dFg+E5XiR7vEAUM0oIp+jNX1Inr5x3mHqpEkxTn9ad8BaI8QGTCeecwHgPp3ZUucPk9mapsT4eBhgT+ZEp3Mb+ZGnQ7fvB1amVdFA/0qM5kFrbcCmBsS2klwuS9CMSzvZYy5XZYu4hEhsJbnQPdFa0lus+TavAnCf6w2MqkR6Q6xA8wIgcqcnkc5Xy1pEAgj1Kgj96QkQ9iKuiyC0VWAzW3O3SgaxPR4G2IOIs9+6Rn7k8dCb2Y4B6PmkBKMcaHuGsDlpFWB8YS6XIHVweSxrwWWhbDOXqlaR/TUXaizoGUJ8d3cAhhYhnV6vfAqI6Lc36Xy/4W90P1xQutO6AcAzRnOhvcZotmZ8TUYpdiAhkDgXcqw7TR4mD7WNjppelFH5RADo8Q+bQnYIu37jsgbSg1xyZGu4bJcV5/IzStT1Gxc6Fi7YQ3wzNwwY9ySY/mvTLNnvWAXZgS5OThYAWM0pS7OVU35fIMbMifwdDid5mgy+2PJcJqM/VwEgrDKf9RCOf83FFC1CQy5mSBdz+RUmWcWFFkmOscmfIphJfF1b+tvGNXIxUk2zZL9jFWQHujg5WQBgNacszVZO+X2BGDMn8nc4nORx8s+JdyZOXsu7Ap2qMpoHbWgRNkGJAsxgswfiLmzqSvqwKRQvusOG9lo18Sf40IGBwMiaxPptJsnTLNnvGOgNsgNdnJwsALCaU5ZmK6f8vkCMmRP5OxxO8vj5sd6ytf6cSkcAGF+cjzkCWvtbNlsh3skmW/KCTRlJZTamtoI+X9nQj7tWIOoMcU7eHfyFxGmW7HcM9AbZgS5OThYAWM0pS7OVU35fIMbMifwdDid5Xk1vMmxWCU5H7ACs+/h8joU24QebsxAXZVNEEsjGNUDQ28WGSsYA6FmLGH9Y/mThSRKmWbLfMdAbZAe6ODlZAGA1pyzNVk75fYEYMyfydzic5AH39YJRU+qaGGWOAwALo6bQxmXymSpAFT4tRIF8Untqppj4UJnRwLQ3RESvNuU6OdCvgMKkTQoHoswc5A0BII/TVs15Tt8jAftLTvTdYQkgj8SBs2+t+sKpag8AQ38xGg7tPkaxgueMhgu2MaphAzDiN9GrTblOFlTkTtvzPkRJ4UCUmYW0IQDkcdqqOc/peyRgf8mJvjssAeQh+kuZkE+s3vUFYlM5tQSACSZGHTT4zKiVJvzXq025TibJY4C42knhQJSZB73dt+s9NQSAPCbCrZrznL5HAvaXnOi7wxJAHtMPDO64ws0p1QbgBaeGADCu8Tonm/0aADGZXNwPRVjBhUzV9y/W5LAhojejgfEvOdGHXEsQebJPCfbmlQN0yfFn9LUHAPT9wMdrrAZ5fGhfT81mRnQiCujux4mcK9cH0f8JBA==","code.in":"data:image/webp;base64,UklGRq4LAABXRUJQVlA4TKELAAAvL8C/EOcHObJt1Urv+10S+EBa5D+0ucO7G83BcSRJjpK9hxbWYAf+R/DFBl5HTDuOJElqsgfe/LEAi+S/D/ethhzbdttm8CFekJKccyzG7bofr73PigAeyQ+FAAIgAo2GCrdOdvPFdgfOMsBNaoOvFFljc0XLuE6RQl0UiQFUAyVATIhWKDVDRdhUVK4VgUAAJs5akRigCaCnjgRgIgKAAaADGP6TSKcaHBMcQhOOrgQAw0Y5hAxhxBEjBGGG/giQqaHDARkiJgwpNIxYYQBARRgWMCTq6AECQE8cCYbFnwclaqA0DACQIq0oqBCcTKhwKDSMv/GlQXCcUUePBGBKOGADiRETHEJFCRGgA/gsog6pHFAEmkyVVqR1cVCbANkF5D81JLGGtCfMSaQODaZ/AWNTUUP8TwIL+xlKnOniKfAYsDxSb+tZ8miLzmurTHk3WU1Rtx7G+p8Nax0tacnMZv5bPmbkYXWeFsdVfncHT6wXtFufsOSv90vi3F/5MNtHaBC8CDo8728+F909j3B57fPj++zwx/\/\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","code.loop":"data:image/webp;base64,UklGRkpGAABXRUJQVlA4TD5GAAAvL8CDE/8HtbZtV9XcRI9LbdG/x+Hy2fBDDw4iSXaV3vfJmMIA/gUgIce3jiNJcpTsuXsrcAgnMB43+OmGI9t222bwQFyAznEV3rp7V16NS1eKoB6kDwJJmwLb/hgqnd11umDzBZ4zgc/UDv8pMkYz4vf0kSKFei0WK6gmSoBImF7g1A0uxq7i8qEIBAKQeG5lIkArQKOBCiCRAcAKUADW/yRS1ETgioAxRaCUBCDsVMDoMAbOGDCMG/xHgA7jROO3TwSAsKgCAmgACaCRQIWw/KlXpgJlwhhhwohiGDuchFABRAqAUOkCAVQ0lQEgW+orRRTDc7E2igdPOPG8AIka1j4yj5HLQlP/XEwfi8WzupcoIFY01DAxaMDFNGDVA4pAk+tA4hktJBRABKPTa5rR2joy5X9YtFvrb7psDRs95Z9u5n7EXXrKatFylkVLWjJnN79uzznO6vX4xtvxSe/8/dglz/fVd8c1+1zD94vPO+Dben4xfk8pE0YEqwxhgVAbmYY538XX+/azvz6m0y0u52fAG7Vty51m2zZn8AQrUty1pbiUlkK2OQmWIKXQ4hWKBXcvUkFKoejEihV3KS4FimvRQIAQ4sEpFE/m/uM89nM/zuO+H2l+RfR/Auj/vxfqde9JcT0xe7qWjdDQDdaeLg0r6gCou1FUFupDsst1YQ1dJkj4jvlBVhnqfoKsYJvIhjHBqfai5jKzZC0YRNmj50wt2TNmBgljx6r2ya6NUZWX0M3ePgCVSGPWjywP3CKia2tWXyGtybm/rLDJT2mA49ZlT9ZUpNASLWU/AUYf0BF0F8CHC2TfQvmnLGIYrLMzSf6GelaAqAfUP0leMMghGsGEJQkGcGVEPgbzBa+4PKLxTHC8ICcTelu0n6lB0lMeRVeSd/FYQhaLqHCN0WjeKVUDFe41fuzPCynte/TZf48sMKnQaADeZ6k61k1pOLLTLVGRuVB+oKHgHAAYe1syCeqGblGWJlBOkNRnME+0HWrfZcEo7qroCYNigmNMg1TR+9xFwa3xqiokvhSqapYioMt9LS1jZbTHo9hD8sVlvtoXRzrXDPCh8Sky2n3LTWlQI768X/1cqpbYd3euSdFwoTkA/BitYW1TAC2yiy43hbKtrHAorI0vSZ5CHXZH9APULyTjGGyQZAY7QjKSKylZytWTPOKKSpIbMT9IrsxWfUjibUx5CRUZb5m5ROY64bNMTRaRv9DhClsjSOfiihPvd4mhtO/uAie3ZjBp3hAAvvAUPdF3NETMgPKIjqK1gO/fEVWCun68rGhTAPAclHzP4ILsQyhDrgsGcctFl8CeFfzBeKJF67iKgoDxqvskzhzKfCWg2/0tjW7I6B+Vb76EKGP5jofTk8ak2orKZG7K2QEtfvgjxaD/7AM2VfxqnkkLhgEI3abl0vYP3iTLAkdAmVfDLi+AOtlFj6D+VbYFytE3Bf56DDJLkuuq0EUQDT6DZBHYIQJqynhjJH9z30u+ZO6TNDaEeS1JbadoukREJ5kCEqI1j1p+3/siyf0nvZZXZHDgV1X/2eM2Ke32oq+2XDUpti8AX/tUY6J+gPK4Maegrn9Hx6pWY++VFn3GoLiGnR4AaOcX/MzlkC3zQnlIsJNbIusB9VRB8mDVEJLXYOoJKH1ty9yMGo4zdSXkL9glvPsC0rjQo+otcrCSIniROXTgh1CMyU3/+a55PeHYPIP83QEgdJM5J6H0Zdex4fjT/cmioPoqtJP5qwDAqGKS/GB/kH0J5awIQRluuihxjgpfCi5yNUSrwbYSUD+mpKgEN1AS3U/xuUt0J4ypKiHK2aNPjZ1xJD+p8qyTafe/H2rpQgZnPni0SwFKC7/kQP7bJgVUA+CtlGKM/z6UlY3ZBXXwTVNaMyio51p6v6gNl1/H1XsezCgnKctd0HCnOawVBMlDVeP8GsKh9GWwR0G/WMJykMaZKuwQkGtVxdcdMpLGVLBPJQ6OYo4as4NZaYy/ssdSjQzO9kG1nnvcJv2/aUqpI2Uum3TlUwBzDpsT3RzKw8ZUhHpOkCktGGzW8c6zJwcTRLO4r2QpvQBgRHZJbS6PrDKUTaMFfzKNE0WXw1T4Q+B6qfqGxBvB3hcQHZgKNP7L5cA9kfZrYcwRU+iIqv4NY/zbQwF4zpDB0XlPHl5IaeGX7n0TYVJCVQ8Q3DHZGP8kKCsZcwBqX5Ap1RnkNuU1d96Uc9xyU5KHqEamaEnZ8eMvJ+8I6PIPlrC3pDOhFgCMKSog/9vKj9v9TVpPQPlrqsBBf0MVNpoyH+z7pmThDptC/Zi1xgQNVdQkc+O3fdbsk/Akg7QWuDurxdFYg47COmq+MQWgnh5gyj0GeUxpxv1jSguutynduaNa3r6oVjZGcvs7lS+rhuS2ADBiuYCKtFCcJI1PoWweLaCAvY9at8lPGi97Vdgp0V8a7Bem7ONqmBIYxvxlClVQzYk0xn9qLgDvbjI44s2pMysoDXxK/mNfZjApy0AAwTvMCRgC5VljDkFdL8iUzxm8a8o97mtTunNvTbk6SzUz3hTKNtbifUPmRuWp8vBoNvpf0nVg0PCHRQxyvQCA+gXMOQhlg1t2AmId+UiFclx0tTkYti1Fmz+M+ZcJHAvrzwG6qBnTgxkA9RFtJ5kSqsVgR/t1ucM9ljYu1XoOGXQRFX2v1+szKaTOamOdPqFrPOO7aQgVDlVNJGPXjrH8mtkcCsjT4fF7mUmva2/fWqfTiZwMqAkAM7Ka8wjKOjGm/Ab2a1P+4Caa8j7Xx5Ri3F+m0AtVyFVj/NsbA5izjwyOX38uz2VKA5+6r+vpSybd/AVA6DfmJLeEcqsxh6BuEmHK5wzOm3KPO2NKF660KVkaqWanM4UW1bF4z5OZqbfclJD3+avuK8jI1FONMPt5IJlbDdZmRY15A/VUlyk1GSxyJmZtJNOIe9eRc02AVhcUdYw4B2tICUtlbpED6Ror8F0CEV2uoxrvcmAj2HVEROk/s4QsJAfzc4Us5Pr97Lc7LpGTmeupvEEKEw96FC/J3AIfA5hyyyByFSn0m4uMdO/5fPI3iWRu1CQAmLHAnJdQDk805TewZ0w5xVU3boIp2bmTptALVb30xri3NwAwNxcZHFVob6nblAbeve9p5wwm3R4EIPg9c+I+gvJrY85AHRJhyucM8hrgXpl7Mf3MlXfuwjQAk1txeRwrMgv2G6RzKnUa1LNHWbx5yOnCYL0RW56/6vA7OZ6XwzwyszDnizfEP5XpT6ZGjlV4ChlDiZ1GAvUOktGZA1Pp/wYzr98YYVJql/pA2LMEc45BWc2YW2EqTyZTNoDdZMoFbrNz/nOTJh+OdY9i5jkWcB8ARi4u4VVMIsd7QVknqthgAEOyOLYI7NdE1zNe9JPjO7kJZOh27qUpC7nDptA/qsYRxri2NwYwNz8ZHPV36dK3KQ28u1S37RlMyPDOBb8l6EcAwe85Fv/CA/y6kCiuJZS7HHLfhzW0OJWDunGEM9ugnu7vw+C8I8kjGGyoxZ1xJAP4Qye4847cCeM2X56lahTrCL1kvFdp+RhLcCly9tZHqipEFHWu6qvj2cjp+GN1AbyOI4NT5q+4SWkGVz/8uO1qk3Z4AKCbY/5zkyZvjyWiv31QbnAoYBIAjFpA1BbqfxzqBWWdKKrN1HRmBdivqSbz2pmdXG8qwGxx5hRXnaiDYmqKM8W4w0RUss+vvz6LIId7qmZnIVPdpxsAmP2WDI7/O+87QZRG9/aa39wmuY+GAnXeGvQcVs85lbtUt+0ZnMkNdaN4S9CPAILfc2QKg01EFNcSyl1OzOU6E1E5qBtHODCC60hEfRicd6Aqd4CIanFnHLg5RjUiiYhOcOcdoMu9PQBGZCMiujxL1SjWCaIsufcUiCPl8jGW4FJkbtS5qq+OZ6M02P5zkyZvj7UREO9UwCQAGLVAFfS6vrf/Omd6QVknynJzJAAE53JiBdivLROhbBTjwE6uNxHd9KiQy4FTXHUiugD2DweKcYeJKMjLbHWAeqpmZyEieqkKneeE+3QDALPfkvXWj4ry5Gz833nfCSJ1yt62rV8WoDSahcN7Hkww6SgAfJLdnJNQ1ltqypIwFdpx7lLHvszgwE6wI5jbPwII3q6vC4cARdxHUJ7RdoBrQMpdUIfc1hU1hnmp+pzBAV20bLTiuwyqe9xpbRT0wdS6M/sUJXVFrrQ+aZZZqgaJptDvYyy+82Ru/MEnryplpzTY/nOf1zqczqCASQDQvIg5j6EcE8PF5z2yOcCBbB4VyjOZxgIYXUjfdrC9VbHNYQ1epu1LrobqFNR9tWXn/lL1Zeq5ddG/qpCrEo8+947ZAOrlJnVnZjo5GLehVO5rxN6uq9rhhDTbp5Y+qeaQf+HW02/99J9zbIUf7x65bVD64QDQrLA5raBsdMeUC2B32XEVPLznurbt3D82olsBCOvk1/Ql94RzDYDyA00ZuTPcRqiD5+mhdqo5l7mqDHZpSukYBsC7hfhXXBdNREGbdmzNRDYPc1u1iW+NUM0OMoVufGQJzkXm+ouf6lo+E6XBTi39z7O9yQZFTAGAcfPN6Qvl2GRTFoMtbWfDlFnDjt7RVYY7YeN8GADUSa9pK/eUu1ofyhqafuP2cEegDovVQ21VzZK4GgwyaUr5NgRASCHie3DXNREl5dhS+hrZXOZTjSVjd3kUe82hjDVmo1l5+m85etPBC0blmAXgw0vmZJ0L63fXjLkPdRd7/hInz0ZqugN2mq07PwPwdfFrycqNsOOfDGVHLbH1mfF2CkDtvaKDOjDH7YQz2KElrrpi5jU7r7ljWojeqfpT6w7Xye5J7qwmjZlHqOoFmUKZvrfU30fmukt82fWPG5QG273/xeODAQZFDwSAMRfN6QvlmChBXGCKrotgN9tK6NEYc/+J0HOO+8BO8s+wTotxpoOdL6E+omWBh9ljZxQzRAs9UzVNZyMF7Gg9/j8aAQgpSHZHMi30EMUv37sxM9l+j3mhS6P7oaLJEmOI9rUe3bTV7/Tffdz2gVPev2NQzI8A0HS5OQ+h/CRK4F91utw8PUU8Khy0d6cVgLCKbh3fgH1uy18Lyg46dnKvbRWA2ndDww0v862tfxl8o4H+UM25bushV0kHlW0CoEkpsr2d+0oLxRc6vyae7EeMVIVc16M1w2CLdz+Z6195uOvpTJQGOyXv4/A/owyKHggAzbOZMwHKMQmC1PPHOxfRM9+jwrv2rrYEgH9TdLwL9pitlO+h7KjjANfB1jmoQxI1zPcxB2y1ZVBMAx1XNYuyVYNbr8O/sy6ARsXI9g4uUgdRSvb8BRPJfvx0VW0yNv2Pltm/mUOule8dPXOb/rvPsDTFqKyDgeaHXOZkawzrcZFr/V/l52mJawGlJ7sgegAA37EUDW/BVrHnugdlJQ1bubv2ckPtWSL7m+trrwqDwzL3h8wZe225HjKaN10xNd7eDu60Brr17fA5o47Fkv10I1Sh6XVoXvKrxXuOzE1ZtbPr6SKUBju5zMQ+X14zKHoqADQsriEoRdMDKBvGSkrOQNirrDoueVQ4JNgJa8OMGkqDbW/vgkeBsX5Zbk3/gF0muxnGbLHXiisgoz9UI+LtveZWaqDznwJoWozsv8OEJOkg17zCC+NJ2kl1gsx9O3kuQiqnGkREiZRmcl6FV99eMultQwDBW2Wu4qd3R2q5UB/KHJLE+wB8x9waakM9UHIfyg6yJA/jiba3CmrPDVEUhwz2njE4JaJ+zOwUe6+59rIlDVUnyf4R7n0ZLRpnqeYWXG6qCr2hgeIKbNu5jsTZZii+JnOTS3UJ77aB0mAHvHd3SPsbBl0bCgDBm2W3tx0/G6GlN5ShkZJVswHMPqch0KPCEcGFObD6Cspygn0tGAD1INlK7oW9JC/jjRdFNWLK2EsEn05EpcIUo5Ls0TTmO5eMlvfzAuNWkPCtT9WRtMZfve4m8abZlu/T6dEcfaDy8+0xlDbVnXF5glEFmgPf7dKxaFeeaC1bPLAeEQU8BDD3Gw1XQ6H0XZRMgPKIbAfYCoIcUAfPF3XlegvCGRwW7eO6C15zVUWpn6o8fwtOcF1FFDlD0ZGEGZqofCtkFNP5h7G1y7oktHqW4i8y9075tpNenKc02NHdRza7V8CgyzNg7Sq79HJEi/ZLdTyAep3kt9kA0GC9LMnHVBHEz4CyQZBoGdiagrJgvxLd5qoL2nPtRfQzU1bwF3dMdmWsYnqA4KKHyS2j6O1DGzWYtJSknVXTUjRofzMewLglZLDrSqGMKZQmuPgAb8Oel3VcK5ZVz0EvAHyXQZR6IhiY9lbDb2FQTha9gPKc7BHUntuCDVDPviVqySC74F8G+USTuaKCz7mdoi1MM7egA7dF5H+pOkzCTD5V2FURuTbdDUXDjn4JHfApKpLeKNKZ8Yums77f7teUxta17vwKo67+AmDgUh3pL6ZouTMD1lGXRfN+Bpp0TdDQHuoOkvTfwdoqReRvwjSX/AT1DlES2CaC6x5mmoiGMYMEi8DOlpViygmCvMxMGZ0NtQxOFtBL5rUGijzZp3WXWJKmu6cIvahDt3v3lDDPsBxkdgKlDV5UtfXjHCaVDQaAZxo2DgkedSxaQwEPlHtEZ2CdWVQ2GOppkothCvwgSvYwIZJ/wRaRpHqZxpLa3EEJ1WR+lNTi3hVFzlLtlfzJLRLR1d5zAE83krp/Vk0mnUmL1wWRPOB4fQC/3NSiPXbDxhUuSoua4Wm/nhtMKtQQAMLdstTVZYq5dFyaDeU20fyWAH5dq6EK1HVcgqBRsNZfIZvG4JogHOq7sl8Yzx1BQwa3RaeYj8i+38stE0VNVeURUEvutogSe8wFUImkGz2q2qQzXbECV0h+bq4lbIMW3ZFHfvyoX05Ki32lc+Wv7pi0Zw6Aubk1JOR7P2+0jlw+WMMuiq6MBTB7t8z/MdRPJImjoNwjWgJ2kKQj1M3iJFm5XyXDGVyQpHzCTJQ05jZKaL9HlVvyGfebiPLXsbQnaS6mToqMXBdK5/uN5O/7LGG5yNzlPT8cX3MNpYm8naN4nEmp3cKAunsNqgRlGVnC+ZNlr+lY5FE1iJIsnQag/jYNFcCuF0TXgXK3rAp3XtAV6qbJogPcCkFLBitFCb+qfiHhUG6jiAJrW2YXkTzjFsvIX6DSyy7zSRrYUDXMr0H3ouGW+sXJ3IDNPSe9+J3SYgd+9e2bVJMOzgEwfIU5m6BsmFm2+mG/iks1pIxW4aTopAfA3K2y5WA/l5SGupSoEHdfMo75QXQtlPlHkAH8LQl9y6wWZLVxSeT/a46lBwnjGzGhUSKi2PzlyxcjcXmmDRl7Mswy8ro5lKnThBrfRtB/w4EXk41afA+Yvd1tzoLGsP5rziCol4tidj87UlTHDbAdJZfGA/CFu2Vrud6CxHFQVpYFhTFVBN9A7Q0UUQ+Vb7mgNYPNMvcTRScS1uL+lBFl79jnUX6SHuZy6tAbMF41IsEUuj3AEvaWDF75bXi3RZQWOyJvmUJ+kw6EABgy35zNUI5JMiW+qQpbZRm/3f67jjVgX4kqegB8ESPbx30uOQnl5GRRpJfpIVjsVeGAiP5hlgu+BfuFLKVKsOUpCcO572VEgfs7fZCDpNu4Vjr0Zm7GlDOFis1SDE42hq7+O8rTuHoQ/f/xYjsPXDPpzk8A5uw2J+4XWD25jSkH9a/G1GRwWZJux6sqG7T045YILrUAgL5JGt5j5kbZi28BZXUNUUNVx8n+WbCLZRTdLhjAg3hBG26XBqKgnBuLkrQX940Wrbu5t6ak3lU1CzCFEntbwjaSwUu2dflgMaXFzpzv4CKjDtYDcO+yOe9C+X2cKYmNVDhgSkGw7Uw5z/UWzTv6+oNAHVk9zDFJ/iYAQv/QQC+Z3wWrw6DcoiGhms9ynOz7f4V6ZqqM6GrZv74t6RIsA39Bh9ZiNjYYEhPCeKMNoZPMfTLVFa5ofMkYovy/hNTrt4z+bznL35eNin7tg696ZnOSasP6abwxH0C9y5iRTE1j5jCDjGnFPJDEftP7yUa3lsKhqjyCS9MBYPIdHVRwuKWay178eCgnayF3oTJl/iZhGbDrtGh9wp02JZz7y5Q3XD5TXDVVjWJMoYB/fQBCN5LBS7d2/TITpcXOsGfTTaO+8QFh3ZPM2QLlvVRTomapsNmUt2BfmbKfu2tKVg/z2BRqq/KsMyagpuIvEiYdq+sbtiNVC9Gq561fbSRh7A+wtgrQo/Ux1JVMuepj6gUYch58MUNK21hpSGAYMyfREOrOdCDdt850zZdgy33cZ+mfoKtYUwAzltkhuv5n1+55U0nz0gawNk+y5ewzqHcbM5TpaUxt5okxO5iDxkQNVIwNMIYSu9WF57MbJHSXenqkiC4iupVE0sw/AvCEp2qTu3+Esooxe6H2RZoygcFBU/pwZ035mitsSsIvqsEuUyjdYx+AOlfI4MBNZ0pHUVrsS3vy3TLqGx/QuEuAOVugvOc3JaaRCudNKQm2lyl7uXumLOLamUIPVJ7lxiTeUxwhc10lX7Rqs5H+T7v48JF3/AYl/OMB8P18J4IqvHq6iPPXgHJMor6LMwH4OjNlwO7QFv8xlLlVtbg+2vZCPVk1lWut7V/mO9U/3ENtnZnhqgXBzG5tN7yqlyr606OYEaWNdnos9YoytLDvXPg+WkEOFvhwbsjdhWQ7JoX+bzP1fJVvL5gU8RkAPEk1xv8hlOHG7IXae8WUCQzOmdKb22rKWa6wKQkDVYNdplC6Z2EA6swngyPynTkfQ2mx5+3ZF23UDi8QWjHAnANQTvKbEtVAhTym5AL70pR3uVamLOOem0ITVL7sxtz6SdGZzPW/fdz/VSmi+SsjDFFfbwWEdIg1J3o4rL+kGHMM6neNGc+8MGYY08aYKkwFxYr9+SKdyjxC0WQeESX2AYBJ152hea0ANChBRDQJypHRzhCl/\/tiFBFRIbCVnOK7co1chjzlkNmQXTbuGBI9kxlMpv42WuHJYQwFVa4L1Pt649MKKwwhct9Of7s/ALwIMITIPQjKdsbkhdpzw5RXDMqYMpE7Y8ohrrApKYNUU/2mUFLVMAAjr5DBQfnK5ImitNhXD5aONWqHF6hfMcCcc1De95sS31CFfabkAlvNlHPcz0RxRZMMuMA9oTN10bhjjGP0ucr3W0dYW8Y7FjtA8X5xqLc7Rv5SL6c82EcPmUHOsbWYj435mrlvTExL1Rtj6NpDH4DjZHKG0vuL0P+LJ9xKNiquS2M0bpfBnIS7sM7NY0wPqOdGGnJnDoP3DVkH/qH/fJWjvzk330ar/gDwOMApqs2xjx3L1EDiueEUzevrBTBiFIMyjhFlLlkmV0wfbpcByjPcSlMSaqtqu0yhxKdhAMZcIoPv5CmTJ5HSYl/Zcz7aqPe8QEjFZHP2QNnXkvrn62pvUh1KbKhCbqK4fgDwY5AzucFWJaoA5c/O5OX6kauZCsscKcKFUyLYvI7QBJXnIrnqMeedieqneJ+I2qjCrjtDtKpqq5e5iIgiRyq6kLlBXb8f8dFfboPShBb+5swyk+60BoCaEZaUPJW/XeZUam0oh6QQBQ0EgJ5xzpQD+ye5P4OyqjN3ueq0H+wVR8Zx/egB96cjA7kO1Jcr78hZrjid5TY44n+pmkSUMEg12OUIufa2rg/foxgiSnweBmBsBnI89VYKqW+eL7MxhtIeBy267diVPeejuYAqYfD1mefMe14gpGKywv8FrDOvOrEHyr6K0lC/cCCxoQq5LY+ZBg7kBlvVHlL05eX6Wcoy35P+Ily4JWa4qrwDNEHluWihJR9ZHvidiOqneJ/Urr83bV7pJ2dXVW31MhelgU/JU/nbZSYFDQSAnnGO3On0S+tvL6vcn0FZ1YnrwwAg5LxiP9gr+tw/QhlWxPKA+1PfebBVLX258vp6coMsZ7kN+qpxdy0Jg1SDXfr2ck8tlPg8DMDYDKQ/+QeVN5uC6Ob5MhtjyMnMfSyeHWTwggNHdmSntIcrjx29YFLyCwAYsNSJeQffpLNTBcpRt/R94wXmdAtg5vlUOKvtAJSt/ao3YHvoSmqqQh7VKu4DXe+AbauKbcSs1pWXa6WifF7FXb+uFVxPhgr/NAe+SZdJexuVJyNHFBcRQA7GTlZ8S+b637ycMrE0pYFP3fT022wm3f4FAF7EG5P6C5SPHbh04mXnIBt5ofYU1VZ6LoCQw9wrBn/qKhwG5VnmAVde1xCoZ6WqDnFrNQWBX6ZKGKQa7NZ008YFFcX8EwZg5BXS7PqVCUvHEN3OVyZPFGlf6VNVJ2P3NbQ0DzSHrh3qEf5eBP1HmxxjVvqXIRj2dao5yxrB2sevLSn3way2UlpAvUVXrtEAat60sRDsT5rye2H9PoDLzQ3RE1AX6oPcRa66ntVgq3P0M/OOngNcPxtBgxUPSW82rqMNcm9+3b/19hRN1FsVfMmOw1HVLZ6tZHDhjg/\/yUlp4N0bO/61zKR5QwAg3G1MYgsou2hLyNf53cy2DkM9J7OmCzMANNlipwaDknrmN4TVk9PGY26fnvtQt7aRn7uhJcLH1HNxrj6qSaR1CfgIjhKehgIYf1lPcmPG67ZBdGfVphzJpLkTM4lMdffwWBouM4Yo+7G21SpkoP/MAyt9OvTYNYNWNwKAMTd0xZXIc0NQtB6Uv6boKTgCwOcRtp6BfaulQBisQ6PstOIO6wiYCfVZO6+4MzoKgp1oZwPjuaFjMzfZDh1VVSGdi7hutqjkvRCEPkvWQl+ogm/YI6I7CaQ56YFiBxm8odKrnu9QGnh/ya7vLzDp6lQAnmcpxiQNg7KypixPP/74WaS9HVCHZdFyZSYAzF1jawKDPDqi6kA5OspONW6fjq1g89spxXiW6HjJnbLjuq/6nHRW4zrZoYDKIQB+vallI7fZFtGdNfvXp5DeNqq6MQInU080AdC8GBmclDN39lT6Tz1i88H5Ru1qAuBJkqaUYvmvi05A2TpVS7GPAU/1zPYygt2kI2d9WIcE2PqA66UheSTUW2115PpqKA62hq13uBMa9nP9bfknq8IyabjIPbVFsa8snq9J5wNVcAZ7RBe/7HFiHWlN+kLxJRm8pvKkXqUoDbw7f4U/iph07UcAng5xmnKW2RQhiRsP5b9a7vwEIPiU294ZqH1ZNKQOgrKzveoM8mnYDXVwZlsvuAMa7jNYbSs3t0zDL9wbW64JqgGkMZwrbIsSuocBGLtUx5UGqqZx9oii3x4sGUBaizW0ePKRubGne0/utYHSlmap+t2o47d1LciZWfZ3IwCoW0LLxdqAt9otwc1GUNa7rGHZbFgHJ9g7Cfa0hsFQn7X3kKssKwK2n73u3HZZQW6KvUVhzO+yq1xVe3TWo6hBGh+rPBcEtPpDD7y9Y3UktVF0I3lSZAzpda1/XqvvQZeGtOcpeTp+u86kyGkA8ChZy7oPUa9GEUlMCyjDdWwMBoD6qwTboPYulV2eDWXdWHttGLwr6wy2tL0X3G7ZQ+6UvVXcIlk3rrw9eqD6jOQXvcxyQcLxYABjl2qgrR7FzyS+9bbUOwGkdc2HXqDVbZmjtyIvU5rT5Den9yXqio1M0VDkVwCzDmnJ/CgUjbomSG40gvJrDZfHwXovVdAP6kZxsglQb7UX52GQSRToYQbYS4C+hWA/tUf9mZAo0VXugSBjfVU4yScyGwVUfKZlfIyG2NaKBy4JxeftWKlcOtKZuv/z8S0/CKC07/Gb/wl/R1PgV0dLJsuufA8AP8XoODAXwLALknTjoGyjIb8H1lnpBTvBZhClDof6uKA6t0dUBOx4wRNutyg7N05QkLsgCmjM1BRQO1Urkm9l9kpST84BMOyqBvp6rmWAW0IUs6bUmmTSevmbdi93xFPa3/RZzMr5KTDkgEvLwdq+IWVcos1eWJ9ocD+C9ZVfMH8O1Dllp6DeLTgKtqPI3ZQZKPiHeyK6BHaU4Guusyjax/wgSNeMuSii6swfAsrYUFGV5BFDFWNjJHS70rBZM44FaKD4ztN9np+vkNFxlCb72vtT+pVL0JLh0aiPK2SWLRwBAN9n0bCwAQCMvijJ0hTKAbJb30E5LFXQFewiUXmwOQSfc+VE7bgzghfcIVElbrOgMLdYdNHD3BBQD9UXJH9f9RNJ/eW+A3D3jgY6PwzA0JsiIteNQlldpPfG8hWplOY6+lnDsNp7XVqWVHp15Kos3VBYX/s1rAoBMLeUqDvUf8qu1oM1+IogrjEzVdYT6vaCS2BHy5ozvwiucaNkdZgZAtcQprrsODNAQCtGKDwbZJmHqvZL6PKxusDcQ6TxVqcxwJyKLhERZb4SQ5oTl8ZRWuDUq0m6AiLvaDk/GhhUWEfKX03gbb1YdhrW+htkrtewhvwt+d2rwEeyrVAPkTwFe0M0nkGgoD+XQxTKZRM84EqJxnLXBKW5bKJtTH8Sup6o7pLYX1XR5KKEKG9tAAOyyIjWv245vsYi0hlzLZHSkq+uMbVNAU23FmXRccoDAA9TNLj+CoX3QaBogwfK9zQcg3VMkORzqEf7RRc8CrSXNGBwTdQD6qaSudxSUW8GiYJJTINU0VHGmyrI2kh1jMSBTVX9SLq0TRiAKfEyWva9pckFEVF8xlKF3aTTX+h0t8NXKe1vcqlO70XqcWV/s8Kl4fI0AGE9/Bqu/ADg0+WimE+h3C4LHA3r3MWS01A3SBVNhHqi5AcGyyQRPqaxSzCOWyvJCtYrecUtl8TMYT4i4d9eVZMoCXVkyktoS4hiG4lTwxX33CLKcPJ+688PkM4VFXq/\/DqB0r4vPfGq8u8mrW8CAP8maLnwx5nrsiwNoKygwV/ZAwR/I6oIdf0Y2QdQ7pZMZbBQlKW+qm6c4Acup+gc2N8Fj7h5oj1cSUH6uqp7JL7iZbILKH1NH4DRV2TUWTU8VUK09ODhrddIZ77pAIYvI5OX/n4xldJARt24ZVTc8Sbw1byhJeLAzhx+WWotWOve0JCnAYCPC4u+gfqBrIQP1npXJGOZ4BSJfxzUTwRR4CMl2cF+JPDX465J1nMtBdSTaeSWZPYyDyWZR6q6kbgjs1ZC13rVB/BTgCzluM/yAWlMXJAtkLSm33r85N+UBv7OjvCu2U26WAcAeqYaEz8Wyu5agsqVzS47C3X9IA05mwKoeU3Sl8FbWdG5sA5wCwZx+WRfQF1K0J7LLvKHMD0F85qqPnaLXKHMfQHNb2UJzUnyicwTCdGynU9PZiKNkaMVYRll+iP7eIHGB8jkxGXZEuk/4IAgl1FBr+eiWYV4c+Z9Ausv8TqWflPhTYCsP9Tva9gZBmDU35KsYL+X7YGySaRgH9dYFNVEhUqCNdxwUQGwkwUJjZjeotxcawGV9qgKijJxxyT0prnlOcnbq+pHiij1902bspFG15EQAGF7yeDYc6cPzac08AF5ux7OZNKlXwH4nsQZEzceynBjtkDty2LKKwbndSz/DCOOR0t+4g5pyBEKAOOyCLpwJWTxdaFsI7jcTPVJsiw/1L5oezSvv8WXg+R7GPwtIMp26lnlYqRxIbdMpN31mWqk3xS6/aNlzmoy11+w4vOuC+j/d/tzvL/thkk3PwTgeRxjTMBUKCf5TTkDtoSORSe6bYoSteK6yPzHPABGFZN8xFWRvQ9l4yyC19wpUeZQFSoIMnpVnkyivWAnCWiXV9GOxLu5PhL6u2891GsXJSvCfSkiohjS+o+qyU0dmt0nQgHMLUkG38r/9eYslAY+Jf/RHZEm3f4RgKdDgjH+1lA+MyY/1J7rprRjkM+U3lxZPa5YWUeugA7/thEYdThFcH20qlGCjvaw3ku2R0tqK0qTxt+hfk9ArowVHv1TkHR+wLSQONiB8RpziBljTGIdVTdj6MZHlnHR5pB749Gn26Pp/3JvlD+7xm2Q66QPwNAF5pyAsm6gKdm8KlQxpSvYui5DKnOI01GsY5WDSZI9XDOXLPUpAHy3UhAzhmlP8m5Qzs5ij1bMVDTLIsvgVeGkgDJ/ML1+2GfLSF4O7ESJ/q+4NqYs4raZQs9Vje4Yk9o1BEDD4mRwulVl9kVQGviA3e2/XW5S4McA8DrRmNRpUD4yJh/UngymVGWw15Rq3G5TznLZTYmZoZqZYgotaGEJXkWarxRaIKLk/MfCuxQhvXEvPMCQ7BJHH8Jab5kxxaH+yZijjC/OlK4MMpuy0KcaTXZvHvp6hT46ovrSzvk5APpGaKO90wF8EWfjrQ/Wz1K0EV3/LZJsxs6CuowDwl1gB5nylKtvyk6ukSmBc5m2plDuuYqQolr877aZcDBZQjd6zwXGbSCdUT8DwNgrEqL4yPSk9wWUIxNE2q96VdhjSkmwz0wpzj0xJWoWs8MU2uRTNI4whjbOBOA7QAYHlPxj2zJKAx+f9+mJv02KHA8AD2KMSWkJZbgxpaH23DClGoN3TXnJ7TWlDJfTlJiPVSPiTKGsYy3Bq8jcuH3dwrsUof+tU6L9RqV2boi5jyMdie0xuslPhRlXL1gbL3Lg9q8A4H2j2gT1Ry59E6Ac7lcMZZBJW6xXheyWVA9XSts8sCUs1JDLpS35O2aRoi83XxuVUQ33K7LOUd0jBw82BFB/PamLjbU0T+8EBeQ4uOUS8anvdKq4O5b+D516rs3LPQEGxbQCgI8zmfMYyjoxpmTxqVDWlFVgw03ZwD03JaEhc8gUyudT1LttDG2sAyBsMxmcUrD82UyUBj4qb48TF0wKnAYAbeKNSWkJ5StjzoNdYspz7pwpvbgypnzNFTLiZqHAdJ+oRsUZEPHaCwzcPc5SvwQ5f+dTWOu/LXX8xYlsZGBVqGfGkZlxwQzeMSQS/CFDAoK5fYZQWyb4sikRv6r+Iaf9mW4rKKnibAD9opwq1RwYktFClLKoeCYXOXzOAwBzFipMjG4C5VBjSoNdYko+bqUpgcFMJlPoG9UUMjB1z8QJ78bTu3UA/DrPgKRWADBjMbmKFrroIgN7QVknngyd51NhiyklwfY0JSf3xJSkpswZUyifTzH7tjGU6xMA3vxkcFyJMmUuUhr4+D09TlwwKehTAGgTb4x/MJTtDPjt5M6FRG+h9l5yyn/MA2DA0koM9jnVAco6k7jdDq2EvJBD1biZo1TNkx0ayI1bPM4SWoIcrsG1pORSx6tWzEROl+I6k6mVVGPTGUMFJ81GSN+l9P/lM/+565JRZ+oDvgm3zDkH5SRjXN+p8LdjqXsmPjgXT1fBHnUq6S4ADM96k6vsVC8ohwdMYbY4NM+nwpYMnyiGJzlUEuxzulxtLjyDs5LDObnHRJScPoocT2rEfEOm5vMo6t02hjbOBBBamgxOznH2UCZKo+7aNXjEg+Kq+Lw9TlxwKrk6AHiOWtJPA4A28c70gDoPUcpQKNs5kiWMmUqUB2rvJSf2gQ1zU1UG+5woxflSqRe324nLYcxHROW5Qk5Qd6YcUUxzVfNkR1KqKfr4iShrC0toCXJ4UafwDnndZE1+c7xqxUyU1jh5SaJzqXseTCiXpDo4C56aNxxKugsAMxZY/oC14TJnekFZJ4DoYpgCHzoyz6fCFqIjUPsinCgJ9jnRMQYLnMjJPSIqxdSLcyKpEbODyD1F1Y0czedR1LtMROmqeQFMjneGNs4EEJqPlJfO7SrsIqeTc5w9lInS5O6ZFjZov9ugyrDeTzZmC9Tdmfi8lY8WdqQOMydekX4aAHyRpC8L+N8tKUOhfKwv1sstsuSB2pdBG/VjGidYqjLYq29JA9VRsvbiDumjxVMtNeMU5bkSDhAt21NmpYuUSTNUIxIcsZ/pY0twSTI3JVfXqseyURrslHcnPjgUYFDsAACok8mcdlCOSVKlnhzlbfmny4GbYMso4n6C9ZkDBbgXitNQr9FXnHukqM280BfQkNmhGMV8ro82eRT1LivuMU8coI11AITmI+VGZr0TlJLj7KFMxP6heEQGr+jysue7bpP+u47fcbfVzgCDbv4AAMPmG+MfCGWLAFPegj1rI/lt+Xcv6zvKveYCWwIIq5Kg6wQ3kUkYCuUjXWu5TkwZqD1FNdFDVeP0zGsGu3QlhPsA1M9Fsi91EUUeOJN3KfG7uXz6pDEtVDMTTaElLS311pK5KW+7h5/MQGmwU/f+8yxPikEx/QHg06XmPIDy1zhbficWgX1jY93P+K5LhLYzXHcudygAjAvUtZ8LZ9LPgXKCrjuzmXLMX1CHpdNE5zyKutHMRAbZdFHu6QBGryS2EpdFG1GGnMXiiS8arOpPxpYOscy+Yg4Flq/6+EQG+q+5ZM/HuxMMSnkNAB9fMacKlMPiTbnhU2GPrZSS7+1Or6sM2N52bg8F4Ps3Wc8W7icbyR9B2U7PfB9z3MZ+qD2ZtNAxlTeDjdcM/tTj/yYUgPcQ6XhPD1H6sl3fW0B2y3CldcnjZqiaJZlC8763hKwhc/0luzzfvpTSYPvP93y+OcGgdFMAoMV8c76A8uNkU7KBzWeryMOxnx1K0XSQe2pnzVwAaBWrpzT33EaW2VA+0XOrMVPeRheoPbe10H6fYsQtGwMYrNdDBaYDGLGObE7klmsiWrL27wCyW5oZmapN7OrqsXjyk7m/tZvedGo++k/ZPS/KKNfpugh7mMWg57A2T29MaagfCOJWndyaQdN9xhttK3AwAM+LKC1DGVywE/ARlBO0POCK2jkIdoWOEsxIl52H3DYd9L7Cl5vsvub+0kIr+zSb+2lpsn2Q26xHZ/JwVdN0ptCl7y1zSpC57tzdwo/MpzTY7v2P2h0IMCjdFAAYXtScGlCOi5JErovSdBHsZnvzpgD1uiVo2cI9tXW1Gax9UnTk5nraug/1OR2JjZiv7Fz3MAN0UI5QRbNoO+vAttBCxYcB+GQd2Y3wMff1EF39bVky2T/O5NWl0d3Ba3npMoYow+G2L8+56T/7mHc7b0ln0qKRAGbnMudyU1iDM0riNp7eml7PU6jvCQJ/AOB5HKXjY8aTZCthKJR9dIxjkMXWQbDZNbxgGqfYesgd1rCkseoY2X7NddVAC8daBiXZ28od1EEpJb7sejCe7EcNVzW8pUVvhmmW0LdkrjtXt/APilIa7NQtE17uiTMoeiAAjLpozgMom8dLMv7b5+gSLRnAlhHs9AEIPqtjHxdurwCUnpwaCnH/2huqwk8aUj5hytu65WFCXDJaWV/xXaKtWB8TrIN+mwJg7AWyf59pRXrvZMuQSsKrIxWe9Zq03mwbDNQrQybH/LY8htJKLvxp1tiK6Qx6EwYAwy+LkldtL3dFS/q5UPaRXJ8KwPM4SkNnqD3p7SUPhXKChtcMCtg7B3aR7Bm32t5zbptsIROSaO8R11VGJ1WdyP4urowGWj25HoI7pAqSRqoaJOogonTxJM46zhJagMxN2Fz1VccilAY7eWvNWp0vGxQ9FQAarNZwI1uCnolQzg6SZB0MhHRL0HDFo8J7ghtNYO3nl+UC+1pQG+rSsozcQ3s3wLaRuacx39jbwP0oo2WNFDNj7c3zMP000KUJ9YGhRUj4gtmjg8h/\/Q6JU14rJqfq0bz2yaR+XyZQ2tTIr06vNCpfKIBB82T+1Tv2XtdSwgPrsABJ9EAAYeFRGj6GepfAPwjKh7JAsA8E58EuEi3maglecKdFUXOYHoKX3DERnVR5fhds487KXIdDLEdJeKeZKuS2jChxf+fOq0i8fITFt5fMTVfu9f32yykNdvyRltOrLTLozvcA4N0tiz/78ulqLdWhDMsqyTAOAHony7L4VOgmSGoBZRVZRrA1BeWhrp9ZdN3DTBTUYFBARBOZbYLeXD7Zte8V46IEW7gbMorqPHhWgwnpSZg6WTWZjI36NxjAsMvmEEUXKFU8mdKmuoreMWvfGKD/BR1F1+dM0XLQAwChq0UxNQA0OuWWXQ+BcmyqILUmlJVkO8AWFuSH2ntD9C+3WdCLwU7RES6HoAbXTZQ1TNU4SnCSe09E50IVO0kYWV8VdkNGS49+OLb2bhJvqq84TOYuqfL9yP6bKE1wcqJZd17Uw/RdbnNuzoD1oexWhxFz7q3W8QDqjZKb0wHAs0sW5WVeS/pB6c0kygJ2qmAZ2EoiV3OmtaAU97OIyjFnBAu5vjJXRY9lSJzANZj5Q0aUsUPf+0cTSZphjOKTaB26L1cZDe+UrGR0YgKlDV45aeyPhwJ0BKy4rWeXDwB+SCdK7dQYaHVBw0oflM8krtewzlkvuw91SJIgH9TfBYgaMbgoqMWgtKgOt0wwnSsr6sE0SRL01xfUXNWZhFsYT6SIrrYG4Ovhlrheq6qTzsiSb6+S3L9jBOB7naRFf2BkPKVJTcn99Vu/SYG1AUz7XUdiZIyWpO9hnb1UFN0zFMHtMmv4A+p2kojxsH6fKKvNjJa0g/qUbDjjddlLDGZqy9owM8j+DbCjZdnCVB8IEsOYFjIq2MgyLUZAD5kOGijqwLHw8jEkvTZNMfqaDt3x5QfNGt3qN0qLvejZpG5FTPraB8D7h4bs1ab22e/XsNEDZSnRVi8ADIiRfQz1Z5KVPih7i6LBhsUJakLtKSq5xSFWUI9BXgkNYYaTcDa3RbTeq9oqmcgtF1GpupYnLkmmuapP3TJKV+r0zuwkX/uJZfbvZG7S/kpVdl6ntKjL+jVucTrFoEIhADAwSsPVN8XcOqKbQdleFPHKA4xco+ErqOcmCxJbwlp/uewxgxuCb6H+SdaDixSMZcLcopXMCL+gCYMIEXVU7STh90xwqoz2TgPqdXZJDjITSGu6wDgSuzp6LLPn69F8ofLPHz66SGmxr/xVpVysSYfqA2iUQ0fQolta8kAZukB0+wsPwtoslbnGqNBecmccrKNviDKBHS75F+pJogXcbEF8PcYTLYlvxHwmyAB+nYR2MvkEt3zcChF19lpeuATUl2kQJ6Oif4RXWkXipTNVFcjYeV+EAZ6eKeYQxW4oFEj/za96US2P2yD/PwAw9Zo5naGspWHZ2b2Xddyao8IiSUQNAKGnNRQEe0gQ8COUB2Srua8FZ6Ae4xdF12NWCwYwyCCinarxbsEgLruM9owAMCMrCSdyNzVQcpGN66NIui5MNZmMLd3A0iSTORRTrsrrD4pSWux5O7cXcJt0KBTA9GXmnIdydITMVXRZgI64uiqcFP39MRBSKUq2EuwgycIQWH+ME5XgxgpSx0N9VpQ5jKkpKA72BxEdZ3ILtnJNZHEvFI9cgv1cMxnR2iqvquVzkTCoHjNJh+bNKl9xY6jADAD1y5HJy1atukb/TV7p1vr4DZM2zgUQXM6cyLmwehYaUwnq1yJXsdPlr2ipzUyX3KkJwPfUr+EXZpggbgqU72v4gKkmKAP1rCRZumEKX3bBRAYrZJT5VRgwZw8J+3KFNBClW7buDkmPcZe0aL3aQDWAjF0+w9IgqzkUX7ris1NLKS32zd3fbPCbVHYOgB/mm7MXyuFJpgR8p8JXpuQEe08UfWrSoxIuDW+4aZIbMwFgUoDssoepIYieCWU1GbVjcgkqQu29JIvppwh3CcYz2CwjV8lqrXuX9pNwBPeHBs21uN2mvMN405tCh32KCmTub1WHjhh8xmXQ/9u6imb1G5VxPPDdOZc5v8+FtYs5P0LpvWpKINgtpmTlvpa4clb45oKWpPpMbsGd1gDwRbwGOqZqEGMv9S6UlXSkvLZ43iX7e6EOyayBqHCFmr1ykPAhg7VatFbnSpryF5fVlGvNVZ+RsUW/tzRcYA65c5zqui2Q0mLf2fLV70btDwHw4VVzzkH5cZQpsY1V2GXKW7ATTTnP/WjKMm6C6HbeLRm0UF+mgMB12AugbZSO6A8VL0h4BMrPXRrIvflV/+pl3ILFPhVK6NDbA2x7UwZw90x5aNwq7qQp1FU1KtYYWn/XC9S6QSZHRQaR/qRCGeNkjv7ZGJi126CtUP5pzO0Q1ewAU/KB3WDKJq6kKVe9zCVTqKOqHwn9BTscK+jS4/\/WC+CTeYI7/QCgdaIWouvlOpXPTPZTBkBZTZPO81D7rpvyksEbU9pw+03Zxq0wJWmGarDLFAr80TJrMRm88uuuu7JQWuws75aKMOprLxD8T6I5h6CckmrKnSYqbDFlP9gJppTnJpuygXtmiutnlSe7KRT7QPEHGbzij2fdVpLUVejkjqzatMbUBOB5nmyM+x6UPY35A+xKQ1wjufamBHOvtV2rNmvmy6wcDeFO6LpcBwDmbuBKcb/rmgRl8xSGuqnakOZ5HhVycP5vGgG+CTG6loHdwhGlXsx2jbSnq8+stuNwuOqTOGPia1p8uclcV4luj7tlpP/hUV/V6JnLZdC1XwGgZoAxKYOhrGTMfqjnRplSicE6U45ya0zJ5mEumUI9VAPIWP8fjQHMWGoOUUzOMhujKC12lr15Mht1JgwIq5JoTlkoB7hNuVNPhYOm7Ac7wZSz3ERT1nI9TKHWKs9yYxI/V/xFBi/\/MrzSevpf31+4VBGjgoYAqL3AnNRfYB0dyGR7v/N6lyOboG6vSHjuAVA7vROfMyMVNaCsE+PAPaaJpRDYIw6cYgZaunEfORAzVpXf8ohr4ABdnuQBQsqTtSLX3Ami9GsLJ5FyQRjzxBnbeecomlwyhhY/bwbvwOxktCuBjI/fVuPFRpdBV6cDwOcJxiT/AOVxY/JAXS/GlO4MspvyAVfClOzcfFMoXDWFjHWfagJg1CVziGJKHFgVRWmxb2/OF23U2TAg+Gm8OYeg/Nlvyp0mKhwwZT/Y3qZs5WqaspZ7agpNVvkuUGxkgBHpJilORbcLw9wetw0gWv5++PG1id/DOi7aBOUJqI8YM42pacx4ZoAx/zJVjJk3S3XBGFp8z3KCTL65odB1+p95K+ffySa5K4QCDU7FmdMTyjZuUzaC3W/KZO6eKaO5OqYM4X415U+u965XPfO7DPA/ZJQ1E5wj97ZGdtDdAKK4nHvzHGbmRJlg7c7gginfcjlN+c3DLDWFKqr6kbGu07MBjMlgDlHU+nwFoigt9u28528bdTYMCHuezpy8UH6WakpiYxUOWvxu596A7U2UvZWn4bPMTm3jPqficwBgRpBDK7kqMc2hbOcQ1VJ5speGOiTZocSair+oAoMsDhEt7xxeaT3ROcYb5xgbNVL1mozN1NIy8rI55M75ftdD6eg/16hEs5Z+7sW4r+LMudEc1imJpqR8CvUzoqjybR7ldjm1BmxIYuA0ALgf4FBZDoVbQnncodw2qkA9N8mZW/WYsMcMsjtDZTyqtp24DQ5RqbGW768t4jI4RVS0wLn1cUTdVbXIWP97swHUiTSHKGp9nncSKC327bxvgmzciYx37GwY4AtPVEQ/9KJBj1hnDkLZP5WIogbB2jLKidjGKuwnoi+h3uHEJrC9iWg8c8+J8txPRNSUaeVEYe4ZEf3M/OsE1VJ5lhPRGo/Cs9yRdJMUf5E13yzLSXL4t+3tK60ndeK+zt9kpDTqUeVfvSjod8i/ueXoVgdTFYHTAKBGgDNPYR0UQUQpLaGs6MhBqGsQUT6oQwIccM1gsICoO4MLDtwGX5aoE7fBgUAbZ4gWcRkccLXgihNRd1UtcnKjT/W9m4j8780GUCfSEco109IwGymj1ud5J4EcTslx+uiuy5TG038ja4pRq+sAo8s6cz3vvlgbb8Ng3ebE18FAcKUAVVQjKOdG6CsL5c9+xXmwpbRFN1HhnGIX97W282DbKNZwubTt4moq/ENV3yVpK8y1V9DVaZb660l/LZVnuYrcBb499s18cjDdfcVfZPBvf7SvtJ7SwEd9PfFxbpdB16cBwKQ4Z24H2EgdDGV3J94ZBl/rjMx5qOcm6cvrBQDvflUHBr9ryxYGZf0sig+4DdpegP1KcYHLoG0q90xB3VW1SPsX3DGV/73ZAOpE6ivJbVQRRa3P804COXhcNTSFcz7vDAAfZSCD/Zd+v0H/haee+ax2l/kGBdQCgPoHHbhVMtd1W8+gDC6i7VATIKxHMhfoVaGLrq1QtuMKgn2pKWiuCiuY37n2mvKAPcW4BjMlNB3kejAU2ELxk1vTIu5LjgK+6jdu/JNbpPs+s8yG07H3Fe3J4L87/fM0j8ukNNsxX70+/ptJWT4F4KmWYIy/P5R99SUePF3mjp1VYAvqWjgCQIN9NsK5jpqWzIbVm53rxXXVNAHqiVxZ7l09KcHMbC7gI1WdOD03wccwdOe1D0CjbKTXNYup5+KIlm4uvz+adG9napKpKZUVc5YZQ7T4SK+JFbPRf+SxVaaPe7TcoKCWAOA7oC3mnQI3BbWgDMmi6VxDILSb284FsOX07PXA+q+dslwnLbGNoPQts5GLK68lP9j3bcSNZLJq2cy1t0HLPlFUI62ZuE52KPbU1GZjjybroQlMdlvOxvRRhJPBCz8I737eZVKa7aTtryqvMyliGgA8jDGnFZS1/JqydOr7ZI29AmBz6dnQCAAeptjpyXXQEtkQygp2HnFVtDyHumGKjT+5PTpcDRhkspHQUjUzSkswt9wGRbT1AWiwkLS24m7aIbq+/5t3r5HewmGqyWTsO80tw5eaQ3EFt23LnUz/oUfsCj8VadKGpgDmlNEVULzQNUlkE1h9xfSUrguEHkuxVw3qiVr2+WCtam8EM1pHTCOoi9j6jmmsYz3YzrZeMf115OZ62Lo6WlVKR1EP84EtWvqTB0B30jqBWWeP6HrBXEtIb2JNxXMyuFjXnuF7/Sal2U7a8aryApNuTgPgeZVO1/y16SSuKVD+7Ney4Ecg7N8Ye6vA7tOxeBasA1NtHeN6aPAPhnqrrZ5cuIaFYCfZ2sJt1bCPG2srYKjqu3QaVnI/2KKIVx4AjQuTRvd05oQ9oqWldm6+TFqzNlPMDJI4GVHx11kN+mSgtI1JV2KMSj46F2GPIzS5s6+NEvknwjrslpY1M4CQk27BQag76sgRBmt7wY/MCA0JzaH+zV5TxuOXrQX7l72pTDOSl+R62CvNPNEwz8scs0fv+yyNL2mgh8xqAWV/MrjFF4tI561aiolk8Mouj9ttjTMpzXbMqVftL5iUZToA9I7V4i8zYOCLIhLXFCin+DUk9wEA307BO2D3aegOpaewvQ5cJdllrwrV7T3hnsv2gR1ubw/3lewNN9Zeyg+qTxJl1+oz1e1Rul4+ALOLkcYdKk9hAVHku6cPBpLWPU0BhO0kg+M2nM8/j9Karn0x4cs7ugIjUzQcAYCmObUsngLM/NolOQjlrJsaljWG9bgg9RMVKsj8H0HpyWZvCdifZRfBfmsvkmslK871sucaz1SRXfcwle3R2mBFWBEZtWHyC6jYUADBh0hj9F3Fh24JuYrkf3udtPpzh/80qXMMpX2PPflTtZWa/Ove+dstu/oxANQK0hE4EMCMtRL/L1D+kCy71QLW0N8FJcEekD2FeoqgG1dN5G7AIMLev9wjUSz4TPbOcTtFNJrxxtpL/VH13S3ZKaYVCZPaeQE03kDy1F6K+sskRNdLf7M3iLSWeDRk2MSMlOY3faliKSaldPABI0tqSerWyFv7jewfWH0bNaT7CNYvJWuhHuOXtYXSs0xQmcFvonTBKnQTPOYKiC6A/VxwmlshCvIyEwQRo1Vj/SJqy+wU0IU6Ft8Gkt8apKiTKKGkMtVbvyxOOuMO1Jo+/fU8Svue5engn/anaEnY9nP/b6/Lis4EgEFXNURPBYDZOSXJn0I5PUrWB8pGsYLzYLeKioE9I3jG9RJ15h4KenJtRX9xDwR7ua9EK7n3BSl3VcNjRNRGNSdQQEk96gOYtZzkcR2CAczZR/KI4u/miCatmUuVyXeZ0jBn3X5kvV/L9fP5g3S4TvgADLosS+ngBUK7J8tOQvmzX+LvDeUTUUSwCvkl+aD2LJWUBhsuqc6glOQc11bbfsliroLkXW6lhF6rwopKUoeqRiSIoiYqviLx5SEWTx7SuPpZv2qrSKM/f49+D3NQGmx/nkePzsbqSH3T7kkpt4a4iQAwIqMsqBUADLwlewZl08yS1LtQ9hIFgt0pyQO177bkPDdB8ohBLsl+rrfkJbdfcjWM2S45wC2S0AlVvfSS1A9Vg10i15chAMLykjjxuQ/AqCWk8Va+P8ovJp1XS5UtmUT/\/xo=","code.out":"data:image/webp;base64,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","write.in":"data:image/webp;base64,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","write.loop":"data:image/webp;base64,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","write.out":"data:image/webp;base64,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","compose.in":"data:image/webp;base64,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","compose.loop":"data:image/webp;base64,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","compose.out":"data:image/webp;base64,UklGRmQFAABXRUJQVlA4TFcFAAAvL8CPEJ/mNpIkRco+eOml18it918kDw7bDceRJDlK9qKVNdiB/xF8sYHXxU07aCPJkdyrJXEIDtHx5xA/f0OObbttM/+TeNQXlaWVQwHqvwSX4mVmBPBAfoaSt01fP7hsgHMGUsBXCllDzxUe45FCCvr3gIYBZURXYXkoBAijCFAQBsAABABGNoyIIIqqAOyoF0HAJBQNAEWtAnEUEFEk6vglQcVCrYtJdQGRLFFhgNQyVri4qmsrNZW0fYCla32qLiBNrrDBU2jSnsIeOg36Ij9NnCVDm67z96HQXXfA+ZgvEEQEUcIGwsUKgohFoEhKg4DYQCSiyHAscFrg4goDiMMAhCIAVNUIAAxAGwSKGioEAwqICIKqYIEjUy0gjglEhyIWOM6BbffiCQXQYBdWUDlAAEEnzXgBKhsUSeZzaJEWx+q73blw3MbHNoOe2us0OU363w4s69Mc+XO9pjq3V7w9ZuV78PNa5f5e1v9nd1C4bdvYm72pbdu2bdu2bdv2+6xasW0XsZPzj5LneZtz+5kR/YfgSJKjKIoCztvZacwL5A9GvvQ/\/Xj/x2uNTWkQvAt7TtU2YnUMHvJymgGZsQDER1kA7m9qO/cDqcPriKztnw4k11aq8APerBJbticCIUrjgX1rxZGtz+BFqe6dXkBaE/GQEGC5SigwWDzpAszQ2Ai8LvJoNLBSIwhYIJVaDG1tkwTuXIWs5/A6X6TkIqStrtQaeKi57AAMEtn5CaBlJX8gQOMc0FQy3wKMlUoJwAmNI0D+16eA1cf2jXgDVkOFvsB7C0iZIjatXgK9NRczPwPwfLY4MgAYI5p0AohaLjaOd+ykWnLRwNNN4vTNAvca7ZKLqSMOuYPSgOuKZrwB9m53HAyWXHgJcGBD9eW8BV5tFJvpu7ElvH71m38P2ONcQ2MBSB2gWXRXgBctxKEdwMHVms++FKCjp2MZwDRNN6cAp8TJayDgLlRYuxfg4OZ6WVn1Ns7ofP0JwB1Fyz5TnbxqpTC2Wv24TtE51o+l3prmpWjtBOBRpwWLBw4eFRQwqtfQ9i1LdIfSu8C7YjGXiUD6OoPNj7X9gxi0EbglJmXtYf9OMZpVi2rJH8D8l9/cpTlWfVttVkEc1o1Mk3LcQPxsk6ehAKlfTZ6+RwJ7axp942Ggr5hMnV1wXIzmIDw06zF4G1U3Da4bNQmYZNQDoI0BjUZMrvC0eS7RW/oCOtnkvQJua7mG4Wk2nW3BrgJlLwPEOiflR0A9nTEAj7eJXcMXEO+l0g3gQY7YLYsCRqs6AeC4fVBe3T8cIH6tRkeAE7bRJv82tiRP17R5GnC3wD6XYPNok6YrkwHvXLFpCeAeqNrP1z4Bop2fLc8CBogm2UfA06Is7A6wQqPMD1se+p729T0S4wY45NLoQTUSvUXTuVRj0rlUT9Ot6UBEyKmIFIDkvUeDJm4QVc4C97Or/s2zsrLEQIqAmHpiMGVhpDcWs7NLu3ry+5r/\/Z+7/hjOXf+clj9vToVRxd7Q28N+N3+lWs0PwFn7s3ymhj5n13LtbQ0fwN22yrjnAEzWyTuGc9Attmz1rqHbbm8CdPOwVZPWtVxULgOww/6UJYAhossix2g2uN+khQMSAWuNTrM0fhg/Xcv3/bjeOTq1AOtR2HOHdL9pLlEm0DpTp+o/ZdvG5U1X1imTPxz5F/7c9S/RFHa7Wteo9eFw0ugj2W8Aq7bBh1seAhDTc1ELlxnN8ZDzZmxP9fQolKGLRv1H+sXYXBWD2bFp5awM+RXkf/\/nrv+MmrukwrAO6QnzzL42AaJdJrniYK9RMjs2trn8NuX/T+YuAQA=","blocked.in":"data:image/webp;base64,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","blocked.loop":"data:image/webp;base64,UklGRl4DAABXRUJQVlA4TFIDAAAvL8BnEU/kqJEkR4qa5c9p0di3OX9Fw0EkSYqUfaThTJ1/HfQMzSiSJCm5u9yHANTg3w5vYtpBbNuqMvcd3KGBB6AxNUjk8t3Y90XLZq8edp3uCOyW2CgUSBJftMGIi4o2wriUaJEDEAyClKDyJwE5oFkwtCjhog/DrzgxgAoAWgwBUoKKQaTDRgwgLCGIdgVAgRhEIhADdavmArTBMMAHgBIgIXwUwUDFiyDMIFUpopkQFDwkQNG0ICoQEqGG/o0rgELNkupBQvgIQf4qRSQxGgiN1jP/kG8Y7+I57WFa2ilpiVD+2q/\/rBhp22eWiyH63Ub1WI928XBsn0Pate2FJHWPVTPPoGcztm3btm3bNvK3O+nk7f60TkT/HbhtG0nM3meAzWb8Bv6TUF6BHmTbbi+rDQLASjsePODzrRrKSu79dPMVkwxAQuvAwfr6+kJTMoCYYZsb3ouBkLZzVSPnDWFA+TvZUzRQdKHr5aIASLgkuoqDNUNpZy4czI/EtxrWGq3/rVAk3FA+rRRhR1xiX26ojItNrxv3lvvYtlBEMAvMyg3318Kl4vq+XXrChNZ9PPKlBj6yoKxsX6mZfLBPnSGEXEjnKmgqRToFWFjQPZ+AFukLsqCtTOnJRlRqPAAPwjQI1ScNDHCs1oFE7vRVS8HsoqNEdKmVollYAqlehVbkq8VhQWigaRAWUaPkAxwKlTQVwiHgo3ILbApRND+ETeBW40SIpHFIs+hEuZNGkyasa+7wGswLbTStwhQYVyqUu1mlWRaaUa7WLc+JnVHU2IVodKptANK6WCCQB+IM2OPqqkSTNOc5emU2oR6JXKMfVgB31nWGTqX0P/K3MK3dj8xlMK81N8t8XX6G2juuqxHFHphSTAtbkHfkDDBK2DO5sLZd9sxLU6rDUdG8Ypf72A9HsY2yVB2IOCXusQgk3ZD6uWQInyPtSQs1j9Q97ADyn3UCCoHkR/qeLwesNuVAnLcEA3nuHLNswzEAHC396yc764tNSQDYmLvHqcEkzZgsfHL366ynhAFATWHXLvdcBQbyn4Uy/ucu43/uMv7nLuN/7jL+5y7jf+4y/ucu43/uMv7nLuN/7jL+5y7jf+4y/ucu43/uMv7nLuN/7vrrMHdx","blocked.out":"data:image/webp;base64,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"};

  const predecoded = [];
  const decodedKeys = new Set();
  let decodeScheduled = false;
  const decodeOneSheet = (key) => {
    if (decodedKeys.has(key) || !SHEET_URLS[key] || typeof Image === "undefined") return;
    decodedKeys.add(key);
    const img = new Image();
    img.decoding = "async";
    img.src = SHEET_URLS[key];
    if (typeof img.decode === "function") img.decode().catch(() => {});
    predecoded.push(img);
  };
  const warmSheets = () => {
    if (decodeScheduled || typeof Image === "undefined") return;
    decodeScheduled = true;
    const priority = [
      "grow",
      "think.in",
      "think.loop",
      "think.out",
      "read.in",
      "read.loop",
      "read.out",
      "write.in",
      "write.loop",
      "write.out",
      "code.in",
      "code.loop",
      "code.out",
      "search.in",
      "search.loop",
      "search.out",
      "default.in",
      "default.loop",
      "default.out"
    ];
    for (let i = 0; i < priority.length; i++) decodeOneSheet(priority[i]);
    const rest = Object.keys(SHEET_URLS);
    window.setTimeout(() => {
      for (let i = 0; i < rest.length; i++) decodeOneSheet(rest[i]);
    }, 16);
  };

  const DEFAULT_ONLY_RE = /^(?:working|processing|loading|connecting|reconnecting|please wait|处理中|加载中|连接中)[\s.…]*$/i;
  const COMPOSE_RE = /\.(?:md|mdx|txt|rst|docx?|pdf)\b|\b(?:draft(?:ing)?|compos(?:e|ing)|author(?:ing)?|summariz(?:e|ing)|changelog|readme|skill\.md|gemini\.md|claude\.md|artifact)\b|撰写|起草|写文章|发文|汇总|总结|交付|收尾|编写(?:文档|说明|手册|日志|规则|提示词)|更新(?:文档|记忆|规则|日志)/i;
  const CODE_RE = /\b(?:run|running|ran|execut(?:e|ing)|bash|shell|terminal|command|cmd|powershell|build(?:ing)?|compil(?:e|ing)|test(?:ing)?|lint(?:ing)?|install(?:ing)?|deploy(?:ing)?|verif(?:y|ying)|benchmark|render(?:ing)?|inject(?:ing)?|script|node|npm|pnpm|python|pytest|cargo|git)\b|运行|执行|构建|编译|测试|单测|压测|实测|跑分|基准|静态门禁|门禁|热安装|热更新|热注入|热加载|安装|部署|校验|验证|验收|跑通|渲染|抓帧|截图/i;
  const SEARCH_RE = /\b(?:search(?:ing)?|grep(?:ping)?|glob(?:bing)?|find(?:ing)?|fetch(?:ing)?|lookup|query(?:ing)?|web\s*search|brows(?:e|ing))\b|搜索|检索|搜寻|查找|全网|抓取|查询|浏览/i;
  const READ_RE = /\b(?:read(?:ing)?|view(?:ing)?|explor(?:e|ing)|inspect(?:ing)?|examin(?:e|ing)|scan(?:ning)?|audit(?:ing)?|check(?:ing)?|unpack(?:ing)?|extract(?:ing)?|reconcil(?:e|ing)|compar(?:e|ing)|diff(?:ing)?|sampl(?:e|ing)|measur(?:e|ing))\b|读取|查看|审阅|探索|对账|比对|对照|拆解|拆包|梳理|盘点|清点|调研|深挖|核查|核实|核对|检查|量取|测量|解包|调取|提取|采集|采样|扫描|审计/i;
  const WRITE_RE = /\b(?:writ(?:e|ing)|edit(?:ing)?|updat(?:e|ing)|creat(?:e|ing)|patch(?:ing)?|refactor(?:ing)?|fix(?:ing)?|styl(?:e|ing)|implement(?:ing)?|modify(?:ing)?|align(?:ing)?|calibrat(?:e|ing)|polish(?:ing)?|port(?:ing)?|restor(?:e|ing)|rewrit(?:e|ing))\b|写入|编辑|修改|校准|精修|打磨|替换|落装|修正|升级|同步|重构|重塑|重绘|排版|着色|修复|补齐|恢复|重写|适配|对齐|移植|锁死|优化|调整|精简/i;
  const THINK_RE = /\b(?:think(?:ing)?|thought|reason(?:ing)?|plan(?:ning)?|analyz(?:e|ing)|diagnos(?:e|ing)|investigat(?:e|ing)|design(?:ing)?|evaluat(?:e|ing)|compact(?:ing)?)\b|思考|推理|规划|分析|排查|定位|设计|评估|诊断|压缩/i;

  const LEAD_COMPOSE_RE = /^(?:(?:正在|已)?(?:撰写|起草|写文章|发文|汇总|总结|交付|编写(?:文档|说明|手册|日志|规则|提示词))|draft(?:ing)?|compos(?:e|ing)|author(?:ing)?|summariz(?:e|ing))/i;
  const LEAD_CODE_RE = /^(?:(?:正在|已)?(?:运行|执行|构建|编译|测试|单测|压测|实测|跑分|热安装|热更新|热注入|热加载|安装|部署|校验|验证|验收|重跑|渲染|抓帧|截图)|run(?:ning)?|ran|execut(?:e|ing)|build(?:ing)?|compil(?:e|ing)|test(?:ing)?|lint(?:ing)?|install(?:ing)?|deploy(?:ing)?|verif(?:y|ying)|benchmark|render(?:ing)?|inject(?:ing)?)/i;
  const LEAD_SEARCH_RE = /^(?:(?:正在|已)?(?:搜索|检索|搜寻|查找|抓取|查询|浏览)|search(?:ing)?|grep(?:ping)?|glob(?:bing)?|find(?:ing)?|fetch(?:ing)?|lookup|query(?:ing)?|brows(?:e|ing))/i;
  const LEAD_READ_RE = /^(?:(?:正在|已)?(?:读取|查看|审阅|探索|对账|比对|对照|拆解|拆包|梳理|盘点|清点|调研|深挖|核查|核实|核对|检查|量取|测量|解包|调取|提取|采集|采样|扫描|列出|审计)|read(?:ing)?|view(?:ing)?|explor(?:e|ing)|inspect(?:ing)?|examin(?:e|ing)|scan(?:ning)?|audit(?:ing)?|check(?:ing)?|unpack(?:ing)?|extract(?:ing)?|reconcil(?:e|ing)|compar(?:e|ing)|measur(?:e|ing))/i;
  const LEAD_THINK_RE = /^(?:(?:正在|已)?(?:思考|推理|规划|分析|排查|定位|设计|评估|诊断|压缩)|think(?:ing)?|thought|reason(?:ing)?|plan(?:ning)?|analyz(?:e|ing)|diagnos(?:e|ing)|investigat(?:e|ing)|design(?:ing)?|compact(?:ing)?)/i;
  const LEAD_WRITE_RE = /^(?:(?:正在|已)?(?:写入|编辑|修改|校准|精修|打磨|替换|落装|修正|升级|同步|重构|重塑|重绘|排版|着色|修复|补齐|恢复|重写|适配|对齐|移植|锁死|优化|调整|精简)|writ(?:e|ing)|edit(?:ing)?|updat(?:e|ing)|creat(?:e|ing)|patch(?:ing)?|refactor(?:ing)?|fix(?:ing)?|styl(?:e|ing)|implement(?:ing)?|modify(?:ing)?|align(?:ing)?|calibrat(?:e|ing)|polish(?:ing)?|port(?:ing)?|restor(?:e|ing)|rewrit(?:e|ing))/i;

  const classifyTextOnly = (t) => {
    if (!t || DEFAULT_ONLY_RE.test(t)) return "";
    if (LEAD_COMPOSE_RE.test(t)) return "compose";
    if (LEAD_CODE_RE.test(t)) return "code";
    if (LEAD_SEARCH_RE.test(t)) return "search";
    if (LEAD_READ_RE.test(t)) return "read";
    if (LEAD_THINK_RE.test(t)) return "think";
    if (LEAD_WRITE_RE.test(t)) return "write";
    if (COMPOSE_RE.test(t)) return "compose";
    if (CODE_RE.test(t)) return "code";
    if (SEARCH_RE.test(t)) return "search";
    if (READ_RE.test(t)) return "read";
    if (WRITE_RE.test(t)) return "write";
    if (THINK_RE.test(t)) return "think";
    return "";
  };

  const classifyActivity = (rawText, hostEl) => {
    const view = hostEl && hostEl.closest && hostEl.closest('[data-testid="conversation-view"]');
    const rm = view && _bus.runMetaState ? _bus.runMetaState(view) : null;
    if (rm) {
      if (rm.mode === "blocked") return "blocked";
      if (rm.mode === "stopping" || rm.mode === "retrying") return "default";
      if (rm.mode === "compacting") return "think";
    }
    if (hostEl && hostEl.closest && hostEl.closest('[data-testid="thought-collapsible"], [data-testid="thinking-collapsible-trigger"]')) return "think";
    const t = (rawText || "").trim();
    const direct = classifyTextOnly(t);
    if (direct) return direct;
    if (hostEl && hostEl.closest) {
      const turn = hostEl.closest('[data-turn-content="latest"]');
      if (turn) {
        const steps = turn.querySelectorAll('[data-testid*="tool-call"], [data-testid*="mcp-tool"], [data-testid*="terminal"], [data-testid*="command"]');
        if (steps.length > 0) {
          const lastStepTxt = (steps[steps.length - 1].textContent || "").slice(0, 160).trim();
          const sub = classifyTextOnly(lastStepTxt);
          if (sub) return sub;
        }
      }
    }
    return !t || DEFAULT_ONLY_RE.test(t) ? "default" : "think";
  };

  const VALID_BODIES = new Set(["default", "think", "search", "read", "code", "write", "compose", "blocked"]);
  const normalizeBody = (b) => (VALID_BODIES.has(b) ? b : "default");

  const tracked = new Set();
  const markMeta = new WeakMap();
  const lastLeftByCid = new Map();
  const shimmerClockByCid = new Map();
  const timers = new Set();

  const resolveShimmerDelayCss = (cid, now, periodMs) => {
    const period = periodMs > 0 ? periodMs : SHIMMER_PERIOD_MS;
    const key = cid || "__global__";
    let entry = shimmerClockByCid.get(key);
    if (!entry && UUID_RE.test(key)) {
      const seed = shimmerClockByCid.get("conversation");
      if (seed && now - seed.seenAt <= SHIMMER_HANDOVER_MS) {
        shimmerClockByCid.delete("conversation");
        entry = { epoch: seed.epoch, seenAt: now };
        shimmerClockByCid.set(key, entry);
      }
    }
    if (!entry || now - entry.seenAt > SHIMMER_HANDOVER_MS) {
      entry = { epoch: now - SHIMMER_INITIAL_PHASE_MS, seenAt: now };
      shimmerClockByCid.set(key, entry);
    } else {
      entry.seenAt = now;
    }
    const phase = (((now - entry.epoch) % period) + period) % period;
    return "-" + Math.round(phase) + "ms";
  };

  const touchShimmerClock = (cid, now) => {
    const key = cid || "__global__";
    const entry = shimmerClockByCid.get(key);
    if (entry) entry.seenAt = now;
    else shimmerClockByCid.set(key, { epoch: now - SHIMMER_INITIAL_PHASE_MS, seenAt: now });
  };

  const armTimer = (fn, ms) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
    return id;
  };

  const cancelTimer = (id) => {
    if (id) {
      window.clearTimeout(id);
      timers.delete(id);
    }
  };

  const getCidOf = (el) => {
    const v = el && el.closest && el.closest('[data-testid="conversation-view"]');
    return v ? (v.getAttribute("data-cascade-id") || "").trim().toLowerCase() : "";
  };

  const sheetKeyOf = (kind, body) => (kind === "grow" ? "grow" : body + "." + (kind === "tail" ? "loop" : kind));

  const nextStageAfter = (kind, body, wanted) => {
    if (kind === "grow") return { kind: "in", body: wanted };
    if (kind === "in") return { kind: "loop", body };
    if (kind === "tail") return body === wanted ? { kind: "loop", body } : { kind: "out", body };
    if (kind === "out") return { kind: "in", body: wanted };
    return body === wanted ? { kind: "loop", body } : { kind: "out", body };
  };

  const getStripAnim = (strip) => {
    if (!strip || typeof strip.getAnimations !== "function") return null;
    const list = strip.getAnimations();
    for (let i = 0; i < list.length; i++) {
      const nm = list[i].animationName || "";
      if (nm === "cd-wm-play-a" || nm === "cd-wm-play-b") return list[i];
    }
    return list[0] || null;
  };

  const readCurrentStageMs = (meta) => {
    if (!meta) return 0;
    return Math.max(0, performance.now() - (meta.stageStartedAt || performance.now()));
  };

  const snapAnimToFrameGrid = (strip, seekMs) => {
    if (!strip || typeof strip.getAnimations !== "function") return;
    const armedAt = performance.now();
    window.requestAnimationFrame(() => {
      if (!strip.isConnected) return;
      const anim = getStripAnim(strip);
      if (!anim) return;
      if (seekMs > 0) {
        try {
          anim.currentTime = seekMs + Math.max(0, performance.now() - armedAt);
        } catch {}
      }
      if (anim.ready && typeof anim.ready.then === "function") {
        anim.ready
          .then(() => {
            if (!strip.isConnected) return;
            if (typeof anim.startTime === "number" && typeof anim.currentTime === "number") {
              const originMod = (typeof performance !== "undefined" && performance.timeOrigin ? performance.timeOrigin : 0) % 100;
              const n = originMod + anim.startTime + 0.5;
              const residual = n - Math.floor(n / FRAME_MS) * FRAME_MS - 0.5;
              if (residual > 0.5) {
                anim.currentTime = Number(anim.currentTime) + residual;
              }
            }
          })
          .catch(() => {});
      }
    });
  };

  const ensureDualLayers = (el) => {
    let layerA = el.querySelector(':scope > .cd-wm-layer[data-cd-wm-slot="a"]');
    let layerB = el.querySelector(':scope > .cd-wm-layer[data-cd-wm-slot="b"]');
    if (!layerA || !layerB) {
      el.innerHTML = MARK_INNER;
      layerA = el.querySelector(':scope > .cd-wm-layer[data-cd-wm-slot="a"]');
      layerB = el.querySelector(':scope > .cd-wm-layer[data-cd-wm-slot="b"]');
    }
    return { a: layerA, b: layerB };
  };

  const stageLayerPaint = (layer, key, totalFrames, playFrames, startFrame) => {
    if (!layer) return null;
    decodeOneSheet(key);
    const url = SHEET_URLS[key] || SHEET_URLS["default.loop"];
    const strip = layer.querySelector(".cd-wm-strip");
    const box = layer.querySelector(".cd-wm-box");
    if (!strip || !box) return null;
    if (layer._cdSheetKey !== key) {
      strip.style.backgroundImage = 'url("' + url + '")';
      layer._cdSheetKey = key;
    }
    const fullH = totalFrames * 20;
    const startPx = -(startFrame * 20);
    const endPx = -((startFrame + Math.max(1, playFrames) - 1) * 20);
    layer.style.setProperty("--cd-wm-h", fullH + "px");
    layer.style.setProperty("--cd-wm-start", startPx + "px");
    layer.style.setProperty("--cd-wm-end", endPx + "px");
    layer.setAttribute("data-cd-wm-frames", String(playFrames));
    return strip;
  };

  const prewarmStandbySlot = (meta, kind, body) => {
    if (!meta || !meta.layers) return;
    const next = nextStageAfter(kind, body, meta.wanted);
    const nextKey = sheetKeyOf(next.kind, next.body);
    const nextInfo = SHEETS[nextKey] || SHEETS["default.loop"];
    const standbyKey = meta.activeSlot === "a" ? "b" : "a";
    const standbyLayer = meta.layers[standbyKey];
    if (!standbyLayer) return;
    standbyLayer.removeAttribute("data-cd-wm-active");
    standbyLayer.removeAttribute("data-cd-wm-fade");
    standbyLayer.removeAttribute("data-cd-wm-play");
    if (meta.standbyRaf) {
      cancelAnimationFrame(meta.standbyRaf);
      meta.standbyRaf = 0;
    }
    if (document.querySelector('[data-testid="conversation-view"][data-cd-switching="1"]')) {
      meta.standbyRaf = requestAnimationFrame(() => {
        meta.standbyRaf = 0;
        if (standbyLayer.isConnected && meta.activeSlot !== standbyKey) {
          stageLayerPaint(standbyLayer, nextKey, nextInfo.frames, nextInfo.frames, 0);
        }
      });
      return;
    }
    stageLayerPaint(standbyLayer, nextKey, nextInfo.frames, nextInfo.frames, 0);
  };

  const bindStripEvents = (el, meta) => {
    if (meta.eventsBound || !meta.layers) return;
    meta.eventsBound = true;
    const onEnd = (ev) => {
      const layer = ev.currentTarget.closest(".cd-wm-layer");
      if (!layer || layer.getAttribute("data-cd-wm-active") !== "1") return;
      if (ev.animationName !== "cd-wm-play-a" && ev.animationName !== "cd-wm-play-b") return;
      if (!el.isConnected || meta.stage === "loop" || meta.stage === "depart") return;
      advanceFromCompletedStage(el, meta);
    };
    const onIter = (ev) => {
      const layer = ev.currentTarget.closest(".cd-wm-layer");
      if (!layer || layer.getAttribute("data-cd-wm-active") !== "1") return;
      if (ev.animationName !== "cd-wm-play-a" && ev.animationName !== "cd-wm-play-b") return;
      if (!el.isConnected || meta.stage !== "loop") return;
      if (meta.wanted !== meta.body && meta.exitOnIteration) {
        meta.exitOnIteration = false;
        enterStage(el, meta, "out", meta.body, 0, false);
      }
    };
    for (const k of ["a", "b"]) {
      const strip = meta.layers[k] && meta.layers[k].querySelector(".cd-wm-strip");
      if (strip) {
        strip.addEventListener("animationend", onEnd);
        strip.addEventListener("animationiteration", onIter);
      }
    }
  };

  function advanceFromCompletedStage(el, meta) {
    cancelTimer(meta.timer);
    meta.timer = 0;
    const next = nextStageAfter(meta.stage, meta.body, meta.wanted);
    enterStage(el, meta, next.kind, next.body, 0, false);
  }

  const scheduleSeamExit = (el, meta) => {
    if (meta.stage !== "loop" || meta.body === meta.wanted) return;
    cancelTimer(meta.seamTimer);
    meta.seamTimer = 0;
    const key = sheetKeyOf("loop", meta.body);
    const info = SHEETS[key] || SHEETS["default.loop"];
    if (meta.body === "blocked" || meta.wanted === "blocked" || info.held) {
      meta.exitOnIteration = false;
      enterStage(el, meta, "out", meta.body, 0, false);
      return;
    }
    prewarmStandbySlot(meta, "loop", meta.body);
    const loopDur = info.frames * FRAME_MS;
    const curMs = readCurrentStageMs(meta) % loopDur;
    if (info.seams && info.seams.length) {
      let nextSeamMs = -1;
      for (let i = 0; i < info.seams.length; i++) {
        const sMs = info.seams[i] * FRAME_MS;
        if (sMs > curMs + 45) {
          nextSeamMs = sMs;
          break;
        }
      }
      if (nextSeamMs > 0) {
        meta.exitOnIteration = false;
        meta.seamTimer = armTimer(() => {
          meta.seamTimer = 0;
          if (!el.isConnected || meta.stage !== "loop" || meta.body === meta.wanted) return;
          enterStage(el, meta, "out", meta.body, 0, false);
        }, Math.max(16, Math.round(nextSeamMs - curMs)));
        return;
      }
      meta.exitOnIteration = true;
      meta.seamTimer = armTimer(() => {
        meta.seamTimer = 0;
        if (!el.isConnected || meta.stage !== "loop" || meta.body === meta.wanted) return;
        meta.exitOnIteration = false;
        enterStage(el, meta, "out", meta.body, 0, false);
      }, Math.max(32, Math.round(loopDur - curMs + 90)));
      return;
    }
    const remainMs = loopDur - curMs;
    if (remainMs <= TAIL_REMAIN_THRESHOLD_MS || info.frames <= TAIL_FRAMES + 4) {
      meta.exitOnIteration = true;
      meta.seamTimer = armTimer(() => {
        meta.seamTimer = 0;
        if (!el.isConnected || meta.stage !== "loop" || meta.body === meta.wanted) return;
        meta.exitOnIteration = false;
        enterStage(el, meta, "out", meta.body, 0, false);
      }, Math.max(32, Math.round(remainMs + 90)));
      return;
    }
    const bodyElapsed = performance.now() - (meta.bodyStartedAt || meta.stageStartedAt);
    if (bodyElapsed < MIN_TAIL_ELAPSED_MS) {
      const holdMs = Math.min(remainMs - TAIL_REMAIN_THRESHOLD_MS, MIN_TAIL_ELAPSED_MS - bodyElapsed);
      meta.seamTimer = armTimer(() => {
        meta.seamTimer = 0;
        if (!el.isConnected || meta.stage !== "loop" || meta.body === meta.wanted) return;
        scheduleSeamExit(el, meta);
      }, Math.max(24, Math.round(holdMs)));
      return;
    }
    meta.exitOnIteration = false;
    enterStage(el, meta, "tail", meta.body, 0, true);
  };

  function enterStage(el, meta, kind, body, seekMs, crossfadeTail) {
    cancelTimer(meta.timer);
    cancelTimer(meta.seamTimer);
    meta.timer = 0;
    meta.seamTimer = 0;
    meta.exitOnIteration = false;
    meta.layers = ensureDualLayers(el);
    bindStripEvents(el, meta);

    const key = sheetKeyOf(kind, body);
    const info = SHEETS[key] || SHEETS["default.loop"];
    const totalFrames = info.frames;
    const isTail = kind === "tail";
    const startFrame = isTail ? Math.max(0, totalFrames - TAIL_FRAMES) : 0;
    const playFrames = isTail ? totalFrames - startFrame : totalFrames;

    const prevSlot = meta.activeSlot;
    const prevLayer = prevSlot ? meta.layers[prevSlot] : null;
    const useSameSlot = !prevLayer || (!crossfadeTail && prevLayer._cdSheetKey === key && meta.stage !== kind);
    const nextSlot = useSameSlot ? (prevSlot || "a") : prevSlot === "a" ? "b" : "a";
    const nextLayer = meta.layers[nextSlot];
    const otherLayer = meta.layers[nextSlot === "a" ? "b" : "a"];

    if (crossfadeTail && prevLayer && prevLayer !== nextLayer) {
      const curMs = readCurrentStageMs(meta) % (totalFrames * FRAME_MS);
      const frozenFrame = Math.min(totalFrames - 1, Math.floor(curMs / FRAME_MS));
      prevLayer.removeAttribute("data-cd-wm-play");
      prevLayer.removeAttribute("data-cd-wm-fade");
      prevLayer.setAttribute("data-cd-wm-active", "1");
      prevLayer.style.setProperty("--cd-wm-start", -(frozenFrame * 20) + "px");
      prevLayer.style.setProperty("--cd-wm-end", -(frozenFrame * 20) + "px");
      if (meta.fadeCleanupTimer) cancelTimer(meta.fadeCleanupTimer);
      meta.fadeCleanupTimer = armTimer(() => {
        meta.fadeCleanupTimer = 0;
        if (prevLayer && prevLayer !== meta.layers[meta.activeSlot]) {
          prevLayer.removeAttribute("data-cd-wm-active");
        }
      }, 340);
    } else if (otherLayer) {
      otherLayer.removeAttribute("data-cd-wm-active");
      otherLayer.removeAttribute("data-cd-wm-fade");
      otherLayer.removeAttribute("data-cd-wm-play");
    }

    const strip = stageLayerPaint(nextLayer, key, totalFrames, playFrames, startFrame);
    const nextParity = meta.parity === "a" ? "b" : "a";
    meta.parity = nextParity;
    meta.activeSlot = nextSlot;
    if (meta.body !== body || kind === "in" || kind === "grow") {
      meta.bodyStartedAt = performance.now() - (seekMs || 0);
    }
    meta.stage = kind;
    meta.body = body;
    meta.sheetKey = key;
    meta.stageStartedAt = performance.now() - (seekMs || 0);

    nextLayer.setAttribute("data-cd-wm-active", "1");
    nextLayer.setAttribute("data-cd-wm-stage", kind);
    if (crossfadeTail) nextLayer.setAttribute("data-cd-wm-fade", "1");
    else nextLayer.removeAttribute("data-cd-wm-fade");

    if (info.held && kind === "loop") {
      nextLayer.removeAttribute("data-cd-wm-play");
      el.setAttribute("data-cd-wm-held", "1");
    } else {
      if (el.hasAttribute("data-cd-wm-held")) el.removeAttribute("data-cd-wm-held");
      nextLayer.setAttribute("data-cd-wm-play", nextParity);
    }

    el.setAttribute("data-cd-dot-mode", "wm-v18");
    el.setAttribute("data-cd-dot-state", body);
    el.setAttribute("data-cd-dot-stage", kind);
    el.setAttribute("data-cd-wm-sheet", key);
    el.setAttribute("data-cd-wm-frames", String(playFrames));
    el.setAttribute("data-cd-wm-parity", nextParity);

    if (strip && !(info.held && kind === "loop")) {
      const durMs = playFrames * FRAME_MS;
      const clampedSeek = kind === "loop" ? (seekMs || 0) % durMs : Math.min(Math.max(0, seekMs || 0), Math.max(0, durMs - FRAME_MS));
      snapAnimToFrameGrid(strip, clampedSeek);
    }

    if (!crossfadeTail) {
      prewarmStandbySlot(meta, kind, body);
    }

    if (kind === "grow" || kind === "in" || kind === "out" || kind === "tail") {
      const remainDur = Math.max(32, Math.round(playFrames * FRAME_MS - (seekMs || 0)));
      meta.timer = armTimer(() => {
        meta.timer = 0;
        if (!el.isConnected || meta.stage !== kind) return;
        advanceFromCompletedStage(el, meta);
      }, remainDur + 110);
    } else if (kind === "loop" && meta.wanted !== meta.body) {
      scheduleSeamExit(el, meta);
    }
  }

  const snapshotMetaForHandover = (meta, now) => {
    if (!meta || meta.stage === "depart") return null;
    return {
      leftAt: now,
      kind: meta.stage === "tail" ? "out" : meta.stage,
      body: meta.body || meta.wanted || "think",
      ms: meta.stage === "tail" ? 0 : readCurrentStageMs(meta)
    };
  };

  const trackDot = (el, targetActivity, isBlocked) => {
    if (!el) return;
    warmSheets();
    const wanted = isBlocked === true ? "blocked" : normalizeBody(targetActivity);
    let meta = markMeta.get(el);
    const now = performance.now();
    if (!meta) {
      const cid = getCidOf(el);
      const prev = cid ? lastLeftByCid.get(cid) : null;
      if (prev && cid) lastLeftByCid.delete(cid);
      const canHandover = !!(prev && now - prev.leftAt <= HANDOVER_MS && prev.body);
      const pView = el.closest && el.closest('[data-testid="conversation-view"]');
      const inSwitch = !!(
        !pView ||
        pView.hasAttribute("data-cd-switching") ||
        pView.hasAttribute("data-cd-hydrating") ||
        (_bus.isViewReadyForLiveAnims && !_bus.isViewReadyForLiveAnims(pView))
      );
      meta = {
        stage: "grow",
        body: wanted,
        wanted,
        sheetKey: "",
        parity: "b",
        activeSlot: "a",
        layers: null,
        eventsBound: false,
        exitOnIteration: false,
        stageStartedAt: now,
        bodyStartedAt: now,
        timer: 0,
        seamTimer: 0,
        fadeCleanupTimer: 0,
        cid
      };
      markMeta.set(el, meta);
      if (inSwitch) {
        enterStage(el, meta, "loop", wanted, 0, false);
      } else if (canHandover) {
        const elapsedSinceLeave = Math.max(0, now - prev.leftAt);
        const resumeKind = prev.kind || "loop";
        const resumeBody = normalizeBody(prev.body);
        const resumeMs = (prev.ms || 0) + elapsedSinceLeave;
        if (resumeKind === "grow") {
          enterStage(el, meta, "grow", wanted, resumeMs, false);
        } else {
          enterStage(el, meta, resumeKind, resumeBody, resumeMs, false);
        }
      } else if (wanted === "blocked") {
        enterStage(el, meta, "in", "blocked", 0, false);
      } else {
        enterStage(el, meta, "grow", wanted, 0, false);
      }
    } else {
      meta.wanted = wanted;
      if (meta.stage === "depart") {
        enterStage(el, meta, "in", wanted, 0, false);
      } else if (meta.stage === "loop" && meta.body !== wanted) {
        scheduleSeamExit(el, meta);
      } else if (meta.stage === "loop" && meta.body === wanted) {
        meta.exitOnIteration = false;
        if (meta.seamTimer) {
          cancelTimer(meta.seamTimer);
          meta.seamTimer = 0;
        }
      } else if (meta.stage === "grow" || meta.stage === "out") {
        prewarmStandbySlot(meta, meta.stage, meta.body);
      }
    }
    tracked.add(el);
  };

  const cleanupDotHost = (dot) => {
    const p = dot.parentElement;
    if (dot.isConnected) dot.remove();
    if (p && p.classList && p.classList.contains("cd-dot-host") && !p.querySelector(":scope > .cd-dot-ind")) {
      p.classList.remove("cd-dot-host");
    }
  };

  const departDot = (dot, immediateHandover) => {
    const meta = markMeta.get(dot);
    const now = performance.now();
    const cid = (meta && meta.cid) || getCidOf(dot);
    if (cid && meta && meta.stage !== "depart") {
      const snap = snapshotMetaForHandover(meta, now);
      if (snap) lastLeftByCid.set(cid, snap);
    }
    tracked.delete(dot);
    if (meta) {
      cancelTimer(meta.timer);
      cancelTimer(meta.seamTimer);
      cancelTimer(meta.fadeCleanupTimer);
      if (meta.standbyRaf) {
        cancelAnimationFrame(meta.standbyRaf);
        meta.standbyRaf = 0;
      }
      meta.timer = 0;
      meta.seamTimer = 0;
      meta.fadeCleanupTimer = 0;
      meta.exitOnIteration = false;
    }
    if (!dot.isConnected) return;
    if (immediateHandover) {
      cleanupDotHost(dot);
      return;
    }
    if (dot.getAttribute("data-cd-dot-stage") === "depart") return;
    dot.setAttribute("data-cd-dot-stage", "depart");
    if (meta) meta.stage = "depart";
    const tid = armTimer(() => cleanupDotHost(dot), DEPART_MS + 20);
    if (meta) meta.timer = tid;
  };

  const pruneTracked = () => {
    const now = performance.now();
    for (const el of tracked) {
      if (!el.isConnected) {
        const meta = markMeta.get(el);
        if (meta) {
          cancelTimer(meta.timer);
          cancelTimer(meta.seamTimer);
          cancelTimer(meta.fadeCleanupTimer);
          if (meta.cid) {
            const snap = snapshotMetaForHandover(meta, now);
            if (snap) lastLeftByCid.set(meta.cid, snap);
          }
        }
        tracked.delete(el);
      }
    }
  };

  window.__cdDots = {
    mode: "graphite-25-stage-sheets",
    sheetCount: Object.keys(SHEET_URLS).length,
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
      return [...tracked].map((el) => el.getAttribute("data-cd-dot-state") || "default");
    },
    stages: () => {
      pruneTracked();
      return [...tracked].map((el) => el.getAttribute("data-cd-dot-stage") || "loop");
    },
    sheets: () => {
      pruneTracked();
      return [...tracked].map((el) => el.getAttribute("data-cd-wm-sheet") || "");
    },
    classify: classifyActivity,
    track: trackDot
  };

  const makeDotEl = () => {
    const sp = document.createElement("span");
    sp.className = "cd-dot-ind";
    sp.setAttribute("data-cd-dot-mode", "wm-v18");
    sp.setAttribute("data-ag-plugin-ui", "1");
    sp.setAttribute("data-ag-no-i18n", "1");
    sp.setAttribute("aria-hidden", "true");
    sp.innerHTML = MARK_INNER;
    return sp;
  };

  const ensureDot = (host) => {
    if (!host) return null;
    if (!host.classList.contains("flex") && !host.classList.contains("inline-flex") && !host.classList.contains("cd-dot-host")) {
      const disp = getComputedStyle(host).display;
      if (!disp.includes("flex")) host.classList.add("cd-dot-host");
    }
    let dot = host.querySelector(':scope > .cd-dot-ind:not([data-cd-dot-stage="depart"])') || host.querySelector(":scope > .cd-dot-ind");
    if (!dot) {
      dot = makeDotEl();
      host.appendChild(dot);
    } else if (dot.getAttribute("data-cd-dot-mode") !== "wm-v18" || !dot.querySelector(":scope > .cd-wm-layer")) {
      dot.setAttribute("data-cd-dot-mode", "wm-v18");
      dot.innerHTML = MARK_INNER;
    }
    if (!host.hasAttribute("data-cd-run-meta")) {
      if (_bus.runMetaAttach) _bus.runMetaAttach(host, dot);
      else if (_bus.runMetaKick) _bus.runMetaKick();
    }
    return dot;
  };

  const WORKING_LABELS = { en: "Thinking…", "zh-CN": "思考中…", "zh-TW": "思考中…", ja: "思考中…", ko: "생각 중…" };
  const readWorkingLabel = () => WORKING_LABELS[_bus.getLocale ? _bus.getLocale() : "en"] || "Thinking…";

  const streamTrack = new Map();
  const gapHoldByCid = new Map();
  const lastStatusByCid = new Map();
  const MORPH_TIMER_RE = /\b(?:for\s+)?(?:\d+\s*h\s*)?(?:\d+\s*m\s*)?\d+(?:\.\d+)?\s*(?:ms|s|m|h)\b|(?:了\s*)?\d+\s*(?:毫秒|秒|分钟?|小时)|\([\d\s/]+\)/gi;
  const normalizeMorphKey = (txt) =>
    (txt || "")
      .replace(MORPH_TIMER_RE, " ")
      .replace(/[.…·\s]+/g, " ")
      .trim()
      .toLowerCase();
  const makeInstantEl = (cid, now, isHandover) => {
    const wrap = document.createElement("div");
    wrap.className = "cd-instant-wrap";
    wrap.setAttribute("data-cd-instant-loading", "1");
    wrap.setAttribute("data-ag-plugin-ui", "1");
    wrap.setAttribute("data-ag-no-i18n", "1");
    const lbl = readWorkingLabel();
    const delayCss = resolveShimmerDelayCss(cid, now || performance.now(), SHIMMER_PERIOD_MS);
    const safeAttr = lbl.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    wrap.innerHTML =
      '<div class="cd-instant-row"' +
      (isHandover ? ">" : ' data-cd-instant-enter="1">') +
      '<span class="cd-dot-ind" data-cd-dot-mode="wm-v18" data-ag-plugin-ui="1" data-ag-no-i18n="1" aria-hidden="true">' +
      MARK_INNER +
      "</span>" +
      '<span class="animate-shimmer-text no-animations" data-cd-shimmer-host="1" data-cd-shimmer-ready="1"><span class="shimmer-text-mask"><span class="shimmer-text-track"><span class="shimmer-text-content cd-instant-text no-animations">' +
      lbl +
      '</span></span></span><span class="cd-shimmer-clone" data-ag-plugin-ui="1" data-ag-no-i18n="1" aria-hidden="true" data-cd-shimmer-text="' +
      safeAttr +
      '" style="--cd-shimmer-delay:' +
      delayCss +
      '">' +
      lbl +
      "</span></span>" +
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
      const freshChunk = !!(prev && count > prev.count && len > 0);
      streamTrack.set(cid, { count, len, until: freshChunk ? now + 1500 : 0 });
      return freshChunk;
    }
    if (len > prev.len) {
      prev.len = len;
      prev.until = now + 1500;
      return true;
    }
    prev.len = len;
    return now < prev.until;
  };

  const findWaitingInputRow = (view) => {
    const scope = view.querySelector('[data-turn-content="latest"]') || view;
    const rows = scope.querySelectorAll("div.text-muted-foreground.flex.items-center");
    for (let i = rows.length - 1; i >= 0; i--) {
      const txt = (rows[i].textContent || "").trim();
      if (/^(?:Waiting for user input|等待用户输入)/i.test(txt)) return rows[i];
    }
    return null;
  };

  let instantWatchTimer = 0;
  let instantWatchDue = 0;
  const armInstantWatch = (delayMs) => {
    const ms = delayMs || 320;
    const due = performance.now() + ms;
    if (instantWatchTimer && instantWatchDue <= due + 4) return;
    if (instantWatchTimer) {
      window.clearTimeout(instantWatchTimer);
      timers.delete(instantWatchTimer);
      instantWatchTimer = 0;
    }
    instantWatchDue = due;
    instantWatchTimer = window.setTimeout(() => {
      timers.delete(instantWatchTimer);
      instantWatchTimer = 0;
      instantWatchDue = 0;
      if (!document.hidden && (tracked.size > 0 || gapHoldByCid.size > 0 || document.querySelector("[data-cd-instant-loading]"))) {
        sync();
      }
    }, ms);
    timers.add(instantWatchTimer);
  };

  const isLatestTurnCompleted = (view) => {
    const turns = view.querySelectorAll("[data-turn-content]");
    if (!turns.length) {
      const toolbars = view.querySelectorAll('[data-testid="cascade-system-message-toolbar"], fieldset[aria-label="Response actions"]');
      if (!toolbars.length) return false;
      const lastTb = toolbars[toolbars.length - 1];
      const userSteps = view.querySelectorAll('[data-testid="user-input-step"], [data-testid="user-message"]');
      if (!userSteps.length) return true;
      const lastUser = userSteps[userSteps.length - 1];
      return !(lastTb.compareDocumentPosition(lastUser) & 4);
    }
    const latestTurn = turns[turns.length - 1];
    return !!latestTurn.querySelector('[data-testid="cascade-system-message-toolbar"], fieldset[aria-label="Response actions"]');
  };

  const isUnsettledApprovalNode = (el) => {
    if (!el) return false;
    if (el.closest('[data-turn-content]:not([data-turn-content="latest"])')) return false;
    const card = el.closest('[data-testid="interaction-takeover-card"], [data-cd-ask-frame="1"], .agy-takeover-card') || el;
    if (card.getAttribute("aria-disabled") === "true" || card.hasAttribute("disabled")) return false;
    const opts = card.querySelectorAll('[data-testid="ask-question-option"]');
    if (opts.length > 0) {
      let anyEnabled = false;
      for (let i = 0; i < opts.length; i++) {
        if (!opts[i].disabled && opts[i].getAttribute("aria-disabled") !== "true" && !opts[i].classList.contains("cursor-not-allowed")) {
          anyEnabled = true;
          break;
        }
      }
      if (!anyEnabled) return false;
    }
    return true;
  };

  const hasLiveApprovalInView = (view) => {
    const scope = view.querySelector('[data-turn-content="latest"]') || view;
    const nodes = scope.querySelectorAll(
      '[data-testid="interaction-takeover-card"], [data-testid="ask-question-option"], [data-testid="permission-target-editor"]'
    );
    for (let i = 0; i < nodes.length; i++) {
      if (isUnsettledApprovalNode(nodes[i])) return true;
    }
    return false;
  };

  const isInInactiveTurn = (el, view) => {
    if (!el) return true;
    if (el.closest('[data-turn-content]:not([data-turn-content="latest"])')) return true;
    if (el.closest('[data-testid="cascade-system-message-toolbar"]')) return true;
    const latest = view && view.querySelector('[data-turn-content="latest"]');
    if (latest && !latest.contains(el)) {
      if (el.closest('[data-testid="agent-loading"]') && !el.closest('[data-testid="agent-response"]')) return false;
      if (latest.closest('[data-testid="pending-user-messages"]') && !latest.querySelector(".animate-shimmer-text")) {
        const resp = el.closest('[data-testid="agent-response"]');
        const turnBox = resp && resp.parentElement;
        if (turnBox && !turnBox.querySelector('[data-testid="cascade-system-message-toolbar"], fieldset[aria-label="Response actions"]')) {
          return false;
        }
      }
      return true;
    }
    return false;
  };

  const hasLiveNativeStatusNode = (view) => {
    const nodes = view.querySelectorAll('[data-testid="agent-loading"], [data-testid="ephemeral-tool-status"], [data-cd-status-row="1"]');
    for (let i = 0; i < nodes.length; i++) {
      if (!isInInactiveTurn(nodes[i], view)) return true;
    }
    return false;
  };

  const SHIMMER_GAP_CLS_RE = /\b(?:gap|gap-x|space-x|mr|ml|me|ms|pr|pl)-/;
  const SHIMMER_WORD_END_RE = /[A-Za-z0-9]$/;
  const SHIMMER_WORD_START_RE = /^[A-Za-z0-9]/;
  const readVisibleNodeText = (root) => {
    const walk = (n, parentHasGap) => {
      if (!n) return "";
      if (n.nodeType === 3) return n.nodeValue || "";
      if (n.nodeType !== 1) return "";
      if (
        n.hasAttribute("data-slot-out") ||
        n.getAttribute("aria-hidden") === "true" ||
        (n.classList && (n.classList.contains("cd-shimmer-clone") || n.classList.contains("cd-shimmer-base")))
      ) {
        return "";
      }
      const cls = typeof n.className === "string" ? n.className : "";
      const hasGap = SHIMMER_GAP_CLS_RE.test(cls);
      const isSlot = n.hasAttribute("data-slot") || n.hasAttribute("data-slot-in");
      let out = "";
      let prevWasEl = false;
      for (let c = n.firstChild; c; c = c.nextSibling) {
        const seg = walk(c, hasGap);
        if (!seg) continue;
        const curIsEl = c.nodeType === 1;
        const curSlot = curIsEl && (c.hasAttribute("data-slot") || c.hasAttribute("data-slot-in"));
        const curCls = curIsEl && typeof c.className === "string" ? c.className : "";
        const needSpace =
          out.length > 0 &&
          !/\s$/.test(out) &&
          !/^\s/.test(seg) &&
          !isSlot &&
          !curSlot &&
          (prevWasEl || curIsEl) &&
          (hasGap ||
            parentHasGap ||
            SHIMMER_GAP_CLS_RE.test(curCls) ||
            (SHIMMER_WORD_END_RE.test(out) && SHIMMER_WORD_START_RE.test(seg)));
        if (needSpace) out += " ";
        out += seg;
        prevWasEl = curIsEl;
      }
      return out;
    };
    return walk(root, false);
  };

  const ensureViewNoAnim = (view) => {
    if (!view || view.nodeType !== 1) return;
    if (!view.classList.contains("no-animations")) {
      view.classList.add("no-animations");
      view.setAttribute("data-cd-view-noanim", "1");
    }
  };

  const lockShimmerNoAnim = (el) => {
    if (!el || el.nodeType !== 1) return;
    if (!el.classList.contains("no-animations")) {
      el.classList.add("no-animations");
      el.setAttribute("data-cd-noanim", "1");
    }
    const content = el.querySelector(".shimmer-text-content");
    if (content && !content.classList.contains("no-animations")) {
      content.classList.add("no-animations");
      content.setAttribute("data-cd-noanim", "1");
    }
    const slots = el.querySelectorAll("[data-slot]");
    for (let i = 0; i < slots.length; i++) {
      if (typeof slots[i].getAnimations === "function") {
        const anims = slots[i].getAnimations({ subtree: true });
        for (let j = 0; j < anims.length; j++) {
          try {
            anims[j].finish();
          } catch {
            try {
              anims[j].cancel();
            } catch {}
          }
        }
      }
    }
  };

  const retireInstantLoading = (view, now) => {
    const existing = view && view.querySelector("[data-cd-instant-loading]");
    if (!existing) return;
    const cid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    const prevDot = existing.querySelector(".cd-dot-ind");
    const prevMeta = prevDot ? markMeta.get(prevDot) : null;
    const snap = snapshotMetaForHandover(prevMeta, now);
    if (snap && UUID_RE.test(cid)) lastLeftByCid.set(cid, snap);
    const instTxtEl = existing.querySelector(".cd-instant-text");
    const instTxt = (instTxtEl && instTxtEl.textContent ? instTxtEl.textContent : readWorkingLabel()).trim();
    const instKey = normalizeMorphKey(instTxt);
    if (UUID_RE.test(cid) && instKey) {
      lastStatusByCid.set(cid, { text: instTxt, morphKey: instKey, host: null, at: now });
    }
    touchShimmerClock(cid, now);
    existing.remove();
  };

  const readShimmerText = (el) => {
    const content = el.querySelector(".shimmer-text-content");
    if (content) return readVisibleNodeText(content).trim();
    let out = "";
    for (let n = el.firstChild; n; n = n.nextSibling) {
      if (
        n.nodeType === 1 &&
        n.classList &&
        (n.classList.contains("cd-shimmer-clone") || n.classList.contains("cd-shimmer-base") || n.classList.contains("cd-morph-ghost"))
      ) {
        continue;
      }
      out += readVisibleNodeText(n);
    }
    return (out || el.getAttribute("title") || "").trim();
  };

  const markCompactStatusRow = (host) => {
    if (!host || host.nodeType !== 1) return;
    if (host.tagName === "DIV" && !host.hasAttribute("data-testid")) {
      if (host.getAttribute("data-cd-status-row") !== "1") host.setAttribute("data-cd-status-row", "1");
    }
  };

  const clearMorphGhosts = (el) => {
    if (!el || el.nodeType !== 1) return;
    const ghosts = el.querySelectorAll(":scope > .cd-morph-ghost");
    for (let i = 0; i < ghosts.length; i++) ghosts[i].remove();
  };

  const clearShimmerClone = (el) => {
    if (!el || el.nodeType !== 1) return;
    if (el.hasAttribute("data-cd-shimmer-ready")) el.removeAttribute("data-cd-shimmer-ready");
    if (el.hasAttribute("data-cd-shimmer-compact")) el.removeAttribute("data-cd-shimmer-compact");
    if (el.hasAttribute("data-cd-morph-in")) el.removeAttribute("data-cd-morph-in");
    clearMorphGhosts(el);
    const stale = el.querySelectorAll(":scope > .cd-shimmer-clone, :scope > .cd-shimmer-base");
    for (let i = 0; i < stale.length; i++) stale[i].remove();
  };

  const ACTIVE_THINK_EN_RE = /^Thinking(?:\s+for(?:\s+(?:\d+\s*h\s*)?(?:\d+\s*m\s*)?(?:<?\d+(?:\.\d+)?\s*(?:ms|s|m|h))?)?)?[.…\s]*$/i;
  const ACTIVE_THINK_ZH_RE = /^(?:正在)?思考(?:中|了)?(?:\s*(?:<?\d+\s*(?:小时|分钟?|秒|毫秒|h|m|s)\s*)*)?[.…\s]*$/i;
  const ACTIVE_WAIT_USER_RE = /^(?:Waiting for user|Needs your input|Awaiting approval|等待用户|等待确认)/i;
  const ACTIVE_TRAILING_FOR_DUR_RE = /\s+for\s+(?:\d+\s*h\s*)?(?:\d+\s*m\s*)?<?\d+(?:\.\d+)?\s*(?:ms|s|m|h)[.…\s]*$/i;
  const formatActiveShimmerText = (rawTxt, hostEl) => {
    const view = hostEl && hostEl.closest && hostEl.closest('[data-testid="conversation-view"]');
    const rm = view && _bus.runMetaState ? _bus.runMetaState(view) : null;
    if (rm && rm.overrideLabel) return rm.overrideLabel;
    const t = (rawTxt || "").trim();
    if (!t) return t;
    const loc = _bus.getLocale ? _bus.getLocale() : "en";
    if (ACTIVE_THINK_EN_RE.test(t)) return WORKING_LABELS[loc] || "Thinking…";
    if (ACTIVE_THINK_ZH_RE.test(t)) return "思考中…";
    if (hostEl && hostEl.getAttribute("data-cd-run-meta") === "1" && !ACTIVE_WAIT_USER_RE.test(t) && ACTIVE_TRAILING_FOR_DUR_RE.test(t)) {
      return t.replace(ACTIVE_TRAILING_FOR_DUR_RE, "").trim() + "…";
    }
    return t;
  };

  const triggerStatusMorph = (el, rawTxt, cid, now) => {
    if (!el || !rawTxt) return;
    const morphKey = normalizeMorphKey(rawTxt);
    if (!morphKey) return;
    const ts = now || performance.now();
    const cidValid = UUID_RE.test(cid);
    const cidPrev = cidValid ? lastStatusByCid.get(cid) : null;
    let prevKey = el._cdMorphKey || "";
    let prevTxt = el._cdLastRawTxt || "";
    if (!prevKey && cidPrev && ts - cidPrev.at <= 1000 && cidPrev.host !== el) {
      prevKey = cidPrev.morphKey || "";
      prevTxt = cidPrev.text || "";
    }
    const shouldMorph = !!(prevKey && prevKey !== morphKey);
    el._cdMorphKey = morphKey;
    el._cdLastRawTxt = rawTxt;
    if (cidValid) {
      lastStatusByCid.set(cid, { text: rawTxt, morphKey, host: el, at: ts });
    }
    if (!shouldMorph) return;
    const view = el.closest && el.closest('[data-testid="conversation-view"]');
    if (view && (view.hasAttribute("data-cd-switching") || view.hasAttribute("data-cd-hydrating"))) return;
    clearMorphGhosts(el);
    if (prevTxt && prevTxt !== rawTxt) {
      const ghost = document.createElement("span");
      ghost.className = "cd-morph-ghost";
      ghost.setAttribute("data-ag-plugin-ui", "1");
      ghost.setAttribute("data-ag-no-i18n", "1");
      ghost.setAttribute("aria-hidden", "true");
      ghost.textContent = prevTxt;
      el.appendChild(ghost);
      armTimer(() => {
        if (ghost.isConnected) ghost.remove();
      }, 175);
    }
    el.setAttribute("data-cd-morph-in", "1");
    armTimer(() => {
      if (el.isConnected) el.removeAttribute("data-cd-morph-in");
    }, 300);
  };

  const findCloneBandAnim = (clone) => {
    if (!clone || typeof clone.getAnimations !== "function") return null;
    try {
      const anims = clone.getAnimations({ subtree: true });
      for (let i = 0; i < anims.length; i++) {
        if (anims[i] && anims[i].animationName === "cd-shimmer-band") return anims[i];
      }
    } catch {}
    return null;
  };

  const readCloneShimmerState = (clone) => {
    const a = findCloneBandAnim(clone);
    if (!a) return null;
    try {
      const ct = Number(a.currentTime);
      const comp = a.effect && typeof a.effect.getComputedTiming === "function" ? a.effect.getComputedTiming() : null;
      if (comp && typeof comp.progress === "number" && Number.isFinite(comp.progress)) {
        return { progress: comp.progress, currentTime: Number.isFinite(ct) ? ct : 0 };
      }
      const timing = a.effect && typeof a.effect.getTiming === "function" ? a.effect.getTiming() : null;
      const dur = timing ? Number(timing.duration) : 0;
      const delay = timing ? Number(timing.delay) || 0 : 0;
      if (Number.isFinite(ct) && dur > 0) {
        const active = ct - delay;
        return { progress: (((active % dur) + dur) % dur) / dur, currentTime: ct };
      }
    } catch {}
    return null;
  };

  const readCloneShimmerProgress = (clone) => {
    const st = readCloneShimmerState(clone);
    return st ? st.progress : null;
  };

  const snapshotShimmerPhase = (clone, cid, now) => {
    const prog = readCloneShimmerProgress(clone);
    if (typeof prog !== "number") return;
    const key = cid || "__global__";
    shimmerClockByCid.set(key, { epoch: now - prog * SHIMMER_PERIOD_MS, seenAt: now });
  };

  const syncShimmerClone = (el, txt, cid, now, isCompact) => {
    const clones = el.querySelectorAll(":scope > .cd-shimmer-clone");
    let clone = clones[0] || null;
    for (let i = 1; i < clones.length; i++) clones[i].remove();
    const bases = el.querySelectorAll(":scope > .cd-shimmer-base");
    let base = bases[0] || null;
    for (let i = 1; i < bases.length; i++) bases[i].remove();
    if (!txt) {
      clearShimmerClone(el);
      return;
    }
    if (isCompact) {
      if (el.getAttribute("data-cd-shimmer-compact") !== "1") el.setAttribute("data-cd-shimmer-compact", "1");
      if (!base) {
        base = document.createElement("span");
        base.className = "cd-shimmer-base";
        base.setAttribute("data-ag-plugin-ui", "1");
        base.setAttribute("data-ag-no-i18n", "1");
        base.setAttribute("aria-hidden", "true");
        base.textContent = txt;
        if (clone && clone.parentNode === el) el.insertBefore(base, clone);
        else el.appendChild(base);
      } else if (base.textContent !== txt) {
        base.textContent = txt;
      }
    } else {
      if (el.hasAttribute("data-cd-shimmer-compact")) el.removeAttribute("data-cd-shimmer-compact");
      if (base) base.remove();
    }
    const ts = now || performance.now();
    if (clone) {
      touchShimmerClock(cid, ts);
      const sameTxt = clone.getAttribute("data-cd-shimmer-text") === txt && clone.textContent === txt;
      if (!sameTxt) {
        const prevAnim = findCloneBandAnim(clone);
        const savedStart =
          prevAnim && prevAnim.playState === "running" && typeof prevAnim.startTime === "number"
            ? prevAnim.startTime
            : null;
        const st = savedStart === null ? readCloneShimmerState(clone) : null;
        clone.setAttribute("data-cd-shimmer-text", txt);
        clone.textContent = txt;
        if (clone.parentNode === el) {
          el.appendChild(clone);
          if (typeof savedStart === "number") {
            const nextAnim = findCloneBandAnim(clone);
            if (nextAnim) {
              try {
                nextAnim.startTime = savedStart;
              } catch {}
            }
          } else if (st && typeof st.progress === "number") {
            clone.style.setProperty("--cd-shimmer-delay", "-" + Math.round(st.progress * SHIMMER_PERIOD_MS) + "ms");
          }
        }
      }
      if (el.getAttribute("data-cd-shimmer-ready") !== "1") el.setAttribute("data-cd-shimmer-ready", "1");
    } else {
      const fresh = document.createElement("span");
      fresh.className = "cd-shimmer-clone";
      fresh.setAttribute("data-ag-plugin-ui", "1");
      fresh.setAttribute("data-ag-no-i18n", "1");
      fresh.setAttribute("aria-hidden", "true");
      fresh.setAttribute("data-cd-shimmer-text", txt);
      fresh.style.setProperty("--cd-shimmer-delay", resolveShimmerDelayCss(cid, ts, SHIMMER_PERIOD_MS));
      fresh.textContent = txt;
      el.appendChild(fresh);
      if (el.getAttribute("data-cd-shimmer-ready") !== "1") el.setAttribute("data-cd-shimmer-ready", "1");
    }
    if (_bus.observeShimmerText) _bus.observeShimmerText(el);
  };

  const enforceSingleShimmerInView = (view, winner) => {
    if (!view || !view.querySelectorAll) return;
    const allClones = view.querySelectorAll(".cd-shimmer-clone");
    for (let i = 0; i < allClones.length; i++) {
      const c = allClones[i];
      const host = c.parentElement;
      if (host === winner) continue;
      if (host && host.closest && host.closest("[data-cd-instant-loading]") && !winner) continue;
      c.remove();
      if (host && host.nodeType === 1) {
        const staleBases = host.querySelectorAll(":scope > .cd-shimmer-base");
        for (let j = 0; j < staleBases.length; j++) staleBases[j].remove();
        host.removeAttribute("data-cd-shimmer-ready");
        host.removeAttribute("data-cd-shimmer-compact");
        if (host.classList.contains("animate-shimmer-text")) {
          host.removeAttribute("data-cd-shimmer-host");
          if (host.getAttribute("data-cd-shimmer-muted") !== "1") host.setAttribute("data-cd-shimmer-muted", "1");
        }
      }
    }
  };

  const syncShimmerImmediate = (el) => {
    if (!el || el.nodeType !== 1 || !el.isConnected) return;
    if (el.closest("[data-cd-instant-loading], .agc-comp-pill")) return;
    const view = el.closest('[data-testid="conversation-view"]');
    if (!view) return;
    ensureViewNoAnim(view);
    if (isInInactiveTurn(el, view)) return;
    if (!el.classList.contains("animate-shimmer-text")) {
      el.removeAttribute("data-cd-shimmer-host");
      clearShimmerClone(el);
      return;
    }
    const hasComposerBusy = !!view.querySelector(
      '[data-testid="input-cancel-button"], [data-testid="send-button-loading"], [data-testid="send-button-pending"], button[data-tooltip-id="input-send-button-cancel-tooltip"]'
    );
    const turnDone = !hasComposerBusy && isLatestTurnCompleted(view);
    if (turnDone || hasLiveApprovalInView(view)) {
      clearShimmerClone(el);
      return;
    }
    const now = performance.now();
    const cid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    lockShimmerNoAnim(el);
    retireInstantLoading(view, now);
    const elLoadBox = el.closest('[data-testid="agent-loading"]');
    const prevHosts = view.querySelectorAll('[data-cd-shimmer-host="1"]');
    for (let i = 0; i < prevHosts.length; i++) {
      const other = prevHosts[i];
      if (other === el || !other.isConnected) continue;
      const otherLoadBox = other.closest('[data-testid="agent-loading"]');
      const otherWins =
        (!!elLoadBox && !otherLoadBox) ||
        (!!elLoadBox === !!otherLoadBox && !!(el.compareDocumentPosition(other) & 4));
      if (otherWins) {
        if (elLoadBox && !otherLoadBox && elLoadBox.getAttribute("data-cd-loading-superseded") !== "1") {
          elLoadBox.setAttribute("data-cd-loading-superseded", "1");
        }
        if (el.getAttribute("data-cd-shimmer-muted") !== "1") el.setAttribute("data-cd-shimmer-muted", "1");
        clearShimmerClone(el);
        return;
      }
      if (otherLoadBox && !elLoadBox && otherLoadBox.getAttribute("data-cd-loading-superseded") !== "1") {
        otherLoadBox.setAttribute("data-cd-loading-superseded", "1");
      }
      const otherTxt = other._cdLastRawTxt || readShimmerText(other);
      const otherKey = other._cdMorphKey || normalizeMorphKey(otherTxt);
      if (UUID_RE.test(cid) && otherKey) {
        lastStatusByCid.set(cid, { text: otherTxt, morphKey: otherKey, host: other, at: now });
      }
      other.removeAttribute("data-cd-shimmer-host");
      if (other.getAttribute("data-cd-shimmer-muted") !== "1") other.setAttribute("data-cd-shimmer-muted", "1");
      snapshotShimmerPhase(other.querySelector(":scope > .cd-shimmer-clone"), cid, now);
      clearShimmerClone(other);
      if (other.parentElement && other.parentElement !== el.parentElement) {
        other.parentElement.querySelectorAll(":scope > .cd-dot-ind").forEach((d) => departDot(d, true));
      }
    }
    if (el.hasAttribute("data-cd-shimmer-muted")) el.removeAttribute("data-cd-shimmer-muted");
    if (el.getAttribute("data-cd-shimmer-host") !== "1") el.setAttribute("data-cd-shimmer-host", "1");
    markCompactStatusRow(el.parentElement);
    const col = el.closest('[data-testid$="-collapsible"], [data-testid="thinking-collapsible-trigger"]');
    if (col && col.getAttribute("data-cd-active-step") !== "1") col.setAttribute("data-cd-active-step", "1");
    if (col && col.getAttribute("data-cd-live-in") === "block") col.removeAttribute("data-cd-live-in");
    if (el.parentElement && el.parentElement.getAttribute("data-cd-live-in") === "block") el.parentElement.removeAttribute("data-cd-live-in");
    const rawTxt = readShimmerText(el);
    const dot = ensureDot(el.parentElement);
    const displayTxt = formatActiveShimmerText(rawTxt, el.parentElement);
    const isCompact = displayTxt !== rawTxt;
    syncShimmerClone(el, displayTxt, cid, now, isCompact);
    enforceSingleShimmerInView(view, el);
    triggerStatusMorph(el, displayTxt, cid, now);
    if (dot) {
      trackDot(dot, classifyActivity(rawTxt, el), false);
    }
  };

  const onApprovalCardMount = (node) => {
    if (!node || node.nodeType !== 1 || !node.isConnected) return;
    const view = node.closest && node.closest('[data-testid="conversation-view"]');
    if (!view || !hasLiveApprovalInView(view)) return;
    const now = performance.now();
    retireInstantLoading(view, now);
    const waitRow = findWaitingInputRow(view);
    view.querySelectorAll('[data-cd-shimmer-host="1"], .animate-shimmer-text').forEach((sh) => {
      if (sh.closest("[data-cd-instant-loading], .agc-comp-pill")) return;
      if (isInInactiveTurn(sh, view)) return;
      sh.removeAttribute("data-cd-shimmer-host");
      if (sh.getAttribute("data-cd-shimmer-muted") !== "1") sh.setAttribute("data-cd-shimmer-muted", "1");
      clearShimmerClone(sh);
    });
    view.querySelectorAll(".cd-dot-ind").forEach((dot) => {
      if (dot.closest("[data-cd-instant-loading]")) return;
      if (waitRow && dot.parentElement === waitRow) return;
      departDot(dot, !!waitRow);
    });
    if (waitRow) {
      if (waitRow.getAttribute("data-cd-wait-row") !== "1") waitRow.setAttribute("data-cd-wait-row", "1");
      const wDot = ensureDot(waitRow);
      if (wDot) trackDot(wDot, "blocked", true);
    }
    if (_bus.pinViewToBottomIfAtBottom) _bus.pinViewToBottomIfAtBottom(view);
  };

  const liveActiveAtByCid = new Map();
  const LIVE_ENTER_SEL = '[data-testid="planner-response-text"], [data-testid="progress-update-response-text"], [data-testid="ephemeral-tool-status"], [data-testid="tool-group-collapsible"], [data-testid="thought-collapsible"], [data-testid="thinking-collapsible-trigger"], [data-testid="worked-for-collapsible"], [data-testid="progress-updates-collapsible"], [data-testid="artifact-card"]';
  const STREAM_CHUNK_TAGS = new Set(["P", "LI", "H1", "H2", "H3", "H4", "BLOCKQUOTE", "PRE", "TABLE", "HR"]);

  const applyLiveEnter = (el, kind, durMs) => {
    if (!el || el.nodeType !== 1 || el._cdLiveInDone) return;
    el._cdLiveInDone = 1;
    el.setAttribute("data-cd-live-in", kind);
    armTimer(() => {
      if (el.isConnected && el.getAttribute("data-cd-live-in") === kind) {
        el.removeAttribute("data-cd-live-in");
      }
    }, durMs);
  };

  const canAnimateLiveTurn = (node) => {
    if (!node || node.nodeType !== 1 || !node.isConnected) return false;
    const view = node.closest && node.closest('[data-testid="conversation-view"]');
    if (!view) return false;
    if (_bus.isViewReadyForLiveAnims) {
      if (!_bus.isViewReadyForLiveAnims(view)) return false;
    } else {
      if (view.hasAttribute("data-cd-switching") || view.hasAttribute("data-cd-hydrating")) return false;
      const now0 = performance.now();
      if (view._cdSwitchSettledAt && now0 - view._cdSwitchSettledAt < 900) return false;
    }
    if (node.closest && node.closest('[data-turn-content]:not([data-turn-content="latest"])')) return false;
    const now = performance.now();
    const cid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    const hasBusy = !!view.querySelector(
      '[data-testid="input-cancel-button"], [data-testid="send-button-loading"], [data-testid="send-button-pending"]'
    );
    const lastActiveAt = cid ? liveActiveAtByCid.get(cid) || 0 : 0;
    if (!hasBusy && now - lastActiveAt > 1200) return false;
    if (hasBusy && cid) liveActiveAtByCid.set(cid, now);
    return true;
  };

  const onLiveMdChunk = (node) => {
    if (!node || node.nodeType !== 1 || node._cdChunkSeen) return;
    const tag = node.tagName;
    if (!STREAM_CHUNK_TAGS.has(tag) && !(node.classList && (node.classList.contains("md-code-surface") || node.classList.contains("md-table-host")))) {
      return;
    }
    if (node.closest && node.closest('[data-testid="ask-question-entry-readonly"], [data-testid="ask-question-option"], [data-testid="user-message"]')) {
      return;
    }
    if (!canAnimateLiveTurn(node)) return;
    node._cdChunkSeen = 1;
    node.setAttribute("data-cd-chunk-in", "1");
    armTimer(() => {
      if (node.isConnected && node.getAttribute("data-cd-chunk-in") === "1") {
        node.removeAttribute("data-cd-chunk-in");
      }
    }, 240);
  };

  const onLiveTurnNode = (node) => {
    if (!canAnimateLiveTurn(node)) return;
    const targets =
      node.matches && node.matches(LIVE_ENTER_SEL)
        ? [node]
        : node.querySelectorAll
          ? node.querySelectorAll(LIVE_ENTER_SEL)
          : [];
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      if (t._cdLiveInDone) continue;
      const tid = t.getAttribute("data-testid") || "";
      if (tid === "planner-response-text" || tid === "progress-update-response-text") {
        applyLiveEnter(t, "prose", 320);
      } else {
        if (
          t.getAttribute("data-cd-active-step") === "1" ||
          (t.querySelector && t.querySelector(".animate-shimmer-text, [data-cd-shimmer-host], .cd-dot-ind"))
        ) {
          t._cdLiveInDone = 1;
          continue;
        }
        applyLiveEnter(t, "block", 470);
      }
    }
  };

  const sync = () => {
    if (document.hidden) return;
    const now = performance.now();
    let anyInstantLive = false;
    try {
      const views = document.querySelectorAll('[data-testid="conversation-view"]');
      const activeCids = new Set();
      views.forEach((view) => {
        ensureViewNoAnim(view);
        const activeCols = new Set();
        const activeDots = new Set();
        const activeShimmerEls = new Set();
        const activeStatusRows = new Set();
        const mutedShimmerEls = new Set();
        const viewCid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
        const hasComposerBusy = !!view.querySelector(
          '[data-testid="input-cancel-button"], [data-testid="send-button-loading"], [data-testid="send-button-pending"], button[data-tooltip-id="input-send-button-cancel-tooltip"]'
        );
        if (hasComposerBusy && viewCid) liveActiveAtByCid.set(viewCid, now);
        const turnDone = !hasComposerBusy && isLatestTurnCompleted(view);
        const hasApprovalInView = !turnDone && hasLiveApprovalInView(view);
        const shimmerCandidates = turnDone
          ? []
          : view.querySelectorAll(
              '[data-turn-content="latest"] .animate-shimmer-text, :not([data-turn-content]) .animate-shimmer-text'
            );
        const foundShimmers = [];
        const stepShimmers = [];
        const seenHosts = new Set();
        shimmerCandidates.forEach((el) => {
          if (el.closest("[data-cd-instant-loading], .agc-comp-pill")) return;
          if (isInInactiveTurn(el, view)) return;
          const host = el.parentElement;
          if (!host) return;
          if (seenHosts.has(host)) {
            mutedShimmerEls.add(el);
            if (el.getAttribute("data-cd-shimmer-muted") !== "1") el.setAttribute("data-cd-shimmer-muted", "1");
            clearShimmerClone(el);
            return;
          }
          seenHosts.add(host);
          foundShimmers.push(el);
          if (!el.closest('[data-testid="agent-loading"]')) stepShimmers.push(el);
        });
        const waitRow = hasApprovalInView ? findWaitingInputRow(view) : null;
        const primaryShimmer = !waitRow
          ? stepShimmers.length > 0
            ? stepShimmers[stepShimmers.length - 1]
            : foundShimmers.length > 0
              ? foundShimmers[foundShimmers.length - 1]
              : null
          : null;
        view.querySelectorAll('[data-testid="agent-loading"]').forEach((lb) => {
          const superseded = stepShimmers.length > 0 && (!primaryShimmer || !lb.contains(primaryShimmer));
          if (superseded) {
            if (lb.getAttribute("data-cd-loading-superseded") !== "1") lb.setAttribute("data-cd-loading-superseded", "1");
          } else if (lb.hasAttribute("data-cd-loading-superseded")) {
            lb.removeAttribute("data-cd-loading-superseded");
          }
        });
        const liveShimmers = primaryShimmer ? [primaryShimmer] : [];
        if (foundShimmers.length > 0 || waitRow || hasApprovalInView || turnDone || hasLiveNativeStatusNode(view)) {
          retireInstantLoading(view, now);
        }
        for (let i = 0; i < foundShimmers.length; i++) {
          if (foundShimmers[i] !== primaryShimmer) {
            mutedShimmerEls.add(foundShimmers[i]);
            if (foundShimmers[i].getAttribute("data-cd-shimmer-muted") !== "1") {
              foundShimmers[i].setAttribute("data-cd-shimmer-muted", "1");
            }
            snapshotShimmerPhase(foundShimmers[i].querySelector(":scope > .cd-shimmer-clone"), viewCid, now);
            clearShimmerClone(foundShimmers[i]);
          }
        }
        const retiringDots = [];
        view.querySelectorAll(".cd-dot-ind").forEach((dot) => {
          if (dot.closest("[data-cd-instant-loading]")) return;
          const host = dot.parentElement;
          const stillActive =
            (waitRow && host === waitRow) ||
            (primaryShimmer && primaryShimmer.parentElement === host);
          if (!stillActive) retiringDots.push(dot);
        });
        const latestScope = view.querySelector('[data-turn-content="latest"]');
        const turnHasBody = !!(
          latestScope &&
          latestScope.querySelector(
            '[data-testid="step-plan"], [data-testid="tool-group-collapsible"], [data-testid="thought-collapsible"], [data-testid="thinking-collapsible-trigger"], [data-testid="agent-response"], [data-testid="interaction-takeover-card"]'
          )
        );
        const willHaveLiveDot = !!primaryShimmer || !!waitRow;
        for (let i = 0; i < retiringDots.length; i++) {
          departDot(retiringDots[i], willHaveLiveDot);
        }
        for (let i = 0; i < foundShimmers.length; i++) {
          lockShimmerNoAnim(foundShimmers[i]);
        }
        liveShimmers.forEach((el) => {
          activeShimmerEls.add(el);
          if (el.hasAttribute("data-cd-shimmer-muted")) el.removeAttribute("data-cd-shimmer-muted");
          if (el.getAttribute("data-cd-shimmer-host") !== "1") el.setAttribute("data-cd-shimmer-host", "1");
          if (el.parentElement) {
            markCompactStatusRow(el.parentElement);
            if (el.parentElement.getAttribute("data-cd-status-row") === "1") activeStatusRows.add(el.parentElement);
          }
          const rawTxt = readShimmerText(el);
          const isExplicitWaitRow =
            hasApprovalInView && /^(?:Waiting for user|Needs your input|Awaiting approval|等待用户|等待确认)/i.test(rawTxt);
          const activity = classifyActivity(rawTxt, el);
          const stageTag = isExplicitWaitRow ? "blocked" : activity;
          if (el.getAttribute("data-cd-stage") !== stageTag) el.setAttribute("data-cd-stage", stageTag);
          const dot = ensureDot(el.parentElement);
          const displayTxt = formatActiveShimmerText(rawTxt, el.parentElement);
          const isCompact = displayTxt !== rawTxt;
          syncShimmerClone(el, displayTxt, viewCid, now, isCompact);
          enforceSingleShimmerInView(view, el);
          triggerStatusMorph(el, displayTxt, viewCid, now);
          if (dot) {
            activeDots.add(dot);
            trackDot(dot, activity, isExplicitWaitRow);
          }
          const col = el.closest('[data-testid$="-collapsible"], [data-testid="thinking-collapsible-trigger"]');
          if (col) {
            activeCols.add(col);
            if (col.getAttribute("data-cd-active-step") !== "1") col.setAttribute("data-cd-active-step", "1");
            if (col.getAttribute("data-cd-live-in") === "block") col.removeAttribute("data-cd-live-in");
          }
          if (el.parentElement && el.parentElement.getAttribute("data-cd-live-in") === "block") {
            el.parentElement.removeAttribute("data-cd-live-in");
          }
        });
        if (waitRow) {
          if (waitRow.getAttribute("data-cd-wait-row") !== "1") waitRow.setAttribute("data-cd-wait-row", "1");
          const wDot = ensureDot(waitRow);
          if (wDot) {
            activeDots.add(wDot);
            trackDot(wDot, "blocked", true);
          }
        }
        view.querySelectorAll("[data-cd-shimmer-host], [data-cd-shimmer-ready], [data-cd-stage], [data-cd-morph], [data-cd-morph-in]:not(.cd-shimmer-clone), [data-cd-shimmer-muted]").forEach((el) => {
          if (!activeShimmerEls.has(el)) {
            el.removeAttribute("data-cd-shimmer-host");
            el.removeAttribute("data-cd-stage");
            el.removeAttribute("data-cd-morph");
            el.removeAttribute("data-cd-morph-in");
            el._cdMorphKey = "";
            el._cdLastRawTxt = "";
            clearShimmerClone(el);
          }
          if (!mutedShimmerEls.has(el) && el.hasAttribute("data-cd-shimmer-muted")) {
            el.removeAttribute("data-cd-shimmer-muted");
          }
        });
        view.querySelectorAll('[data-cd-wait-row="1"]').forEach((row) => {
          if (row !== waitRow) row.removeAttribute("data-cd-wait-row");
        });
        view.querySelectorAll('[data-cd-active-step="1"]').forEach((col) => {
          if (!activeCols.has(col)) {
            col.removeAttribute("data-cd-active-step");
            if (
              (!_bus.isViewReadyForLiveAnims || _bus.isViewReadyForLiveAnims(view)) &&
              col.closest &&
              col.closest('[data-turn-content="latest"]')
            ) {
              const settleKind = col.querySelector(".cd-dot-ind") ? "settle-children" : "settle";
              col.setAttribute("data-cd-live-in", settleKind);
              armTimer(() => {
                if (col.isConnected && col.getAttribute("data-cd-live-in") === settleKind) {
                  col.removeAttribute("data-cd-live-in");
                }
              }, 430);
            }
          }
        });
        view.querySelectorAll('[data-cd-status-row="1"]').forEach((row) => {
          if (!activeStatusRows.has(row)) row.removeAttribute("data-cd-status-row");
        });

        const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
        if (!vp) return;
        const instantHost = vp.querySelector(":scope > .mx-auto > div > div") || vp.querySelector(":scope > .mx-auto > div") || vp;
        const staleDirect = instantHost !== vp ? vp.querySelector(":scope > [data-cd-instant-loading]") : null;
        if (staleDirect) staleDirect.remove();
        const existing = instantHost.querySelector(":scope > [data-cd-instant-loading]");
        const cid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
        if (!UUID_RE.test(cid)) {
          if (existing) existing.remove();
          return;
        }
        activeCids.add(cid);
        const sideRow = document.querySelector('[data-testid="conversation-row-sidebar"][data-cascade-id="' + cid + '"]');
        const isSwitchingView = view.hasAttribute("data-cd-switching") || view.hasAttribute("data-cd-hydrating");
        const hasSettledIdleComposer =
          !hasComposerBusy &&
          !isSwitchingView &&
          !!view.querySelector('.surface-composer [data-testid="send-button"], .surface-composer [data-testid="voice-start-button"]');
        const allowSideSpinFallback = !turnDone && !hasSettledIdleComposer;
        const hasPendingSend = !!(now < (view._cdSendUntil || 0) && view.querySelector('[data-testid="pending-user-messages"]'));
        const isRunning =
          hasComposerBusy ||
          hasPendingSend ||
          (allowSideSpinFallback && !!(sideRow && sideRow.querySelector('[data-testid="status-loading-spinner"]')));
        const hasNative = !!(
          foundShimmers.length > 0 ||
          !!waitRow ||
          hasApprovalInView ||
          hasLiveNativeStatusNode(view)
        );
        const streaming = isRunning && !hasNative ? isStreamingProse(view, cid, now) : false;
        const viewReadyForInstant = !_bus.isViewReadyForLiveAnims || _bus.isViewReadyForLiveAnims(view);
        const switchHold = (!viewReadyForInstant || view.hasAttribute("data-cd-switching")) && !existing;
        const rawNeed = isRunning && !turnDone && !hasNative && !streaming && !switchHold;
        let gapHold = false;
        if (rawNeed && turnHasBody && !existing) {
          let gapStart = gapHoldByCid.get(cid);
          if (!gapStart) {
            gapStart = now;
            gapHoldByCid.set(cid, gapStart);
          }
          if (now - gapStart < 48) {
            gapHold = true;
            armInstantWatch(56 - Math.floor(now - gapStart));
          }
        } else {
          gapHoldByCid.delete(cid);
        }
        const need = rawNeed && !gapHold;
        if (need) {
          anyInstantLive = true;
          const floorSp = instantHost.querySelector(":scope > .cd-composer-floor");
          if (!existing) {
            const prevLeft = lastLeftByCid.get(cid);
            const isInstantHandover = !!(prevLeft && now - prevLeft.leftAt <= HANDOVER_MS);
            const freshInst = makeInstantEl(cid, now, isInstantHandover);
            if (floorSp) instantHost.insertBefore(freshInst, floorSp);
            else instantHost.appendChild(freshInst);
            const iRow = freshInst.querySelector(".cd-instant-row");
            const iDot = iRow && iRow.querySelector(".cd-dot-ind");
            if (iRow && iDot && _bus.runMetaAttach) _bus.runMetaAttach(iRow, iDot);
          } else {
            touchShimmerClock(cid, now);
            const rmInst = _bus.runMetaState ? _bus.runMetaState(view) : null;
            const instLbl = (rmInst && rmInst.overrideLabel) || readWorkingLabel();
            const instTxtEl = existing.querySelector(".cd-instant-text");
            if (instTxtEl && instTxtEl.textContent !== instLbl) instTxtEl.textContent = instLbl;
            const instShim = existing.querySelector(".animate-shimmer-text");
            if (instShim) syncShimmerClone(instShim, instLbl, cid, now, false);
            if (floorSp) {
              if (existing.nextElementSibling !== floorSp) instantHost.insertBefore(existing, floorSp);
            } else if (existing.nextElementSibling) {
              instantHost.appendChild(existing);
            }
          }
        } else if (existing) {
          const prevDot = existing.querySelector(".cd-dot-ind");
          const prevMeta = prevDot ? markMeta.get(prevDot) : null;
          const snap = snapshotMetaForHandover(prevMeta, now);
          if (snap) lastLeftByCid.set(cid, snap);
          touchShimmerClock(cid, now);
          existing.remove();
        }
        if (turnDone && !need && liveShimmers.length === 0) {
          shimmerClockByCid.delete(cid);
          lastStatusByCid.delete(cid);
        }
        const instDot = need ? instantHost.querySelector(":scope > [data-cd-instant-loading] .cd-dot-ind") : null;
        if (instDot) {
          const rmDot = _bus.runMetaState ? _bus.runMetaState(view) : null;
          const instActivity = rmDot && (rmDot.mode === "stopping" || rmDot.mode === "retrying") ? "default" : "think";
          trackDot(instDot, instActivity, !!(rmDot && rmDot.mode === "blocked"));
        }
      });
      pruneTracked();
      if (anyInstantLive || tracked.size > 0 || gapHoldByCid.size > 0) {
        armInstantWatch(gapHoldByCid.size > 0 ? 56 : tracked.size > 0 ? 280 : 600);
      } else if (instantWatchTimer) {
        window.clearTimeout(instantWatchTimer);
        timers.delete(instantWatchTimer);
        instantWatchTimer = 0;
        instantWatchDue = 0;
      }
      for (const k of streamTrack.keys()) if (!activeCids.has(k)) streamTrack.delete(k);
      for (const k of lastLeftByCid.keys()) if (!activeCids.has(k)) lastLeftByCid.delete(k);
      for (const k of shimmerClockByCid.keys()) if (k !== "__global__" && !activeCids.has(k)) shimmerClockByCid.delete(k);
      for (const k of lastStatusByCid.keys()) if (!activeCids.has(k)) lastStatusByCid.delete(k);
      for (const k of gapHoldByCid.keys()) if (!activeCids.has(k)) gapHoldByCid.delete(k);
      for (const k of liveActiveAtByCid.keys()) if (!activeCids.has(k)) liveActiveAtByCid.delete(k);
    } catch {}
  };

  let queued = false;
  const schedule = () => {
    if (queued || document.hidden) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      sync();
      if (_bus.runMetaKick) _bus.runMetaKick();
    });
  };

  _bus.statusKick = schedule;
  _bus.statusSyncNow = sync;
  _bus.syncShimmerImmediate = syncShimmerImmediate;
  _bus.onApprovalCardMount = onApprovalCardMount;
  _bus.onLiveTurnNode = onLiveTurnNode;
  _bus.onLiveMdChunk = onLiveMdChunk;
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
    document.querySelectorAll(".cd-instant-row .animate-shimmer-text").forEach((el) => {
      syncShimmerClone(el, lbl, "__global__", performance.now());
    });
  });
  _bus.visHandlers.push(sync);
  warmSheets();
  sync();

  onClean(() => {
    _bus.statusSyncNow = null;
    for (const id of timers) window.clearTimeout(id);
    timers.clear();
    document.querySelectorAll("[data-cd-instant-loading]").forEach((el) => el.remove());
    document.querySelectorAll(".cd-shimmer-clone, .cd-shimmer-base, .cd-morph-ghost").forEach((el) => el.remove());
    document.querySelectorAll("[data-cd-shimmer-ready]").forEach((el) => el.removeAttribute("data-cd-shimmer-ready"));
    document.querySelectorAll("[data-cd-shimmer-compact]").forEach((el) => el.removeAttribute("data-cd-shimmer-compact"));
    document.querySelectorAll("[data-cd-morph-in]").forEach((el) => el.removeAttribute("data-cd-morph-in"));
    document.querySelectorAll("[data-cd-loading-superseded]").forEach((el) => el.removeAttribute("data-cd-loading-superseded"));
    document.querySelectorAll(".cd-dot-ind").forEach((el) => el.remove());
    document.querySelectorAll(".cd-dot-host").forEach((el) => el.classList.remove("cd-dot-host"));
    document.querySelectorAll("[data-cd-stage]").forEach((el) => {
      el.removeAttribute("data-cd-stage");
      el.classList.remove("cd-status-label-enter");
    });
    document.querySelectorAll('[data-cd-noanim="1"], [data-cd-view-noanim="1"]').forEach((el) => {
      el.classList.remove("no-animations");
      el.removeAttribute("data-cd-noanim");
      el.removeAttribute("data-cd-view-noanim");
    });
    document.querySelectorAll('[data-cd-active-step="1"]').forEach((el) => el.removeAttribute("data-cd-active-step"));
    document.querySelectorAll('[data-cd-status-row="1"]').forEach((el) => el.removeAttribute("data-cd-status-row"));
    document.querySelectorAll('[data-cd-wait-row="1"]').forEach((el) => el.removeAttribute("data-cd-wait-row"));
    document.querySelectorAll("[data-cd-live-in]").forEach((el) => el.removeAttribute("data-cd-live-in"));
    document.querySelectorAll("[data-cd-chunk-in]").forEach((el) => el.removeAttribute("data-cd-chunk-in"));
    tracked.clear();
    streamTrack.clear();
    lastLeftByCid.clear();
    lastStatusByCid.clear();
    shimmerClockByCid.clear();
    gapHoldByCid.clear();
    liveActiveAtByCid.clear();
    decodedKeys.clear();
    predecoded.length = 0;
    delete window.__cdDots;
  });
})();
(function initRunMeta() {
  const num = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  const tsMs = (ts) => {
    if (!ts) return 0;
    if (typeof ts === "number") return Number.isFinite(ts) ? ts : 0;
    if (ts.seconds != null) {
      const s = Number(ts.seconds);
      const n = Number(ts.nanos || 0);
      return Number.isFinite(s) && s > 0 ? s * 1000 + (Number.isFinite(n) ? Math.round(n / 1e6) : 0) : 0;
    }
    return 0;
  };

  const UNIT_MONTH = 2592000;
  const UNIT_WEEK = 604800;
  const unitFmtCache = new Map();
  const fmtUnit = (val, unit, pad2) => {
    const key = unit + "|" + (pad2 ? "2" : "1");
    let nf = unitFmtCache.get(key);
    if (nf === undefined) {
      try {
        nf = new Intl.NumberFormat("en-US", {
          style: "unit",
          unit,
          unitDisplay: "narrow",
          minimumIntegerDigits: pad2 ? 2 : 1
        });
      } catch {
        nf = null;
      }
      unitFmtCache.set(key, nf);
    }
    const fallback = String(val).padStart(pad2 ? 2 : 1, "0") + (unit === "month" ? "mo" : unit[0]);
    if (!nf) return fallback;
    try {
      const out = nf.format(val);
      if (unit === "month" && out === fmtUnit(val, "minute", false)) return val + "mo";
      return out;
    } catch {
      return fallback;
    }
  };
  const fmtDur = (sec, opts) => {
    const i = Number.isFinite(sec) ? Math.max(0, Math.floor(sec)) : 0;
    const omitSeconds = !!(opts && opts.omitSeconds);
    const padTrailing = !!(opts && opts.padTrailingUnits);
    const parts = [
      [Math.floor(i / UNIT_MONTH), "month"],
      [Math.floor((i % UNIT_MONTH) / UNIT_WEEK), "week"],
      [Math.floor(((i % UNIT_MONTH) % UNIT_WEEK) / 86400), "day"],
      [Math.floor((i % 86400) / 3600), "hour"],
      [Math.floor((i % 3600) / 60), "minute"],
      [i % 60, "second"]
    ];
    const sliced = omitSeconds ? parts.slice(0, -1) : parts;
    const firstPos = sliced.findIndex((p) => p[0] > 0);
    const picked = firstPos === -1 ? sliced.slice(-1) : sliced.slice(firstPos, firstPos + 3);
    let out = "";
    for (let k = 0; k < picked.length; k++) {
      if (k > 0) out += " ";
      const unit = picked[k][1];
      out += fmtUnit(picked[k][0], unit, padTrailing && k > 0 && unit !== "week" && unit !== "day");
    }
    return out;
  };

  const quantizeTok = (n) => {
    const step = n < 999.5 ? 1 : n < 999950 ? 100 : n < 999950000 ? 1e5 : 1e8;
    return Math.round(n / step) * step;
  };
  let nfCompact0 = null;
  let nfCompact1 = null;
  try {
    nfCompact0 = new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
      useGrouping: true,
      minimumFractionDigits: 0
    });
    nfCompact1 = new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
      useGrouping: true,
      minimumFractionDigits: 1
    });
  } catch {}
  const fmtTokNum = (raw) => {
    const q = quantizeTok(Math.max(0, raw));
    if (nfCompact0 && nfCompact1) {
      try {
        const hasCompact = nfCompact0.formatToParts(q).some((p) => p.type === "compact");
        return (hasCompact ? nfCompact1 : nfCompact0).format(q);
      } catch {}
    }
    if (q < 1000) return String(q);
    if (q < 1000000) return (q / 1000).toFixed(1) + "K";
    return (q / 1000000).toFixed(1) + "M";
  };
  const fmtTokLabel = (raw) => {
    const q = quantizeTok(Math.max(0, raw));
    return q === 1 ? "1 token" : fmtTokNum(q) + " tokens";
  };

  const SMOOTH_MAX_WINDOW_MS = 3000;
  const SMOOTH_MIN_WINDOW_MS = 300;
  const SMOOTH_FIRST_RAMP_MS = 1200;
  const SMOOTH_SNAP_AGE_MS = 5000;
  const SMOOTH_TICK_MS = 100;
  const REDUCED_TICK_MS = 1000;
  const CLOCK_SHOW_MIN_SEC = 2;
  const COMPACT_HOOK_MIN_MS = 5000;
  const STALL_STILL_SEC = 30;
  const STALL_COMPLEX_SEC = 60;
  const FINISHED_HOLD_MS = 1500;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const createTokenSmoother = () => {
    let target;
    let from = 0;
    let startAt = 0;
    let dur = 0;
    let lastUpdateAt;
    const valueAt = (now) => {
      if (target === undefined) return 0;
      if (dur <= 0) return target;
      const frac = Math.min(1, Math.max(0, (now - startAt) / dur));
      return Math.floor(from + (target - from) * frac);
    };
    const update = (next, now) => {
      if (next === undefined || next <= 0) {
        target = undefined;
        dur = 0;
        lastUpdateAt = undefined;
        return;
      }
      if (next === target) return;
      if (target === undefined) {
        from = 0;
        startAt = now;
        dur = SMOOTH_FIRST_RAMP_MS;
        target = next;
        lastUpdateAt = now;
        return;
      }
      if (next < target) {
        target = next;
        from = next;
        dur = 0;
        lastUpdateAt = now;
        return;
      }
      const cadence = lastUpdateAt === undefined ? SMOOTH_MAX_WINDOW_MS : now - lastUpdateAt;
      from = valueAt(now);
      startAt = now;
      dur = Math.min(SMOOTH_MAX_WINDOW_MS, Math.max(SMOOTH_MIN_WINDOW_MS, cadence));
      target = next;
      lastUpdateAt = now;
    };
    const snapTo = (next, now) => {
      target = next;
      from = next;
      startAt = now;
      dur = 0;
      lastUpdateAt = now;
    };
    const isRamping = (now) => {
      if (target === undefined || dur <= 0) return false;
      if (now >= startAt + dur) return false;
      return quantizeTok(valueAt(now)) !== quantizeTok(target);
    };
    return { update, snapTo, valueAt, isRamping };
  };

  const estTok = (s) => {
    if (typeof s !== "string" || !s) return 0;
    let a = 0;
    let w = 0;
    for (let i = 0; i < s.length; i++) {
      if (s.charCodeAt(i) < 128) a++;
      else w++;
    }
    return a / 4 + w;
  };
  const estStep = (v) => {
    let t = estTok(v.thinking) + estTok(v.response) + estTok(v.modifiedResponse);
    if (Array.isArray(v.toolCalls)) {
      for (let i = 0; i < v.toolCalls.length; i++) {
        const tc = v.toolCalls[i];
        if (tc) t += estTok(tc.name || "") + estTok(tc.argumentsJson || tc.originalArgumentsJson || tc.arguments || "");
      }
    }
    return t;
  };

  const stepTokCache = new WeakMap();
  const provUnsubs = new Map();
  const sendSeen = new Map();
  const shown = new Map();
  const animShownKeyByCid = new Map();
  const queuedAnchorByKey = new Map();
  const turnAnchorByKey = new Map();
  const blockedPauseByCid = new Map();
  const idleKeyByCid = new Map();
  const taskHoldByCid = new Map();
  const lastStateByCid = new Map();
  let timer = 0;
  let timerDue = 0;

  const isHostVisible = (host) =>
    !!(host && host.isConnected && !host.hidden && !(host.closest && host.closest('[hidden], [style*="display: none"], [style*="display:none"]')));

  const isCidMountedInView = (targetCid) => {
    if (!targetCid) return false;
    const views = document.querySelectorAll('[data-testid="conversation-view"]');
    for (let i = 0; i < views.length; i++) {
      if ((views[i].getAttribute("data-cascade-id") || "").trim().toLowerCase() === targetCid) return true;
    }
    return false;
  };

  const bindProviderLive = (cid, prov) => {
    if (!cid || !prov || typeof prov.onDidChange !== "function") return;
    const prev = provUnsubs.get(cid);
    if (prev && prev.prov === prov) return;
    if (prev && typeof prev.unsub === "function") {
      try {
        prev.unsub();
      } catch {}
    }
    if (provUnsubs.size >= 6) {
      for (const [oldCid, rec] of provUnsubs) {
        if (oldCid !== cid && !isCidMountedInView(oldCid)) {
          provUnsubs.delete(oldCid);
          if (rec && typeof rec.unsub === "function") {
            try {
              rec.unsub();
            } catch {}
          }
          if (provUnsubs.size < 6) break;
        }
      }
    }
    try {
      const sub = prov.onDidChange(() => {
        if (!document.hidden && isCidMountedInView(cid)) kick();
      });
      const unsub = typeof sub === "function" ? sub : sub && typeof sub.dispose === "function" ? () => sub.dispose() : null;
      provUnsubs.set(cid, { prov, unsub });
    } catch {}
  };

  const USER_WAIT_TOOL_RE = /^(?:ask_question|ask_user|request_user|confirm)/i;
  const USER_WAIT_CASE_RE = /askquestion|ask_question|userinteraction|interactiontakeover|permission|approval|waitforuser/i;
  const TASK_STEP_CASE_RE = /subagent|background|invoke_subagent|run_workflow|task/i;
  const stepHasUserWaitToolCall = (s) => {
    const calls = s && s.step && s.step.case === "plannerResponse" && s.step.value && s.step.value.toolCalls;
    if (!Array.isArray(calls)) return false;
    for (let i = 0; i < calls.length; i++) {
      if (calls[i] && USER_WAIT_TOOL_RE.test(calls[i].name || "")) return true;
    }
    return false;
  };
  const isUserWaitStepInSlice = (steps, idx) => {
    const s = steps[idx];
    const sc = (s && s.step && s.step.case) || "";
    if (USER_WAIT_CASE_RE.test(sc)) return true;
    if (sc === "plannerResponse" || sc === "userInput" || sc === "systemMessage") return false;
    for (let p = idx - 1; p >= 0 && idx - p <= 6; p--) {
      const ps = steps[p];
      const pCase = (ps && ps.step && ps.step.case) || "";
      if (pCase === "userInput") return false;
      if (pCase === "plannerResponse") return stepHasUserWaitToolCall(ps);
    }
    return false;
  };
  const isStepRunningStatus = (status) =>
    status === 2 || status === 8 || status === "RUNNING" || status === "GENERATING" || status === "CORTEX_STEP_STATUS_RUNNING" || status === "CORTEX_STEP_STATUS_GENERATING";
  const isStepWaitingStatus = (status) =>
    status === 9 || status === "WAITING" || status === "CORTEX_STEP_STATUS_WAITING";
  const isStepPendingOrActiveStatus = (status) =>
    status === 1 || status === 2 || status === 8 || status === 9 || status === "PENDING" || status === "RUNNING" || status === "GENERATING" || status === "WAITING" || status === "CORTEX_STEP_STATUS_PENDING" || status === "CORTEX_STEP_STATUS_RUNNING" || status === "CORTEX_STEP_STATUS_GENERATING" || status === "CORTEX_STEP_STATUS_WAITING";

  const readTurn = (view, cid, now) => {
    let st = null;
    try {
      const prov = _bus.resolveAgentState ? _bus.resolveAgentState(view.parentElement || document, cid) : null;
      if (prov) bindProviderLive(cid, prov);
      st = prov && typeof prov.getState === "function" ? prov.getState() : null;
    } catch {}
    if (!st || !Array.isArray(st.turns) || !st.turns.length) return null;
    let turn = null;
    for (let ti = st.turns.length - 1; ti >= 0; ti--) {
      if (st.turns[ti]) {
        turn = st.turns[ti];
        break;
      }
    }
    if (!turn) return null;
    const runStatus = st.status;
    const isCanceling = runStatus === 3 || runStatus === "CANCELING" || runStatus === "CASCADE_RUN_STATUS_CANCELING";
    const activeHookName = (st.activeHook && st.activeHook.hookName) || "";
    const hookStartMs = activeHookName === "context_summary" && st.activeHook ? tsMs(st.activeHook.startedAt) : 0;
    const isCompactingHook =
      activeHookName === "context_summary" && hookStartMs > 0 && now - hookStartMs >= COMPACT_HOOK_MIN_MS;

    let startIdx = num(turn.startStepIndex);
    let turnStartMs = num(turn.startTimeMs);
    const steps = st.trajectorySlice && Array.isArray(st.trajectorySlice.stepsInSlice) ? st.trajectorySlice.stepsInSlice : [];
    const lastIdx = steps.length - 1;
    const lastStep = lastIdx >= 0 ? steps[lastIdx] : null;
    const isCompactingCheckpoint = !!(
      lastStep &&
      lastStep.step &&
      lastStep.step.case === "checkpoint" &&
      isStepPendingOrActiveStatus(lastStep.status)
    );
    let firstSliceIdx = -1;
    for (let i = 0; i <= lastIdx; i++) {
      const si0 = steps[i] && steps[i].metadata && steps[i].metadata.sourceTrajectoryStepInfo;
      if (si0 && si0.stepIndex != null) {
        firstSliceIdx = num(si0.stepIndex);
        break;
      }
    }
    for (let i = lastIdx; i >= 0; i--) {
      const s = steps[i];
      if (s && s.step && s.step.case === "userInput") {
        const m = s.metadata;
        const si = m && m.sourceTrajectoryStepInfo;
        const uIdx = si && si.stepIndex != null ? num(si.stepIndex) : -1;
        if (uIdx > startIdx) {
          startIdx = uIdx;
          const uMs = tsMs(m && m.createdAt);
          if (uMs > 0) turnStartMs = uMs;
        }
        break;
      }
    }
    let tok = 0;
    let prevEndMs = 0;
    let prevScan = 0;
    let runningSubagents = 0;
    let hasWaitingStep = false;
    let hasActiveToolStep = false;
    const execSteps = [];
    for (let i = lastIdx; i >= 0; i--) {
      const s = steps[i];
      const m = s && s.metadata;
      const si = m && m.sourceTrajectoryStepInfo;
      const idx = si && si.stepIndex != null ? num(si.stepIndex) : -1;
      if (idx >= 0 && idx < startIdx) {
        const endT = tsMs(m && (m.completedAt || m.startedAt || m.createdAt));
        if (endT > prevEndMs) prevEndMs = endT;
        if (prevEndMs > 0 || ++prevScan >= 6) break;
        continue;
      }
      if (m && m.modelUsage) {
        tok += num(m.modelUsage.outputTokens);
      } else if (s && s.step && s.step.case === "plannerResponse" && s.step.value) {
        if (i < lastIdx && stepTokCache.has(s)) {
          tok += stepTokCache.get(s);
        } else {
          const est = estStep(s.step.value);
          if (i < lastIdx) stepTokCache.set(s, est);
          tok += est;
        }
      }
      const sc = s && s.step ? s.step.case : "";
      if (isStepWaitingStatus(s && s.status)) hasWaitingStep = true;
      if (sc !== "userInput" && sc !== "systemMessage") {
        if (isStepRunningStatus(s && s.status)) {
          if (sc !== "plannerResponse") hasActiveToolStep = true;
          if (TASK_STEP_CASE_RE.test(sc) || (s && s.taskDetails && !s.taskDetails.completedAt)) {
            runningSubagents++;
          }
        }
        if (isUserWaitStepInSlice(steps, i)) {
          if (execSteps.length > 0) execSteps[execSteps.length - 1].afterUserWait = true;
          continue;
        }
        const cMs = tsMs(m && m.createdAt);
        if (cMs > 0) {
          const eMs = tsMs((s && s.taskDetails && s.taskDetails.movedToBackgroundAt) || (m && (m.completedAt || m.createdAt)));
          execSteps.push({
            cMs,
            eMs: eMs >= cMs ? eMs : cMs,
            execId: (m && m.executionId) || "",
            afterUserWait: false
          });
          if (stepHasUserWaitToolCall(s) && execSteps.length >= 2) {
            execSteps[execSteps.length - 2].afterUserWait = true;
          }
        }
      }
    }
    const sliceHasTurnStart = firstSliceIdx >= 0 && firstSliceIdx <= startIdx;
    let elapsedMs = -1;
    let latestMs = 0;
    let liveSegStartMs = 0;
    if (isCompactingHook && hookStartMs > 0 && hookStartMs <= now + 5000) {
      liveSegStartMs = hookStartMs;
      latestMs = hookStartMs;
      elapsedMs = Math.max(0, now - hookStartMs);
    } else if (sliceHasTurnStart && execSteps.length > 0) {
      let priorWorkMs = 0;
      let segExecId = "";
      let segStart = 0;
      let segEnd = 0;
      let firstSegStart = 0;
      let segStarted = false;
      for (let k = execSteps.length - 1; k >= 0; k--) {
        const es = execSteps[k];
        const eid = es.execId || segExecId;
        if (!segStarted) {
          segStarted = true;
          segExecId = eid;
          segStart = prevEndMs > 0 && es.cMs < prevEndMs ? prevEndMs : es.cMs;
          firstSegStart = segStart;
          segEnd = Math.max(segStart, es.eMs);
        } else if (!es.afterUserWait && eid === segExecId && es.cMs <= segEnd + 5000) {
          if (es.eMs > segEnd) segEnd = es.eMs;
        } else {
          priorWorkMs += Math.max(0, segEnd - segStart);
          segExecId = eid;
          segStart = es.cMs;
          segEnd = Math.max(segStart, es.eMs);
        }
      }
      if (firstSegStart > 0) {
        const tKey = cid + ":" + startIdx;
        if (turnAnchorByKey.size > 64) turnAnchorByKey.clear();
        turnAnchorByKey.set(tKey, { startMs: firstSegStart });
      }
      liveSegStartMs = segStart;
      latestMs = Math.max(execSteps[0].eMs, execSteps[0].cMs);
      elapsedMs = priorWorkMs + Math.max(0, now - segStart);
    } else if (!sliceHasTurnStart && execSteps.length > 0 && turnAnchorByKey.has(cid + ":" + startIdx)) {
      const savedAnchor = turnAnchorByKey.get(cid + ":" + startIdx);
      let priorWorkMs = 0;
      let segExecId = "";
      let segStart = 0;
      let segEnd = 0;
      let segStarted = false;
      for (let k = execSteps.length - 1; k >= 0; k--) {
        const es = execSteps[k];
        const eid = es.execId || segExecId;
        if (!segStarted) {
          segStarted = true;
          segExecId = eid;
          segStart = savedAnchor && savedAnchor.startMs > 0 && savedAnchor.startMs <= es.cMs ? savedAnchor.startMs : es.cMs;
          segEnd = Math.max(segStart, es.eMs);
        } else if (!es.afterUserWait && eid === segExecId && es.cMs <= segEnd + 5000) {
          if (es.eMs > segEnd) segEnd = es.eMs;
        } else {
          priorWorkMs += Math.max(0, segEnd - segStart);
          segExecId = eid;
          segStart = es.cMs;
          segEnd = Math.max(segStart, es.eMs);
        }
      }
      liveSegStartMs = segStart;
      latestMs = Math.max(execSteps[0].eMs, execSteps[0].cMs);
      elapsedMs = priorWorkMs + Math.max(0, now - segStart);
    } else if (sliceHasTurnStart && prevEndMs > 0 && (!turnStartMs || turnStartMs < prevEndMs - 1000)) {
      const aKey = cid + ":" + startIdx;
      let anchor = queuedAnchorByKey.get(aKey) || 0;
      if (!anchor) {
        if (queuedAnchorByKey.size > 64) queuedAnchorByKey.clear();
        anchor = now - prevEndMs >= 0 && now - prevEndMs < 15000 ? prevEndMs : now;
        queuedAnchorByKey.set(aKey, anchor);
      }
      liveSegStartMs = anchor;
      latestMs = anchor;
      elapsedMs = Math.max(0, now - anchor);
    } else if (turnStartMs > 0 && turnStartMs <= now + 5000) {
      liveSegStartMs = turnStartMs;
      latestMs = execSteps.length > 0 ? Math.max(execSteps[0].eMs, execSteps[0].cMs) : turnStartMs;
      elapsedMs = Math.max(0, now - turnStartMs);
    }
    return {
      elapsedMs,
      rawStartMs: turnStartMs,
      latestMs,
      liveSegStartMs,
      tok: Math.round(tok),
      key: startIdx + ":" + turnStartMs,
      isCanceling,
      isCompactingHook,
      isCompactingCheckpoint,
      runningSubagents,
      hasWaitingStep,
      hasActiveToolStep
    };
  };

  const STOPPING_TEXT_RE = /^(?:Stopping|Canceling|Cancelling|正在停止|正在取消)/i;
  const COMPACTING_TEXT_RE = /^(?:Compacting|Summarizing conversation|正在压缩)/i;
  const RETRYING_TEXT_RE = /(?:Retrying|Trying again|Taking longer than usual|正在重试|重新尝试)/i;
  const PURE_THINK_TEXT_RE = /^(?:Thinking|Working|Still thinking|Working through a complex response|思考中|仍在思考中|正在思考|正在处理复杂回复|正在处理)(?:\s+for\b.*)?[.…\s]*$/i;

  const isPluginUiNode = (n) =>
    !!(
      n &&
      n.nodeType === 1 &&
      (n.hasAttribute("data-ag-plugin-ui") ||
        n.getAttribute("aria-hidden") === "true" ||
        n.hasAttribute("data-slot-out") ||
        (n.classList &&
          (n.classList.contains("cd-dot-ind") ||
            n.classList.contains("cd-run-meta") ||
            n.classList.contains("cd-shimmer-clone") ||
            n.classList.contains("cd-shimmer-base") ||
            n.classList.contains("cd-morph-ghost") ||
            n.classList.contains("cd-instant-text"))))
    );

  const readNativeChildText = (root) => {
    if (!root) return "";
    let out = "";
    for (let n = root.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) {
        out += n.nodeValue || "";
      } else if (n.nodeType === 1 && !isPluginUiNode(n)) {
        out += readNativeChildText(n);
      }
    }
    return out;
  };

  const readHostLabelText = (host) => {
    if (!host) return "";
    if (host.closest && host.closest("[data-cd-instant-loading]")) return "";
    const sh = host.querySelector(":scope > .animate-shimmer-text, :scope > [data-cd-shimmer-host]");
    if (sh) {
      const content = sh.querySelector(".shimmer-text-content");
      if (content && !isPluginUiNode(content)) return readNativeChildText(content).trim();
      return readNativeChildText(sh).trim();
    }
    return readNativeChildText(host).trim();
  };

  const isPureThinkingHost = (host, labelTxt, mode) => {
    if (mode !== "stats") return false;
    if (!host) return true;
    if (host.closest && host.closest("[data-cd-instant-loading]")) return true;
    const tid = host.getAttribute("data-testid") || "";
    if (tid === "thought-collapsible" || tid === "thinking-collapsible-trigger") return true;
    if (tid === "agent-loading" || tid === "tool-group-collapsible" || host.getAttribute("data-cd-status-row") === "1") {
      return !labelTxt || PURE_THINK_TEXT_RE.test(labelTxt);
    }
    return false;
  };

  const resolveTaskBadge = (cid, runningCount, now, isZh) => {
    let rec = taskHoldByCid.get(cid);
    if (runningCount > 0) {
      taskHoldByCid.set(cid, { lastRunning: runningCount, finishedUntil: 0 });
      return isZh
        ? runningCount + " 个任务运行中"
        : runningCount === 1
          ? "1 task running"
          : runningCount + " tasks running";
    }
    if (rec && rec.lastRunning > 0) {
      if (!rec.finishedUntil) rec.finishedUntil = now + FINISHED_HOLD_MS;
      if (now < rec.finishedUntil) {
        const cnt = rec.lastRunning;
        return isZh
          ? cnt + " 个任务已完成"
          : cnt === 1
            ? "1 task finished"
            : cnt + " tasks finished";
      }
      taskHoldByCid.delete(cid);
    }
    return "";
  };

  const resolveViewMeta = (view, cid, now, sampleHost) => {
    const isInstant = !!view.querySelector("[data-cd-instant-loading]");
    if (isInstant && !sendSeen.has(cid)) sendSeen.set(cid, now);
    const turn = readTurn(view, cid, now);
    const sent = sendSeen.get(cid) || 0;
    let elapsedMs = turn ? turn.elapsedMs : -1;
    let rawTok = turn ? turn.tok : 0;
    let key = turn ? turn.key : "";
    let originMs = turn && turn.liveSegStartMs > 0 ? turn.liveSegStartMs : sent || now;
    const idleKey = idleKeyByCid.get(cid) || "";
    const sameIdleTurn = !!(turn && idleKey && turn.key === idleKey && turn.liveSegStartMs < sent - 1500);
    const isStalePreSendTurn = !!(
      sent &&
      (!turn ||
        sameIdleTurn ||
        (turn.latestMs > 0 ? turn.latestMs < sent - 3000 : turn.rawStartMs < sent - 3000))
    );
    if (isStalePreSendTurn) {
      elapsedMs = Math.max(0, now - sent);
      originMs = sent;
      rawTok = 0;
      key = "s:" + sent;
    } else if (sent && !isInstant) {
      sendSeen.delete(cid);
    }
    if (turn && idleKey && turn.key !== idleKey) idleKeyByCid.delete(cid);
    if (elapsedMs < 0) return null;

    const hostLabel = readHostLabelText(sampleHost);
    const isBlockedHold =
      (!!view.querySelector('.cd-dot-ind[data-cd-wm-held="1"]:not([data-cd-dot-stage="depart"])') &&
        !view.querySelector('.cd-dot-ind:not([data-cd-wm-held="1"]):not([data-cd-dot-stage="depart"])')) ||
      !!view.querySelector('[data-cd-wait-row="1"]');
    const isStopping = !!((turn && turn.isCanceling) || STOPPING_TEXT_RE.test(hostLabel));
    const isCompacting = !!(
      !isStopping &&
      ((turn && (turn.isCompactingHook || (!isStalePreSendTurn && turn.isCompactingCheckpoint))) || COMPACTING_TEXT_RE.test(hostLabel))
    );
    const isRetrying = !!(!isStopping && !isCompacting && RETRYING_TEXT_RE.test(hostLabel));

    if (isBlockedHold) {
      let frozen = blockedPauseByCid.get(cid);
      if (!frozen || frozen.key !== key) {
        frozen = { key, frozenElapsedMs: elapsedMs };
        blockedPauseByCid.set(cid, frozen);
      }
      elapsedMs = frozen.frozenElapsedMs;
    } else {
      blockedPauseByCid.delete(cid);
    }

    const mode = isStopping
      ? "stopping"
      : isBlockedHold
        ? "blocked"
        : isCompacting
          ? "compacting"
          : isRetrying
            ? "retrying"
            : "stats";

    let rec = shown.get(cid);
    const sameTurn = !!(rec && rec.key === key);
    if (!sameTurn) {
      rec = {
        key,
        smoother: createTokenSmoother(),
        targetTok: 0,
        dispTok: 0,
        firstPositiveAt: 0
      };
      shown.set(cid, rec);
    }
    const nextTarget = Math.max(rec.targetTok, rawTok);
    const perfNow = performance.now();
    const isReduced = reduceMotion.matches;
    if (nextTarget > 0) {
      if (!rec.firstPositiveAt) {
        const shouldSnapOnMount = isReduced || elapsedMs > SMOOTH_SNAP_AGE_MS;
        rec.firstPositiveAt = perfNow - (shouldSnapOnMount ? SMOOTH_SNAP_AGE_MS + 1 : 0);
        if (shouldSnapOnMount) rec.smoother.snapTo(nextTarget, perfNow);
        else rec.smoother.update(nextTarget, perfNow);
      } else if (nextTarget !== rec.targetTok) {
        if (isReduced) rec.smoother.snapTo(nextTarget, perfNow);
        else rec.smoother.update(nextTarget, perfNow);
      }
      rec.targetTok = nextTarget;
      rec.dispTok = isReduced ? nextTarget : rec.smoother.valueAt(perfNow);
    } else {
      rec.targetTok = 0;
      rec.dispTok = 0;
    }

    const sec = Math.max(0, Math.floor(elapsedMs / 1000));
    const showClock = mode !== "stopping" && mode !== "blocked" && sec >= CLOCK_SHOW_MIN_SEC;
    const showTokens = mode === "stats" && showClock && rec.dispTok > 0;
    const isZh = !!(_bus.getLocale && _bus.getLocale().startsWith("zh"));
    const runningTasks = !isStalePreSendTurn && turn ? turn.runningSubagents : 0;
    const taskBadge = mode === "stats" || mode === "stopping" ? resolveTaskBadge(cid, runningTasks, now, isZh) : "";

    let overrideLabel = "";
    if (mode === "stopping") {
      overrideLabel = isZh ? "正在停止…" : "Stopping…";
    } else if (mode === "compacting") {
      overrideLabel = isZh ? "正在压缩会话…" : "Compacting session…";
    } else if (
      mode === "stats" &&
      nextTarget === 0 &&
      !(!isStalePreSendTurn && turn && turn.hasActiveToolStep) &&
      isPureThinkingHost(sampleHost, hostLabel, mode)
    ) {
      if (sec >= STALL_COMPLEX_SEC) {
        overrideLabel = isZh ? "正在处理复杂回复…" : "Working through a complex response…";
      } else if (sec >= STALL_STILL_SEC) {
        overrideLabel = isZh ? "仍在思考中…" : "Still thinking…";
      }
    }

    const pos = !overrideLabel && isPureThinkingHost(sampleHost, hostLabel, mode) ? "before" : "after";
    const segs = [];
    if (showClock) segs.push(fmtDur(sec));
    if (showTokens) segs.push(fmtTokLabel(rec.dispTok));
    if (taskBadge) segs.push(taskBadge);

    let text = "";
    if (segs.length > 0) {
      const joined = segs.join(" · ");
      text = pos === "before" ? joined + " ·" : "· " + joined;
    }

    const ramping = showTokens && !isReduced && rec.smoother.isRamping(perfNow);
    const hasTaskHold = !!(taskHoldByCid.get(cid) && taskHoldByCid.get(cid).finishedUntil > now);
    const prevState = lastStateByCid.get(cid);
    const labelChanged = (prevState ? prevState.overrideLabel : "") !== overrideLabel;
    const stateObj = {
      mode,
      pos,
      text,
      key,
      sec,
      originMs,
      rawTok: nextTarget,
      dispTok: rec.dispTok,
      quantTok: quantizeTok(rec.dispTok),
      showClock,
      showTokens,
      runningTasks,
      taskBadge,
      overrideLabel,
      ramping,
      hasTaskHold,
      isReduced
    };
    lastStateByCid.set(cid, stateObj);
    if (labelChanged && _bus.statusKick) _bus.statusKick();
    return stateObj;
  };

  const setTextDirect = (el, txt) => {
    const fc = el.firstChild;
    if (fc && fc.nodeType === 3 && fc === el.lastChild) {
      if (fc.nodeValue !== txt) fc.nodeValue = txt;
    } else if (el.textContent !== txt) {
      el.textContent = txt;
    }
  };

  const ensureMeta = (host, dot, cid, res) => {
    let meta = host.querySelector(":scope > .cd-run-meta");
    if (!meta) {
      meta = document.createElement("span");
      meta.className = "cd-run-meta";
      meta.setAttribute("data-ag-plugin-ui", "1");
      meta.setAttribute("data-ag-no-i18n", "1");
      meta.setAttribute("aria-hidden", "true");
      const mView = host.closest && host.closest('[data-testid="conversation-view"]');
      const allowMetaIn = !mView || !_bus.isViewReadyForLiveAnims || _bus.isViewReadyForLiveAnims(mView);
      if (cid && res.key && animShownKeyByCid.get(cid) !== res.key) {
        animShownKeyByCid.set(cid, res.key);
        if (allowMetaIn) meta.setAttribute("data-cd-run-meta-in", "1");
      }
      dot.after(meta);
    } else if (res.pos === "before" && meta.previousElementSibling !== dot) {
      dot.after(meta);
    }
    if (meta.getAttribute("data-cd-meta-pos") !== res.pos) {
      meta.setAttribute("data-cd-meta-pos", res.pos);
    }
    if (host.getAttribute("data-cd-run-meta") !== "1") {
      host.setAttribute("data-cd-run-meta", "1");
      if (_bus.statusKick) _bus.statusKick();
    }
    return meta;
  };

  const hideMetaOnly = (host) => {
    const meta = host.querySelector(":scope > .cd-run-meta");
    if (meta) meta.remove();
    if (host.getAttribute("data-cd-run-meta") !== "1") host.setAttribute("data-cd-run-meta", "1");
  };

  const dropMeta = (host) => {
    const meta = host.querySelector(":scope > .cd-run-meta");
    if (meta) meta.remove();
    if (host.hasAttribute("data-cd-run-meta")) host.removeAttribute("data-cd-run-meta");
  };

  const nextAlignedSecondDelay = (now, originMs) => {
    const rem = (((now - originMs) % 1000) + 1000) % 1000;
    return Math.max(24, Math.ceil(1000 - rem) + 6);
  };

  const armNextTick = (delayMs) => {
    if (document.hidden) return;
    const ms = Math.max(24, Math.round(delayMs));
    const due = Date.now() + ms;
    if (timer) {
      if (due + 8 < timerDue) {
        window.clearTimeout(timer);
        timer = 0;
      } else {
        return;
      }
    }
    timerDue = due;
    timer = window.setTimeout(sync, ms);
  };

  const attachForHost = (host, dot) => {
    if (!host || !dot || document.hidden || !isHostVisible(host)) return;
    const view = host.closest && host.closest('[data-testid="conversation-view"]');
    if (!view) return;
    const cid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    const res = resolveViewMeta(view, cid, Date.now(), host);
    if (!res) return;
    if (!res.text) {
      hideMetaOnly(host);
    } else {
      const meta = ensureMeta(host, dot, cid, res);
      setTextDirect(meta, res.text);
    }
    const nextDelay = res.ramping
      ? res.isReduced
        ? REDUCED_TICK_MS
        : SMOOTH_TICK_MS
      : res.hasTaskHold
        ? 250
        : nextAlignedSecondDelay(Date.now(), res.originMs);
    armNextTick(nextDelay);
  };

  const sync = () => {
    if (timer) {
      window.clearTimeout(timer);
      timer = 0;
      timerDue = 0;
    }
    if (document.hidden) return;
    const now = Date.now();
    const jobs = [];
    let minDelay = Infinity;
    let anyLive = false;
    const views = document.querySelectorAll('[data-testid="conversation-view"]');
    for (let v = 0; v < views.length; v++) {
      const view = views[v];
      const cid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
      const dots = view.querySelectorAll('.cd-dot-ind:not([data-cd-dot-stage="depart"])');
      const live = [];
      for (let i = 0; i < dots.length; i++) {
        const host = dots[i].parentElement;
        if (isHostVisible(host)) live.push([host, dots[i]]);
      }
      const stale = view.querySelectorAll("[data-cd-run-meta]");
      for (let i = 0; i < stale.length; i++) {
        if (!live.some((p) => p[0] === stale[i])) jobs.push(() => dropMeta(stale[i]));
      }
      if (!live.length) {
        const prevShown = shown.get(cid);
        if (prevShown && prevShown.key && prevShown.key.indexOf("s:") !== 0) {
          idleKeyByCid.set(cid, prevShown.key);
        }
        sendSeen.delete(cid);
        blockedPauseByCid.delete(cid);
        taskHoldByCid.delete(cid);
        lastStateByCid.delete(cid);
        continue;
      }
      anyLive = true;
      const sampleHost = live[live.length - 1][0];
      const res = resolveViewMeta(view, cid, now, sampleHost);
      if (!res) continue;
      const delay = res.ramping
        ? res.isReduced
          ? REDUCED_TICK_MS
          : SMOOTH_TICK_MS
        : res.hasTaskHold
          ? 250
          : nextAlignedSecondDelay(now, res.originMs);
      if (delay < minDelay) minDelay = delay;
      for (let i = 0; i < live.length; i++) {
        const [host, dot] = live[i];
        jobs.push(() => {
          if (!res.text) {
            hideMetaOnly(host);
            return;
          }
          const meta = ensureMeta(host, dot, cid, res);
          setTextDirect(meta, res.text);
        });
      }
    }
    for (let i = 0; i < jobs.length; i++) jobs[i]();
    if (anyLive && Number.isFinite(minDelay)) {
      armNextTick(minDelay);
    }
  };

  let queued = false;
  const kick = () => {
    if (queued || document.hidden) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      sync();
    });
  };

  const getViewRunState = (view) => {
    if (!view) return null;
    const cid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    return cid ? lastStateByCid.get(cid) || null : null;
  };

  window.__cdRunMeta = {
    fmtDur,
    fmtTokNum,
    fmtTokLabel,
    quantizeTok,
    createTokenSmoother,
    stateFor: (cid) => lastStateByCid.get((cid || "").trim().toLowerCase()) || null,
    states: () => Object.fromEntries(lastStateByCid.entries())
  };

  _bus.runMetaKick = kick;
  _bus.runMetaAttach = attachForHost;
  _bus.runMetaState = getViewRunState;
  _bus.cascadeHandlers.push(kick);
  _bus.visHandlers.push(kick);
  _bus.langHandlers.push(kick);
  kick();
  const bootTimer = window.setTimeout(kick, 600);

  onClean(() => {
    window.clearTimeout(bootTimer);
    if (timer) window.clearTimeout(timer);
    timer = 0;
    timerDue = 0;
    for (const rec of provUnsubs.values()) {
      if (rec && typeof rec.unsub === "function") {
        try {
          rec.unsub();
        } catch {}
      }
    }
    provUnsubs.clear();
    _bus.runMetaKick = null;
    _bus.runMetaAttach = null;
    _bus.runMetaState = null;
    document.querySelectorAll("[data-cd-run-meta]").forEach(dropMeta);
    sendSeen.clear();
    shown.clear();
    animShownKeyByCid.clear();
    queuedAnchorByKey.clear();
    turnAnchorByKey.clear();
    blockedPauseByCid.clear();
    idleKeyByCid.clear();
    taskHoldByCid.clear();
    lastStateByCid.clear();
    delete window.__cdRunMeta;
  });
})();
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
  let winBlurTimer = 0;
  const clearWinBlurTimer = () => {
    if (winBlurTimer) {
      window.clearTimeout(winBlurTimer);
      winBlurTimer = 0;
    }
  };
  const wakeWinFocus = () => {
    clearWinBlurTimer();
    if (ROOT_EL.hasAttribute("data-cd-win-unfocused")) {
      ROOT_EL.removeAttribute("data-cd-win-unfocused");
    }
  };
  const scheduleWinUnfocused = () => {
    clearWinBlurTimer();
    winBlurTimer = window.setTimeout(() => {
      winBlurTimer = 0;
      if (typeof document.hasFocus === "function" && !document.hasFocus()) {
        if (ROOT_EL.getAttribute("data-cd-win-unfocused") !== "1") {
          ROOT_EL.setAttribute("data-cd-win-unfocused", "1");
        }
      }
    }, 12000);
  };
  ROOT_EL.removeAttribute("data-cd-win-unfocused");
  if (typeof document.hasFocus === "function" && !document.hasFocus()) {
    scheduleWinUnfocused();
  }
  window.addEventListener("focus", wakeWinFocus, { passive: true });
  window.addEventListener("blur", scheduleWinUnfocused, { passive: true });
  document.addEventListener("pointerenter", wakeWinFocus, { passive: true });
  document.addEventListener("pointerdown", wakeWinFocus, { passive: true });

  document.addEventListener("pointerover", onTipPointerOver, { passive: true });
  document.addEventListener("pointerout", onTipPointerOut, { passive: true });
  document.addEventListener("focusin", onTipFocusIn, { passive: true });
  document.addEventListener("focusout", onTipFocusOut, { passive: true });
  window.addEventListener("blur", onTipWinBlur, { passive: true });
  onClean(() => {
    clearWinBlurTimer();
    document.removeEventListener("pointerover", onTipPointerOver);
    document.removeEventListener("pointerout", onTipPointerOut);
    document.removeEventListener("focusin", onTipFocusIn);
    document.removeEventListener("focusout", onTipFocusOut);
    document.removeEventListener("pointerenter", wakeWinFocus);
    document.removeEventListener("pointerdown", wakeWinFocus);
    window.removeEventListener("blur", onTipWinBlur);
    window.removeEventListener("focus", wakeWinFocus);
    window.removeEventListener("blur", scheduleWinUnfocused);
    ROOT_EL.removeAttribute("data-cd-model-tip-off");
    ROOT_EL.removeAttribute("data-cd-win-unfocused");
    document.querySelectorAll("[data-cd-suppress-tip]").forEach((el) => el.removeAttribute("data-cd-suppress-tip"));
  });

  const isStyleAdded = (node) =>
    node.tagName === "STYLE" ||
    node.tagName === "LINK" ||
    (node.firstElementChild !== null && node.getElementsByTagName("style").length > 0);

  const STATUS_HIT_SEL =
    '[data-testid="agent-loading"], [data-testid="ephemeral-tool-status"], [data-testid="status-loading-spinner"], [data-testid="input-cancel-button"], [data-testid="send-button"], [data-testid="send-button-loading"], [data-testid="send-button-pending"], [data-testid="voice-start-button"], [data-testid="cascade-system-message-toolbar"], [data-testid="interaction-takeover-card"], [data-testid="ask-question-option"], [data-testid="ask-question-entry-readonly"], [data-testid="permission-target-editor"], .animate-shimmer-text';
  const STATUS_REM_SEL = STATUS_HIT_SEL + ", .cd-dot-ind, [data-cd-stage], [data-cd-shimmer-host]";

  const classifyTargetZone = (el) => {
    let flags = 0;
    for (let cur = el; cur && cur.nodeType === 1; cur = cur.parentElement) {
      if (cur.hasAttribute("data-ag-plugin-ui") || cur.getAttribute("data-lexical-editor") === "true") return 1;
      const tid = cur.getAttribute("data-testid");
      if (tid === "conversation-list-sidebar") flags |= 2;
      if (tid === "autoscroll-viewport") flags |= 64;
      if (cur.hasAttribute("data-markdown-root")) flags |= 4;
      const cl = cur.classList;
      if (cl) {
        if (cl.contains("settings-modal-container")) flags |= 8;
        if (cl.contains("surface-composer")) flags |= 16;
        if (cl.contains("compact-tooltip")) flags |= 32;
      }
      if ((flags & 16) === 0 && cur.id === "antigravity.agentSidePanelInputBox") flags |= 16;
      if ((flags & 32) === 0 && cur.getAttribute("role") === "tooltip") flags |= 32;
    }
    return flags;
  };

  const markStopBtnEnter = (btn) => {
    if (!btn || btn._cdStopEnterSeen) return;
    btn._cdStopEnterSeen = 1;
    const v = btn.closest && btn.closest('[data-testid="conversation-view"]');
    if (v && _bus.isViewReadyForLiveAnims && _bus.isViewReadyForLiveAnims(v)) {
      btn.setAttribute("data-cd-stop-enter", "1");
      window.setTimeout(() => {
        if (btn.isConnected) btn.removeAttribute("data-cd-stop-enter");
      }, 180);
    }
  };

  const rootObserver = new MutationObserver((records) => {
    let stylesChanged = false;
    let splitChanged = false;
    let cascadeChanged = false;
    let langChanged = false;
    let settingsChanged = false;
    let layoutChanged = false;
    let composerChanged = false;
    let statusChanged = false;
    let railChanged = false;
    let tipChanged = false;
    let sbSpinChanged = false;
    let settlePinChanged = false;
    let needTurnCheck = false;
    let needTagHome = false;
    let dirtyShimmers = null;
    let prevTgt = null;
    let prevZone = 0;
    const markDirtyShimmer = (el) => {
      if (!el) return;
      if (!dirtyShimmers) dirtyShimmers = new Set();
      dirtyShimmers.add(el);
    };

    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      const tgt = r.target;
      if (r.type === "characterData") {
        const cp = tgt && tgt.parentElement;
        if (
          cp &&
          cp.closest &&
          !(cp.classList && cp.classList.contains("cd-shimmer-clone"))
        ) {
          const shHost = cp.closest('[data-cd-shimmer-host="1"], .animate-shimmer-text');
          if (shHost) {
            statusChanged = true;
            markDirtyShimmer(shHost);
          }
        }
        continue;
      }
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
          if (r.type === "childList" || (r.type === "attributes" && (tgt.getAttribute("data-testid") === "status-loading-spinner" || tgt.getAttribute("data-testid") === "status-task-running"))) {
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
            etid === "worked-for-collapsible" ||
            etid === "tool-group-collapsible" ||
            etid === "thought-collapsible" ||
            etid === "thinking-collapsible-trigger" ||
            etid === "subagent-group-collapsible" ||
            etid === "progress-updates-collapsible"
          ) {
            const btnRef = tgt;
            const collapsedNow = btnRef.getAttribute("aria-expanded") === "false";
            queueMicrotask(() => {
              if (_bus.syncExpRailBtn) _bus.syncExpRailBtn(btnRef);
              if (collapsedNow && _bus.onCollapsibleShrink) _bus.onCollapsibleShrink(btnRef, false);
            });
          }
        } else if (attr === "srcdoc" && tgt && tgt.nodeType === 1 && tgt.tagName === "IFRAME") {
          if ((zone & 64) !== 0) settlePinChanged = true;
          if (_bus.evalEmbed) _bus.evalEmbed((tgt.closest && tgt.closest('[data-testid="agent-embed"]')) || tgt.parentElement || tgt);
        } else if (attr === "data-status" && tgt && tgt.nodeType === 1 && tgt.getAttribute("data-testid") === "step-plan-item") {
          layoutChanged = true;
        } else if (attr === "class" && tgt && tgt.nodeType === 1) {
          if (tgt.classList.contains("animate-shimmer-text") || tgt.hasAttribute("data-cd-shimmer-host")) {
            statusChanged = true;
            markDirtyShimmer(tgt);
          }
          if (
            _bus.syncInvalidEmbeds &&
            ((tgt.classList.contains("border-red-500") && tgt.classList.contains("text-red-500")) ||
              tgt.getAttribute("data-testid") === "agent-embed-fallback")
          ) {
            _bus.syncInvalidEmbeds(tgt);
          }
          for (let j = 0; j < _bus.classHandlers.length; j++) _bus.classHandlers[j](tgt);
        }
        continue;
      }

      if (tgt && tgt.tagName === "STYLE") {
        stylesChanged = true;
        continue;
      }
      const inMd = (zone & 4) !== 0;
      const inComp = (zone & 16) !== 0;
      if (!inMd && tgt && tgt.nodeType === 1) {
        if (!settlePinChanged && (zone & 64) !== 0 && (zone & (8 | 16 | 32)) === 0 && (r.addedNodes.length > 0 || r.removedNodes.length > 0)) {
          settlePinChanged = true;
        }
        if (!settingsChanged && (zone & 8)) settingsChanged = true;
        if (!composerChanged && inComp) composerChanged = true;
        if (tgt.hasAttribute("data-autoscroll-overlay-host") && r.addedNodes.length > 0 && _bus.syncOverlayButtons) {
          _bus.syncOverlayButtons(tgt);
        }
        if (!railChanged && tgt.getAttribute("data-testid") === "overview-panel-host") railChanged = true;
        if (!tipChanged && (zone & 32)) tipChanged = true;
        if (_bus.upgradeLargeUserMessagesImmediate && (zone & 64) !== 0 && !inComp) {
          const umContent =
            tgt.getAttribute("data-testid") === "user-message-content"
              ? tgt
              : tgt.closest && tgt.closest('[data-testid="user-message-content"]');
          if (umContent) {
            _bus.upgradeLargeUserMessagesImmediate(umContent);
          } else if (tgt.getAttribute("data-cd-txt-host") === "1" && !tgt.querySelector(":scope > .cd-txt-doc-card")) {
            _bus.upgradeLargeUserMessagesImmediate(tgt);
          }
        }
        if (
          tgt.tagName === "SPAN" &&
          (zone & (8 | 16 | 32)) === 0
        ) {
          const shHost = tgt.closest('[data-cd-shimmer-host="1"], .animate-shimmer-text');
          if (shHost) {
            statusChanged = true;
            markDirtyShimmer(shHost);
          }
        }
      }

      const added = r.addedNodes;
      for (let k = 0; k < added.length; k++) {
        const node = added[k];
        if (node.nodeType !== 1) continue;
        if (node.hasAttribute("data-ag-plugin-ui")) continue;
        if (inComp) {
          if (!stylesChanged && isStyleAdded(node)) stylesChanged = true;
          const ctid = node.getAttribute("data-testid") || "";
          if (ctid === "input-cancel-button") {
            markStopBtnEnter(node);
            statusChanged = true;
            railChanged = true;
            layoutChanged = true;
          } else if (ctid === "send-button-loading" || ctid === "send-button-pending") {
            statusChanged = true;
            railChanged = true;
          } else if (ctid === "permissions-selector-trigger" || ctid === "context-usage-indicator") {
            layoutChanged = true;
          } else if (node.firstElementChild) {
            const subStop = node.querySelector('[data-testid="input-cancel-button"]');
            if (subStop) {
              markStopBtnEnter(subStop);
              statusChanged = true;
              railChanged = true;
              layoutChanged = true;
            } else if (node.querySelector('[data-testid="send-button-loading"], [data-testid="send-button-pending"]')) {
              statusChanged = true;
              railChanged = true;
            }
            if (!layoutChanged && node.querySelector('[data-testid="permissions-selector-trigger"], [data-testid="context-usage-indicator"]')) {
              layoutChanged = true;
            }
          }
          continue;
        }
        if (!stylesChanged && isStyleAdded(node)) stylesChanged = true;
        if (node.classList && (node.classList.contains("md-code-surface") || node.tagName === "PRE")) {
          _bus.tagCodeHosts && _bus.tagCodeHosts(node);
        } else if (node.firstElementChild && node.getElementsByTagName("pre").length > 0) {
          _bus.tagCodeHosts && _bus.tagCodeHosts(node);
        }
        if (node.tagName === "IMG" || (node.firstElementChild && node.getElementsByTagName("img").length > 0)) {
          _bus.markAsyncImages && _bus.markAsyncImages(node);
        }
        if (node.tagName === "CODE" || (node.firstElementChild && node.getElementsByTagName("code").length > 0)) {
          _bus.sanitizeCurrencyCodes && _bus.sanitizeCurrencyCodes(node);
        }
        if (_bus.evalEmbed) {
          const mdTid = node.getAttribute("data-testid") || "";
          if (mdTid === "agent-embed" || mdTid === "agent-embed-iframe" || mdTid === "artifact-dynamic-ui-iframe") {
            _bus.evalEmbed(mdTid === "agent-embed" ? node : (node.closest && node.closest('[data-testid="agent-embed"]')) || node.parentElement || node);
          } else if (node.tagName === "IFRAME" || (node.firstElementChild && (node.getElementsByTagName("iframe").length > 0 || node.querySelector('[data-testid="agent-embed"]')))) {
            const emb = node.closest ? node.closest('[data-testid="agent-embed"]') : null;
            if (emb) _bus.evalEmbed(emb);
            else if (node.querySelectorAll) {
              const embs = node.querySelectorAll('[data-testid="agent-embed"]');
              for (let e = 0; e < embs.length; e++) _bus.evalEmbed(embs[e]);
            }
          }
        }
        if (_bus.syncPendingTailRoomHold) {
          if (
            (node.classList && node.classList.contains("md-block-card") && !node.hasAttribute("data-testid")) ||
            (node.firstElementChild && node.getElementsByClassName("md-block-card").length > 0 && node.querySelector('div.md-block-card[style*="height: 200px"]:not([data-testid])'))
          ) {
            const phView = node.closest && node.closest('[data-testid="conversation-view"]');
            if (phView) _bus.syncPendingTailRoomHold(phView);
          }
        }
        if (_bus.syncInvalidEmbeds) {
          if (
            (node.classList && node.classList.contains("border-red-500") && node.classList.contains("text-red-500")) ||
            node.getAttribute("data-testid") === "agent-embed-fallback"
          ) {
            _bus.syncInvalidEmbeds(node);
          } else if (
            node.firstElementChild &&
            ((node.getElementsByClassName("border-red-500").length > 0 && node.querySelector("div.border-red-500.text-red-500")) ||
              node.querySelector('[data-testid="agent-embed-fallback"]'))
          ) {
            _bus.syncInvalidEmbeds(node);
          }
        }
        if (inMd) {
          if ((zone & 64) !== 0 && _bus.onLiveMdChunk) _bus.onLiveMdChunk(node);
          continue;
        }
        const inVp = (zone & 64) !== 0;
        if (node.classList) {
          if (!inVp && !settingsChanged && node.classList.contains("settings-modal-container")) settingsChanged = true;
          if (!layoutChanged && (node.classList.contains("surface-composer") || node.classList.contains("surface-composer-card") || node.classList.contains("agy-composer-footer"))) layoutChanged = true;
          if (node.classList.contains("animate-shimmer-text")) {
            statusChanged = true;
            markDirtyShimmer(node);
          }
          if (!inVp && !tipChanged && node.classList.contains("compact-tooltip")) tipChanged = true;
        }
        const role = inVp ? "" : (node.getAttribute("role") || "");
        if (!inVp && !tipChanged && (role === "tooltip" || ((role === "presentation" || node.parentElement === document.body) && node.firstElementChild && node.querySelector('[role="tooltip"], .compact-tooltip')))) {
          tipChanged = true;
        }
        if (node.hasAttribute("data-quotable-root")) layoutChanged = true;
        const tid = node.getAttribute("data-testid") || "";
        if (tid === "media-modal" || tid === "media-modal-image" || tid === "media-modal-stage" || tid === "media-modal-title") {
          _bus.syncMediaModalGallery && _bus.syncMediaModalGallery();
        }
        if (tid === "pointer-drag-shield") continue;
        if (
          node.hasAttribute("data-hover-card-popup") ||
          tid === "sidebar-agent-hover-card" ||
          tid === "sidebar-agent-hover-card-title" ||
          tid === "coordinator-hover-card-title" ||
          tid === "context-provider-hover-card-title" ||
          tid === "ask-question-option-hover-card" ||
          tid === "interaction-takeover-card" ||
          tid === "battle-winner-survey" ||
          tid === "ask-question-header-text" ||
          tid === "ask-question-option" ||
          tid === "ask-question-entry-readonly" ||
          tid === "ask-question-writein" ||
          tid === "interaction-continue-button"
        ) {
          _bus.tagPortalCards && _bus.tagPortalCards(node);
          if (tid === "interaction-takeover-card" || tid === "ask-question-option" || tid === "ask-question-header-text") {
            _bus.onApprovalCardMount && _bus.onApprovalCardMount(node);
          }
        } else if (
          node.firstElementChild &&
          node.querySelector(
            inVp
              ? '[data-testid="interaction-takeover-card"], [data-testid="battle-winner-survey"], [data-testid="ask-question-header-text"], [data-testid="ask-question-option"], [data-testid="ask-question-entry-readonly"], [data-testid="ask-question-writein"]'
              : '[data-hover-card-popup], [data-testid="sidebar-agent-hover-card"], [data-testid="sidebar-agent-hover-card-title"], [data-testid="coordinator-hover-card-title"], [data-testid="context-provider-hover-card-title"], [data-testid="ask-question-option-hover-card"], [data-testid="interaction-takeover-card"], [data-testid="battle-winner-survey"], [data-testid="ask-question-header-text"], [data-testid="ask-question-option"], [data-testid="ask-question-entry-readonly"], [data-testid="ask-question-writein"]'
          )
        ) {
          _bus.tagPortalCards && _bus.tagPortalCards(node);
          if (node.querySelector('[data-testid="interaction-takeover-card"], [data-testid="ask-question-option"]')) {
            _bus.onApprovalCardMount && _bus.onApprovalCardMount(node);
          }
        }
        if (node.tagName === "FIELDSET" && (zone & (8 | 16 | 32)) === 0) {
          statusChanged = true;
          railChanged = true;
          if (_bus.onCollapsibleShrink) _bus.onCollapsibleShrink(node, true);
        } else if (
          node.firstElementChild &&
          (zone & (8 | 16 | 32)) === 0 &&
          node.getElementsByTagName("fieldset").length > 0
        ) {
          statusChanged = true;
          railChanged = true;
          if (_bus.onCollapsibleShrink) _bus.onCollapsibleShrink(node, true);
        }
        if (tid) {
          if (tid === "user-message" || tid === "user-input-step" || tid === "user-message-bubble" || tid === "user-message-content") {
            _bus.upgradeLargeUserMessagesImmediate && _bus.upgradeLargeUserMessagesImmediate(node);
            layoutChanged = true;
            needTurnCheck = true;
            if (document.body.hasAttribute("data-cd-page")) needTagHome = true;
          } else if (tid === "home-greeting") {
            layoutChanged = true;
            needTagHome = true;
          } else if (tid === "agent-embed" || tid === "agent-embed-iframe" || tid === "artifact-dynamic-ui-iframe") {
            _bus.evalEmbed && _bus.evalEmbed(tid === "agent-embed" ? node : node.parentElement || node);
          } else if (tid === "conversation-view" || tid === "autoscroll-viewport") {
            layoutChanged = true;
            railChanged = true;
            statusChanged = true;
          } else if (tid === "overview-panel-host" || tid === "pane-titlebar-toolbar") {
            railChanged = true;
          } else if (tid === "permissions-selector-trigger" || tid === "context-usage-indicator") {
            layoutChanged = true;
          } else if (tid === "step-plan" || tid === "step-plan-item") {
            layoutChanged = true;
            _bus.syncStepPlans && _bus.syncStepPlans(tid === "step-plan" ? node : node.closest('[data-testid="step-plan"]') || node);
          } else if (
            tid === "input-cancel-button" ||
            tid === "send-button" ||
            tid === "send-button-loading" ||
            tid === "send-button-pending" ||
            tid === "voice-start-button" ||
            tid === "cascade-system-message-toolbar" ||
            tid === "ask-question-entry-readonly" ||
            tid === "agent-loading" ||
            tid === "ephemeral-tool-status" ||
            tid === "status-loading-spinner" ||
            tid === "agent-response"
          ) {
            statusChanged = true;
            railChanged = true;
            if (tid === "input-cancel-button") markStopBtnEnter(node);
            if (tid === "input-cancel-button" || tid === "agent-loading") layoutChanged = true;
            if (tid === "cascade-system-message-toolbar" && _bus.onCollapsibleShrink) {
              _bus.onCollapsibleShrink(node, true);
            }
          }
        }
        if (node.firstElementChild) {
          if (!inVp && _bus.syncMediaModalGallery && node.querySelector('[data-testid="media-modal"], [data-testid="media-modal-image"]')) {
            _bus.syncMediaModalGallery();
          }
          if (!inVp && !settingsChanged && node.querySelector(".settings-modal-container")) settingsChanged = true;
          const nestedUm = node.querySelector('[data-testid="user-message"], [data-testid="user-input-step"], [data-testid="user-message-bubble"], [data-testid="user-message-content"]');
          if (nestedUm) {
            _bus.upgradeLargeUserMessagesImmediate && _bus.upgradeLargeUserMessagesImmediate(node);
            if (!needTurnCheck) {
              layoutChanged = true;
              needTurnCheck = true;
              if (document.body.hasAttribute("data-cd-page")) needTagHome = true;
            }
          }
          if (!inVp && !needTagHome && node.querySelector('[data-testid="home-greeting"]')) {
            layoutChanged = true;
            needTagHome = true;
          }
          if (inVp && _bus.syncStepPlans && node.querySelector('[data-testid="step-plan"]')) {
            const spView = node.closest && node.closest('[data-testid="conversation-view"]');
            if (!(spView && spView.hasAttribute("data-cd-switching"))) {
              _bus.syncStepPlans(node);
            }
          }
          if (!layoutChanged && node.querySelector(inVp ? '[data-quotable-root="true"], [data-testid="step-plan"]' : '[data-testid="conversation-view"], [data-testid="autoscroll-viewport"], [data-quotable-root="true"], .surface-composer-card, [data-testid="permissions-selector-trigger"], [data-testid="context-usage-indicator"], [data-testid="step-plan"], [data-testid="input-cancel-button"]')) {
            layoutChanged = true;
          } else if (_bus.evalEmbed) {
            const embeds = node.querySelectorAll('[data-testid="agent-embed"]');
            for (let e = 0; e < embeds.length; e++) _bus.evalEmbed(embeds[e]);
            if (!embeds.length) {
              const frames = node.querySelectorAll('[data-testid="agent-embed-iframe"]');
              for (let e = 0; e < frames.length; e++) {
                if (frames[e].parentElement) _bus.evalEmbed(frames[e].parentElement);
              }
            }
          }
          if (!inVp && !railChanged && node.querySelector('[data-testid="overview-panel-host"], [data-testid="pane-titlebar-toolbar"], [data-testid="input-cancel-button"]')) railChanged = true;
          if (!statusChanged && node.querySelector(STATUS_HIT_SEL)) statusChanged = true;
          if ((zone & (8 | 16 | 32)) === 0 && node.getElementsByClassName("animate-shimmer-text").length > 0) {
            const addedShimmers = node.getElementsByClassName("animate-shimmer-text");
            for (let s = 0; s < addedShimmers.length; s++) markDirtyShimmer(addedShimmers[s]);
            statusChanged = true;
          }
        }
        if (inVp && _bus.onLiveTurnNode && (node.firstElementChild || tid)) {
          _bus.onLiveTurnNode(node);
        }
        if (node.firstElementChild || tid) {
          _bus.checkPendingResponse && _bus.checkPendingResponse(node);
        }
      }
      if (!inMd && !(statusChanged && layoutChanged && railChanged) && r.removedNodes && r.removedNodes.length > 0) {
        for (let k = 0; k < r.removedNodes.length; k++) {
          const rn = r.removedNodes[k];
          if (rn.nodeType === 1 && !rn.hasAttribute("data-ag-plugin-ui")) {
            const rtid = rn.getAttribute("data-testid") || "";
            if (rtid === "media-modal" || rtid === "media-modal-image" || (rn.firstElementChild && rn.querySelector('[data-testid="media-modal"]'))) {
              _bus.syncMediaModalGallery && _bus.syncMediaModalGallery();
            }
            if (rtid === "pointer-drag-shield") continue;
            if (rtid === "conversation-view" || rtid === "overview-panel-host") {
              statusChanged = true;
              layoutChanged = true;
              railChanged = true;
              splitChanged = true;
              break;
            }
            if (inComp) {
              if (rtid === "input-cancel-button") {
                statusChanged = true;
                layoutChanged = true;
                railChanged = true;
                break;
              }
              if (rtid === "send-button-loading" || rtid === "send-button-pending") {
                statusChanged = true;
                railChanged = true;
                break;
              }
              if (rtid === "permissions-selector-trigger" || rtid === "context-usage-indicator") {
                layoutChanged = true;
              } else if (rn.firstElementChild) {
                if (rn.querySelector('[data-testid="input-cancel-button"]')) {
                  statusChanged = true;
                  layoutChanged = true;
                  railChanged = true;
                  break;
                }
                if (rn.querySelector('[data-testid="send-button-loading"], [data-testid="send-button-pending"]')) {
                  statusChanged = true;
                  railChanged = true;
                  break;
                }
              }
              continue;
            }
            if (
              rtid === "permissions-selector-trigger" ||
              rtid === "context-usage-indicator" ||
              rtid === "home-greeting" ||
              (rn.firstElementChild && rn.querySelector('[data-testid="home-greeting"]'))
            ) {
              layoutChanged = true;
            }
            const directHit =
              rtid === "input-cancel-button" ||
              rtid === "send-button-loading" ||
              rtid === "send-button-pending" ||
              rtid === "interaction-takeover-card" ||
              rtid === "ask-question-option" ||
              rtid === "agent-loading" ||
              rtid === "ephemeral-tool-status" ||
              rtid === "status-loading-spinner" ||
              rn.hasAttribute("data-cd-stage") ||
              rn.hasAttribute("data-cd-shimmer-host") ||
              (rn.classList && (rn.classList.contains("animate-shimmer-text") || rn.classList.contains("cd-dot-ind")));
            const subHit =
              !directHit &&
              rn.firstElementChild &&
              (rn.childElementCount > 40
                ? !!rn.querySelector('[data-testid="conversation-view"], [data-testid="overview-panel-host"]')
                : !!rn.querySelector(STATUS_REM_SEL));
            if (directHit || subHit) {
              statusChanged = true;
              if (rtid === "input-cancel-button" || rtid === "agent-loading" || rn.childElementCount > 40) {
                layoutChanged = true;
              }
              if (rtid === "input-cancel-button" || rn.childElementCount > 40 || (rn.firstElementChild && rn.querySelector('[data-testid="input-cancel-button"], [data-testid="overview-panel-host"], [data-testid="pane-titlebar-toolbar"]'))) {
                railChanged = true;
              }
              break;
            }
          }
        }
      }
    }

    if (needTurnCheck && _bus.turnCheck) _bus.turnCheck();
    if (dirtyShimmers && _bus.syncShimmerImmediate) {
      dirtyShimmers.forEach((sh) => _bus.syncShimmerImmediate(sh));
    }
    if (tipChanged) syncModelTooltip();
    if (sbSpinChanged && _bus.syncSbSpin) _bus.syncSbSpin();
    if (langChanged) for (let i = 0; i < _bus.langHandlers.length; i++) _bus.langHandlers[i]();
    if (splitChanged) for (let i = 0; i < _bus.splitHandlers.length; i++) _bus.splitHandlers[i]();
    if (needTagHome || cascadeChanged || layoutChanged) {
      if (_bus.tagHome) _bus.tagHome();
      if (_bus.tagComposers) _bus.tagComposers();
    } else if (composerChanged) {
      if (_bus.tagComposers) _bus.tagComposers();
    }
    if (cascadeChanged || layoutChanged || statusChanged || settlePinChanged) {
      if (_bus.checkSwitchProgress) _bus.checkSwitchProgress();
    }
    if (cascadeChanged) { for (let i = 0; i < _bus.cascadeHandlers.length; i++) _bus.cascadeHandlers[i](); }
    if (settingsChanged && _bus.settingsKick) _bus.settingsKick();
    if (layoutChanged && _bus.layoutKick) _bus.layoutKick();
    if (railChanged && _bus.railKick) _bus.railKick();
    if (statusChanged && _bus.statusKick) _bus.statusKick();
    if ((statusChanged || cascadeChanged) && !layoutChanged && _bus.syncStepPlans) _bus.syncStepPlans(document);
    if ((statusChanged || layoutChanged || cascadeChanged) && _bus.dividerKick) _bus.dividerKick();
    if (settlePinChanged && _bus.pinSettlingViews) _bus.pinSettlingViews();
    if (stylesChanged) for (let i = 0; i < _bus.styleHandlers.length; i++) _bus.styleHandlers[i]();
  });

  rootObserver.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["data-selected", "data-pane-unfocused", "data-cascade-id", "data-ag-lang", "lang", "class", "aria-describedby", "aria-expanded", "srcdoc", "data-status"]
  });

  _bus.observeShimmerText = (el) => {
    if (!el || el._cdCharObs) return;
    el._cdCharObs = 1;
    try {
      rootObserver.observe(el, { subtree: true, characterData: true });
    } catch {}
  };

  const fallbackTimer = window.setInterval(() => {
    if (document.hidden) return;
    for (let i = 0; i < _bus.slowTicks.length; i++) {
      try {
        _bus.slowTicks[i]();
      } catch {}
    }
  }, 4000);

  (function initNewDivider() {
    const MAX_TRACKED = 60;
    const SWITCH_DEBOUNCE = 300;
    const READ_STAY_MS = 800;
    const HIDDEN_RETURN_MS = 15000;
    const seenMap = new Map();
    let activeCid = "";
    let activeEnteredAt = 0;
    let candidateCid = null;
    let candidateSince = 0;
    let dividerShownCid = "";
    let pendingCheck = null;
    let pendingUnreadCid = "";
    let pendingUnreadAt = 0;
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

    const normChunk = (val, maxLen, out, pendingSpace) => {
      for (let i = 0; i < val.length; i++) {
        if (isWsCode(val.charCodeAt(i))) {
          if (out.length > 0) pendingSpace = true;
        } else {
          if (pendingSpace) {
            out += " ";
            pendingSpace = false;
            if (out.length >= maxLen) return [out, pendingSpace, true];
          }
          out += val[i];
          if (out.length >= maxLen) return [out, pendingSpace, true];
        }
      }
      return [out, pendingSpace, false];
    };

    const headNormText = (root, maxLen) => {
      if (!root) return "";
      const fc = root.firstChild;
      if (!fc) return "";
      if (fc === root.lastChild && fc.nodeType === 3) {
        const v = fc.nodeValue;
        return v ? normChunk(v, maxLen, "", false)[0] : "";
      }
      let out = "";
      let pendingSpace = false;
      if (!root.firstElementChild) {
        for (let n = fc; n; n = n.nextSibling) {
          if (n.nodeType !== 3 || !n.nodeValue) continue;
          const r = normChunk(n.nodeValue, maxLen, out, pendingSpace);
          out = r[0];
          pendingSpace = r[1];
          if (r[2]) return out;
        }
        return out;
      }
      const walker = document.createTreeWalker(root, 4);
      let node;
      while ((node = walker.nextNode())) {
        const val = node.nodeValue;
        if (!val) continue;
        const r = normChunk(val, maxLen, out, pendingSpace);
        out = r[0];
        pendingSpace = r[1];
        if (r[2]) return out;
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

    const NON_PROSE_CHROME_SEL =
      '[data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"], [data-testid="thought-collapsible"], [data-testid="thinking-collapsible-trigger"], [data-testid="subagent-group-collapsible"], [data-testid="progress-updates-collapsible"], [data-testid="step-plan"], [data-testid="agent-loading"], [data-testid="ephemeral-tool-status"]';

    const extractProseText = (el) => {
      if (!el || el.nodeType !== 1 || el.hasAttribute("data-ag-plugin-ui")) return "";
      if (el.querySelector(NON_PROSE_CHROME_SEL)) return "";
      const md = el.querySelector("[data-markdown-root]");
      if (!md) return "";
      return headNormText(md, 48);
    };

    const collectBlocks = (view) => {
      const vp = view && view.querySelector('[data-testid="autoscroll-viewport"]');
      const gap = vp && vp.querySelector('[data-quotable-root="true"] > .gap-y-3');
      if (!gap) return { gap: null, turnCount: 0, lastTurnUmFp: "", items: [], fps: [] };
      const items = [];
      const fps = [];
      let turnCount = 0;
      let lastTurnUmFp = "";
      const kids = gap.children;
      const startIdx = kids.length > 20 ? kids.length - 20 : 0;
      for (let i = startIdx; i < kids.length; i++) {
        const turn = kids[i];
        if (turn.hasAttribute("data-ag-plugin-ui") || turn.tagName === "H1") continue;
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
          const txt = extractProseText(el);
          if (!txt) continue;
          const fp = umFp + "|" + txt;
          items.push({ el, parent: body, turnEl: turn, turnIdx: tIdx, umFp, fp });
          fps.push(fp);
        }
      }
      return { gap, turnCount, lastTurnUmFp, items, fps };
    };

    const toSnap = (col) => ({
      turnCount: col.turnCount,
      lastTurnUmFp: col.lastTurnUmFp,
      lastFp: col.fps.length ? col.fps[col.fps.length - 1] : "",
      tailFps: col.fps.slice(-10)
    });

    const isSameOrPrefixFp = (a, b) => {
      if (!a || !b) return false;
      if (a === b) return true;
      const sepA = a.indexOf("|");
      const sepB = b.indexOf("|");
      if (sepA < 0 || sepB < 0 || a.slice(0, sepA) !== b.slice(0, sepB)) return false;
      const tA = a.slice(sepA + 1);
      const tB = b.slice(sepB + 1);
      const minLen = Math.min(tA.length, tB.length);
      if (minLen < 12) return false;
      return tA.startsWith(tB) || tB.startsWith(tA);
    };

    const snapshotView = (view, allowClearDividerRead) => {
      const cid = getCid(view);
      if (!view || !cid || view.hasAttribute("data-cd-hydrating")) return;
      if (!allowClearDividerRead && dividerShownCid === cid && view.querySelector('[data-cd-new-divider="1"]:not(.cd-new-leaving)')) {
        return;
      }
      const col = collectBlocks(view);
      if (col.items.length > 0 || col.turnCount > 0) remember(cid, toSnap(col));
    };

    let lastPreLeaveCid = "";
    let lastPreLeaveAt = 0;
    const snapshotBeforeLeave = (scopeView) => {
      const view = (scopeView && scopeView.nodeType === 1 ? scopeView : null) || getPrimaryView();
      const cid = getCid(view);
      if (!view || !cid || view.hasAttribute("data-cd-hydrating")) return;
      const now = performance.now();
      if (cid === lastPreLeaveCid && now - lastPreLeaveAt < 400) return;
      lastPreLeaveCid = cid;
      lastPreLeaveAt = now;
      const stayedEnough = activeCid === cid && activeEnteredAt > 0 && now - activeEnteredAt >= READ_STAY_MS;
      const showingDivider = dividerShownCid === cid && !!view.querySelector('[data-cd-new-divider="1"]:not(.cd-new-leaving)');
      if (showingDivider && !stayedEnough) return;
      snapshotView(view, true);
    };

    const captureTargetUnread = (rawCid) => {
      const cid = String(rawCid || "").trim().toLowerCase();
      if (!cid || cid === "conversation") return false;
      const row = document.querySelector(`[data-testid="conversation-row-sidebar"][data-cascade-id="${cid}" i]`);
      const hasDot = !!(row && row.querySelector('[data-testid="status-unread-dot"]'));
      if (hasDot) {
        pendingUnreadCid = cid;
        pendingUnreadAt = performance.now();
      } else if (pendingUnreadCid === cid) {
        pendingUnreadCid = "";
        pendingUnreadAt = 0;
      }
      return hasDot;
    };

    const consumeTargetUnread = (cid, now) => {
      if (pendingUnreadCid === cid && now - pendingUnreadAt < 4000) {
        pendingUnreadCid = "";
        pendingUnreadAt = 0;
        return true;
      }
      const row = cid ? document.querySelector(`[data-testid="conversation-row-sidebar"][data-cascade-id="${cid}" i]`) : null;
      return !!(row && row.querySelector('[data-testid="status-unread-dot"]'));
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
        snapshotView(v, true);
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

    const resolveDividerAnchor = (cur, firstNew, prevSeen, base) => {
      if (!firstNew || !firstNew.el) return null;
      if (
        cur.gap &&
        prevSeen &&
        firstNew.turnEl &&
        prevSeen.turnEl &&
        firstNew.turnEl !== prevSeen.turnEl &&
        firstNew.turnEl.parentElement === cur.gap &&
        (!base || !base.lastTurnUmFp || firstNew.umFp !== base.lastTurnUmFp)
      ) {
        return { parent: cur.gap, beforeEl: firstNew.turnEl };
      }
      let anchor = firstNew.el;
      const stopEl = prevSeen && prevSeen.parent === firstNew.parent ? prevSeen.el : null;
      while (anchor.previousElementSibling) {
        const prev = anchor.previousElementSibling;
        if (prev === stopEl) break;
        if (prev.hasAttribute("data-ag-plugin-ui")) {
          anchor = prev;
          continue;
        }
        if (extractProseText(prev)) break;
        anchor = prev;
      }
      if (anchor.parentElement !== firstNew.parent) return null;
      return { parent: firstNew.parent, beforeEl: anchor };
    };

    const findUnreadTarget = (base, cur, hadNativeUnread) => {
      if (!cur || cur.items.length === 0) return null;
      const lastIdx = cur.items.length - 1;
      const lastItem = cur.items[lastIdx];
      if (!base) {
        if (!hadNativeUnread) return null;
        if (cur.items.length < 2 && cur.turnCount < 2) return null;
        const prevItem = lastIdx > 0 ? cur.items[lastIdx - 1] : null;
        return resolveDividerAnchor(cur, lastItem, prevItem, null);
      }
      if (!base.tailFps || base.tailFps.length === 0) {
        if (base.turnCount > 0 && cur.turnCount >= base.turnCount) {
          return resolveDividerAnchor(cur, cur.items[0], null, base);
        }
        return null;
      }
      for (let t = 0; t < base.tailFps.length; t++) {
        if (base.tailFps[t] === lastItem.fp) return null;
      }
      if (!hadNativeUnread && isSameOrPrefixFp(base.lastFp, lastItem.fp)) return null;
      let matchIdx = -1;
      for (let i = lastIdx - 1; i >= 0; i--) {
        const curFp = cur.items[i].fp;
        for (let t = base.tailFps.length - 1; t >= 0; t--) {
          if (curFp === base.tailFps[t] || (t === base.tailFps.length - 1 && isSameOrPrefixFp(base.tailFps[t], curFp))) {
            matchIdx = i;
            break;
          }
        }
        if (matchIdx !== -1) break;
      }
      if (matchIdx !== -1) {
        const firstNew = cur.items[matchIdx + 1];
        const prevSeen = cur.items[matchIdx];
        if (matchIdx + 1 === lastIdx && !hadNativeUnread && isSameOrPrefixFp(base.lastFp, firstNew.fp)) return null;
        return resolveDividerAnchor(cur, firstNew, prevSeen, base);
      }
      if (hadNativeUnread || (base.lastTurnUmFp && cur.lastTurnUmFp && cur.lastTurnUmFp !== base.lastTurnUmFp)) {
        let firstInLatest = lastItem;
        let prevBeforeLatest = null;
        for (let i = lastIdx; i >= 0; i--) {
          if (cur.items[i].turnIdx === lastItem.turnIdx) {
            firstInLatest = cur.items[i];
          } else {
            prevBeforeLatest = cur.items[i];
            break;
          }
        }
        return resolveDividerAnchor(cur, firstInLatest, prevBeforeLatest, base);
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
        if (!v || getCid(v) !== cidSnapshot || v.hasAttribute("data-cd-hydrating")) return;
        const col = collectBlocks(v);
        if (col.items.length > 0 || col.turnCount > 0) remember(cidSnapshot, toSnap(col));
      }, 280);
    };

    const armPendingForCid = (cid, now) => {
      const hadNativeUnread = consumeTargetUnread(cid, now);
      const base = seenMap.has(cid) ? seenMap.get(cid) : null;
      if (!base && !hadNativeUnread) return null;
      return { cid, base, hadNativeUnread, deadline: now + 1400 };
    };

    const syncDividerNow = (view) => {
      if (!view || !view.isConnected || document.hidden) return false;
      const cid = getCid(view);
      if (!cid) return false;
      const now = performance.now();
      if (cid !== activeCid) {
        clearActiveSnapTimer();
        removeAllDividers(view, false);
        dividerShownCid = "";
        activeCid = cid;
        activeEnteredAt = now;
        candidateCid = null;
        pendingCheck = armPendingForCid(cid, now);
      }
      if (!pendingCheck || pendingCheck.cid !== cid) return false;
      const col = collectBlocks(view);
      if (col.items.length === 0 && col.turnCount === 0) return false;
      const target = now <= pendingCheck.deadline ? findUnreadTarget(pendingCheck.base, col, pendingCheck.hadNativeUnread) : null;
      if (target && target.beforeEl && target.beforeEl.parentElement === target.parent) {
        removeAllDividers(view, false);
        target.parent.insertBefore(makeDivider(), target.beforeEl);
        dividerShownCid = cid;
        pendingCheck = null;
        return true;
      }
      pendingCheck = null;
      remember(cid, toSnap(col));
      return false;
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
        pendingCheck = cid ? armPendingForCid(cid, now) : null;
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
        if (col.items.length === 0 && col.turnCount === 0 && now < pendingCheck.deadline) {
          scheduleRecheck(60);
          return;
        }
        const target = now <= pendingCheck.deadline ? findUnreadTarget(pendingCheck.base, col, pendingCheck.hadNativeUnread) : null;
        if (target && target.beforeEl && target.beforeEl.parentElement === target.parent) {
          removeAllDividers(view, false);
          target.parent.insertBefore(makeDivider(), target.beforeEl);
          dividerShownCid = cid;
          pendingCheck = null;
          return;
        }
        if (col.items.length > 0 || col.turnCount > 0 || now >= pendingCheck.deadline) {
          pendingCheck = null;
          if (col.items.length > 0 || col.turnCount > 0) remember(cid, toSnap(col));
        }
        return;
      }

      if (dividerShownCid !== cid && !view.hasAttribute("data-cd-hydrating")) {
        if (!seenMap.has(cid)) {
          const col = collectBlocks(view);
          if (col.items.length > 0 || col.turnCount > 0) remember(cid, toSnap(col));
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
        snapshotBeforeLeave(view);
        hiddenCid = getCid(view);
        hiddenAt = performance.now();
        return;
      }
      const view = getPrimaryView();
      const cid = getCid(view);
      if (hiddenCid && cid === hiddenCid && performance.now() - hiddenAt >= HIDDEN_RETURN_MS && seenMap.has(cid)) {
        if (!(view && view.querySelector('[data-cd-new-divider="1"]:not(.cd-new-leaving)'))) {
          pendingCheck = { cid, base: seenMap.get(cid), hadNativeUnread: false, deadline: performance.now() + 1800 };
        }
      }
      hiddenCid = "";
      scheduleEval();
    };

    const onPointerDownCapture = (ev) => {
      const t = ev.target;
      if (!t || !t.closest) return;
      const navEl = t.closest('[data-testid="conversation-row-sidebar"], [data-testid="conversation-row-history"], [data-testid="new-conversation-button"], a[href^="/c/"]');
      if (!navEl) return;
      const view = getPrimaryView();
      if (view && view.contains(t)) return;
      const row = t.closest('[data-testid="conversation-row-sidebar"]');
      if (row) {
        const targetCid = (row.getAttribute("data-cascade-id") || "").trim().toLowerCase();
        if (targetCid && targetCid !== getCid(view)) {
          captureTargetUnread(targetCid);
          snapshotBeforeLeave(view);
        }
        return;
      }
      snapshotBeforeLeave(view);
    };

    const onComposerKey = (ev) => {
      if (ev.key !== "Enter" || ev.shiftKey || ev.altKey || ev.ctrlKey || ev.metaKey || ev.isComposing) return;
      const ed = ev.target && ev.target.closest && ev.target.closest('[data-lexical-editor="true"]');
      if (ed && (ed.textContent || "").trim()) clearNewDivider(ed.closest('[data-testid="conversation-view"]') || getPrimaryView(), true);
    };

    const onSendClick = (ev) => {
      const btn = ev.target && ev.target.closest && ev.target.closest('[data-testid="send-button"]:not(:disabled)');
      if (btn) clearNewDivider(btn.closest('[data-testid="conversation-view"]') || getPrimaryView(), true);
      const navTurn =
        ev.target &&
        ev.target.closest &&
        ev.target.closest(
          '[data-testid="conversation-navigator-turn"], [data-testid="conversation-navigator-group-card"] button, [data-testid="conversation-navigator-item"]'
        );
      if (navTurn) {
        const nav = navTurn.closest('[data-testid="conversation-navigator"]');
        const view = (nav && nav.closest('[data-testid="conversation-view"]')) || getPrimaryView();
        if (nav && view) {
          const turns = Array.from(nav.querySelectorAll('[data-testid="conversation-navigator-turn"]'));
          const rawTurnAttr = navTurn.getAttribute("data-turn-index");
          const idx = rawTurnAttr !== null ? Number(rawTurnAttr) : turns.indexOf(navTurn);
          const totalTurns = Number(nav.getAttribute("data-turn-count")) || turns.length;
          const startVp = view.querySelector('[data-testid="autoscroll-viewport"]');
          const clickScrollTop = startVp ? startVp.scrollTop : 0;
          const tryFlashLandedTurn = (attempt) => {
            if (!view.isConnected) return;
            const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
            const msgs = view.querySelectorAll('[data-testid="user-message"]');
            if (!msgs.length) return;
            let targetMsg = null;
            if (msgs.length === totalTurns && idx >= 0 && idx < msgs.length) {
              targetMsg = msgs[idx];
            } else if (vp) {
              if (Math.abs(vp.scrollTop - clickScrollTop) <= 12 && attempt < 6) {
                window.setTimeout(() => tryFlashLandedTurn(attempt + 1), 65);
                return;
              }
              const vr = vp.getBoundingClientRect();
              let bestDist = 96;
              for (let i = 0; i < msgs.length; i++) {
                const d = Math.abs(msgs[i].getBoundingClientRect().top - vr.top - 16);
                if (d < bestDist) {
                  bestDist = d;
                  targetMsg = msgs[i];
                }
              }
            }
            if (!targetMsg && attempt < 6) {
              window.setTimeout(() => tryFlashLandedTurn(attempt + 1), 65);
              return;
            }
            const bubble = (targetMsg && targetMsg.querySelector(".agy-user-bubble")) || targetMsg;
            if (bubble) {
              bubble.classList.remove("cd-scroll-flash");
              void bubble.offsetWidth;
              bubble.classList.add("cd-scroll-flash");
              bubble.addEventListener("animationend", () => bubble.classList.remove("cd-scroll-flash"), { once: true });
            }
          };
          requestAnimationFrame(() => tryFlashLandedTurn(0));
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
    _bus.syncNewDividerImmediate = syncDividerNow;
    _bus.snapshotNewDividerBeforeLeave = snapshotBeforeLeave;
    _bus.captureTargetUnread = captureTargetUnread;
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
      _bus.syncNewDividerImmediate = null;
      _bus.snapshotNewDividerBeforeLeave = null;
      _bus.captureTargetUnread = null;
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
