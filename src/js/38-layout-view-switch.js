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
    if (view.isConnected) {
      recordLatestTurnCardHeight(view);
      syncEmbedLifecycleForView(view);
    }
  };

  const COLD_SETTLE_STABLE_MS = 24;
  const COLD_SETTLE_CAP_MS = 120;
  const COLD_EMBED_CAP_MS = 220;
  const COLD_OLDER_FILL_CAP_MS = 220;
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
      syncLatestTurnCardHold(view);
      syncStepPlans(view);
      cancelSwitchBounceAnims(view);
    } else {
      recordLatestTurnCardHeight(view);
    }
    if (vp && !view._cdNavDetached && !view._cdRestoreMode) {
      vp._cdLastDomShiftAt = performance.now();
      handOverNativeAutoScrollToBottom(view, vp);
      syncOlderUnderfillPad(view, vp);
      const content = getScrollContentEl(vp);
      const meta = content ? contentState.get(content) : null;
      pinBottomExact(vp, content, meta, false);
      schedulePrePaintRepin(view, vp);
    }
    return vp;
  };

  const isSwitchFastReady = (view, curCid, vp) => {
    if (view && view._cdRestoreMode) return true;
    if (!curCid || !isCascadeWarmInPool(curCid)) return false;
    if (view.querySelector('[data-testid="hidden-slice-loading"]')) return false;
    if (vp && !view._cdNavDetached && hasOlderMessagesAvailable(view)) {
      const vpH = vp.clientHeight || 0;
      if (vpH > 120) {
        const nowNat = performance.now();
        const useCachedNat =
          view._cdLastNaturalAt > 0 &&
          nowNat - view._cdLastNaturalAt < 24 &&
          typeof view._cdLastNaturalH === "number";
        const natH = useCachedNat ? view._cdLastNaturalH : measureVpNaturalContentH(view, vp);
        if (natH <= vpH + 80) return false;
      }
    }
    const latestTurn = view.querySelector('[data-turn-content="latest"]');
    if (latestTurn) {
      if (latestTurn.querySelector(EMBED_LOADING_PLACEHOLDER_SEL)) {
        const hasReadyTail = !!latestTurn.querySelector('.cd-turn-tail-embed[data-cd-embed-ready="1"]:not([data-cd-embed-hidden="1"])');
        if (!hasReadyTail) return false;
      }
      const imgs = latestTurn.querySelectorAll("img");
      for (let i = 0; i < imgs.length; i++) {
        const im = imgs[i];
        if (!im.complete && !im.hasAttribute("data-cd-img-hold") && !im.getAttribute("height") && !(im.offsetHeight > 0)) {
          return false;
        }
      }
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
    if (view._cdNavDetached || view._cdRestoreMode) {
      finishViewSwitch(view);
      return;
    }
    view._cdSwitchingUntil = now + 260;
    view._cdSettleGuardUntil = now + 2200;
    view._cdOpenAnchorUntil = now + 3500;
    settlingViews.add(view);
    if (vp) schedulePrePaintRepin(view, vp);
    view._cdSwitchEndTimer = window.setTimeout(() => {
      view._cdSwitchEndTimer = 0;
      if (!view.isConnected) return;
      if (view.hasAttribute("data-cd-switching")) view.removeAttribute("data-cd-switching");
      setViewHydrating(view, false);
      view._cdSwitchingUntil = 0;
      view._cdSwitchSettled = false;
      recordLatestTurnCardHeight(view);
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
    const curCid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    const targetMatched = !normTarget || curCid === normTarget;
    const leaveAlreadyDone = !!(
      pendingSw &&
      pendingSw.leavePrepared &&
      now - pendingSw.at < 120 &&
      (!pendingSw.cid || !normTarget || pendingSw.cid === normTarget)
    );
    if (curCid && normTarget && curCid !== normTarget && !leaveAlreadyDone) {
      snapshotLeaveScrollState(view);
      if (_bus.snapshotNewDividerBeforeLeave) _bus.snapshotNewDividerBeforeLeave(view);
      if (_bus.captureTargetUnread) _bus.captureTargetUnread(normTarget);
      parkTailEmbeds(view);
    }
    const restoreMid = isTargetRestoreMidScroll(normTarget || curCid);
    view._cdNavDetached = restoreMid;
    view._cdRestoreMode = restoreMid;
    view._cdNavGuardUntil = restoreMid ? now + 2200 : 0;
    view._cdOpenAnchorUntil = 0;
    const prevVp = view.querySelector('[data-testid="autoscroll-viewport"]');
    if (prevVp) {
      prevVp._cdLastUserInputAt = 0;
      prevVp._cdLastUpIntentAt = 0;
      resetVpScrollGuard(prevVp);
      syncVpPinned(prevVp, !restoreMid);
    }
    view._cdSwitchedAt = now;
    view._cdAnimCid = normTarget || curCid;
    view._cdCidEnteredAt = now;
    view._cdSwitchPressAt = pressAt;
    view._cdSwitchSettled = false;
    view._cdSwitchingUntil = now + 1800;
    view._cdSettleGuardUntil = restoreMid ? 0 : now + 2200;
    view._cdSwitchTargetCid = normTarget;
    view._cdBodySeenAt = 0;
    view._cdStableSince = 0;
    view._cdLastSettleH = -1;
    view._cdColdGated = false;
    view._cdPreparedCid = "";
    view._cdPostSwitchCid = "";
    if (!restoreMid) settlingViews.add(view);
    if (view.getAttribute("data-cd-switching") !== "1") view.setAttribute("data-cd-switching", "1");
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
