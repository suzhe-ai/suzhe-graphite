  (function initNewDivider() {
    const MAX_TRACKED = 60;
    const SWITCH_DEBOUNCE = 300;
    const READ_STAY_MS = 800;
    const HIDDEN_RETURN_MS = 15000;
    const seenMap = new Map();
    let activeCid = "";
    let activeEnteredAt = 0;
    let candidateCid = null;
    let candidateSince = 0;
    let dividerShownCid = "";
    let pendingCheck = null;
    let pendingUnreadCid = "";
    let pendingUnreadAt = 0;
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

    const NON_PROSE_CHROME_SEL =
      '[data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"], [data-testid="thought-collapsible"], [data-testid="thinking-collapsible-trigger"], [data-testid="subagent-group-collapsible"], [data-testid="progress-updates-collapsible"], [data-testid="step-plan"], [data-testid="agent-loading"], [data-testid="ephemeral-tool-status"]';

    const extractProseText = (el) => {
      if (!el || el.nodeType !== 1 || el.hasAttribute("data-ag-plugin-ui")) return "";
      if (el.querySelector(NON_PROSE_CHROME_SEL)) return "";
      const md = el.querySelector("[data-markdown-root]");
      if (!md) return "";
      return headNormText(md, 48);
    };

    const collectBlocks = (view) => {
      const vp = view && view.querySelector('[data-testid="autoscroll-viewport"]');
      const gap = vp && vp.querySelector('[data-quotable-root="true"] > .gap-y-3');
      if (!gap) return { gap: null, turnCount: 0, lastTurnUmFp: "", items: [], fps: [] };
      const items = [];
      const fps = [];
      let turnCount = 0;
      let lastTurnUmFp = "";
      const kids = gap.children;
      const startIdx = kids.length > 20 ? kids.length - 20 : 0;
      for (let i = startIdx; i < kids.length; i++) {
        const turn = kids[i];
        if (turn.hasAttribute("data-ag-plugin-ui") || turn.tagName === "H1") continue;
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
          const txt = extractProseText(el);
          if (!txt) continue;
          const fp = umFp + "|" + txt;
          items.push({ el, parent: body, turnEl: turn, turnIdx: tIdx, umFp, fp });
          fps.push(fp);
        }
      }
      return { gap, turnCount, lastTurnUmFp, items, fps };
    };

    const toSnap = (col) => ({
      turnCount: col.turnCount,
      lastTurnUmFp: col.lastTurnUmFp,
      lastFp: col.fps.length ? col.fps[col.fps.length - 1] : "",
      tailFps: col.fps.slice(-10)
    });

    const isSameOrPrefixFp = (a, b) => {
      if (!a || !b) return false;
      if (a === b) return true;
      const sepA = a.indexOf("|");
      const sepB = b.indexOf("|");
      if (sepA < 0 || sepB < 0 || a.slice(0, sepA) !== b.slice(0, sepB)) return false;
      const tA = a.slice(sepA + 1);
      const tB = b.slice(sepB + 1);
      const minLen = Math.min(tA.length, tB.length);
      if (minLen < 12) return false;
      return tA.startsWith(tB) || tB.startsWith(tA);
    };

    const snapshotView = (view, allowClearDividerRead) => {
      const cid = getCid(view);
      if (!view || !cid || view.hasAttribute("data-cd-hydrating")) return;
      if (!allowClearDividerRead && dividerShownCid === cid && view.querySelector('[data-cd-new-divider="1"]:not(.cd-new-leaving)')) {
        return;
      }
      const col = collectBlocks(view);
      if (col.items.length > 0 || col.turnCount > 0) remember(cid, toSnap(col));
    };

    let lastPreLeaveCid = "";
    let lastPreLeaveAt = 0;
    const snapshotBeforeLeave = (scopeView) => {
      const view = (scopeView && scopeView.nodeType === 1 ? scopeView : null) || getPrimaryView();
      const cid = getCid(view);
      if (!view || !cid || view.hasAttribute("data-cd-hydrating")) return;
      const now = performance.now();
      if (cid === lastPreLeaveCid && now - lastPreLeaveAt < 400) return;
      lastPreLeaveCid = cid;
      lastPreLeaveAt = now;
      const stayedEnough = activeCid === cid && activeEnteredAt > 0 && now - activeEnteredAt >= READ_STAY_MS;
      const showingDivider = dividerShownCid === cid && !!view.querySelector('[data-cd-new-divider="1"]:not(.cd-new-leaving)');
      if (showingDivider && !stayedEnough) return;
      snapshotView(view, true);
    };

    const captureTargetUnread = (rawCid) => {
      const cid = String(rawCid || "").trim().toLowerCase();
      if (!cid || cid === "conversation") return false;
      const row = document.querySelector(`[data-testid="conversation-row-sidebar"][data-cascade-id="${cid}" i]`);
      const hasDot = !!(row && row.querySelector('[data-testid="status-unread-dot"]'));
      if (hasDot) {
        pendingUnreadCid = cid;
        pendingUnreadAt = performance.now();
      } else if (pendingUnreadCid === cid) {
        pendingUnreadCid = "";
        pendingUnreadAt = 0;
      }
      return hasDot;
    };

    const consumeTargetUnread = (cid, now) => {
      if (pendingUnreadCid === cid && now - pendingUnreadAt < 4000) {
        pendingUnreadCid = "";
        pendingUnreadAt = 0;
        return true;
      }
      const row = cid ? document.querySelector(`[data-testid="conversation-row-sidebar"][data-cascade-id="${cid}" i]`) : null;
      return !!(row && row.querySelector('[data-testid="status-unread-dot"]'));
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
        snapshotView(v, true);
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

    const resolveDividerAnchor = (cur, firstNew, prevSeen, base) => {
      if (!firstNew || !firstNew.el) return null;
      if (
        cur.gap &&
        prevSeen &&
        firstNew.turnEl &&
        prevSeen.turnEl &&
        firstNew.turnEl !== prevSeen.turnEl &&
        firstNew.turnEl.parentElement === cur.gap &&
        (!base || !base.lastTurnUmFp || firstNew.umFp !== base.lastTurnUmFp)
      ) {
        return { parent: cur.gap, beforeEl: firstNew.turnEl };
      }
      let anchor = firstNew.el;
      const stopEl = prevSeen && prevSeen.parent === firstNew.parent ? prevSeen.el : null;
      while (anchor.previousElementSibling) {
        const prev = anchor.previousElementSibling;
        if (prev === stopEl) break;
        if (prev.hasAttribute("data-ag-plugin-ui")) {
          anchor = prev;
          continue;
        }
        if (extractProseText(prev)) break;
        anchor = prev;
      }
      if (anchor.parentElement !== firstNew.parent) return null;
      return { parent: firstNew.parent, beforeEl: anchor };
    };

    const findUnreadTarget = (base, cur, hadNativeUnread) => {
      if (!cur || cur.items.length === 0) return null;
      const lastIdx = cur.items.length - 1;
      const lastItem = cur.items[lastIdx];
      if (!base) {
        if (!hadNativeUnread) return null;
        if (cur.items.length < 2 && cur.turnCount < 2) return null;
        const prevItem = lastIdx > 0 ? cur.items[lastIdx - 1] : null;
        return resolveDividerAnchor(cur, lastItem, prevItem, null);
      }
      if (!base.tailFps || base.tailFps.length === 0) {
        if (base.turnCount > 0 && cur.turnCount >= base.turnCount) {
          return resolveDividerAnchor(cur, cur.items[0], null, base);
        }
        return null;
      }
      for (let t = 0; t < base.tailFps.length; t++) {
        if (base.tailFps[t] === lastItem.fp) return null;
      }
      if (!hadNativeUnread && isSameOrPrefixFp(base.lastFp, lastItem.fp)) return null;
      let matchIdx = -1;
      for (let i = lastIdx - 1; i >= 0; i--) {
        const curFp = cur.items[i].fp;
        for (let t = base.tailFps.length - 1; t >= 0; t--) {
          if (curFp === base.tailFps[t] || (t === base.tailFps.length - 1 && isSameOrPrefixFp(base.tailFps[t], curFp))) {
            matchIdx = i;
            break;
          }
        }
        if (matchIdx !== -1) break;
      }
      if (matchIdx !== -1) {
        const firstNew = cur.items[matchIdx + 1];
        const prevSeen = cur.items[matchIdx];
        if (matchIdx + 1 === lastIdx && !hadNativeUnread && isSameOrPrefixFp(base.lastFp, firstNew.fp)) return null;
        return resolveDividerAnchor(cur, firstNew, prevSeen, base);
      }
      if (hadNativeUnread || (base.lastTurnUmFp && cur.lastTurnUmFp && cur.lastTurnUmFp !== base.lastTurnUmFp)) {
        let firstInLatest = lastItem;
        let prevBeforeLatest = null;
        for (let i = lastIdx; i >= 0; i--) {
          if (cur.items[i].turnIdx === lastItem.turnIdx) {
            firstInLatest = cur.items[i];
          } else {
            prevBeforeLatest = cur.items[i];
            break;
          }
        }
        return resolveDividerAnchor(cur, firstInLatest, prevBeforeLatest, base);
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
        if (!v || getCid(v) !== cidSnapshot || v.hasAttribute("data-cd-hydrating")) return;
        const col = collectBlocks(v);
        if (col.items.length > 0 || col.turnCount > 0) remember(cidSnapshot, toSnap(col));
      }, 280);
    };

    const armPendingForCid = (cid, now) => {
      const hadNativeUnread = consumeTargetUnread(cid, now);
      const base = seenMap.has(cid) ? seenMap.get(cid) : null;
      if (!base && !hadNativeUnread) return null;
      return { cid, base, hadNativeUnread, deadline: now + 1400 };
    };

    const syncDividerNow = (view) => {
      if (!view || !view.isConnected || document.hidden) return false;
      const cid = getCid(view);
      if (!cid) return false;
      const now = performance.now();
      if (cid !== activeCid) {
        clearActiveSnapTimer();
        removeAllDividers(view, false);
        dividerShownCid = "";
        activeCid = cid;
        activeEnteredAt = now;
        candidateCid = null;
        pendingCheck = armPendingForCid(cid, now);
      }
      if (!pendingCheck || pendingCheck.cid !== cid) return false;
      const col = collectBlocks(view);
      if (col.items.length === 0 && col.turnCount === 0) return false;
      const target = now <= pendingCheck.deadline ? findUnreadTarget(pendingCheck.base, col, pendingCheck.hadNativeUnread) : null;
      if (target && target.beforeEl && target.beforeEl.parentElement === target.parent) {
        removeAllDividers(view, false);
        target.parent.insertBefore(makeDivider(), target.beforeEl);
        dividerShownCid = cid;
        pendingCheck = null;
        return true;
      }
      pendingCheck = null;
      remember(cid, toSnap(col));
      return false;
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
        pendingCheck = cid ? armPendingForCid(cid, now) : null;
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
        const col = collectBlocks(view);
        if (col.items.length === 0 && col.turnCount === 0 && now < pendingCheck.deadline) {
          scheduleRecheck(60);
          return;
        }
        const target = now <= pendingCheck.deadline ? findUnreadTarget(pendingCheck.base, col, pendingCheck.hadNativeUnread) : null;
        if (target && target.beforeEl && target.beforeEl.parentElement === target.parent) {
          removeAllDividers(view, false);
          target.parent.insertBefore(makeDivider(), target.beforeEl);
          dividerShownCid = cid;
          pendingCheck = null;
          return;
        }
        if (col.items.length > 0 || col.turnCount > 0 || now >= pendingCheck.deadline) {
          pendingCheck = null;
          if (col.items.length > 0 || col.turnCount > 0) remember(cid, toSnap(col));
        }
        return;
      }

      if (dividerShownCid !== cid && !view.hasAttribute("data-cd-hydrating")) {
        if (!seenMap.has(cid)) {
          const col = collectBlocks(view);
          if (col.items.length > 0 || col.turnCount > 0) remember(cid, toSnap(col));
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
        snapshotBeforeLeave(view);
        hiddenCid = getCid(view);
        hiddenAt = performance.now();
        return;
      }
      const view = getPrimaryView();
      const cid = getCid(view);
      if (hiddenCid && cid === hiddenCid && performance.now() - hiddenAt >= HIDDEN_RETURN_MS && seenMap.has(cid)) {
        if (!(view && view.querySelector('[data-cd-new-divider="1"]:not(.cd-new-leaving)'))) {
          pendingCheck = { cid, base: seenMap.get(cid), hadNativeUnread: false, deadline: performance.now() + 1800 };
        }
      }
      hiddenCid = "";
      scheduleEval();
    };

    const onPointerDownCapture = (ev) => {
      const t = ev.target;
      if (!t || !t.closest) return;
      const navEl = t.closest('[data-testid="conversation-row-sidebar"], [data-testid="conversation-row-history"], [data-testid="new-conversation-button"], a[href^="/c/"]');
      if (!navEl) return;
      const view = getPrimaryView();
      if (view && view.contains(t)) return;
      const row = t.closest('[data-testid="conversation-row-sidebar"]');
      if (row) {
        const targetCid = (row.getAttribute("data-cascade-id") || "").trim().toLowerCase();
        if (targetCid && targetCid !== getCid(view)) {
          captureTargetUnread(targetCid);
          snapshotBeforeLeave(view);
        }
        return;
      }
      snapshotBeforeLeave(view);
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
    _bus.syncNewDividerImmediate = syncDividerNow;
    _bus.snapshotNewDividerBeforeLeave = snapshotBeforeLeave;
    _bus.captureTargetUnread = captureTargetUnread;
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
      _bus.syncNewDividerImmediate = null;
      _bus.snapshotNewDividerBeforeLeave = null;
      _bus.captureTargetUnread = null;
      removeAllDividers(document, false);
      seenMap.clear();
      try {
        delete window.__cdNewDivider;
      } catch {}
    });

    scheduleEval();
  })();
