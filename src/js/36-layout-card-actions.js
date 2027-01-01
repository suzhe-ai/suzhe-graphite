  const placeCaretAtLexicalEnd = (lexEl) => {
    try {
      lexEl.focus({ preventScroll: true });
      const sel = window.getSelection && window.getSelection();
      if (sel) {
        sel.selectAllChildren(lexEl);
        sel.collapseToEnd();
      }
    } catch {}
  };

  const mutateLexicalViaUpdate = (ed, rawText) => {
    if (!ed || typeof ed.update !== "function" || !ed._nodes || typeof ed._nodes.get !== "function") {
      return false;
    }
    const pEntry = ed._nodes.get("paragraph");
    const tEntry = ed._nodes.get("text");
    if (!pEntry || !pEntry.klass || !tEntry || !tEntry.klass) return false;
    let ok = false;
    try {
      ed.update(
        () => {
          const st = ed._pendingEditorState || ed._editorState;
          const root = st && st._nodeMap && st._nodeMap.get("root");
          const wRoot = root && typeof root.getWritable === "function" ? root.getWritable() : root;
          if (!wRoot || typeof wRoot.clear !== "function") return;
          wRoot.clear();
          const lines = rawText ? String(rawText).split("\n") : [""];
          for (let i = 0; i < lines.length; i++) {
            const pNode = new pEntry.klass();
            if (lines[i]) pNode.append(new tEntry.klass(lines[i]));
            wRoot.append(pNode);
          }
          if (typeof wRoot.selectEnd === "function") {
            try {
              wRoot.selectEnd();
            } catch {}
          }
          ok = true;
        },
        { discrete: true }
      );
    } catch {}
    if (ok) flushAllPatchedEditors();
    return ok;
  };

  const fillPlainTextIntoLexical = (lexEl, textToFill, replaceExisting) => {
    const cleanText = String(textToFill == null ? "" : textToFill).replace(/\r\n/g, "\n").trim();
    if (!cleanText || !lexEl) return false;
    if (!replaceExisting) {
      const okAppend = insertPlainTextIntoLexical(lexEl, cleanText, false);
      if (okAppend) placeCaretAtLexicalEnd(lexEl);
      return okAppend;
    }
    const ed = lexEl.__lexicalEditor;
    if (mutateLexicalViaUpdate(ed, cleanText)) {
      placeCaretAtLexicalEnd(lexEl);
      return true;
    }
    if (applyTextViaLexicalState(ed, cleanText, "replace")) {
      placeCaretAtLexicalEnd(lexEl);
      return true;
    }
    try {
      lexEl.focus({ preventScroll: true });
      const sel = window.getSelection && window.getSelection();
      if (sel) {
        const rng = document.createRange();
        rng.selectNodeContents(lexEl);
        sel.removeAllRanges();
        sel.addRange(rng);
      }
    } catch {}
    if (ed && ed._commands instanceof Map) {
      for (const [cmd] of ed._commands.entries()) {
        if (cmd && cmd.type === "CONTROLLED_TEXT_INSERTION_COMMAND") {
          try {
            ed.dispatchCommand(cmd, cleanText);
            placeCaretAtLexicalEnd(lexEl);
            return true;
          } catch {}
        }
      }
    }
    const headProbe = cleanText.split("\n")[0].slice(0, 24);
    try {
      if (
        document.execCommand &&
        document.execCommand("insertText", false, cleanText) &&
        (lexEl.textContent || "").indexOf(headProbe) !== -1
      ) {
        placeCaretAtLexicalEnd(lexEl);
        return true;
      }
    } catch {}
    internalBypassPaste = true;
    try {
      const dt = new DataTransfer();
      dt.setData("text/plain", cleanText);
      const pasted = !lexEl.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
      if (!pasted || (lexEl.textContent || "").indexOf(headProbe) === -1) {
        lexEl.textContent = cleanText;
        lexEl.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertFromPaste", data: cleanText }));
      }
      placeCaretAtLexicalEnd(lexEl);
      return true;
    } catch {} finally {
      internalBypassPaste = false;
    }
    return false;
  };

  const findEmbedFrameBySig = (sig) => {
    if (typeof sig !== "string" || !/^h[0-9a-f]{8}$/.test(sig)) return null;
    const allFrames = document.querySelectorAll(
      '.cd-turn-tail-iframe, [data-testid="agent-embed-iframe"], [data-testid="artifact-dynamic-ui-iframe"], [data-testid="agent-embed"] iframe'
    );
    for (let i = 0; i < allFrames.length; i++) {
      const cand = allFrames[i];
      if (cand._cdStableId === sig) return cand;
      let candRaw = "";
      try {
        candRaw = cand.srcdoc || cand.getAttribute("srcdoc") || "";
      } catch {}
      if (candRaw && getEmbedSigHash(getCascadeScopeId(cand), candRaw) === sig) {
        return cand;
      }
    }
    return null;
  };

  const resolveEmbedFrame = (srcWin, fallbackSig) => {
    if (!srcWin || srcWin === window) return findEmbedFrameBySig(fallbackSig);
    const cached = knownEmbedFramesByWin.get(srcWin);
    if (cached) return cached;
    let parentWin = null;
    try {
      parentWin = srcWin.parent;
    } catch {}
    if (parentWin && parentWin !== window) {
      const cachedParent = knownEmbedFramesByWin.get(parentWin);
      if (cachedParent) return cachedParent;
    }
    const frames = document.querySelectorAll(
      '.cd-turn-tail-iframe, [data-testid="agent-embed-iframe"], [data-testid="artifact-dynamic-ui-iframe"], [data-testid="agent-embed"] iframe, [data-testid="conversation-view"] iframe, [data-testid*="artifact"] iframe'
    );
    for (let i = 0; i < frames.length; i++) {
      const cw = frames[i].contentWindow;
      if (cw && (cw === srcWin || (parentWin && parentWin !== window && cw === parentWin))) {
        registerEmbedFrame(frames[i], frames[i]._cdOrigEmbed || (frames[i].closest && frames[i].closest('[data-testid="agent-embed"]')));
        return frames[i];
      }
    }
    const bySig = findEmbedFrameBySig(fallbackSig);
    if (bySig) {
      registerEmbedFrame(bySig, bySig._cdOrigEmbed || (bySig.closest && bySig.closest('[data-testid="agent-embed"]')));
      return bySig;
    }
    return null;
  };

  const resolveHostViewForEmbed = (frameEl) => {
    if (!frameEl) return null;
    return (
      (frameEl.closest && frameEl.closest('[data-testid="conversation-view"]')) ||
      (frameEl._cdOrigEmbed && frameEl._cdOrigEmbed.closest && frameEl._cdOrigEmbed.closest('[data-testid="conversation-view"]')) ||
      (frameEl._cdHostView && frameEl._cdHostView.isConnected ? frameEl._cdHostView : null)
    );
  };

  const resolveTargetLexicalForEmbed = (frameEl) => {
    const view = resolveHostViewForEmbed(frameEl);
    if (view) {
      const localLex = view.querySelector('.surface-composer-card [data-lexical-editor="true"], [data-lexical-editor="true"]');
      if (localLex) return localLex;
    }
    const allLex = document.querySelectorAll('.surface-composer-card [data-lexical-editor="true"], [data-lexical-editor="true"]');
    for (let i = 0; i < allLex.length; i++) {
      const r = allLex[i].getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return allLex[i];
    }
    return allLex[0] || null;
  };

  const extractLexicalNodeText = (node) => {
    if (!node || typeof node !== "object") return "";
    if (node.type === "linebreak") return "\n";
    if (node.type === "tab") return "\t";
    if (typeof node.text === "string") return node.text;
    if (Array.isArray(node.children)) {
      let buf = "";
      for (let i = 0; i < node.children.length; i++) {
        buf += extractLexicalNodeText(node.children[i]);
      }
      return buf;
    }
    return "";
  };

  const readLexicalPlainText = (lexEl) => {
    if (!lexEl) return "";
    const ed = lexEl.__lexicalEditor;
    if (ed) {
      try {
        const st = typeof ed.getEditorState === "function" ? ed.getEditorState() : ed._editorState;
        const json = st && typeof st.toJSON === "function" ? st.toJSON() : null;
        const rootCh = json && json.root && json.root.children;
        if (Array.isArray(rootCh) && rootCh.length > 0) {
          const lines = [];
          for (let i = 0; i < rootCh.length; i++) {
            lines.push(extractLexicalNodeText(rootCh[i]));
          }
          return lines
            .join("\n")
            .replace(/\u200B/g, "")
            .replace(/\r\n/g, "\n")
            .trim();
        }
      } catch {}
    }
    return String(extractBlockAwareText(lexEl) || lexEl.textContent || "")
      .replace(/\u200B/g, "")
      .replace(/\r\n/g, "\n")
      .trim();
  };

  const clearLexicalComposer = (lexEl) => {
    if (!lexEl) return false;
    const ed = lexEl.__lexicalEditor;
    if (mutateLexicalViaUpdate(ed, "")) {
      const card = lexEl.closest && lexEl.closest(".surface-composer-card");
      if (card) syncPasteDocStrip(card, lexEl);
      return true;
    }
    if (ed && typeof ed.parseEditorState === "function" && typeof ed.setEditorState === "function") {
      try {
        const emptyParsed = ed.parseEditorState(JSON.stringify(buildLexicalRootObj([makeLexicalParagraphObj("")])));
        ed.setEditorState(emptyParsed);
        flushAllPatchedEditors();
        const card = lexEl.closest && lexEl.closest(".surface-composer-card");
        if (card) syncPasteDocStrip(card, lexEl);
        return true;
      } catch {}
    }
    try {
      lexEl.textContent = "";
      lexEl.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "deleteContentBackward", data: "" }));
      const card = lexEl.closest && lexEl.closest(".surface-composer-card");
      if (card) syncPasteDocStrip(card, lexEl);
      return true;
    } catch {}
    return false;
  };

  const removeSubstringClean = (haystack, needle) => {
    if (!haystack || !needle) return haystack || "";
    const pos = haystack.indexOf(needle);
    if (pos === -1) return haystack;
    const before = haystack.slice(0, pos).replace(/\s+$/, "");
    const after = haystack.slice(pos + needle.length).replace(/^\s+/, "");
    return before && after ? before + "\n\n" + after : before || after;
  };

  const extractPromptSubjectLead = (text) => {
    if (!text) return "";
    let s = String(text).replace(/\r\n/g, "\n").trim();
    const batchIntro = /^按以下(?:决定批量|决定|自定义决定|全部推荐方案)处理[:：]?\s*\n+/.exec(s);
    if (batchIntro && s.slice(batchIntro[0].length).trim()) {
      s = s.slice(batchIntro[0].length).trim();
    }
    const nl = s.indexOf("\n");
    if (nl >= 6) {
      const l0 = s.slice(0, nl).trim();
      if (l0.length >= 6) return l0;
    }
    const customHdr = /^([^\n]{6,108}?(?:\s—\s自定义处理|\s-\sCustom)[:：])/.exec(s);
    if (customHdr) return customHdr[1].trim();
    return "";
  };

  const sharesSamePromptSubject = (a, b) => {
    if (!a || !b) return false;
    if (a === b) return true;
    const leadA = extractPromptSubjectLead(a);
    const leadB = extractPromptSubjectLead(b);
    return !!(leadA && leadB && leadA === leadB);
  };

  const MULTI_DECISION_BOUNDARY_RE =
    /按以下(?:决定批量|决定|自定义决定|全部推荐方案)处理|(?:\n|^)\d+\.\s+\S[^\n]{3,108}[:：]/g;

  const locateSlotBlockInText = (haystack, prevVal, probePrompt, otherVals) => {
    if (!haystack) return "";
    if (prevVal && haystack.indexOf(prevVal) !== -1) return prevVal;
    if (!prevVal && probePrompt && haystack.indexOf(probePrompt) !== -1) return probePrompt;
    const leads = [];
    const lPrev = extractPromptSubjectLead(prevVal);
    if (lPrev) leads.push(lPrev);
    const lProbe = extractPromptSubjectLead(probePrompt);
    if (lProbe && leads.indexOf(lProbe) === -1) leads.push(lProbe);
    for (let li = 0; li < leads.length; li++) {
      const lead = leads[li];
      const sIdx = haystack.indexOf(lead);
      if (sIdx === -1) continue;
      const afterLead = sIdx + lead.length;
      let eIdx = haystack.length;
      const blankRe = /\n[ \t]*\n/g;
      blankRe.lastIndex = afterLead;
      const bm = blankRe.exec(haystack);
      if (bm && bm.index < eIdx) eIdx = bm.index;
      MULTI_DECISION_BOUNDARY_RE.lastIndex = afterLead;
      const dm = MULTI_DECISION_BOUNDARY_RE.exec(haystack);
      if (dm && dm.index > sIdx && dm.index < eIdx) eIdx = dm.index;
      if (Array.isArray(otherVals)) {
        for (let oi = 0; oi < otherVals.length; oi++) {
          const ov = otherVals[oi];
          if (!ov) continue;
          const oLead = extractPromptSubjectLead(ov) || String(ov).trim();
          if (!oLead || oLead === lead) continue;
          const oIdx = haystack.indexOf(oLead, afterLead);
          if (oIdx !== -1 && oIdx < eIdx) eIdx = oIdx;
        }
      }
      const span = haystack.slice(sIdx, eIdx).trim();
      if (span) return span;
    }
    const blocks = haystack.split(/\n\s*\n/);
    for (let i = 0; i < blocks.length; i++) {
      const blk = blocks[i].trim();
      if (!blk) continue;
      if ((prevVal && sharesSamePromptSubject(blk, prevVal)) || (probePrompt && sharesSamePromptSubject(blk, probePrompt))) {
        return blk;
      }
    }
    return "";
  };

  const computeMultiCardComposerFill = (
    lexEl,
    cid,
    embedId,
    subGroup,
    rawText,
    candidates,
    subCardCount,
    isDirectSend,
    forceToggleOff,
    groupCandidates
  ) => {
    const nextPrompt = String(rawText == null ? "" : rawText).replace(/\r\n/g, "\n").trim();
    const scopeCid = cid || "global";
    const safeEmbedId = embedId || "f0";
    const safeSubGroup = subGroup || "sc0";
    const slotKey = safeEmbedId + ":" + safeSubGroup;
    const embedPrefix = safeEmbedId + ":";
    let slots = composerCardSlotsByCid.get(scopeCid);
    if (!slots) {
      slots = new Map();
      composerCardSlotsByCid.set(scopeCid, slots);
    }
    const collectOtherSlotVals = (excludeKey) => {
      const arr = [];
      for (const [k, v] of slots.entries()) {
        if (k !== excludeKey && v) arr.push(v);
      }
      return arr;
    };
    if (rawText === "__CLEAR__") {
      let curClear = readLexicalPlainText(lexEl);
      for (const [k, val] of Array.from(slots.entries())) {
        if (k.startsWith(embedPrefix)) {
          const hit = locateSlotBlockInText(curClear, val, null, collectOtherSlotVals(k));
          if (hit) curClear = removeSubstringClean(curClear, hit);
          slots.delete(k);
        }
      }
      if (Array.isArray(candidates)) {
        for (let ci = 0; ci < candidates.length && ci < 48; ci++) {
          if (typeof candidates[ci] !== "string") continue;
          const hitC = locateSlotBlockInText(curClear, candidates[ci].trim(), null);
          if (hitC) curClear = removeSubstringClean(curClear, hitC);
        }
      }
      return { text: curClear.trim(), action: "toggled-off", activeSubGroups: [], activeSlots: [] };
    }
    if (rawText === "__CLEAR_SUBGROUP__") {
      let curSub = readLexicalPlainText(lexEl);
      const prevSub = slots.get(slotKey);
      if (prevSub) {
        const hitSub = locateSlotBlockInText(curSub, prevSub, null, collectOtherSlotVals(slotKey));
        if (hitSub) curSub = removeSubstringClean(curSub, hitSub);
        slots.delete(slotKey);
      }
      const probeCands =
        Array.isArray(groupCandidates) && groupCandidates.length
          ? groupCandidates
          : (subCardCount || 1) <= 1
            ? candidates
            : null;
      if (Array.isArray(probeCands)) {
        const otherVals = collectOtherSlotVals(slotKey);
        for (let ci = 0; ci < probeCands.length && ci < 32; ci++) {
          if (typeof probeCands[ci] !== "string") continue;
          const hitC = locateSlotBlockInText(curSub, probeCands[ci].trim(), null, otherVals);
          if (hitC) curSub = removeSubstringClean(curSub, hitC);
        }
      }
      const trimmedSub = curSub.trim();
      const selAfter = collectActiveEmbedSelection(scopeCid, safeEmbedId, trimmedSub);
      return {
        text: trimmedSub,
        action: "toggled-off",
        activeSubGroups: selAfter.activeSubGroups,
        activeSlots: selAfter.activeSlots
      };
    }
    if (!nextPrompt) return { text: "", action: "noop", activeSubGroups: [], activeSlots: [] };
    if (isDirectSend) {
      slots.clear();
      cardComposerDraftsByCid.delete(scopeCid);
      return { text: nextPrompt, action: "send", activeSubGroups: [], activeSlots: [] };
    }
    let cur = readLexicalPlainText(lexEl);
    const snapshotEntries = Array.from(slots.entries());
    for (let si = 0; si < snapshotEntries.length; si++) {
      const [k, prevVal] = snapshotEntries[si];
      const others = [];
      for (let sj = 0; sj < snapshotEntries.length; sj++) {
        if (sj !== si && snapshotEntries[sj][1]) others.push(snapshotEntries[sj][1]);
      }
      const liveBlk = locateSlotBlockInText(cur, prevVal, null, others);
      if (!prevVal || !cur || !liveBlk) {
        slots.delete(k);
      } else if (liveBlk !== prevVal) {
        slots.set(k, liveBlk);
      }
    }
    const buildRet = (finalText, action) => {
      const sel = collectActiveEmbedSelection(scopeCid, safeEmbedId, finalText);
      return {
        text: finalText,
        action,
        activeSubGroups: sel.activeSubGroups,
        activeSlots: sel.activeSlots
      };
    };
    if (safeSubGroup === "__ALL__") {
      const prevAll = slots.get(slotKey);
      const hitAll = locateSlotBlockInText(cur, prevAll, nextPrompt, collectOtherSlotVals(slotKey));
      if (forceToggleOff || (hitAll && (prevAll || cur.indexOf(nextPrompt) !== -1))) {
        const targetRm = hitAll || nextPrompt;
        slots.delete(slotKey);
        return buildRet(removeSubstringClean(cur, targetRm), "toggled-off");
      }
      for (const [k, val] of Array.from(slots.entries())) {
        if (k.startsWith(embedPrefix) && k !== slotKey) {
          const hit = locateSlotBlockInText(cur, val, null, collectOtherSlotVals(k));
          if (hit) cur = removeSubstringClean(cur, hit);
          slots.delete(k);
        }
      }
      if (Array.isArray(candidates)) {
        const foreignOwned = new Set();
        for (const [k, val] of slots.entries()) {
          if (!k.startsWith(embedPrefix) && val) foreignOwned.add(val);
        }
        for (let i = 0; i < candidates.length && i < 32; i++) {
          if (typeof candidates[i] !== "string" || candidates[i].length > 65536) continue;
          const item = candidates[i].replace(/\r\n/g, "\n").trim();
          if (!item || item === nextPrompt || foreignOwned.has(item)) continue;
          const hitItem = locateSlotBlockInText(cur, item, null, Array.from(foreignOwned));
          if (hitItem) cur = removeSubstringClean(cur, hitItem);
        }
      }
    } else if (slots.has(embedPrefix + "__ALL__")) {
      const allVal = slots.get(embedPrefix + "__ALL__");
      const hitAll = locateSlotBlockInText(cur, allVal, null, collectOtherSlotVals(embedPrefix + "__ALL__"));
      if (hitAll) cur = removeSubstringClean(cur, hitAll);
      slots.delete(embedPrefix + "__ALL__");
    }
    if (!cur) {
      if (forceToggleOff) return buildRet("", "toggled-off");
      slots.set(slotKey, nextPrompt);
      return buildRet(nextPrompt, "added");
    }
    const otherValsForOwn = collectOtherSlotVals(slotKey);
    let ownPrev = locateSlotBlockInText(cur, slots.get(slotKey) || null, nextPrompt, otherValsForOwn) || null;
    if (!ownPrev && Array.isArray(groupCandidates) && groupCandidates.length > 0) {
      const foreignSet = new Set(otherValsForOwn);
      let bestGrp = "";
      for (let gi = 0; gi < groupCandidates.length && gi < 24; gi++) {
        if (typeof groupCandidates[gi] !== "string" || groupCandidates[gi].length > 65536) continue;
        const gItem = groupCandidates[gi].replace(/\r\n/g, "\n").trim();
        if (!gItem || foreignSet.has(gItem)) continue;
        const gHit = locateSlotBlockInText(cur, gItem, null, otherValsForOwn);
        if (gHit && !foreignSet.has(gHit) && gHit.length > bestGrp.length) {
          bestGrp = gHit;
        }
      }
      if (bestGrp) ownPrev = bestGrp;
    }
    if (!ownPrev && Array.isArray(candidates) && candidates.length > 0) {
      const foreignOwned = new Set(otherValsForOwn);
      let bestMatch = "";
      for (let i = 0; i < candidates.length && i < 32; i++) {
        if (typeof candidates[i] !== "string" || candidates[i].length > 65536) continue;
        const item = candidates[i].replace(/\r\n/g, "\n").trim();
        if (!item || foreignOwned.has(item)) continue;
        if ((subCardCount || 1) > 1 && !sharesSamePromptSubject(item, nextPrompt)) continue;
        const hitItem = cur.indexOf(item) !== -1 ? item : locateSlotBlockInText(cur, item, null, otherValsForOwn);
        if (!hitItem || foreignOwned.has(hitItem)) continue;
        if (hitItem.length > bestMatch.length) bestMatch = hitItem;
      }
      if (bestMatch) ownPrev = bestMatch;
    }
    if (ownPrev && cur.indexOf(ownPrev) !== -1) {
      const pos = cur.indexOf(ownPrev);
      if (forceToggleOff || ownPrev === nextPrompt) {
        slots.delete(slotKey);
        return buildRet(removeSubstringClean(cur, ownPrev), "toggled-off");
      }
      const updated = (cur.slice(0, pos) + nextPrompt + cur.slice(pos + ownPrev.length))
        .replace(/\n{3,}/g, "\n\n")
        .trim();
      slots.set(slotKey, nextPrompt);
      return buildRet(updated, "replaced");
    }
    if (forceToggleOff) {
      slots.delete(slotKey);
      return buildRet(removeSubstringClean(cur, nextPrompt), "toggled-off");
    }
    if (cur.indexOf(nextPrompt) !== -1) {
      slots.set(slotKey, nextPrompt);
      return buildRet(cur, "kept");
    }
    const combined = cur + "\n\n" + nextPrompt;
    slots.set(slotKey, nextPrompt);
    return buildRet(combined, "appended");
  };

  const ensureComposerSendReady = (lexEl, wantAutoSend, fallbackScope) => {
    if (!lexEl) return;
    flushAllPatchedEditors();
    placeCaretAtLexicalEnd(lexEl);
    const card = lexEl.closest && lexEl.closest(".surface-composer-card");
    if (card) syncPasteDocStrip(card, lexEl);
    let sent = false;
    const checkStep = (attempt) => {
      if (!lexEl.isConnected) return;
      const curCard = (lexEl.closest && lexEl.closest(".surface-composer-card")) || card;
      const curText = readLexicalPlainText(lexEl);
      if (!curText) return;
      const busy =
        curCard &&
        curCard.querySelector('[data-testid="send-button-loading"], [data-testid="send-button-pending"]');
      let liveSend =
        curCard &&
        curCard.querySelector('[data-testid="send-button"]:not([disabled]):not([aria-disabled="true"])');
      if (!liveSend && !busy) {
        if (applyTextViaLexicalState(lexEl.__lexicalEditor, curText, "replace")) {
          flushAllPatchedEditors();
          placeCaretAtLexicalEnd(lexEl);
        }
        if (curCard) syncPasteDocStrip(curCard, lexEl);
        liveSend =
          curCard &&
          curCard.querySelector('[data-testid="send-button"]:not([disabled]):not([aria-disabled="true"])');
      } else if (curCard) {
        syncPasteDocStrip(curCard, lexEl);
      }
      if (wantAutoSend && !sent && !busy) {
        const scope = curCard || fallbackScope || document;
        const btn =
          liveSend ||
          scope.querySelector('[data-testid="send-button"]:not([disabled]):not([aria-disabled="true"])') ||
          (attempt >= 2 && scope.querySelector(".cd-paste-queue-send-btn"));
        if (btn) {
          sent = true;
          btn.click();
          return;
        }
      }
    };
    window.requestAnimationFrame(() => checkStep(1));
    window.setTimeout(() => checkStep(2), 55);
    window.setTimeout(() => checkStep(3), 150);
  };

  const findFiberSendContext = (el) => {
    if (!el || typeof el !== "object") return null;
    let fiberKey = "";
    const keys = Object.keys(el);
    for (let i = 0; i < keys.length; i++) {
      if (keys[i].startsWith("__reactFiber$")) {
        fiberKey = keys[i];
        break;
      }
    }
    if (!fiberKey) return null;
    let f = el[fiberKey];
    let sendMessage = null;
    let cascadeId = "";
    let depth = 0;
    while (f && depth < 64) {
      const p = f.memoizedProps;
      if (p && typeof p === "object") {
        if (!sendMessage) {
          if (typeof p.sendMessage === "function") sendMessage = p.sendMessage;
          else if (p.value && typeof p.value === "object" && typeof p.value.sendMessage === "function") {
            sendMessage = p.value.sendMessage;
          }
        }
        if (!cascadeId) {
          if (typeof p.cascadeId === "string" && p.cascadeId) cascadeId = p.cascadeId;
          else if (p.value && typeof p.value === "object" && typeof p.value.cascadeId === "string" && p.value.cascadeId) {
            cascadeId = p.value.cascadeId;
          }
        }
        if (sendMessage && cascadeId) break;
      }
      f = f.return;
      depth++;
    }
    return sendMessage ? { sendMessage, cascadeId } : null;
  };

  const sendPromptDirectly = (viewEl, cleanPrompt, fallbackEl) => {
    if (!cleanPrompt) return null;
    const view =
      (viewEl && viewEl.isConnected && viewEl) ||
      (fallbackEl && fallbackEl.closest && fallbackEl.closest('[data-testid="conversation-view"]')) ||
      document.querySelector('[data-testid="conversation-view"]');
    if (!view) return null;
    const probes = [
      view.querySelector('[data-testid="autoscroll-viewport"]'),
      view.querySelector('[data-testid="agent-input-box"]'),
      view.querySelector(".surface-composer-card"),
      fallbackEl,
      view
    ];
    let ctx = null;
    for (let i = 0; i < probes.length; i++) {
      if (!probes[i]) continue;
      ctx = findFiberSendContext(probes[i]);
      if (ctx && typeof ctx.sendMessage === "function") break;
    }
    if (!ctx || typeof ctx.sendMessage !== "function") return null;
    const rawCid =
      (view.getAttribute("data-cascade-id") || "").trim() ||
      (ctx.cascadeId || "").trim();
    if (!rawCid || rawCid === "conversation") return null;
    const isBusy = !!view.querySelector(
      '[data-testid="input-cancel-button"], [data-testid="send-button-loading"], [data-testid="send-button-pending"]'
    );
    const payload = {
      type: 1,
      source: "inlineCard",
      cascadeId: rawCid,
      items: [{ $typeName: "exa.codeium_common_pb.TextOrScopeItem", chunk: { case: "text", value: cleanPrompt } }],
      media: [],
      deliveryStrategy: isBusy ? 2 : 1
    };
    try {
      return Promise.resolve(ctx.sendMessage(payload));
    } catch {
      return null;
    }
  };

  const hideComposerDuringAutoSend = (lexEl) => {
    const card = lexEl && lexEl.closest && lexEl.closest(".surface-composer-card");
    if (!card) return;
    card.setAttribute("data-cd-paste-committing", "1");
    if (card._cdCommitTimer) window.clearTimeout(card._cdCommitTimer);
    card._cdCommitTimer = window.setTimeout(() => {
      card._cdCommitTimer = 0;
      if (card.isConnected) card.removeAttribute("data-cd-paste-committing");
    }, 240);
  };

  const startInNewConversation = (cleanPrompt, autoSendNew, fallbackLex) => {
    const newBtn = document.querySelector('[data-testid="new-conversation-button"]');
    if (!newBtn) {
      if (fallbackLex) {
        if (autoSendNew) hideComposerDuringAutoSend(fallbackLex);
        if (fillPlainTextIntoLexical(fallbackLex, cleanPrompt, true)) {
          fallbackLex.__cdLastCardFill = cleanPrompt;
          ensureComposerSendReady(fallbackLex, autoSendNew);
          return true;
        }
      }
      return false;
    }
    try {
      newBtn.click();
    } catch {
      return false;
    }
    let tries = 0;
    const pollNewLex = () => {
      tries++;
      const allLex = document.querySelectorAll('.surface-composer-card [data-lexical-editor="true"], [data-lexical-editor="true"]');
      let targetLex = null;
      for (let i = 0; i < allLex.length; i++) {
        const r = allLex[i].getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          targetLex = allLex[i];
          break;
        }
      }
      const switched =
        tries >= 2 &&
        targetLex &&
        (!!targetLex.__lexicalEditor || tries >= 10) &&
        (targetLex !== fallbackLex ||
          !!document.querySelector('[data-testid="home-greeting"]') ||
          (tries >= 8 && readLexicalPlainText(targetLex) === ""));
      if (switched || (tries >= 28 && targetLex)) {
        if (autoSendNew) hideComposerDuringAutoSend(targetLex);
        if (fillPlainTextIntoLexical(targetLex, cleanPrompt, true)) {
          targetLex.__cdLastCardFill = cleanPrompt;
          const scope =
            (targetLex.closest && targetLex.closest(".surface-composer-card")) ||
            (targetLex.closest && targetLex.closest('[data-testid="conversation-view"]')) ||
            document;
          ensureComposerSendReady(targetLex, autoSendNew, scope);
        }
        return;
      }
      if (tries < 30) window.requestAnimationFrame(pollNewLex);
    };
    window.requestAnimationFrame(pollNewLex);
    return true;
  };

  const stepPlanTurnByCid = new Map();
  const MAX_SP_TURN_CACHE = 96;
  let nextSpTurnUid = 1;
  const computeStepPlanTurnSig = (view) => {
    if (!view) return "";
    const uSteps = view.querySelectorAll('[data-testid="user-message"], [data-testid="user-input-step"]');
    const lastU = uSteps.length ? uSteps[uSteps.length - 1] : null;
    if (!lastU) return "0|";
    if (!lastU._cdTurnUid) lastU._cdTurnUid = nextSpTurnUid++;
    const uTxt = String(lastU.textContent || "").replace(/\s+/g, " ").trim().slice(0, 48);
    return lastU._cdTurnUid + "|" + uTxt;
  };
  const isStepPlanViewActivelyRunning = (view) => {
    if (!view || !view.isConnected) return false;
    return !!view.querySelector(
      '[data-testid="input-cancel-button"], [data-testid="send-button-loading"], [data-testid="send-button-pending"], [data-testid="agent-loading"]:not([data-cd-loading-superseded="1"]), [data-testid="ephemeral-tool-status"], [data-turn-content="latest"] .animate-shimmer-text:not([data-cd-shimmer-muted="1"]), .cd-instant-row'
    );
  };
  const readStepPlanItemTitle = (it) => {
    const sp = it.children && it.children.length > 1 ? it.children[1] : it.querySelector("span:nth-child(2)");
    return String((sp ? sp.textContent : it.textContent) || "").trim();
  };

  const syncStepPlans = (root) => {
    const scope = root && root.nodeType === 1 ? root : document;
    if (scope !== document && scope.getAttribute("data-testid") !== "conversation-view") {
      const hostSwView = scope.closest && scope.closest('[data-testid="conversation-view"]');
      if (hostSwView && hostSwView.hasAttribute("data-cd-switching")) return;
    }
    const plans =
      scope.matches && scope.matches('[data-testid="step-plan"]')
        ? [scope]
        : scope.querySelectorAll
          ? scope.querySelectorAll('[data-testid="step-plan"]')
          : [];
    if (!plans.length) return;
    const spCopy = getStepPlanCopy();
    for (let p = 0; p < plans.length; p++) {
      const plan = plans[p];
      const items = plan.querySelectorAll('[data-testid="step-plan-item"]');
      const legacyHead = plan.querySelector(":scope > .cd-sp-head");
      if (legacyHead) legacyHead.remove();
      if (plan.hasAttribute("data-cd-sp-dismissed")) plan.removeAttribute("data-cd-sp-dismissed");
      if (!items.length) continue;
      const total = items.length;
      let activeCount = 0;
      let pendingCount = 0;
      let doneCount = 0;
      for (let i = 0; i < total; i++) {
        const s0 = items[i].getAttribute("data-status") || "";
        if (s0 === "in_progress") activeCount++;
        else if (s0 === "pending") pendingCount++;
        else if (s0 === "done" || s0 === "skipped") doneCount++;
      }
      const pView = plan.closest && plan.closest('[data-testid="conversation-view"]');
      const snapNoTrans = !!(pView && (pView.hasAttribute("data-cd-switching") || pView.hasAttribute("data-cd-hydrating")));
      if (snapNoTrans) {
        if (plan.getAttribute("data-cd-sp-snap") !== "1") plan.setAttribute("data-cd-sp-snap", "1");
        if (plan._cdSpSnapRaf) window.cancelAnimationFrame(plan._cdSpSnapRaf);
        plan._cdSpSnapRaf = window.requestAnimationFrame(() => {
          plan._cdSpSnapRaf = 0;
          if (plan.isConnected) plan.removeAttribute("data-cd-sp-snap");
        });
      }
      const curCid = pView ? (pView.getAttribute("data-cascade-id") || "").trim().toLowerCase() : "";
      const isFreshPlan = !plan._cdSpSeen;
      const cidChanged = !isFreshPlan && plan._cdSpCid !== curCid;
      const isInactiveTurn = !!(plan.closest && plan.closest('[data-turn-content]:not([data-turn-content="latest"])'));
      const reducedMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      const liveReady = !!(pView && !isInactiveTurn && _bus.isViewReadyForLiveAnims && _bus.isViewReadyForLiveAnims(pView));
      const turnSig = pView && !isInactiveTurn && curCid ? computeStepPlanTurnSig(pView) : "";
      const turnRec = turnSig ? stepPlanTurnByCid.get(curCid) : null;
      const sameTurn = !!(turnRec && turnRec.turnSig === turnSig);
      const canInitialUnfold = !!(
        isFreshPlan &&
        liveReady &&
        doneCount === 0 &&
        (activeCount > 0 || pendingCount > 0) &&
        (!sameTurn || !turnRec.unfolded)
      );
      if (isFreshPlan || cidChanged) {
        plan._cdSpSeen = 1;
        plan._cdSpCid = curCid;
        if (cidChanged) {
          if (plan._cdSpHeightAnim) {
            try { plan._cdSpHeightAnim.cancel(); } catch {}
            plan._cdSpHeightAnim = null;
          }
          if (plan._cdSpEnterTimer) {
            window.clearTimeout(plan._cdSpEnterTimer);
            plan._cdSpEnterTimer = 0;
          }
          plan.removeAttribute("data-cd-sp-enter");
          plan.style.removeProperty("--cd-sp-count");
          plan.style.removeProperty("--cd-sp-box-dur");
        }
        const fullH = canInitialUnfold ? Math.round(plan.offsetHeight) : 0;
        if (fullH > 0) plan._cdSpLastH = fullH;
        if (canInitialUnfold) {
          const cappedN = Math.min(total, 8);
          const stepMs = cappedN <= 5 ? 520 : Math.max(300, Math.round(2600 / cappedN));
          const rowGrowMs = Math.min(260, stepMs - 140);
          const unfoldDur = Math.max(340, (cappedN - 1) * stepMs + 320);
          const boxDur = Math.max(unfoldDur + 360, Math.round(unfoldDur / 0.8));
          plan.style.setProperty("--cd-sp-count", String(cappedN));
          plan.style.setProperty("--cd-sp-box-dur", boxDur + "ms");
          const planRect = plan.getBoundingClientRect();
          const rowBottoms = [];
          for (let i = 0; i < total; i++) {
            items[i].style.setProperty("--cd-sp-delay", Math.min(i, 7) * stepMs + "ms");
            if (i < cappedN && planRect.height > 0) {
              const ir = items[i].getBoundingClientRect();
              rowBottoms.push(Math.max(36, Math.min(fullH, Math.round(ir.bottom - planRect.top + 10))));
            }
          }
          plan.setAttribute("data-cd-sp-enter", "1");
          if (!reducedMotion && fullH > 54 && typeof plan.animate === "function") {
            const kfs = [
              {
                offset: 0,
                height: "0px",
                paddingTop: "0px",
                paddingBottom: "0px",
                marginTop: "0px",
                marginBottom: "0px",
                overflow: "clip",
                easing: "cubic-bezier(0.22, 1, 0.36, 1)"
              }
            ];
            for (let i = 0; i < cappedN; i++) {
              const isLast = i === cappedN - 1;
              const startAt = i * stepMs;
              const reachAt = isLast ? unfoldDur : Math.min(unfoldDur - 16, startAt + rowGrowMs);
              const hPx = isLast ? fullH : rowBottoms[i] || Math.round(((i + 1) / cappedN) * fullH);
              const padBot = isLast ? "12px" : "8px";
              if (i > 0) {
                const prevH = rowBottoms[i - 1] || Math.round((i / cappedN) * fullH);
                const holdOff = Math.min(0.985, Math.max(kfs[kfs.length - 1].offset + 0.004, startAt / unfoldDur));
                kfs.push({
                  offset: holdOff,
                  height: prevH + "px",
                  paddingTop: "12px",
                  paddingBottom: "8px",
                  marginTop: "12px",
                  marginBottom: "8px",
                  overflow: "clip",
                  easing: "cubic-bezier(0.22, 1, 0.36, 1)"
                });
              }
              const reachOff = isLast ? 1 : Math.min(0.99, Math.max(kfs[kfs.length - 1].offset + 0.01, reachAt / unfoldDur));
              kfs.push({
                offset: reachOff,
                height: hPx + "px",
                paddingTop: "12px",
                paddingBottom: padBot,
                marginTop: "12px",
                marginBottom: "8px",
                overflow: "clip",
                easing: "linear"
              });
            }
            try {
              if (plan._cdSpHeightAnim) plan._cdSpHeightAnim.cancel();
              plan._cdSpHeightAnim = plan.animate(kfs, { duration: unfoldDur });
            } catch {}
          }
          if (plan._cdSpEnterTimer) window.clearTimeout(plan._cdSpEnterTimer);
          plan._cdSpEnterTimer = window.setTimeout(() => {
            plan._cdSpEnterTimer = 0;
            if (!plan.isConnected) return;
            plan.removeAttribute("data-cd-sp-enter");
            plan.style.removeProperty("--cd-sp-count");
            plan.style.removeProperty("--cd-sp-box-dur");
            const curItems = plan.querySelectorAll('[data-testid="step-plan-item"]');
            for (let i = 0; i < curItems.length; i++) curItems[i].style.removeProperty("--cd-sp-delay");
          }, boxDur + 80);
        }
        for (let i = 0; i < total; i++) {
          const it = items[i];
          it._cdSpItemSeen = 1;
          if (cidChanged) {
            it._cdPrevStatus = it.getAttribute("data-status") || "";
            if (it.hasAttribute("data-cd-check-draw")) it.removeAttribute("data-cd-check-draw");
            if (it.hasAttribute("data-cd-sp-item-in")) it.removeAttribute("data-cd-sp-item-in");
          } else if (!canInitialUnfold && sameTurn && turnRec && turnRec.unfolded) {
            const titleKey = readStepPlanItemTitle(it);
            const prevRecordedSt = turnRec.statusByTitle.has(titleKey)
              ? turnRec.statusByTitle.get(titleKey)
              : turnRec.statusByIdx[i];
            if (prevRecordedSt !== undefined) {
              it._cdPrevStatus = prevRecordedSt;
            }
            if (liveReady && i >= turnRec.itemCount && !turnRec.statusByTitle.has(titleKey)) {
              it.setAttribute("data-cd-sp-item-in", "1");
              if (it._cdSpItemTimer) window.clearTimeout(it._cdSpItemTimer);
              it._cdSpItemTimer = window.setTimeout(() => {
                it._cdSpItemTimer = 0;
                if (it.isConnected) it.removeAttribute("data-cd-sp-item-in");
              }, 280);
            }
          }
        }
      } else {
        const allowAppendAnim = !!(liveReady && !plan.hasAttribute("data-cd-sp-enter"));
        let addedAny = false;
        for (let i = 0; i < total; i++) {
          const it = items[i];
          if (!it._cdSpItemSeen) {
            it._cdSpItemSeen = 1;
            addedAny = true;
            if (allowAppendAnim) {
              it.setAttribute("data-cd-sp-item-in", "1");
              if (it._cdSpItemTimer) window.clearTimeout(it._cdSpItemTimer);
              it._cdSpItemTimer = window.setTimeout(() => {
                it._cdSpItemTimer = 0;
                if (it.isConnected) it.removeAttribute("data-cd-sp-item-in");
              }, 280);
            }
          }
        }
        if (addedAny && allowAppendAnim && !reducedMotion && typeof plan.animate === "function") {
          const curH = Math.round(plan.offsetHeight);
          const prevH = plan._cdSpLastH || 0;
          plan._cdSpLastH = curH;
          if (prevH > 0 && curH > prevH) {
            try {
              if (plan._cdSpHeightAnim) plan._cdSpHeightAnim.cancel();
              plan._cdSpHeightAnim = plan.animate(
                [
                  { height: prevH + "px", overflow: "clip" },
                  { height: curH + "px", overflow: "clip" }
                ],
                { duration: 260, easing: "cubic-bezier(0.32, 0.72, 0, 1)" }
              );
            } catch {}
          }
        }
      }
      const viewPlans = pView ? pView.querySelectorAll('[data-testid="step-plan"]') : null;
      const isLatestPlanInView = !viewPlans || !viewPlans.length || viewPlans[viewPlans.length - 1] === plan;
      const viewRunning = !isInactiveTurn && isLatestPlanInView && isStepPlanViewActivelyRunning(pView);
      const isPlanRunning = activeCount > 0 || (viewRunning && pendingCount > 0);
      const runningVal = isPlanRunning ? "1" : "0";
      if (plan.getAttribute("data-cd-sp-running") !== runningVal) {
        plan.setAttribute("data-cd-sp-running", runningVal);
      }
      let firstPendingIdx = -1;
      if (activeCount === 0 && viewRunning && pendingCount > 0) {
        for (let i = 0; i < total; i++) {
          if ((items[i].getAttribute("data-status") || "") === "pending") {
            firstPendingIdx = i;
            break;
          }
        }
      }
      const allDoneVal = total > 0 && doneCount === total ? "1" : "0";
      if (plan.getAttribute("data-cd-sp-done") !== allDoneVal) {
        if (allDoneVal === "1") plan.setAttribute("data-cd-sp-done", "1");
        else plan.removeAttribute("data-cd-sp-done");
      }
      for (let i = 0; i < total; i++) {
        const it = items[i];
        const st = it.getAttribute("data-status") || "";
        const prevSt = it._cdPrevStatus;
        if (i === firstPendingIdx) {
          if (it.getAttribute("data-cd-sp-resumed") !== "1") it.setAttribute("data-cd-sp-resumed", "1");
        } else if (it.hasAttribute("data-cd-sp-resumed")) {
          it.removeAttribute("data-cd-sp-resumed");
        }
        if (!cidChanged && prevSt !== undefined && prevSt !== "done" && st === "done") {
          if (liveReady) {
            it.setAttribute("data-cd-check-draw", "1");
          }
        } else if (st !== "done" && it.hasAttribute("data-cd-check-draw")) {
          it.removeAttribute("data-cd-check-draw");
        }
        it._cdPrevStatus = st;
        if (isPlanRunning || st === "done" || st === "skipped" || st === "in_progress") {
          if (it.hasAttribute("data-cd-sp-cta")) it.removeAttribute("data-cd-sp-cta");
          if (it.hasAttribute("data-cd-sp-filled")) it.removeAttribute("data-cd-sp-filled");
        } else if (it.getAttribute("data-cd-sp-filled") !== "1" && it.getAttribute("data-cd-sp-cta") !== spCopy.cta) {
          it.setAttribute("data-cd-sp-cta", spCopy.cta);
        }
      }
      if (turnSig) {
        const statusByTitle = new Map();
        const statusByIdx = [];
        for (let i = 0; i < total; i++) {
          const stNow = items[i].getAttribute("data-status") || "";
          statusByIdx.push(stNow);
          const tk = readStepPlanItemTitle(items[i]);
          if (tk) statusByTitle.set(tk, stNow);
        }
        if (stepPlanTurnByCid.has(curCid)) stepPlanTurnByCid.delete(curCid);
        stepPlanTurnByCid.set(curCid, {
          turnSig,
          unfolded: true,
          itemCount: total,
          statusByTitle,
          statusByIdx
        });
        if (stepPlanTurnByCid.size > MAX_SP_TURN_CACHE) {
          const oldest = stepPlanTurnByCid.keys().next().value;
          if (oldest !== undefined) stepPlanTurnByCid.delete(oldest);
        }
      }
    }
  };

  const onStepPlanItemClick = (ev) => {
    const item = ev.target && ev.target.closest && ev.target.closest('[data-testid="step-plan-item"]');
    if (!item) return;
    const hostPlan = item.closest('[data-testid="step-plan"]');
    if (hostPlan && hostPlan.getAttribute("data-cd-sp-running") === "1") return;
    const st = item.getAttribute("data-status") || "";
    if (st !== "pending" && st !== "failed") return;
    const labelSpan = item.children && item.children.length > 1 ? item.children[1] : item.querySelector("span:nth-child(2)");
    const rawTitle = String((labelSpan ? labelSpan.textContent : item.textContent) || "").trim();
    if (!rawTitle) return;
    const lexEl = resolveTargetLexicalForEmbed(item);
    if (!lexEl) return;
    ev.preventDefault();
    ev.stopPropagation();
    const spCopy = getStepPlanCopy();
    const plan = item.closest('[data-testid="step-plan"]');
    if (plan && !plan._cdPlanSlotId) plan._cdPlanSlotId = "sp" + nextEmbedSlotSeq++;
    let itemIdx = 0;
    if (plan) {
      const sibs = plan.querySelectorAll('[data-testid="step-plan-item"]');
      for (let i = 0; i < sibs.length; i++) {
        if (sibs[i] === item) {
          itemIdx = i;
          break;
        }
      }
    }
    const spView = item.closest && item.closest('[data-testid="conversation-view"]');
    const spCid = getCascadeScopeId(spView || item);
    const planId = plan ? plan._cdPlanSlotId : "sp0";
    const cleanPrompt = spCopy.promptPrefix + rawTitle;
    const wantClickSend = ev.ctrlKey || ev.metaKey;
    if (wantClickSend) {
      if (_bus.markSendIntent) _bus.markSendIntent(spView);
      const directSp = sendPromptDirectly(spView, cleanPrompt, item);
      if (directSp) {
        item.setAttribute("data-cd-sp-filled", "1");
        item.setAttribute("data-cd-sp-cta", spCopy.filled);
        if (item._cdSpTimer) window.clearTimeout(item._cdSpTimer);
        item._cdSpTimer = window.setTimeout(() => {
          if (!item.isConnected) return;
          item.removeAttribute("data-cd-sp-filled");
          const curSt = item.getAttribute("data-status") || "";
          if (curSt === "pending" || curSt === "failed") {
            item.setAttribute("data-cd-sp-cta", getStepPlanCopy().cta);
          } else {
            item.removeAttribute("data-cd-sp-cta");
          }
        }, 1300);
        return;
      }
    }
    const fillPlan = computeMultiCardComposerFill(lexEl, spCid, planId, "item" + itemIdx, cleanPrompt, null, 2, wantClickSend, false);
    if (wantClickSend) hideComposerDuringAutoSend(lexEl);
    const applied =
      fillPlan.action === "toggled-off" && !fillPlan.text
        ? clearLexicalComposer(lexEl)
        : fillPlainTextIntoLexical(lexEl, fillPlan.text, true);
    if (applied) {
      if (fillPlan.action === "toggled-off") {
        if (item._cdSpTimer) window.clearTimeout(item._cdSpTimer);
        item.removeAttribute("data-cd-sp-filled");
        item.setAttribute("data-cd-sp-cta", spCopy.cta);
        return;
      }
      const scope =
        (lexEl.closest && lexEl.closest(".surface-composer-card")) ||
        (item.closest && item.closest('[data-testid="conversation-view"]')) ||
        document;
      ensureComposerSendReady(lexEl, wantClickSend, scope);
      item.setAttribute("data-cd-sp-filled", "1");
      item.setAttribute("data-cd-sp-cta", spCopy.filled);
      if (item._cdSpTimer) window.clearTimeout(item._cdSpTimer);
      item._cdSpTimer = window.setTimeout(() => {
        if (!item.isConnected) return;
        item.removeAttribute("data-cd-sp-filled");
        const curSt = item.getAttribute("data-status") || "";
        if (curSt === "pending" || curSt === "failed") {
          item.setAttribute("data-cd-sp-cta", getStepPlanCopy().cta);
        } else {
          item.removeAttribute("data-cd-sp-cta");
        }
      }, 1300);
    }
  };

  const TERMINAL_NOOP_CHOICE_RE =
    /(?:保持现状|维持现状|保留现状|不动现状|先不改|暂不改|暂不修改|不做修改|不作修改|不用改|无需修改|暂不处理|暂不执行|暂不操作|停止当前步骤|终止执行|取消操作|取消执行|先停下|到此为止|\bkeep\s+(?:it\s+|things\s+|current\s+state\s+)?as[- ]?is\b|\bleave\s+(?:it\s+)?(?:as[- ]?is|unchanged|alone)\b|\bdo\s+nothing\b|\bno\s+changes?\s+needed\b|\bdon'?t\s+(?:change|modify)\b|\bstop\s+(?:here|current\s+step)\b|\bcancel\s+and\s+stop\b)/i;
  const TERMINAL_ACTION_EXCLUDE_RE =
    /(?:先改好|改好备份|完成验证|立即修复|现在修复|按这个方案改|继续执行|重新刷新|切换账号|改为|改成|替换|部署|上线|重启|提交|推送|回滚|\bfix\s+now\b|\bapply\b|\bdeploy\b|\brestart\b|\bcontinue\b|\bproceed\b|\bcommit\b|\bpush\b)/i;
  const isTerminalNoOpChoice = (rawText) => {
    const t = String(rawText || "")
      .replace(/^\s*(?:\(Recommended\)|（推荐）|\[Recommended\]|推荐)\s*/i, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!t || t.length > 96) return false;
    if (TERMINAL_ACTION_EXCLUDE_RE.test(t)) return false;
    return TERMINAL_NOOP_CHOICE_RE.test(t);
  };
  _bus.isTerminalNoOpChoice = isTerminalNoOpChoice;

  const clearPendingEmbedFallback = (frameEl) => {
    if (!frameEl || !frameEl._cdPendingFallback) return;
    if (frameEl._cdPendingFallback.timer) window.clearTimeout(frameEl._cdPendingFallback.timer);
    frameEl._cdPendingFallback = null;
  };

  const executeEmbedComposerAction = (frameEl, replyTargetWin, data, rawPayloadText) => {
    const isBatchSlots = data && data.mode === "fill-batch-slots" && Array.isArray(data.batchSlots) && data.batchSlots.length > 0;
    if (!frameEl || (!isBatchSlots && (typeof rawPayloadText !== "string" || !/\S/.test(rawPayloadText) || rawPayloadText.length > 65536))) return;
    clearPendingEmbedFallback(frameEl);
    if (!frameEl._cdSlotId) frameEl._cdSlotId = "f" + nextEmbedSlotSeq++;
    const subGroup =
      (typeof data.subGroup === "string" && data.subGroup ? data.subGroup : "") ||
      frameEl._cdLastSubGroup ||
      "sc0";
    const subCount =
      (typeof data.subCardCount === "number" && data.subCardCount > 0 ? data.subCardCount : 0) ||
      frameEl._cdLastSubCount ||
      1;
    const hostEmbed =
      frameEl._cdOrigEmbed ||
      (frameEl.closest && frameEl.closest('[data-testid="agent-embed"]'));
    const viewEl = resolveHostViewForEmbed(frameEl);
    const cid = getCascadeScopeId(viewEl || hostEmbed || frameEl);
    let rawDoc = hostEmbed ? getCanonicalEmbedRaw(hostEmbed) : "";
    if (!rawDoc) {
      try {
        rawDoc = frameEl.srcdoc || frameEl.getAttribute("srcdoc") || "";
      } catch {}
    }
    const embedSig = getEmbedSigHash(cid, rawDoc);
    if (embedSig) frameEl._cdStableId = embedSig;
    const embedId = frameEl._cdStableId || frameEl._cdSlotId;
    const lexEl = resolveTargetLexicalForEmbed(frameEl);
    let cleanPrompt = String(rawPayloadText || "").replace(/\r\n/g, "\n").trim();
    const grpHeader =
      (typeof data.groupHeader === "string" && data.groupHeader.trim()) ||
      frameEl._cdLastGroupHeader ||
      "";
    const wasCustomInput = data.wasCustomInput === true || frameEl._cdLastWasCustom === true;
    frameEl._cdLastGroupHeader = "";
    frameEl._cdLastWasCustom = false;
    if (
      cleanPrompt &&
      cleanPrompt !== "__CLEAR__" &&
      cleanPrompt !== "__CLEAR_SUBGROUP__" &&
      data.mode !== "send" &&
      data.mode !== "new-conversation" &&
      subGroup !== "__ALL__" &&
      grpHeader &&
      (subCount >= 2 || /^pfx\d+$/.test(subGroup))
    ) {
      const bareCustomRe = /^(?:其他(?:（自定义）|\(自定义\))?|自定义(?:处理|决定)?|Other(?:\s*\(Custom\))?|Custom)\s*[:：]\s*\S/i;
      const isBareCustom = bareCustomRe.test(cleanPrompt);
      const isUnmarkedCustom =
        wasCustomInput &&
        cleanPrompt.indexOf("\n") === -1 &&
        !/^(?:第\s*)?\d+\s*[.、:：\-\u2014)\uff09A-Za-z]/.test(cleanPrompt);
      if (isBareCustom || isUnmarkedCustom) {
        const hdrCore = grpHeader.replace(/[:：]\s*$/, "").trim();
        if (hdrCore && cleanPrompt.indexOf(hdrCore) === -1) {
          const bodyLine = isBareCustom
            ? cleanPrompt
            : (/^Question\s+\d+/i.test(grpHeader) ? "Custom: " : "自定义: ") + cleanPrompt;
          cleanPrompt = grpHeader + "\n" + bodyLine;
        }
      }
    }
    if (isBatchSlots) {
      if (!lexEl) return;
      bindCardDraftEditTracker(lexEl);
      const scopeCid = cid || "global";
      const embedPrefix = embedId + ":";
      let slots = composerCardSlotsByCid.get(scopeCid);
      if (!slots) {
        slots = new Map();
        composerCardSlotsByCid.set(scopeCid, slots);
      }
      let curBatch = readLexicalPlainText(lexEl);
      for (const [k, val] of Array.from(slots.entries())) {
        if (k.startsWith(embedPrefix)) {
          const others = [];
          for (const [okK, okV] of slots.entries()) {
            if (okK !== k && okV) others.push(okV);
          }
          const hit = locateSlotBlockInText(curBatch, val, null, others);
          if (hit) curBatch = removeSubstringClean(curBatch, hit);
          slots.delete(k);
        }
      }
      const batchBlocks = [];
      for (let bi = 0; bi < data.batchSlots.length && bi < 24; bi++) {
        const item = data.batchSlots[bi];
        if (!item || typeof item.text !== "string") continue;
        const bTxt = item.text.replace(/\r\n/g, "\n").trim();
        if (!bTxt) continue;
        const bSg = typeof item.subGroup === "string" && item.subGroup ? item.subGroup : "sc" + bi;
        if (Array.isArray(item.groupCandidates)) {
          for (let ci = 0; ci < item.groupCandidates.length && ci < 24; ci++) {
            const cStr = typeof item.groupCandidates[ci] === "string" ? item.groupCandidates[ci].replace(/\r\n/g, "\n").trim() : "";
            if (cStr) {
              const hitC = locateSlotBlockInText(curBatch, cStr, null);
              if (hitC) curBatch = removeSubstringClean(curBatch, hitC);
            }
          }
        }
        slots.set(embedPrefix + bSg, bTxt);
        batchBlocks.push(bTxt);
      }
      const nextFull = (curBatch.trim() ? curBatch.trim() + "\n\n" : "") + batchBlocks.join("\n\n");
      internalCardFilling = true;
      let okBatch = false;
      try {
        okBatch = nextFull ? fillPlainTextIntoLexical(lexEl, nextFull, true) : clearLexicalComposer(lexEl);
      } finally {
        internalCardFilling = false;
      }
      if (okBatch) {
        if (viewEl) viewEl._cdUserClearedDraftCid = "";
        if (cid && cid !== "global") {
          lexEl._cdRestoredForCid = cid;
          if (nextFull) {
            cardComposerDraftsByCid.set(cid, { text: nextFull, turnCount: countViewUserTurns(viewEl) });
          } else {
            cardComposerDraftsByCid.delete(cid);
          }
        }
        const scope = (lexEl.closest && lexEl.closest(".surface-composer-card")) || viewEl || document;
        if (nextFull) ensureComposerSendReady(lexEl, false, scope);
        const selBatch = collectActiveEmbedSelection(scopeCid, embedId, nextFull);
        if (replyTargetWin) {
          try {
            replyTargetWin.postMessage(
              {
                type: "cd-fill-composer-ack",
                ok: true,
                mode: "batch-prefill",
                id: data.id || "",
                subGroup: "__ALL__",
                activeSubGroups: selBatch.activeSubGroups,
                activeSlots: selBatch.activeSlots,
                composerText: nextFull,
                promptPrefix: ""
              },
              "*"
            );
          } catch {}
        }
      }
      return;
    }
    const isExecAction = data.mode === "send" || data.mode === "new-conversation";
    const shouldDismissWholeCard = !!(hostEmbed && (isTurnWrapUpOnlyHtml(rawDoc) || data.id === "chip" || data.id === "start-all"));
    if (isExecAction) {
      const pref = normPromptPrefix(cleanPrompt);
      if (pref) {
        executedEmbedPrompts.add(pref);
        recordHandledKey(cid + "|row|" + pref);
      }
      if (data.mode === "send" && hostEmbed && isTurnWrapUpOnlyHtml(rawDoc) && isTerminalNoOpChoice(cleanPrompt)) {
        hostEmbed._cdForceHidden = true;
        setEmbedHidden(hostEmbed, true);
        if (embedSig) recordHandledKey(embedSig);
        if (replyTargetWin) {
          try {
            replyTargetWin.postMessage(
              {
                type: "cd-fill-composer-ack",
                ok: true,
                mode: "dismissed",
                id: data.id || "",
                subGroup,
                activeSubGroups: [],
                activeSlots: [],
                composerText: "",
                promptPrefix: normPromptPrefix(cleanPrompt)
              },
              "*"
            );
          } catch {}
        }
        return;
      }
      if (hostEmbed && data.mode === "new-conversation" && shouldDismissWholeCard) {
        hostEmbed._cdForceHidden = true;
        setEmbedHidden(hostEmbed, true);
        if (embedSig) recordHandledKey(embedSig);
      }
    }
    if (data.mode === "new-conversation") {
      const okNew = startInNewConversation(cleanPrompt, data.autoSend !== false, lexEl);
      if (okNew && replyTargetWin) {
        try {
          replyTargetWin.postMessage(
            {
              type: "cd-fill-composer-ack",
              ok: true,
              mode: "new-conversation",
              id: data.id || "",
              subGroup,
              promptPrefix: normPromptPrefix(cleanPrompt)
            },
            "*"
          );
        } catch {}
      }
      return;
    }
    if (data.mode === "send") {
      if (hostEmbed) {
        const holdUntil = performance.now() + 380;
        hostEmbed._cdPendingSendDismissUntil = holdUntil;
        if (hostEmbed._cdTailEmbed) hostEmbed._cdTailEmbed._cdPendingSendDismissUntil = holdUntil;
        if (shouldDismissWholeCard) {
          armTailCardSendDismiss(viewEl, hostEmbed);
        } else if (embedSig && isTurnWrapUpOnlyHtml(rawDoc)) {
          recordHandledKey(embedSig);
        }
      }
      if (_bus.markSendIntent) {
        _bus.markSendIntent(viewEl, { skipArmTail: !shouldDismissWholeCard, targetEmbed: shouldDismissWholeCard ? hostEmbed : null });
      }
      const scopeCid = cid || "global";
      const slotsToClear = composerCardSlotsByCid.get(scopeCid);
      if (slotsToClear) slotsToClear.clear();
      const sendFallbackViaComposer = () => {
        if (!lexEl || !lexEl.isConnected) return false;
        bindCardDraftEditTracker(lexEl);
        hideComposerDuringAutoSend(lexEl);
        internalCardFilling = true;
        let okFb = false;
        try {
          okFb = fillPlainTextIntoLexical(lexEl, cleanPrompt, true);
        } finally {
          internalCardFilling = false;
        }
        if (okFb) {
          if (cid && cid !== "global") {
            lexEl._cdRestoredForCid = cid;
            cardComposerDraftsByCid.delete(cid);
          }
          const scopeFb = (lexEl.closest && lexEl.closest(".surface-composer-card")) || viewEl || document;
          ensureComposerSendReady(lexEl, true, scopeFb);
        }
        return okFb;
      };
      const directPromise = sendPromptDirectly(viewEl, cleanPrompt, frameEl);
      if (directPromise) {
        directPromise.then(
          (res) => {
            if (res && (res.status === "failed" || res.status === "empty")) {
              sendFallbackViaComposer();
            }
          },
          () => {
            sendFallbackViaComposer();
          }
        );
        if (replyTargetWin) {
          try {
            replyTargetWin.postMessage(
              {
                type: "cd-fill-composer-ack",
                ok: true,
                mode: "send",
                id: data.id || "",
                subGroup,
                activeSubGroups: [],
                activeSlots: [],
                composerText: "",
                promptPrefix: normPromptPrefix(cleanPrompt)
              },
              "*"
            );
          } catch {}
        }
        return;
      }
      if (sendFallbackViaComposer() && replyTargetWin) {
        try {
          replyTargetWin.postMessage(
            {
              type: "cd-fill-composer-ack",
              ok: true,
              mode: "send",
              id: data.id || "",
              subGroup,
              activeSubGroups: [],
              activeSlots: [],
              composerText: "",
              promptPrefix: normPromptPrefix(cleanPrompt)
            },
            "*"
          );
        } catch {}
      }
      return;
    }
    if (!lexEl) return;
    bindCardDraftEditTracker(lexEl);
    const isClearSub = cleanPrompt === "__CLEAR_SUBGROUP__";
    const isClearCard = data.mode === "clear-card" || cleanPrompt === "__CLEAR__";
    const wantSend = false;
    const wantToggleOff = !wantSend && (isClearSub || data.toggleOff === true || frameEl._cdLastWasSelected === true);
    const grpCandidates = Array.isArray(data.groupCandidates) ? data.groupCandidates : frameEl._cdLastGroupCandidates;
    frameEl._cdLastWasSelected = false;
    frameEl._cdLastGroupCandidates = null;
    const replaceExisting = data.replace !== false;
    const fillRes = replaceExisting
      ? computeMultiCardComposerFill(
          lexEl,
          cid,
          embedId,
          subGroup,
          isClearCard ? "__CLEAR__" : isClearSub ? "__CLEAR_SUBGROUP__" : cleanPrompt,
          data.candidates,
          subCount,
          wantSend,
          wantToggleOff,
          grpCandidates
        )
      : { text: cleanPrompt, action: "append-raw", activeSubGroups: [subGroup], activeSlots: [{ subGroup, text: cleanPrompt }] };
    internalCardFilling = true;
    let ok = false;
    try {
      ok =
        fillRes.action === "toggled-off" && !fillRes.text
          ? clearLexicalComposer(lexEl)
          : fillPlainTextIntoLexical(lexEl, fillRes.text, replaceExisting);
    } finally {
      internalCardFilling = false;
    }
    if (ok) {
      if (viewEl) {
        viewEl._cdUserClearedDraftCid = !wantSend && !fillRes.text ? cid || "" : "";
      }
      if (cid && cid !== "global") {
        lexEl._cdRestoredForCid = cid;
        if (wantSend || !fillRes.text) {
          cardComposerDraftsByCid.delete(cid);
        } else {
          cardComposerDraftsByCid.set(cid, {
            text: fillRes.text,
            turnCount: countViewUserTurns(viewEl)
          });
        }
      }
      const scope =
        (lexEl.closest && lexEl.closest(".surface-composer-card")) ||
        viewEl ||
        document;
      if (fillRes.action !== "toggled-off" || fillRes.text) {
        ensureComposerSendReady(lexEl, wantSend, scope);
      }
      const ackMode = wantSend ? "send" : fillRes.action === "toggled-off" ? "toggled-off" : "prefill";
      if (replyTargetWin) {
        try {
          replyTargetWin.postMessage(
            {
              type: "cd-fill-composer-ack",
              ok: true,
              mode: ackMode,
              id: data.id || "",
              subGroup,
              activeSubGroups: fillRes.activeSubGroups || [],
              activeSlots: fillRes.activeSlots || [],
              composerText: wantSend ? "" : fillRes.text || "",
              promptPrefix: normPromptPrefix(cleanPrompt)
            },
            "*"
          );
        } catch {}
      }
    }
  };

  const onEmbedFillMessage = (ev) => {
    const data = ev && ev.data;
    if (!data || typeof data !== "object") return;
    if (data.type === "PROMPT" && data._cdFallback === true) {
      if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
      return;
    }
    if (
      (data.type === "cd-embed-size" || data.type === "RESIZE") &&
      typeof data.height === "number" &&
      Number.isFinite(data.height)
    ) {
      const rFrame = resolveEmbedFrame(ev.source, data.sig);
      if (rFrame && rFrame._cdHealing) return;
      const rEmbed = (rFrame && rFrame._cdOrigEmbed) || (rFrame && rFrame.closest && rFrame.closest('[data-testid="agent-embed"]'));
      const tailHost = rFrame && rFrame.closest && rFrame.closest(".cd-turn-tail-embed");
      if (rEmbed && rEmbed.getAttribute("data-cd-embed-docked") === "1" && !tailHost) return;
      if (rEmbed && rEmbed._cdPendingSendDismissUntil && performance.now() < rEmbed._cdPendingSendDismissUntil) return;
      if (
        rFrame &&
        rEmbed &&
        !rEmbed.hasAttribute("data-cd-embed-hidden") &&
        (!tailHost || !tailHost.hasAttribute("data-cd-embed-hidden"))
      ) {
        if (data.type === "cd-embed-size") {
          if (data.height < 16) return;
          rFrame._cdHasOwnSizer = true;
          applyEmbedMeasuredHeight(rEmbed, tailHost, rFrame, data.height, typeof data.sig === "string" ? data.sig : "");
          return;
        }
        if (data.height > 26) {
          rEmbed._cdNativeResizeH = data.height;
          if (tailHost) tailHost._cdNativeResizeH = data.height;
        }
        if (rFrame._cdHasOwnSizer) return;
        if (data.height <= 26) {
          pingFrameForSize(rFrame, tailHost || rEmbed);
          return;
        }
        applyEmbedMeasuredHeight(rEmbed, tailHost, rFrame, data.height, typeof data.sig === "string" ? data.sig : "");
      }
      return;
    }
    if (data.type === "cd-embed-preclick") {
      const preFrame = resolveEmbedFrame(ev.source, data.sig);
      if (preFrame) {
        preFrame._cdLastSubGroup = typeof data.subGroup === "string" && data.subGroup ? data.subGroup : "sc0";
        preFrame._cdLastSubCount = typeof data.subCardCount === "number" && data.subCardCount > 0 ? data.subCardCount : 1;
        preFrame._cdLastWasSelected = data.wasSelected === true;
        preFrame._cdLastWasCustom = data.wasCustomInput === true;
        preFrame._cdLastGroupCandidates = Array.isArray(data.groupCandidates) ? data.groupCandidates : null;
        preFrame._cdLastGroupHeader = typeof data.groupHeader === "string" ? data.groupHeader.trim() : "";
        clearPendingEmbedFallback(preFrame);
        const fbTxt = typeof data.fallbackText === "string" ? data.fallbackText.trim() : "";
        const fbMode = typeof data.fallbackMode === "string" ? data.fallbackMode : "";
        if (fbTxt && (fbMode === "send" || fbMode === "prefill" || fbMode === "new-conversation")) {
          const srcWin = ev.source;
          preFrame._cdPendingFallback = {
            text: fbTxt,
            mode: fbMode,
            srcWin,
            timer: window.setTimeout(() => {
              const pend = preFrame._cdPendingFallback;
              preFrame._cdPendingFallback = null;
              if (pend) {
                executeEmbedComposerAction(
                  preFrame,
                  pend.srcWin,
                  { type: "cd-fill-composer", mode: pend.mode, replace: true },
                  pend.text
                );
              }
            }, 65)
          };
        }
      }
      return;
    }
    if (data.type === "cd-embed-row-handled") {
      const rowFrame = resolveEmbedFrame(ev.source, data.sig);
      if (rowFrame && typeof data.rowSig === "string" && data.rowSig.trim()) {
        const cid = getCascadeScopeId(resolveHostViewForEmbed(rowFrame) || rowFrame);
        recordHandledKey(cid + "|row|" + normPromptPrefix(data.rowSig));
      }
      return;
    }
    if (data.type === "cd-embed-visibility") {
      const visFrame = resolveEmbedFrame(ev.source, data.sig);
      const visTail = visFrame && visFrame.closest && visFrame.closest(".cd-turn-tail-embed");
      const visEmbed =
        (visFrame && visFrame._cdOrigEmbed) ||
        (visFrame && visFrame.closest && visFrame.closest('[data-testid="agent-embed"]'));
      const visTarget = visEmbed || visTail;
      if (visTarget && data.hidden === true) {
        const rawVis = visEmbed ? getCanonicalEmbedRaw(visEmbed) : "";
        if (rawVis && isDecisionOrPatrolCardHtml(rawVis)) return;
        const hostView = resolveHostViewForEmbed(visFrame);
        const sig =
          (typeof data.sig === "string" && /^h[0-9a-f]{8}$/.test(data.sig) ? data.sig : "") ||
          (visTail && visTail._cdEmbedSig) ||
          getEmbedSigHash(getCascadeScopeId(hostView || visTarget), rawVis);
        if (sig) recordHandledKey(sig);
        if (visEmbed && visEmbed._cdPendingSendDismissUntil && performance.now() < visEmbed._cdPendingSendDismissUntil) {
          armTailCardSendDismiss(hostView || visEmbed, visEmbed);
          return;
        }
        if (visEmbed) visEmbed._cdForceHidden = true;
        setEmbedHidden(visTarget, true);
      }
      return;
    }
    const msgType = typeof data.type === "string" ? data.type : "";
    if (EMBED_CONTROL_TYPES.has(msgType)) return;
    const hasExplicitTextField =
      typeof data.text === "string" ||
      typeof data.prompt === "string" ||
      typeof data.command === "string" ||
      typeof data.value === "string";
    const rawPayloadText =
      typeof data.text === "string"
        ? data.text
        : typeof data.prompt === "string"
          ? data.prompt
          : typeof data.command === "string"
            ? data.command
            : typeof data.value === "string"
              ? data.value
              : "";
    if (rawPayloadText.length > 65536) return;
    const frameEl = resolveEmbedFrame(ev.source, data.sig);
    if (!frameEl) return;
    const isBatchSlotsMsg = data.mode === "fill-batch-slots" && Array.isArray(data.batchSlots) && data.batchSlots.length > 0;
    const isEmptyClearSignal =
      !isBatchSlotsMsg &&
      hasExplicitTextField &&
      !/\S/.test(rawPayloadText) &&
      data.mode !== "send" &&
      data.mode !== "new-conversation" &&
      (EMBED_ACTION_TYPE_RE.test(msgType) || data.mode === "clear-card" || data.toggleOff === true || data.replace === true);
    if (!isBatchSlotsMsg && !/\S/.test(rawPayloadText) && !isEmptyClearSignal) return;
    const isRecognizedAction =
      isBatchSlotsMsg ||
      EMBED_ACTION_TYPE_RE.test(msgType) ||
      data.mode === "send" ||
      data.mode === "prefill" ||
      data.mode === "new-conversation" ||
      data.mode === "clear-card" ||
      data.toggleOff === true ||
      data.replace === true ||
      Array.isArray(data.candidates);
    if (!isRecognizedAction) return;
    executeEmbedComposerAction(frameEl, ev.source, data, isEmptyClearSignal ? "__CLEAR_SUBGROUP__" : rawPayloadText);
  };

  const onPageHideFlush = () => flushAllPatchedEditors();
  document.addEventListener("paste", onComposerPasteCapture, true);
  document.addEventListener("keydown", onPasteDocKeyDownCapture, true);
  document.addEventListener("click", onPasteDocClickCapture, true);
  document.addEventListener("click", onTxtCardClick, false);
  document.addEventListener("click", onStepPlanItemClick, false);
  window.addEventListener("message", onEmbedFillMessage, true);
  window.addEventListener("pagehide", onPageHideFlush, { passive: true });
