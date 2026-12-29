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
    snapshotLeaveScrollState: null,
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

