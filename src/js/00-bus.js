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
  _syncWinControls();
  _bus.slowTicks.push(_syncWinControls);
  onClean(() => {
    _rootEl.removeAttribute("data-cd-os");
    _rootEl.removeAttribute("data-cd-win-controls");
  });

