  const watchedIcons = new WeakSet();
  const syncModelIconFallback = (trigger) => {
    if (!trigger) return;
    const icon = trigger.querySelector('[data-testid="model-selector-icon"], img[data-icon]');
    if (icon && icon.tagName === "IMG") {
      if (!watchedIcons.has(icon)) {
        watchedIcons.add(icon);
        const resync = () => syncModelIconFallback(trigger);
        icon.addEventListener("load", resync, { once: true });
        icon.addEventListener("error", resync, { once: true });
      }
      if (icon.complete && icon.naturalWidth > 0) {
        if (trigger.hasAttribute("data-cd-model-fallback")) trigger.removeAttribute("data-cd-model-fallback");
        return;
      }
      if (!icon.complete) return;
    } else if (icon) {
      if (trigger.hasAttribute("data-cd-model-fallback")) trigger.removeAttribute("data-cd-model-fallback");
      return;
    }
    const label = (trigger.getAttribute("data-model-label") || trigger.textContent || "").trim();
    const kind = /gemini|orchestrator/i.test(label) ? "gemini" : "";
    if (kind) {
      if (trigger.getAttribute("data-cd-model-fallback") !== kind) trigger.setAttribute("data-cd-model-fallback", kind);
    } else if (trigger.hasAttribute("data-cd-model-fallback")) {
      trigger.removeAttribute("data-cd-model-fallback");
    }
  };

  const EXP_RAIL_SEL = '[data-testid="tool-group-collapsible"], [data-testid="thought-collapsible"], [data-testid="thinking-collapsible-trigger"], [data-testid="subagent-group-collapsible"], [data-testid="progress-updates-collapsible"]';
  const HOVER_CARD_TITLE_SEL = '[data-testid="sidebar-agent-hover-card"], [data-testid="sidebar-agent-hover-card-title"], [data-testid="coordinator-hover-card-title"], [data-testid="context-provider-hover-card-title"], [data-testid="ask-question-option-hover-card"]';
  const ASK_PRIMARY_RE = /\(Recommended\)|（推荐）|\bRecommended\b|已完成登录|已登录|继续执行|Continue/i;

  const isPositionerNode = (el) => {
    if (!el || el.nodeType !== 1) return false;
    if (
      el.hasAttribute("data-side") ||
      el.hasAttribute("data-radix-popper-content-wrapper") ||
      el.getAttribute("role") === "presentation"
    ) {
      return true;
    }
    const st = el.getAttribute("style") || "";
    return st.includes("position:") && (st.includes("fixed") || st.includes("absolute") || st.includes("translate"));
  };

  const tagSingleHoverPopup = (popupEl) => {
    if (!popupEl || popupEl.nodeType !== 1) return;
    if (popupEl.getAttribute("data-cd-hover-card") !== "1") {
      popupEl.setAttribute("data-cd-hover-card", "1");
    }
    let cur = popupEl.parentElement;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (cur.classList && cur.classList.contains("bg-sidebar")) break;
      if (cur.getAttribute("data-cd-hover-shell") !== "1") {
        cur.setAttribute("data-cd-hover-shell", "1");
      }
      cur = cur.parentElement;
    }
  };

  const tagSingleHoverTitle = (titleEl) => {
    if (!titleEl || titleEl.nodeType !== 1) return;
    const directPopup = titleEl.closest && titleEl.closest("[data-hover-card-popup]");
    if (directPopup) {
      tagSingleHoverPopup(directPopup);
      return;
    }
    const chain = [];
    let cur = titleEl.parentElement;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (cur.classList && cur.classList.contains("bg-sidebar")) break;
      chain.push(cur);
      cur = cur.parentElement;
    }
    if (!chain.length) return;
    let posIdx = chain.length;
    for (let i = 0; i < chain.length; i++) {
      if (isPositionerNode(chain[i])) {
        posIdx = i;
        break;
      }
    }
    const titleLen = (titleEl.textContent || "").trim().length;
    let cardIdx = 0;
    const limit = Math.max(1, posIdx);
    for (let i = 0; i < limit; i++) {
      const cand = chain[i];
      const candLen = (cand.textContent || "").trim().length;
      if (cand.children.length >= 2 || candLen > titleLen + 2) {
        cardIdx = i;
        break;
      }
      cardIdx = i;
    }
    const cardEl = chain[cardIdx];
    if (cardEl && cardEl.getAttribute("data-cd-hover-card") !== "1") {
      cardEl.setAttribute("data-cd-hover-card", "1");
    }
    for (let i = cardIdx + 1; i < chain.length; i++) {
      if (chain[i].getAttribute("data-cd-hover-shell") !== "1") {
        chain[i].setAttribute("data-cd-hover-shell", "1");
      }
    }
  };

  const tagAskQuestionCards = (root) => {
    let scope = document;
    if (root && root.nodeType === 1) {
      scope =
        (root.closest &&
          root.closest(
            '[data-testid="interaction-takeover-card"], [data-testid="battle-winner-survey"], .agy-takeover-frame, .agy-takeover-card, [data-cd-ask-card="1"]'
          )) ||
        (root.parentElement && root.parentElement.parentElement) ||
        root;
    }
    const markDockEnter = (el) => {
      if (!el || el._cdDockEnterSeen) return;
      el._cdDockEnterSeen = 1;
      const dView = el.closest && el.closest('[data-testid="conversation-view"]');
      if (dView && _bus.isViewReadyForLiveAnims && _bus.isViewReadyForLiveAnims(dView)) {
        el.setAttribute("data-cd-dock-enter", "1");
        if (el._cdDockEnterTimer) window.clearTimeout(el._cdDockEnterTimer);
        el._cdDockEnterTimer = window.setTimeout(() => {
          el._cdDockEnterTimer = 0;
          if (el.isConnected) el.removeAttribute("data-cd-dock-enter");
        }, 240);
      }
    };
    const frames = scope.querySelectorAll('.agy-takeover-frame, [data-testid="interaction-takeover-card"], [data-testid="battle-winner-survey"]');
    for (let i = 0; i < frames.length; i++) {
      if (frames[i].getAttribute("data-cd-ask-frame") !== "1") {
        frames[i].setAttribute("data-cd-ask-frame", "1");
        markDockEnter(frames[i]);
      }
    }
    if (
      scope !== document &&
      scope.matches &&
      scope.matches('.agy-takeover-frame, [data-testid="interaction-takeover-card"], [data-testid="battle-winner-survey"]') &&
      scope.getAttribute("data-cd-ask-frame") !== "1"
    ) {
      scope.setAttribute("data-cd-ask-frame", "1");
      markDockEnter(scope);
    }
    const headers = scope.querySelectorAll('[data-testid="ask-question-header-text"]');
    for (let i = 0; i < headers.length; i++) {
      const hdr = headers[i];
      let headRow = hdr.parentElement;
      for (let s = 0; headRow && s < 4 && headRow !== document.body; s++) {
        if (headRow.classList && headRow.classList.contains("justify-between")) {
          if (headRow.getAttribute("data-cd-ask-head") !== "1") headRow.setAttribute("data-cd-ask-head", "1");
          const headWrap = headRow.parentElement;
          if (
            headWrap &&
            headWrap !== document.body &&
            headWrap.children.length === 1 &&
            headWrap.getAttribute("data-cd-ask-head-wrap") !== "1"
          ) {
            headWrap.setAttribute("data-cd-ask-head-wrap", "1");
          }
          break;
        }
        headRow = headRow.parentElement;
      }
      const takeoverCard =
        hdr.closest &&
        hdr.closest('.agy-takeover-card, [data-testid="battle-winner-survey"] > div');
      let innerRoot = hdr.parentElement;
      for (let s = 0; innerRoot && s < 6 && innerRoot !== document.body; s++) {
        if (innerRoot === takeoverCard) {
          innerRoot = null;
          break;
        }
        if (
          innerRoot.querySelector &&
          (innerRoot.querySelector('[data-testid="ask-question-option"]') ||
            innerRoot.querySelector('[data-testid="ask-question-writein"]') ||
            innerRoot.querySelector('[data-testid="permission-target-editor"]'))
        ) {
          break;
        }
        innerRoot = innerRoot.parentElement;
      }
      const surfaceEl = takeoverCard || innerRoot;
      if (surfaceEl) {
        if (surfaceEl.getAttribute("data-cd-ask-card") !== "1") {
          surfaceEl.setAttribute("data-cd-ask-card", "1");
          if (!surfaceEl.closest('[data-cd-ask-frame="1"]')) markDockEnter(surfaceEl);
        }
        if (surfaceEl.hasAttribute("data-cd-ask-inner")) surfaceEl.removeAttribute("data-cd-ask-inner");
        const isQuestionOnly =
          !!surfaceEl.querySelector('[data-testid="ask-question-option"]') &&
          !surfaceEl.querySelector('[data-testid="permission-target-editor"]');
        if (isQuestionOnly) {
          if (surfaceEl.getAttribute("data-cd-ask-kind") !== "question") surfaceEl.setAttribute("data-cd-ask-kind", "question");
          const isMulti = !!surfaceEl.querySelector('input[type="checkbox"], [role="checkbox"]');
          if (isMulti) {
            if (surfaceEl.getAttribute("data-cd-ask-multi") !== "1") surfaceEl.setAttribute("data-cd-ask-multi", "1");
          } else if (surfaceEl.hasAttribute("data-cd-ask-multi")) {
            surfaceEl.removeAttribute("data-cd-ask-multi");
          }
        } else {
          if (surfaceEl.hasAttribute("data-cd-ask-kind")) surfaceEl.removeAttribute("data-cd-ask-kind");
          if (surfaceEl.hasAttribute("data-cd-ask-multi")) surfaceEl.removeAttribute("data-cd-ask-multi");
        }
      }
      if (takeoverCard && innerRoot && innerRoot !== takeoverCard) {
        if (innerRoot.hasAttribute("data-cd-ask-card")) innerRoot.removeAttribute("data-cd-ask-card");
        if (innerRoot.getAttribute("data-cd-ask-inner") !== "1") innerRoot.setAttribute("data-cd-ask-inner", "1");
      }
    }
    const writeIns = scope.querySelectorAll('[data-testid="ask-question-writein"]');
    const writeInActiveCards = new WeakSet();
    for (let i = 0; i < writeIns.length; i++) {
      const ta = writeIns[i];
      const lbl = ta.closest("label");
      if (lbl) {
        if (lbl.getAttribute("data-cd-ask-writein-row") !== "1") lbl.setAttribute("data-cd-ask-writein-row", "1");
        const hostCard = lbl.closest('[data-cd-ask-card="1"], [data-cd-ask-frame="1"]');
        const isMultiCard = !!(hostCard && hostCard.getAttribute("data-cd-ask-multi") === "1");
        const wInp = lbl.querySelector("input");
        const hasTyped = ((ta.value || "").trim().length > 0);
        const isFocused = document.activeElement === ta;
        const wExplicit =
          isFocused ||
          !!(wInp && wInp.checked) ||
          lbl.classList.contains("bg-secondary") ||
          lbl.getAttribute("data-selected") === "true" ||
          lbl.getAttribute("aria-checked") === "true" ||
          lbl.getAttribute("data-state") === "checked";
        const wSel =
          wExplicit ||
          (!isMultiCard && hasTyped && !(hostCard && hostCard._cdWriteInSuppressedByOption));
        if (wSel) {
          if (lbl.getAttribute("data-cd-ask-sel") !== "1") lbl.setAttribute("data-cd-ask-sel", "1");
          if (hostCard && !isMultiCard) writeInActiveCards.add(hostCard);
        } else if (lbl.hasAttribute("data-cd-ask-sel")) {
          lbl.removeAttribute("data-cd-ask-sel");
        }
        const wrap = lbl.parentElement;
        if (wrap) {
          if (wrap.getAttribute("data-cd-ask-bottom") !== "1") wrap.setAttribute("data-cd-ask-bottom", "1");
          if (wSel) {
            if (wrap.getAttribute("data-cd-ask-writein-sel") !== "1") wrap.setAttribute("data-cd-ask-writein-sel", "1");
          } else if (wrap.hasAttribute("data-cd-ask-writein-sel")) {
            wrap.removeAttribute("data-cd-ask-writein-sel");
          }
        }
      }
    }
    const allAskCards = scope.querySelectorAll('[data-cd-ask-card="1"], [data-cd-ask-frame="1"]');
    for (let i = 0; i < allAskCards.length; i++) {
      if (writeInActiveCards.has(allAskCards[i])) {
        if (allAskCards[i].getAttribute("data-cd-writein-active") !== "1") {
          allAskCards[i].setAttribute("data-cd-writein-active", "1");
        }
      } else if (allAskCards[i].hasAttribute("data-cd-writein-active")) {
        allAskCards[i].removeAttribute("data-cd-writein-active");
      }
    }
    if (scope !== document && scope.hasAttribute && (scope.hasAttribute("data-cd-ask-card") || scope.hasAttribute("data-cd-ask-frame"))) {
      if (writeInActiveCards.has(scope)) {
        if (scope.getAttribute("data-cd-writein-active") !== "1") scope.setAttribute("data-cd-writein-active", "1");
      } else if (scope.hasAttribute("data-cd-writein-active")) {
        scope.removeAttribute("data-cd-writein-active");
      }
    }
    const submitBtns = scope.querySelectorAll('[data-testid="interaction-continue-button"], [data-testid="interaction-skip-button"]');
    for (let i = 0; i < submitBtns.length; i++) {
      const bar = submitBtns[i].parentElement;
      if (bar && bar.tagName === "DIV" && bar.getAttribute("data-cd-ask-footer") !== "1") {
        bar.setAttribute("data-cd-ask-footer", "1");
      }
    }
    const opts = scope.querySelectorAll('[data-testid="ask-question-option"]');
    const seenGroups = new WeakSet();
    for (let i = 0; i < opts.length; i++) {
      const opt = opts[i];
      let grp = opt.parentElement;
      if (grp && grp.parentElement && grp.parentElement.getAttribute("role") === "radiogroup") {
        grp = grp.parentElement;
      }
      if (!grp || seenGroups.has(grp)) continue;
      seenGroups.add(grp);
      if (grp.getAttribute("data-cd-ask-list") !== "1") grp.setAttribute("data-cd-ask-list", "1");
      if (
        grp.parentElement &&
        grp.parentElement !== document.body &&
        grp.parentElement.getAttribute("data-cd-ask-card") !== "1" &&
        grp.parentElement.getAttribute("data-cd-ask-inner") !== "1" &&
        grp.parentElement.getAttribute("data-cd-ask-body") !== "1"
      ) {
        grp.parentElement.setAttribute("data-cd-ask-body", "1");
      }
      const hostCard = grp.closest('[data-cd-ask-card="1"], [data-cd-ask-frame="1"]');
      const suppressPresetSel = !!(
        hostCard &&
        hostCard.getAttribute("data-cd-ask-multi") !== "1" &&
        writeInActiveCards.has(hostCard)
      );
      const list = grp.querySelectorAll('[data-testid="ask-question-option"]');
      let marked = false;
      for (let j = 0; j < list.length; j++) {
        const itemHost =
          list[j].parentElement && list[j].parentElement !== grp && list[j].parentElement.tagName === "DIV"
            ? list[j].parentElement
            : list[j];
        if (itemHost.getAttribute("data-cd-ask-opt-item") !== "1") {
          itemHost.setAttribute("data-cd-ask-opt-item", "1");
        }
        const inp = list[j].querySelector("input");
        const isSel =
          !suppressPresetSel &&
          (!!(inp && inp.checked) ||
            list[j].classList.contains("bg-secondary") ||
            list[j].getAttribute("aria-checked") === "true" ||
            list[j].getAttribute("data-selected") === "true" ||
            list[j].getAttribute("data-state") === "checked");
        if (isSel) {
          if (list[j].getAttribute("data-cd-ask-sel") !== "1") list[j].setAttribute("data-cd-ask-sel", "1");
          if (itemHost.getAttribute("data-cd-ask-sel") !== "1") itemHost.setAttribute("data-cd-ask-sel", "1");
        } else {
          if (list[j].hasAttribute("data-cd-ask-sel")) list[j].removeAttribute("data-cd-ask-sel");
          if (itemHost.hasAttribute("data-cd-ask-sel")) itemHost.removeAttribute("data-cd-ask-sel");
        }
        const optTxtEl = list[j].querySelector('[data-testid="ask-question-option-text"]');
        if (optTxtEl && optTxtEl.getAttribute("data-cd-rec-upgraded") !== "1") {
          const walker = document.createTreeWalker(optTxtEl, NodeFilter.SHOW_TEXT);
          const firstTn = walker.nextNode();
          if (firstTn && firstTn.nodeValue) {
            const m = firstTn.nodeValue.match(/^\s*(\(Recommended\)|（推荐）|\[Recommended\])\s*/i);
            if (m && firstTn.parentNode) {
              const rest = firstTn.nodeValue.slice(m[0].length);
              const isCjk = /[\u4e00-\u9fff]/.test(m[1] + rest);
              optTxtEl.setAttribute("data-cd-rec-upgraded", "1");
              firstTn._cdOrigRecPrefix = m[0];
              firstTn.nodeValue = rest;
              const pill = document.createElement("span");
              pill.className = "cd-ask-rec-pill";
              pill.setAttribute("data-ag-plugin-ui", "1");
              pill.setAttribute("data-ag-no-i18n", "1");
              pill.textContent = isCjk ? "推荐" : "Recommended";
              firstTn.parentNode.insertBefore(pill, firstTn);
            }
          }
        }
        const txt = (list[j].textContent || "").trim();
        if (!marked && ASK_PRIMARY_RE.test(txt)) {
          if (list[j].getAttribute("data-cd-ask-primary") !== "1") list[j].setAttribute("data-cd-ask-primary", "1");
          marked = true;
        } else if (list[j].hasAttribute("data-cd-ask-primary")) {
          list[j].removeAttribute("data-cd-ask-primary");
        }
      }
    }
    const receipts =
      scope.getAttribute && scope.getAttribute("data-testid") === "ask-question-entry-readonly"
        ? [scope]
        : scope.querySelectorAll
          ? scope.querySelectorAll('[data-testid="ask-question-entry-readonly"]')
          : [];
    for (let i = 0; i < receipts.length; i++) {
      const entry = receipts[i];
      const listBox = entry.parentElement;
      const box =
        listBox && listBox.classList && listBox.classList.contains("rounded-xl")
          ? listBox
          : listBox && listBox.parentElement && listBox.parentElement.classList && listBox.parentElement.classList.contains("rounded-xl")
            ? listBox.parentElement
            : null;
      if (box && box.getAttribute("data-cd-ask-receipt") !== "1") {
        box.setAttribute("data-cd-ask-receipt", "1");
        const firstCh = box.firstElementChild;
        if (firstCh && firstCh !== listBox && box !== listBox && firstCh.getAttribute("data-cd-ask-receipt-head") !== "1") {
          firstCh.setAttribute("data-cd-ask-receipt-head", "1");
        }
        if (box === listBox) {
          box.setAttribute("data-cd-ask-receipt-inline", "1");
          let cur = box.parentElement;
          for (let step = 0; cur && step < 6 && cur !== document.body; step++) {
            if (cur.classList && (cur.classList.contains("pl-2") || cur.classList.contains("pl-3"))) {
              if (cur.getAttribute("data-cd-ask-receipt-wrap") !== "1") cur.setAttribute("data-cd-ask-receipt-wrap", "1");
            }
            const prevSib = cur.previousElementSibling;
            if (prevSib && prevSib.getAttribute("role") === "button" && prevSib.hasAttribute("aria-expanded")) {
              if (prevSib.getAttribute("data-cd-ask-toggle") !== "1") prevSib.setAttribute("data-cd-ask-toggle", "1");
              break;
            }
            cur = cur.parentElement;
          }
        }
        const rView = box.closest && box.closest('[data-testid="conversation-view"]');
        if (
          rView &&
          !rView.hasAttribute("data-cd-switching") &&
          !rView.hasAttribute("data-cd-hydrating") &&
          box.closest('[data-turn-content="latest"]')
        ) {
          box.setAttribute("data-cd-receipt-enter", "1");
          box._cdRecEnterTimer = window.setTimeout(() => {
            box._cdRecEnterTimer = 0;
            if (box.isConnected) box.removeAttribute("data-cd-receipt-enter");
          }, 240);
        }
      }
      const ansDiv = entry.lastElementChild;
      if (ansDiv && ansDiv !== entry.firstElementChild && ansDiv.getAttribute("data-cd-rec-upgraded") !== "1") {
        const walker = document.createTreeWalker(ansDiv, NodeFilter.SHOW_TEXT);
        const firstTn = walker.nextNode();
        if (firstTn && firstTn.nodeValue) {
          const m = firstTn.nodeValue.match(/^\s*(\(Recommended\)|（推荐）|\[Recommended\])\s*/i);
          if (m && firstTn.parentNode) {
            const rest = firstTn.nodeValue.slice(m[0].length);
            const isCjk = /[\u4e00-\u9fff]/.test(m[1] + rest);
            ansDiv.setAttribute("data-cd-rec-upgraded", "1");
            firstTn._cdOrigRecPrefix = m[0];
            firstTn.nodeValue = rest;
            const pill = document.createElement("span");
            pill.className = "cd-ask-rec-pill";
            pill.setAttribute("data-ag-plugin-ui", "1");
            pill.setAttribute("data-ag-no-i18n", "1");
            pill.textContent = isCjk ? "推荐" : "Recommended";
            firstTn.parentNode.insertBefore(pill, firstTn);
          }
        }
      }
    }
  };

  const tagPortalCards = (root) => {
    const scope = root && root.nodeType === 1 ? root : document;
    if (scope.hasAttribute && scope.hasAttribute("data-hover-card-popup")) {
      tagSingleHoverPopup(scope);
    }
    if (scope.matches && scope.matches(HOVER_CARD_TITLE_SEL)) {
      tagSingleHoverTitle(scope);
    }
    if (scope.querySelectorAll) {
      const popups = scope.querySelectorAll("[data-hover-card-popup]");
      for (let i = 0; i < popups.length; i++) tagSingleHoverPopup(popups[i]);
      const titles = scope.querySelectorAll(HOVER_CARD_TITLE_SEL);
      for (let i = 0; i < titles.length; i++) tagSingleHoverTitle(titles[i]);
    }
    tagAskQuestionCards(scope);
  };

  const scheduleAskCardSync = (card) => {
    if (!card) return;
    tagAskQuestionCards(card);
    if (!card._cdAskRaf) {
      card._cdAskRaf = window.requestAnimationFrame(() => {
        card._cdAskRaf = 0;
        if (card.isConnected) tagAskQuestionCards(card);
      });
    }
  };

  const pendingAskStopTimers = new Set();
  const clearTerminalAskStop = (view) => {
    if (!view || !view._cdAskStopTimer) return;
    window.clearTimeout(view._cdAskStopTimer);
    pendingAskStopTimers.delete(view._cdAskStopTimer);
    view._cdAskStopTimer = 0;
  };
  const isSingleQuestionAskCard = (card) => {
    if (!card || card.getAttribute("data-cd-ask-multi") === "1") return false;
    if (card.querySelector('[data-testid="permission-target-editor"]')) return false;
    if (card.querySelectorAll('[data-cd-ask-list="1"]').length > 1) return false;
    const hdr = card.querySelector('[data-testid="ask-question-header-text"]');
    if (hdr && /^[2-9]\d*\s*(?:questions?|个问题|道问题|个提问)/i.test((hdr.textContent || "").trim())) return false;
    return true;
  };
  const readAskOptionCleanText = (optEl) => {
    if (!optEl) return "";
    const holder = optEl.querySelector('[data-testid="ask-question-option-text"]') || optEl;
    const cl = holder.cloneNode(true);
    cl.querySelectorAll(".cd-ask-rec-pill").forEach((p) => p.remove());
    return String(cl.textContent || "").replace(/\s+/g, " ").trim();
  };
  const armTerminalAskStop = (view) => {
    if (!view || !view.isConnected) return;
    clearTerminalAskStop(view);
    const scope0 = view.querySelector('[data-turn-content="latest"]') || view;
    const baseReceipts = scope0.querySelectorAll('[data-testid="ask-question-entry-readonly"]').length;
    const armedAt = performance.now();
    let receiptSeenAt = 0;
    const scheduleNext = () => {
      const tid = window.setTimeout(() => {
        pendingAskStopTimers.delete(tid);
        if (view._cdAskStopTimer === tid) view._cdAskStopTimer = 0;
        poll();
      }, 45);
      pendingAskStopTimers.add(tid);
      view._cdAskStopTimer = tid;
    };
    const poll = () => {
      if (!view.isConnected || performance.now() - armedAt > 4200) {
        clearTerminalAskStop(view);
        return;
      }
      const scope = view.querySelector('[data-turn-content="latest"]') || view;
      const liveOpt = scope.querySelector(
        '[data-testid="ask-question-option"]:not(:disabled):not([aria-disabled="true"]):not(.cursor-not-allowed)'
      );
      if (liveOpt) {
        if (performance.now() - armedAt > 900) {
          clearTerminalAskStop(view);
          return;
        }
        scheduleNext();
        return;
      }
      const receipts = scope.querySelectorAll('[data-testid="ask-question-entry-readonly"]');
      if (receipts.length > baseReceipts) {
        const lastR = receipts[receipts.length - 1];
        const ansEl = lastR && lastR.lastElementChild;
        const ansTxt = ansEl && ansEl !== lastR.firstElementChild ? String(ansEl.textContent || "").trim() : "";
        if (ansTxt && (/\(write-in\)/i.test(ansTxt) || (_bus.isTerminalNoOpChoice && !_bus.isTerminalNoOpChoice(ansTxt)))) {
          clearTerminalAskStop(view);
          return;
        }
        if (!receiptSeenAt) receiptSeenAt = performance.now();
      } else if (!receiptSeenAt && performance.now() - armedAt >= 180) {
        receiptSeenAt = performance.now();
      }
      const cancelBtn = view.querySelector(
        '[data-testid="input-cancel-button"], button.agy-stop-button, button[data-tooltip-id="input-send-button-cancel-tooltip"]'
      );
      const hasDoneBar = !!scope.querySelector('[data-testid="cascade-system-message-toolbar"], fieldset[aria-label="Response actions"]');
      if (hasDoneBar && !cancelBtn) {
        clearTerminalAskStop(view);
        return;
      }
      if (receiptSeenAt > 0 && performance.now() - receiptSeenAt >= 65 && cancelBtn) {
        clearTerminalAskStop(view);
        try {
          cancelBtn.click();
        } catch {}
        const flushTid = window.setTimeout(() => {
          pendingAskStopTimers.delete(flushTid);
          if (!view.isConnected) return;
          if (_bus.statusKick) _bus.statusKick();
          if (_bus.syncStepPlans) _bus.syncStepPlans(view);
          const qCard = view.querySelector('[data-testid="queued-messages-card"]');
          if (qCard) {
            const sendNow = qCard.querySelector(
              'button[aria-label*="send" i], button[aria-label*="发送"], button[data-testid*="send" i], button[data-tooltip-id*="send" i]'
            );
            if (sendNow && !sendNow.disabled) {
              try {
                sendNow.click();
              } catch {}
            }
          }
        }, 180);
        pendingAskStopTimers.add(flushTid);
        return;
      }
      scheduleNext();
    };
    scheduleNext();
  };

  const onAskCardEvent = (event) => {
    const tgt = event && event.target;
    if (!tgt || !tgt.closest) return;
    const card = tgt.closest('[data-cd-ask-card="1"], [data-cd-ask-frame="1"]');
    if (!card) return;
    const isMulti = card.getAttribute("data-cd-ask-multi") === "1";
    if (!isMulti) {
      if (tgt.closest('[data-cd-ask-writein-row="1"], [data-testid="ask-question-writein"]')) {
        card._cdWriteInSuppressedByOption = false;
        card._cdPickedNoOp = false;
      } else if (
        (event.type === "pointerdown" || event.type === "click" || event.type === "change") &&
        tgt.closest('[data-testid="ask-question-option"]')
      ) {
        card._cdWriteInSuppressedByOption = true;
        const ta = card.querySelector('[data-testid="ask-question-writein"]');
        if (ta && document.activeElement === ta) ta.blur();
        card.removeAttribute("data-cd-writein-active");
      }
    }
    if (event.type === "click" && isSingleQuestionAskCard(card) && card.getAttribute("data-cd-writein-active") !== "1") {
      const optEl = tgt.closest('[data-testid="ask-question-option"]');
      if (optEl) {
        const optTxt = readAskOptionCleanText(optEl);
        card._cdPickedNoOp = !!(_bus.isTerminalNoOpChoice && _bus.isTerminalNoOpChoice(optTxt));
        if (card._cdPickedNoOp && !card.querySelector('[data-testid="interaction-continue-button"]')) {
          armTerminalAskStop(card.closest('[data-testid="conversation-view"]'));
        }
      } else if (tgt.closest('[data-testid="interaction-continue-button"]')) {
        const selOpt = card.querySelector('[data-testid="ask-question-option"][data-cd-ask-sel="1"]');
        const selTxt = selOpt ? readAskOptionCleanText(selOpt) : "";
        if ((selTxt && _bus.isTerminalNoOpChoice && _bus.isTerminalNoOpChoice(selTxt)) || (!selOpt && card._cdPickedNoOp)) {
          armTerminalAskStop(card.closest('[data-testid="conversation-view"]'));
        }
      }
    }
    scheduleAskCardSync(card);
  };
  const onAskCardKeydown = (event) => {
    if (!event || event.key !== "Enter" || event.shiftKey || event.isComposing) return;
    const tgt = event.target;
    if (!tgt || !tgt.closest || tgt.closest('[data-testid="ask-question-writein"]')) return;
    const card = tgt.closest('[data-cd-ask-card="1"], [data-cd-ask-frame="1"]');
    if (!card || !isSingleQuestionAskCard(card) || card.getAttribute("data-cd-writein-active") === "1") return;
    const selOpt = card.querySelector('[data-testid="ask-question-option"][data-cd-ask-sel="1"]');
    const selTxt = selOpt ? readAskOptionCleanText(selOpt) : "";
    if ((selTxt && _bus.isTerminalNoOpChoice && _bus.isTerminalNoOpChoice(selTxt)) || (!selOpt && card._cdPickedNoOp)) {
      armTerminalAskStop(card.closest('[data-testid="conversation-view"]'));
    }
  };
  document.addEventListener("change", onAskCardEvent, true);
  document.addEventListener("input", onAskCardEvent, true);
  document.addEventListener("click", onAskCardEvent, true);
  document.addEventListener("pointerdown", onAskCardEvent, true);
  document.addEventListener("focusin", onAskCardEvent, true);
  document.addEventListener("focusout", onAskCardEvent, true);
  document.addEventListener("keydown", onAskCardKeydown, true);
  _bus.classHandlers.push((el) => {
    const tid = el.getAttribute("data-testid") || "";
    if (tid === "ask-question-option" || el.hasAttribute("data-cd-ask-writein-row")) {
      const card = el.closest('[data-cd-ask-card="1"], [data-cd-ask-frame="1"]');
      if (card) scheduleAskCardSync(card);
    }
  });
