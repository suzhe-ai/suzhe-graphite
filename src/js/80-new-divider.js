  (function initNewDivider() {
    const MAX_TRACKED = 60;
    const SWITCH_DEBOUNCE = 300;
    const seenMap = new Map();
    let activeCid = "";
    let activeEnteredAt = 0;
    let candidateCid = null;
    let candidateSince = 0;
    let dividerShownCid = "";
    let pendingCheck = null;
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

    const collectBlocks = (view) => {
      const vp = view && view.querySelector('[data-testid="autoscroll-viewport"]');
      const gap = vp && vp.querySelector('[data-quotable-root="true"] > .gap-y-3');
      if (!gap) return { turnCount: 0, lastTurnUmFp: "", items: [], fps: [] };
      const items = [];
      const fps = [];
      let turnCount = 0;
      let lastTurnUmFp = "";
      const kids = gap.children;
      const startIdx = kids.length > 16 ? kids.length - 16 : 0;
      for (let i = startIdx; i < kids.length; i++) {
        const turn = kids[i];
        if (turn.hasAttribute("data-ag-plugin-ui")) continue;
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
          if (el.hasAttribute("data-ag-plugin-ui")) continue;
          const txt = headNormText(el, 40);
          if (!txt) continue;
          const tag = el.getAttribute("data-testid") || el.tagName;
          const fp = umFp + "|" + tag + "|" + txt;
          items.push({ el, parent: body, turnIdx: tIdx, fp });
          fps.push(fp);
        }
      }
      return { turnCount, lastTurnUmFp, items, fps };
    };

    const toSnap = (col) => ({ turnCount: col.turnCount, lastTurnUmFp: col.lastTurnUmFp, fps: col.fps.slice() });

    const snapshotView = (view) => {
      const cid = getCid(view);
      if (!view || !cid) return;
      if (dividerShownCid === cid && view.querySelector('[data-cd-new-divider="1"]:not(.cd-new-leaving)')) return;
      const col = collectBlocks(view);
      if (col.turnCount > 0 || col.fps.length > 0) remember(cid, toSnap(col));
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
        const col = collectBlocks(v);
        if (col.turnCount > 0 || col.fps.length > 0) remember(cid, toSnap(col));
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

    const findFirstNewItem = (base, cur) => {
      if (!base || !cur || cur.items.length === 0) return null;
      if (base.fps.length === 0) return base.turnCount > 0 && cur.turnCount >= base.turnCount ? cur.items[0] : null;
      if (cur.items.length <= base.fps.length && cur.turnCount <= base.turnCount) return null;
      const probeMax = Math.min(3, base.fps.length);
      for (let k = 0; k < probeMax; k++) {
        const targetFp = base.fps[base.fps.length - 1 - k];
        for (let i = cur.items.length - 1; i >= 0; i--) {
          if (cur.items[i].fp === targetFp) {
            const nextIdx = i + 1 + k;
            if (nextIdx < cur.items.length) return cur.items[nextIdx];
            if (k > 0 && i + 1 < cur.items.length) return cur.items[i + 1];
            return null;
          }
        }
      }
      if (base.lastTurnUmFp && cur.lastTurnUmFp === base.lastTurnUmFp && cur.items.length > base.fps.length) {
        return cur.items[base.fps.length];
      }
      if (cur.turnCount > base.turnCount) {
        for (let i = 0; i < cur.items.length; i++) {
          if (cur.items[i].turnIdx >= base.turnCount) return cur.items[i];
        }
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
        if (!v || getCid(v) !== cidSnapshot) return;
        const col = collectBlocks(v);
        if (col.turnCount > 0 || col.fps.length > 0) remember(cidSnapshot, toSnap(col));
      }, 280);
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
        pendingCheck = cid && seenMap.has(cid) ? { cid, base: seenMap.get(cid), deadline: now + 1400 } : null;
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
        if (view.hasAttribute("data-cd-switching") || view.hasAttribute("data-cd-hydrating")) {
          if (now < pendingCheck.deadline) scheduleRecheck(60);
          return;
        }
        const col = collectBlocks(view);
        if (col.turnCount === 0 && col.fps.length === 0 && now < pendingCheck.deadline) {
          scheduleRecheck(80);
          return;
        }
        const firstNew = now <= pendingCheck.deadline ? findFirstNewItem(pendingCheck.base, col) : null;
        if (firstNew && firstNew.el.parentElement === firstNew.parent) {
          removeAllDividers(view, false);
          firstNew.parent.insertBefore(makeDivider(), firstNew.el);
          dividerShownCid = cid;
          pendingCheck = null;
          return;
        }
        if (col.turnCount > 0 || col.fps.length > 0 || now >= pendingCheck.deadline) {
          pendingCheck = null;
          if (col.turnCount > 0 || col.fps.length > 0) remember(cid, toSnap(col));
        }
        return;
      }

      if (dividerShownCid !== cid) {
        if (!seenMap.has(cid)) {
          const col = collectBlocks(view);
          if (col.turnCount > 0 || col.fps.length > 0) remember(cid, toSnap(col));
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
        snapshotView(view);
        hiddenCid = getCid(view);
        hiddenAt = performance.now();
        return;
      }
      const view = getPrimaryView();
      const cid = getCid(view);
      if (hiddenCid && cid === hiddenCid && performance.now() - hiddenAt >= 1000 && seenMap.has(cid)) {
        if (!(view && view.querySelector('[data-cd-new-divider="1"]:not(.cd-new-leaving)'))) {
          pendingCheck = { cid, base: seenMap.get(cid), deadline: performance.now() + 1800 };
        }
      }
      hiddenCid = "";
      scheduleEval();
    };

    const onPointerDownCapture = (ev) => {
      const t = ev.target;
      if (!t || !t.closest) return;
      if (!t.closest('[data-testid="conversation-row-sidebar"], [data-testid="conversation-row-history"], [data-testid="new-conversation-button"], a[href]')) return;
      const view = getPrimaryView();
      if (!view || view.contains(t)) return;
      const cid = getCid(view);
      if (cid && seenMap.has(cid) && !activeSnapTimer && !rafId && dividerShownCid !== cid) return;
      snapshotView(view);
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
      removeAllDividers(document, false);
      seenMap.clear();
      try {
        delete window.__cdNewDivider;
      } catch {}
    });

    scheduleEval();
  })();

