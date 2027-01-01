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

  const CHAR_CODE_FN_RE = /^\(?([A-Za-z0-9_$]+)\)?\s*=>\s*\1\.charCodeAt\(0\)$/;
  const charCodeFnCache = new WeakMap();
  const isCharCodeAt0Fn = (fn) => {
    const hit = charCodeFnCache.get(fn);
    if (hit !== undefined) return hit;
    let ok = false;
    try {
      ok = CHAR_CODE_FN_RE.test(Function.prototype.toString.call(fn).trim());
    } catch {}
    charCodeFnCache.set(fn, ok);
    return ok;
  };
  const origUint8From =
    typeof Uint8Array !== "undefined" && typeof Uint8Array.from === "function"
      ? typeof Uint8Array.from._cdOrigFrom === "function"
        ? Uint8Array.from._cdOrigFrom
        : Uint8Array.from
      : null;
  let patchedUint8From = null;
  if (origUint8From) {
    patchedUint8From = function (source, mapFn, thisArg) {
      if (
        this === Uint8Array &&
        typeof source === "string" &&
        source.length >= 4096 &&
        typeof mapFn === "function" &&
        thisArg === undefined &&
        isCharCodeAt0Fn(mapFn)
      ) {
        const n = source.length;
        const out = new Uint8Array(n);
        for (let i = 0; i < n; i++) {
          const c = source.charCodeAt(i);
          if ((c & 0xf800) === 0xd800) return origUint8From.call(this, source, mapFn, thisArg);
          out[i] = c;
        }
        return out;
      }
      return origUint8From.apply(this, arguments);
    };
    patchedUint8From._cdOrigFrom = origUint8From;
    try {
      Uint8Array.from = patchedUint8From;
    } catch {}
  }

  const UPLOAD_MAIN_B64_MAX = 5242880;
  const UPLOAD_THUMB_B64_MAX = 13650;
  const canvasCtxProto = typeof CanvasRenderingContext2D !== "undefined" ? CanvasRenderingContext2D.prototype : null;
  const canvasElProto = typeof HTMLCanvasElement !== "undefined" ? HTMLCanvasElement.prototype : null;
  const origCanvasDrawImage =
    canvasCtxProto && typeof canvasCtxProto.drawImage === "function"
      ? typeof canvasCtxProto.drawImage._cdOrigDraw === "function"
        ? canvasCtxProto.drawImage._cdOrigDraw
        : canvasCtxProto.drawImage
      : null;
  const origCanvasToDataURL =
    canvasElProto && typeof canvasElProto.toDataURL === "function"
      ? typeof canvasElProto.toDataURL._cdOrigToDataURL === "function"
        ? canvasElProto.toDataURL._cdOrigToDataURL
        : canvasElProto.toDataURL
      : null;
  const uploadCanvasMeta = new WeakMap();
  let patchedCanvasDrawImage = null;
  let patchedCanvasToDataURL = null;
  if (origCanvasDrawImage && origCanvasToDataURL) {
    patchedCanvasDrawImage = function (img) {
      const c = this && this.canvas;
      if (c && !c.isConnected) {
        if (
          img &&
          img.tagName === "IMG" &&
          typeof img.src === "string" &&
          img.src.startsWith("data:image/") &&
          c.width > 0 &&
          c.height > 0
        ) {
          const argLen = arguments.length;
          const dx = argLen >= 3 ? Number(arguments[1]) : 0;
          const dy = argLen >= 3 ? Number(arguments[2]) : 0;
          const dw = argLen >= 5 ? Number(arguments[3]) : c.width;
          const dh = argLen >= 5 ? Number(arguments[4]) : c.height;
          if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(dw - c.width) < 2 && Math.abs(dh - c.height) < 2) {
            uploadCanvasMeta.set(c, {
              src: img.src,
              nw: img.naturalWidth || 0,
              nh: img.naturalHeight || 0,
              w: c.width,
              h: c.height
            });
          } else {
            uploadCanvasMeta.delete(c);
          }
        } else {
          uploadCanvasMeta.delete(c);
        }
      }
      return origCanvasDrawImage.apply(this, arguments);
    };
    patchedCanvasDrawImage._cdOrigDraw = origCanvasDrawImage;
    patchedCanvasToDataURL = function (type, quality) {
      const meta = !this.isConnected ? uploadCanvasMeta.get(this) : null;
      if (meta && quality === undefined) {
        const t = String(type || "image/png").toLowerCase();
        const maxSide = Math.max(meta.w, meta.h);
        const origMax = Math.max(meta.nw, meta.nh);
        if (
          (t === "image/jpeg" || t === "image/webp") &&
          meta.w === meta.nw &&
          meta.h === meta.nh &&
          meta.src.length <= UPLOAD_MAIN_B64_MAX &&
          meta.src.slice(0, 24).toLowerCase().startsWith("data:" + t + ";base64,")
        ) {
          return meta.src;
        }
        if (maxSide === 320 && origMax > 320 && t !== "image/svg+xml") {
          let out = origCanvasToDataURL.call(this, "image/jpeg", 0.62);
          if (out.length > UPLOAD_THUMB_B64_MAX) out = origCanvasToDataURL.call(this, "image/jpeg", 0.4);
          if (out.length > UPLOAD_THUMB_B64_MAX) out = origCanvasToDataURL.call(this, "image/jpeg", 0.22);
          return out;
        }
        if (maxSide === 2000 && origMax > 2000) {
          if (t === "image/webp") {
            let out = origCanvasToDataURL.call(this, "image/jpeg", 0.9);
            if (out.length > UPLOAD_MAIN_B64_MAX) out = origCanvasToDataURL.call(this, "image/jpeg", 0.78);
            return out;
          }
          if (t === "image/png") {
            if (meta.src.length > UPLOAD_MAIN_B64_MAX) {
              let out = origCanvasToDataURL.call(this, "image/jpeg", 0.9);
              if (out.length > UPLOAD_MAIN_B64_MAX) out = origCanvasToDataURL.call(this, "image/jpeg", 0.78);
              return out;
            }
            const pngOut = origCanvasToDataURL.call(this, "image/png");
            if (pngOut.length > UPLOAD_MAIN_B64_MAX) {
              let out = origCanvasToDataURL.call(this, "image/jpeg", 0.88);
              if (out.length > UPLOAD_MAIN_B64_MAX) out = origCanvasToDataURL.call(this, "image/jpeg", 0.76);
              return out;
            }
            return pngOut;
          }
          if (t === "image/jpeg") {
            let out = origCanvasToDataURL.call(this, "image/jpeg");
            if (out.length > UPLOAD_MAIN_B64_MAX) out = origCanvasToDataURL.call(this, "image/jpeg", 0.78);
            return out;
          }
        }
      }
      return origCanvasToDataURL.apply(this, arguments);
    };
    patchedCanvasToDataURL._cdOrigToDataURL = origCanvasToDataURL;
    try {
      canvasCtxProto.drawImage = patchedCanvasDrawImage;
      canvasElProto.toDataURL = patchedCanvasToDataURL;
    } catch {}
  }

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

  const makeLexicalParagraphObj = (line) => ({
    children: line
      ? [
          {
            detail: 0,
            format: 0,
            mode: "normal",
            style: "",
            text: line,
            type: "text",
            version: 1
          }
        ]
      : [],
    direction: "ltr",
    format: "",
    indent: 0,
    textFormat: 0,
    textStyle: "paragraph",
    type: "paragraph",
    version: 1
  });

  const buildLexicalParagraphObjs = (rawText) => {
    const lines = String(rawText == null ? "" : rawText).replace(/\r\n?/g, "\n").split("\n");
    if (!lines.length) return [makeLexicalParagraphObj("")];
    const out = [];
    for (let i = 0; i < lines.length; i++) out.push(makeLexicalParagraphObj(lines[i]));
    return out;
  };

  const buildLexicalRootObj = (paragraphs) => ({
    root: {
      children: paragraphs && paragraphs.length ? paragraphs : [makeLexicalParagraphObj("")],
      direction: "ltr",
      format: "",
      indent: 0,
      type: "root",
      version: 1
    }
  });

  const hasSerializedContent = (rootChildren) => {
    if (!Array.isArray(rootChildren)) return false;
    for (let i = 0; i < rootChildren.length; i++) {
      const p = rootChildren[i];
      const ch = p && p.children;
      if (Array.isArray(ch) && ch.length > 0) {
        for (let j = 0; j < ch.length; j++) {
          const n = ch[j];
          if (!n) continue;
          if (n.type !== "text" || (typeof n.text === "string" && n.text.length > 0)) return true;
        }
      }
    }
    return false;
  };

  const applyTextViaLexicalState = (ed, textVal, mode) => {
    if (!ed || typeof ed.parseEditorState !== "function" || typeof ed.setEditorState !== "function") {
      return false;
    }
    try {
      const curSt = typeof ed.getEditorState === "function" ? ed.getEditorState() : ed._editorState;
      if (curSt && typeof curSt.isEmpty === "function" && curSt.isEmpty()) {
        const seed = ed.parseEditorState(JSON.stringify(buildLexicalRootObj([makeLexicalParagraphObj("")])));
        ed.setEditorState(seed);
      }
      const added = buildLexicalParagraphObjs(textVal);
      let nextObj = null;
      if (mode !== "replace") {
        const latestSt = typeof ed.getEditorState === "function" ? ed.getEditorState() : ed._editorState;
        const curJson = latestSt && typeof latestSt.toJSON === "function" ? latestSt.toJSON() : null;
        const curChildren = curJson && curJson.root && Array.isArray(curJson.root.children) ? curJson.root.children : null;
        if (curChildren && hasSerializedContent(curChildren)) {
          curJson.root.children = mode === "prepend" ? added.concat(curChildren) : curChildren.concat(added);
          nextObj = curJson;
        }
      }
      if (!nextObj) nextObj = buildLexicalRootObj(added);
      const parsed = ed.parseEditorState(JSON.stringify(nextObj));
      ed.setEditorState(parsed);
      return true;
    } catch {
      return false;
    }
  };

  const insertPlainTextIntoLexical = (lexEl, textToInsert, prepend) => {
    const ed = lexEl && lexEl.__lexicalEditor;
    if (applyTextViaLexicalState(ed, textToInsert, prepend ? "prepend" : "append")) {
      return true;
    }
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
      const sendBtnNow = card.querySelector('[data-testid="send-button"]');
      const isBusyNow = !!card.querySelector('[data-testid="send-button-loading"], [data-testid="send-button-pending"]');
      const rawLexTxt =
        lexEl && (!sendBtnNow || card.hasAttribute("data-cd-has-unrecognized-text") || sendBtnNow.getAttribute("data-cd-paste-ready") === "1")
          ? String(lexEl.textContent || "").replace(/\u200B/g, "").trim()
          : "";
      const needOrphanSend = !sendBtnNow && !isBusyNow && rawLexTxt.length > 0;
      if (needOrphanSend && actionsWrap) {
        if (card.getAttribute("data-cd-has-unrecognized-text") !== "1") {
          card.setAttribute("data-cd-has-unrecognized-text", "1");
        }
        const cancelBtn0 = actionsWrap.querySelector('[data-testid="input-cancel-button"], button[data-tooltip-id="input-send-button-cancel-tooltip"]');
        const voiceBtn0 = actionsWrap.querySelector('[data-testid="voice-start-button"]');
        const livePill0 = voiceBtn0 && voiceBtn0.closest ? voiceBtn0.closest('[data-testid="voice-live-pill"]') : null;
        const voiceAnchor0 = livePill0 || voiceBtn0;
        const voiceSlot0 =
          voiceAnchor0 && voiceAnchor0.parentElement && voiceAnchor0.parentElement !== actionsWrap && voiceAnchor0.parentElement.tagName === "SPAN"
            ? voiceAnchor0.parentElement
            : livePill0;
        if (voiceSlot0 && voiceSlot0.getAttribute("data-cd-voice-slot") !== "1") {
          voiceSlot0.setAttribute("data-cd-voice-slot", "1");
        }
        let qBtn0 = actionsWrap.querySelector(".cd-paste-queue-send-btn");
        const refNode0 = cancelBtn0 || voiceSlot0 || voiceBtn0;
        const hostBox0 = (refNode0 && refNode0.parentElement) || actionsWrap;
        if (!qBtn0) {
          qBtn0 = document.createElement("button");
          qBtn0.type = "button";
          qBtn0.className = "cd-paste-queue-send-btn";
          qBtn0.setAttribute("aria-label", "Send message");
          qBtn0.setAttribute("data-ag-plugin-ui", "1");
          qBtn0.setAttribute("data-cd-paste-qsend", "1");
          qBtn0.innerHTML = TXT_SVG_SEND;
        }
        if (cancelBtn0 && cancelBtn0.parentElement === hostBox0) {
          if (qBtn0.nextSibling !== cancelBtn0) hostBox0.insertBefore(qBtn0, cancelBtn0);
        } else if (qBtn0.parentElement !== hostBox0) {
          hostBox0.appendChild(qBtn0);
        }
        return;
      }
      if (card.hasAttribute("data-cd-has-unrecognized-text")) {
        card.removeAttribute("data-cd-has-unrecognized-text");
      }
      const qBtn = actionsWrap && actionsWrap.querySelector(".cd-paste-queue-send-btn");
      if (qBtn) qBtn.remove();
      const sendBtn = card.querySelector('[data-testid="send-button"][data-cd-paste-ready="1"]');
      if (sendBtn) {
        sendBtn.removeAttribute("data-cd-paste-ready");
        const editorEmpty = !rawLexTxt;
        const hasNativeAtt = !!card.querySelector('[data-testid="input-attachment"]');
        if (editorEmpty && !hasNativeAtt) sendBtn.disabled = true;
      }
      return;
    }

    if (card.hasAttribute("data-cd-has-unrecognized-text")) {
      card.removeAttribute("data-cd-has-unrecognized-text");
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
      const livePill = voiceBtn && voiceBtn.closest ? voiceBtn.closest('[data-testid="voice-live-pill"]') : null;
      const voiceAnchor = livePill || voiceBtn;
      const voiceSlot =
        voiceAnchor && voiceAnchor.parentElement && voiceAnchor.parentElement !== actionsWrap && voiceAnchor.parentElement.tagName === "SPAN"
          ? voiceAnchor.parentElement
          : livePill;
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
    if (_bus.markSendIntent) _bus.markSendIntent(card.closest('[data-testid="conversation-view"]'));
    pastedDocsByScope.delete(key);
    closePastePreview();
    syncPasteDocStrip(card, lexEl);
    card.setAttribute("data-cd-paste-committing", "1");
    if (card._cdCommitTimer) window.clearTimeout(card._cdCommitTimer);
    card._cdCommitTimer = window.setTimeout(() => {
      card._cdCommitTimer = 0;
      if (card.isConnected) card.removeAttribute("data-cd-paste-committing");
    }, 180);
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
    if (dt.types && Array.prototype.indexOf.call(dt.types, "text/plain") === -1) return;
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
      if (!card || !lexEl) return;
      const hasDocs = getScopeDocs(card).length > 0;
      const existingTxt = String(lexEl.textContent || "").replace(/\u200B/g, "").trim();
      if (!hasDocs && !existingTxt) return;
      if (_bus.markSendIntent) _bus.markSendIntent(card.closest('[data-testid="conversation-view"]'));
      if (hasDocs) {
        commitPastedDocsToEditor(card, lexEl);
      } else {
        fillPlainTextIntoLexical(lexEl, existingTxt, true);
        flushAllPatchedEditors();
      }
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

  const upgradeLargeUserMessages = (root, txtOnlyArg) => {
    const txtOnly = !!txtOnlyArg;
    const scope = root || document;
    const isSelfContent =
      scope.nodeType === 1 && scope.getAttribute && scope.getAttribute("data-testid") === "user-message-content";
    const inView =
      scope.nodeType === 1 &&
      ((scope.matches && scope.matches('[data-testid="conversation-view"]')) ||
        (scope.closest && !!scope.closest('[data-testid="conversation-view"]')));
    const nodes = isSelfContent
      ? [scope]
      : scope.querySelectorAll(
          inView ? '[data-testid="user-message-content"]' : '[data-testid="conversation-view"] [data-testid="user-message-content"]'
        );
    if (!nodes.length) return;
    const copy = getTxtCopy();
    const scopeW = txtOnly
      ? 0
      : (scope.nodeType === 1 && scope.offsetWidth) ||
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
      if (charLen > 0 && charLen < 96) {
        const mentions = contentEl.querySelectorAll(".context-scope-mention");
        const isSolePill = mentions.length === 1 && raw.trim() === (mentions[0].textContent || "").trim();
        if (isSolePill) {
          if (contentEl.getAttribute("data-cd-sole-pill") !== "1") contentEl.setAttribute("data-cd-sole-pill", "1");
        } else if (contentEl.hasAttribute("data-cd-sole-pill")) {
          contentEl.removeAttribute("data-cd-sole-pill");
        }
      } else if (contentEl.hasAttribute("data-cd-sole-pill")) {
        contentEl.removeAttribute("data-cd-sole-pill");
      }
      const lines = charLen > 80 || contentEl.firstElementChild ? countLinesFast(raw) : 1;
      const shouldUpgrade = charLen >= TXT_CHAR_THRESHOLD || lines >= TXT_LINE_THRESHOLD;
      if (!shouldUpgrade) {
        const mayOverflow = charLen >= 150 || lines >= 7;
        if (!mayOverflow) {
          clearUmFoldState(host);
          seenTxtContents.set(contentEl, { fc, lc, cnt, fLen, lLen, upgraded: false, folded: false, mayOverflow: false, w: 0 });
          continue;
        }
        if (txtOnly) continue;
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
