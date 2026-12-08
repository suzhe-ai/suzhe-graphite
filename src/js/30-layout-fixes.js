(function initLayoutFixes() {
  const viewState = new Map();
  const seenEmbeds = new WeakSet();

  const evalEmbeds = (root) => {
    root.querySelectorAll('[data-testid="agent-embed"]').forEach((embed) => {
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

  const regionObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const region = entry.target;
      const view = region.parentElement;
      if (!view) continue;
      const box = entry.borderBoxSize && entry.borderBoxSize[0];
      const h = Math.round(box ? box.blockSize : region.getBoundingClientRect().height);
      const st = viewState.get(view);
      if (!st || st.h === h) continue;
      const prevH = st.h;
      const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
      const atBottom = vp && vp.scrollHeight - vp.scrollTop - vp.clientHeight < 18;
      view.style.setProperty("--cd-composer-h", h + "px");
      st.h = h;
      // Only assist keeping bottom on composer GROWTH (multi-line typing). Never slam scrollTop synchronously
      // inside ResizeObserver on composer SHRINK (pressing Enter), which races native AutoScroll/ykd/lPb.
      if (vp && atBottom && prevH > 0 && h > prevH) {
        requestAnimationFrame(() => {
          if (!vp.isConnected) return;
          const dist = vp.scrollHeight - vp.scrollTop - vp.clientHeight;
          if (dist > 2 && dist <= h - prevH + 48) {
            vp.scrollTo({ top: vp.scrollHeight, behavior: "instant" });
          }
        });
      }
    }
  });
  const viewportObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const vp = entry.target;
      const view = vp.closest && vp.closest('[data-testid="conversation-view"]');
      if (view) {
        const box = entry.borderBoxSize && entry.borderBoxSize[0];
        const w = Math.round(box ? box.inlineSize : vp.offsetWidth);
        const odd = (w & 1) === 1;
        if (odd !== (view.getAttribute("data-cd-odd-w") === "1")) {
          if (odd) view.setAttribute("data-cd-odd-w", "1");
          else view.removeAttribute("data-cd-odd-w");
        }
      }
      evalEmbeds(vp);
    }
  });
  const contentState = new WeakMap();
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
      const dh = newH - prevH;
      const prevScrollH = vp.scrollHeight - dh;
      const prevDist = prevScrollH - vp.scrollTop - vp.clientHeight;
      const now = performance.now();
      const freshSwitch = now - meta.enteredAt < 950;
      if (prevDist <= 36 || (freshSwitch && prevDist <= Math.max(96, Math.abs(dh) + 48))) {
        const targetTop = Math.max(0, vp.scrollHeight - vp.clientHeight);
        const oldTop = vp.scrollTop;
        if (Math.abs(oldTop - targetTop) > 0.5) {
          vp.scrollTop = targetTop;
          if (targetTop > oldTop) {
            view._cdAutoScrollDelta = Math.round(targetTop - oldTop);
            view._cdAutoScrollAt = now;
          }
        }
      }
    }
  });

  const tagComposers = () => {
    document.querySelectorAll('.surface-composer, [id="antigravity.agentSidePanelInputBox"]').forEach((shell) => {
      const card = shell.querySelector(":scope > .surface-composer-card");
      if (!card) return;
      const footer = card.querySelector(":scope > .agy-composer-footer");
      if (!footer || footer.children.length < 2) return;
      const leftGrp = footer.children[0];
      const rightGrp = footer.children[1];
      let editorWrap = null;
      const attWraps = [];
      for (let i = 0; i < card.children.length; i++) {
        const ch = card.children[i];
        if (ch === footer) continue;
        if (!editorWrap && ch.querySelector('[data-lexical-editor="true"]')) {
          editorWrap = ch;
          continue;
        }
        const tid = ch.getAttribute("data-testid") || "";
        const isOverlay =
          ch.hasAttribute("data-agy-powertools-root") ||
          ch.getAttribute("aria-hidden") === "true" ||
          tid.startsWith("holiday-") ||
          (ch.classList &&
            (ch.classList.contains("agy-quota-halo-root") ||
              ch.classList.contains("voice-glow-ring") ||
              ch.classList.contains("absolute") ||
              ch.classList.contains("pointer-events-none")));
        if (isOverlay) {
          if (ch.hasAttribute("data-cd-comp-att")) ch.removeAttribute("data-cd-comp-att");
          continue;
        }
        attWraps.push(ch);
      }
      if (!editorWrap) return;
      let addBtn = null;
      let modelWrap = null;
      for (let i = 0; i < leftGrp.children.length; i++) {
        const ch = leftGrp.children[i];
        if (!addBtn && ch.tagName === "BUTTON") addBtn = ch;
        if (!modelWrap && (ch.getAttribute("data-testid") === "model-selector-trigger" || ch.querySelector('[data-testid="model-selector-trigger"]'))) {
          modelWrap = ch;
        }
      }
      let actionsWrap = null;
      for (let i = 0; i < rightGrp.children.length; i++) {
        const ch = rightGrp.children[i];
        if (ch.id === "ag-live-metrics-pill") continue;
        if (ch.querySelector('[data-testid="send-button"], [data-testid="input-cancel-button"], [data-testid="voice-live-pill"], button[aria-label*="voice" i], button[aria-label*="语音"]')) {
          actionsWrap = ch;
          break;
        }
      }
      if (!addBtn || !modelWrap || !actionsWrap) return;
      if (shell.getAttribute("data-cd-comp-shell") !== "1") shell.setAttribute("data-cd-comp-shell", "1");
      if (card.getAttribute("data-cd-comp-card") !== "1") card.setAttribute("data-cd-comp-card", "1");
      if (editorWrap.getAttribute("data-cd-comp-editor") !== "1") editorWrap.setAttribute("data-cd-comp-editor", "1");
      for (let i = 0; i < editorWrap.children.length; i++) {
        const ec = editorWrap.children[i];
        if (ec.querySelector('[data-lexical-editor="true"]')) {
          if (ec.getAttribute("data-cd-comp-lex") !== "1") ec.setAttribute("data-cd-comp-lex", "1");
          if (ec.hasAttribute("data-cd-comp-att")) ec.removeAttribute("data-cd-comp-att");
        } else if (!ec.classList || (!ec.classList.contains("absolute") && !ec.classList.contains("pointer-events-none"))) {
          attWraps.push(ec);
        }
      }
      for (const att of attWraps) {
        if (att.getAttribute("data-cd-comp-att") !== "1") att.setAttribute("data-cd-comp-att", "1");
      }
      if (leftGrp.getAttribute("data-cd-comp-flat") !== "1") leftGrp.setAttribute("data-cd-comp-flat", "1");
      if (rightGrp.getAttribute("data-cd-comp-flat") !== "1") rightGrp.setAttribute("data-cd-comp-flat", "1");
      if (addBtn.getAttribute("data-cd-comp-add") !== "1") addBtn.setAttribute("data-cd-comp-add", "1");
      if (modelWrap.getAttribute("data-cd-comp-model") !== "1") modelWrap.setAttribute("data-cd-comp-model", "1");
      if (actionsWrap.getAttribute("data-cd-comp-actions") !== "1") actionsWrap.setAttribute("data-cd-comp-actions", "1");
      const hasPerm = !!shell.querySelector('[data-testid="permissions-selector-trigger"]');
      const hasCtx = !!shell.querySelector('[data-testid="context-usage-indicator"]');
      const permVal = hasPerm ? "1" : "0";
      const ctxVal = hasCtx ? "1" : "0";
      if (card.getAttribute("data-cd-comp-perm") !== permVal) card.setAttribute("data-cd-comp-perm", permVal);
      if (card.getAttribute("data-cd-comp-ctx") !== ctxVal) card.setAttribute("data-cd-comp-ctx", ctxVal);
      const trig = modelWrap.getAttribute("data-testid") === "model-selector-trigger"
        ? modelWrap
        : modelWrap.querySelector('[data-testid="model-selector-trigger"]');
      syncModelIconFallback(trig);
    });
  };

  // Offline fallback for [data-testid="model-selector-icon"] when external gstatic.com fails and React unmounts <img>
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
    const kind = /gemini/i.test(label) ? "gemini" : "";
    if (kind) {
      if (trigger.getAttribute("data-cd-model-fallback") !== kind) trigger.setAttribute("data-cd-model-fallback", kind);
    } else if (trigger.hasAttribute("data-cd-model-fallback")) {
      trigger.removeAttribute("data-cd-model-fallback");
    }
  };

  const EXP_RAIL_SEL = '[data-testid="tool-group-collapsible"], [data-testid="thought-collapsible"], [data-testid="subagent-group-collapsible"], [data-testid="progress-updates-collapsible"]';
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
  _bus.evalEmbed = (el) => {
    if (el && !seenEmbeds.has(el)) evalEmbeds(el.parentElement || el);
  };

  const scan = () => {
    if (document.hidden) return;
    try {
      tagComposers();
      document.querySelectorAll('[data-testid="conversation-view"]').forEach((view) => {
        syncViewAuxTags(view);
        const region = view.lastElementChild;
        const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
        const content = vp ? vp.querySelector(":scope > .mx-auto > div") : null;
        const cid = view.getAttribute("data-cascade-id") || "";
        let st = viewState.get(view);
        if (st && st.region === region && st.vp === vp && st.content === content) {
          if (st.cid !== cid) {
            st.cid = cid;
            const meta = content ? contentState.get(content) : null;
            if (meta) {
              meta.enteredAt = performance.now();
              meta.h = content.offsetHeight;
            }
          }
          vp && vp.querySelectorAll('[data-testid="agent-embed"]').forEach((embed) => {
            if (!seenEmbeds.has(embed)) evalEmbeds(embed.parentElement || vp);
          });
          return;
        }
        if (st) {
          regionObserver.unobserve(st.region);
          if (st.vp) viewportObserver.unobserve(st.vp);
          if (st.content) contentObserver.unobserve(st.content);
        }
        if (!region || !region.classList.contains("flex-shrink-0")) {
          viewState.delete(view);
          return;
        }
        const initH = Math.round(region.getBoundingClientRect().height);
        st = { region, vp, content, cid, h: initH > 0 ? initH : -1 };
        if (initH > 0) view.style.setProperty("--cd-composer-h", initH + "px");
        if (vp) {
          const w = Math.round(vp.offsetWidth);
          if ((w & 1) === 1) view.setAttribute("data-cd-odd-w", "1");
          else view.removeAttribute("data-cd-odd-w");
          evalEmbeds(vp);
        }
        viewState.set(view, st);
        regionObserver.observe(region);
        if (vp) viewportObserver.observe(vp);
        if (content && vp) {
          contentState.set(content, { vp, view, h: content.offsetHeight, enteredAt: performance.now() });
          contentObserver.observe(content);
        }
      });
      for (const [view, st] of viewState) {
        if (!view.isConnected) {
          regionObserver.unobserve(st.region);
          if (st.vp) viewportObserver.unobserve(st.vp);
          if (st.content) contentObserver.unobserve(st.content);
          viewState.delete(view);
        }
      }
    } catch {}
  };

  let scanQueued = false;
  const queueScan = () => {
    if (scanQueued || document.hidden) return;
    scanQueued = true;
    queueMicrotask(() => {
      scanQueued = false;
      scan();
    });
  };
  const pruneViews = () => {
    if (document.hidden) return;
    try {
      let needScan = false;
      const views = document.querySelectorAll('[data-testid="conversation-view"]');
      for (let i = 0; i < views.length; i++) {
        if (!viewState.has(views[i])) {
          needScan = true;
          break;
        }
      }
      if (needScan) {
        scan();
        return;
      }
      for (const [view, st] of viewState) {
        if (!view.isConnected) {
          regionObserver.unobserve(st.region);
          if (st.vp) viewportObserver.unobserve(st.vp);
          if (st.content) contentObserver.unobserve(st.content);
          viewState.delete(view);
        }
      }
    } catch {}
  };
  scan();
  queueMicrotask(scan);
  _bus.layoutKick = queueScan;
  _bus.tagComposers = tagComposers;
  _bus.cascadeHandlers.push(queueScan);
  _bus.visHandlers.push(scan);
  _bus.slowTicks.push(pruneViews);

  onClean(() => {
    regionObserver.disconnect();
    viewportObserver.disconnect();
    contentObserver.disconnect();
    for (const view of viewState.keys()) {
      view.style.removeProperty("--cd-composer-h");
      view.removeAttribute("data-cd-odd-w");
      delete view._cdAutoScrollDelta;
      delete view._cdAutoScrollAt;
    }
    viewState.clear();
    document.querySelectorAll("[data-cd-gutter]").forEach((el) => el.removeAttribute("data-cd-gutter"));
    ["data-cd-comp-shell","data-cd-comp-card","data-cd-comp-editor","data-cd-comp-att","data-cd-comp-flat","data-cd-comp-add","data-cd-comp-model","data-cd-comp-actions","data-cd-comp-perm","data-cd-comp-ctx","data-cd-model-fallback","data-cd-tail-spacer","data-cd-exp-rail"].forEach((a) => {
      document.querySelectorAll("[" + a + "]").forEach((el) => el.removeAttribute(a));
    });
  });
})();


