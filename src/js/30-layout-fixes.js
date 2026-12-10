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
      const navLocked = !!(view._cdNavDetached || performance.now() < (view._cdNavGuardUntil || 0));
      const atBottom = !navLocked && vp && vp.scrollHeight - vp.scrollTop - vp.clientHeight < 18;
      view.style.setProperty("--cd-composer-h", h + "px");
      st.h = h;
      if (vp && atBottom && prevH > 0 && h > prevH) {
        requestAnimationFrame(() => {
          if (!vp.isConnected || view._cdNavDetached || performance.now() < (view._cdNavGuardUntil || 0)) return;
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
      const box = entry.borderBoxSize && entry.borderBoxSize[0];
      const w = Math.round(box ? box.inlineSize : vp.offsetWidth);
      const view = vp.closest && vp.closest('[data-testid="conversation-view"]');
      if (view) {
        const odd = (w & 1) === 1;
        if (odd !== (view.getAttribute("data-cd-odd-w") === "1")) {
          if (odd) view.setAttribute("data-cd-odd-w", "1");
          else view.removeAttribute("data-cd-odd-w");
        }
      }
      if (w > 0 && Math.abs((vp._cdUmW || 0) - w) >= 24) {
        vp._cdUmW = w;
        upgradeLargeUserMessages(vp);
      }
      evalEmbeds(vp);
    }
  });
  const contentState = new WeakMap();
  const vpCleanups = new WeakMap();
  const bindViewportTracker = (vp, view, meta) => {
    const prev = vpCleanups.get(vp);
    if (prev) prev();
    const onVpScroll = () => {
      const now = performance.now();
      const dist = vp.scrollHeight - vp.scrollTop - vp.clientHeight;
      if (view._cdNavDetached || now < (view._cdNavGuardUntil || 0)) {
        meta.atBottom = false;
        return;
      }
      meta.atBottom = dist <= 32;
    };
    const onVpWheel = (ev) => {
      if (ev.deltaY < -2) {
        view._cdNavDetached = true;
        meta.atBottom = false;
      } else if (ev.deltaY > 0) {
        requestAnimationFrame(() => {
          if (!vp.isConnected) return;
          if (vp.scrollHeight - vp.scrollTop - vp.clientHeight <= 18) {
            view._cdNavDetached = false;
            view._cdNavGuardUntil = 0;
            meta.atBottom = true;
          }
        });
      }
    };
    vp.addEventListener("scroll", onVpScroll, { passive: true });
    vp.addEventListener("wheel", onVpWheel, { passive: true });
    const clean = () => {
      vp.removeEventListener("scroll", onVpScroll);
      vp.removeEventListener("wheel", onVpWheel);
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
      const content = vp ? vp.querySelector(":scope > .mx-auto > div") : null;
      const meta = content ? contentState.get(content) : null;
      if (meta) meta.atBottom = false;
      if (vp && vp.scrollTop > 2 && vp.scrollHeight - vp.scrollTop - vp.clientHeight <= 84) {
        vp.scrollTop = Math.max(0, vp.scrollTop - 4);
        vp.dispatchEvent(new Event("scroll"));
      }
      return;
    }
    const toBottomBtn = tgt.closest("[data-autoscroll-overlay-host] > button, .agy-scroll-bottom");
    if (toBottomBtn) {
      const view = toBottomBtn.closest('[data-testid="conversation-view"]');
      if (view) {
        view._cdNavDetached = false;
        view._cdNavGuardUntil = 0;
        const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
        const content = vp ? vp.querySelector(":scope > .mx-auto > div") : null;
        const meta = content ? contentState.get(content) : null;
        if (meta) meta.atBottom = true;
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
    if (k !== "PageUp" && k !== "Home" && k !== "ArrowUp" && k !== "End" && k !== "PageDown" && k !== "ArrowDown") return;
    const tgt = ev.target;
    if (tgt && tgt.closest && tgt.closest('input, textarea, [contenteditable="true"]')) return;
    const view =
      (tgt && tgt.closest && tgt.closest('[data-testid="conversation-view"]')) ||
      document.querySelector('[data-testid="conversation-view"]');
    if (!view) return;
    if (k === "PageUp" || k === "Home" || k === "ArrowUp") {
      view._cdNavDetached = true;
      const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
      const content = vp ? vp.querySelector(":scope > .mx-auto > div") : null;
      const meta = content ? contentState.get(content) : null;
      if (meta) meta.atBottom = false;
    } else {
      requestAnimationFrame(() => {
        const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
        if (vp && vp.scrollHeight - vp.scrollTop - vp.clientHeight <= 18) {
          view._cdNavDetached = false;
          view._cdNavGuardUntil = 0;
          const content = vp.querySelector(":scope > .mx-auto > div");
          const meta = content ? contentState.get(content) : null;
          if (meta) meta.atBottom = true;
        }
      });
    }
  };

  document.addEventListener("pointerdown", onNavPointerDownCapture, true);
  document.addEventListener("click", onNavClickCapture, true);
  document.addEventListener("keydown", onNavKeyDownCapture, true);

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
      if (view._cdNavDetached || now < (view._cdNavGuardUntil || 0)) {
        meta.atBottom = false;
        continue;
      }
      const dh = newH - prevH;
      if (dh <= 0) continue;
      const prevScrollH = vp.scrollHeight - dh;
      const prevDist = prevScrollH - vp.scrollTop - vp.clientHeight;
      const freshSwitch = now - meta.enteredAt < 950 || view.hasAttribute("data-cd-switching");
      if (view.hasAttribute("data-cd-switching") || (meta.atBottom && prevDist >= -24 && prevDist <= 36) || (freshSwitch && prevDist >= -24 && prevDist <= Math.max(96, dh + 48))) {
        const targetTop = Math.max(0, vp.scrollHeight - vp.clientHeight);
        const oldTop = vp.scrollTop;
        if (Math.abs(oldTop - targetTop) > 0.5) {
          vp.scrollTop = targetTop;
          meta.atBottom = true;
          if (targetTop > oldTop) {
            view._cdAutoScrollDelta = Math.round(targetTop - oldTop);
            view._cdAutoScrollAt = now;
          }
        }
      }
    }
  });

  let compTaggedThisTurn = false;
  const markCompTagged = () => {
    if (compTaggedThisTurn) return;
    compTaggedThisTurn = true;
    queueMicrotask(() => {
      compTaggedThisTurn = false;
    });
  };

  const tagComposers = () => {
    markCompTagged();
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
        if (ch === footer || ch.hasAttribute("data-ag-plugin-ui")) continue;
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
        if (
          ch.querySelector(
            '[data-testid="send-button"], [data-testid="voice-start-button"], [data-testid="input-cancel-button"], button[data-tooltip-id="input-send-button-cancel-tooltip"], [data-testid="send-button-pending"], [data-testid="send-button-loading"], [data-testid="voice-live-pill"], button[aria-label*="voice" i], button[aria-label*="语音"]'
          )
        ) {
          actionsWrap = ch;
          break;
        }
      }
      if (!addBtn || !modelWrap || !actionsWrap) return;
      if (shell.getAttribute("data-cd-comp-shell") !== "1") shell.setAttribute("data-cd-comp-shell", "1");
      let hasBottomToolbar = false;
      for (let i = 0; i < shell.children.length; i++) {
        const sch = shell.children[i];
        if (sch === card || sch.hasAttribute("data-ag-plugin-ui")) continue;
        const isToolbar =
          sch.getAttribute("data-testid") === "input-box-bottom-toolbar" ||
          !!(sch.querySelector && sch.querySelector('[data-testid="input-box-bottom-toolbar"]'));
        if (isToolbar) {
          hasBottomToolbar = true;
          if (sch.getAttribute("data-cd-comp-toolbar") !== "1") sch.setAttribute("data-cd-comp-toolbar", "1");
        } else if (sch.hasAttribute("data-cd-comp-toolbar")) {
          sch.removeAttribute("data-cd-comp-toolbar");
        }
      }
      if (hasBottomToolbar) {
        if (shell.getAttribute("data-cd-has-toolbar") !== "1") shell.setAttribute("data-cd-has-toolbar", "1");
      } else if (shell.hasAttribute("data-cd-has-toolbar")) {
        shell.removeAttribute("data-cd-has-toolbar");
      }
      if (card.getAttribute("data-cd-comp-card") !== "1") card.setAttribute("data-cd-comp-card", "1");
      if (editorWrap.getAttribute("data-cd-comp-editor") !== "1") editorWrap.setAttribute("data-cd-comp-editor", "1");
      for (let i = 0; i < editorWrap.children.length; i++) {
        const ec = editorWrap.children[i];
        if (ec.hasAttribute("data-ag-plugin-ui")) continue;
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
      const lexEl = editorWrap.querySelector('[data-lexical-editor="true"]');
      if (lexEl) patchLexicalComposer(lexEl);
      syncPasteDocStrip(card, lexEl, actionsWrap, attWraps);
    });
  };

  const patchedEditors = new Map();
  const SIMPLE_REC_RE = /^\(\{editorState:[A-Za-z0-9_$]+\}\)=>\{[A-Za-z0-9_$]+=[A-Za-z0-9_$]+\([A-Za-z0-9_$]+\);[A-Za-z0-9_$]+\([A-Za-z0-9_$]+\)\}$/;

  const isSelOnlyUpdate = (arg) =>
    !!(arg && arg.dirtyElements && arg.dirtyLeaves && arg.dirtyElements.size === 0 && arg.dirtyLeaves.size === 0);

  const restorePatchedUpd = (st) => {
    st.flushAll && st.flushAll();
    if (st.lexEl && st.onFocusOut) st.lexEl.removeEventListener("focusout", st.onFocusOut);
    if (st.lexEl && st.onInputSync) st.lexEl.removeEventListener("input", st.onInputSync);
    if (st.isMap) {
      delete st.upd.set;
      delete st.upd.get;
      delete st.upd.delete;
      const entries = Array.from(st.upd.entries());
      st.upd.clear();
      for (let i = 0; i < entries.length; i++) {
        const orig = st.wrapToOrig.get(entries[i][0]) || entries[i][0];
        st.origSet.call(st.upd, orig, entries[i][1]);
      }
    } else {
      delete st.upd.add;
      delete st.upd.delete;
      const items = Array.from(st.upd);
      st.upd.clear();
      for (let i = 0; i < items.length; i++) {
        const orig = st.wrapToOrig.get(items[i]) || items[i];
        st.origAdd.call(st.upd, orig);
      }
    }
    st.origToWrap.clear();
    st.wrapToOrig.clear();
  };

  const patchLexicalComposer = (lexEl) => {
    const ed = lexEl && lexEl.__lexicalEditor;
    const upd = ed && ed._listeners && ed._listeners.update;
    const isMap = upd instanceof Map;
    const isSet = !isMap && upd instanceof Set;
    if (!ed || (!isMap && !isSet)) return;
    const existing = patchedEditors.get(ed);
    if (existing) {
      existing.lexEl = lexEl;
      return;
    }
    const origAdd = Set.prototype.add;
    const origSet = Map.prototype.set;
    const origGet = Map.prototype.get;
    const origDelete = isMap ? Map.prototype.delete : Set.prototype.delete;
    const origToWrap = new Map();
    const wrapToOrig = new Map();
    const flushes = [];
    const state = { lexEl, upd, isMap, origAdd, origSet, origGet, origDelete, origToWrap, wrapToOrig, flushes, onFocusOut: null };

    const wrapFn = (fn) => {
      if (typeof fn !== "function") return fn;
      if (wrapToOrig.has(fn)) return fn;
      if (origToWrap.has(fn)) return origToWrap.get(fn);
      let src = "";
      try {
        src = Function.prototype.toString.call(fn);
      } catch {
        return fn;
      }
      let wrapped = fn;
      if (src.includes("input-draft-sync")) {
        let timer = 0;
        let pendingArg = null;
        const flush = () => {
          if (!timer) return;
          window.clearTimeout(timer);
          timer = 0;
          const a = pendingArg;
          pendingArg = null;
          if (a) {
            try {
              fn(a);
            } catch {}
          }
        };
        flushes.push(flush);
        wrapped = (arg) => {
          if (isSelOnlyUpdate(arg)) return;
          if (timer) {
            window.clearTimeout(timer);
            timer = 0;
            pendingArg = null;
          }
          const len = (state.lexEl.textContent || "").length;
          if (len < 2400) return fn(arg);
          pendingArg = arg;
          timer = window.setTimeout(flush, 700);
        };
      } else if (src.includes("history-merge")) {
        wrapped = (arg) => {
          if (isSelOnlyUpdate(arg) && (state.lexEl.textContent || "").length >= 400) return;
          return fn(arg);
        };
      } else if (src.includes("wBd(") || SIMPLE_REC_RE.test(src)) {
        let timer = 0;
        let pendingArg = null;
        const flushRec = () => {
          if (!timer) return;
          window.clearTimeout(timer);
          timer = 0;
          const a = pendingArg;
          pendingArg = null;
          if (a) {
            try {
              fn(a);
            } catch {}
          }
        };
        flushes.push(flushRec);
        wrapped = (arg) => {
          if (isSelOnlyUpdate(arg)) return;
          if (timer) {
            window.clearTimeout(timer);
            timer = 0;
            pendingArg = null;
          }
          const el = state.lexEl;
          const len = (el.textContent || "").length;
          if (len < 600 || el.querySelector('[data-lexical-decorator="true"]')) return fn(arg);
          pendingArg = arg;
          timer = window.setTimeout(flushRec, 600);
        };
      }
      if (wrapped !== fn) {
        origToWrap.set(fn, wrapped);
        wrapToOrig.set(wrapped, fn);
      }
      return wrapped;
    };

    if (isMap) {
      const entries = Array.from(upd.entries());
      upd.clear();
      for (let i = 0; i < entries.length; i++) {
        origSet.call(upd, wrapFn(entries[i][0]), entries[i][1]);
      }
      upd.set = function (fn, val) {
        return origSet.call(this, wrapFn(fn), val);
      };
      upd.get = function (fn) {
        const key = origToWrap.get(fn) || fn;
        return origGet.call(this, key);
      };
      upd.delete = function (fn) {
        if (origToWrap.has(fn)) {
          const w = origToWrap.get(fn);
          origToWrap.delete(fn);
          wrapToOrig.delete(w);
          return origDelete.call(this, w);
        }
        if (wrapToOrig.has(fn)) {
          const o = wrapToOrig.get(fn);
          origToWrap.delete(o);
          wrapToOrig.delete(fn);
        }
        return origDelete.call(this, fn);
      };
    } else {
      const current = Array.from(upd);
      upd.clear();
      for (let i = 0; i < current.length; i++) {
        origAdd.call(upd, wrapFn(current[i]));
      }
      upd.add = function (fn) {
        return origAdd.call(this, wrapFn(fn));
      };
      upd.delete = function (fn) {
        if (origToWrap.has(fn)) {
          const w = origToWrap.get(fn);
          origToWrap.delete(fn);
          wrapToOrig.delete(w);
          return origDelete.call(this, w);
        }
        if (wrapToOrig.has(fn)) {
          const o = wrapToOrig.get(fn);
          origToWrap.delete(o);
          wrapToOrig.delete(fn);
        }
        return origDelete.call(this, fn);
      };
    }
    const flushAll = () => {
      for (let i = 0; i < flushes.length; i++) flushes[i]();
    };
    state.flushAll = flushAll;
    state.onFocusOut = () => flushAll();
    state.onInputSync = () => {
      const card = state.lexEl && state.lexEl.closest && state.lexEl.closest(".surface-composer-card");
      if (card && card.getAttribute("data-cd-has-paste-docs") === "1") {
        requestAnimationFrame(() => {
          if (card.isConnected) syncPasteDocStrip(card, state.lexEl);
        });
      }
    };
    lexEl.addEventListener("focusout", state.onFocusOut, { passive: true });
    lexEl.addEventListener("input", state.onInputSync, { passive: true });
    patchedEditors.set(ed, state);
  };

  const flushAllPatchedEditors = () => {
    for (const [ed, st] of patchedEditors) {
      st.flushAll && st.flushAll();
      if (!st.lexEl || !st.lexEl.isConnected) {
        restorePatchedUpd(st);
        patchedEditors.delete(ed);
      }
    }
  };

  const TXT_CHAR_THRESHOLD = 1200;
  const TXT_LINE_THRESHOLD = 28;
  const TXT_DOC_LABELS = {
    en: {
      untitled: "pasted-text.txt",
      meta: "TXT · {lines} lines · {size}",
      tileLines: "{lines}L",
      removeDoc: "Remove pasted document",
      restoreEdit: "Edit in input",
      closePreview: "Close",
      expand: "Expand",
      collapse: "Collapse",
      showMore: "Show more",
      showLess: "Show less",
      copy: "Copy",
      copied: "Copied",
      download: "Download .txt"
    },
    "zh-CN": {
      untitled: "长文本内容.txt",
      meta: "TXT · {lines} 行 · {size}",
      tileLines: "{lines} 行",
      removeDoc: "移除粘贴文档",
      restoreEdit: "放回输入框编辑",
      closePreview: "关闭",
      expand: "展开全文",
      collapse: "收起",
      showMore: "展开",
      showLess: "收起",
      copy: "复制",
      copied: "已复制",
      download: "下载 .txt"
    },
    "zh-TW": {
      untitled: "長文字內容.txt",
      meta: "TXT · {lines} 行 · {size}",
      tileLines: "{lines} 行",
      removeDoc: "移除貼上文件",
      restoreEdit: "放回輸入框編輯",
      closePreview: "關閉",
      expand: "展開全文",
      collapse: "收起",
      showMore: "展開",
      showLess: "收起",
      copy: "複製",
      copied: "已複製",
      download: "下載 .txt"
    },
    ja: {
      untitled: "長文テキスト.txt",
      meta: "TXT · {lines} 行 · {size}",
      tileLines: "{lines} 行",
      removeDoc: "貼り付けテキストを削除",
      restoreEdit: "入力欄に戻して編集",
      closePreview: "閉じる",
      expand: "全文を表示",
      collapse: "折りたたむ",
      showMore: "もっと見る",
      showLess: "折りたたむ",
      copy: "コピー",
      copied: "コピー済み",
      download: ".txt を保存"
    },
    ko: {
      untitled: "장문-텍스트.txt",
      meta: "TXT · {lines}줄 · {size}",
      tileLines: "{lines}줄",
      removeDoc: "붙여넣은 문서 제거",
      restoreEdit: "입력창에서 편집",
      closePreview: "닫기",
      expand: "전문 펼치기",
      collapse: "접기",
      showMore: "더보기",
      showLess: "접기",
      copy: "복사",
      copied: "복사됨",
      download: ".txt 다운로드"
    }
  };

  const getTxtLocale = () => {
    try {
      const saved = localStorage.getItem("cd.rail.lang");
      if (saved) {
        const norm = _bus.normLocale ? _bus.normLocale(saved) : saved === "zh" ? "zh-CN" : saved;
        if (TXT_DOC_LABELS[norm]) return norm;
      }
    } catch {}
    const host = _bus.getLocale ? _bus.getLocale() : "en";
    return TXT_DOC_LABELS[host] ? host : "en";
  };

  const getTxtCopy = () => TXT_DOC_LABELS[getTxtLocale()] || TXT_DOC_LABELS.en;

  const STEP_PLAN_LABELS = {
    en: {
      running: "Status · {rem} remaining",
      remaining: "Status · {rem} remaining",
      complete: "Status · {total} completed",
      cta: "+ Add to chat",
      filled: "✓ Added",
      promptPrefix: "Continue unfinished step: "
    },
    "zh-CN": {
      running: "状态 · 剩余 {rem} 项",
      remaining: "状态 · 尚余 {rem} 项",
      complete: "状态 · 全部 {total} 项已完成",
      cta: "+ 填入对话框",
      filled: "✓ 已填入",
      promptPrefix: "继续完成未完成步骤："
    },
    "zh-TW": {
      running: "狀態 · 剩餘 {rem} 項",
      remaining: "狀態 · 尚餘 {rem} 項",
      complete: "狀態 · 全部 {total} 項已完成",
      cta: "+ 填入對話框",
      filled: "✓ 已填入",
      promptPrefix: "繼續完成未完成步驟："
    },
    ja: {
      running: "ステータス · 残り {rem} 件",
      remaining: "ステータス · 残り {rem} 件",
      complete: "ステータス · 全 {total} 件完了",
      cta: "+ チャットに追加",
      filled: "✓ 追加済み",
      promptPrefix: "未完了のステップを続行："
    },
    ko: {
      running: "상태 · {rem}개 남음",
      remaining: "상태 · {rem}개 남음",
      complete: "상태 · 전체 {total}개 완료",
      cta: "+ 채팅에 추가",
      filled: "✓ 추가됨",
      promptPrefix: "미완료 단계 계속 진행: "
    }
  };

  const getStepPlanCopy = () => STEP_PLAN_LABELS[getTxtLocale()] || STEP_PLAN_LABELS.en;

  const escHtml = (v) =>
    String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  const countLinesFast = (s) => {
    let n = 1;
    for (let i = 0; i < s.length; i++) {
      if (s.charCodeAt(i) === 10) n++;
    }
    return n;
  };

  const formatBytes = (bytes) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / 1048576).toFixed(2) + " MB";
  };

  const deriveTxtFileName = (raw, fallback) => {
    const lines = raw.split(/\r?\n/);
    for (let i = 0; i < Math.min(lines.length, 20); i++) {
      const cleaned = lines[i]
        .replace(/^[#>*\-\s`~]+/, "")
        .replace(/[\\/:*?"<>|\x00-\x1f]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (cleaned && /[\p{L}\p{N}]/u.test(cleaned)) {
        const chars = Array.from(cleaned);
        const stem = chars.length > 26 ? chars.slice(0, 26).join("").trim() + "…" : cleaned;
        return /\.(?:txt|log|md|json|csv|ya?ml|xml|ini|conf|sql|py|js|ts|sh|ps1)$/i.test(stem) ? stem : stem + ".txt";
      }
    }
    return fallback;
  };

  const buildPreviewSnippet = (raw) => {
    const lines = raw.split(/\r?\n/);
    const picked = [];
    for (let i = 0; i < lines.length && picked.length < 3; i++) {
      const t = lines[i].trim();
      if (t) picked.push(t);
    }
    return picked.join("  ").slice(0, 180);
  };

  const TXT_SVG_FILE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h6"/></svg>';
  const TXT_SVG_EXPAND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/></svg>';
  const TXT_SVG_COLLAPSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 20 5-5 5 5"/><path d="m7 4 5 5 5-5"/></svg>';
  const TXT_SVG_COPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
  const TXT_SVG_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  const TXT_SVG_DL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/></svg>';
  const TXT_SVG_CLOSE = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
  const TXT_SVG_SEND = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 12.5v-9"/><path d="M4.25 7.25 8 3.5l3.75 3.75"/></svg>';
  const TXT_SVG_EDIT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';

  const pastedDocsByScope = new Map();
  const fallbackCardIds = new WeakMap();
  let nextPasteDocSeq = 1;
  let internalBypassPaste = false;
  let activePreviewModal = null;

  const getComposerScopeKey = (card) => {
    if (
      (document.body && document.body.getAttribute("data-cd-page") === "home") ||
      !!document.querySelector('[data-testid="home-greeting"]')
    ) {
      return "home";
    }
    const view = card && card.closest && card.closest('[data-testid="conversation-view"]');
    if (view) {
      const cid = (view.getAttribute("data-cascade-id") || "").trim();
      if (cid) return "conv:" + cid;
    }
    let fid = fallbackCardIds.get(card);
    if (!fid) {
      fid = "card:" + nextPasteDocSeq++;
      if (card) fallbackCardIds.set(card, fid);
    }
    return fid;
  };

  const getScopeDocs = (card) => pastedDocsByScope.get(getComposerScopeKey(card)) || [];

  const buildTileSnippet = (raw) => {
    const lines = raw.split(/\r?\n/);
    const out = [];
    for (let i = 0; i < lines.length && out.length < 4; i++) {
      const cleaned = lines[i].replace(/^[#>*\-\s`~]+/, "").replace(/\s+/g, " ").trim();
      if (cleaned) out.push(cleaned);
    }
    return (out.join(" ") || raw.replace(/\s+/g, " ").trim()).slice(0, 120);
  };

  const closePastePreview = () => {
    if (activePreviewModal) {
      activePreviewModal.remove();
      activePreviewModal = null;
    }
  };

  const insertPlainTextIntoLexical = (lexEl, textToInsert, prepend) => {
    const ed = lexEl && lexEl.__lexicalEditor;
    if (ed && typeof ed.update === "function" && ed._nodes && typeof ed._nodes.get === "function") {
      const pEntry = ed._nodes.get("paragraph");
      const tEntry = ed._nodes.get("text");
      if (pEntry && pEntry.klass && tEntry && tEntry.klass) {
        let ok = false;
        try {
          ed.update(
            () => {
              const st = ed._pendingEditorState || ed._editorState;
              const root = st && st._nodeMap && st._nodeMap.get("root");
              const wRoot = root && typeof root.getWritable === "function" ? root.getWritable() : root;
              if (!wRoot) return;
              const curTxt = typeof wRoot.getTextContent === "function" ? wRoot.getTextContent() : lexEl.textContent || "";
              const hasExisting = /\S/.test(curTxt) || !!lexEl.querySelector('[data-lexical-decorator="true"]');
              const pNode = new pEntry.klass();
              const payload = prepend && hasExisting ? textToInsert + "\n" : !prepend && hasExisting ? "\n" + textToInsert : textToInsert;
              const tNode = new tEntry.klass(payload);
              pNode.append(tNode);
              if (!hasExisting) {
                if (typeof wRoot.clear === "function") wRoot.clear();
                wRoot.append(pNode);
              } else if (prepend) {
                const first = typeof wRoot.getFirstChild === "function" ? wRoot.getFirstChild() : null;
                if (first && typeof first.insertBefore === "function") first.insertBefore(pNode);
                else wRoot.append(pNode);
              } else {
                wRoot.append(pNode);
              }
              ok = true;
            },
            { discrete: true, tag: "skip-dom-selection" }
          );
        } catch {}
        if (ok) return true;
      }
    }
    if (ed && ed._commands instanceof Map) {
      let moveStartCmd = null;
      let insertCmd = null;
      for (const [cmd] of ed._commands.entries()) {
        if (cmd && cmd.type === "MOVE_TO_START") moveStartCmd = cmd;
        if (cmd && cmd.type === "CONTROLLED_TEXT_INSERTION_COMMAND") insertCmd = cmd;
      }
      if (insertCmd) {
        const hasExisting = /\S/.test(lexEl.textContent || "");
        if (prepend && hasExisting && moveStartCmd) {
          try {
            ed.dispatchCommand(moveStartCmd, new KeyboardEvent("keydown", { key: "Home" }));
          } catch {}
        }
        try {
          ed.dispatchCommand(insertCmd, prepend && hasExisting ? textToInsert + "\n\n" : !prepend && hasExisting ? "\n\n" + textToInsert : textToInsert);
          return true;
        } catch {}
      }
    }
    if (lexEl) {
      internalBypassPaste = true;
      try {
        const dt = new DataTransfer();
        const cur = lexEl.textContent || "";
        const merged = prepend && /\S/.test(cur) ? textToInsert + "\n\n" + cur : !prepend && /\S/.test(cur) ? cur + "\n\n" + textToInsert : textToInsert;
        dt.setData("text/plain", merged);
        const pasted = !lexEl.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
        if (!pasted) {
          lexEl.textContent = merged;
          lexEl.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertFromPaste", data: merged }));
        }
        return true;
      } catch {} finally {
        internalBypassPaste = false;
      }
    }
    return false;
  };

  const syncPasteDocStrip = (card, lexElArg, actionsWrapArg, attWrapsArg) => {
    if (!card) return;
    const lexEl = lexElArg || card.querySelector('[data-lexical-editor="true"]');
    const actionsWrap = actionsWrapArg || card.querySelector('[data-cd-comp-actions="1"]');
    const docs = getScopeDocs(card);
    const copy = getTxtCopy();
    let strip = card.querySelector(".cd-paste-doc-strip");

    if (!docs.length) {
      if (strip) strip.remove();
      if (card.hasAttribute("data-cd-has-paste-docs")) card.removeAttribute("data-cd-has-paste-docs");
      const qBtn = actionsWrap && actionsWrap.querySelector(".cd-paste-queue-send-btn");
      if (qBtn) qBtn.remove();
      const sendBtn = card.querySelector('[data-testid="send-button"][data-cd-paste-ready="1"]');
      if (sendBtn) {
        sendBtn.removeAttribute("data-cd-paste-ready");
        const editorEmpty = !lexEl || !/\S/.test(lexEl.textContent || "");
        const hasNativeAtt = !!card.querySelector('[data-testid="input-attachment"]');
        if (editorEmpty && !hasNativeAtt) sendBtn.disabled = true;
      }
      return;
    }

    if (card.getAttribute("data-cd-has-paste-docs") !== "1") card.setAttribute("data-cd-has-paste-docs", "1");
    let nativeAttHost = null;
    if (attWrapsArg && attWrapsArg.length) {
      nativeAttHost = attWrapsArg[0];
    } else {
      nativeAttHost = card.querySelector('[data-cd-comp-att="1"]');
    }
    const desiredParent = nativeAttHost && nativeAttHost.isConnected ? nativeAttHost : card;

    if (!strip) {
      strip = document.createElement("div");
      strip.className = "cd-paste-doc-strip";
      strip.setAttribute("data-ag-plugin-ui", "1");
      strip.setAttribute("data-ag-no-i18n", "1");
    }
    if (strip.parentElement !== desiredParent) {
      desiredParent.appendChild(strip);
    }

    const sig = getTxtLocale() + "|" + docs.map((d) => d.id + ":" + d.lines).join(",");
    if (strip.getAttribute("data-cd-sig") !== sig) {
      strip.setAttribute("data-cd-sig", sig);
      let html = "";
      for (let i = 0; i < docs.length; i++) {
        const d = docs[i];
        const lineBadge = copy.tileLines.replace("{lines}", d.lines.toLocaleString());
        const tip = d.fileName + " (" + formatTxtMeta(copy, d.lines, d.sizeStr) + ")";
        html +=
          '<div class="cd-paste-doc-tile" role="button" tabindex="0" data-cd-paste-id="' + escHtml(d.id) + '" title="' + escHtml(tip) + '">' +
            '<div class="cd-paste-tile-top">' +
              '<span class="cd-paste-tile-badge">TXT</span>' +
              '<span class="cd-paste-tile-lines">' + escHtml(lineBadge) + "</span>" +
            "</div>" +
            '<div class="cd-paste-tile-body"><span>' + escHtml(d.snippet) + "</span></div>" +
            '<button type="button" class="cd-paste-tile-rm" data-cd-paste-rm="' + escHtml(d.id) + '" aria-label="' + escHtml(copy.removeDoc) + '" title="' + escHtml(copy.removeDoc) + '">' +
              TXT_SVG_CLOSE +
            "</button>" +
          "</div>";
      }
      strip.innerHTML = html;
    }

    const sendBtn = card.querySelector('[data-testid="send-button"]');
    const isBusy = !!card.querySelector('[data-testid="send-button-loading"], [data-testid="send-button-pending"]');
    if (sendBtn && !isBusy) {
      if (sendBtn.disabled || sendBtn.getAttribute("aria-disabled") === "true") {
        sendBtn.disabled = false;
        sendBtn.removeAttribute("aria-disabled");
        sendBtn.setAttribute("data-cd-paste-ready", "1");
      }
    }
    if (actionsWrap) {
      const cancelBtn = actionsWrap.querySelector('[data-testid="input-cancel-button"], button[data-tooltip-id="input-send-button-cancel-tooltip"]');
      const voiceBtn = actionsWrap.querySelector('[data-testid="voice-start-button"]');
      const voiceSlot =
        voiceBtn && voiceBtn.parentElement && voiceBtn.parentElement !== actionsWrap && voiceBtn.parentElement.tagName === "SPAN"
          ? voiceBtn.parentElement
          : null;
      if (voiceSlot && voiceSlot.getAttribute("data-cd-voice-slot") !== "1") {
        voiceSlot.setAttribute("data-cd-voice-slot", "1");
      }
      let qBtn = actionsWrap.querySelector(".cd-paste-queue-send-btn");
      if (!sendBtn && !isBusy) {
        const refNode = cancelBtn || voiceSlot || voiceBtn;
        const hostBox = (refNode && refNode.parentElement) || actionsWrap;
        if (!qBtn) {
          qBtn = document.createElement("button");
          qBtn.type = "button";
          qBtn.className = "cd-paste-queue-send-btn";
          qBtn.setAttribute("aria-label", "Send message");
          qBtn.setAttribute("data-ag-plugin-ui", "1");
          qBtn.setAttribute("data-cd-paste-qsend", "1");
          qBtn.innerHTML = TXT_SVG_SEND;
        }
        if (cancelBtn && cancelBtn.parentElement === hostBox) {
          if (qBtn.nextSibling !== cancelBtn) hostBox.insertBefore(qBtn, cancelBtn);
        } else if (qBtn.parentElement !== hostBox) {
          hostBox.appendChild(qBtn);
        }
      } else if (qBtn) {
        qBtn.remove();
      }
    }
  };

  const commitPastedDocsToEditor = (card, lexEl) => {
    const key = getComposerScopeKey(card);
    const docs = pastedDocsByScope.get(key);
    if (!docs || !docs.length || !lexEl) return false;
    const mergedText = docs.map((d) => d.rawText).join("\n\n");
    pastedDocsByScope.delete(key);
    closePastePreview();
    syncPasteDocStrip(card, lexEl);
    const ok = insertPlainTextIntoLexical(lexEl, mergedText, true);
    flushAllPatchedEditors();
    return ok;
  };

  const openPastePreviewModal = (card, docItem) => {
    closePastePreview();
    const copy = getTxtCopy();
    const backdrop = document.createElement("div");
    backdrop.className = "cd-paste-preview-backdrop";
    backdrop.setAttribute("data-ag-plugin-ui", "1");
    backdrop.setAttribute("data-ag-no-i18n", "1");
    backdrop.innerHTML =
      '<div class="cd-paste-preview-dialog" role="dialog" aria-modal="true">' +
        '<div class="cd-paste-preview-hd">' +
          '<div class="cd-txt-doc-head" style="min-width:0;flex:1;">' +
            '<span class="cd-txt-doc-icon">' + TXT_SVG_FILE + "</span>" +
            '<div class="cd-txt-doc-info">' +
              '<div class="cd-txt-doc-name">' + escHtml(docItem.fileName) + "</div>" +
              '<div class="cd-txt-doc-meta">' + escHtml(formatTxtMeta(copy, docItem.lines, docItem.sizeStr)) + "</div>" +
            "</div>" +
          "</div>" +
          '<button type="button" class="cd-txt-doc-btn" data-cd-pv-act="close">' + TXT_SVG_CLOSE + "<span>" + escHtml(copy.closePreview) + "</span></button>" +
        "</div>" +
        '<pre class="cd-paste-preview-body">' + escHtml(docItem.rawText) + "</pre>" +
        '<div class="cd-paste-preview-ft">' +
          '<button type="button" class="cd-txt-doc-btn" data-cd-pv-act="edit">' + TXT_SVG_EDIT + "<span>" + escHtml(copy.restoreEdit) + "</span></button>" +
          '<button type="button" class="cd-txt-doc-btn" data-cd-pv-act="copy">' + TXT_SVG_COPY + "<span>" + escHtml(copy.copy) + "</span></button>" +
          '<button type="button" class="cd-txt-doc-btn" data-cd-pv-act="download">' + TXT_SVG_DL + "<span>" + escHtml(copy.download) + "</span></button>" +
        "</div>" +
      "</div>";
    backdrop.addEventListener("click", (ev) => {
      if (ev.target === backdrop) {
        closePastePreview();
        return;
      }
      const actBtn = ev.target && ev.target.closest && ev.target.closest("[data-cd-pv-act]");
      if (!actBtn) return;
      ev.preventDefault();
      ev.stopPropagation();
      const act = actBtn.getAttribute("data-cd-pv-act");
      if (act === "close") {
        closePastePreview();
        return;
      }
      if (act === "copy") {
        const curCopy = getTxtCopy();
        writeClipboardText(docItem.rawText).then(() => {
          actBtn.setAttribute("data-cd-copied", "1");
          actBtn.innerHTML = TXT_SVG_CHECK + "<span>" + escHtml(curCopy.copied) + "</span>";
        });
        return;
      }
      if (act === "download") {
        const safeName = /\.txt$/i.test(docItem.fileName) ? docItem.fileName : docItem.fileName + ".txt";
        const blob = new Blob([docItem.rawText], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = safeName;
        a.style.display = "none";
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
        return;
      }
      if (act === "edit") {
        const key = getComposerScopeKey(card);
        const list = pastedDocsByScope.get(key) || [];
        const next = list.filter((x) => x.id !== docItem.id);
        if (next.length) pastedDocsByScope.set(key, next);
        else pastedDocsByScope.delete(key);
        closePastePreview();
        const lexEl = card && card.querySelector('[data-lexical-editor="true"]');
        syncPasteDocStrip(card, lexEl);
        if (lexEl) {
          insertPlainTextIntoLexical(lexEl, docItem.rawText, false);
          lexEl.focus();
        }
      }
    });
    document.body.appendChild(backdrop);
    activePreviewModal = backdrop;
  };

  const onComposerPasteCapture = (ev) => {
    if (internalBypassPaste) return;
    const lexEl = ev.target && ev.target.closest && ev.target.closest('.surface-composer-card [data-lexical-editor="true"]');
    if (!lexEl) return;
    const card = lexEl.closest(".surface-composer-card");
    const dt = ev.clipboardData;
    if (!card || !dt) return;
    const raw = dt.getData("text/plain") || "";
    const charLen = raw.length;
    const lines = charLen >= TXT_CHAR_THRESHOLD ? countLinesFast(raw) : charLen > 120 ? countLinesFast(raw) : 1;
    const isLargeText = charLen >= TXT_CHAR_THRESHOLD || lines >= TXT_LINE_THRESHOLD;
    if (!isLargeText) return;
    if (!raw.trim()) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
    const cleanText = raw.replace(/\r\n?/g, "\n");
    const cleanLines = countLinesFast(cleanText);
    const copy = getTxtCopy();
    const bytes = utf8Encoder ? utf8Encoder.encode(cleanText).length : cleanText.length;
    const docItem = {
      id: "pdoc-" + Date.now().toString(36) + "-" + nextPasteDocSeq++,
      rawText: cleanText,
      lines: cleanLines,
      sizeStr: formatBytes(bytes),
      fileName: deriveTxtFileName(cleanText, copy.untitled),
      snippet: buildTileSnippet(cleanText)
    };
    const key = getComposerScopeKey(card);
    const list = pastedDocsByScope.get(key) || [];
    list.push(docItem);
    pastedDocsByScope.set(key, list);
    syncPasteDocStrip(card, lexEl);
  };

  const isTypeaheadMenuOpen = (lexEl) => {
    if (lexEl && lexEl.hasAttribute("aria-controls")) return true;
    const lb = document.querySelector('[data-chat-mention-menu], [role="listbox"]:not(:empty):not([data-base-ui-inert])');
    return !!(lb && lb.offsetWidth > 0);
  };

  const onPasteDocKeyDownCapture = (ev) => {
    if (ev.key === "Escape" && activePreviewModal) {
      ev.preventDefault();
      ev.stopPropagation();
      closePastePreview();
      return;
    }
    if (ev.key !== "Enter" || ev.isComposing || ev.altKey) return;
    if (ev.shiftKey && !ev.ctrlKey && !ev.metaKey) return;
    const lexEl = ev.target && ev.target.closest && ev.target.closest('.surface-composer-card [data-lexical-editor="true"]');
    if (!lexEl || isTypeaheadMenuOpen(lexEl)) return;
    const card = lexEl.closest(".surface-composer-card");
    if (!card || !getScopeDocs(card).length) return;
    commitPastedDocsToEditor(card, lexEl);
  };

  const onPasteDocClickCapture = (ev) => {
    const t = ev.target;
    if (!t || !t.closest) return;
    const rmBtn = t.closest(".cd-paste-tile-rm[data-cd-paste-rm]");
    if (rmBtn) {
      ev.preventDefault();
      ev.stopPropagation();
      const card = rmBtn.closest(".surface-composer-card");
      if (!card) return;
      const id = rmBtn.getAttribute("data-cd-paste-rm");
      const key = getComposerScopeKey(card);
      const next = (pastedDocsByScope.get(key) || []).filter((d) => d.id !== id);
      if (next.length) pastedDocsByScope.set(key, next);
      else pastedDocsByScope.delete(key);
      syncPasteDocStrip(card);
      return;
    }
    const tile = t.closest(".cd-paste-doc-tile[data-cd-paste-id]");
    if (tile) {
      ev.preventDefault();
      ev.stopPropagation();
      const card = tile.closest(".surface-composer-card");
      if (!card) return;
      const id = tile.getAttribute("data-cd-paste-id");
      const docItem = getScopeDocs(card).find((d) => d.id === id);
      if (docItem) openPastePreviewModal(card, docItem);
      return;
    }
    const qSendBtn = t.closest(".cd-paste-queue-send-btn[data-cd-paste-qsend]");
    if (qSendBtn) {
      ev.preventDefault();
      ev.stopPropagation();
      const card = qSendBtn.closest(".surface-composer-card");
      const lexEl = card && card.querySelector('[data-lexical-editor="true"]');
      if (!card || !lexEl || !getScopeDocs(card).length) return;
      commitPastedDocsToEditor(card, lexEl);
      lexEl.focus();
      const fireNativeOrEnter = (triesLeft) => {
        const liveSend = card.querySelector('[data-testid="send-button"]:not(:disabled):not([aria-disabled="true"])');
        if (liveSend) {
          liveSend.click();
          return;
        }
        if (triesLeft > 0) {
          window.setTimeout(() => fireNativeOrEnter(triesLeft - 1), 16);
          return;
        }
        const ed = lexEl.__lexicalEditor;
        let dispatched = false;
        if (ed && ed._commands instanceof Map) {
          for (const [cmd] of ed._commands.entries()) {
            if (cmd && cmd.type === "KEY_ENTER_COMMAND") {
              dispatched = ed.dispatchCommand(cmd, new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
              break;
            }
          }
        }
        if (!dispatched) {
          lexEl.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true }));
        }
      };
      window.setTimeout(() => fireNativeOrEnter(3), 0);
      return;
    }
    const sendBtn = t.closest('[data-testid="send-button"]');
    if (sendBtn && !sendBtn.disabled) {
      const card = sendBtn.closest(".surface-composer-card");
      const lexEl = card && card.querySelector('[data-lexical-editor="true"]');
      if (card && lexEl && getScopeDocs(card).length > 0) {
        commitPastedDocsToEditor(card, lexEl);
      }
    }
  };

  const seenTxtContents = new WeakMap();
  const utf8Encoder = typeof TextEncoder !== "undefined" ? new TextEncoder() : null;
  const UM_FOLD_THRESHOLD_PX = 300;
  const BLOCK_TAG_RE = /^(?:P|DIV|LI|UL|OL|PRE|BLOCKQUOTE|H[1-6]|TR|HR|SECTION|ARTICLE)$/;

  const extractBlockAwareText = (el) => {
    if (!el) return "";
    if (!el.firstElementChild) return el.textContent || "";
    const parts = [];
    let hasTrailingNl = true;
    const walk = (node) => {
      const nt = node.nodeType;
      if (nt === 3) {
        const v = node.nodeValue;
        if (v) {
          parts.push(v);
          hasTrailingNl = v.charCodeAt(v.length - 1) === 10;
        }
        return;
      }
      if (nt !== 1) return;
      if (node.hasAttribute("data-ag-plugin-ui")) return;
      const tag = node.tagName;
      if (tag === "BR") {
        parts.push("\n");
        hasTrailingNl = true;
        return;
      }
      const isBlk = BLOCK_TAG_RE.test(tag);
      if (isBlk && !hasTrailingNl && parts.length > 0) {
        parts.push("\n");
        hasTrailingNl = true;
      }
      for (let c = node.firstChild; c; c = c.nextSibling) walk(c);
      if (isBlk && !hasTrailingNl) {
        parts.push("\n");
        hasTrailingNl = true;
      }
    };
    walk(el);
    let out = parts.join("");
    if (out.endsWith("\n") && !(el.textContent || "").endsWith("\n")) {
      out = out.slice(0, -1);
    }
    return out;
  };

  const clearUmFoldState = (host) => {
    if (!host) return;
    if (host.hasAttribute("data-cd-um-host")) host.removeAttribute("data-cd-um-host");
    if (host.hasAttribute("data-cd-um-folded")) host.removeAttribute("data-cd-um-folded");
    const oldBtn = host.querySelector(":scope > .cd-um-fold-btn");
    if (oldBtn) oldBtn.remove();
  };

  const formatTxtMeta = (copy, lines, sizeStr) =>
    copy.meta.replace("{lines}", lines.toLocaleString()).replace("{size}", sizeStr);

  const upgradeLargeUserMessages = (root) => {
    const scope = root || document;
    const inView =
      scope.nodeType === 1 &&
      ((scope.matches && scope.matches('[data-testid="conversation-view"]')) ||
        (scope.closest && !!scope.closest('[data-testid="conversation-view"]')));
    const nodes = scope.querySelectorAll(
      inView ? '[data-testid="user-message-content"]' : '[data-testid="conversation-view"] [data-testid="user-message-content"]'
    );
    if (!nodes.length) return;
    const copy = getTxtCopy();
    const scopeW =
      (scope.nodeType === 1 && scope.offsetWidth) ||
      (document.documentElement && document.documentElement.clientWidth) ||
      0;
    for (let i = 0; i < nodes.length; i++) {
      const contentEl = nodes[i];
      const host = contentEl.parentElement;
      if (!host) continue;
      const fc = contentEl.firstChild;
      const lc = contentEl.lastChild;
      const cnt = contentEl.childNodes.length;
      const fLen = fc && fc.nodeType === 3 ? fc.length : -1;
      const lLen = lc && lc.nodeType === 3 ? lc.length : -1;
      const prevSig = seenTxtContents.get(contentEl);
      if (
        prevSig &&
        prevSig.fc === fc &&
        prevSig.lc === lc &&
        prevSig.cnt === cnt &&
        prevSig.fLen === fLen &&
        prevSig.lLen === lLen &&
        (!prevSig.upgraded || host.querySelector(":scope > .cd-txt-doc-card")) &&
        (!prevSig.folded || host.querySelector(":scope > .cd-um-fold-btn")) &&
        (!prevSig.mayOverflow || scopeW <= 0 || Math.abs((prevSig.w || 0) - scopeW) < 24)
      ) {
        continue;
      }
      const raw = extractBlockAwareText(contentEl);
      const charLen = raw.length;
      const lines = charLen > 80 || contentEl.firstElementChild ? countLinesFast(raw) : 1;
      const shouldUpgrade = charLen >= TXT_CHAR_THRESHOLD || lines >= TXT_LINE_THRESHOLD;
      if (!shouldUpgrade) {
        const mayOverflow = charLen >= 150 || lines >= 7;
        if (!mayOverflow) {
          clearUmFoldState(host);
          seenTxtContents.set(contentEl, { fc, lc, cnt, fLen, lLen, upgraded: false, folded: false, mayOverflow: false, w: 0 });
          continue;
        }
        const cw = contentEl.offsetWidth;
        if (cw <= 0) continue;
        const wasFolded = host.getAttribute("data-cd-um-folded") === "1";
        if (wasFolded) host.setAttribute("data-cd-um-folded", "0");
        const sh = contentEl.scrollHeight;
        if (wasFolded) host.setAttribute("data-cd-um-folded", "1");
        if (sh <= UM_FOLD_THRESHOLD_PX) {
          clearUmFoldState(host);
          seenTxtContents.set(contentEl, { fc, lc, cnt, fLen, lLen, upgraded: false, folded: false, mayOverflow: true, w: scopeW });
          continue;
        }
        if (host.getAttribute("data-cd-um-host") !== "1") host.setAttribute("data-cd-um-host", "1");
        if (!host.hasAttribute("data-cd-um-folded")) host.setAttribute("data-cd-um-folded", "1");
        const isFolded = host.getAttribute("data-cd-um-folded") !== "0";
        let fBtn = host.querySelector(":scope > .cd-um-fold-btn");
        if (!fBtn) {
          fBtn = document.createElement("button");
          fBtn.type = "button";
          fBtn.className = "cd-um-fold-btn";
          fBtn.setAttribute("data-testid", "user-message-show-more");
          fBtn.setAttribute("data-ag-plugin-ui", "1");
          fBtn.setAttribute("data-ag-no-i18n", "1");
          host.appendChild(fBtn);
        }
        fBtn.setAttribute("aria-expanded", isFolded ? "false" : "true");
        fBtn.textContent = isFolded ? copy.showMore : copy.showLess;
        seenTxtContents.set(contentEl, { fc, lc, cnt, fLen, lLen, upgraded: false, folded: true, mayOverflow: true, w: scopeW });
        continue;
      }
      clearUmFoldState(host);
      seenTxtContents.set(contentEl, { fc, lc, cnt, fLen, lLen, upgraded: true, folded: false, mayOverflow: false, w: 0 });
      const bytes = utf8Encoder ? utf8Encoder.encode(raw).length : charLen;
      const sizeStr = formatBytes(bytes);
      const fileName = deriveTxtFileName(raw, copy.untitled);
      const preview = buildPreviewSnippet(raw);
      if (host.getAttribute("data-cd-txt-host") !== "1") host.setAttribute("data-cd-txt-host", "1");
      if (!host.hasAttribute("data-cd-txt-collapsed")) host.setAttribute("data-cd-txt-collapsed", "1");
      const collapsed = host.getAttribute("data-cd-txt-collapsed") !== "0";
      let card = host.querySelector(":scope > .cd-txt-doc-card");
      if (!card) {
        card = document.createElement("div");
        card.className = "cd-txt-doc-card";
        card.setAttribute("data-ag-plugin-ui", "1");
        card.setAttribute("data-ag-no-i18n", "1");
        host.appendChild(card);
      }
      card.setAttribute("data-cd-lines", String(lines));
      card.setAttribute("data-cd-size", sizeStr);
      card.setAttribute("data-cd-filename", fileName);
      card.innerHTML =
        '<div class="cd-txt-doc-head">' +
          '<span class="cd-txt-doc-icon">' + TXT_SVG_FILE + "</span>" +
          '<div class="cd-txt-doc-info">' +
            '<div class="cd-txt-doc-name" title="' + escHtml(fileName) + '">' + escHtml(fileName) + "</div>" +
            '<div class="cd-txt-doc-meta">' + escHtml(formatTxtMeta(copy, lines, sizeStr)) + "</div>" +
          "</div>" +
        "</div>" +
        '<div class="cd-txt-doc-preview"><span>' + escHtml(preview) + "</span></div>" +
        '<div class="cd-txt-doc-actions">' +
          '<button type="button" class="cd-txt-doc-btn" data-cd-txt-act="toggle">' +
            (collapsed ? TXT_SVG_EXPAND : TXT_SVG_COLLAPSE) +
            "<span>" + escHtml(collapsed ? copy.expand : copy.collapse) + "</span>" +
          "</button>" +
          '<button type="button" class="cd-txt-doc-btn" data-cd-txt-act="copy">' +
            TXT_SVG_COPY +
            "<span>" + escHtml(copy.copy) + "</span>" +
          "</button>" +
          '<button type="button" class="cd-txt-doc-btn" data-cd-txt-act="download">' +
            TXT_SVG_DL +
            "<span>" + escHtml(copy.download) + "</span>" +
          "</button>" +
        "</div>";
    }
  };

  const syncTxtDocLabels = () => {
    const copy = getTxtCopy();
    document.querySelectorAll(".cd-txt-doc-card").forEach((card) => {
      const host = card.parentElement;
      const contentEl = host && host.querySelector(':scope > [data-testid="user-message-content"]');
      const raw = contentEl ? extractBlockAwareText(contentEl) : "";
      const lines = Number(card.getAttribute("data-cd-lines") || "1") || 1;
      const sizeStr = card.getAttribute("data-cd-size") || "0 B";
      const fileName = deriveTxtFileName(raw, copy.untitled);
      card.setAttribute("data-cd-filename", fileName);
      const nameEl = card.querySelector(".cd-txt-doc-name");
      if (nameEl) {
        nameEl.textContent = fileName;
        nameEl.setAttribute("title", fileName);
      }
      const metaEl = card.querySelector(".cd-txt-doc-meta");
      if (metaEl) metaEl.textContent = formatTxtMeta(copy, lines, sizeStr);
      const collapsed = !host || host.getAttribute("data-cd-txt-collapsed") !== "0";
      const tBtn = card.querySelector('[data-cd-txt-act="toggle"]');
      if (tBtn) {
        tBtn.innerHTML = (collapsed ? TXT_SVG_EXPAND : TXT_SVG_COLLAPSE) + "<span>" + escHtml(collapsed ? copy.expand : copy.collapse) + "</span>";
      }
      const cBtn = card.querySelector('[data-cd-txt-act="copy"]');
      if (cBtn && cBtn.getAttribute("data-cd-copied") !== "1") {
        cBtn.innerHTML = TXT_SVG_COPY + "<span>" + escHtml(copy.copy) + "</span>";
      }
      const dBtn = card.querySelector('[data-cd-txt-act="download"] > span');
      if (dBtn) dBtn.textContent = copy.download;
    });
    document.querySelectorAll(".cd-um-fold-btn").forEach((fBtn) => {
      const host = fBtn.parentElement;
      const isFolded = !host || host.getAttribute("data-cd-um-folded") !== "0";
      fBtn.setAttribute("aria-expanded", isFolded ? "false" : "true");
      fBtn.textContent = isFolded ? copy.showMore : copy.showLess;
    });
    document.querySelectorAll('.surface-composer-card[data-cd-comp-card="1"]').forEach((card) => syncPasteDocStrip(card));
    syncStepPlans(document);
  };

  const writeClipboardText = async (text) => {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {}
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0;";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {}
    ta.remove();
    return ok;
  };

  const onTxtCardClick = (ev) => {
    const foldBtn = ev.target && ev.target.closest && ev.target.closest(".cd-um-fold-btn");
    if (foldBtn) {
      const host = foldBtn.parentElement;
      if (!host) return;
      ev.preventDefault();
      ev.stopPropagation();
      const copy = getTxtCopy();
      const nextFolded = host.getAttribute("data-cd-um-folded") === "0" ? "1" : "0";
      host.setAttribute("data-cd-um-folded", nextFolded);
      const isFolded = nextFolded === "1";
      foldBtn.setAttribute("aria-expanded", isFolded ? "false" : "true");
      foldBtn.textContent = isFolded ? copy.showMore : copy.showLess;
      if (isFolded) {
        const rect = host.getBoundingClientRect();
        if (rect.top < 56 && typeof host.scrollIntoView === "function") {
          host.scrollIntoView({ block: "nearest" });
        }
      }
      return;
    }
    const btn = ev.target && ev.target.closest && ev.target.closest(".cd-txt-doc-btn[data-cd-txt-act]");
    if (!btn) return;
    const card = btn.closest(".cd-txt-doc-card");
    const host = card && card.parentElement;
    const contentEl = host && host.querySelector(':scope > [data-testid="user-message-content"]');
    if (!card || !host || !contentEl) return;
    ev.preventDefault();
    ev.stopPropagation();
    const act = btn.getAttribute("data-cd-txt-act");
    const copy = getTxtCopy();
    if (act === "toggle") {
      const nextCollapsed = host.getAttribute("data-cd-txt-collapsed") === "0" ? "1" : "0";
      host.setAttribute("data-cd-txt-collapsed", nextCollapsed);
      const isCol = nextCollapsed === "1";
      btn.innerHTML = (isCol ? TXT_SVG_EXPAND : TXT_SVG_COLLAPSE) + "<span>" + escHtml(isCol ? copy.expand : copy.collapse) + "</span>";
      return;
    }
    const raw = extractBlockAwareText(contentEl);
    if (act === "copy") {
      writeClipboardText(raw).then(() => {
        btn.setAttribute("data-cd-copied", "1");
        btn.innerHTML = TXT_SVG_CHECK + "<span>" + escHtml(copy.copied) + "</span>";
        if (btn._cdCopyTimer) window.clearTimeout(btn._cdCopyTimer);
        btn._cdCopyTimer = window.setTimeout(() => {
          if (!btn.isConnected) return;
          btn.removeAttribute("data-cd-copied");
          const latest = getTxtCopy();
          btn.innerHTML = TXT_SVG_COPY + "<span>" + escHtml(latest.copy) + "</span>";
        }, 1400);
      });
      return;
    }
    if (act === "download") {
      const rawName = card.getAttribute("data-cd-filename") || copy.untitled;
      const safeName = /\.txt$/i.test(rawName) ? rawName : rawName + ".txt";
      const blob = new Blob([raw], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = safeName;
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    }
  };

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

  const fillPlainTextIntoLexical = (lexEl, textToFill, replaceExisting) => {
    const cleanText = String(textToFill == null ? "" : textToFill).replace(/\r\n/g, "\n").trim();
    if (!cleanText || !lexEl) return false;
    if (!replaceExisting) {
      const okAppend = insertPlainTextIntoLexical(lexEl, cleanText, false);
      if (okAppend) placeCaretAtLexicalEnd(lexEl);
      return okAppend;
    }
    const ed = lexEl.__lexicalEditor;
    if (ed && typeof ed.update === "function" && ed._nodes && typeof ed._nodes.get === "function") {
      const pEntry = ed._nodes.get("paragraph");
      const tEntry = ed._nodes.get("text");
      if (pEntry && pEntry.klass && tEntry && tEntry.klass) {
        let ok = false;
        try {
          ed.update(
            () => {
              const st = ed._pendingEditorState || ed._editorState;
              const root = st && st._nodeMap && st._nodeMap.get("root");
              const wRoot = root && typeof root.getWritable === "function" ? root.getWritable() : root;
              if (!wRoot) return;
              if (typeof wRoot.clear === "function") wRoot.clear();
              const lines = cleanText.split("\n");
              for (let i = 0; i < lines.length; i++) {
                const pNode = new pEntry.klass();
                if (lines[i]) pNode.append(new tEntry.klass(lines[i]));
                wRoot.append(pNode);
              }
              ok = true;
            },
            { discrete: true, tag: "skip-dom-selection" }
          );
        } catch {}
        if (ok) {
          placeCaretAtLexicalEnd(lexEl);
          return true;
        }
      }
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

  const resolveEmbedFrame = (srcWin) => {
    if (!srcWin || srcWin === window) return null;
    const frames = document.querySelectorAll(
      '[data-testid="agent-embed-iframe"], [data-testid="agent-embed"] iframe, [data-testid="conversation-view"] iframe, [data-testid*="artifact"] iframe'
    );
    let parentWin = null;
    try {
      parentWin = srcWin.parent;
    } catch {}
    for (let i = 0; i < frames.length; i++) {
      const cw = frames[i].contentWindow;
      if (cw && (cw === srcWin || (parentWin && parentWin !== window && cw === parentWin))) {
        return frames[i];
      }
    }
    return null;
  };

  const resolveTargetLexicalForEmbed = (frameEl) => {
    const view = frameEl && frameEl.closest && frameEl.closest('[data-testid="conversation-view"]');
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

  const readLexicalPlainText = (lexEl) => {
    if (!lexEl) return "";
    return String(lexEl.innerText || lexEl.textContent || "")
      .replace(/\u200B/g, "")
      .replace(/\r\n/g, "\n")
      .trim();
  };

  const computeClaudeSmartFillText = (lexEl, rawText, candidates, replaceExisting) => {
    const nextPrompt = String(rawText == null ? "" : rawText).replace(/\r\n/g, "\n").trim();
    if (!nextPrompt || !replaceExisting) return nextPrompt;
    const cur = readLexicalPlainText(lexEl);
    if (!cur) return nextPrompt;
    const pool = [];
    if (Array.isArray(candidates)) {
      for (let i = 0; i < candidates.length && i < 32; i++) {
        if (typeof candidates[i] === "string" && candidates[i].length <= 65536) {
          const item = candidates[i].replace(/\r\n/g, "\n").trim();
          if (item) pool.push(item);
        }
      }
    }
    if (typeof lexEl.__cdLastCardFill === "string" && lexEl.__cdLastCardFill) {
      pool.push(lexEl.__cdLastCardFill);
    }
    let maxLen = 0;
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (
        p.length > maxLen &&
        cur.startsWith(p) &&
        (cur.length === p.length || /^[\s\n]/.test(cur.slice(p.length)))
      ) {
        maxLen = p.length;
      }
    }
    if (maxLen > 0) {
      const suffix = cur.slice(maxLen).trim();
      return suffix ? nextPrompt + "\n\n" + suffix : nextPrompt;
    }
    return nextPrompt;
  };

  const startInNewConversation = (cleanPrompt, autoSendNew, fallbackLex) => {
    const newBtn = document.querySelector('[data-testid="new-conversation-button"]');
    if (!newBtn) {
      if (fallbackLex && fillPlainTextIntoLexical(fallbackLex, cleanPrompt, true)) {
        fallbackLex.__cdLastCardFill = cleanPrompt;
        flushAllPatchedEditors();
        try {
          fallbackLex.focus({ preventScroll: true });
        } catch {}
        return true;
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
        targetLex &&
        (targetLex !== fallbackLex ||
          !!document.querySelector('[data-testid="home-greeting"]') ||
          (tries >= 8 && readLexicalPlainText(targetLex) === ""));
      if (switched || (tries >= 26 && targetLex)) {
        if (fillPlainTextIntoLexical(targetLex, cleanPrompt, true)) {
          targetLex.__cdLastCardFill = cleanPrompt;
          flushAllPatchedEditors();
          try {
            targetLex.focus({ preventScroll: true });
          } catch {}
          if (autoSendNew) {
            const scope =
              (targetLex.closest && targetLex.closest(".surface-composer-card")) ||
              (targetLex.closest && targetLex.closest('[data-testid="conversation-view"]')) ||
              document;
            window.requestAnimationFrame(() => {
              if (scope.querySelector('[data-testid="send-button-loading"], [data-testid="send-button-pending"]')) return;
              const sendBtn = scope.querySelector('[data-testid="send-button"]:not([disabled])');
              if (sendBtn) sendBtn.click();
            });
          }
        }
        return;
      }
      if (tries < 28) window.requestAnimationFrame(pollNewLex);
    };
    window.requestAnimationFrame(pollNewLex);
    return true;
  };

  const syncStepPlans = (root) => {
    const scope = root && root.nodeType === 1 ? root : document;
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
      for (let i = 0; i < total; i++) {
        if ((items[i].getAttribute("data-status") || "") === "in_progress") activeCount++;
      }
      const runningVal = activeCount > 0 ? "1" : "0";
      if (plan.getAttribute("data-cd-sp-running") !== runningVal) {
        plan.setAttribute("data-cd-sp-running", runningVal);
      }
      for (let i = 0; i < total; i++) {
        const it = items[i];
        const st = it.getAttribute("data-status") || "";
        if (activeCount > 0 || st === "done" || st === "skipped" || st === "in_progress") {
          if (it.hasAttribute("data-cd-sp-cta")) it.removeAttribute("data-cd-sp-cta");
          if (it.hasAttribute("data-cd-sp-filled")) it.removeAttribute("data-cd-sp-filled");
        } else if (it.getAttribute("data-cd-sp-filled") !== "1" && it.getAttribute("data-cd-sp-cta") !== spCopy.cta) {
          it.setAttribute("data-cd-sp-cta", spCopy.cta);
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
    const candidates = [];
    if (plan) {
      const sibs = plan.querySelectorAll('[data-testid="step-plan-item"]');
      for (let i = 0; i < sibs.length; i++) {
        const sp = sibs[i].children && sibs[i].children.length > 1 ? sibs[i].children[1] : sibs[i].querySelector("span:nth-child(2)");
        const t = String((sp ? sp.textContent : "") || "").trim();
        if (t) candidates.push(spCopy.promptPrefix + t);
      }
    }
    const cleanPrompt = spCopy.promptPrefix + rawTitle;
    const finalText = computeClaudeSmartFillText(lexEl, cleanPrompt, candidates, true);
    if (fillPlainTextIntoLexical(lexEl, finalText, true)) {
      lexEl.__cdLastCardFill = cleanPrompt;
      flushAllPatchedEditors();
      try {
        lexEl.focus({ preventScroll: true });
      } catch {}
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
      if (ev.ctrlKey || ev.metaKey) {
        const scope =
          (lexEl.closest && lexEl.closest(".surface-composer-card")) ||
          (item.closest && item.closest('[data-testid="conversation-view"]')) ||
          document;
        window.requestAnimationFrame(() => {
          if (scope.querySelector('[data-testid="send-button-loading"], [data-testid="send-button-pending"]')) return;
          const sendBtn = scope.querySelector('[data-testid="send-button"]:not([disabled])');
          if (sendBtn) sendBtn.click();
        });
      }
    }
  };

  const onEmbedFillMessage = (ev) => {
    const data = ev && ev.data;
    if (!data || typeof data !== "object") return;
    if (data.type !== "cd-fill-composer" && data.type !== "suzhe-fill-composer") return;
    if (typeof data.text !== "string" || !/\S/.test(data.text) || data.text.length > 65536) return;
    const frameEl = resolveEmbedFrame(ev.source);
    if (!frameEl) return;
    const lexEl = resolveTargetLexicalForEmbed(frameEl);
    const cleanPrompt = String(data.text).replace(/\r\n/g, "\n").trim();
    if (data.mode === "new-conversation") {
      const okNew = startInNewConversation(cleanPrompt, data.autoSend === true, lexEl);
      if (okNew) {
        try {
          ev.source.postMessage(
            { type: "cd-fill-composer-ack", ok: true, mode: "new-conversation", id: data.id || "" },
            "*"
          );
        } catch {}
      }
      return;
    }
    if (!lexEl) return;
    const replaceExisting = data.replace !== false;
    const finalText = computeClaudeSmartFillText(lexEl, cleanPrompt, data.candidates, replaceExisting);
    const ok = fillPlainTextIntoLexical(lexEl, finalText, replaceExisting);
    if (ok) {
      lexEl.__cdLastCardFill = cleanPrompt;
      flushAllPatchedEditors();
      try {
        lexEl.focus({ preventScroll: true });
      } catch {}
      const wantSend = data.mode === "send";
      if (wantSend) {
        const scope =
          (lexEl.closest && lexEl.closest(".surface-composer-card")) ||
          (frameEl.closest && frameEl.closest('[data-testid="conversation-view"]')) ||
          document;
        window.requestAnimationFrame(() => {
          if (scope.querySelector('[data-testid="send-button-loading"], [data-testid="send-button-pending"]')) return;
          const sendBtn = scope.querySelector('[data-testid="send-button"]:not([disabled])');
          if (sendBtn) sendBtn.click();
        });
      }
      try {
        ev.source.postMessage(
          { type: "cd-fill-composer-ack", ok: true, mode: wantSend ? "send" : "prefill", id: data.id || "" },
          "*"
        );
      } catch {}
    }
  };

  const onPageHideFlush = () => flushAllPatchedEditors();
  document.addEventListener("paste", onComposerPasteCapture, true);
  document.addEventListener("keydown", onPasteDocKeyDownCapture, true);
  document.addEventListener("click", onPasteDocClickCapture, true);
  document.addEventListener("click", onTxtCardClick, false);
  document.addEventListener("click", onStepPlanItemClick, false);
  window.addEventListener("message", onEmbedFillMessage);
  window.addEventListener("pagehide", onPageHideFlush, { passive: true });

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

  const EXP_RAIL_SEL = '[data-testid="tool-group-collapsible"], [data-testid="thought-collapsible"], [data-testid="thinking-collapsible-trigger"], [data-testid="subagent-group-collapsible"], [data-testid="progress-updates-collapsible"]';
  const HOVER_CARD_TITLE_SEL = '[data-testid="sidebar-agent-hover-card-title"], [data-testid="coordinator-hover-card-title"], [data-testid="context-provider-hover-card-title"]';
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

  const tagSingleHoverTitle = (titleEl) => {
    if (!titleEl || titleEl.nodeType !== 1) return;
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
    const frames = scope.querySelectorAll('.agy-takeover-frame, [data-testid="interaction-takeover-card"], [data-testid="battle-winner-survey"]');
    for (let i = 0; i < frames.length; i++) {
      if (frames[i].getAttribute("data-cd-ask-frame") !== "1") frames[i].setAttribute("data-cd-ask-frame", "1");
    }
    if (
      scope !== document &&
      scope.matches &&
      scope.matches('.agy-takeover-frame, [data-testid="interaction-takeover-card"], [data-testid="battle-winner-survey"]') &&
      scope.getAttribute("data-cd-ask-frame") !== "1"
    ) {
      scope.setAttribute("data-cd-ask-frame", "1");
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
        if (surfaceEl.getAttribute("data-cd-ask-card") !== "1") surfaceEl.setAttribute("data-cd-ask-card", "1");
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
    for (let i = 0; i < writeIns.length; i++) {
      const lbl = writeIns[i].closest("label");
      if (lbl) {
        if (lbl.getAttribute("data-cd-ask-writein-row") !== "1") lbl.setAttribute("data-cd-ask-writein-row", "1");
        const wInp = lbl.querySelector("input");
        const wSel =
          !!(wInp && wInp.checked) ||
          lbl.classList.contains("bg-secondary") ||
          lbl.getAttribute("data-selected") === "true" ||
          lbl.getAttribute("aria-checked") === "true" ||
          lbl.getAttribute("data-state") === "checked";
        if (wSel) {
          if (lbl.getAttribute("data-cd-ask-sel") !== "1") lbl.setAttribute("data-cd-ask-sel", "1");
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
          !!(inp && inp.checked) ||
          list[j].classList.contains("bg-secondary") ||
          list[j].getAttribute("aria-checked") === "true" ||
          list[j].getAttribute("data-selected") === "true" ||
          list[j].getAttribute("data-state") === "checked";
        if (isSel) {
          if (list[j].getAttribute("data-cd-ask-sel") !== "1") list[j].setAttribute("data-cd-ask-sel", "1");
          if (itemHost.getAttribute("data-cd-ask-sel") !== "1") itemHost.setAttribute("data-cd-ask-sel", "1");
        } else {
          if (list[j].hasAttribute("data-cd-ask-sel")) list[j].removeAttribute("data-cd-ask-sel");
          if (itemHost.hasAttribute("data-cd-ask-sel")) itemHost.removeAttribute("data-cd-ask-sel");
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
  };

  const tagPortalCards = (root) => {
    const scope = root && root.nodeType === 1 ? root : document;
    if (scope.matches && scope.matches(HOVER_CARD_TITLE_SEL)) {
      tagSingleHoverTitle(scope);
    }
    if (scope.querySelectorAll) {
      const titles = scope.querySelectorAll(HOVER_CARD_TITLE_SEL);
      for (let i = 0; i < titles.length; i++) tagSingleHoverTitle(titles[i]);
    }
    tagAskQuestionCards(scope);
  };

  const onAskCardChange = (event) => {
    const tgt = event && event.target;
    if (!tgt || !tgt.closest) return;
    const card = tgt.closest('[data-cd-ask-card="1"], [data-cd-ask-frame="1"]');
    if (card) tagAskQuestionCards(card);
  };
  document.addEventListener("change", onAskCardChange, true);

  const getActiveSwitchView = () => {
    const views = document.querySelectorAll('[data-testid="conversation-view"]');
    if (views.length === 1) return views[0];
    for (let i = 0; i < views.length; i++) {
      if (!views[i].closest("[data-pane-unfocused]")) return views[i];
    }
    return views[0] || null;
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
    view._cdSwitchingUntil = 0;
    view._cdSwitchTargetCid = "";
    if (view.hasAttribute("data-cd-hydrating")) view.removeAttribute("data-cd-hydrating");
    if (view.hasAttribute("data-cd-switching")) view.removeAttribute("data-cd-switching");
  };

  const pinAndRevealSwitch = (view) => {
    if (!view || !view.isConnected) return;
    if (view._cdHydrateTimer) {
      window.clearTimeout(view._cdHydrateTimer);
      view._cdHydrateTimer = 0;
    }
    upgradeLargeUserMessages(view);
    const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
    if (vp && !view._cdNavDetached) {
      const maxTop = Math.max(0, vp.scrollHeight - vp.clientHeight);
      if (Math.abs(vp.scrollTop - maxTop) > 0.5) vp.scrollTop = maxTop;
      const content = vp.querySelector(":scope > .mx-auto > div");
      const meta = content ? contentState.get(content) : null;
      if (meta) {
        meta.h = content.offsetHeight;
        meta.atBottom = true;
        meta.enteredAt = performance.now();
      }
    }
    if (view.hasAttribute("data-cd-hydrating")) view.removeAttribute("data-cd-hydrating");
  };

  const armViewSwitch = (view, targetCid) => {
    if (!view) return;
    if (view._cdHydrateTimer) window.clearTimeout(view._cdHydrateTimer);
    if (view._cdSwitchEndTimer) window.clearTimeout(view._cdSwitchEndTimer);
    const now = performance.now();
    const normTarget = (targetCid || "").trim().toLowerCase();
    view._cdNavDetached = false;
    view._cdNavGuardUntil = 0;
    view._cdSwitchingUntil = now + 900;
    view._cdSwitchTargetCid = normTarget;
    if (view.getAttribute("data-cd-switching") !== "1") view.setAttribute("data-cd-switching", "1");
    const curCid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    const hasBody = !!view.querySelector('[data-quotable-root="true"] > .gap-y-3 > *, [data-testid="home-greeting"]');
    if ((!normTarget || curCid === normTarget) && hasBody) {
      pinAndRevealSwitch(view);
    } else {
      if (view.getAttribute("data-cd-hydrating") !== "1") view.setAttribute("data-cd-hydrating", "1");
      view._cdHydrateTimer = window.setTimeout(() => pinAndRevealSwitch(view), 820);
    }
    view._cdSwitchEndTimer = window.setTimeout(() => finishViewSwitch(view), 900);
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
    const views = document.querySelectorAll('[data-testid="conversation-view"][data-cd-switching="1"]');
    const now = performance.now();
    for (let i = 0; i < views.length; i++) {
      const view = views[i];
      if (view._cdNavDetached || now > (view._cdSwitchingUntil || 0)) {
        finishViewSwitch(view);
        continue;
      }
      const curCid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
      const target = view._cdSwitchTargetCid || "";
      const hasBody = !!view.querySelector('[data-quotable-root="true"] > .gap-y-3 > *, [data-testid="home-greeting"]');
      if ((!target || curCid === target) && hasBody) {
        pinAndRevealSwitch(view);
      }
    }
  };

  const markAsyncImages = (root) => {
    const scope = root && root.nodeType === 1 ? root : document;
    if (scope.tagName === "IMG") {
      if (scope.decoding !== "async") scope.decoding = "async";
      return;
    }
    if (!scope.querySelectorAll) return;
    const imgs = scope.querySelectorAll(
      scope === document ? '[data-testid="conversation-view"] img' : "img"
    );
    for (let i = 0; i < imgs.length; i++) {
      if (imgs[i].decoding !== "async") imgs[i].decoding = "async";
    }
  };

  _bus.tagPortalCards = tagPortalCards;
  _bus.markAsyncImages = markAsyncImages;
  _bus.beginCascadeSwitch = beginCascadeSwitch;
  _bus.checkSwitchProgress = checkSwitchProgress;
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
  _bus.syncStepPlans = syncStepPlans;
  _bus.evalEmbed = (el) => {
    if (el && !seenEmbeds.has(el)) evalEmbeds(el.parentElement || el);
  };

  const scan = () => {
    if (document.hidden) return;
    try {
      if (!compTaggedThisTurn) tagComposers();
      upgradeLargeUserMessages(document);
      syncStepPlans(document);
      document.querySelectorAll('[data-testid="conversation-view"]').forEach((view) => {
        syncViewAuxTags(view);
        const region = view.lastElementChild;
        const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
        const content = vp ? vp.querySelector(":scope > .mx-auto > div") : null;
        const cid = view.getAttribute("data-cascade-id") || "";
        let st = viewState.get(view);
        if (st && st.region === region && st.vp === vp && st.content === content) {
          if (st.cid !== cid) {
            const hadPrevCid = !!st.cid;
            st.cid = cid;
            view._cdNavDetached = false;
            view._cdNavGuardUntil = 0;
            if (hadPrevCid && !view.hasAttribute("data-cd-switching")) {
              armViewSwitch(view, cid);
            } else if (view.hasAttribute("data-cd-switching")) {
              checkSwitchProgress();
            }
            const meta = content ? contentState.get(content) : null;
            if (meta) {
              meta.enteredAt = performance.now();
              meta.h = content.offsetHeight;
              meta.atBottom = vp ? vp.scrollHeight - vp.scrollTop - vp.clientHeight <= 36 : true;
            }
          }
          vp && vp.querySelectorAll('[data-testid="agent-embed"]').forEach((embed) => {
            if (!seenEmbeds.has(embed)) evalEmbeds(embed.parentElement || vp);
          });
          return;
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
          const initAtBottom = !view._cdNavDetached && vp.scrollHeight - vp.scrollTop - vp.clientHeight <= 36;
          const meta = { vp, view, h: content.offsetHeight, enteredAt: performance.now(), atBottom: initAtBottom };
          contentState.set(content, meta);
          bindViewportTracker(vp, view, meta);
          contentObserver.observe(content);
        }
      });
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
      flushAllPatchedEditors();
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
  scan();
  tagPortalCards(document);
  markAsyncImages(document);
  queueMicrotask(scan);
  _bus.layoutKick = queueScan;
  _bus.tagComposers = tagComposers;
  _bus.cascadeHandlers.push(queueScan);
  _bus.langHandlers.push(syncTxtDocLabels);
  _bus.visHandlers.push(() => {
    if (document.hidden) flushAllPatchedEditors();
    else scan();
  });
  _bus.slowTicks.push(pruneViews);

  onClean(() => {
    document.removeEventListener("pointerdown", onNavPointerDownCapture, true);
    document.removeEventListener("click", onNavClickCapture, true);
    document.removeEventListener("keydown", onNavKeyDownCapture, true);
    document.removeEventListener("paste", onComposerPasteCapture, true);
    document.removeEventListener("keydown", onPasteDocKeyDownCapture, true);
    document.removeEventListener("click", onPasteDocClickCapture, true);
    document.removeEventListener("click", onTxtCardClick, false);
    document.removeEventListener("click", onStepPlanItemClick, false);
    document.removeEventListener("change", onAskCardChange, true);
    window.removeEventListener("message", onEmbedFillMessage);
    window.removeEventListener("pagehide", onPageHideFlush);
    closePastePreview();
    pastedDocsByScope.clear();
    for (const [, st] of patchedEditors) {
      restorePatchedUpd(st);
    }
    patchedEditors.clear();
    document.querySelectorAll(".cd-txt-doc-card, .cd-um-fold-btn, .cd-paste-doc-strip, .cd-paste-queue-send-btn, .cd-sp-head").forEach((el) => el.remove());
    document.querySelectorAll('[data-testid="step-plan-item"]').forEach((el) => {
      if (el._cdSpTimer) window.clearTimeout(el._cdSpTimer);
      el.removeAttribute("data-cd-sp-cta");
      el.removeAttribute("data-cd-sp-filled");
    });
    document.querySelectorAll('[data-testid="send-button"][data-cd-paste-ready="1"]').forEach((btn) => {
      btn.removeAttribute("data-cd-paste-ready");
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
      view.removeAttribute("data-cd-odd-w");
      delete view._cdAutoScrollDelta;
      delete view._cdAutoScrollAt;
      delete view._cdNavDetached;
      delete view._cdNavGuardUntil;
      delete view._cdSwitchingUntil;
      delete view._cdSwitchTargetCid;
      delete view._cdHydrateTimer;
      delete view._cdSwitchEndTimer;
    }
    viewState.clear();
    document.querySelectorAll("[data-cd-gutter]").forEach((el) => el.removeAttribute("data-cd-gutter"));
    ["data-cd-comp-shell","data-cd-has-toolbar","data-cd-comp-toolbar","data-cd-comp-card","data-cd-comp-editor","data-cd-comp-lex","data-cd-comp-att","data-cd-comp-flat","data-cd-comp-add","data-cd-comp-model","data-cd-comp-actions","data-cd-voice-slot","data-cd-comp-perm","data-cd-comp-ctx","data-cd-model-fallback","data-cd-tail-spacer","data-cd-exp-rail","data-cd-txt-host","data-cd-txt-collapsed","data-cd-um-host","data-cd-um-folded","data-cd-has-paste-docs","data-cd-hover-card","data-cd-hover-shell","data-cd-ask-frame","data-cd-ask-card","data-cd-ask-inner","data-cd-ask-kind","data-cd-ask-multi","data-cd-ask-head","data-cd-ask-head-wrap","data-cd-ask-body","data-cd-ask-list","data-cd-ask-opt-item","data-cd-ask-sel","data-cd-ask-bottom","data-cd-ask-writein-sel","data-cd-ask-writein-row","data-cd-ask-footer","data-cd-ask-primary","data-cd-switching","data-cd-hydrating"].forEach((a) => {
      document.querySelectorAll("[" + a + "]").forEach((el) => el.removeAttribute(a));
    });
  });
})();


