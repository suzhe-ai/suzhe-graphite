  let internalCardFilling = false;

  const countViewUserTurns = (view) => {
    if (!view) return 0;
    let steps = view.querySelectorAll('[data-testid="user-input-step"], [data-testid="user-message"]');
    if (!steps.length) {
      steps = view.querySelectorAll('[data-testid="user-message-bubble"], [data-testid="user-message-content"]');
    }
    return steps.length;
  };

  const collectActiveEmbedSelection = (cid, embedId, curComposerText) => {
    const activeSubGroups = [];
    const activeSlots = [];
    const scopeCid = cid || "global";
    if (!embedId) return { activeSubGroups, activeSlots };
    const slots = composerCardSlotsByCid.get(scopeCid);
    if (!slots || !slots.size) return { activeSubGroups, activeSlots };
    const prefix = embedId + ":";
    const entries = Array.from(slots.entries());
    for (let idx = 0; idx < entries.length; idx++) {
      const [k, val] = entries[idx];
      const others = [];
      for (let j = 0; j < entries.length; j++) {
        if (j !== idx && entries[j][1]) others.push(entries[j][1]);
      }
      const liveMatch = curComposerText ? locateSlotBlockInText(curComposerText, val, null, others) : "";
      if (!val || !liveMatch) {
        if (curComposerText !== null) slots.delete(k);
        continue;
      }
      if (liveMatch !== val) slots.set(k, liveMatch);
      if (k.startsWith(prefix)) {
        const sg = k.slice(prefix.length);
        activeSubGroups.push(sg);
        activeSlots.push({ subGroup: sg, text: liveMatch });
      }
    }
    return { activeSubGroups, activeSlots };
  };

  const hasDecisionEmbedInView = (view) => {
    if (!view || !view.querySelectorAll) return false;
    const embeds = view.querySelectorAll('[data-testid="agent-embed"]');
    for (let i = 0; i < embeds.length; i++) {
      const el = embeds[i];
      if (!el || el._cdForceHidden || el.getAttribute("data-cd-embed-hidden") === "1") continue;
      const raw = getCanonicalEmbedRaw(el);
      if (raw && isDecisionOrPatrolCardHtml(raw)) return true;
    }
    return false;
  };

  const handleUserComposerMutation = (lexEl) => {
    if (_bus.gen !== window.__cdPatchGen || !lexEl || internalCardFilling) return;
    const view = lexEl.closest && lexEl.closest('[data-testid="conversation-view"]');
    const card = lexEl.closest && lexEl.closest(".surface-composer-card");
    const cid = getCascadeScopeId(view || lexEl);
    const scopeCid = cid || "global";
    const curTxt = readLexicalPlainText(lexEl);
    if (!curTxt) {
      const hadSlots = composerCardSlotsByCid.has(scopeCid) || cardComposerDraftsByCid.has(scopeCid);
      cardComposerDraftsByCid.delete(scopeCid);
      composerCardSlotsByCid.delete(scopeCid);
      if (view) view._cdUserClearedDraftCid = scopeCid;
      if (card) syncPasteDocStrip(card, lexEl);
      if (view && (hadSlots || hasDecisionEmbedInView(view))) {
        syncEmbedLifecycleForView(view);
      }
      return;
    }
    if (view && view._cdUserClearedDraftCid === scopeCid) {
      view._cdUserClearedDraftCid = "";
    }
    let pruned = false;
    if (cardComposerDraftsByCid.has(scopeCid) || composerCardSlotsByCid.has(scopeCid)) {
      if (scopeCid !== "global" && cardComposerDraftsByCid.has(scopeCid)) {
        cardComposerDraftsByCid.set(scopeCid, { text: curTxt, turnCount: countViewUserTurns(view) });
      }
      const slots = composerCardSlotsByCid.get(scopeCid);
      if (slots && slots.size) {
        const entries = Array.from(slots.entries());
        for (let i = 0; i < entries.length; i++) {
          const [k, val] = entries[i];
          const others = [];
          for (let j = 0; j < entries.length; j++) {
            if (j !== i && entries[j][1]) others.push(entries[j][1]);
          }
          const liveBlk = locateSlotBlockInText(curTxt, val, null, others);
          if (!val || !liveBlk) {
            slots.delete(k);
            pruned = true;
          } else if (liveBlk !== val) {
            slots.set(k, liveBlk);
            pruned = true;
          }
        }
        if (!slots.size) {
          composerCardSlotsByCid.delete(scopeCid);
          cardComposerDraftsByCid.delete(scopeCid);
        }
      }
    }
    if (view && (pruned || hasDecisionEmbedInView(view))) {
      syncEmbedLifecycleForView(view);
    }
  };

  const scheduleUserComposerMutation = (lexEl) => {
    if (_bus.gen !== window.__cdPatchGen || !lexEl || internalCardFilling || lexEl._cdDraftSyncQueued) return;
    lexEl._cdDraftSyncQueued = true;
    queueMicrotask(() => {
      lexEl._cdDraftSyncQueued = false;
      if (_bus.gen !== window.__cdPatchGen) return;
      if (lexEl.isConnected) handleUserComposerMutation(lexEl);
    });
  };

  const bindCardDraftEditTracker = (lexEl) => {
    if (!lexEl) return;
    if (lexEl._cdDraftTrackGen !== _bus.gen) {
      if (typeof lexEl._cdDraftCleanup === "function") {
        try {
          lexEl._cdDraftCleanup();
        } catch {}
      }
      lexEl._cdDraftTrackGen = _bus.gen;
      lexEl._cdDraftTrackBound = true;
      const onDomInput = () => {
        if (_bus.gen !== window.__cdPatchGen) return;
        scheduleUserComposerMutation(lexEl);
      };
      const onDomCut = () => {
        if (_bus.gen !== window.__cdPatchGen) return;
        scheduleUserComposerMutation(lexEl);
      };
      const onDomKeyUp = (ev) => {
        if (_bus.gen !== window.__cdPatchGen) return;
        if (
          ev.key === "Backspace" ||
          ev.key === "Delete" ||
          ((ev.ctrlKey || ev.metaKey) && (ev.key === "x" || ev.key === "X" || ev.key === "z" || ev.key === "Z"))
        ) {
          scheduleUserComposerMutation(lexEl);
        }
      };
      lexEl.addEventListener("input", onDomInput);
      lexEl.addEventListener("cut", onDomCut);
      lexEl.addEventListener("keyup", onDomKeyUp);
      const cleanDom = () => {
        lexEl.removeEventListener("input", onDomInput);
        lexEl.removeEventListener("cut", onDomCut);
        lexEl.removeEventListener("keyup", onDomKeyUp);
        if (lexEl._cdDraftTrackGen === _bus.gen) {
          delete lexEl._cdDraftTrackGen;
          delete lexEl._cdDraftTrackBound;
          delete lexEl._cdDraftCleanup;
        }
      };
      lexEl._cdDraftCleanup = cleanDom;
      draftTrackerCleanups.push(cleanDom);
    }
    const ed = lexEl.__lexicalEditor;
    if (ed && typeof ed.registerUpdateListener === "function" && lexEl._cdLexDraftGen !== _bus.gen) {
      if (typeof lexEl._cdLexDraftCleanup === "function") {
        try {
          lexEl._cdLexDraftCleanup();
        } catch {}
      }
      lexEl._cdLexDraftGen = _bus.gen;
      lexEl._cdLexDraftBound = true;
      let unsub = null;
      const onLexUpdate = (arg) => {
        if (_bus.gen !== window.__cdPatchGen) {
          if (typeof unsub === "function") {
            try {
              unsub();
            } catch {}
          }
          return;
        }
        if (internalCardFilling || isSelOnlyUpdate(arg)) return;
        scheduleUserComposerMutation(lexEl);
      };
      onLexUpdate._cdLexDraftGen = _bus.gen;
      unsub = ed.registerUpdateListener(onLexUpdate);
      const cleanLex = () => {
        if (typeof unsub === "function") {
          try {
            unsub();
          } catch {}
        }
        if (lexEl._cdLexDraftGen === _bus.gen) {
          delete lexEl._cdLexDraftGen;
          delete lexEl._cdLexDraftBound;
          delete lexEl._cdLexDraftCleanup;
        }
      };
      lexEl._cdLexDraftCleanup = cleanLex;
      draftTrackerCleanups.push(cleanLex);
    }
  };

  const maybeRestoreCardDraftForView = (view, cid, hasEmbedsHint) => {
    if (!view) return "";
    const localLex = view.querySelector('.surface-composer-card [data-lexical-editor="true"], [data-lexical-editor="true"]');
    if (!localLex) return "";
    bindCardDraftEditTracker(localLex);
    const hasSavedDraft = !!(cid && cid !== "global" && cardComposerDraftsByCid.has(cid));
    const hasSavedSlots = !!(cid && cid !== "global" && composerCardSlotsByCid.has(cid));
    if (!hasSavedDraft && !hasSavedSlots && hasEmbedsHint === false) {
      if (cid && cid !== "global" && localLex.__lexicalEditor) {
        localLex._cdRestoredForCid = cid;
      }
      return "";
    }
    let curTxt = readLexicalPlainText(localLex);
    if (!cid || cid === "global") return curTxt;
    const saved = cardComposerDraftsByCid.get(cid);
    if (saved) {
      const curTurns = countViewUserTurns(view);
      if (curTurns > saved.turnCount) {
        cardComposerDraftsByCid.delete(cid);
        composerCardSlotsByCid.delete(cid);
        localLex._cdRestoredForCid = cid;
        return curTxt;
      }
      if (
        !curTxt &&
        saved.text &&
        localLex.__lexicalEditor &&
        localLex._cdRestoredForCid !== cid &&
        view._cdUserClearedDraftCid !== cid
      ) {
        localLex._cdRestoredForCid = cid;
        internalCardFilling = true;
        try {
          if (fillPlainTextIntoLexical(localLex, saved.text, true)) {
            curTxt = saved.text;
            const scope = (localLex.closest && localLex.closest(".surface-composer-card")) || view;
            ensureComposerSendReady(localLex, false, scope);
          }
        } finally {
          internalCardFilling = false;
        }
        return curTxt;
      }
    }
    if (localLex.__lexicalEditor) {
      localLex._cdRestoredForCid = cid;
    }
    return curTxt;
  };

  const armTailCardSendDismiss = (scope, targetEmbed) => {
    const view =
      (scope && scope.getAttribute && scope.getAttribute("data-testid") === "conversation-view"
        ? scope
        : scope && scope.closest && scope.closest('[data-testid="conversation-view"]')) ||
      getActiveSwitchView();
    if (!view) return;
    const cid = getCascadeScopeId(view);
    const until = performance.now() + 380;
    let armedAny = false;
    const armOne = (embed) => {
      if (!embed || embed._cdForceHidden) return;
      const raw = getCanonicalEmbedRaw(embed);
      if (raw && isDecisionOrPatrolCardHtml(raw)) return;
      const isTransient = !!(raw && (isTurnWrapUpOnlyHtml(raw) || hasProposedTasksHtml(raw)));
      if (!isTransient && embed !== targetEmbed) return;
      const sig = raw ? getEmbedSigHash(cid, raw) : "";
      embed._cdPendingSendDismissUntil = until;
      embed._cdPendingSendDismissArmed = true;
      embed.setAttribute("data-cd-embed-dismissing", "1");
      if (embed._cdTailEmbed) {
        embed._cdTailEmbed._cdPendingSendDismissUntil = until;
        embed._cdTailEmbed.setAttribute("data-cd-embed-dismissing", "1");
      }
      if (sig) recordHandledKey(sig);
      armedAny = true;
    };
    const embeds = view.querySelectorAll('[data-testid="agent-embed"]');
    for (let i = 0; i < embeds.length; i++) armOne(embeds[i]);
    if (targetEmbed) armOne(targetEmbed);
    if (armedAny) {
      if (view._cdTailDismissTimer) window.clearTimeout(view._cdTailDismissTimer);
      view._cdTailDismissTimer = window.setTimeout(() => {
        view._cdTailDismissTimer = 0;
        if (view.isConnected) flushTailCardSendDismiss(view);
      }, 390);
    }
  };

  const flushTailCardSendDismiss = (scope) => {
    const view =
      (scope && scope.getAttribute && scope.getAttribute("data-testid") === "conversation-view"
        ? scope
        : scope && scope.closest && scope.closest('[data-testid="conversation-view"]')) ||
      getActiveSwitchView();
    if (!view) return;
    if (view._cdTailDismissTimer) {
      window.clearTimeout(view._cdTailDismissTimer);
      view._cdTailDismissTimer = 0;
    }
    const embeds = view.querySelectorAll('[data-testid="agent-embed"]');
    for (let i = 0; i < embeds.length; i++) {
      const embed = embeds[i];
      if (!embed) continue;
      if (embed._cdPendingSendDismissArmed || embed._cdPendingSendDismissUntil || embed.hasAttribute("data-cd-embed-dismissing")) {
        embed._cdPendingSendDismissArmed = false;
        embed._cdPendingSendDismissUntil = 0;
        embed.removeAttribute("data-cd-embed-dismissing");
        if (embed._cdTailEmbed) {
          embed._cdTailEmbed._cdPendingSendDismissUntil = 0;
          embed._cdTailEmbed.removeAttribute("data-cd-embed-dismissing");
        }
        embed._cdForceHidden = true;
        setEmbedHidden(embed, true);
      }
    }
    const invs = view.querySelectorAll(INV_EMBED_SEL);
    for (let j = 0; j < invs.length; j++) {
      const src = invs[j].getAttribute("data-cd-inv-src") || invs[j].textContent || "";
      if (TRANSIENT_EMBED_SRC_RE.test(src)) setInvalidEmbedHidden(invs[j], true);
    }
  };

  const dismissTransientTailCards = (scope) => {
    const view =
      (scope && scope.getAttribute && scope.getAttribute("data-testid") === "conversation-view"
        ? scope
        : scope && scope.closest && scope.closest('[data-testid="conversation-view"]')) ||
      getActiveSwitchView();
    if (!view) return;
    if (view._cdTailDismissTimer) {
      window.clearTimeout(view._cdTailDismissTimer);
      view._cdTailDismissTimer = 0;
    }
    const cid = getCascadeScopeId(view);
    const embeds = view.querySelectorAll('[data-testid="agent-embed"]');
    for (let i = 0; i < embeds.length; i++) {
      const embed = embeds[i];
      if (!embed || embed._cdForceHidden) continue;
      const raw = getCanonicalEmbedRaw(embed);
      if (!raw || isDecisionOrPatrolCardHtml(raw)) continue;
      if (isTurnWrapUpOnlyHtml(raw) || hasProposedTasksHtml(raw)) {
        const sig = getEmbedSigHash(cid, raw);
        embed._cdPendingSendDismissArmed = false;
        embed._cdPendingSendDismissUntil = 0;
        embed.removeAttribute("data-cd-embed-dismissing");
        if (embed._cdTailEmbed) {
          embed._cdTailEmbed._cdPendingSendDismissUntil = 0;
          embed._cdTailEmbed.removeAttribute("data-cd-embed-dismissing");
        }
        embed._cdForceHidden = true;
        if (sig) recordHandledKey(sig);
        setEmbedHidden(embed, true);
      }
    }
    const invs = view.querySelectorAll(INV_EMBED_SEL);
    for (let j = 0; j < invs.length; j++) {
      const src = invs[j].getAttribute("data-cd-inv-src") || invs[j].textContent || "";
      if (TRANSIENT_EMBED_SRC_RE.test(src)) setInvalidEmbedHidden(invs[j], true);
    }
  };

  const estimateEmbedFallbackHeight = (embed, afterAnswer) => {
    const raw = getCanonicalEmbedRaw(embed);
    if (!raw) return 112;
    const clean = stripMarkupNoiseForCardDetect(raw);
    if (isDecisionOrPatrolCardHtml(raw)) {
      const items = (clean.match(/\bdata-group\s*=|\bclass\s*=\s*["'][^"']*\b(?:item|subcard|q-card|question-box)\b/gi) || []).length;
      const opts = (clean.match(/\bclass\s*=\s*["'][^"']*\b(?:opt|opt-btn|option|choice)\b|\bdata-opt\s*=/gi) || []).length;
      return Math.min(1320, Math.max(240, 110 + Math.max(1, items) * 105 + Math.max(2, opts) * 46));
    }
    if (hasProposedTasksHtml(raw)) return 240;
    const hasRecapNode = /\b(?:data-turn-recap|class\s*=\s*["'][^"']*\b(?:tb-recap|recap)\b)/i.test(clean);
    const bodyOnly = clean.replace(/<head\b[\s\S]*?<\/head>/gi, " ").replace(/<button\b[\s\S]*?<\/button>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    let visualUnits = 0;
    for (let i = 0; i < bodyOnly.length; i++) {
      visualUnits += bodyOnly.charCodeAt(i) > 255 ? 2 : 1;
    }
    const lines = Math.min(3, Math.max(1, Math.ceil(visualUnits / 76)));
    return (afterAnswer || !hasRecapNode ? 72 : 96) + lines * 20;
  };

  const EMBED_HEIGHT_STORE_KEY = "graphite.embedHeights.v1";
  const embedHeightCacheBySig = new Map();
  const tailHeightByCid = new Map();
  let embedHeightSaveTimer = 0;
  const loadEmbedHeightCache = () => {
    try {
      const raw = window.localStorage && window.localStorage.getItem(EMBED_HEIGHT_STORE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.sigs)) {
        for (let i = 0; i < parsed.sigs.length; i++) {
          const entry = parsed.sigs[i];
          if (Array.isArray(entry) && typeof entry[0] === "string" && typeof entry[1] === "number" && entry[1] >= 24 && entry[1] <= 2400) {
            embedHeightCacheBySig.set(entry[0], entry[1]);
          }
        }
      }
      if (parsed && Array.isArray(parsed.cids)) {
        for (let i = 0; i < parsed.cids.length; i++) {
          const entry = parsed.cids[i];
          if (Array.isArray(entry) && typeof entry[0] === "string" && typeof entry[1] === "number" && entry[1] >= 24 && entry[1] <= 420) {
            tailHeightByCid.set(entry[0], entry[1]);
          }
        }
      }
    } catch {}
  };
  const flushEmbedHeightCache = () => {
    embedHeightSaveTimer = 0;
    try {
      if (!window.localStorage) return;
      const sigs = Array.from(embedHeightCacheBySig.entries()).slice(-180);
      const cids = Array.from(tailHeightByCid.entries()).slice(-80);
      window.localStorage.setItem(EMBED_HEIGHT_STORE_KEY, JSON.stringify({ sigs, cids }));
    } catch {}
  };
  const saveEmbedHeightCache = () => {
    if (embedHeightSaveTimer) return;
    embedHeightSaveTimer = window.setTimeout(flushEmbedHeightCache, 120);
  };
  loadEmbedHeightCache();

  const holdEmbedRoom = (embed, tailHost, heightPx) => {
    const clamped = Math.min(2400, Math.max(24, Math.ceil(heightPx || 0)));
    if (clamped < 24) return;
    const px = clamped + "px";
    const targets = [embed, tailHost];
    for (let i = 0; i < targets.length; i++) {
      const el = targets[i];
      if (!el || el.nodeType !== 1) continue;
      if (el.getAttribute("data-cd-embed-ready") === "1" || el.getAttribute("data-cd-embed-sized") === "1") continue;
      if (el.getAttribute("data-cd-embed-hidden") === "1") continue;
      if (el.style.getPropertyValue("--cd-embed-h") !== px) el.style.setProperty("--cd-embed-h", px);
      if (el.getAttribute("data-cd-embed-holding") !== "1") el.setAttribute("data-cd-embed-holding", "1");
    }
  };

  const clearSlotRoomHold = (slot) => {
    if (!slot || slot.nodeType !== 1) return;
    if (slot._cdRoomHoldTimer) {
      window.clearTimeout(slot._cdRoomHoldTimer);
      slot._cdRoomHoldTimer = 0;
    }
    if (slot.hasAttribute("data-cd-room-hold")) slot.removeAttribute("data-cd-room-hold");
    slot.style.removeProperty("--cd-room-h");
    syncTailSlotState(slot);
  };

  const EMBED_LOADING_PLACEHOLDER_SEL =
    '[data-turn-content="latest"] div.md-block-card.flex.items-center.justify-center[style*="height: 200px"]:not([data-testid])';

  const isPlaceholderAtAgentRespTail = (agentResp, placeholder) => {
    if (!agentResp || !placeholder) return false;
    const nodes = agentResp.querySelectorAll(
      '[data-markdown-root] > :not(style):not(script), [data-testid="tool-group-collapsible"], [data-testid="worked-for-collapsible"], [data-testid="step-plan"]'
    );
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n || n === placeholder || n.contains(placeholder) || placeholder.contains(n)) continue;
      if (n.offsetHeight <= 0) continue;
      if (placeholder.compareDocumentPosition(n) & 4) return false;
    }
    return true;
  };

  const syncPendingTailRoomHold = (view) => {
    if (!view || !view.isConnected) return;
    const cid = getCascadeScopeId(view);
    const latestTurn = view.querySelector('[data-turn-content="latest"]');
    const phs = latestTurn ? latestTurn.querySelectorAll(EMBED_LOADING_PLACEHOLDER_SEL) : [];
    const rawPh = phs.length ? phs[phs.length - 1] : null;
    const rawResp = rawPh && rawPh.closest && rawPh.closest('[data-testid="agent-response"]');
    const placeholder = rawPh && isPlaceholderAtAgentRespTail(rawResp, rawPh) ? rawPh : null;
    let agentResp = placeholder ? rawResp : null;
    if (!agentResp && latestTurn && cid && cid !== "global" && tailPoolByCid.has(cid)) {
      const resps = latestTurn.querySelectorAll('[data-testid="agent-response"]');
      if (resps.length) {
        const candResp = resps[resps.length - 1];
        if (
          candResp &&
          !candResp.querySelector('[data-testid="agent-embed"]') &&
          !candResp.querySelector('.cd-turn-tail-embed:not([data-cd-embed-hidden="1"])')
        ) {
          const recPeek = tailPoolByCid.get(cid);
          const candMd = candResp.querySelector("[data-markdown-root]");
          const candHead = candMd ? String(candMd.textContent || "").replace(/\s+/g, " ").trim().slice(0, 48) : "";
          if (recPeek && (!recPeek.respHead || (candHead && candHead === recPeek.respHead))) {
            agentResp = candResp;
          }
        }
      }
    }
    if (!placeholder && !agentResp) {
      view.querySelectorAll('.cd-turn-tail-slot[data-cd-room-hold="1"]').forEach((sl) => {
        clearSlotRoomHold(sl);
      });
      return;
    }
    if (!agentResp) return;
    const existingVisTail = agentResp.querySelector('.cd-turn-tail-embed:not([data-cd-embed-hidden="1"])');
    if (existingVisTail) return;
    const pooled = cid ? takePooledTailByCid(cid, getEmbedThemeMode()) : null;
    if (
      pooled &&
      pooled.tailEmbed &&
      !hasHandledKey(pooled.sig) &&
      getFollowingUserTurns(view, agentResp).length === 0
    ) {
      if (agentResp.getAttribute("data-cd-has-tail-slot") !== "1") {
        agentResp.setAttribute("data-cd-has-tail-slot", "1");
      }
      let slot = agentResp.querySelector(":scope > .cd-turn-tail-slot");
      if (!slot) {
        slot = document.createElement("div");
        slot.className = "cd-turn-tail-slot";
        slot.setAttribute("data-ag-plugin-ui", "1");
        slot.setAttribute("data-ag-no-i18n", "1");
        agentResp.appendChild(slot);
      }
      const te = pooled.tailEmbed;
      if (te._cdEnterTimer) {
        window.clearTimeout(te._cdEnterTimer);
        te._cdEnterTimer = 0;
      }
      if (te.hasAttribute("data-cd-tail-fade")) te.removeAttribute("data-cd-tail-fade");
      if (te.hasAttribute("data-cd-tail-enter")) te.removeAttribute("data-cd-tail-enter");
      if (te.hasAttribute("data-cd-embed-holding")) te.removeAttribute("data-cd-embed-holding");
      te._cdTailEntered = 1;
      te._cdPreAttachedCid = cid;
      te._cdPreAttachedAt = performance.now();
      movePreserveNode(slot, te);
      clearSlotRoomHold(slot);
      const pf = te.querySelector("iframe");
      if (pf) {
        pf._cdHostView = view;
        try {
          if (pf.contentWindow) knownEmbedFramesByWin.set(pf.contentWindow, pf);
        } catch {}
        pingFrameForSize(pf, te);
      }
      syncTailSlotState(slot);
      return;
    }
    if (!placeholder) {
      const staleSlot = agentResp.querySelector(':scope > .cd-turn-tail-slot[data-cd-room-hold="1"]');
      if (staleSlot) clearSlotRoomHold(staleSlot);
      return;
    }
    const heldH = (cid && tailHeightByCid.get(cid)) || 0;
    if (heldH < 24 || heldH > 420) return;
    if (agentResp.getAttribute("data-cd-has-tail-slot") !== "1") {
      agentResp.setAttribute("data-cd-has-tail-slot", "1");
    }
    let slot = agentResp.querySelector(":scope > .cd-turn-tail-slot");
    if (!slot) {
      slot = document.createElement("div");
      slot.className = "cd-turn-tail-slot";
      slot.setAttribute("data-ag-plugin-ui", "1");
      slot.setAttribute("data-ag-no-i18n", "1");
      agentResp.appendChild(slot);
    }
    const px = Math.min(420, Math.max(24, Math.ceil(heldH))) + "px";
    if (slot.style.getPropertyValue("--cd-room-h") !== px) slot.style.setProperty("--cd-room-h", px);
    if (slot.getAttribute("data-cd-room-hold") !== "1") slot.setAttribute("data-cd-room-hold", "1");
    syncTailSlotState(slot);
    if (slot._cdRoomHoldTimer) window.clearTimeout(slot._cdRoomHoldTimer);
    slot._cdRoomHoldTimer = window.setTimeout(() => {
      slot._cdRoomHoldTimer = 0;
      if (slot.isConnected && slot.hasAttribute("data-cd-room-hold")) {
        clearSlotRoomHold(slot);
      }
    }, 900);
  };

  const applyEmbedMeasuredHeight = (embed, tailHost, frame, rawHeight, sigHint, isProvisional) => {
    const clamped = Math.min(2400, Math.max(24, Math.ceil(rawHeight)));
    const px = clamped + "px";
    const effSig = sigHint || (frame && frame._cdStableId) || "";
    const activeCheck = tailHost || embed;
    if (
      isProvisional &&
      activeCheck &&
      activeCheck.nodeType === 1 &&
      activeCheck.getAttribute("data-cd-embed-sized") === "1" &&
      (activeCheck._cdMeasuredH || 0) >= 24
    ) {
      return;
    }
    if (!isProvisional && effSig && clamped >= 24) {
      if (embedHeightCacheBySig.size > 200) {
        const firstKey = embedHeightCacheBySig.keys().next().value;
        if (firstKey !== undefined) embedHeightCacheBySig.delete(firstKey);
      }
      const prevSigH = embedHeightCacheBySig.get(effSig);
      embedHeightCacheBySig.set(effSig, clamped);
      let dirtyCache = prevSigH !== clamped;
      if (
        tailHost &&
        tailHost.closest &&
        tailHost.closest('[data-turn-content="latest"]') &&
        tailHost.getAttribute("data-cd-embed-hidden") !== "1" &&
        clamped <= 420
      ) {
        const latestCid = getCascadeScopeId(tailHost);
        if (latestCid) {
          if (tailHeightByCid.get(latestCid) !== clamped) {
            if (tailHeightByCid.size > 90) {
              const firstCid = tailHeightByCid.keys().next().value;
              if (firstCid !== undefined) tailHeightByCid.delete(firstCid);
            }
            tailHeightByCid.set(latestCid, clamped);
            dirtyCache = true;
          }
        }
      }
      if (dirtyCache) saveEmbedHeightCache();
    }
    if (embed && embed.nodeType === 1) {
      if (embed.hasAttribute("data-cd-embed-holding")) embed.removeAttribute("data-cd-embed-holding");
      if (!isProvisional) {
        embed._cdMeasuredH = clamped;
        if (effSig) embed._cdSizedSig = effSig;
        if (embed.hasAttribute("data-cd-embed-provisional")) embed.removeAttribute("data-cd-embed-provisional");
        if (embed.getAttribute("data-cd-embed-sized") !== "1") {
          embed.setAttribute("data-cd-embed-sized", "1");
        }
      } else if (embed.getAttribute("data-cd-embed-sized") !== "1") {
        if (embed.getAttribute("data-cd-embed-provisional") !== "1") {
          embed.setAttribute("data-cd-embed-provisional", "1");
        }
      }
      if (embed.style.getPropertyValue("--cd-embed-h") !== px) {
        embed.style.setProperty("--cd-embed-h", px);
      }
      if (embed.getAttribute("data-cd-embed-ready") !== "1") {
        embed.setAttribute("data-cd-embed-ready", "1");
      }
    }
    if (tailHost && tailHost.nodeType === 1) {
      const wasHolding = tailHost.hasAttribute("data-cd-embed-holding");
      if (wasHolding) tailHost.removeAttribute("data-cd-embed-holding");
      const slotPar = tailHost.parentElement;
      if (slotPar && slotPar.hasAttribute && slotPar.hasAttribute("data-cd-room-hold")) {
        clearSlotRoomHold(slotPar);
      }
      if (!isProvisional) {
        tailHost._cdMeasuredH = clamped;
        if (effSig) tailHost._cdSizedSig = effSig;
        if (tailHost.hasAttribute("data-cd-embed-provisional")) tailHost.removeAttribute("data-cd-embed-provisional");
        if (tailHost.getAttribute("data-cd-embed-sized") !== "1") {
          tailHost.setAttribute("data-cd-embed-sized", "1");
        }
      } else if (tailHost.getAttribute("data-cd-embed-sized") !== "1") {
        if (tailHost.getAttribute("data-cd-embed-provisional") !== "1") {
          tailHost.setAttribute("data-cd-embed-provisional", "1");
        }
      }
      if (tailHost.style.getPropertyValue("--cd-embed-h") !== px) {
        tailHost.style.setProperty("--cd-embed-h", px);
      }
      if (tailHost.getAttribute("data-cd-embed-ready") !== "1") {
        tailHost.setAttribute("data-cd-embed-ready", "1");
        const wasSeenBefore = !!(effSig && seenTailSigs.has(effSig));
        if (effSig) seenTailSigs.add(effSig);
        if (!tailHost._cdTailEntered) {
          tailHost._cdTailEntered = 1;
          const thView = tailHost.closest && tailHost.closest('[data-testid="conversation-view"]');
          const nowT = performance.now();
          const recentlySwitched = !!(
            thView &&
            (thView.hasAttribute("data-cd-switching") ||
              thView.hasAttribute("data-cd-hydrating") ||
              settlingViews.has(thView) ||
              nowT - (thView._cdSwitchedAt || 0) < 1200)
          );
          if (
            thView &&
            !recentlySwitched &&
            !wasSeenBefore &&
            !wasHolding &&
            tailHost.closest('[data-turn-content="latest"]')
          ) {
            tailHost.setAttribute("data-cd-tail-enter", "1");
            tailHost._cdEnterTimer = window.setTimeout(() => {
              tailHost._cdEnterTimer = 0;
              if (tailHost.isConnected) tailHost.removeAttribute("data-cd-tail-enter");
            }, 240);
          }
        }
      } else if (effSig) {
        seenTailSigs.add(effSig);
      }
    }
    if (frame && frame.nodeType === 1) {
      if (!isProvisional) frame._cdHasMeasured = true;
      const curH = parseFloat(frame.style.height || "0") || 0;
      if (Math.abs(curH - clamped) > 1 || frame.style.minHeight !== "0px") {
        frame.style.height = px;
        frame.style.minHeight = "0px";
      }
      const p = frame.parentElement;
      if (p && p !== embed && p !== tailHost && !p.hasAttribute("data-testid") && p.style && p.style.minHeight) {
        p.style.height = px;
        p.style.minHeight = "0px";
      }
    }
    const anchorHost = tailHost || embed;
    const vp = anchorHost && anchorHost.closest && anchorHost.closest('[data-testid="autoscroll-viewport"]');
    if (vp && vp.isConnected) {
      const view = vp.closest && vp.closest('[data-testid="conversation-view"]');
      const now = performance.now();
      const navLocked = !!(view && (view._cdNavDetached || now < (view._cdNavGuardUntil || 0)));
      const content = getScrollContentEl(vp);
      const meta = content ? contentState.get(content) : null;
      const inSettle = !!(view && (view.hasAttribute("data-cd-switching") || view.hasAttribute("data-cd-hydrating") || settlingViews.has(view)));
      const recentUser = now - (vp._cdLastUserInputAt || 0) < 350;
      if (!navLocked && !recentUser && !isVpScrollCooling(vp, now) && (inSettle || (meta && meta.atBottom))) {
        vp._cdLastDomShiftAt = now;
        pinBottomExact(vp, content, meta, false);
      }
      if (view && !view._cdSwitchSettled && view.hasAttribute("data-cd-switching")) {
        stepSwitchSettle(view, true);
      }
    }
  };

  const pingFrameForSize = (frame, hostEl) => {
    if (!frame || !frame.isConnected) return;
    const checkHost = hostEl || frame._cdOrigEmbed || frame.parentElement;
    if (checkHost && checkHost.hasAttribute && checkHost.hasAttribute("data-cd-embed-hidden")) return;
    try {
      if (frame.contentWindow) {
        frame.contentWindow.postMessage({ type: "cd-embed-ping-size" }, "*");
      }
    } catch {}
  };

  const isOfflineSandboxFrame = (frame) => {
    if (!frame || !frame.getAttribute) return false;
    const sb = frame.getAttribute("sandbox") || "";
    return !!sb && sb.indexOf("allow-scripts") !== -1 && sb.indexOf("allow-popups") === -1;
  };

  const isPatchedWithOwnSizer = (html) =>
    typeof html === "string" &&
    (html.indexOf('id="cd-embed-lifecycle-v1"') !== -1 || html.indexOf('id="cd-embed-resize-v1"') !== -1);

  const armEmbedSizeWatch = (frame, embed, tailHost, forceRearm) => {
    if (!frame) return;
    const host = tailHost || embed;
    pingFrameForSize(frame, host);
    const nowArm = performance.now();
    const watchKey = (frame._cdStableId || "") + ":" + (frame.getAttribute("srcdoc") || "").length;
    if (
      !forceRearm &&
      frame._cdSizeWatchTimers &&
      frame._cdSizeWatchTimers.length > 0 &&
      frame._cdSizeWatchKey === watchKey &&
      nowArm - (frame._cdSizeWatchArmedAt || 0) < 4400
    ) {
      return;
    }
    if (frame._cdSizeWatchTimers) {
      for (let i = 0; i < frame._cdSizeWatchTimers.length; i++) {
        window.clearTimeout(frame._cdSizeWatchTimers[i]);
      }
    }
    frame._cdSizeWatchKey = watchKey;
    frame._cdSizeWatchArmedAt = nowArm;
    const delays = [35, 110, 280, 550, 1100, 1600, 2600, 4200];
    frame._cdSizeWatchTimers = delays.map((ms) =>
      window.setTimeout(() => {
        if (!frame.isConnected || frame._cdHealing) return;
        if (host && host.getAttribute && host.getAttribute("data-cd-embed-sized") === "1" && (host._cdMeasuredH || 0) >= 24) {
          return;
        }
        pingFrameForSize(frame, host);
        if (
          !host ||
          !host.isConnected ||
          host.hasAttribute("data-cd-embed-hidden") ||
          host.getAttribute("data-cd-embed-sized") === "1"
        ) {
          return;
        }
        const ownerRef = embed || (host && host._cdOrigEmbed) || host;
        const nativeH = (host._cdNativeResizeH || (ownerRef && ownerRef._cdNativeResizeH) || 0);
        let curSrcdoc = "";
        try {
          curSrcdoc = frame.srcdoc || frame.getAttribute("srcdoc") || "";
        } catch {}
        if (curSrcdoc.length <= 160) return;
        const hasOwnSizerScript = isPatchedWithOwnSizer(curSrcdoc);
        const deadOrUnloaded = !frame._cdLoaded || (hasOwnSizerScript && !frame._cdHasOwnSizer);
        if (
          deadOrUnloaded &&
          !frame._cdHasMeasured &&
          (ms === 550 || ms === 1600) &&
          (frame._cdHealCount || 0) < 2 &&
          !frame.getAttribute("src") &&
          !isOfflineSandboxFrame(frame) &&
          SRC_DOC_DESC &&
          typeof SRC_DOC_DESC.set === "function"
        ) {
          frame._cdHealCount = (frame._cdHealCount || 0) + 1;
          frame._cdLoaded = false;
          frame._cdHasMeasured = false;
          frame._cdHasOwnSizer = false;
          frame._cdHealing = true;
          try {
            frame.removeAttribute("srcdoc");
          } catch {}
          window.requestAnimationFrame(() => {
            window.requestAnimationFrame(() => {
              frame._cdHealing = false;
              if (!frame.isConnected) return;
              if (host.hasAttribute("data-cd-embed-hidden") || host.getAttribute("data-cd-embed-sized") === "1") return;
              writeNativeSrcdoc(frame, curSrcdoc);
              pingFrameForSize(frame, host);
            });
          });
          return;
        }
        if (host.getAttribute("data-cd-embed-ready") !== "1") {
          if (nativeH >= 40 && ms >= 280 && (!hasOwnSizerScript || frame._cdHealCount >= 1)) {
            applyEmbedMeasuredHeight(embed, tailHost, frame, nativeH, frame._cdStableId || "", true);
          } else if (frame._cdLoaded && ms >= 650 && !hasOwnSizerScript) {
            const fbH = estimateEmbedFallbackHeight(ownerRef);
            applyEmbedMeasuredHeight(embed, tailHost, frame, fbH, frame._cdStableId || "", true);
          } else if (ms >= 2600 && (frame._cdLoaded || ms >= 4200)) {
            const fbH = estimateEmbedFallbackHeight(ownerRef);
            applyEmbedMeasuredHeight(embed, tailHost, frame, fbH, frame._cdStableId || "", true);
          }
        }
      }, ms)
    );
  };

  const resetEmbedReadyIfUnsized = (hostEl, expectedSig) => {
    if (!hostEl || hostEl.nodeType !== 1) return;
    if (expectedSig && hostEl._cdSizedSig === expectedSig && (hostEl._cdMeasuredH || 0) >= 24 && hostEl.getAttribute("data-cd-embed-sized") === "1") {
      if (hostEl.getAttribute("data-cd-embed-ready") !== "1") hostEl.setAttribute("data-cd-embed-ready", "1");
      return;
    }
    hostEl._cdMeasuredH = 0;
    hostEl._cdSizedSig = "";
    if (hostEl.hasAttribute("data-cd-embed-sized")) hostEl.removeAttribute("data-cd-embed-sized");
    if (hostEl.hasAttribute("data-cd-embed-provisional")) hostEl.removeAttribute("data-cd-embed-provisional");
    if (hostEl.hasAttribute("data-cd-embed-ready")) hostEl.removeAttribute("data-cd-embed-ready");
    hostEl.style.removeProperty("--cd-embed-h");
  };

  const bindFrameLoadAlign = (frame, handler) => {
    if (!frame || typeof handler !== "function") return;
    if (frame._cdAlignLoadGen === _bus.gen) return;
    if (typeof frame._cdAlignLoadFn === "function") {
      try {
        frame.removeEventListener("load", frame._cdAlignLoadFn);
      } catch {}
    }
    const wrapped = () => {
      if (_bus.gen !== window.__cdPatchGen) return;
      frame._cdLoaded = true;
      handler();
    };
    frame._cdAlignLoadGen = _bus.gen;
    frame._cdAlignLoadFn = wrapped;
    frame._cdAlignBound = true;
    frame.addEventListener("load", wrapped);
  };

  const syncEmbedLifecycleForView = (view, singleEmbed) => {
    if (_bus.gen !== window.__cdPatchGen || !view) return;
    if (!singleEmbed) {
      syncInvalidEmbeds(view);
      const scopeCidNow = getCascadeScopeId(view);
      const nowPre = performance.now();
      view.querySelectorAll(".cd-turn-tail-embed").forEach((te) => {
        const origGone = !te._cdOrigEmbed || !te._cdOrigEmbed.isConnected || !view.contains(te._cdOrigEmbed);
        if (origGone) {
          const ownerResp = te.closest && te.closest('[data-testid="agent-response"]');
          const keepPreAttach = !!(
            te._cdPreAttachedCid &&
            te._cdPreAttachedCid === scopeCidNow &&
            nowPre - (te._cdPreAttachedAt || 0) < 1500 &&
            ownerResp &&
            ownerResp.isConnected &&
            view.contains(ownerResp) &&
            te.getAttribute("data-cd-embed-hidden") !== "1" &&
            !(te._cdEmbedSig && hasHandledKey(te._cdEmbedSig)) &&
            getFollowingUserTurns(view, ownerResp).length === 0
          );
          const keepVirt =
            keepPreAttach ||
            !!(
              te._cdFromVirt &&
              ownerResp &&
              ownerResp.isConnected &&
              view.contains(ownerResp) &&
              te.getAttribute("data-cd-embed-hidden") !== "1" &&
              !(te._cdEmbedSig && hasHandledKey(te._cdEmbedSig)) &&
              getFollowingUserTurns(view, ownerResp).length === 0
            );
          if (!keepVirt) {
            const par = te.parentElement;
            te.remove();
            if (par) syncTailSlotState(par);
          }
        }
      });
      view.querySelectorAll(".cd-turn-tail-slot").forEach((sl) => syncTailSlotState(sl));
      syncPendingTailRoomHold(view);
    }
    const cid = getCascadeScopeId(view);
    const allViewEmbeds = singleEmbed ? [singleEmbed] : view.querySelectorAll('[data-testid="agent-embed"]');
    const embeds = allViewEmbeds;
    const curComposerText = maybeRestoreCardDraftForView(view, cid, embeds.length > 0);
    if (!embeds.length) return;
    const isBusy = !!view.querySelector(
      '[data-testid="send-button-loading"], [data-testid="send-button-pending"], [data-testid="input-cancel-button"], [data-testid="agent-loading"]'
    );
    const themeMode = getEmbedThemeMode();
    for (let i = 0; i < embeds.length; i++) {
      const embed = embeds[i];
      if (!embed) continue;
      if (embed._cdPendingSendDismissUntil && performance.now() < embed._cdPendingSendDismissUntil) {
        if (getFollowingUserTurns(view, embed).length === 0) continue;
        embed._cdPendingSendDismissArmed = false;
        embed._cdPendingSendDismissUntil = 0;
        embed.removeAttribute("data-cd-embed-dismissing");
        if (embed._cdTailEmbed) {
          embed._cdTailEmbed._cdPendingSendDismissUntil = 0;
          embed._cdTailEmbed.removeAttribute("data-cd-embed-dismissing");
        }
        embed._cdForceHidden = true;
        setEmbedHidden(embed, true);
        continue;
      }
      if (embed._cdForceHidden) {
        setEmbedHidden(embed, true);
        continue;
      }
      const origFrame = embed.querySelector(
        'iframe[data-testid="agent-embed-iframe"], iframe[data-testid="artifact-dynamic-ui-iframe"], iframe'
      );
      if (origFrame && origFrame._cdHealing) continue;
      if (origFrame) {
        registerEmbedFrame(origFrame, embed);
        bindFrameLoadAlign(origFrame, () => {
          registerEmbedFrame(origFrame, embed);
          const v = embed.closest && embed.closest('[data-testid="conversation-view"]');
          if (v) syncEmbedLifecycleForView(v, embed);
          else normalizeGraphiteCardEmbed(embed);
        });
        if (origFrame.getAttribute("src") && embed.getAttribute("data-cd-embed-ready") !== "1") {
          embed.setAttribute("data-cd-embed-ready", "1");
        }
      }
      const raw = getCanonicalEmbedRaw(embed);
      if (!raw) continue;
      if (!isInteractiveActionCardHtml(raw)) {
        if (origFrame) patchPassiveFrameSrcdoc(origFrame, raw, embed);
        continue;
      }
      const embedSigHash = getEmbedSigHash(cid, raw);
      if (embedSigHash && hasHandledKey(embedSigHash)) {
        embed._cdForceHidden = true;
        setEmbedHidden(embed, true);
        continue;
      }
      const followingTurns = getFollowingUserTurns(view, embed);
      const followingTurn = followingTurns.length > 0;
      if (isTurnWrapUpOnlyHtml(raw) || hasProposedTasksHtml(raw)) {
        if (followingTurn) {
          embed._cdForceHidden = true;
          if (embedSigHash) recordHandledKey(embedSigHash);
          setEmbedHidden(embed, true);
          continue;
        }
      } else {
        if (followingTurns.length >= 2) {
          embed._cdForceHidden = true;
          if (embedSigHash) recordHandledKey(embedSigHash);
          setEmbedHidden(embed, true);
          continue;
        }
        if (followingTurns.length === 1) {
          const replyLower = String(followingTurns[0].textContent || "").toLowerCase();
          const idTokens = extractCardIdentityTokens(raw);
          let matchedOwn = false;
          for (let t = 0; t < idTokens.length; t++) {
            if (replyLower.indexOf(idTokens[t]) !== -1) {
              matchedOwn = true;
              break;
            }
          }
          const replyTargetsSpecificId =
            /\b\d{7,15}\b/.test(replyLower) ||
            /\b[a-z]{1,6}-[a-z0-9]{3,20}(?:-[a-z0-9]{2,12})?\b/.test(replyLower) ||
            /(?:^|[\s\n(（])[1-9][a-f](?=$|[\s:：)）.,，])/i.test(replyLower);
          if (matchedOwn || !idTokens.length || !replyTargetsSpecificId) {
            embed._cdForceHidden = true;
            if (embedSigHash) recordHandledKey(embedSigHash);
            setEmbedHidden(embed, true);
            continue;
          }
        }
      }
      const docked = shouldDockCardToTurnTail(embed, raw) ? ensureDockedTailEmbed(embed, embedSigHash) : null;
      const frame =
        (docked && docked.frame) ||
        embed.querySelector('iframe[data-testid="agent-embed-iframe"], iframe[data-testid="artifact-dynamic-ui-iframe"], iframe');
      if (frame && embedSigHash) frame._cdStableId = embedSigHash;
      const agentResp = embed.closest && embed.closest('[data-testid="agent-response"]');
      const afterAnswer = !!(agentResp && isTurnWrapUpOnlyHtml(raw) && detectPrecedingProse(agentResp, embed));
      const isDecisionCard = isDecisionOrPatrolCardHtml(raw);
      if (frame) {
        registerEmbedFrame(frame, embed);
        patchCardFrameSrcdoc(frame, raw, embed, afterAnswer, docked && docked.tailEmbed);
        bindFrameLoadAlign(frame, () => {
          const curEmbed = frame._cdOrigEmbed || embed;
          const curTail = (frame.closest && frame.closest(".cd-turn-tail-embed")) || null;
          registerEmbedFrame(frame, curEmbed);
          pingFrameForSize(frame, curTail || curEmbed);
          const v =
            (curEmbed && curEmbed.closest && curEmbed.closest('[data-testid="conversation-view"]')) ||
            (curTail && curTail.closest && curTail.closest('[data-testid="conversation-view"]'));
          if (v) syncEmbedLifecycleForView(v, curEmbed && curEmbed.isConnected ? curEmbed : null);
        });
        const activeHost = (docked && docked.tailEmbed) || embed;
        if (!frame.getAttribute("src") && activeHost.getAttribute("data-cd-embed-sized") !== "1") {
          armEmbedSizeWatch(frame, embed, docked && docked.tailEmbed);
        }
      }
      if (!embed._cdForceHidden && (embed.hasAttribute("data-cd-embed-hidden") || (docked && docked.tailEmbed.hasAttribute("data-cd-embed-hidden")))) {
        setEmbedHidden(embed, false);
      }
      if (frame && frame.contentWindow) {
        const usedPrefixes = collectFollowingUserPrefixes(view, embed, followingTurns);
        const embedKey = embedSigHash || frame._cdStableId || frame._cdSlotId || "";
        const selState = collectActiveEmbedSelection(cid, embedKey, curComposerText);
        try {
          frame.contentWindow.postMessage(
            {
              type: "cd-embed-sync-state",
              hasFollowingTurn: followingTurn && !isDecisionCard,
              afterAnswer,
              isBusy,
              usedPrefixes,
              handledHashes: handledLedgerList,
              activeSubGroups: selState.activeSubGroups,
              activeSlots: selState.activeSlots,
              composerText: isDecisionCard ? curComposerText : "",
              theme: themeMode
            },
            "*"
          );
        } catch {}
      }
    }
  };

  const buildPatchedPassiveSrcdoc = (baseRaw, ownerEmbed, frame) => {
    if (!baseRaw) return null;
    const themeMode = getEmbedThemeMode();
    const cidScope = getCascadeScopeId(ownerEmbed || frame);
    const embedSig = getEmbedSigHash(cidScope, baseRaw);
    const styleBlock =
      '<style id="cd-embed-scheme-v1" data-cd-scheme-rev="' +
      EMBED_SCHEME_REV +
      '" data-cd-embed-theme="' +
      themeMode +
      '">:root,html,body{color-scheme:' +
      (themeMode === "light" ? "light" : "dark") +
      "!important;}html,body{height:auto!important;min-height:0!important;background:transparent!important;background-color:transparent!important;}</style>";
    const resizeScript =
      '<script id="cd-embed-resize-v1">(function(){var SIG=' +
      JSON.stringify(embedSig || "") +
      ',lastH=0,ra=false;function mh(){if(!document.body)return 0;var b=document.body,br=b.getBoundingClientRect?b.getBoundingClientRect():null;var maxB=br?Math.ceil(br.height):0;var bTop=br?br.top:0;var kids=b.children;for(var i=0;i<kids.length;i++){var ch=kids[i],tg=ch.tagName;if(tg==="SCRIPT"||tg==="STYLE"||tg==="LINK"||ch.hidden)continue;var cs=window.getComputedStyle?window.getComputedStyle(ch):null;if(cs&&cs.display==="none")continue;var cr=ch.getBoundingClientRect?ch.getBoundingClientRect():null;if(cr&&cr.height>0){var mb=cs?parseFloat(cs.marginBottom)||0:0;var endY=Math.ceil(cr.bottom-bTop+mb);if(endY>maxB)maxB=endY;}}var sh=Math.ceil(b.scrollHeight||0),oh=Math.ceil(b.offsetHeight||0);var raw=Math.max(maxB,oh);if(sh>raw&&sh-raw<=48)raw=sh;return raw;}function retry0(){if(ra)return;ra=true;var ds=[80,240,650,1500,3000];for(var i=0;i<ds.length;i++){(function(ms,last){window.setTimeout(function(){if(last)ra=false;if(lastH<16)r(true);},ms);})(ds[i],i===ds.length-1);}}function r(force){if(!document.body)return;var h=mh();if(h>=16){if(force===true||Math.abs(h-lastH)>1){lastH=h;try{window.parent.postMessage({type:"cd-embed-size",height:h,sig:SIG},"*");}catch(e){}}}else{retry0();}}function boot(){r(true);if(typeof ResizeObserver==="function"&&document.body){try{new ResizeObserver(function(){r(false);}).observe(document.body);}catch(e){}}if(typeof IntersectionObserver==="function"&&document.body){try{new IntersectionObserver(function(es){for(var i=0;i<es.length;i++){if(es[i].isIntersecting){r(true);break;}}}).observe(document.body);}catch(e){}}window.setTimeout(function(){r(false);},30);window.setTimeout(function(){r(false);},140);}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();window.addEventListener("load",function(){r(true);});window.addEventListener("focus",function(){r(true);});window.addEventListener("pageshow",function(){r(true);});document.addEventListener("visibilitychange",function(){if(!document.hidden)r(true);});window.addEventListener("message",function(ev){var d=ev&&ev.data;if(d&&d.type==="cd-embed-ping-size"){r(true);if(typeof requestAnimationFrame==="function")requestAnimationFrame(function(){r(false);});}});})();<' +
      "/script>";
    const closeHead = findSafeCloseHeadIndex(baseRaw);
    let patched =
      closeHead !== -1
        ? baseRaw.slice(0, closeHead) + styleBlock + baseRaw.slice(closeHead)
        : styleBlock + baseRaw;
    const closeBody = patched.lastIndexOf("</body>");
    patched =
      closeBody !== -1
        ? patched.slice(0, closeBody) + resizeScript + patched.slice(closeBody)
        : patched + resizeScript;
    return { patched, embedSig, themeMode };
  };

  const buildPatchedCardSrcdoc = (baseRaw, ownerEmbed, frame, afterAnswer) => {
    if (!baseRaw || !isInteractiveActionCardHtml(baseRaw)) return null;
    const sanitizedRaw = baseRaw.replace(/https:\/\/fonts\.googleapis\.com\/css2\?[^"'\s)]+/g, "data:text/css,");
    const themeMode = getEmbedThemeMode();
    const cidScope = getCascadeScopeId(ownerEmbed || frame);
    const embedSig = getEmbedSigHash(cidScope, sanitizedRaw);
    const styleBlock = buildEmbedAlignStyle(themeMode);
    const scriptBlock = buildEmbedLifecycleScript(themeMode, cidScope, embedSig, !!afterAnswer);
    const closeHead = findSafeCloseHeadIndex(sanitizedRaw);
    let patched =
      closeHead !== -1
        ? sanitizedRaw.slice(0, closeHead) + styleBlock + sanitizedRaw.slice(closeHead)
        : styleBlock + sanitizedRaw;
    const closeBody = patched.lastIndexOf("</body>");
    patched =
      closeBody !== -1
        ? patched.slice(0, closeBody) + scriptBlock + patched.slice(closeBody)
        : patched + scriptBlock;
    return { patched, embedSig, themeMode, sanitizedRaw };
  };

  interceptEmbedSrcdocSet = (frame, rawVal) => {
    if (_bus.gen !== window.__cdPatchGen || !frame || frame.nodeType !== 1 || typeof rawVal !== "string" || !rawVal) {
      return { skip: false, val: rawVal };
    }
    const tid = frame.getAttribute ? frame.getAttribute("data-testid") || "" : "";
    const isTailFrame = !!(frame.classList && frame.classList.contains("cd-turn-tail-iframe"));
    const isTargetEmbedFrame =
      tid === "agent-embed-iframe" ||
      tid === "artifact-dynamic-ui-iframe" ||
      isTailFrame ||
      !!(frame.parentElement && frame.parentElement.getAttribute && frame.parentElement.getAttribute("data-testid") === "agent-embed");
    if (!isTargetEmbedFrame) return { skip: false, val: rawVal };
    const minRev = Number(EMBED_ALIGN_REV) || 0;
    const mRev = /data-cd-align-rev="(\d+)"/.exec(rawVal);
    if (mRev) {
      if (Number(mRev[1]) < minRev) return { skip: true, val: rawVal };
      return { skip: false, val: rawVal };
    }
    if (rawVal.indexOf('id="cd-embed-scheme-v1" data-cd-scheme-rev="' + EMBED_SCHEME_REV + '"') !== -1) {
      return { skip: false, val: rawVal };
    }
    if (isTailFrame || isOfflineSandboxFrame(frame)) return { skip: false, val: rawVal };
    const ownerEmbed =
      frame._cdOrigEmbed ||
      (frame.closest && frame.closest('[data-testid="agent-embed"]')) ||
      null;
    if (!ownerEmbed) return { skip: false, val: rawVal };
    const clean = stripInjectedEmbedPatches(rawVal);
    if (!clean) return { skip: false, val: rawVal };
    const sb = frame.getAttribute("sandbox");
    if (sb) ownerEmbed._cdOrigSandbox = sb;
    if (isInteractiveActionCardHtml(clean)) {
      if (shouldDockCardToTurnTail(ownerEmbed, clean)) {
        ownerEmbed._cdRawCache = { rawKey: rawVal, clean };
        return { skip: false, val: rawVal };
      }
      const agentResp = ownerEmbed.closest && ownerEmbed.closest('[data-testid="agent-response"]');
      const afterAnswer = !!(agentResp && isTurnWrapUpOnlyHtml(clean) && detectPrecedingProse(agentResp, ownerEmbed));
      const built = buildPatchedCardSrcdoc(clean, ownerEmbed, frame, afterAnswer);
      if (built && built.patched) {
        const prevAttr = frame.getAttribute ? frame.getAttribute("srcdoc") || "" : "";
        if (
          prevAttr === built.patched &&
          frame._cdHasOwnSizer &&
          ownerEmbed.getAttribute("data-cd-embed-sized") === "1"
        ) {
          ownerEmbed._cdRawCache = { rawKey: built.patched, clean };
          return { skip: true, val: rawVal };
        }
        ownerEmbed._cdRawCache = { rawKey: built.patched, clean };
        if (built.embedSig && frame._cdStableId && frame._cdStableId !== built.embedSig) {
          resetEmbedReadyIfUnsized(ownerEmbed, built.embedSig);
        }
        if (built.embedSig) frame._cdStableId = built.embedSig;
        frame._cdLoaded = false;
        frame._cdHasMeasured = false;
        frame._cdHasOwnSizer = false;
        frame._cdHealing = false;
        frame._cdHealCount = 0;
        registerEmbedFrame(frame, ownerEmbed);
        bindFrameLoadAlign(frame, () => {
          registerEmbedFrame(frame, ownerEmbed);
          pingFrameForSize(frame, ownerEmbed);
          const v = ownerEmbed.closest && ownerEmbed.closest('[data-testid="conversation-view"]');
          if (v) syncEmbedLifecycleForView(v, ownerEmbed.isConnected ? ownerEmbed : null);
        });
        const alreadyHandled = !!(built.embedSig && hasHandledKey(built.embedSig));
        if (!alreadyHandled) {
          const cachedH = built.embedSig ? embedHeightCacheBySig.get(built.embedSig) : 0;
          if (cachedH >= 24) holdEmbedRoom(ownerEmbed, null, cachedH);
          armEmbedSizeWatch(frame, ownerEmbed, null, true);
        }
        return { skip: false, val: built.patched };
      }
      return { skip: false, val: rawVal };
    }
    const builtPassive = buildPatchedPassiveSrcdoc(clean, ownerEmbed, frame);
    if (builtPassive && builtPassive.patched) {
      const prevAttrP = frame.getAttribute ? frame.getAttribute("srcdoc") || "" : "";
      if (
        prevAttrP === builtPassive.patched &&
        frame._cdHasOwnSizer &&
        ownerEmbed.getAttribute("data-cd-embed-sized") === "1"
      ) {
        ownerEmbed._cdRawCache = { rawKey: builtPassive.patched, clean };
        return { skip: true, val: rawVal };
      }
      ownerEmbed._cdRawCache = { rawKey: builtPassive.patched, clean };
      if (builtPassive.embedSig && frame._cdStableId && frame._cdStableId !== builtPassive.embedSig) {
        resetEmbedReadyIfUnsized(ownerEmbed, builtPassive.embedSig);
      }
      if (builtPassive.embedSig) frame._cdStableId = builtPassive.embedSig;
      frame._cdLoaded = false;
      frame._cdHasMeasured = false;
      frame._cdHasOwnSizer = false;
      frame._cdHealing = false;
      frame._cdHealCount = 0;
      registerEmbedFrame(frame, ownerEmbed);
      bindFrameLoadAlign(frame, () => {
        registerEmbedFrame(frame, ownerEmbed);
        pingFrameForSize(frame, ownerEmbed);
      });
      const cachedP = builtPassive.embedSig ? embedHeightCacheBySig.get(builtPassive.embedSig) : 0;
      if (cachedP >= 24) holdEmbedRoom(ownerEmbed, null, cachedP);
      armEmbedSizeWatch(frame, ownerEmbed, null, true);
      return { skip: false, val: builtPassive.patched };
    }
    return { skip: false, val: rawVal };
  };

  const patchPassiveFrameSrcdoc = (frame, explicitBaseRaw, ownerEmbed) => {
    if (!frame || frame.nodeType !== 1 || frame._cdHealing) return;
    if (frame.getAttribute("src")) {
      if (ownerEmbed && ownerEmbed.getAttribute("data-cd-embed-ready") !== "1") {
        ownerEmbed.setAttribute("data-cd-embed-ready", "1");
      }
      return;
    }
    if (isOfflineSandboxFrame(frame)) {
      if (ownerEmbed && ownerEmbed.getAttribute("data-cd-embed-sized") !== "1") {
        armEmbedSizeWatch(frame, ownerEmbed, null);
      }
      return;
    }
    const themeMode = getEmbedThemeMode();
    const expectedTag =
      'id="cd-embed-scheme-v1" data-cd-scheme-rev="' + EMBED_SCHEME_REV + '" data-cd-embed-theme="' + themeMode + '"';
    let curFrameRaw = "";
    try {
      curFrameRaw = frame.srcdoc || frame.getAttribute("srcdoc") || "";
    } catch {}
    if (curFrameRaw && curFrameRaw.indexOf(expectedTag) !== -1) {
      if (ownerEmbed && ownerEmbed.getAttribute("data-cd-embed-sized") !== "1") {
        armEmbedSizeWatch(frame, ownerEmbed, null);
      }
      return;
    }
    const raw = explicitBaseRaw || curFrameRaw;
    if (!raw) return;
    const baseRaw = stripInjectedEmbedPatches(raw);
    const built = buildPatchedPassiveSrcdoc(baseRaw, ownerEmbed, frame);
    if (!built) return;
    if (built.embedSig) frame._cdStableId = built.embedSig;
    if (ownerEmbed) resetEmbedReadyIfUnsized(ownerEmbed, built.embedSig);
    const cachedPassiveH = built.embedSig ? embedHeightCacheBySig.get(built.embedSig) : 0;
    if (cachedPassiveH >= 24) {
      holdEmbedRoom(ownerEmbed, null, cachedPassiveH);
    }
    frame._cdLoaded = false;
    frame._cdHasMeasured = false;
    frame._cdHasOwnSizer = false;
    frame._cdHealCount = 0;
    try {
      frame.srcdoc = built.patched;
    } catch {}
    armEmbedSizeWatch(frame, ownerEmbed, null, true);
  };

  const patchCardFrameSrcdoc = (frame, explicitBaseRaw, ownerEmbed, afterAnswer, tailHost) => {
    if (_bus.gen !== window.__cdPatchGen || !frame || frame.nodeType !== 1 || frame._cdHealing) return;
    if (frame.getAttribute("src")) {
      if (ownerEmbed && ownerEmbed.getAttribute("data-cd-embed-ready") !== "1") {
        ownerEmbed.setAttribute("data-cd-embed-ready", "1");
      }
      return;
    }
    if (isOfflineSandboxFrame(frame)) {
      const activeOff = tailHost || ownerEmbed;
      if (activeOff && activeOff.getAttribute("data-cd-embed-sized") !== "1") {
        armEmbedSizeWatch(frame, ownerEmbed, tailHost);
      }
      return;
    }
    let curFrameRaw = "";
    try {
      curFrameRaw = frame.srcdoc || frame.getAttribute("srcdoc") || "";
    } catch {}
    const activeHost = tailHost || ownerEmbed;
    const curRevM = curFrameRaw ? /data-cd-align-rev="(\d+)"/.exec(curFrameRaw) : null;
    if (
      curRevM &&
      Number(curRevM[1]) >= Number(EMBED_ALIGN_REV) &&
      (!afterAnswer || curFrameRaw.indexOf('data-cd-after-answer","1"') !== -1)
    ) {
      if (activeHost && activeHost.getAttribute("data-cd-embed-sized") !== "1") {
        armEmbedSizeWatch(frame, ownerEmbed, tailHost);
      }
      return;
    }
    const raw = explicitBaseRaw || curFrameRaw;
    if (!raw) return;
    const baseRaw = raw.indexOf("cd-embed-align-v1") !== -1 ? stripInjectedEmbedPatches(raw) : raw;
    const built = buildPatchedCardSrcdoc(baseRaw, ownerEmbed, frame, !!afterAnswer);
    if (!built) return;
    if (built.embedSig) frame._cdStableId = built.embedSig;
    if (ownerEmbed) resetEmbedReadyIfUnsized(ownerEmbed, built.embedSig);
    if (tailHost) resetEmbedReadyIfUnsized(tailHost, built.embedSig);
    const cachedCardH = built.embedSig ? embedHeightCacheBySig.get(built.embedSig) : 0;
    if (cachedCardH >= 24) {
      holdEmbedRoom(ownerEmbed, tailHost, cachedCardH);
    } else if (isTurnWrapUpOnlyHtml(built.sanitizedRaw) || hasProposedTasksHtml(built.sanitizedRaw)) {
      const estH = estimateEmbedFallbackHeight(ownerEmbed, !!afterAnswer);
      if (estH >= 24) holdEmbedRoom(ownerEmbed, tailHost, estH);
    }
    frame._cdLoaded = false;
    frame._cdHasMeasured = false;
    frame._cdHasOwnSizer = false;
    frame._cdHealCount = 0;
    try {
      frame.srcdoc = built.patched;
    } catch {}
    armEmbedSizeWatch(frame, ownerEmbed, tailHost, true);
  };

  const normalizeGraphiteCardEmbed = (embed) => {
    if (_bus.gen !== window.__cdPatchGen || !embed || !embed.querySelector) return;
    const view = embed.closest && embed.closest('[data-testid="conversation-view"]');
    if (view) {
      syncEmbedLifecycleForView(view, embed);
      return;
    }
    const origFrame = embed.querySelector('iframe[data-testid="agent-embed-iframe"], iframe[data-testid="artifact-dynamic-ui-iframe"], iframe');
    if (origFrame) {
      registerEmbedFrame(origFrame, embed);
      bindFrameLoadAlign(origFrame, () => normalizeGraphiteCardEmbed(embed));
      if (origFrame.getAttribute("src") && embed.getAttribute("data-cd-embed-ready") !== "1") {
        embed.setAttribute("data-cd-embed-ready", "1");
      }
    }
    const raw = getCanonicalEmbedRaw(embed);
    if (!raw) return;
    if (!isInteractiveActionCardHtml(raw)) {
      if (origFrame) patchPassiveFrameSrcdoc(origFrame, raw, embed);
      return;
    }
    const docked =
      !embed._cdForceHidden && shouldDockCardToTurnTail(embed, raw)
        ? ensureDockedTailEmbed(embed)
        : null;
    const frame = (docked && docked.frame) || origFrame;
    if (!frame) return;
    const agentResp = embed.closest && embed.closest('[data-testid="agent-response"]');
    const afterAnswer = !!(agentResp && isTurnWrapUpOnlyHtml(raw) && detectPrecedingProse(agentResp, embed));
    patchCardFrameSrcdoc(frame, raw, embed, afterAnswer, docked && docked.tailEmbed);
  };

  const evalEmbeds = (root) => {
    const ownEmbed =
      root &&
      root.nodeType === 1 &&
      ((root.getAttribute && root.getAttribute("data-testid") === "agent-embed" ? root : null) ||
        (root.closest && root.closest('[data-testid="agent-embed"]')));
    const scope = root && root.querySelectorAll ? root : document;
    const list = ownEmbed ? [ownEmbed] : scope.querySelectorAll('[data-testid="agent-embed"]');
    list.forEach((embed) => {
      normalizeGraphiteCardEmbed(embed);
      const vp = embed.closest('[data-testid="autoscroll-viewport"]');
      if (!vp) return;
      const room = vp.getBoundingClientRect().right - embed.getBoundingClientRect().right;
      const ok = room >= 56;
      if (ok !== embed.hasAttribute("data-cd-gutter")) {
        if (ok) embed.setAttribute("data-cd-gutter", "");
        else embed.removeAttribute("data-cd-gutter");
      }
      seenEmbeds.add(embed);
    });
  };
