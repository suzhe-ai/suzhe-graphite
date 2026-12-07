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
