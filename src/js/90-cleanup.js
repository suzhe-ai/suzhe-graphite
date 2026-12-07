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
