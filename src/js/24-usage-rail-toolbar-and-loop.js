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
  _bus.slowTicks.push(() => { wrapRender(); tick(); });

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

