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

