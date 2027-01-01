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
          const keepRestore = !!(view._cdRestoreMode && view.hasAttribute("data-cd-switching"));
          if (!keepRestore) {
            view._cdNavDetached = false;
            view._cdRestoreMode = false;
            view._cdNavGuardUntil = 0;
          }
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
            recordLatestTurnCardHeight(view);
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
  _bus.snapshotLeaveScrollState = snapshotLeaveScrollState;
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
      if (patchedCanvasDrawImage && origCanvasDrawImage && canvasCtxProto && canvasCtxProto.drawImage === patchedCanvasDrawImage) {
        canvasCtxProto.drawImage = origCanvasDrawImage;
      }
      if (patchedCanvasToDataURL && origCanvasToDataURL && canvasElProto && canvasElProto.toDataURL === patchedCanvasToDataURL) {
        canvasElProto.toDataURL = origCanvasToDataURL;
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
    if (window.__cdProtoSrcdocHookGen === _bus.gen && typeof HTMLIFrameElement !== "undefined" && SRC_DOC_DESC) {
      try {
        Object.defineProperty(HTMLIFrameElement.prototype, "srcdoc", SRC_DOC_DESC);
      } catch {}
      delete window.__cdProtoSrcdocHookGen;
    }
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
      delete view._cdRestoreMode;
      delete view._cdOpenAnchorUntil;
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
    if (turnCardHSaveTimer) {
      window.clearTimeout(turnCardHSaveTimer);
      flushTurnCardHeightCache();
    }
    leaveScrollIntentByCid.clear();
    turnCardHeightByKey.clear();
    document.querySelectorAll('[data-cd-tcc-hold="1"]').forEach((el) => releaseTurnCardHold(el));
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
    ["data-cd-comp-shell","data-cd-has-toolbar","data-cd-comp-toolbar","data-cd-comp-card","data-cd-comp-editor","data-cd-comp-lex","data-cd-comp-att","data-cd-comp-flat","data-cd-comp-add","data-cd-comp-model","data-cd-comp-actions","data-cd-voice-slot","data-cd-comp-perm","data-cd-perm-turbo","data-cd-comp-ctx","data-cd-model-fallback","data-cd-tail-spacer","data-cd-exp-rail","data-cd-txt-host","data-cd-txt-collapsed","data-cd-um-host","data-cd-um-folded","data-cd-has-paste-docs","data-cd-has-unrecognized-text","data-cd-paste-committing","data-cd-hover-card","data-cd-hover-shell","data-cd-ask-frame","data-cd-ask-card","data-cd-ask-inner","data-cd-ask-kind","data-cd-ask-multi","data-cd-ask-head","data-cd-ask-head-wrap","data-cd-ask-body","data-cd-ask-list","data-cd-ask-opt-item","data-cd-ask-sel","data-cd-ask-bottom","data-cd-ask-writein-sel","data-cd-ask-writein-row","data-cd-writein-active","data-cd-rec-upgraded","data-cd-ask-footer","data-cd-ask-primary","data-cd-ask-receipt-inline","data-cd-ask-receipt-wrap","data-cd-ask-toggle","data-cd-sp-item-in","data-cd-sp-snap","data-cd-switching","data-cd-hydrating","data-cd-vp-hydrating","data-cd-dock-enter","data-cd-stop-enter","data-cd-rows-enter","data-cd-pinned","data-cd-img-hold","data-cd-has-tail-slot","data-cd-embed-ready","data-cd-embed-provisional","data-cd-embed-sized","data-cd-embed-holding","data-cd-embed-dismissing","data-cd-room-hold","data-cd-tail-fade","data-cd-tcc-hold"].forEach((a) => {
      document.querySelectorAll("[" + a + "]").forEach((el) => el.removeAttribute(a));
    });
  });
})();


