  const MODEL_TIP_RE = /^\s*(?:[Ss]elect [Mm]odel(?=$|[^a-z])|选择模型|切换模型|選擇模型|切換模型|モデルを選択|モデルを切り替え|모델 선택|모델 전환|Settings(?=$|\s*Ctrl)|设置(?=$|\s*Ctrl)|設定(?=$|\s*Ctrl)|설정(?=$|\s*Ctrl))/;
  const TIP_OFF_SEL = '[data-testid="model-selector-trigger"], [data-testid="settings-button"]';
  const ROOT_EL = document.documentElement;
  let modelHovered = false;
  let modelFocusTip = false;
  let lastSuppressedTip = false;
  const setHtmlTipOff = (off) => {
    if (off) {
      if (ROOT_EL.getAttribute("data-cd-model-tip-off") !== "1") ROOT_EL.setAttribute("data-cd-model-tip-off", "1");
    } else if (ROOT_EL.hasAttribute("data-cd-model-tip-off")) {
      ROOT_EL.removeAttribute("data-cd-model-tip-off");
    }
  };
  const setTipHidden = (tip, hide) => {
    const wrap = tip.parentElement && tip.parentElement.getAttribute("role") === "presentation" ? tip.parentElement : null;
    if (hide) {
      if (tip.getAttribute("data-cd-suppress-tip") !== "1") tip.setAttribute("data-cd-suppress-tip", "1");
      if (wrap && wrap.getAttribute("data-cd-suppress-tip") !== "1") wrap.setAttribute("data-cd-suppress-tip", "1");
    } else {
      if (tip.hasAttribute("data-cd-suppress-tip")) tip.removeAttribute("data-cd-suppress-tip");
      if (wrap && wrap.hasAttribute("data-cd-suppress-tip")) wrap.removeAttribute("data-cd-suppress-tip");
    }
  };
  const syncModelTooltip = () => {
    const ids = new Set();
    let anyHovered = modelHovered;
    document.querySelectorAll(TIP_OFF_SEL).forEach((btn) => {
      const desc = btn.getAttribute("aria-describedby");
      if (desc) {
        for (const tok of desc.trim().split(/\s+/)) if (tok) ids.add(tok);
      }
      if (!anyHovered && btn.matches && btn.matches(":hover")) anyHovered = true;
    });
    setHtmlTipOff(anyHovered || modelFocusTip || ids.size > 0);
    const tips = document.querySelectorAll('[role="tooltip"], .compact-tooltip');
    if (!tips.length) {
      lastSuppressedTip = false;
      return;
    }
    let suppressedAny = false;
    for (let i = 0; i < tips.length; i++) {
      const tip = tips[i];
      if (tip.id === "ag-theme-btn-tooltip") continue;
      const byId = !!(tip.id && ids.has(tip.id));
      const byText = MODEL_TIP_RE.test(tip.textContent || "");
      const hide = byId || byText;
      if (hide) suppressedAny = true;
      setTipHidden(tip, hide);
    }
    lastSuppressedTip = suppressedAny;
  };
  const onTipPointerOver = (ev) => {
    const el = ev.target && ev.target.closest ? ev.target : null;
    if (!el) return;
    const t = el.closest(TIP_OFF_SEL);
    if (t) {
      modelHovered = true;
      syncModelTooltip();
      return;
    }
    if ((modelHovered || modelFocusTip) && el.closest('button, [role="button"], [data-tooltip-id], a')) {
      modelHovered = false;
      modelFocusTip = false;
      syncModelTooltip();
    }
  };
  const onTipPointerOut = (ev) => {
    const t = ev.target && ev.target.closest && ev.target.closest(TIP_OFF_SEL);
    if (!t) return;
    if (ev.relatedTarget && t.contains(ev.relatedTarget)) return;
    modelHovered = false;
    syncModelTooltip();
  };
  const onTipFocusIn = (ev) => {
    const t = ev.target && ev.target.closest && ev.target.closest(TIP_OFF_SEL);
    if (t) {
      modelFocusTip = true;
      syncModelTooltip();
    } else if (modelFocusTip) {
      modelFocusTip = false;
      syncModelTooltip();
    }
  };
  const onTipFocusOut = (ev) => {
    const t = ev.target && ev.target.closest && ev.target.closest(TIP_OFF_SEL);
    if (!t) return;
    if (ev.relatedTarget && t.contains(ev.relatedTarget)) return;
    modelFocusTip = false;
    syncModelTooltip();
  };
  const onTipWinBlur = () => {
    if (!modelHovered && !modelFocusTip) return;
    modelHovered = false;
    modelFocusTip = false;
    syncModelTooltip();
  };
  let winBlurTimer = 0;
  const clearWinBlurTimer = () => {
    if (winBlurTimer) {
      window.clearTimeout(winBlurTimer);
      winBlurTimer = 0;
    }
  };
  const wakeWinFocus = () => {
    clearWinBlurTimer();
    if (ROOT_EL.hasAttribute("data-cd-win-unfocused")) {
      ROOT_EL.removeAttribute("data-cd-win-unfocused");
    }
  };
  const scheduleWinUnfocused = () => {
    clearWinBlurTimer();
    winBlurTimer = window.setTimeout(() => {
      winBlurTimer = 0;
      if (typeof document.hasFocus === "function" && !document.hasFocus()) {
        if (ROOT_EL.getAttribute("data-cd-win-unfocused") !== "1") {
          ROOT_EL.setAttribute("data-cd-win-unfocused", "1");
        }
      }
    }, 12000);
  };
  ROOT_EL.removeAttribute("data-cd-win-unfocused");
  if (typeof document.hasFocus === "function" && !document.hasFocus()) {
    scheduleWinUnfocused();
  }
  window.addEventListener("focus", wakeWinFocus, { passive: true });
  window.addEventListener("blur", scheduleWinUnfocused, { passive: true });
  document.addEventListener("pointerenter", wakeWinFocus, { passive: true });
  document.addEventListener("pointerdown", wakeWinFocus, { passive: true });

  document.addEventListener("pointerover", onTipPointerOver, { passive: true });
  document.addEventListener("pointerout", onTipPointerOut, { passive: true });
  document.addEventListener("focusin", onTipFocusIn, { passive: true });
  document.addEventListener("focusout", onTipFocusOut, { passive: true });
  window.addEventListener("blur", onTipWinBlur, { passive: true });
  onClean(() => {
    clearWinBlurTimer();
    document.removeEventListener("pointerover", onTipPointerOver);
    document.removeEventListener("pointerout", onTipPointerOut);
    document.removeEventListener("focusin", onTipFocusIn);
    document.removeEventListener("focusout", onTipFocusOut);
    document.removeEventListener("pointerenter", wakeWinFocus);
    document.removeEventListener("pointerdown", wakeWinFocus);
    window.removeEventListener("blur", onTipWinBlur);
    window.removeEventListener("focus", wakeWinFocus);
    window.removeEventListener("blur", scheduleWinUnfocused);
    ROOT_EL.removeAttribute("data-cd-model-tip-off");
    ROOT_EL.removeAttribute("data-cd-win-unfocused");
    document.querySelectorAll("[data-cd-suppress-tip]").forEach((el) => el.removeAttribute("data-cd-suppress-tip"));
  });

  const isStyleAdded = (node) =>
    node.tagName === "STYLE" ||
    node.tagName === "LINK" ||
    (node.firstElementChild !== null && node.getElementsByTagName("style").length > 0);

  const STATUS_HIT_SEL =
    '[data-testid="agent-loading"], [data-testid="ephemeral-tool-status"], [data-testid="status-loading-spinner"], [data-testid="input-cancel-button"], [data-testid="send-button"], [data-testid="send-button-loading"], [data-testid="send-button-pending"], [data-testid="voice-start-button"], [data-testid="cascade-system-message-toolbar"], [data-testid="interaction-takeover-card"], [data-testid="ask-question-option"], [data-testid="ask-question-entry-readonly"], [data-testid="permission-target-editor"], .animate-shimmer-text';
  const STATUS_REM_SEL = STATUS_HIT_SEL + ", .cd-dot-ind, [data-cd-stage], [data-cd-shimmer-host]";

  const classifyTargetZone = (el) => {
    let flags = 0;
    for (let cur = el; cur && cur.nodeType === 1; cur = cur.parentElement) {
      if (cur.hasAttribute("data-ag-plugin-ui") || cur.getAttribute("data-lexical-editor") === "true") return 1;
      const tid = cur.getAttribute("data-testid");
      if (tid === "conversation-list-sidebar") flags |= 2;
      if (tid === "autoscroll-viewport") flags |= 64;
      if (cur.hasAttribute("data-markdown-root")) flags |= 4;
      const cl = cur.classList;
      if (cl) {
        if (cl.contains("settings-modal-container")) flags |= 8;
        if (cl.contains("surface-composer")) flags |= 16;
        if (cl.contains("compact-tooltip")) flags |= 32;
      }
      if ((flags & 16) === 0 && cur.id === "antigravity.agentSidePanelInputBox") flags |= 16;
      if ((flags & 32) === 0 && cur.getAttribute("role") === "tooltip") flags |= 32;
    }
    return flags;
  };

  const markStopBtnEnter = (btn) => {
    if (!btn || btn._cdStopEnterSeen) return;
    btn._cdStopEnterSeen = 1;
    const v = btn.closest && btn.closest('[data-testid="conversation-view"]');
    if (v && _bus.isViewReadyForLiveAnims && _bus.isViewReadyForLiveAnims(v)) {
      btn.setAttribute("data-cd-stop-enter", "1");
      window.setTimeout(() => {
        if (btn.isConnected) btn.removeAttribute("data-cd-stop-enter");
      }, 180);
    }
  };

  const rootObserver = new MutationObserver((records) => {
    let stylesChanged = false;
    let splitChanged = false;
    let cascadeChanged = false;
    let langChanged = false;
    let settingsChanged = false;
    let layoutChanged = false;
    let composerChanged = false;
    let statusChanged = false;
    let railChanged = false;
    let tipChanged = false;
    let sbSpinChanged = false;
    let settlePinChanged = false;
    let needTurnCheck = false;
    let needTagHome = false;
    let dirtyShimmers = null;
    let prevTgt = null;
    let prevZone = 0;
    const markDirtyShimmer = (el) => {
      if (!el) return;
      if (!dirtyShimmers) dirtyShimmers = new Set();
      dirtyShimmers.add(el);
    };

    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      const tgt = r.target;
      if (r.type === "characterData") {
        const cp = tgt && tgt.parentElement;
        if (
          cp &&
          cp.closest &&
          !(cp.classList && cp.classList.contains("cd-shimmer-clone"))
        ) {
          const shHost = cp.closest('[data-cd-shimmer-host="1"], .animate-shimmer-text');
          if (shHost) {
            statusChanged = true;
            markDirtyShimmer(shHost);
          }
        }
        continue;
      }
      let zone = 0;
      if (tgt && tgt.nodeType === 1) {
        if (tgt === prevTgt) {
          zone = prevZone;
        } else {
          zone = classifyTargetZone(tgt);
          prevTgt = tgt;
          prevZone = zone;
        }
        if (zone === 1) continue;
        if (zone & 2) {
          if (r.type === "childList" && _bus.i18nActive && _bus.i18nQueue) {
            for (let s = 0; s < r.addedNodes.length; s++) _bus.i18nQueue(r.addedNodes[s]);
          }
          if (r.type === "childList" || (r.type === "attributes" && (tgt.getAttribute("data-testid") === "status-loading-spinner" || tgt.getAttribute("data-testid") === "status-task-running"))) {
            sbSpinChanged = true;
          }
          if (r.type === "attributes" && (r.attributeName === "data-selected" || r.attributeName === "data-pane-unfocused")) {
            splitChanged = true;
          }
          continue;
        }
      }
      if (r.type === "attributes") {
        const attr = r.attributeName;
        if (tgt === document.documentElement && (attr === "data-ag-lang" || attr === "lang")) {
          langChanged = true;
        } else if (attr === "data-selected" || attr === "data-pane-unfocused") {
          splitChanged = true;
        } else if (attr === "data-cascade-id") {
          cascadeChanged = true;
        } else if (attr === "aria-describedby") {
          if (tgt && tgt.nodeType === 1 && (tgt.getAttribute("data-testid") === "model-selector-trigger" || lastSuppressedTip)) tipChanged = true;
        } else if (attr === "aria-expanded" && tgt && tgt.nodeType === 1) {
          const etid = tgt.getAttribute("data-testid") || "";
          if (
            etid === "worked-for-collapsible" ||
            etid === "tool-group-collapsible" ||
            etid === "thought-collapsible" ||
            etid === "thinking-collapsible-trigger" ||
            etid === "subagent-group-collapsible" ||
            etid === "progress-updates-collapsible"
          ) {
            const btnRef = tgt;
            const collapsedNow = btnRef.getAttribute("aria-expanded") === "false";
            queueMicrotask(() => {
              if (_bus.syncExpRailBtn) _bus.syncExpRailBtn(btnRef);
              if (collapsedNow && _bus.onCollapsibleShrink) _bus.onCollapsibleShrink(btnRef, false);
            });
          }
        } else if (attr === "srcdoc" && tgt && tgt.nodeType === 1 && tgt.tagName === "IFRAME") {
          if ((zone & 64) !== 0) settlePinChanged = true;
          if (_bus.evalEmbed) _bus.evalEmbed((tgt.closest && tgt.closest('[data-testid="agent-embed"]')) || tgt.parentElement || tgt);
        } else if (attr === "data-status" && tgt && tgt.nodeType === 1 && tgt.getAttribute("data-testid") === "step-plan-item") {
          layoutChanged = true;
        } else if (attr === "class" && tgt && tgt.nodeType === 1) {
          if (tgt.classList.contains("animate-shimmer-text") || tgt.hasAttribute("data-cd-shimmer-host")) {
            statusChanged = true;
            markDirtyShimmer(tgt);
          }
          if (
            _bus.syncInvalidEmbeds &&
            ((tgt.classList.contains("border-red-500") && tgt.classList.contains("text-red-500")) ||
              tgt.getAttribute("data-testid") === "agent-embed-fallback")
          ) {
            _bus.syncInvalidEmbeds(tgt);
          }
          for (let j = 0; j < _bus.classHandlers.length; j++) _bus.classHandlers[j](tgt);
        }
        continue;
      }

      if (tgt && tgt.tagName === "STYLE") {
        stylesChanged = true;
        continue;
      }
      const inMd = (zone & 4) !== 0;
      const inComp = (zone & 16) !== 0;
      if (!inMd && tgt && tgt.nodeType === 1) {
        if (!settlePinChanged && (zone & 64) !== 0 && (zone & (8 | 16 | 32)) === 0 && (r.addedNodes.length > 0 || r.removedNodes.length > 0)) {
          settlePinChanged = true;
        }
        if (!settingsChanged && (zone & 8)) settingsChanged = true;
        if (!composerChanged && inComp) composerChanged = true;
        if (tgt.hasAttribute("data-autoscroll-overlay-host") && r.addedNodes.length > 0 && _bus.syncOverlayButtons) {
          _bus.syncOverlayButtons(tgt);
        }
        if (!railChanged && tgt.getAttribute("data-testid") === "overview-panel-host") railChanged = true;
        if (!tipChanged && (zone & 32)) tipChanged = true;
        if (_bus.upgradeLargeUserMessagesImmediate && (zone & 64) !== 0 && !inComp) {
          const umContent =
            tgt.getAttribute("data-testid") === "user-message-content"
              ? tgt
              : tgt.closest && tgt.closest('[data-testid="user-message-content"]');
          if (umContent) {
            _bus.upgradeLargeUserMessagesImmediate(umContent);
          } else if (tgt.getAttribute("data-cd-txt-host") === "1" && !tgt.querySelector(":scope > .cd-txt-doc-card")) {
            _bus.upgradeLargeUserMessagesImmediate(tgt);
          }
        }
        if (
          tgt.tagName === "SPAN" &&
          (zone & (8 | 16 | 32)) === 0
        ) {
          const shHost = tgt.closest('[data-cd-shimmer-host="1"], .animate-shimmer-text');
          if (shHost) {
            statusChanged = true;
            markDirtyShimmer(shHost);
          }
        }
      }

      const added = r.addedNodes;
      for (let k = 0; k < added.length; k++) {
        const node = added[k];
        if (node.nodeType !== 1) {
          if (node.nodeType === 3 && !inMd && _bus.i18nActive && _bus.i18nQueue) _bus.i18nQueue(node);
          continue;
        }
        if (node.hasAttribute("data-ag-plugin-ui")) continue;
        if (!inMd && _bus.i18nActive && _bus.i18nQueue) _bus.i18nQueue(node);
        if (inComp) {
          if (!stylesChanged && isStyleAdded(node)) stylesChanged = true;
          const ctid = node.getAttribute("data-testid") || "";
          if (ctid === "input-cancel-button") {
            markStopBtnEnter(node);
            statusChanged = true;
            railChanged = true;
            layoutChanged = true;
          } else if (ctid === "send-button-loading" || ctid === "send-button-pending") {
            statusChanged = true;
            railChanged = true;
          } else if (ctid === "permissions-selector-trigger" || ctid === "context-usage-indicator") {
            layoutChanged = true;
          } else if (node.firstElementChild) {
            const subStop = node.querySelector('[data-testid="input-cancel-button"]');
            if (subStop) {
              markStopBtnEnter(subStop);
              statusChanged = true;
              railChanged = true;
              layoutChanged = true;
            } else if (node.querySelector('[data-testid="send-button-loading"], [data-testid="send-button-pending"]')) {
              statusChanged = true;
              railChanged = true;
            }
            if (!layoutChanged && node.querySelector('[data-testid="permissions-selector-trigger"], [data-testid="context-usage-indicator"]')) {
              layoutChanged = true;
            }
          }
          continue;
        }
        if (!stylesChanged && isStyleAdded(node)) stylesChanged = true;
        if (node.classList && (node.classList.contains("md-code-surface") || node.tagName === "PRE")) {
          _bus.tagCodeHosts && _bus.tagCodeHosts(node);
        } else if (node.firstElementChild && node.getElementsByTagName("pre").length > 0) {
          _bus.tagCodeHosts && _bus.tagCodeHosts(node);
        }
        if (node.tagName === "IMG" || (node.firstElementChild && node.getElementsByTagName("img").length > 0)) {
          _bus.markAsyncImages && _bus.markAsyncImages(node);
        }
        if (node.tagName === "CODE" || (node.firstElementChild && node.getElementsByTagName("code").length > 0)) {
          _bus.sanitizeCurrencyCodes && _bus.sanitizeCurrencyCodes(node);
        }
        if (_bus.evalEmbed) {
          const mdTid = node.getAttribute("data-testid") || "";
          if (mdTid === "agent-embed" || mdTid === "agent-embed-iframe" || mdTid === "artifact-dynamic-ui-iframe") {
            _bus.evalEmbed(mdTid === "agent-embed" ? node : (node.closest && node.closest('[data-testid="agent-embed"]')) || node.parentElement || node);
          } else if (node.tagName === "IFRAME" || (node.firstElementChild && (node.getElementsByTagName("iframe").length > 0 || node.querySelector('[data-testid="agent-embed"]')))) {
            const emb = node.closest ? node.closest('[data-testid="agent-embed"]') : null;
            if (emb) _bus.evalEmbed(emb);
            else if (node.querySelectorAll) {
              const embs = node.querySelectorAll('[data-testid="agent-embed"]');
              for (let e = 0; e < embs.length; e++) _bus.evalEmbed(embs[e]);
            }
          }
        }
        if (_bus.syncPendingTailRoomHold) {
          if (
            (node.classList && node.classList.contains("md-block-card") && !node.hasAttribute("data-testid")) ||
            (node.firstElementChild && node.getElementsByClassName("md-block-card").length > 0 && node.querySelector('div.md-block-card[style*="height: 200px"]:not([data-testid])'))
          ) {
            const phView = node.closest && node.closest('[data-testid="conversation-view"]');
            if (phView) _bus.syncPendingTailRoomHold(phView);
          }
        }
        if (_bus.syncInvalidEmbeds) {
          if (
            (node.classList && node.classList.contains("border-red-500") && node.classList.contains("text-red-500")) ||
            node.getAttribute("data-testid") === "agent-embed-fallback"
          ) {
            _bus.syncInvalidEmbeds(node);
          } else if (
            node.firstElementChild &&
            ((node.getElementsByClassName("border-red-500").length > 0 && node.querySelector("div.border-red-500.text-red-500")) ||
              node.querySelector('[data-testid="agent-embed-fallback"]'))
          ) {
            _bus.syncInvalidEmbeds(node);
          }
        }
        if (inMd) {
          if ((zone & 64) !== 0 && _bus.onLiveMdChunk) _bus.onLiveMdChunk(node);
          continue;
        }
        const inVp = (zone & 64) !== 0;
        if (node.classList) {
          if (!inVp && !settingsChanged && node.classList.contains("settings-modal-container")) settingsChanged = true;
          if (!layoutChanged && (node.classList.contains("surface-composer") || node.classList.contains("surface-composer-card") || node.classList.contains("agy-composer-footer"))) layoutChanged = true;
          if (node.classList.contains("animate-shimmer-text")) {
            statusChanged = true;
            markDirtyShimmer(node);
          }
          if (!inVp && !tipChanged && node.classList.contains("compact-tooltip")) tipChanged = true;
        }
        const role = inVp ? "" : (node.getAttribute("role") || "");
        if (!inVp && !tipChanged && (role === "tooltip" || ((role === "presentation" || node.parentElement === document.body) && node.firstElementChild && node.querySelector('[role="tooltip"], .compact-tooltip')))) {
          tipChanged = true;
        }
        if (node.hasAttribute("data-quotable-root")) layoutChanged = true;
        const tid = node.getAttribute("data-testid") || "";
        if (tid === "media-modal" || tid === "media-modal-image" || tid === "media-modal-stage" || tid === "media-modal-title") {
          _bus.syncMediaModalGallery && _bus.syncMediaModalGallery();
        }
        if (tid === "pointer-drag-shield") continue;
        if (
          node.hasAttribute("data-hover-card-popup") ||
          tid === "sidebar-agent-hover-card" ||
          tid === "sidebar-agent-hover-card-title" ||
          tid === "coordinator-hover-card-title" ||
          tid === "context-provider-hover-card-title" ||
          tid === "ask-question-option-hover-card" ||
          tid === "interaction-takeover-card" ||
          tid === "battle-winner-survey" ||
          tid === "ask-question-header-text" ||
          tid === "ask-question-option" ||
          tid === "ask-question-entry-readonly" ||
          tid === "ask-question-writein" ||
          tid === "interaction-continue-button"
        ) {
          _bus.tagPortalCards && _bus.tagPortalCards(node);
          if (tid === "interaction-takeover-card" || tid === "ask-question-option" || tid === "ask-question-header-text") {
            _bus.onApprovalCardMount && _bus.onApprovalCardMount(node);
          }
        } else if (
          node.firstElementChild &&
          node.querySelector(
            inVp
              ? '[data-testid="interaction-takeover-card"], [data-testid="battle-winner-survey"], [data-testid="ask-question-header-text"], [data-testid="ask-question-option"], [data-testid="ask-question-entry-readonly"], [data-testid="ask-question-writein"]'
              : '[data-hover-card-popup], [data-testid="sidebar-agent-hover-card"], [data-testid="sidebar-agent-hover-card-title"], [data-testid="coordinator-hover-card-title"], [data-testid="context-provider-hover-card-title"], [data-testid="ask-question-option-hover-card"], [data-testid="interaction-takeover-card"], [data-testid="battle-winner-survey"], [data-testid="ask-question-header-text"], [data-testid="ask-question-option"], [data-testid="ask-question-entry-readonly"], [data-testid="ask-question-writein"]'
          )
        ) {
          _bus.tagPortalCards && _bus.tagPortalCards(node);
          if (node.querySelector('[data-testid="interaction-takeover-card"], [data-testid="ask-question-option"]')) {
            _bus.onApprovalCardMount && _bus.onApprovalCardMount(node);
          }
        }
        if (node.tagName === "FIELDSET" && (zone & (8 | 16 | 32)) === 0) {
          statusChanged = true;
          railChanged = true;
          if (_bus.onCollapsibleShrink) _bus.onCollapsibleShrink(node, true);
        } else if (
          node.firstElementChild &&
          (zone & (8 | 16 | 32)) === 0 &&
          node.getElementsByTagName("fieldset").length > 0
        ) {
          statusChanged = true;
          railChanged = true;
          if (_bus.onCollapsibleShrink) _bus.onCollapsibleShrink(node, true);
        }
        if (tid) {
          if (tid === "user-message" || tid === "user-input-step" || tid === "user-message-bubble" || tid === "user-message-content") {
            _bus.upgradeLargeUserMessagesImmediate && _bus.upgradeLargeUserMessagesImmediate(node);
            layoutChanged = true;
            needTurnCheck = true;
            if (document.body.hasAttribute("data-cd-page")) needTagHome = true;
          } else if (tid === "home-greeting") {
            layoutChanged = true;
            needTagHome = true;
          } else if (tid === "agent-embed" || tid === "agent-embed-iframe" || tid === "artifact-dynamic-ui-iframe") {
            _bus.evalEmbed && _bus.evalEmbed(tid === "agent-embed" ? node : node.parentElement || node);
          } else if (tid === "conversation-view" || tid === "autoscroll-viewport") {
            layoutChanged = true;
            railChanged = true;
            statusChanged = true;
          } else if (tid === "overview-panel-host" || tid === "pane-titlebar-toolbar") {
            railChanged = true;
          } else if (tid === "permissions-selector-trigger" || tid === "context-usage-indicator") {
            layoutChanged = true;
          } else if (tid === "step-plan" || tid === "step-plan-item") {
            layoutChanged = true;
            _bus.syncStepPlans && _bus.syncStepPlans(tid === "step-plan" ? node : node.closest('[data-testid="step-plan"]') || node);
          } else if (
            tid === "input-cancel-button" ||
            tid === "send-button" ||
            tid === "send-button-loading" ||
            tid === "send-button-pending" ||
            tid === "voice-start-button" ||
            tid === "cascade-system-message-toolbar" ||
            tid === "ask-question-entry-readonly" ||
            tid === "agent-loading" ||
            tid === "ephemeral-tool-status" ||
            tid === "status-loading-spinner" ||
            tid === "agent-response"
          ) {
            statusChanged = true;
            railChanged = true;
            if (tid === "input-cancel-button") markStopBtnEnter(node);
            if (tid === "input-cancel-button" || tid === "agent-loading") layoutChanged = true;
            if (tid === "cascade-system-message-toolbar" && _bus.onCollapsibleShrink) {
              _bus.onCollapsibleShrink(node, true);
            }
          }
        }
        if (node.firstElementChild) {
          if (!inVp && _bus.syncMediaModalGallery && node.querySelector('[data-testid="media-modal"], [data-testid="media-modal-image"]')) {
            _bus.syncMediaModalGallery();
          }
          if (!inVp && !settingsChanged && node.querySelector(".settings-modal-container")) settingsChanged = true;
          const nestedUm = node.querySelector('[data-testid="user-message"], [data-testid="user-input-step"], [data-testid="user-message-bubble"], [data-testid="user-message-content"]');
          if (nestedUm) {
            _bus.upgradeLargeUserMessagesImmediate && _bus.upgradeLargeUserMessagesImmediate(node);
            if (!needTurnCheck) {
              layoutChanged = true;
              needTurnCheck = true;
              if (document.body.hasAttribute("data-cd-page")) needTagHome = true;
            }
          }
          if (!inVp && !needTagHome && node.querySelector('[data-testid="home-greeting"]')) {
            layoutChanged = true;
            needTagHome = true;
          }
          if (inVp && _bus.syncStepPlans && node.querySelector('[data-testid="step-plan"]')) {
            const spView = node.closest && node.closest('[data-testid="conversation-view"]');
            if (!(spView && spView.hasAttribute("data-cd-switching"))) {
              _bus.syncStepPlans(node);
            }
          }
          if (!layoutChanged && node.querySelector(inVp ? '[data-quotable-root="true"], [data-testid="step-plan"]' : '[data-testid="conversation-view"], [data-testid="autoscroll-viewport"], [data-quotable-root="true"], .surface-composer-card, [data-testid="permissions-selector-trigger"], [data-testid="context-usage-indicator"], [data-testid="step-plan"], [data-testid="input-cancel-button"]')) {
            layoutChanged = true;
          } else if (_bus.evalEmbed) {
            const embeds = node.querySelectorAll('[data-testid="agent-embed"]');
            for (let e = 0; e < embeds.length; e++) _bus.evalEmbed(embeds[e]);
            if (!embeds.length) {
              const frames = node.querySelectorAll('[data-testid="agent-embed-iframe"]');
              for (let e = 0; e < frames.length; e++) {
                if (frames[e].parentElement) _bus.evalEmbed(frames[e].parentElement);
              }
            }
          }
          if (!inVp && !railChanged && node.querySelector('[data-testid="overview-panel-host"], [data-testid="pane-titlebar-toolbar"], [data-testid="input-cancel-button"]')) railChanged = true;
          if (!statusChanged && node.querySelector(STATUS_HIT_SEL)) statusChanged = true;
          if ((zone & (8 | 16 | 32)) === 0 && node.getElementsByClassName("animate-shimmer-text").length > 0) {
            const addedShimmers = node.getElementsByClassName("animate-shimmer-text");
            for (let s = 0; s < addedShimmers.length; s++) markDirtyShimmer(addedShimmers[s]);
            statusChanged = true;
          }
        }
        if (inVp && _bus.onLiveTurnNode && (node.firstElementChild || tid)) {
          _bus.onLiveTurnNode(node);
        }
        if (node.firstElementChild || tid) {
          _bus.checkPendingResponse && _bus.checkPendingResponse(node);
        }
      }
      if (!inMd && !(statusChanged && layoutChanged && railChanged) && r.removedNodes && r.removedNodes.length > 0) {
        for (let k = 0; k < r.removedNodes.length; k++) {
          const rn = r.removedNodes[k];
          if (rn.nodeType === 1 && !rn.hasAttribute("data-ag-plugin-ui")) {
            const rtid = rn.getAttribute("data-testid") || "";
            if (rtid === "media-modal" || rtid === "media-modal-image" || (rn.firstElementChild && rn.querySelector('[data-testid="media-modal"]'))) {
              _bus.syncMediaModalGallery && _bus.syncMediaModalGallery();
            }
            if (rtid === "pointer-drag-shield") continue;
            if (rtid === "conversation-view" || rtid === "overview-panel-host") {
              statusChanged = true;
              layoutChanged = true;
              railChanged = true;
              splitChanged = true;
              break;
            }
            if (inComp) {
              if (rtid === "input-cancel-button") {
                statusChanged = true;
                layoutChanged = true;
                railChanged = true;
                break;
              }
              if (rtid === "send-button-loading" || rtid === "send-button-pending") {
                statusChanged = true;
                railChanged = true;
                break;
              }
              if (rtid === "permissions-selector-trigger" || rtid === "context-usage-indicator") {
                layoutChanged = true;
              } else if (rn.firstElementChild) {
                if (rn.querySelector('[data-testid="input-cancel-button"]')) {
                  statusChanged = true;
                  layoutChanged = true;
                  railChanged = true;
                  break;
                }
                if (rn.querySelector('[data-testid="send-button-loading"], [data-testid="send-button-pending"]')) {
                  statusChanged = true;
                  railChanged = true;
                  break;
                }
              }
              continue;
            }
            if (
              rtid === "permissions-selector-trigger" ||
              rtid === "context-usage-indicator" ||
              rtid === "home-greeting" ||
              (rn.firstElementChild && rn.querySelector('[data-testid="home-greeting"]'))
            ) {
              layoutChanged = true;
            }
            const directHit =
              rtid === "input-cancel-button" ||
              rtid === "send-button-loading" ||
              rtid === "send-button-pending" ||
              rtid === "interaction-takeover-card" ||
              rtid === "ask-question-option" ||
              rtid === "agent-loading" ||
              rtid === "ephemeral-tool-status" ||
              rtid === "status-loading-spinner" ||
              rn.hasAttribute("data-cd-stage") ||
              rn.hasAttribute("data-cd-shimmer-host") ||
              (rn.classList && (rn.classList.contains("animate-shimmer-text") || rn.classList.contains("cd-dot-ind")));
            const subHit =
              !directHit &&
              rn.firstElementChild &&
              (rn.childElementCount > 40
                ? !!rn.querySelector('[data-testid="conversation-view"], [data-testid="overview-panel-host"]')
                : !!rn.querySelector(STATUS_REM_SEL));
            if (directHit || subHit) {
              statusChanged = true;
              if (rtid === "input-cancel-button" || rtid === "agent-loading" || rn.childElementCount > 40) {
                layoutChanged = true;
              }
              if (rtid === "input-cancel-button" || rn.childElementCount > 40 || (rn.firstElementChild && rn.querySelector('[data-testid="input-cancel-button"], [data-testid="overview-panel-host"], [data-testid="pane-titlebar-toolbar"]'))) {
                railChanged = true;
              }
              break;
            }
          }
        }
      }
    }

    if (needTurnCheck && _bus.turnCheck) _bus.turnCheck();
    if (dirtyShimmers && _bus.syncShimmerImmediate) {
      dirtyShimmers.forEach((sh) => _bus.syncShimmerImmediate(sh));
    }
    if (tipChanged) syncModelTooltip();
    if (sbSpinChanged && _bus.syncSbSpin) _bus.syncSbSpin();
    if (langChanged) for (let i = 0; i < _bus.langHandlers.length; i++) _bus.langHandlers[i]();
    if (splitChanged) for (let i = 0; i < _bus.splitHandlers.length; i++) _bus.splitHandlers[i]();
    if (needTagHome || cascadeChanged || layoutChanged) {
      if (_bus.tagHome) _bus.tagHome();
      if (_bus.tagComposers) _bus.tagComposers();
    } else if (composerChanged) {
      if (_bus.tagComposers) _bus.tagComposers();
    }
    if (cascadeChanged || layoutChanged || statusChanged || settlePinChanged) {
      if (_bus.checkSwitchProgress) _bus.checkSwitchProgress();
    }
    if (cascadeChanged) { for (let i = 0; i < _bus.cascadeHandlers.length; i++) _bus.cascadeHandlers[i](); }
    if (settingsChanged && _bus.settingsKick) _bus.settingsKick();
    if (layoutChanged && _bus.layoutKick) _bus.layoutKick();
    if (railChanged && _bus.railKick) _bus.railKick();
    if (statusChanged && _bus.statusKick) _bus.statusKick();
    if ((statusChanged || cascadeChanged) && !layoutChanged && _bus.syncStepPlans) _bus.syncStepPlans(document);
    if ((statusChanged || layoutChanged || cascadeChanged) && _bus.dividerKick) _bus.dividerKick();
    if (settlePinChanged && _bus.pinSettlingViews) _bus.pinSettlingViews();
    if (stylesChanged) for (let i = 0; i < _bus.styleHandlers.length; i++) _bus.styleHandlers[i]();
  });

  rootObserver.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["data-selected", "data-pane-unfocused", "data-cascade-id", "data-ag-lang", "lang", "class", "aria-describedby", "aria-expanded", "srcdoc", "data-status"]
  });

  _bus.observeShimmerText = (el) => {
    if (!el || el._cdCharObs) return;
    el._cdCharObs = 1;
    try {
      rootObserver.observe(el, { subtree: true, characterData: true });
    } catch {}
  };

  const fallbackTimer = window.setInterval(() => {
    if (document.hidden) return;
    for (let i = 0; i < _bus.slowTicks.length; i++) {
      try {
        _bus.slowTicks[i]();
      } catch {}
    }
  }, 4000);

