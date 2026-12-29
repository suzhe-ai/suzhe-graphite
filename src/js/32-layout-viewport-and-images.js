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
  const recordVpScrollWrite = (vp, view, now, isMonotonicGrow) => {
    if (!vp) return false;
    const ts = now || performance.now();
    if (ts < (vp._cdScrollCooldownUntil || 0)) return false;
    if (!vp._cdWriteWindowAt || ts - vp._cdWriteWindowAt > 500) {
      vp._cdWriteWindowAt = ts;
      vp._cdWriteCount = 1;
      vp._cdMonoWriteCount = isMonotonicGrow ? 1 : 0;
    } else {
      vp._cdWriteCount = (vp._cdWriteCount || 0) + 1;
      if (isMonotonicGrow) vp._cdMonoWriteCount = (vp._cdMonoWriteCount || 0) + 1;
    }
    const nonMono = (vp._cdWriteCount || 0) - (vp._cdMonoWriteCount || 0);
    if (nonMono >= 6 || (vp._cdWriteCount || 0) >= 18) {
      tripVpScrollCooldown(vp, view, ts);
      return false;
    }
    return true;
  };
  const findAutoScrollHandle = (viewOrVp) => {
    if (!viewOrVp || !viewOrVp.isConnected) return null;
    const vp =
      viewOrVp.getAttribute && viewOrVp.getAttribute("data-testid") === "autoscroll-viewport"
        ? viewOrVp
        : viewOrVp.querySelector && viewOrVp.querySelector('[data-testid="autoscroll-viewport"]');
    if (!vp || !vp.isConnected) return null;
    const cached = vp._cdAsHandle;
    if (cached && typeof cached.forceScrollToBottom === "function" && (!cached.viewportRef || cached.viewportRef.current === vp)) {
      return cached;
    }
    const fk = Object.keys(vp).find((k) => k.startsWith("__reactFiber$"));
    let cur = fk ? vp[fk] : null;
    for (let i = 0; cur && i < 12; i++, cur = cur.return) {
      const refObj = cur.ref;
      const curVal = refObj && typeof refObj === "object" ? refObj.current : null;
      if (
        curVal &&
        typeof curVal === "object" &&
        typeof curVal.forceScrollToBottom === "function" &&
        (!curVal.viewportRef || curVal.viewportRef.current === vp)
      ) {
        vp._cdAsHandle = curVal;
        return curVal;
      }
      const pRef = cur.memoizedProps && cur.memoizedProps.autoScrollRef && cur.memoizedProps.autoScrollRef.current;
      if (
        pRef &&
        typeof pRef === "object" &&
        typeof pRef.forceScrollToBottom === "function" &&
        (!pRef.viewportRef || pRef.viewportRef.current === vp)
      ) {
        vp._cdAsHandle = pRef;
        return pRef;
      }
    }
    return null;
  };
  const handOverNativeAutoScrollToBottom = (view, vp) => {
    if (!view || !vp || !vp.isConnected || view._cdNavDetached || view._cdRestoreMode) return false;
    const handle = findAutoScrollHandle(vp);
    if (!handle) return false;
    const now = performance.now();
    vp._cdLastOwnWriteAt = now;
    vp._cdNativeHandedOverAt = now;
    try {
      handle.forceScrollToBottom();
    } catch {
      return false;
    }
    vp._cdLastOwnWriteAt = performance.now();
    vp._cdLastScrollTop = vp.scrollTop;
    vp._cdLastWriteSh = vp.scrollHeight;
    return true;
  };
  const leaveScrollIntentByCid = new Map();
  const LEAVE_SCROLL_INTENT_MAX = 120;
  const snapshotLeaveScrollState = (viewArg) => {
    const view =
      (viewArg && viewArg.isConnected && viewArg) ||
      (typeof getActiveSwitchView === "function" ? getActiveSwitchView() : document.querySelector('[data-testid="conversation-view"]'));
    if (!view || !view.isConnected) return;
    if (view.hasAttribute("data-cd-switching") || view.hasAttribute("data-cd-hydrating")) return;
    const cid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    if (!cid || cid === "conversation") return;
    const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
    if (!vp || !vp.isConnected || vp.clientHeight <= 0) return;
    const maxTop = Math.max(0, vp.scrollHeight - vp.clientHeight);
    const curTop = Math.max(0, vp.scrollTop);
    const dist = Math.max(0, maxTop - curTop);
    const pinned = !view._cdNavDetached && dist <= 64;
    const userDetached = !pinned && (!!view._cdNavDetached || dist > 80);
    if (leaveScrollIntentByCid.has(cid)) leaveScrollIntentByCid.delete(cid);
    leaveScrollIntentByCid.set(cid, {
      pinned,
      userDetached,
      scrollTop: curTop,
      dist,
      at: performance.now()
    });
    if (leaveScrollIntentByCid.size > LEAVE_SCROLL_INTENT_MAX) {
      const oldest = leaveScrollIntentByCid.keys().next().value;
      if (oldest !== undefined) leaveScrollIntentByCid.delete(oldest);
    }
  };
  const isTargetRestoreMidScroll = (rawCid) => {
    const cid = String(rawCid || "").trim().toLowerCase();
    if (!cid || cid === "conversation") return false;
    const rec = leaveScrollIntentByCid.get(cid);
    return !!(rec && rec.userDetached && !rec.pinned && rec.dist > 80);
  };
  const TURN_CARD_H_STORE_KEY = "graphite.turnCardH.v1";
  const turnCardHeightByKey = new Map();
  const TURN_CARD_H_MAX = 120;
  let turnCardHSaveTimer = 0;
  const loadTurnCardHeightCache = () => {
    try {
      const raw = window.localStorage && window.localStorage.getItem(TURN_CARD_H_STORE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      for (let i = 0; i < parsed.length; i++) {
        const e = parsed[i];
        if (Array.isArray(e) && typeof e[0] === "string" && e[0] && typeof e[1] === "number" && e[1] >= 32 && e[1] <= 420) {
          turnCardHeightByKey.set(e[0], Math.round(e[1]));
        }
      }
    } catch {}
  };
  const flushTurnCardHeightCache = () => {
    turnCardHSaveTimer = 0;
    try {
      if (!window.localStorage) return;
      const out = Array.from(turnCardHeightByKey.entries()).slice(-TURN_CARD_H_MAX);
      window.localStorage.setItem(TURN_CARD_H_STORE_KEY, JSON.stringify(out));
    } catch {}
  };
  const saveTurnCardHeightCache = () => {
    if (turnCardHSaveTimer) return;
    turnCardHSaveTimer = window.setTimeout(flushTurnCardHeightCache, 220);
  };
  loadTurnCardHeightCache();
  const getLatestTurnCardKey = (view) => {
    if (!view) return "";
    const cid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    if (!cid || cid === "conversation") return "";
    const latestTurn = view.querySelector('[data-turn-content="latest"]');
    if (!latestTurn) return "";
    const resps = latestTurn.querySelectorAll('[data-testid="agent-response"] [data-markdown-root]');
    let head = "";
    if (resps.length) {
      head = String(resps[resps.length - 1].textContent || "").replace(/\s+/g, " ").trim().slice(0, 40);
    }
    if (!head) {
      const um = latestTurn.querySelector('[data-testid="user-message-content"]');
      head = um ? String(um.textContent || "").replace(/\s+/g, " ").trim().slice(0, 32) : "";
    }
    return head ? cid + "|" + head : "";
  };
  const releaseTurnCardHold = (tcc) => {
    if (!tcc || tcc.nodeType !== 1) return;
    if (tcc._cdTccHoldTimer) {
      window.clearTimeout(tcc._cdTccHoldTimer);
      tcc._cdTccHoldTimer = 0;
    }
    if (tcc.hasAttribute("data-cd-tcc-hold")) tcc.removeAttribute("data-cd-tcc-hold");
    tcc.style.removeProperty("--cd-tcc-h");
  };
  const recordLatestTurnCardHeight = (view) => {
    if (!view || !view.isConnected) return false;
    const latestTurn = view.querySelector('[data-turn-content="latest"]');
    if (!latestTurn) return false;
    const tcc = latestTurn.querySelector('[data-testid="turn-cards-container"]');
    if (!tcc) return false;
    if (tcc.childElementCount === 0) return false;
    const hadHold = tcc.hasAttribute("data-cd-tcc-hold");
    releaseTurnCardHold(tcc);
    if (!tcc.querySelector('[data-testid="changed-files-card"]')) return hadHold;
    const h = Math.round(tcc.offsetHeight || 0);
    if (h < 32 || h > 420) return hadHold;
    const key = getLatestTurnCardKey(view);
    if (!key) return hadHold;
    const prev = turnCardHeightByKey.get(key);
    if (prev !== h) {
      if (turnCardHeightByKey.has(key)) turnCardHeightByKey.delete(key);
      turnCardHeightByKey.set(key, h);
      if (turnCardHeightByKey.size > TURN_CARD_H_MAX) {
        const oldest = turnCardHeightByKey.keys().next().value;
        if (oldest !== undefined) turnCardHeightByKey.delete(oldest);
      }
      saveTurnCardHeightCache();
    }
    return hadHold;
  };
  const syncLatestTurnCardHold = (view) => {
    if (!view || !view.isConnected) return false;
    const latestTurn = view.querySelector('[data-turn-content="latest"]');
    if (!latestTurn) return false;
    const tcc = latestTurn.querySelector('[data-testid="turn-cards-container"]');
    if (!tcc) return false;
    if (tcc.childElementCount > 0) {
      recordLatestTurnCardHeight(view);
      return false;
    }
    const key = getLatestTurnCardKey(view);
    if (!key) return false;
    const cachedH = turnCardHeightByKey.get(key) || 0;
    if (cachedH < 32 || cachedH > 420) return false;
    const px = cachedH + "px";
    if (tcc.style.getPropertyValue("--cd-tcc-h") !== px) tcc.style.setProperty("--cd-tcc-h", px);
    if (tcc.getAttribute("data-cd-tcc-hold") !== "1") tcc.setAttribute("data-cd-tcc-hold", "1");
    if (tcc._cdTccHoldTimer) window.clearTimeout(tcc._cdTccHoldTimer);
    tcc._cdTccHoldTimer = window.setTimeout(() => {
      tcc._cdTccHoldTimer = 0;
      if (tcc.isConnected && tcc.hasAttribute("data-cd-tcc-hold")) {
        releaseTurnCardHold(tcc);
      }
    }, 520);
    return true;
  };
  const schedulePrePaintRepin = (view, vp) => {
    if (!view || !vp || !vp.isConnected || view._cdNavDetached || view._cdRestoreMode) return;
    if (vp._cdPrePaintQueued) return;
    vp._cdPrePaintQueued = true;
    queueMicrotask(() => {
      queueMicrotask(() => {
        vp._cdPrePaintQueued = false;
        if (!view.isConnected || !vp.isConnected || view._cdNavDetached || view._cdRestoreMode) return;
        const now = performance.now();
        if (now - (vp._cdLastUpIntentAt || 0) < 450 || isVpScrollCooling(vp, now)) return;
        recordLatestTurnCardHeight(view);
        syncOlderUnderfillPad(view, vp);
        const content = getScrollContentEl(vp);
        const meta = content ? contentState.get(content) : null;
        const maxTop = Math.max(0, vp.scrollHeight - vp.clientHeight);
        if (Math.abs(vp.scrollTop - maxTop) > 1.5) {
          handOverNativeAutoScrollToBottom(view, vp);
          pinBottomExact(vp, content, meta, false);
        }
      });
    });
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
      const curSh = vp.scrollHeight;
      const isMonoGrow = curSh > (vp._cdLastWriteSh || 0) && maxTop > vp.scrollTop;
      if (!recordVpScrollWrite(vp, view, now, isMonoGrow)) return false;
      const dprPad = (window.devicePixelRatio || 1) !== 1 ? 8 : 0;
      vp._cdLastOwnWriteAt = now;
      vp._cdLastWriteSh = curSh;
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
      hostView._cdRestoreMode = false;
      hostView._cdOpenAnchorUntil = 0;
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
    view._cdRestoreMode = false;
    view._cdOpenAnchorUntil = 0;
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
      if (view._cdNavDetached || view._cdRestoreMode || now < (view._cdNavGuardUntil || 0)) {
        meta.atBottom = false;
        syncVpPinned(vp, false);
        return;
      }
      const scrolledUp = curTop < prevTop - 0.5;
      const hasUpIntent = now - (vp._cdLastUpIntentAt || 0) < 450;
      const inSettle = settlingViews.has(view) && now <= (view._cdSettleGuardUntil || 0);
      const inOpenAnchor = now < (view._cdOpenAnchorUntil || 0);
      if (scrolledUp && dist > 2) {
        if (hasUpIntent) {
          detachViewAutoFollow(view, vp, meta);
          return;
        }
        if ((inSettle || inOpenAnchor || meta.atBottom) && !isVpScrollCooling(vp, now)) {
          if (now - (vp._cdNativeHandedOverAt || 0) > 40) {
            handOverNativeAutoScrollToBottom(view, vp);
          }
          const content = getScrollContentEl(vp);
          pinBottomExact(vp, content, meta, true);
          return;
        }
        detachViewAutoFollow(view, vp, meta);
        return;
      }
      if (dist > 24) {
        if (hasUpIntent) {
          if (settlingViews.has(view)) {
            detachViewAutoFollow(view, vp, meta);
          } else {
            meta.atBottom = false;
            syncVpPinned(vp, false);
          }
          return;
        }
        if ((inSettle || inOpenAnchor || meta.atBottom) && !isVpScrollCooling(vp, now)) {
          const content = getScrollContentEl(vp);
          pinBottomExact(vp, content, meta, true);
          return;
        }
        meta.atBottom = false;
        syncVpPinned(vp, false);
        return;
      }
      meta.atBottom = dist <= 16;
      syncVpPinned(vp, meta.atBottom);
    };
    const onVpWheel = (ev) => {
      const now = performance.now();
      vp._cdLastUserInputAt = now;
      if (ev.deltaY < 0) {
        vp._cdLastUpIntentAt = now;
        detachViewAutoFollow(view, vp, meta);
      } else if (ev.deltaY > 0) {
        requestAnimationFrame(() => {
          if (!vp.isConnected) return;
          if (vp.scrollHeight - vp.scrollTop - vp.clientHeight <= 4) {
            view._cdNavDetached = false;
            view._cdRestoreMode = false;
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
      if (view._cdNavDetached || view._cdRestoreMode || now < (view._cdNavGuardUntil || 0)) return;
      if (now - (vp._cdLastUpIntentAt || 0) < 450 || isVpScrollCooling(vp, now)) return;
      const inSettle =
        view.hasAttribute("data-cd-switching") ||
        view.hasAttribute("data-cd-hydrating") ||
        settlingViews.has(view) ||
        now < (view._cdOpenAnchorUntil || 0);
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
      const now = performance.now();
      vp._cdLastUserInputAt = now;
      if (touchY === null || !ev.touches || ev.touches.length !== 1) return;
      if (ev.touches[0].clientY - touchY > 2) {
        vp._cdLastUpIntentAt = now;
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
        const now = performance.now();
        if (vp) {
          vp._cdLastUserInputAt = now;
          vp._cdLastUpIntentAt = now;
        }
        const content = getScrollContentEl(vp);
        const meta = content ? contentState.get(content) : null;
        detachViewAutoFollow(view, vp, meta);
      }
      return;
    }
    if (ev.button === 1) {
      const midVp = tgt.closest('[data-testid="autoscroll-viewport"]');
      if (midVp) {
        const now = performance.now();
        midVp._cdLastUserInputAt = now;
        midVp._cdLastUpIntentAt = now;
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
        view._cdRestoreMode = false;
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
    const nowKey = performance.now();
    if (vp) vp._cdLastUserInputAt = nowKey;
    if (k === "PageUp" || k === "Home" || k === "ArrowUp" || isSpaceUp) {
      if (vp) vp._cdLastUpIntentAt = nowKey;
      const content = getScrollContentEl(vp);
      const meta = content ? contentState.get(content) : null;
      detachViewAutoFollow(view, vp, meta);
    } else {
      requestAnimationFrame(() => {
        const vp2 = view.querySelector('[data-testid="autoscroll-viewport"]');
        if (vp2 && vp2.scrollHeight - vp2.scrollTop - vp2.clientHeight <= 4) {
          view._cdNavDetached = false;
          view._cdRestoreMode = false;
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
      const guardUntil = Math.max(view._cdSettleGuardUntil || 0, view._cdOpenAnchorUntil || 0);
      if (!view || !view.isConnected || view._cdNavDetached || view._cdRestoreMode || now > guardUntil) {
        settlingViews.delete(view);
        continue;
      }
      const target = view._cdSwitchTargetCid || "";
      if (target && (view.getAttribute("data-cascade-id") || "").trim().toLowerCase() !== target) continue;
      const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
      if (!vp || !vp.isConnected) continue;
      if (now - (vp._cdLastUpIntentAt || 0) < 450 || isVpScrollCooling(vp, now)) {
        settlingViews.delete(view);
        continue;
      }
      vp._cdLastDomShiftAt = now;
      recordLatestTurnCardHeight(view);
      syncViewAuxTags(view);
      upgradeLargeUserMessages(view);
      markAsyncImages(vp);
      const content = getScrollContentEl(vp);
      const meta = content ? contentState.get(content) : null;
      syncOlderUnderfillPad(view, vp);
      pinBottomExact(vp, content, meta, false);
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
      const navLocked = !!(view._cdNavDetached || view._cdRestoreMode || now < (view._cdNavGuardUntil || 0));
      const recentUp = now - (vp._cdLastUpIntentAt || 0) < 450;
      const widthResizing = now < (vp._cdWidthResizingUntil || 0);
      const dh = newH - prevH;
      if (widthResizing) {
        if (!navLocked && !recentUp && meta.atBottom) {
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
      if (!navLocked && !recentUp) {
        recordLatestTurnCardHeight(view);
        const gapEl = view.querySelector('[data-quotable-root="true"] > .gap-y-3');
        const hadPad = !!(gapEl && (gapEl._cdUnderfillPad || 0) > 0);
        const stillUnderfill = syncOlderUnderfillPad(view, vp);
        if (hadPad && !stillUnderfill) {
          meta.h = Math.round(content.offsetHeight);
          vp._cdLastDomShiftAt = now;
          if (settlingViews.has(view) || now < (view._cdOpenAnchorUntil || 0) || meta.atBottom) {
            pinBottomExact(vp, content, meta, false);
          }
          continue;
        }
      }
      const cooling = recordVpResizeOsc(vp, view, dh, now);
      if (cooling) {
        if (navLocked || recentUp) {
          meta.atBottom = false;
          syncVpPinned(vp, false);
        }
        continue;
      }
      if (!recentUp) vp._cdLastDomShiftAt = now;
      const inOpenAnchor = now < (view._cdOpenAnchorUntil || 0);
      const isSettling = !navLocked && !recentUp && ((settlingViews.has(view) && now <= (view._cdSettleGuardUntil || 0)) || inOpenAnchor);
      if (dh <= 0) {
        if (navLocked || recentUp) {
          meta.atBottom = false;
          syncVpPinned(vp, false);
        }
        if (dh < 0) {
          const maxTopAfter = Math.max(0, vp.scrollHeight - vp.clientHeight);
          const clampedAtBottom = !navLocked && !recentUp && (isSettling || meta.atBottom || maxTopAfter - vp.scrollTop <= 40);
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
      if (navLocked || recentUp) {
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
