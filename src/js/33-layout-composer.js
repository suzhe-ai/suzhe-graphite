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
        if (ch === footer || ch.hasAttribute("data-ag-plugin-ui") || ch.hasAttribute("data-cd-comp-env")) continue;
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
        if (!addBtn && (ch.tagName === "BUTTON" || ch.getAttribute("data-testid") === "chat-composer-attach-wrapper" || (ch.querySelector && ch.querySelector('[data-testid="add-context-button"], [data-testid="chat-composer-attach"]')))) addBtn = ch;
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
      if (!actionsWrap) {
        for (let i = rightGrp.children.length - 1; i >= 0; i--) {
          const ch = rightGrp.children[i];
          if (
            ch.tagName === "DIV" &&
            ch.id !== "ag-live-metrics-pill" &&
            !ch.hasAttribute("data-testid") &&
            !ch.querySelector('[data-testid="permissions-selector-trigger"], [data-testid="context-usage-indicator"]')
          ) {
            actionsWrap = ch;
            break;
          }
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
      const permEl = shell.querySelector('[data-testid="permissions-selector-trigger"]');
      const hasPerm = !!permEl;
      const hasCtx = !!shell.querySelector('[data-testid="context-usage-indicator"]');
      const permVal = hasPerm ? "1" : "0";
      const ctxVal = hasCtx ? "1" : "0";
      if (card.getAttribute("data-cd-comp-perm") !== permVal) card.setAttribute("data-cd-comp-perm", permVal);
      if (card.getAttribute("data-cd-comp-ctx") !== ctxVal) card.setAttribute("data-cd-comp-ctx", ctxVal);
      if (permEl) {
        const permHint = (permEl.getAttribute("data-ag-orig-aria-label") || permEl.getAttribute("aria-label") || "") + " " + (permEl.textContent || "");
        const isTurbo = /\b(turbo|bypass|always\s*proceed|auto\s*approve)\b|极速|始终执行|自动批准/i.test(permHint);
        if (isTurbo) {
          if (permEl.getAttribute("data-cd-perm-turbo") !== "1") permEl.setAttribute("data-cd-perm-turbo", "1");
        } else if (permEl.hasAttribute("data-cd-perm-turbo")) {
          permEl.removeAttribute("data-cd-perm-turbo");
        }
      }
      const trig = modelWrap.getAttribute("data-testid") === "model-selector-trigger"
        ? modelWrap
        : modelWrap.querySelector('[data-testid="model-selector-trigger"]');
      syncModelIconFallback(trig);
      const lexEl = editorWrap.querySelector('[data-lexical-editor="true"]');
      if (lexEl) {
        patchLexicalComposer(lexEl);
        bindCardDraftEditTracker(lexEl);
      }
      syncPasteDocStrip(card, lexEl, actionsWrap, attWraps);
      syncComposerEnvBar(card);
    });
  };

  const ENV_LOCAL_LABELS = {
    en: "Local",
    "zh-CN": "本地",
    "zh-TW": "本機",
    ja: "ローカル",
    ko: "로컬"
  };

  const ENV_FOLDER_SVG =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/></svg>';

  const ENV_HOST_SVG =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M2 20h20"/></svg>';

  const readComposerWorkspaceMeta = (card) => {
    const view = card.closest && card.closest('[data-testid="conversation-view"]');
    const shell = card.parentElement;
    if (!view || document.body.getAttribute("data-cd-page") === "home" || (shell && shell.getAttribute("data-cd-has-toolbar") === "1")) return null;
    const pane = card.closest('[data-testid="overview-panel-host"]') || card.closest("[data-pane-id]") || document;
    const bar =
      pane.querySelector('[data-testid="pane-title-bar"]') ||
      document.querySelector("[data-main-content-header]");
    if (!bar) return null;
    const segs = bar.querySelectorAll('[data-testid="breadcrumb-segment"]');
    if (!segs || !segs.length) return null;
    const firstSeg = segs[0];
    if (segs.length < 2 && firstSeg.tagName !== "A") return null;
    const wsName = String(firstSeg.textContent || "").trim();
    if (!wsName) return null;
    const loc = _bus.getLocale ? _bus.getLocale() : "en";
    let hostLabel = ENV_LOCAL_LABELS[loc] || ENV_LOCAL_LABELS.en;
    const cards = document.querySelectorAll('[data-project-card="true"]');
    const wsLow = wsName.toLowerCase();
    for (let i = 0; i < cards.length; i++) {
      const txt = String(cards[i].textContent || "").replace(/\s+/g, " ").trim();
      const parts = txt.split("·");
      if (parts.length >= 2 && parts[0].trim().toLowerCase() === wsLow) {
        const sub = parts[1].trim();
        if (sub && !/^(this computer|local|本地|此电脑|本機|このコンピューター|이 컴퓨터)$/i.test(sub)) {
          hostLabel = sub;
        }
        break;
      }
    }
    return { wsName, hostLabel, segEl: firstSeg };
  };

  const ENV_MENU_COPY = {
    en: { reveal: "Show in Explorer", revealMac: "Reveal in Finder", revealLinux: "Show in File Manager", copy: "Copy path", copied: "Copied", open: "Open project" },
    "zh-CN": { reveal: "在资源管理器中显示", revealMac: "在访达中显示", revealLinux: "在文件管理器中显示", copy: "复制路径", copied: "已复制", open: "打开项目" },
    "zh-TW": { reveal: "在檔案總管中顯示", revealMac: "在 Finder 中顯示", revealLinux: "在檔案管理員中顯示", copy: "複製路徑", copied: "已複製", open: "開啟專案" },
    ja: { reveal: "エクスプローラーで表示", revealMac: "Finder で表示", revealLinux: "ファイルマネージャーで表示", copy: "パスをコピー", copied: "コピーしました", open: "プロジェクトを開く" },
    ko: { reveal: "탐색기에서 보기", revealMac: "Finder에서 보기", revealLinux: "파일 관리자에서 보기", copy: "경로 복사", copied: "복사됨", open: "프로젝트 열기" }
  };

  const ENV_MENU_ICONS = {
    reveal: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/><path d="M12 11v5M9.5 13.5 12 11l2.5 2.5"/></svg>',
    copy: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
    copied: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5 10 17l9-10"/></svg>',
    open: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/></svg>'
  };

  const readWorkspacePath = (wsName) => {
    const cards = document.querySelectorAll('[data-project-card="true"]');
    let cardEl = null;
    const targetLow = (wsName || "").toLowerCase();
    for (let i = 0; i < cards.length; i++) {
      const lbl = cards[i].getAttribute("data-project-label") || "";
      if (lbl === wsName || (targetLow && lbl.toLowerCase() === targetLow)) {
        cardEl = cards[i];
        break;
      }
    }
    if (!cardEl) return "";
    const fk = Object.keys(cardEl).find((k) => k.startsWith("__reactFiber"));
    let fib = fk ? cardEl[fk] : null;
    for (let n = 0; fib && n < 10; n++, fib = fib.return) {
      const p = fib.memoizedProps;
      const proj = p && p.project && (p.project.project || p.project);
      const res = proj && proj.projectResources && proj.projectResources.resources;
      if (!res || !res.length) continue;
      for (let i = 0; i < res.length; i++) {
        const v = res[i] && res[i].type && res[i].type.value;
        if (typeof v !== "string" || !v.startsWith("file://")) continue;
        let path = "";
        try {
          path = decodeURIComponent(v.replace(/^file:\/\/\/?/, ""));
        } catch (e) {
          path = "";
        }
        if (!path) continue;
        if (/^[a-zA-Z]:/.test(path)) return path.charAt(0).toUpperCase() + path.slice(1).replace(/\//g, "\\");
        return "/" + path.replace(/^\/+/, "");
      }
    }
    return "";
  };

  let envMenu = null;

  const closeEnvMenu = (instant) => {
    const m = envMenu;
    if (!m) return;
    envMenu = null;
    document.removeEventListener("pointerdown", m._cdOutside, true);
    document.removeEventListener("keydown", m._cdKey, true);
    window.removeEventListener("resize", m._cdDismiss);
    window.removeEventListener("blur", m._cdDismiss);
    if (m._cdAnchor) m._cdAnchor.setAttribute("aria-expanded", "false");
    if (m._cdCopyTimer) clearTimeout(m._cdCopyTimer);
    if (instant) {
      m.remove();
      return;
    }
    m.setAttribute("data-cd-closing", "1");
    setTimeout(() => m.remove(), 120);
  };

  const openEnvMenu = (anchor, card) => {
    if (envMenu) {
      const same = envMenu._cdAnchor === anchor;
      closeEnvMenu(false);
      if (same) return;
    }
    const meta = readComposerWorkspaceMeta(card);
    if (!meta) return;
    const loc = _bus.getLocale ? _bus.getLocale() : "en";
    const copy = ENV_MENU_COPY[loc] || ENV_MENU_COPY.en;
    const osTag = document.documentElement.getAttribute("data-cd-os") || "";
    const revealLabel = osTag === "mac" ? copy.revealMac : osTag === "linux" ? copy.revealLinux : copy.reveal;
    const path = readWorkspacePath(meta.wsName);
    const en = window.electronNative;
    const menu = document.createElement("div");
    menu.className = "cd-env-menu";
    menu.setAttribute("role", "menu");
    menu.setAttribute("data-ag-plugin-ui", "1");
    menu.setAttribute("data-ag-no-i18n", "1");
    const items = [];
    const addItem = (key, enabled, run, labelOverride) => {
      const it = document.createElement("div");
      it.className = "cd-env-menu-item";
      it.setAttribute("role", "menuitem");
      it.setAttribute("tabindex", "-1");
      if (!enabled) it.setAttribute("aria-disabled", "true");
      it.innerHTML = `<span class="cd-env-menu-ico">${ENV_MENU_ICONS[key]}</span><span class="cd-env-menu-txt"></span>`;
      it.querySelector(".cd-env-menu-txt").textContent = labelOverride || copy[key];
      it.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (!enabled) return;
        run(it);
      });
      it.addEventListener("pointermove", () => {
        if (document.activeElement !== it) it.focus({ preventScroll: true });
      });
      menu.appendChild(it);
      items.push(it);
    };
    addItem(
      "reveal",
      !!(path && en && typeof en.revealInFilePicker === "function"),
      () => {
        closeEnvMenu(false);
        try {
          const r = en.revealInFilePicker(path);
          if (r && typeof r.catch === "function") r.catch(() => {});
        } catch (e) {}
      },
      revealLabel
    );
    addItem("copy", !!(path && navigator.clipboard), (it) => {
      navigator.clipboard.writeText(path).then(() => {
        if (envMenu !== menu) return;
        it.querySelector(".cd-env-menu-ico").innerHTML = ENV_MENU_ICONS.copied;
        it.querySelector(".cd-env-menu-txt").textContent = copy.copied;
        it.setAttribute("data-cd-done", "1");
        menu._cdCopyTimer = setTimeout(() => {
          if (envMenu === menu) closeEnvMenu(false);
        }, 700);
      }, () => {});
    });
    const sep = document.createElement("div");
    sep.className = "cd-env-menu-sep";
    sep.setAttribute("role", "separator");
    menu.appendChild(sep);
    addItem("open", true, () => {
      closeEnvMenu(true);
      const cur = readComposerWorkspaceMeta(card);
      if (cur && cur.segEl && typeof cur.segEl.click === "function") cur.segEl.click();
    });
    if (path) menu.setAttribute("title", path);
    document.body.appendChild(menu);
    const ar = anchor.getBoundingClientRect();
    const mr = menu.getBoundingClientRect();
    let left = Math.max(8, Math.min(ar.left - 4, window.innerWidth - mr.width - 8));
    let top = ar.top - mr.height - 6;
    let side = "top";
    if (top < 8) {
      top = ar.bottom + 6;
      side = "bottom";
    }
    menu.style.left = left + "px";
    menu.style.top = top + "px";
    menu.setAttribute("data-side", side);
    anchor.setAttribute("aria-expanded", "true");
    menu._cdAnchor = anchor;
    menu._cdOutside = (ev) => {
      if (menu.contains(ev.target) || anchor.contains(ev.target)) return;
      closeEnvMenu(false);
    };
    menu._cdKey = (ev) => {
      const live = items.filter((x) => x.getAttribute("aria-disabled") !== "true");
      const idx = live.indexOf(document.activeElement);
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        closeEnvMenu(false);
        anchor.focus({ preventScroll: true });
      } else if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        ev.preventDefault();
        ev.stopPropagation();
        if (!live.length) return;
        const next = ev.key === "ArrowDown" ? (idx + 1) % live.length : (idx - 1 + live.length) % live.length;
        live[next].focus({ preventScroll: true });
      } else if ((ev.key === "Enter" || ev.key === " ") && idx >= 0) {
        ev.preventDefault();
        ev.stopPropagation();
        live[idx].click();
      }
    };
    menu._cdDismiss = () => closeEnvMenu(true);
    document.addEventListener("pointerdown", menu._cdOutside, true);
    document.addEventListener("keydown", menu._cdKey, true);
    window.addEventListener("resize", menu._cdDismiss);
    window.addEventListener("blur", menu._cdDismiss);
    envMenu = menu;
  };

  onClean(() => closeEnvMenu(true));

  const syncComposerEnvBar = (card) => {
    let bar = card.querySelector(':scope > [data-cd-comp-env="1"]');
    const shell0 = card.parentElement;
    if (bar) {
      if (document.body.getAttribute("data-cd-page") === "home" || (shell0 && shell0.getAttribute("data-cd-has-toolbar") === "1")) {
        bar.remove();
        return;
      }
      const pane0 = card.closest('[data-testid="overview-panel-host"]') || card.closest("[data-pane-id]") || document;
      const bar0 = pane0.querySelector('[data-testid="pane-title-bar"]') || document.querySelector("[data-main-content-header]");
      const seg0 = bar0 && bar0.querySelector('[data-testid="breadcrumb-segment"]');
      const ws0 = seg0 ? String(seg0.textContent || "").trim() : "";
      const loc0 = _bus.getLocale ? _bus.getLocale() : "en";
      if (ws0 && bar._cdFastKey === ws0 + "|" + loc0) return;
    }
    const meta = readComposerWorkspaceMeta(card);
    if (!meta) {
      if (bar) bar.remove();
      return;
    }
    const loc1 = _bus.getLocale ? _bus.getLocale() : "en";
    const key = `${meta.wsName}|${meta.hostLabel}`;
    if (!bar) {
      bar = document.createElement("div");
      bar.className = "cd-comp-env-bar";
      bar.setAttribute("data-cd-comp-env", "1");
      bar.setAttribute("data-ag-no-i18n", "1");
      const wsBtn = document.createElement("button");
      wsBtn.type = "button";
      wsBtn.className = "cd-comp-env-btn cd-comp-env-ws";
      wsBtn.setAttribute("aria-haspopup", "menu");
      wsBtn.setAttribute("aria-expanded", "false");
      wsBtn.innerHTML = `${ENV_FOLDER_SVG}<span class="cd-comp-env-txt"></span>`;
      wsBtn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        openEnvMenu(wsBtn, card);
      });
      const hostItem = document.createElement("span");
      hostItem.className = "cd-comp-env-item cd-comp-env-host";
      hostItem.innerHTML = `${ENV_HOST_SVG}<span class="cd-comp-env-txt"></span>`;
      bar.appendChild(wsBtn);
      bar.appendChild(hostItem);
      card.appendChild(bar);
    }
    bar._cdFastKey = meta.wsName + "|" + loc1;
    if (bar._cdEnvKey !== key) {
      bar._cdEnvKey = key;
      const wsSpan = bar.querySelector(".cd-comp-env-ws .cd-comp-env-txt");
      const wsBtn = bar.querySelector(".cd-comp-env-ws");
      const hostSpan = bar.querySelector(".cd-comp-env-host .cd-comp-env-txt");
      if (wsSpan) wsSpan.textContent = meta.wsName;
      if (wsBtn) wsBtn.setAttribute("title", meta.wsName);
      if (hostSpan) hostSpan.textContent = meta.hostLabel;
    }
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

    const isStaleDraftTrackerFn = (fn) => {
      if (typeof fn !== "function" || fn._cdLexDraftGen === _bus.gen) return false;
      try {
        return Function.prototype.toString.call(fn).includes("scheduleUserComposerMutation");
      } catch {
        return false;
      }
    };

    const wrapFn = (fn) => {
      if (typeof fn !== "function") return fn;
      if (wrapToOrig.has(fn)) return fn;
      const baseFn = typeof fn._cdOrigFn === "function" ? fn._cdOrigFn : fn;
      if (origToWrap.has(baseFn)) return origToWrap.get(baseFn);
      let src = "";
      try {
        src = Function.prototype.toString.call(baseFn);
      } catch {
        return baseFn;
      }
      let wrapped = baseFn;
      if (src.includes("input-draft-sync")) {
        let timer = 0;
        let pendingArg = null;
        let prevLen = 0;
        const flush = () => {
          if (!timer) return;
          window.clearTimeout(timer);
          timer = 0;
          const a = pendingArg;
          pendingArg = null;
          if (a) {
            try {
              baseFn(a);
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
          const shrank = len < prevLen;
          prevLen = len;
          if (shrank || len < 2400) return baseFn(arg);
          pendingArg = arg;
          timer = window.setTimeout(flush, 700);
        };
      } else if (src.includes("history-merge")) {
        wrapped = (arg) => {
          if (isSelOnlyUpdate(arg) && (state.lexEl.textContent || "").length >= 400) return;
          return baseFn(arg);
        };
      } else if (src.includes("wBd(") || SIMPLE_REC_RE.test(src)) {
        let timer = 0;
        let pendingArg = null;
        let prevLen = 0;
        const flushRec = () => {
          if (!timer) return;
          window.clearTimeout(timer);
          timer = 0;
          const a = pendingArg;
          pendingArg = null;
          if (a) {
            try {
              baseFn(a);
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
          const shrank = len < prevLen;
          prevLen = len;
          const isAudioSync = !!(arg && arg.tags && typeof arg.tags.has === "function" && arg.tags.has("audio-streaming-sync"));
          if (shrank || len < 600 || isAudioSync || el.querySelector('[data-lexical-decorator="true"]')) return baseFn(arg);
          pendingArg = arg;
          timer = window.setTimeout(flushRec, 600);
        };
      }
      if (wrapped !== baseFn) {
        wrapped._cdOrigFn = baseFn;
        wrapped._cdWrapGen = _bus.gen;
        origToWrap.set(baseFn, wrapped);
        wrapToOrig.set(wrapped, baseFn);
      }
      return wrapped;
    };

    if (isMap) {
      const entries = Array.from(upd.entries());
      upd.clear();
      for (let i = 0; i < entries.length; i++) {
        if (isStaleDraftTrackerFn(entries[i][0])) continue;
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
        if (isStaleDraftTrackerFn(current[i])) continue;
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
    state.onFocusOut = () => {
      if (_bus.gen !== window.__cdPatchGen) return;
      flushAll();
    };
    state.onInputSync = () => {
      if (_bus.gen !== window.__cdPatchGen) return;
      const card = state.lexEl && state.lexEl.closest && state.lexEl.closest(".surface-composer-card");
      if (
        card &&
        (card.getAttribute("data-cd-has-paste-docs") === "1" ||
          card.getAttribute("data-cd-has-unrecognized-text") === "1" ||
          !card.querySelector('[data-testid="send-button"]'))
      ) {
        requestAnimationFrame(() => {
          if (_bus.gen !== window.__cdPatchGen) return;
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
