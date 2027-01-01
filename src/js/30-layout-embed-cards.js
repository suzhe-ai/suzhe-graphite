(function initLayoutFixes() {
  const viewState = new Map();
  const seenEmbeds = new WeakSet();
  const executedEmbedPrompts = new Set();
  const LEDGER_STORAGE_KEY = "graphite.handledEmbedActions.v2";
  const LEGACY_LEDGER_KEY = "graphite.handledEmbedActions.v1";
  const LEDGER_MAX_ITEMS = 400;
  const handledLedgerSet = new Set();
  const handledLedgerList = [];
  const composerCardSlotsByCid = new Map();
  const cardComposerDraftsByCid = new Map();
  const draftTrackerCleanups = [];
  const HAS_MOVE_BEFORE = typeof Element !== "undefined" && typeof Element.prototype.moveBefore === "function";
  const TAIL_POOL_MAX = 16;
  const tailPoolBySig = new Map();
  const tailPoolByCid = new Map();
  const seenTailSigs = new Set();
  let tailParkHost = null;
  let nextEmbedSlotSeq = 1;

  const movePreserveNode = (parent, node) => {
    if (!parent || !node) return;
    if (HAS_MOVE_BEFORE && node.isConnected && parent.isConnected && node.ownerDocument === parent.ownerDocument) {
      try {
        parent.moveBefore(node, null);
        return;
      } catch {}
    }
    parent.appendChild(node);
  };

  const getTailParkHost = (widthPx) => {
    if (tailParkHost && tailParkHost.isConnected) {
      if (widthPx >= 240 && widthPx <= 1600) {
        tailParkHost.style.width = Math.round(widthPx) + "px";
      }
      return tailParkHost;
    }
    if (!document.body) return null;
    const host = document.createElement("div");
    host.id = "cd-tail-embed-park";
    host.setAttribute("data-ag-plugin-ui", "1");
    host.setAttribute("data-ag-no-i18n", "1");
    host.setAttribute("aria-hidden", "true");
    const w = widthPx >= 240 && widthPx <= 1600 ? Math.round(widthPx) : 728;
    host.style.cssText =
      "position:fixed;left:-10000px;top:0;width:" +
      w +
      "px;visibility:hidden;pointer-events:none;opacity:0;z-index:-1;contain:style;";
    document.body.appendChild(host);
    tailParkHost = host;
    return host;
  };

  const evictPooledTail = (sig, cid, node) => {
    if (sig) {
      const rec = tailPoolBySig.get(sig);
      if (rec && (!node || rec.tailEmbed === node)) {
        tailPoolBySig.delete(sig);
        if (rec.cid && tailPoolByCid.get(rec.cid) === rec) tailPoolByCid.delete(rec.cid);
        if (rec.tailEmbed && rec.tailEmbed.parentElement === tailParkHost) rec.tailEmbed.remove();
      }
    }
    if (cid) {
      const cRec = tailPoolByCid.get(cid);
      if (cRec && (!node || cRec.tailEmbed === node)) {
        tailPoolByCid.delete(cid);
        if (cRec.sig && tailPoolBySig.get(cRec.sig) === cRec) tailPoolBySig.delete(cRec.sig);
        if (cRec.tailEmbed && cRec.tailEmbed.parentElement === tailParkHost) cRec.tailEmbed.remove();
      }
    }
    if (node) {
      for (const [k, rec] of tailPoolBySig) {
        if (rec.tailEmbed === node) {
          tailPoolBySig.delete(k);
          if (rec.cid && tailPoolByCid.get(rec.cid) === rec) tailPoolByCid.delete(rec.cid);
        }
      }
    }
  };

  const pruneTailPool = () => {
    while (tailPoolBySig.size > TAIL_POOL_MAX) {
      const firstKey = tailPoolBySig.keys().next().value;
      if (firstKey === undefined) break;
      const old = tailPoolBySig.get(firstKey);
      tailPoolBySig.delete(firstKey);
      if (old && old.cid && tailPoolByCid.get(old.cid) === old) tailPoolByCid.delete(old.cid);
      if (old && old.tailEmbed && old.tailEmbed.parentElement === tailParkHost) {
        old.tailEmbed.remove();
      }
    }
  };

  const takePooledTailBySig = (sig, themeMode) => {
    if (!HAS_MOVE_BEFORE || !sig || !tailParkHost) return null;
    const rec = tailPoolBySig.get(sig);
    if (!rec) return null;
    const te = rec.tailEmbed;
    if (
      !te ||
      !te.isConnected ||
      te.parentElement !== tailParkHost ||
      te.getAttribute("data-cd-embed-ready") !== "1" ||
      te.getAttribute("data-cd-embed-hidden") === "1" ||
      hasHandledKey(sig)
    ) {
      if (!te || !te.isConnected || te.getAttribute("data-cd-embed-hidden") === "1" || hasHandledKey(sig)) {
        evictPooledTail(sig, rec.cid, te);
      }
      return null;
    }
    if (themeMode && rec.themeMode && rec.themeMode !== themeMode) {
      evictPooledTail(sig, rec.cid, te);
      return null;
    }
    if (te._cdParkRestoreTimer) {
      window.clearTimeout(te._cdParkRestoreTimer);
      te._cdParkRestoreTimer = 0;
    }
    rec.at = performance.now();
    tailPoolBySig.delete(sig);
    tailPoolBySig.set(sig, rec);
    return rec;
  };

  const takePooledTailByCid = (cid, themeMode) => {
    if (!HAS_MOVE_BEFORE || !cid || cid === "global" || !tailParkHost) return null;
    const rec = tailPoolByCid.get(cid);
    if (!rec) return null;
    return takePooledTailBySig(rec.sig, themeMode);
  };

  const parkTailEmbeds = (scopeView) => {
    if (!HAS_MOVE_BEFORE) return;
    const view =
      (scopeView && scopeView.nodeType === 1 ? scopeView : null) ||
      document.querySelector('[data-testid="conversation-view"]:not([data-pane-unfocused])') ||
      document.querySelector('[data-testid="conversation-view"]');
    if (!view || !view.isConnected) return;
    const tails = view.querySelectorAll('.cd-turn-tail-embed[data-cd-embed-ready="1"]:not([data-cd-embed-hidden="1"])');
    if (!tails.length) return;
    const cid = getCascadeScopeId(view);
    const themeMode = getEmbedThemeMode();
    for (let i = 0; i < tails.length; i++) {
      const te = tails[i];
      const sig = te._cdEmbedSig || "";
      if (!sig || hasHandledKey(sig) || !te.isConnected) continue;
      const slot = te.parentElement;
      if (!slot || !slot.classList || !slot.classList.contains("cd-turn-tail-slot")) continue;
      const rect = te.getBoundingClientRect();
      const h = Math.max(24, Math.ceil(te._cdMeasuredH || rect.height || 0));
      const host = getTailParkHost(rect.width || slot.getBoundingClientRect().width || 728);
      if (!host) continue;
      const isLatest = !!(te.closest && te.closest('[data-turn-content="latest"]'));
      const ownerResp = te.closest && te.closest('[data-testid="agent-response"]');
      const respMd = ownerResp && ownerResp.querySelector("[data-markdown-root]");
      const respHead = respMd ? String(respMd.textContent || "").replace(/\s+/g, " ").trim().slice(0, 48) : "";
      if (te._cdEnterTimer) {
        window.clearTimeout(te._cdEnterTimer);
        te._cdEnterTimer = 0;
      }
      if (te.hasAttribute("data-cd-tail-fade")) te.removeAttribute("data-cd-tail-fade");
      if (te.hasAttribute("data-cd-tail-enter")) te.removeAttribute("data-cd-tail-enter");
      if (te.hasAttribute("data-cd-embed-holding")) te.removeAttribute("data-cd-embed-holding");
      te._cdTailEntered = 1;
      seenTailSigs.add(sig);
      slot.style.setProperty("--cd-room-h", h + "px");
      slot.setAttribute("data-cd-room-hold", "1");
      movePreserveNode(host, te);
      const prevRec = tailPoolBySig.get(sig);
      if (prevRec && prevRec.tailEmbed !== te && prevRec.tailEmbed && prevRec.tailEmbed.parentElement === host) {
        prevRec.tailEmbed.remove();
      }
      const rec = {
        tailEmbed: te,
        sig,
        cid: isLatest && cid && cid !== "global" ? cid : "",
        respHead,
        themeMode,
        height: h,
        at: performance.now()
      };
      tailPoolBySig.delete(sig);
      tailPoolBySig.set(sig, rec);
      if (rec.cid) tailPoolByCid.set(rec.cid, rec);
      if (te._cdParkRestoreTimer) window.clearTimeout(te._cdParkRestoreTimer);
      te._cdParkRestoreTimer = window.setTimeout(() => {
        te._cdParkRestoreTimer = 0;
        if (
          te.isConnected &&
          te.parentElement === tailParkHost &&
          slot.isConnected &&
          view.isConnected &&
          getCascadeScopeId(view) === cid &&
          !view.hasAttribute("data-cd-switching") &&
          !slot.querySelector('.cd-turn-tail-embed:not([data-cd-embed-hidden="1"])')
        ) {
          movePreserveNode(slot, te);
          clearSlotRoomHold(slot);
          syncTailSlotState(slot);
        }
      }, 220);
      pruneTailPool();
    }
  };
  _bus.parkTailEmbeds = parkTailEmbeds;

  try {
    if (window.localStorage) window.localStorage.removeItem(LEGACY_LEDGER_KEY);
  } catch {}

  const fnv1aHex = (str) => {
    const s = String(str == null ? "" : str);
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return "h" + (h >>> 0).toString(16).padStart(8, "0");
  };

  try {
    const savedRaw = window.localStorage && window.localStorage.getItem(LEDGER_STORAGE_KEY);
    if (savedRaw) {
      const parsed = JSON.parse(savedRaw);
      if (Array.isArray(parsed)) {
        for (let i = 0; i < parsed.length && handledLedgerList.length < LEDGER_MAX_ITEMS; i++) {
          const item = parsed[i];
          if (typeof item === "string" && /^h[0-9a-f]{8}$/.test(item) && !handledLedgerSet.has(item)) {
            handledLedgerSet.add(item);
            handledLedgerList.push(item);
          }
        }
      }
    }
  } catch {}

  const recordHandledKey = (rawKey) => {
    const hash = /^h[0-9a-f]{8}$/.test(rawKey) ? rawKey : fnv1aHex(rawKey);
    if (handledLedgerSet.has(hash)) return hash;
    handledLedgerSet.add(hash);
    handledLedgerList.push(hash);
    while (handledLedgerList.length > LEDGER_MAX_ITEMS) {
      const oldest = handledLedgerList.shift();
      if (oldest) handledLedgerSet.delete(oldest);
    }
    try {
      if (window.localStorage) {
        window.localStorage.setItem(LEDGER_STORAGE_KEY, JSON.stringify(handledLedgerList));
      }
    } catch {}
    return hash;
  };

  const hasHandledKey = (rawKey) => {
    const hash = /^h[0-9a-f]{8}$/.test(rawKey) ? rawKey : fnv1aHex(rawKey);
    return handledLedgerSet.has(hash);
  };

  const getCascadeScopeId = (el) => {
    const view =
      el && el.getAttribute && el.getAttribute("data-testid") === "conversation-view"
        ? el
        : el && el.closest && el.closest('[data-testid="conversation-view"]');
    return (view && (view.getAttribute("data-cascade-id") || "").trim()) || "global";
  };

  const extractBodySignatureSource = (rawInput) => {
    const clean = stripInjectedEmbedPatches(rawInput);
    if (!clean) return "";
    const bIdx = clean.indexOf("<body");
    const sub = bIdx !== -1 ? clean.slice(bIdx) : clean;
    return sub.replace(/\s+/g, " ").trim();
  };

  const getEmbedSigHash = (cid, rawInput) => {
    const bodySrc = extractBodySignatureSource(rawInput);
    if (!bodySrc) return "";
    return fnv1aHex(cid + "|emb|" + bodySrc.length + "|" + bodySrc.slice(0, 2400));
  };

  const normPromptPrefix = (s) =>
    String(s == null ? "" : s)
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 72);

  const getEmbedThemeMode = () => {
    const rootMode = document.documentElement && document.documentElement.getAttribute("data-ag-theme-mode");
    if (rootMode === "light") return "light";
    if (rootMode === "dark") return "dark";
    if (document.body) {
      if (document.body.getAttribute("data-agy-theme") === "light") return "light";
      if (!document.body.classList.contains("dark") && document.documentElement && !document.documentElement.classList.contains("dark")) {
        return "light";
      }
    }
    return "dark";
  };

  const stripInjectedEmbedPatches = (raw) => {
    if (!raw) return "";
    let s = raw;
    const stStart = s.indexOf('<style id="cd-embed-align-v1"');
    if (stStart !== -1) {
      const stEnd = s.indexOf("</style>", stStart);
      if (stEnd !== -1) s = s.slice(0, stStart) + s.slice(stEnd + 8);
    }
    const scStart = s.indexOf('<script id="cd-embed-lifecycle-v1">');
    if (scStart !== -1) {
      const scEnd = s.indexOf("<" + "/script>", scStart);
      if (scEnd !== -1) s = s.slice(0, scStart) + s.slice(scEnd + 9);
    }
    const psStart = s.indexOf('<style id="cd-embed-scheme-v1"');
    if (psStart !== -1) {
      const psEnd = s.indexOf("</style>", psStart);
      if (psEnd !== -1) s = s.slice(0, psStart) + s.slice(psEnd + 8);
    }
    const prStart = s.indexOf('<script id="cd-embed-resize-v1">');
    if (prStart !== -1) {
      const prEnd = s.indexOf("<" + "/script>", prStart);
      if (prEnd !== -1) s = s.slice(0, prStart) + s.slice(prEnd + 9);
    }
    return s.replace(/https:\/\/fonts\.googleapis\.com\/css2\?[^"'\s)]+/g, "data:text/css,");
  };

  const stripMarkupNoiseForCardDetect = (rawInput) => {
    const raw = stripInjectedEmbedPatches(rawInput);
    if (!raw) return "";
    return raw
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ");
  };

  const EMBED_CONTROL_TYPES = new Set([
    "RESIZE",
    "cd-embed-size",
    "cd-embed-ping-size",
    "cd-embed-visibility",
    "cd-embed-preclick",
    "cd-embed-row-handled",
    "cd-embed-sync-state",
    "cd-fill-composer-ack"
  ]);
  const EMBED_ACTION_MSG_RE =
    /\b(?:cd|suzhe|ag|graphite)[-_](?:fill[-_]?composer|turn[-_]?action|embed[-_]?action|card[-_]?action|task[-_]?action|next[-_]?step|send[-_]?prompt|action|send|prefill|exec)\b/i;
  const EMBED_ACTION_TYPE_RE =
    /^(?:cd|suzhe|ag|graphite)[-_](?:fill|turn|embed|card|task|chip|next|prompt|send|prefill|exec|action)/i;
  const knownEmbedFramesByWin = new WeakMap();

  const SRC_DOC_DESC =
    typeof HTMLIFrameElement !== "undefined"
      ? window.__cdNativeSrcdocDesc ||
        (window.__cdNativeSrcdocDesc = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, "srcdoc"))
      : null;

  let interceptEmbedSrcdocSet = null;

  const unwrapSrcdocValue = (val) => {
    if (typeof val === "string") return val;
    if (val && typeof val === "object") {
      const tt = window.trustedTypes;
      if (tt && typeof tt.isHTML === "function") {
        try {
          if (tt.isHTML(val)) return String(val);
        } catch {}
      }
      if (val.constructor && val.constructor.name === "TrustedHTML") {
        try {
          return String(val);
        } catch {}
      }
    }
    return null;
  };

  const writeNativeSrcdoc = (frame, nextVal, origVal) => {
    if (!SRC_DOC_DESC || typeof SRC_DOC_DESC.set !== "function") return;
    try {
      SRC_DOC_DESC.set.call(frame, nextVal);
    } catch {
      if (origVal !== undefined && origVal !== nextVal) {
        try {
          SRC_DOC_DESC.set.call(frame, origVal);
        } catch {}
      }
    }
  };

  const installProtoSrcdocHook = () => {
    if (typeof HTMLIFrameElement === "undefined" || !SRC_DOC_DESC || typeof SRC_DOC_DESC.get !== "function" || typeof SRC_DOC_DESC.set !== "function") {
      return;
    }
    try {
      Object.defineProperty(HTMLIFrameElement.prototype, "srcdoc", {
        configurable: true,
        enumerable: true,
        get() {
          return SRC_DOC_DESC.get.call(this);
        },
        set(val) {
          const rawStr = unwrapSrcdocValue(val);
          if (rawStr !== null && typeof interceptEmbedSrcdocSet === "function") {
            const res = interceptEmbedSrcdocSet(this, rawStr);
            if (res && res.skip) return;
            writeNativeSrcdoc(this, res && res.val !== rawStr ? res.val : val, val);
            return;
          }
          SRC_DOC_DESC.set.call(this, val);
        }
      });
      window.__cdProtoSrcdocHookGen = _bus.gen;
    } catch {}
  };
  installProtoSrcdocHook();

  const installEmbedSrcdocGuard = (frame) => {
    if (!frame || frame.nodeType !== 1 || frame._cdSrcdocGuardGen === _bus.gen) return;
    if (!SRC_DOC_DESC || typeof SRC_DOC_DESC.get !== "function" || typeof SRC_DOC_DESC.set !== "function") return;
    const minRev = Number(EMBED_ALIGN_REV) || 0;
    try {
      Object.defineProperty(frame, "srcdoc", {
        configurable: true,
        enumerable: true,
        get() {
          return SRC_DOC_DESC.get.call(this);
        },
        set(val) {
          const rawStr = unwrapSrcdocValue(val);
          if (rawStr !== null) {
            const m = /data-cd-align-rev="(\d+)"/.exec(rawStr);
            if (m && Number(m[1]) < minRev) return;
            if (typeof interceptEmbedSrcdocSet === "function") {
              const res = interceptEmbedSrcdocSet(this, rawStr);
              if (res && res.skip) return;
              writeNativeSrcdoc(this, res && res.val !== rawStr ? res.val : val, val);
              return;
            }
          }
          SRC_DOC_DESC.set.call(this, val);
        }
      });
      frame._cdSrcdocGuardGen = _bus.gen;
    } catch {}
  };

  const registerEmbedFrame = (frame, origEmbed) => {
    if (!frame || frame.nodeType !== 1) return;
    installEmbedSrcdocGuard(frame);
    const view =
      (origEmbed && origEmbed.closest && origEmbed.closest('[data-testid="conversation-view"]')) ||
      (frame.closest && frame.closest('[data-testid="conversation-view"]')) ||
      null;
    if (view) frame._cdHostView = view;
    if (origEmbed) frame._cdOrigEmbed = origEmbed;
    try {
      if (frame.contentWindow) {
        knownEmbedFramesByWin.set(frame.contentWindow, frame);
      }
    } catch {}
  };

  const isDecisionOrPatrolCardHtml = (rawInput) => {
    const clean = stripMarkupNoiseForCardDetect(rawInput);
    if (!clean) return false;
    if (
      clean.indexOf("data-turn-next") !== -1 ||
      clean.indexOf("data-turn-box") !== -1 ||
      clean.indexOf("next-step-chip") !== -1 ||
      clean.indexOf("data-proposed-task-state") !== -1 ||
      clean.indexOf("suggested-card") !== -1
    ) {
      return false;
    }
    return (
      /\bclass\s*=\s*["'][^"']*\b(?:opt-btn|opts|status-pill|custom-row|quick-all)\b/i.test(clean) ||
      (/\bclass\s*=\s*["'][^"']*\bopt\b/i.test(clean) && /\b(?:data-text|data-opt)\s*=/i.test(clean)) ||
      /\bdata-opt\s*=/i.test(clean) ||
      clean.indexOf("\u5355\u51fb\u586b\u5165") !== -1 ||
      clean.indexOf("\u76f4\u586b\u5bf9\u8bdd\u6846") !== -1 ||
      clean.indexOf("Click to fill") !== -1
    );
  };

  const hasProposedTasksHtml = (rawInput) => {
    const clean = stripMarkupNoiseForCardDetect(rawInput);
    if (!clean || isDecisionOrPatrolCardHtml(rawInput)) return false;
    if (
      clean.indexOf("data-proposed-task-state") !== -1 ||
      clean.indexOf("suggested-card") !== -1 ||
      clean.indexOf('id="cardB"') !== -1 ||
      clean.indexOf("id='cardB'") !== -1 ||
      clean.indexOf('id="startAllBtn"') !== -1 ||
      clean.indexOf("id='startAllBtn'") !== -1 ||
      clean.indexOf('id="launchAll"') !== -1 ||
      clean.indexOf("id='launchAll'") !== -1 ||
      clean.indexOf("sc-start-all") !== -1 ||
      clean.indexOf('data-act="start-all"') !== -1
    ) {
      return true;
    }
    return (
      /\b\d+\s*(?:\u9879\u5efa\u8bae\u4efb\u52a1|suggested\s+tasks?)\b/i.test(clean) &&
      /(?:\u5168\u90e8\u542f\u52a8|\u5728\u6b64\u6267\u884c|Start\s+all|Do\s+it\s+here)/i.test(clean)
    );
  };

  const hasTurnWrapUpHtml = (rawInput) => {
    const clean = stripMarkupNoiseForCardDetect(rawInput);
    if (!clean || isDecisionOrPatrolCardHtml(rawInput) || hasProposedTasksHtml(rawInput)) return false;
    if (
      clean.indexOf("data-turn-next") !== -1 ||
      clean.indexOf("data-turn-box") !== -1 ||
      clean.indexOf("next-step-chip") !== -1 ||
      clean.indexOf("data-chip-prompt") !== -1 ||
      clean.indexOf("turn-box") !== -1 ||
      clean.indexOf("wrapup-card") !== -1 ||
      clean.indexOf('id="cardC"') !== -1 ||
      clean.indexOf("id='cardC'") !== -1 ||
      /\bclass\s*=\s*["'][^"']*\b(?:chip-primary|chip-pri)\b/i.test(clean)
    ) {
      return true;
    }
    const raw = stripInjectedEmbedPatches(rawInput);
    if (EMBED_ACTION_MSG_RE.test(raw) || raw.indexOf("cd-embed-visibility") !== -1) {
      if (
        /<kbd\b/i.test(clean) &&
        (clean.indexOf("Ctrl") !== -1 ||
          clean.indexOf("Cmd") !== -1 ||
          clean.indexOf("\u2318") !== -1 ||
          clean.indexOf("\u21b5") !== -1 ||
          clean.indexOf("&crarr;") !== -1 ||
          clean.indexOf("Enter") !== -1)
      ) {
        return true;
      }
    }
    return false;
  };

  const isTurnWrapUpOnlyHtml = (raw) => hasTurnWrapUpHtml(raw) && !hasProposedTasksHtml(raw);

  const isInteractiveActionCardHtml = (rawInput) => {
    const raw = stripInjectedEmbedPatches(rawInput);
    if (!raw) return false;
    return (
      EMBED_ACTION_MSG_RE.test(raw) ||
      raw.indexOf("cd-embed-visibility") !== -1 ||
      raw.indexOf("cd-embed-row-handled") !== -1 ||
      hasTurnWrapUpHtml(raw) ||
      hasProposedTasksHtml(raw)
    );
  };

  const extractCardIdentityTokens = (rawInput) => {
    const src = extractBodySignatureSource(rawInput);
    if (!src) return [];
    const textOnly = src
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ");
    const tokens = [];
    const addTok = (t) => {
      const low = String(t || "").trim().toLowerCase();
      if (low && tokens.indexOf(low) === -1) tokens.push(low);
    };
    const handleWithIdRe = /@([a-zA-Z0-9_]{3,32})\s*\((?:id\s*:\s*)?\d{5,}/gi;
    let m;
    while ((m = handleWithIdRe.exec(textOnly)) !== null) {
      addTok("@" + m[1]);
    }
    const numIdRe = /\b\d{7,15}\b/g;
    while ((m = numIdRe.exec(textOnly)) !== null) {
      addTok(m[0]);
    }
    const orderCodeRe = /\b[A-Z]{1,6}-[A-Z0-9]{3,20}(?:-[A-Z0-9]{2,12})?\b/g;
    while ((m = orderCodeRe.exec(textOnly)) !== null) {
      addTok(m[0]);
    }
    return tokens;
  };

  const getCanonicalEmbedRaw = (origEmbed) => {
    if (!origEmbed || origEmbed.nodeType !== 1) return "";
    const origFrame =
      origEmbed.querySelector &&
      origEmbed.querySelector('iframe[data-testid="agent-embed-iframe"], iframe[data-testid="artifact-dynamic-ui-iframe"], iframe');
    let liveRaw = "";
    try {
      liveRaw = (origFrame && (origFrame.srcdoc || origFrame.getAttribute("srcdoc"))) || "";
    } catch {}
    if (!liveRaw) return (origEmbed._cdRawCache && origEmbed._cdRawCache.clean) || "";
    if (origEmbed._cdRawCache && origEmbed._cdRawCache.rawKey === liveRaw) {
      return origEmbed._cdRawCache.clean;
    }
    const clean = stripInjectedEmbedPatches(liveRaw);
    const sb = origFrame && origFrame.getAttribute("sandbox");
    if (sb) origEmbed._cdOrigSandbox = sb;
    origEmbed._cdRawCache = { rawKey: liveRaw, clean };
    return clean;
  };

  const shouldDockCardToTurnTail = (origEmbed, rawHtml) => {
    if (!origEmbed || !rawHtml) return false;
    const agentResp = origEmbed.closest && origEmbed.closest('[data-testid="agent-response"]');
    if (!agentResp) return false;
    if (isDecisionOrPatrolCardHtml(rawHtml)) return false;
    return isTurnWrapUpOnlyHtml(rawHtml) || hasProposedTasksHtml(rawHtml);
  };

  const detectPrecedingProse = (agentResp, origEmbed) => {
    if (!agentResp || !origEmbed) return false;
    const roots = agentResp.querySelectorAll("[data-markdown-root]");
    let charCount = 0;
    for (let r = 0; r < roots.length; r++) {
      const root = roots[r];
      if (origEmbed.compareDocumentPosition(root) & 4 && !root.contains(origEmbed)) continue;
      const kids = root.children;
      for (let i = 0; i < kids.length; i++) {
        const ch = kids[i];
        if (!ch || ch === origEmbed) continue;
        const tg = ch.tagName;
        if (tg === "STYLE" || tg === "SCRIPT" || ch.getAttribute("data-testid") === "agent-embed") continue;
        if (origEmbed.compareDocumentPosition(ch) & 4 && !ch.contains(origEmbed)) continue;
        if (ch.contains(origEmbed)) {
          const clone = ch.cloneNode(true);
          clone.querySelectorAll('[data-testid="agent-embed"], style, script').forEach((n) => n.remove());
          charCount += (clone.textContent || "").trim().length;
        } else {
          if (tg === "PRE" || tg === "TABLE" || tg === "UL" || tg === "OL" || tg === "BLOCKQUOTE" || ch.querySelector("img, pre, table")) {
            return true;
          }
          charCount += (ch.textContent || "").trim().length;
        }
        if (charCount >= 6) return true;
      }
    }
    return charCount >= 6;
  };

  const hideEmptyEmbedWrapper = (embed) => {
    const p = embed && embed.parentElement;
    if (
      p &&
      (p.tagName === "P" || p.tagName === "DIV") &&
      !p.hasAttribute("data-testid") &&
      !p.hasAttribute("data-markdown-root") &&
      !p.hasAttribute("data-markdown-block-index") &&
      !p.hasAttribute("data-index") &&
      p.children.length === 1 &&
      (p.textContent || "").trim() === ""
    ) {
      p.setAttribute("data-cd-embed-wrap-hidden", "1");
    }
  };

  const syncTailSlotState = (slot) => {
    if (!slot || !slot.isConnected) return;
    const agentResp = slot.parentElement;
    if (agentResp && slot.nextElementSibling) {
      agentResp.appendChild(slot);
    }
    const tc = agentResp && agentResp.querySelector(':scope > [data-testid="turn-cards-container"]');
    if (tc && tc.children.length > 0) {
      if (slot.getAttribute("data-cd-after-cards") !== "1") slot.setAttribute("data-cd-after-cards", "1");
    } else if (slot.hasAttribute("data-cd-after-cards")) {
      slot.removeAttribute("data-cd-after-cards");
    }
    const visTail = slot.querySelector('.cd-turn-tail-embed:not([data-cd-embed-hidden="1"])');
    if (!visTail) {
      if (slot.getAttribute("data-cd-slot-hidden") !== "1") slot.setAttribute("data-cd-slot-hidden", "1");
    } else if (slot.hasAttribute("data-cd-slot-hidden")) {
      slot.removeAttribute("data-cd-slot-hidden");
    }
  };

  const ensureDockedTailEmbed = (origEmbed, embedSig) => {
    const agentResp = origEmbed && origEmbed.closest && origEmbed.closest('[data-testid="agent-response"]');
    if (!agentResp) return null;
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
    if (origEmbed.getAttribute("data-cd-embed-docked") !== "1") {
      origEmbed.setAttribute("data-cd-embed-docked", "1");
    }
    hideEmptyEmbedWrapper(origEmbed);
    const fromVirt = !!(origEmbed.closest && origEmbed.closest("[data-markdown-virtualized]"));
    let tailEmbed = origEmbed._cdTailEmbed;
    if ((!tailEmbed || !tailEmbed.isConnected || tailEmbed.parentElement !== slot) && embedSig) {
      const existing = slot.querySelectorAll(":scope > .cd-turn-tail-embed");
      for (let i = 0; i < existing.length; i++) {
        if (existing[i]._cdEmbedSig === embedSig && existing[i].getAttribute("data-cd-embed-hidden") !== "1") {
          tailEmbed = existing[i];
          delete tailEmbed._cdPreAttachedCid;
          delete tailEmbed._cdPreAttachedAt;
          tailEmbed._cdOrigEmbed = origEmbed;
          origEmbed._cdTailEmbed = tailEmbed;
          const exf = tailEmbed.querySelector("iframe");
          if (exf) {
            exf._cdOrigEmbed = origEmbed;
            registerEmbedFrame(exf, origEmbed);
          }
          break;
        }
      }
    }
    if ((!tailEmbed || !tailEmbed.isConnected || tailEmbed.parentElement !== slot) && embedSig) {
      const pooled = takePooledTailBySig(embedSig, getEmbedThemeMode());
      if (pooled && pooled.tailEmbed) {
        if (tailEmbed && tailEmbed !== pooled.tailEmbed && tailEmbed.isConnected) tailEmbed.remove();
        tailEmbed = pooled.tailEmbed;
        delete tailEmbed._cdPreAttachedCid;
        delete tailEmbed._cdPreAttachedAt;
        if (tailEmbed._cdEnterTimer) {
          window.clearTimeout(tailEmbed._cdEnterTimer);
          tailEmbed._cdEnterTimer = 0;
        }
        if (tailEmbed.hasAttribute("data-cd-tail-fade")) tailEmbed.removeAttribute("data-cd-tail-fade");
        if (tailEmbed.hasAttribute("data-cd-tail-enter")) tailEmbed.removeAttribute("data-cd-tail-enter");
        if (tailEmbed.hasAttribute("data-cd-embed-holding")) tailEmbed.removeAttribute("data-cd-embed-holding");
        tailEmbed._cdTailEntered = 1;
        seenTailSigs.add(embedSig);
        tailEmbed._cdOrigEmbed = origEmbed;
        origEmbed._cdTailEmbed = tailEmbed;
        movePreserveNode(slot, tailEmbed);
        clearSlotRoomHold(slot);
        const pf = tailEmbed.querySelector("iframe");
        if (pf) {
          pf._cdOrigEmbed = origEmbed;
          registerEmbedFrame(pf, origEmbed);
          pingFrameForSize(pf, tailEmbed);
        }
      }
    }
    if (!tailEmbed || !tailEmbed.isConnected || tailEmbed.parentElement !== slot) {
      if (tailEmbed && tailEmbed.isConnected) tailEmbed.remove();
      tailEmbed = document.createElement("div");
      tailEmbed.className = "cd-turn-tail-embed";
      tailEmbed.setAttribute("data-cd-tail-embed", "1");
      tailEmbed.setAttribute("data-ag-plugin-ui", "1");
      tailEmbed.setAttribute("data-ag-no-i18n", "1");
      const tailFrame = document.createElement("iframe");
      tailFrame.className = "cd-turn-tail-iframe";
      tailFrame.setAttribute(
        "sandbox",
        origEmbed._cdOrigSandbox || "allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox"
      );
      tailFrame.style.cssText = "width:100%;border:0;display:block;background:transparent;height:0px;min-height:0px;";
      tailEmbed.appendChild(tailFrame);
      tailEmbed._cdOrigEmbed = origEmbed;
      tailFrame._cdOrigEmbed = origEmbed;
      origEmbed._cdTailEmbed = tailEmbed;
      slot.appendChild(tailEmbed);
      registerEmbedFrame(tailFrame, origEmbed);
    } else {
      const tf = tailEmbed.querySelector("iframe");
      if (tf) registerEmbedFrame(tf, origEmbed);
    }
    if (fromVirt) tailEmbed._cdFromVirt = true;
    if (embedSig) tailEmbed._cdEmbedSig = embedSig;
    syncTailSlotState(slot);
    return { slot, tailEmbed, frame: tailEmbed.querySelector("iframe") };
  };

  const setEmbedHidden = (embed, hidden) => {
    const isTailEl = !!(embed && embed.nodeType === 1 && embed.classList && embed.classList.contains("cd-turn-tail-embed"));
    const orig = (embed && embed._cdOrigEmbed) || (isTailEl ? null : embed);
    const tail = (orig && orig._cdTailEmbed) || (isTailEl ? embed : null);
    if (!orig && !tail) return;
    if (hidden) {
      const hiddenCid = getCascadeScopeId(tail || orig);
      if (tail && tail._cdEmbedSig) {
        evictPooledTail(tail._cdEmbedSig, hiddenCid, tail);
      } else if (tail) {
        evictPooledTail("", hiddenCid, tail);
      }
      if (orig && orig.nodeType === 1) {
        if (orig.getAttribute("data-cd-embed-hidden") !== "1") {
          orig.setAttribute("data-cd-embed-hidden", "1");
        }
        if (orig.hasAttribute("data-cd-embed-holding")) orig.removeAttribute("data-cd-embed-holding");
        if (hiddenCid && orig.closest && orig.closest('[data-turn-content="latest"]')) {
          if (tailHeightByCid.delete(hiddenCid)) saveEmbedHeightCache();
        }
        hideEmptyEmbedWrapper(orig);
      } else if (tail && hiddenCid && tail.closest && tail.closest('[data-turn-content="latest"]')) {
        if (tailHeightByCid.delete(hiddenCid)) saveEmbedHeightCache();
      }
      if (tail) {
        if (tail._cdParkRestoreTimer) {
          window.clearTimeout(tail._cdParkRestoreTimer);
          tail._cdParkRestoreTimer = 0;
        }
        if (tail.hasAttribute("data-cd-embed-holding")) tail.removeAttribute("data-cd-embed-holding");
        if (tail.getAttribute("data-cd-embed-hidden") !== "1") {
          tail.setAttribute("data-cd-embed-hidden", "1");
        }
        const tf = tail.querySelector("iframe");
        if (tf) {
          if (orig) registerEmbedFrame(tf, orig);
          tf.style.height = "0px";
        }
        const par = tail.parentElement;
        if (par) syncTailSlotState(par);
        if (tail._cdRemoveTimer) window.clearTimeout(tail._cdRemoveTimer);
        tail._cdRemoveTimer = window.setTimeout(() => {
          tail._cdRemoveTimer = 0;
          if (tail.getAttribute("data-cd-embed-hidden") === "1") {
            const p = tail.parentElement;
            tail.remove();
            if (orig && orig._cdTailEmbed === tail) delete orig._cdTailEmbed;
            if (p) syncTailSlotState(p);
          }
        }, 380);
      }
    } else {
      if (orig && orig.nodeType === 1) {
        if (orig.hasAttribute("data-cd-embed-hidden")) orig.removeAttribute("data-cd-embed-hidden");
        if (orig.getAttribute("data-cd-embed-docked") !== "1") {
          const p = orig.parentElement;
          if (p && p.hasAttribute("data-cd-embed-wrap-hidden")) p.removeAttribute("data-cd-embed-wrap-hidden");
        } else {
          hideEmptyEmbedWrapper(orig);
        }
      }
      if (tail) {
        if (tail._cdRemoveTimer) {
          window.clearTimeout(tail._cdRemoveTimer);
          tail._cdRemoveTimer = 0;
        }
        if (tail.hasAttribute("data-cd-embed-hidden")) tail.removeAttribute("data-cd-embed-hidden");
        if (tail.parentElement) syncTailSlotState(tail.parentElement);
      }
    }
  };

  const getFollowingUserTurns = (view, embed) => {
    if (!view || !embed) return [];
    let steps = view.querySelectorAll('[data-testid="user-input-step"], [data-testid="user-message"]');
    if (!steps.length) {
      steps = view.querySelectorAll('[data-testid="user-message-bubble"], [data-testid="user-message-content"]');
    }
    const out = [];
    for (let i = 0; i < steps.length; i++) {
      if (embed.compareDocumentPosition(steps[i]) & 4) {
        out.push(steps[i]);
      }
    }
    return out;
  };

  const collectFollowingUserPrefixes = (view, embed, followingTurns) => {
    const out = Array.from(executedEmbedPrompts);
    const turns = followingTurns || getFollowingUserTurns(view, embed);
    for (let i = 0; i < turns.length; i++) {
      const rawTxt = String(turns[i].textContent || "");
      const blocks = rawTxt.split(/\n\s*\n/);
      for (let b = 0; b < blocks.length; b++) {
        const pref = normPromptPrefix(blocks[b]);
        if (pref && out.indexOf(pref) === -1) out.push(pref);
      }
      const wholePref = normPromptPrefix(rawTxt);
      if (wholePref && out.indexOf(wholePref) === -1) out.push(wholePref);
    }
    return out;
  };

  const EMBED_ALIGN_REV = "19";
  const EMBED_SCHEME_REV = "5";

  const findSafeCloseHeadIndex = (html) => {
    if (!html) return -1;
    const lower = html.toLowerCase();
    let pos = 0;
    let best = -1;
    while (pos < lower.length) {
      const scOpen = lower.indexOf("<script", pos);
      const hdClose = lower.indexOf("</head>", pos);
      if (hdClose === -1) break;
      if (scOpen !== -1 && scOpen < hdClose) {
        const scClose = lower.indexOf("</script>", scOpen + 7);
        if (scClose === -1) break;
        pos = scClose + 9;
        continue;
      }
      best = hdClose;
      pos = hdClose + 7;
    }
    return best;
  };

  const buildEmbedAlignStyle = (themeMode) =>
    '<style id="cd-embed-align-v1" data-cd-align-rev="' +
    EMBED_ALIGN_REV +
    '" data-cd-embed-theme="' +
    themeMode +
    '">' +
    (typeof window.__suzheGraphiteFontCss === "string" ? window.__suzheGraphiteFontCss : "") +
    ":root,html,body{" +
    "color-scheme:" +
    (themeMode === "light" ? "light" : "dark") +
    "!important;" +
    "}" +
    ":root{" +
    "--cd-tw-ring:rgba(255,255,255,0.10);" +
    "--cd-tw-pri:rgba(255,255,255,0.93);" +
    "--cd-tw-sec:rgba(255,255,255,0.57);" +
    "--cd-tw-ghost-hv:rgba(255,255,255,0.075);" +
    "--cd-tw-chip-pri:#EFEFEF;" +
    "--cd-tw-chip-pri-hv:#D7D7D7;" +
    "--cd-tw-on-pri:#191919;" +
    "--cd-tw-chip-sec:rgba(255,255,255,0.10);" +
    "--cd-tw-chip-sec-hv:rgba(255,255,255,0.16);" +
    "--cd-tw-kbd-line:rgba(25,25,25,0.22);" +
    "--cd-dc-border:rgba(255,255,255,0.10);" +
    "--cd-dc-border-hv:rgba(255,255,255,0.20);" +
    "--cd-dc-bg:rgba(255,255,255,0.025);" +
    "--cd-dc-bg-sel:rgba(255,255,255,0.14);" +
    "--cd-dc-badge:rgba(255,255,255,0.10);" +
    "--cd-dc-ph:rgba(255,255,255,0.38);" +
    "}" +
    'html[data-cd-theme="dark"],html.dark,html[data-cd-theme="dark"] body{' +
    "color-scheme:dark!important;" +
    "}" +
    'html[data-cd-theme="light"],html.light,html.is-light,html[data-cd-theme="light"] body{' +
    "color-scheme:light!important;" +
    "--cd-tw-ring:rgba(0,0,0,0.10);" +
    "--cd-tw-pri:rgba(0,0,0,0.90);" +
    "--cd-tw-sec:rgba(0,0,0,0.60);" +
    "--cd-tw-ghost-hv:rgba(0,0,0,0.05);" +
    "--cd-tw-chip-pri:#191919;" +
    "--cd-tw-chip-pri-hv:#3C3C3C;" +
    "--cd-tw-on-pri:#FFFFFF;" +
    "--cd-tw-chip-sec:rgba(0,0,0,0.055);" +
    "--cd-tw-chip-sec-hv:rgba(0,0,0,0.09);" +
    "--cd-tw-kbd-line:rgba(255,255,255,0.26);" +
    "--cd-dc-border:rgba(0,0,0,0.10);" +
    "--cd-dc-border-hv:rgba(0,0,0,0.22);" +
    "--cd-dc-bg:rgba(0,0,0,0.02);" +
    "--cd-dc-bg-sel:rgba(0,0,0,0.08);" +
    "--cd-dc-badge:rgba(0,0,0,0.07);" +
    "--cd-dc-ph:rgba(0,0,0,0.42);" +
    "}" +
    "html{margin:0!important;padding:0!important;width:100%!important;max-width:100%!important;height:auto!important;min-height:0!important;background:transparent!important;background-color:transparent!important;box-sizing:border-box!important;overflow-x:hidden!important;scrollbar-width:none!important;}" +
    "html::-webkit-scrollbar,body::-webkit-scrollbar{display:none!important;width:0!important;height:0!important;}" +
    '@font-face{font-family:"GraphiteCircled";font-style:normal;font-weight:100 900;src:local("PingFang SC"),local("Noto Sans SC"),local("Microsoft YaHei UI"),local("Microsoft YaHei"),local("Hiragino Sans"),local("Apple SD Gothic Neo");unicode-range:U+2460-24FF,U+2776-2793,U+3220-32FF;}' +
    'body{margin:0!important;padding:0!important;width:100%!important;max-width:100%!important;height:auto!important;min-height:0!important;background:transparent!important;background-color:transparent!important;box-sizing:border-box!important;overflow-x:hidden!important;scrollbar-width:none!important;font-family:"GraphiteCircled","Inter",-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Noto Sans SC",ui-sans-serif,system-ui,"Segoe UI",Roboto,Helvetica,Arial,"PingFang TC","Hiragino Sans","Apple SD Gothic Neo",sans-serif!important;-webkit-font-smoothing:antialiased!important;font-synthesis:none!important;}' +
    'html[data-cd-theme="dark"] body{font-variation-settings:"wght" 360!important;}' +
    'html[data-cd-theme="dark"] [data-cd-turn-chip="1"][data-cd-turn-primary="1"]{font-variation-settings:"wght" 460!important;}' +
    "body>div,body>section,body>main,body>div>div:only-child{width:100%!important;max-width:100%!important;margin-left:0!important;margin-right:0!important;box-sizing:border-box!important;}" +
    ".stack{padding:0!important;width:100%!important;max-width:100%!important;}" +
    '.suggested-card,.wrapup-card,.turn-box,.tasks-card,.task-card,.card,#cardB,#cardC,.stack>div,[data-turn-box],[data-turn-next],[data-cd-turn-wrapup="1"],[class*="max-w-"]{width:100%!important;max-width:100%!important;margin-left:0!important;margin-right:0!important;box-sizing:border-box!important;}' +
    '[data-cd-dismissed="1"]{display:none!important;height:0!important;margin:0!important;padding:0!important;}' +
    '[data-cd-turn-outer="1"],[data-cd-turn-outer="1"][data-cd-turn-wrapup="1"]{margin:0!important;padding:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;outline:none!important;background:transparent!important;background-color:transparent!important;}' +
    '[data-cd-turn-wrapup="1"]:not([data-cd-turn-outer="1"]):not([data-cd-dismissed="1"]):not([hidden]):not([style*="display: none"]):not([style*="display:none"]){position:relative!important;background:transparent!important;background-color:transparent!important;border:0!important;border-radius:12px!important;box-shadow:inset 0 0 0 1px var(--cd-tw-ring)!important;padding:16px!important;display:flex!important;flex-direction:column!important;gap:12px!important;}' +
    '[data-cd-turn-wrapup="1"] [data-turn-next]:not([data-cd-turn-top="1"]){padding:0!important;border:0!important;box-shadow:none!important;background:transparent!important;}' +
    '[data-cd-turn-wrapup="1"] [data-cd-turn-top="1"]{display:flex!important;flex-direction:row!important;align-items:flex-start!important;justify-content:space-between!important;gap:12px!important;width:100%!important;margin:0!important;padding:0!important;border:0!important;box-shadow:none!important;background:transparent!important;}' +
    '[data-cd-turn-recap="1"]{margin:0!important;padding:0!important;font-size:14px!important;line-height:20px!important;font-weight:400!important;color:var(--cd-tw-sec)!important;flex:1 1 auto!important;min-width:0!important;word-break:break-word!important;}' +
    'html[data-cd-after-answer="1"] [data-cd-turn-recap="1"]{display:none!important;}' +
    '[data-cd-turn-ask="1"],[data-cd-turn-ask="1"] strong,[data-cd-turn-ask="1"] b{margin:0!important;padding:0!important;font-size:14px!important;line-height:20px!important;font-weight:400!important;color:var(--cd-tw-pri)!important;word-break:break-word!important;}' +
    '[data-cd-turn-top="1"]>[data-cd-turn-ask="1"]{flex:1 1 auto!important;min-width:0!important;}' +
    '[data-cd-turn-dismiss="1"]{position:static!important;width:28px!important;height:28px!important;min-width:28px!important;padding:0!important;margin:-4px -6px -4px 0!important;border:0!important;border-radius:8px!important;box-shadow:none!important;background:transparent!important;color:var(--cd-tw-sec)!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;cursor:pointer!important;flex-shrink:0!important;transition:background-color 60ms cubic-bezier(0.32,0.72,0,1),color 60ms cubic-bezier(0.32,0.72,0,1),transform 50ms cubic-bezier(0.32,0.72,0,1)!important;}' +
    '[data-cd-turn-dismiss="1"]:hover{background:var(--cd-tw-ghost-hv)!important;color:var(--cd-tw-pri)!important;}' +
    '[data-cd-turn-dismiss="1"]:active{transform:scale(0.94)!important;}' +
    '[data-cd-turn-chips="1"]{display:flex!important;flex-wrap:wrap!important;align-items:center!important;gap:8px!important;margin:0!important;padding:0!important;width:100%!important;}' +
    '[data-cd-turn-chip="1"]{height:28px!important;min-height:28px!important;padding:0 10px!important;border-radius:8px!important;border:0!important;outline:none!important;box-shadow:none!important;background:var(--cd-tw-chip-sec)!important;color:var(--cd-tw-pri)!important;font-family:inherit!important;font-size:13px!important;line-height:18px!important;font-weight:400!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:6px!important;cursor:pointer!important;white-space:nowrap!important;max-width:100%!important;transition:background-color 60ms cubic-bezier(0.32,0.72,0,1),transform 50ms cubic-bezier(0.32,0.72,0,1)!important;}' +
    '[data-cd-turn-chip="1"]:hover{background:var(--cd-tw-chip-sec-hv)!important;}' +
    '[data-cd-turn-chip="1"]:active{transform:scale(0.975)!important;transition-duration:30ms!important;}' +
    '[data-cd-turn-chip="1"][data-cd-chip-primary="1"],[data-cd-turn-chip="1"].chip-primary,[data-cd-turn-chip="1"].chip-pri,[data-cd-turn-chip="1"].primary,[data-cd-turn-chip="1"][data-primary="1"]{background:var(--cd-tw-chip-pri)!important;color:var(--cd-tw-on-pri)!important;font-weight:500!important;}' +
    '[data-cd-turn-chip="1"][data-cd-chip-primary="1"]:hover,[data-cd-turn-chip="1"].chip-primary:hover,[data-cd-turn-chip="1"].chip-pri:hover,[data-cd-turn-chip="1"].primary:hover,[data-cd-turn-chip="1"][data-primary="1"]:hover{background:var(--cd-tw-chip-pri-hv)!important;}' +
    '[data-cd-turn-chip="1"][data-cd-chip-primary="1"] kbd,[data-cd-turn-chip="1"].chip-primary kbd,[data-cd-turn-chip="1"].chip-pri kbd{border-color:var(--cd-tw-kbd-line)!important;color:inherit!important;}' +
    '[data-cd-turn-chip="1"][data-cd-has-sc="1"]{padding-right:6px!important;}' +
    ".cd-chip-lbl{overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important;}" +
    ".cd-sc{display:inline-flex!important;align-items:center!important;gap:2px!important;margin-left:2px!important;flex-shrink:0!important;}" +
    ".cd-kbd{display:inline-flex!important;align-items:center!important;justify-content:center!important;height:18px!important;min-width:18px!important;padding:0 4px!important;border-radius:4px!important;background:transparent!important;border:1px solid var(--cd-tw-kbd-line)!important;color:inherit!important;font-family:inherit!important;font-size:11px!important;font-weight:500!important;line-height:1!important;box-sizing:border-box!important;}" +
    ".cd-kbd-sq{width:18px!important;padding:0!important;}" +
    ".cd-cust-row{width:100%!important;border:1px solid var(--cd-dc-border)!important;background:var(--cd-dc-bg)!important;border-radius:8px!important;padding:6px 10px!important;display:flex!important;align-items:center!important;gap:8px!important;box-sizing:border-box!important;margin-top:2px!important;}" +
    ".cd-cust-row:hover,.cd-cust-row:focus-within{border-color:var(--cd-dc-border-hv)!important;}" +
    '.cd-cust-row[data-cd-sel="1"]{background:var(--cd-dc-bg-sel)!important;border-color:var(--cd-dc-border-hv)!important;}' +
    '.cd-cust-row[data-cd-sel="1"] .cd-cust-btn,[data-cd-native-cust="1"][data-cd-sel="1"] button,[data-cd-native-cust="1"][data-cd-sel="1"] [role="button"]{background:var(--cd-tw-chip-pri)!important;color:var(--cd-tw-on-pri)!important;border-color:transparent!important;font-weight:500!important;}' +
    '[data-cd-native-cust="1"][data-cd-sel="1"] input,[data-cd-native-cust="1"][data-cd-sel="1"] textarea{border-color:var(--cd-dc-border-hv)!important;background:var(--cd-dc-bg-sel)!important;color:var(--cd-tw-pri)!important;}' +
    ".cd-cust-code{font-size:11px!important;font-weight:600!important;line-height:16px!important;padding:1px 6px!important;border-radius:5px!important;background:var(--cd-dc-badge)!important;color:var(--cd-tw-pri)!important;white-space:nowrap!important;flex-shrink:0!important;}" +
    ".cd-cust-inp{flex:1 1 auto!important;min-width:0!important;border:0!important;outline:none!important;background:transparent!important;color:var(--cd-tw-pri)!important;font-family:inherit!important;font-size:13px!important;line-height:18px!important;padding:1px 2px!important;}" +
    ".cd-cust-inp::placeholder{color:var(--cd-dc-ph)!important;}" +
    ".cd-cust-btn{flex-shrink:0!important;border:0!important;outline:none!important;border-radius:6px!important;padding:3px 9px!important;background:var(--cd-dc-badge)!important;color:var(--cd-tw-pri)!important;font-family:inherit!important;font-size:12px!important;line-height:16px!important;font-weight:500!important;cursor:pointer!important;white-space:nowrap!important;transition:background-color 60ms cubic-bezier(0.32,0.72,0,1),transform 50ms cubic-bezier(0.32,0.72,0,1)!important;}" +
    ".cd-cust-btn:hover{background:var(--cd-tw-chip-sec-hv)!important;}" +
    ".cd-cust-btn:active{transform:scale(0.97)!important;}" +
    ".opt-btn,.opt,.option,.choice,[data-opt]{transition:background-color 60ms cubic-bezier(0.32,0.72,0,1),border-color 60ms cubic-bezier(0.32,0.72,0,1),transform 50ms cubic-bezier(0.32,0.72,0,1)!important;}" +
    ".opt-btn:active,.opt:active,.option:active,.choice:active,[data-opt]:active{transform:scale(0.995)!important;transition-duration:30ms!important;}" +
    '.cd-clear-sel-btn{border:1px solid var(--cd-dc-border)!important;background:transparent!important;color:var(--cd-tw-sec)!important;border-radius:6px!important;padding:2px 8px!important;font-family:inherit!important;font-size:11px!important;line-height:16px!important;cursor:pointer!important;white-space:nowrap!important;display:none!important;transition:background-color 60ms cubic-bezier(0.32,0.72,0,1),border-color 60ms cubic-bezier(0.32,0.72,0,1),transform 50ms cubic-bezier(0.32,0.72,0,1)!important;}' +
    '.cd-clear-sel-btn[data-cd-vis="1"]{display:inline-flex!important;align-items:center!important;gap:4px!important;}' +
    ".cd-clear-sel-btn:hover{background:var(--cd-tw-ghost-hv)!important;color:var(--cd-tw-pri)!important;border-color:var(--cd-dc-border-hv)!important;}" +
    ".cd-clear-sel-btn:active{transform:scale(0.97)!important;}" +
    "</style>";

  const buildEmbedLifecycleScript = (themeMode, cidScope, embedSig, afterAnswer) =>
    '<script id="cd-embed-lifecycle-v1">' +
    "(function(){" +
    'var root=document.documentElement;if(root){root.setAttribute("data-cd-theme",' +
    JSON.stringify(themeMode) +
    ");" +
    (afterAnswer ? 'root.setAttribute("data-cd-after-answer","1");' : "") +
    "}" +
    "var CID=" +
    JSON.stringify(cidScope || "global") +
    ",SIG=" +
    JSON.stringify(embedSig || "") +
    ";" +
    'var X_SVG=\'<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>\';' +
    "var sentHide=false,hadTransientCard=false,lastActEl=null,pendingClick=null,selectedByGroup={},lastSentH=0,retryArmed=false;" +
    "function fnvHex(str){var s=String(str==null?'':str),h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}var x=(h>>>0).toString(16);while(x.length<8)x='0'+x;return 'h'+x;}" +
    "function normPref(s){return String(s==null?'':s).replace(/\\s+/g,' ').trim().slice(0,72);}" +
    "function measureDocHeight(){if(!document.body)return 0;var b=document.body,br=b.getBoundingClientRect?b.getBoundingClientRect():null;var maxB=br?Math.ceil(br.height):0;var bTop=br?br.top:0;var kids=b.children;for(var i=0;i<kids.length;i++){var ch=kids[i],tg=ch.tagName;if(tg==='SCRIPT'||tg==='STYLE'||tg==='LINK'||ch.getAttribute('data-cd-dismissed')==='1'||ch.hidden)continue;var cs=window.getComputedStyle?window.getComputedStyle(ch):null;if(cs&&cs.display==='none')continue;var cr=ch.getBoundingClientRect?ch.getBoundingClientRect():null;if(cr&&cr.height>0){var mb=cs?parseFloat(cs.marginBottom)||0:0;var endY=Math.ceil(cr.bottom-bTop+mb);if(endY>maxB)maxB=endY;}}var sh=Math.ceil(b.scrollHeight||0),oh=Math.ceil(b.offsetHeight||0);var raw=Math.max(maxB,oh);if(sh>raw&&sh-raw<=48)raw=sh;return raw;}" +
    "function armZeroHeightRetry(){if(retryArmed||sentHide)return;retryArmed=true;var ds=[80,220,550,1300,2800];for(var i=0;i<ds.length;i++){(function(ms,isLast){window.setTimeout(function(){if(isLast)retryArmed=false;if(sentHide||lastSentH>=20)return;postResize(true);},ms);})(ds[i],i===ds.length-1);}}" +
    "function postResize(force){if(!document.body||sentHide)return;var h=measureDocHeight();if(h>=20){if(force===true||Math.abs(h-lastSentH)>1){lastSentH=h;try{window.parent.postMessage({type:'cd-embed-size',height:h,sig:SIG,cid:CID},'*');}catch(e){}}}else{armZeroHeightRetry();}}" +
    "function postHideToParent(){try{window.parent.postMessage({type:'cd-embed-visibility',hidden:true,cid:CID,sig:SIG},'*');}catch(e){}}" +
    "function notifyHidden(){if(!sentHide){sentHide=true;if(document.body)document.body.style.display='none';}postHideToParent();}" +
    "function hideBox(el){if(!el)return;el.setAttribute('data-cd-dismissed','1');el.style.setProperty('display','none','important');}" +
    "function isVis(el){if(!el||el.getAttribute('data-cd-dismissed')==='1'||el.classList.contains('is-sent')||el.hidden)return false;var cs=window.getComputedStyle(el);return cs.display!=='none'&&cs.visibility!=='hidden';}" +
    "function isExecWordBtn(b){if(!b)return false;if(b.matches('[data-act=\"here\"],[data-act=\"new\"],.btn-here,.btn-start,.joined-main'))return true;var t=(b.textContent||'').replace(/\\s+/g,' ').trim();return /^(\\u5728\\u6b64\\u6267\\u884c|\\u5728\\u6b64\\u4f1a\\u8bdd\\u6267\\u884c|\\u542f\\u52a8|\\u7acb\\u5373\\u6267\\u884c|Do it here|Start|Run here)$/i.test(t);}" +
    "function isStartAllBtn(b){if(!b)return false;if(b.matches('#startAllBtn,.sc-start-all,[data-act=\"start-all\"]'))return true;var t=(b.textContent||'').replace(/\\s+/g,' ').trim();return /^(\\u5168\\u90e8\\u542f\\u52a8|\\u5168\\u90e8\\u6267\\u884c|Start all|Run all)$/i.test(t);}" +
    "function resolveTaskRow(btn){" +
    "if(!btn||!btn.closest)return null;" +
    "var ex=btn.closest('[data-cd-task-row=\"1\"],[data-proposed-task-state],.sc-row,.task-row,.task-item,.proposed-row');" +
    "if(ex){ex.setAttribute('data-cd-task-row','1');return ex;}" +
    "var btnClusterLen=(btn.parentElement?(btn.parentElement.textContent||'').length:0)+12;" +
    "var cur=btn.parentElement;" +
    "while(cur&&cur!==document.body){" +
    "var p=cur.parentElement;if(!p)break;" +
    "var sibRows=[],hasBannerSib=false;for(var i=0;i<p.children.length;i++){" +
    "var ch=p.children[i];if(!isVis(ch))continue;" +
    "var bs=ch.querySelectorAll('button');var hasEx=false;" +
    "for(var b=0;b<bs.length;b++){if(isExecWordBtn(bs[b])){hasEx=true;break;}}" +
    "if(hasEx)sibRows.push(ch);else if(/(\\u5efa\\u8bae\\u4efb\\u52a1|suggested task|\\u5168\\u90e8\\u542f\\u52a8|start all)/i.test(ch.textContent||''))hasBannerSib=true;" +
    "}" +
    "if((sibRows.length>=2||hasBannerSib)&&(cur.textContent||'').length>btnClusterLen){" +
    "for(var s=0;s<sibRows.length;s++)sibRows[s].setAttribute('data-cd-task-row','1');" +
    "return cur;" +
    "}" +
    "cur=p;" +
    "}" +
    "return null;" +
    "}" +
    "function findTaskRows(scope){" +
    "var rootEl=scope||document.body;if(!rootEl)return [];" +
    "var explicit=rootEl.querySelectorAll('[data-cd-task-row=\"1\"]:not([data-cd-dismissed=\"1\"]),[data-proposed-task-state=\"proposed\"],.sc-row:not(.is-sent):not([data-cd-dismissed=\"1\"]),.task-row:not([data-cd-dismissed=\"1\"]),.task-item:not([data-cd-dismissed=\"1\"])');" +
    "if(explicit.length){var arr=[];for(var i=0;i<explicit.length;i++){if(isVis(explicit[i])){explicit[i].setAttribute('data-cd-task-row','1');arr.push(explicit[i]);}}return arr;}" +
    "var allBtns=rootEl.querySelectorAll('button');var execBtns=[];" +
    "for(var j=0;j<allBtns.length;j++){if(isExecWordBtn(allBtns[j])&&isVis(allBtns[j]))execBtns.push(allBtns[j]);}" +
    "if(execBtns.length<1)return [];" +
    "var rows=[];" +
    "for(var k=0;k<execBtns.length;k++){" +
    "var r=resolveTaskRow(execBtns[k]);" +
    "if(r&&rows.indexOf(r)===-1&&isVis(r))rows.push(r);" +
    "}" +
    "return rows;" +
    "}" +
    "function getRowSig(row){" +
    "if(!row)return '';" +
    "var dp=normPref(row.getAttribute('data-prompt')||'');" +
    "if(dp)return dp;" +
    "var ttl=row.querySelector('.sc-title,.task-title,.title,strong,h3,h4');" +
    "var raw=ttl?(ttl.textContent||''):(row.textContent||'');" +
    "return normPref(raw);" +
    "}" +
    "function isDecisionCardDom(){if(!document.body)return false;if(document.querySelector('[data-cd-turn-wrapup=\"1\"],[data-turn-next],[data-turn-box],.next-step-chip,.wrapup-card,.turn-box,#cardC,.chip-primary,.chip-pri,.chips,[data-proposed-task-state],.suggested-card,#cardB'))return false;if(document.querySelector('.opt-btn,.opt,.option,.choice,[data-opt],[data-choice],.status-pill,.custom-row,.cd-cust-row,.other-row,.cust-row,[data-cd-native-cust=\"1\"]'))return true;if(findTaskRows(document.body).length>0)return false;var kbs=document.querySelectorAll('kbd,.kbd,.cd-kbd');for(var k=0;k<kbs.length;k++){if(/(?:Ctrl|Cmd|\\u2318|\\u21b5|\\u23ce|Enter)/i.test(kbs[k].textContent||''))return false;}if(document.querySelector('input:not([type=\"hidden\"]):not([type=\"checkbox\"]):not([type=\"radio\"]),textarea'))return true;var bs=document.body.querySelectorAll('button,[role=\"button\"],[data-prompt],[data-text]');var ocCnt=0;for(var i=0;i<bs.length;i++){if(getOptCode(bs[i])||bs[i].hasAttribute('data-prompt')||bs[i].hasAttribute('data-text'))ocCnt++;if(ocCnt>=2)return true;}return false;}" +
    "function hasVisibleCardNodes(){if(!document.body||!isVis(document.body))return false;var cur=document.body;for(var d=0;d<3;d++){var vk=visKids(cur);if(!vk.length)return false;if(vk.length===1&&(vk[0].getAttribute('data-cd-turn-outer')==='1'||vk[0].classList.contains('wrap')||vk[0].classList.contains('outer')||vk[0].classList.contains('wrapper')||vk[0].classList.contains('stack')))cur=vk[0];else return true;}return visKids(cur).length>0;}" +
    "function checkRemaining(){" +
    "if(!document.body||isDecisionCardDom()){return;}" +
    "var propRows=findTaskRows(document.body);" +
    "var tws=document.querySelectorAll('[data-cd-turn-wrapup=\"1\"],[data-turn-next],[data-turn-box]');" +
    "var anyTw=false;for(var i=0;i<tws.length;i++){if(isVis(tws[i]))anyTw=true;}" +
    "if(propRows.length>0||anyTw){hadTransientCard=true;return;}" +
    "var cards=document.querySelectorAll('.suggested-card,#cardB,[data-proposed-task-state],[data-cd-turn-wrapup=\"1\"],[data-turn-next],[data-turn-box]');" +
    "if(cards.length>0||(hadTransientCard&&!hasVisibleCardNodes())){notifyHidden();}" +
    "}" +
    "function syncProposedBanner(card){" +
    "var host=card||document.querySelector('.suggested-card,#cardB')||document.body;" +
    "var rem=findTaskRows(host);" +
    "if(!rem.length){if(card&&card!==document.body)hideBox(card);notifyHidden();return;}" +
    "var cnt=host.querySelector('#scCount,.sc-banner-title');" +
    "if(!cnt){var sp=host.querySelectorAll('span,div');for(var i=0;i<sp.length&&i<8;i++){if(/\\d+\\s*(\\u9879\\u5efa\\u8bae\\u4efb\\u52a1|suggested tasks)/i.test((sp[i].textContent||'').trim())&&!sp[i].children.length){cnt=sp[i];break;}}}" +
    "if(cnt){var txt=cnt.textContent||'';if(/Suggested|task/i.test(txt))cnt.textContent=rem.length>1?(rem.length+' suggested tasks'):'Suggested task';else cnt.textContent=rem.length>1?(rem.length+' \\u9879\\u5efa\\u8bae\\u4efb\\u52a1'):'\\u5efa\\u8bae\\u4efb\\u52a1';}" +
    "var sa=host.querySelector('#startAllBtn,.sc-start-all,[data-act=\"start-all\"]');" +
    "if(sa)sa.style.display=rem.length>1?'inline-flex':'none';" +
    "postResize();" +
    "}" +
    "function isBulkAllEl(el){" +
    "if(!el||!el.closest)return null;" +
    "var b=el.closest('#recAll,.rec-all,#btnAllRec,.quick-all,[data-opt=\"ALL\"],[data-act=\"fill-all\"]');" +
    "if(b)return b;" +
    "var bt=el.closest('button,[role=\"button\"]');if(!bt||bt.classList.contains('cd-clear-sel-btn'))return null;" +
    "var codeEl=bt.querySelector('.code,.keycap,.opt-code,kbd');" +
    "var codeTxt=codeEl?(codeEl.textContent||'').replace(/\\s+/g,' ').trim():'';" +
    "if(/^(\\u4e00\\u952e(?:\\u586b\\u5165|\\u5168\\u9009)(?:\\u5168\\u90e8|\\u63a8\\u8350)?|\\u5168\\u90e8(?:\\u63a8\\u8350|\\u586b\\u5165)|\\u586b\\u5165\\u5168\\u90e8|fill all|select all)$/i.test(codeTxt))return bt;" +
    "var raw=(bt.getAttribute('data-cd-init-label')||bt.textContent||'').replace(/\\s+/g,' ').trim();" +
    "return /^(\\u4e00\\u952e(?:\\u586b\\u5165|\\u5168\\u9009)(?:\\u5168\\u90e8|\\u63a8\\u8350)?|\\u5168\\u90e8\\u63a8\\u8350|\\u586b\\u5165\\u5168\\u90e8|fill all|select all)/i.test(raw)?bt:null;" +
    "}" +
    "function findNativeCustomRow(el){" +
    "if(!el||!el.closest)return null;" +
    "var cdCr=el.closest('.cd-cust-row');if(cdCr)return cdCr;" +
    "var ex=el.closest('.custom-row,.other-row,.cust-row,.custom-box,.other-box,.custom-wrap,.other-wrap,[data-custom-row],[data-cd-native-cust=\"1\"]');" +
    "if(ex){ex.setAttribute('data-cd-native-cust','1');return ex;}" +
    "var cur=el.tagName==='INPUT'||el.tagName==='TEXTAREA'||el.tagName==='BUTTON'?el.parentElement:el;" +
    "for(var d=0;d<4&&cur&&cur!==document.body;d++){" +
    "if(cur.hasAttribute&&cur.hasAttribute('data-cd-subcard-id'))break;" +
    "var inps=cur.querySelectorAll('input:not([type=\"hidden\"]):not([type=\"checkbox\"]):not([type=\"radio\"]),textarea');" +
    "if(inps.length===1){" +
    "var bts=cur.querySelectorAll('button,[role=\"button\"]');" +
    "if(bts.length>=1&&bts.length<=2&&(cur.textContent||'').length<160){" +
    "var hasOptB=false;" +
    "for(var bi=0;bi<bts.length;bi++){var bb=bts[bi];if(getOptCode(bb)||bb.hasAttribute('data-prompt')||bb.hasAttribute('data-text')||bb.hasAttribute('data-opt')){hasOptB=true;break;}}" +
    "if(!hasOptB){cur.setAttribute('data-cd-native-cust','1');return cur;}" +
    "}" +
    "}" +
    "cur=cur.parentElement;" +
    "}" +
    "return null;" +
    "}" +
    "function isCustomRowEl(el){" +
    "if(!el||!el.closest)return null;" +
    "var cr=findNativeCustomRow(el);" +
    "if(cr)return cr.querySelector('.cd-cust-btn,#customBtn,.custom-btn,.custom-send,.other-btn,button,[role=\"button\"]')||cr;" +
    "return el.closest('#customBtn,.custom-btn,.custom-send,#customInput,.custom-input,.other-btn,.other-input');" +
    "}" +
    "function getBoxHeader(box){" +
    "if(!box||!box.getAttribute)return '';" +
    "var dh=(box.getAttribute('data-header')||box.getAttribute('data-subject')||box.getAttribute('data-title')||'').trim();" +
    "if(dh)return dh;" +
    "var anc=box.closest&&box.closest('[data-header],[data-subject],[data-title]');" +
    "if(anc){var ah=(anc.getAttribute('data-header')||anc.getAttribute('data-subject')||anc.getAttribute('data-title')||'').trim();if(ah)return ah;}" +
    "return '';" +
    "}" +
    "function getOptPrompt(btn,box){" +
    "if(!btn||!btn.getAttribute)return '';" +
    "var direct=(btn.getAttribute('data-text')||btn.getAttribute('data-prompt')||btn.getAttribute('data-fill')||'').trim();" +
    "if(direct)return direct;" +
    "var dv=(btn.getAttribute('data-val')||btn.getAttribute('data-value')||'').trim();" +
    "if(!dv)return '';" +
    "var hostBox=box||(btn.closest&&btn.closest('.card,[data-cd-subcard-id],[data-group],[data-header]'));" +
    "var hdr=getBoxHeader(hostBox);" +
    "if(hdr&&dv.indexOf(hdr)===0)return dv;" +
    "return hdr?(hdr+'\\n'+dv):dv;" +
    "}" +
    "function rememberInitialOptionBadges(){" +
    "if(!document.body)return;" +
    "var stEl=document.querySelector('#status,.status:not(.opt-status):not(.status-pill)');" +
    "if(stEl&&!stEl.closest('button')&&!stEl.hasAttribute('data-cd-init-status')){" +
    "var initSt=(stEl.textContent||'').trim();" +
    "if(initSt)stEl.setAttribute('data-cd-init-status',initSt);" +
    "}" +
    "var els=document.body.querySelectorAll('span,div,button');" +
    "for(var i=0;i<els.length;i++){" +
    "var el=els[i];if(el.children.length>0)continue;" +
    "var t=(el.textContent||'').trim();" +
    "if((t==='\\u586b\\u5165'||t==='\\u5355\\u51fb\\u586b\\u5165'||t==='Click to fill'||t==='Fill'||t==='+ \\u586b\\u5165\\u5bf9\\u8bdd\\u6846')&&!el.hasAttribute('data-cd-init-badge')){" +
    "el.setAttribute('data-cd-init-badge',t);" +
    "}" +
    "}" +
    "var allInps=document.body.querySelectorAll('input:not([type=\"hidden\"]):not([type=\"checkbox\"]):not([type=\"radio\"]),textarea');" +
    "for(var ii=0;ii<allInps.length;ii++){findNativeCustomRow(allInps[ii]);}" +
    "var spBtns=document.body.querySelectorAll('#recAll,.rec-all,#btnAllRec,.quick-all,[data-opt=\"ALL\"],[data-act=\"fill-all\"],#customBtn,.custom-btn,.custom-send,.other-btn,.custom-row button,.other-row button,.cust-row button,[data-cd-native-cust=\"1\"] button');" +
    "for(var j=0;j<spBtns.length;j++){" +
    "var sb=spBtns[j];if(sb.children.length>0||sb.hasAttribute('data-cd-init-label'))continue;" +
    "var st=(sb.textContent||'').trim();" +
    "if(st&&!/\\u2713|\\u5df2\\u586b\\u5165|\\u5df2\\u590d\\u5236|Filled|Copied/i.test(st))sb.setAttribute('data-cd-init-label',st);" +
    "}" +
    "}" +
    "function visKids(el){" +
    "var out=[];if(!el||!el.children)return out;" +
    "for(var i=0;i<el.children.length;i++){var c=el.children[i];var tg=c.tagName;if(tg!=='SCRIPT'&&tg!=='STYLE'&&tg!=='LINK'&&tg!=='META'&&tg!=='SVG'&&isVis(c))out.push(c);}" +
    "return out;" +
    "}" +
    "function countOptBtns(box){" +
    "if(!box||!box.querySelectorAll)return 0;" +
    "var bs=box.querySelectorAll('.opt-btn,[data-opt],.opt,.option,.choice,[data-choice],[data-prompt],[data-text],button,[role=\"button\"],[onclick]');" +
    "var n=0;for(var i=0;i<bs.length;i++){var b=bs[i];if(!b.classList.contains('cd-cust-btn')&&!b.classList.contains('cd-clear-sel-btn')&&!isDismissBtn(b)&&!isBulkAllEl(b)&&!isCustomRowEl(b))n++;}" +
    "return n;" +
    "}" +
    "function collectBoxCandidates(box){" +
    "var out=[];if(!box||!box.querySelectorAll)return out;" +
    "var bs=box.querySelectorAll('.opt-btn,[data-opt],.opt,.option,.choice,[data-choice],[data-prompt],[data-text],button');" +
    "for(var i=0;i<bs.length;i++){" +
    "var b=bs[i];if(b.classList.contains('cd-cust-btn')||b.classList.contains('cd-clear-sel-btn')||isDismissBtn(b)||isBulkAllEl(b)||isCustomRowEl(b))continue;" +
    "var dp=getOptPrompt(b,box);" +
    "if(dp&&out.indexOf(dp)===-1)out.push(dp);" +
    "}" +
    "var crs=box.querySelectorAll('.cd-cust-row,.custom-row,.other-row,.cust-row,[data-cd-native-cust=\"1\"]');" +
    "for(var c=0;c<crs.length;c++){if(crs[c]._cdLastCustomPrompt&&out.indexOf(crs[c]._cdLastCustomPrompt)===-1)out.push(crs[c]._cdLastCustomPrompt);}" +
    "return out;" +
    "}" +
    "function isSubCardCandidate(kc){" +
    "if(!kc||kc.tagName==='HEADER'||kc.tagName==='FOOTER')return false;" +
    "if(kc.classList.contains('topbar')||kc.classList.contains('custom-row')||kc.classList.contains('cd-cust-row')||kc.classList.contains('other-row')||kc.classList.contains('cust-row')||kc.getAttribute('data-cd-native-cust')==='1')return false;" +
    "var cnt=countOptBtns(kc);" +
    "if(cnt>=2)return true;" +
    "return cnt>=1&&!!kc.querySelector('input:not([type=\"hidden\"]):not([type=\"checkbox\"]):not([type=\"radio\"]),textarea');" +
    "}" +
    "function getSubCards(){" +
    "if(!document.body)return [];" +
    "var container=document.body;" +
    "for(var d=0;d<5;d++){var vk=visKids(container);if(vk.length===1)container=vk[0];else break;}" +
    "var ck=visKids(container);var subCards=[];" +
    "for(var i=0;i<ck.length;i++){if(isSubCardCandidate(ck[i]))subCards.push(ck[i]);}" +
    "if(subCards.length<2){" +
    "for(var j=0;j<ck.length;j++){" +
    "var subCk=visKids(ck[j]);var nested=[];" +
    "for(var m=0;m<subCk.length;m++){if(isSubCardCandidate(subCk[m]))nested.push(subCk[m]);}" +
    "if(nested.length>=2){subCards=nested;break;}" +
    "for(var m2=0;m2<subCk.length&&subCards.length<2;m2++){" +
    "var subCk2=visKids(subCk[m2]);var nested2=[];" +
    "for(var n2=0;n2<subCk2.length;n2++){if(isSubCardCandidate(subCk2[n2]))nested2.push(subCk2[n2]);}" +
    "if(nested2.length>=2){subCards=nested2;break;}" +
    "}" +
    "if(subCards.length>=2)break;" +
    "}" +
    "}" +
    "if(subCards.length<2)return [];" +
    "for(var s=0;s<subCards.length;s++){if(!subCards[s].getAttribute('data-cd-subcard-id'))subCards[s].setAttribute('data-cd-subcard-id','sc'+s);subCards[s].setAttribute('data-cd-subcard-idx',String(s));}" +
    "return subCards;" +
    "}" +
    "function getOptCode(btn){" +
    "if(!btn||!btn.getAttribute)return null;" +
    "var da=(btn.getAttribute('data-opt')||btn.getAttribute('data-choice')||'').trim();" +
    "var m=/^(\\d+)([A-Za-z]+)$/.exec(da);" +
    "if(m)return{full:(m[1]+m[2]).toUpperCase(),num:m[1]};" +
    "var kc=btn.querySelector&&btn.querySelector('.keycap,.opt-code,.code,kbd,.badge,.tag,.num,.id');" +
    "if(kc){var kt=(kc.textContent||'').trim();var m2=/^(\\d+)([A-Za-z]+)(?:\\b|[\\s\\u00b7.\\uff1a:-])/.exec(kt);if(m2)return{full:(m2[1]+m2[2]).toUpperCase(),num:m2[1]};}" +
    "var rawT=(btn.textContent||'').trim();" +
    "var m3=/^(\\d+)([A-Fa-f])(?:\\b|[\\s\\u00b7.\\uff1a:-]|\\u63a8\\u8350)/.exec(rawT);" +
    "if(m3)return{full:(m3[1]+m3[2]).toUpperCase(),num:m3[1]};" +
    "return null;" +
    "}" +
    "function readCleanTitleNode(node){" +
    "if(!node)return '';" +
    "var ek=visKids(node);" +
    "if(ek.length>=2){" +
    "var t0=(ek[0].textContent||'').replace(/\\s+/g,' ').trim();" +
    "if(t0.length>=6&&/^(?:\\u7b2c\\s*)?\\d+\\s*[.\\u3001)\\uff09:\\uff1a-]/.test(t0))return t0;" +
    "if(/^(?:\\u7b2c\\s*)?\\d+\\s*[.\\u3001)\\uff09]?$/.test(t0)&&ek[1]){var t1=(ek[1].textContent||'').replace(/\\s+/g,' ').trim();if(t1.length>=3)return t0+' '+t1;}" +
    "}" +
    "var cl=node.cloneNode(true);" +
    "var junk=cl.querySelectorAll('.badge,.tag,.pill,.meta,.chip,.status,[class*=\"badge\"],[class*=\"tag\"],[class*=\"pill\"],button,input,textarea,svg');" +
    "for(var i=0;i<junk.length;i++){if(junk[i].parentNode)junk[i].parentNode.removeChild(junk[i]);}" +
    "return (cl.textContent||'').replace(/\\s+/g,' ').trim();" +
    "}" +
    "function extractSubCardHeader(box,subIdx,subCount){" +
    "if(!box)return '';" +
    "var qNum='';" +
    "var bs=box.querySelectorAll?box.querySelectorAll('.opt-btn,[data-opt],.opt,.option,.choice,[data-choice],[data-prompt],[data-text],button,[role=\"button\"]'):[];" +
    "var firstOpt=null,samplePrompts=[];" +
    "for(var i=0;i<bs.length;i++){" +
    "var b=bs[i];if(b.classList.contains('cd-cust-btn')||b.classList.contains('cd-clear-sel-btn')||isDismissBtn(b)||isBulkAllEl(b)||isCustomRowEl(b))continue;" +
    "if(!firstOpt)firstOpt=b;" +
    "if(!qNum){var oc=getOptCode(b);if(oc&&oc.num)qNum=oc.num;}" +
    "var sp=getOptPrompt(b,box);if(sp)samplePrompts.push(sp);" +
    "}" +
    "if(!qNum&&typeof subIdx==='number'&&subIdx>=0)qNum=String(subIdx+1);" +
    "if(!qNum&&box.getAttribute){" +
    "var idxA=box.getAttribute('data-cd-subcard-idx');" +
    "if(idxA!=null&&/^\\d+$/.test(idxA))qNum=String(parseInt(idxA,10)+1);" +
    "else{var sgM=/^sc(\\d+)$/.exec(box.getAttribute('data-cd-subcard-id')||'');if(sgM)qNum=String(parseInt(sgM[1],10)+1);}" +
    "}" +
    "var pColon=':';" +
    "if(samplePrompts.length){if(samplePrompts[0].indexOf('\\uff1a\\n')!==-1&&samplePrompts[0].indexOf(':\\n')===-1)pColon='\\uff1a';}" +
    "function finHdr(raw,keepExact){" +
    "var s=String(raw||'').replace(/\\s+/g,' ').trim();" +
    "if(!s)return '';" +
    "if(keepExact&&/[:\\uff1a]$/.test(s))return s;" +
    "s=s.replace(/[:\\uff1a]+$/,'').trim();" +
    "if(!s)return '';" +
    "if((subCount||1)>=2&&qNum&&!/^(?:\\u7b2c\\s*)?\\d+\\s*[.\\u3001:\\uff1a\\-\\u2014)\\uff09]|^[#Q]\\d+\\b/i.test(s))s=qNum+'. '+s;" +
    "return s+pColon;" +
    "}" +
    "var dh=getBoxHeader(box);" +
    "if(dh)return finHdr(dh,true);" +
    "for(var p=0;p<samplePrompts.length;p++){" +
    "var pr=samplePrompts[p];var nl=pr.indexOf('\\n');" +
    "if(nl>=4){" +
    "var l0=pr.slice(0,nl).trim();" +
    "if(l0.length>=4&&!/^\\d+[A-Za-z]\\s*[:\\uff1a\\-\\u2014.)\\uff09\\s]/.test(l0))return finHdr(l0,true);" +
    "}else{" +
    "var sm=/^((?:\\u7b2c\\s*)?\\d+\\s*[.\\u3001)\\uff09]\\s*[^\\n]{3,96}?)(?:\\s*[:\\uff1a]\\s*|\\s+[\\u2014\\-]+\\s*)(?:\\u9009\\s*)?\\d+[A-Za-z]\\b/.exec(pr);" +
    "if(sm)return finHdr(sm[1],false);" +
    "}" +
    "}" +
    "if(box.querySelectorAll){" +
    "var tCands=box.querySelectorAll('.q-title,.item-title,.sec-title,.card-title,.row-title,.q-head,.item-head,.sec-h,.subj,.subject,.topic,h2,h3,h4,h5,.title');" +
    "for(var ti=0;ti<tCands.length;ti++){" +
    "var tn=tCands[ti];" +
    "if((firstOpt&&(firstOpt.contains(tn)||(tn.compareDocumentPosition(firstOpt)&2)))||findNativeCustomRow(tn))continue;" +
    "var ht=readCleanTitleNode(tn);" +
    "if(ht.length>=3&&ht.length<=120)return finHdr(ht,false);" +
    "}" +
    "var preNodes=box.querySelectorAll('div,p,span,strong,b,header');" +
    "for(var ni=0;ni<preNodes.length;ni++){" +
    "var nd=preNodes[ni];" +
    "if(firstOpt&&(firstOpt.contains(nd)||nd.contains(firstOpt)||(nd.compareDocumentPosition(firstOpt)&2)))continue;" +
    "if(findNativeCustomRow(nd))continue;" +
    "var nt=readCleanTitleNode(nd);" +
    "if(nt.length>=4&&nt.length<=120&&/^(?:\\u7b2c\\s*)?\\d+\\s*[.\\u3001)\\uff09]\\s*\\S/.test(nt)&&!/^(?:\\u5b9e\\u65f6\\u6838\\u67e5|\\u80cc\\u666f|\\u8bf4\\u660e)[:\\uff1a]/.test(nt))return finHdr(nt,false);" +
    "}" +
    "}" +
    "if((subCount||1)>=2&&qNum){" +
    "var isEnF=/^en/i.test(document.documentElement.lang||'')&&!/[\\u4e00-\\u9fff]/.test(document.body.textContent||'');" +
    "return isEnF?('Question '+qNum+':'):('\\u7b2c '+qNum+' \\u9898:');" +
    "}" +
    "return '';" +
    "}" +
    "function resolveSubCardInfo(targetEl){" +
    "if(!document.body)return{subGroup:'sc0',subIndex:0,subCardCount:1};" +
    "var subCards=getSubCards();" +
    "var cdCust=targetEl&&targetEl.closest&&targetEl.closest('.cd-cust-row');" +
    "if(cdCust){var csg=cdCust.getAttribute('data-cd-cust-sg')||'sc0';var cBox=document.querySelector('[data-cd-subcard-id=\"'+csg+'\"]')||cdCust.parentElement||document.body;var cIdx=parseInt(cBox.getAttribute&&cBox.getAttribute('data-cd-subcard-idx')||'0',10)||0;return{subGroup:csg,subIndex:cIdx,subCardCount:Math.max(1,subCards.length),box:cBox,btn:cdCust.querySelector('.cd-cust-btn')||cdCust,isCustom:true};}" +
    "var bulk=isBulkAllEl(targetEl);" +
    "if(bulk)return{subGroup:'__ALL__',subIndex:-1,subCardCount:Math.max(2,subCards.length),btn:bulk};" +
    "var rawCr=findNativeCustomRow(targetEl);" +
    "var cust=rawCr?isCustomRowEl(rawCr):isCustomRowEl(targetEl);" +
    "if(cust){" +
    "var cb=(rawCr&&rawCr.querySelector('#customBtn,.custom-btn,.custom-send,.other-btn,button,[role=\"button\"]'))||((cust.tagName==='INPUT'&&cust.parentElement)?(cust.parentElement.querySelector('#customBtn,.custom-btn,.custom-send,.other-btn,button,[role=\"button\"]')||cust):cust);" +
    "if(subCards.length>=2){for(var cs=0;cs<subCards.length;cs++){if(subCards[cs].contains(cb)){return{subGroup:subCards[cs].getAttribute('data-cd-subcard-id')||('sc'+cs),subIndex:cs,subCardCount:subCards.length,box:subCards[cs],btn:cb,isCustom:true};}}}" +
    "var allOptsC=document.body.querySelectorAll('.opt-btn,[data-opt],.opt,.option,.choice,button');var numsC=[],nearNum='';" +
    "for(var kc=0;kc<allOptsC.length;kc++){var occ=getOptCode(allOptsC[kc]);if(occ){if(numsC.indexOf(occ.num)===-1)numsC.push(occ.num);if(cb&&(allOptsC[kc].compareDocumentPosition(cb)&4))nearNum=occ.num;}}" +
    "if(numsC.length>=2&&nearNum){return{subGroup:'pfx'+nearNum,subIndex:Math.max(0,parseInt(nearNum,10)-1),subCardCount:numsC.length,box:rawCr&&rawCr.parentElement?rawCr.parentElement:document.body,btn:cb,isCustom:true};}" +
    "return{subGroup:subCards.length>=2?'__CUSTOM__':'sc0',subIndex:0,subCardCount:Math.max(1,subCards.length),box:rawCr&&rawCr.parentElement?rawCr.parentElement:document.body,btn:cb,isCustom:true};" +
    "}" +
    "var actBtn=(targetEl&&targetEl.closest&&targetEl.closest('.opt-btn,[data-opt],.opt,.option,.choice,[data-choice],[data-prompt],[data-text],button,[role=\"button\"],[onclick]'))||targetEl;" +
    "if(subCards.length>=2){" +
    "for(var s=0;s<subCards.length;s++){" +
    "if(actBtn&&subCards[s].contains(actBtn))return{subGroup:subCards[s].getAttribute('data-cd-subcard-id'),subIndex:s,subCardCount:subCards.length,box:subCards[s],btn:actBtn};" +
    "}" +
    "return{subGroup:'sc0',subIndex:0,subCardCount:subCards.length,box:subCards[0],btn:actBtn};" +
    "}" +
    "var allOpts=document.body.querySelectorAll('.opt-btn,[data-opt],.opt,.option,.choice,button');var nums=[];" +
    "for(var k=0;k<allOpts.length;k++){var oc=getOptCode(allOpts[k]);if(oc&&nums.indexOf(oc.num)===-1)nums.push(oc.num);}" +
    "if(nums.length>=2){var mc=actBtn?getOptCode(actBtn):null;if(mc)return{subGroup:'pfx'+mc.num,subIndex:Math.max(0,parseInt(mc.num,10)-1),subCardCount:nums.length,box:document.body,btn:actBtn};}" +
    "return{subGroup:'sc0',subIndex:0,subCardCount:1,box:document.body,btn:actBtn};" +
    "}" +
    "function clearBtnSelectedUI(btn){" +
    "if(!btn)return;" +
    "btn.classList.remove('selected','is-selected','active','is-active','filled','is-filled','done');" +
    "btn.removeAttribute('data-selected');btn.removeAttribute('data-filled');btn.removeAttribute('data-cd-sel');" +
    "var custRow=findNativeCustomRow(btn);" +
    "if(custRow)custRow.removeAttribute('data-cd-sel');" +
    "if(btn.classList.contains('cd-cust-btn')){btn.textContent=btn.getAttribute('data-cd-init-badge')||'\\u586b\\u5165';return;}" +
    "if(btn.hasAttribute('data-cd-init-label')){btn.textContent=btn.getAttribute('data-cd-init-label');return;}" +
    "if(custRow&&!btn.children.length&&/^(?:\\u2713\\s*)?(?:\\u5df2\\u586b\\u5165|Filled)$|^(?:\\u00d7\\s*)?(?:\\u9000\\u56de|Undo)$/i.test((btn.textContent||'').trim())){btn.textContent='\\u586b\\u5165';return;}" +
    "var badges=btn.querySelectorAll('[data-cd-init-badge],.status-pill,.status,.opt-status,.fill-pill');" +
    "for(var i=0;i<badges.length;i++){badges[i].textContent=badges[i].getAttribute('data-cd-init-badge')||'\\u586b\\u5165';badges[i].classList.remove('done','selected','is-selected','active','is-active','filled','is-filled');badges[i].style.background='';badges[i].style.color='';badges[i].style.borderColor='';}" +
    "if(!badges.length){var leaves=btn.querySelectorAll('span,div');" +
    "for(var k=0;k<leaves.length;k++){if(!leaves[k].children.length&&/^(?:\\u2713\\s*)?(?:\\u5df2\\u586b\\u5165|\\u5df2\\u590d\\u5236|Filled|Copied)$|^(?:\\u00d7\\s*)?(?:\\u9000\\u56de|Undo)$/i.test((leaves[k].textContent||'').trim())){leaves[k].textContent=leaves[k].getAttribute('data-cd-init-badge')||'\\u586b\\u5165';leaves[k].classList.remove('done','selected','is-selected','active','filled','is-filled');leaves[k].style.background='';leaves[k].style.color='';leaves[k].style.borderColor='';}}}" +
    "}" +
    "function bindUndoHoverHint(btn,badge,filledText,undoText){" +
    "if(!btn||btn._cdHoverUndoBound)return;" +
    "btn._cdHoverUndoBound=true;" +
    "btn.addEventListener('mouseenter',function(){if(btn.getAttribute('data-cd-sel')==='1'&&badge&&badge.isConnected)badge.textContent=undoText;});" +
    "btn.addEventListener('mouseleave',function(){if(btn.getAttribute('data-cd-sel')==='1'&&badge&&badge.isConnected)badge.textContent=filledText;});" +
    "}" +
    "function applyBtnSelectedUI(btn){" +
    "if(!btn||!btn.isConnected)return;" +
    "btn.setAttribute('data-cd-sel','1');" +
    "var custRow=findNativeCustomRow(btn);" +
    "if(custRow)custRow.setAttribute('data-cd-sel','1');" +
    "if(btn.classList.contains('cd-cust-btn')){" +
    "var ib=btn.getAttribute('data-cd-init-badge')||'\\u586b\\u5165';" +
    "var fTxt=/Fill|Click/i.test(ib)?'\\u2713 Filled':'\\u2713 \\u5df2\\u586b\\u5165';" +
    "var uTxt=/Fill|Click/i.test(ib)?'\\u00d7 Undo':'\\u00d7 \\u9000\\u56de';" +
    "btn.textContent=fTxt;" +
    "bindUndoHoverHint(btn,btn,fTxt,uTxt);" +
    "return;" +
    "}" +
    "if(btn.hasAttribute('data-cd-init-label')||(custRow&&!btn.children.length)){" +
    "var il=btn.getAttribute('data-cd-init-label')||'\\u586b\\u5165';" +
    "var nf=/Fill|Click/i.test(il)?'\\u2713 Filled':'\\u2713 \\u5df2\\u586b\\u5165';" +
    "var nu=/Fill|Click/i.test(il)?'\\u00d7 Undo':'\\u00d7 \\u9000\\u56de';" +
    "btn.textContent=nf;btn.classList.add('done','selected','is-selected','filled');" +
    "if(custRow)bindUndoHoverHint(btn,btn,nf,nu);" +
    "return;" +
    "}" +
    "btn.classList.add('selected','is-selected','filled','done');btn.setAttribute('data-selected','true');btn.setAttribute('data-filled','1');" +
    "var badge=btn.querySelector('.status-pill,.status,[data-cd-init-badge],.opt-status,.fill-pill');" +
    "if(!badge){var leaves=btn.querySelectorAll('span,div');for(var i=leaves.length-1;i>=0;i--){if(!leaves[i].children.length&&/^(?:(?:\\+\\s*)?\\u586b\\u5165(?:\\u5bf9\\u8bdd\\u6846)?|\\u5355\\u51fb\\u586b\\u5165|(?:\\u2713\\s*)?\\u5df2\\u586b\\u5165|(?:\\u2713\\s*)?\\u5df2\\u590d\\u5236|(?:\\u00d7\\s*)?\\u9000\\u56de|Click to fill|Fill|(?:\\u2713\\s*)?Filled|(?:\\u00d7\\s*)?Undo)$/i.test((leaves[i].textContent||'').trim())){badge=leaves[i];break;}}}" +
    "if(badge){" +
    "var curT=(badge.textContent||'').trim();" +
    "if(!badge.hasAttribute('data-cd-init-badge')&&!/^(?:\\u2713|\\u00d7)|^(?:\\u5df2\\u586b\\u5165|\\u9000\\u56de|Filled|Undo)$/i.test(curT))badge.setAttribute('data-cd-init-badge',curT||'\\u586b\\u5165');" +
    "var initB=badge.getAttribute('data-cd-init-badge')||'';" +
    "var filledLbl=/Click|Fill/i.test(initB)?'\\u2713 Filled':'\\u2713 \\u5df2\\u586b\\u5165';" +
    "var undoLbl=/Click|Fill/i.test(initB)?'\\u00d7 Undo':'\\u00d7 \\u9000\\u56de';" +
    "badge.textContent=filledLbl;" +
    "badge.classList.add('done','selected','is-selected','filled');" +
    "bindUndoHoverHint(btn,badge,filledLbl,undoLbl);" +
    "}" +
    "}" +
    "function syncDecisionStatusBar(){" +
    "var stEl=document.querySelector('#status,.status:not(.opt-status):not(.status-pill)');" +
    "if(!stEl||stEl.closest('button'))return;" +
    "var keys=Object.keys(selectedByGroup);var cnt=0;" +
    "for(var i=0;i<keys.length;i++){if(selectedByGroup[keys[i]])cnt++;}" +
    "var isEn=/^en/i.test(document.documentElement.lang||'')&&!/[\\u4e00-\\u9fff]/.test(document.body.textContent||'');" +
    "if(cnt>0){" +
    "if(getSubCards().length>=2)stEl.textContent=isEn?('Filled '+cnt+' decisions (click selected item or edit composer to remove)'):('\\u5df2\\u7ec4\\u5408\\u586b\\u5165 '+cnt+' \\u9879\\u51b3\\u5b9a\\uff0c\\u53ef\\u76f4\\u63a5\\u56de\\u8f66\\u53d1\\u9001\\uff1b\\u518d\\u6b21\\u70b9\\u51fb\\u5df2\\u9009\\u9879\\u53ef\\u53d6\\u6d88');" +
    "else stEl.textContent=isEn?'Filled decision into composer (click again to undo)':'\\u5df2\\u586b\\u5165\\u5f53\\u524d\\u65b9\\u6848\\uff0c\\u53ef\\u76f4\\u63a5\\u56de\\u8f66\\u53d1\\u9001\\uff1b\\u518d\\u6b21\\u70b9\\u51fb\\u53ef\\u53d6\\u6d88';" +
    "}else{" +
    "stEl.textContent=stEl.getAttribute('data-cd-init-status')||(isEn?'Click any option to fill composer':'\\u5355\\u51fb\\u4efb\\u610f\\u9879\\u7acb\\u5373\\u586b\\u5165\\u5e95\\u90e8\\u5bf9\\u8bdd\\u6846\\uff1b\\u518d\\u6b21\\u70b9\\u51fb\\u53ef\\u53d6\\u6d88');" +
    "}" +
    "}" +
    "function syncClearSelBtnVisibility(){" +
    "var cb=document.querySelector('.cd-clear-sel-btn');if(!cb)return;" +
    "var hasAny=Object.keys(selectedByGroup).length>0||!!document.querySelector('[data-cd-sel=\"1\"]');" +
    "if(hasAny)cb.setAttribute('data-cd-vis','1');else cb.removeAttribute('data-cd-vis');" +
    "}" +
    "function resetAllOptionUI(){" +
    "if(!document.body)return;" +
    "var all=document.body.querySelectorAll('.opt-btn,[data-opt],.opt,.option,.cd-cust-btn,button,[data-cd-init-label],.selected,.is-selected,.filled,.is-filled,.done,[data-selected=\"true\"],[data-filled=\"1\"],[data-cd-sel=\"1\"]');" +
    "for(var i=0;i<all.length;i++){var el=all[i];if(!el.classList.contains('cd-clear-sel-btn')&&!isDismissBtn(el)&&!el.hasAttribute('data-cd-turn-chip'))clearBtnSelectedUI(el);}" +
    "}" +
    "function matchBtnForSlot(subGroup,promptText){" +
    "if(!document.body)return null;" +
    "if(subGroup==='__ALL__')return document.querySelector('#recAll,.rec-all,#btnAllRec,.quick-all,[data-opt=\"ALL\"],[data-act=\"fill-all\"]')||(function(){var bs=document.body.querySelectorAll('button');for(var i=0;i<bs.length;i++){if(isBulkAllEl(bs[i]))return bs[i];}return null;})();" +
    "if(subGroup==='__CUSTOM__')return document.querySelector('#customBtn,.custom-btn,.custom-send,.custom-row button');" +
    "getSubCards();" +
    "var scope=document.querySelector('[data-cd-subcard-id=\"'+subGroup+'\"]')||document.body;" +
    "var txt=String(promptText||'');" +
    "var custRow=scope.querySelector('.cd-cust-row[data-cd-cust-sg=\"'+subGroup+'\"],[data-cd-native-cust=\"1\"],.custom-row,.other-row,.cust-row')||document.querySelector('.cd-cust-row[data-cd-cust-sg=\"'+subGroup+'\"]');" +
    "if(custRow&&(/\\u5176\\u4ed6(?:\\uff08\\u81ea\\u5b9a\\u4e49\\uff09|\\(\\u81ea\\u5b9a\\u4e49\\))?[:\\uff1a]|\\u81ea\\u5b9a\\u4e49(?:\\u5904\\u7406|\\u51b3\\u5b9a)?[:\\uff1a]|Other(?: \\(Custom\\))?:|Custom:/i.test(txt)||custRow._cdLastCustomPrompt===txt)){" +
    "var cinp=custRow.querySelector('.cd-cust-inp,input,textarea');" +
    "if(cinp&&!cinp.value){var cm=/(?:\\u5176\\u4ed6(?:\\uff08\\u81ea\\u5b9a\\u4e49\\uff09|\\(\\u81ea\\u5b9a\\u4e49\\))?|\\u81ea\\u5b9a\\u4e49(?:\\u5904\\u7406|\\u51b3\\u5b9a)?|Other(?: \\(Custom\\))?|Custom)[:\\uff1a]\\s*([^\\n]+)$/.exec(txt);if(cm)cinp.value=cm[1].trim();}" +
    "return custRow.querySelector('.cd-cust-btn,#customBtn,.custom-btn,.custom-send,.other-btn,button,[role=\"button\"]');" +
    "}" +
    "var cands=scope.querySelectorAll('.opt-btn,[data-opt],.opt,.option,button');" +
    "var pfxNum=/^pfx(\\d+)$/.exec(subGroup||'');" +
    "var best=null,bestScore=0;" +
    "for(var i=0;i<cands.length;i++){" +
    "var b=cands[i];if(b.classList.contains('cd-cust-btn')||b.classList.contains('cd-clear-sel-btn')||isDismissBtn(b)||isBulkAllEl(b)||isCustomRowEl(b))continue;" +
    "var dt=getOptPrompt(b,scope);" +
    "if(dt&&txt&&(txt.indexOf(dt)!==-1||dt.indexOf(txt)!==-1))return b;" +
    "var oc=getOptCode(b);" +
    "if(pfxNum&&(!oc||oc.num!==pfxNum[1]))continue;" +
    "if(oc&&txt){" +
    "var re=new RegExp('(?:^|[\\\\s\\\\n(\\\\uff08\\\\u9009])'+oc.full+'(?=$|[\\\\s:\\\\uff1a)\\\\uff09.,\\\\uff0c])','i');" +
    "if(re.test(txt))return b;" +
    "}" +
    "var ttlEl=b.querySelector('.opt-main,.opt-title,strong,b')||b;" +
    "var ttl=(ttlEl.textContent||'').replace(/^\\s*[(\\uff08]?\\s*(?:\\u63a8\\u8350|Recommended)\\s*[)\\uff09]?\\s*/i,'').trim();" +
    "if(ttl&&txt){" +
    "var segs=ttl.split(/[\\s,\\uff0c.\\u3002;\\uff1b()/\\u2014-]+/);var sc=0;" +
    "for(var w=0;w<segs.length;w++){if(segs[w].length>=2&&txt.indexOf(segs[w])!==-1)sc+=segs[w].length;}" +
    "if(sc>bestScore){bestScore=sc;best=b;}" +
    "}" +
    "}" +
    "return bestScore>=3?best:null;" +
    "}" +
    "function reconcileMultiSelectDOM(activeGroups,activeSlots,composerText){" +
    "if(!document.body||document.querySelector('[data-cd-turn-wrapup=\"1\"],.suggested-card,#cardB,[data-proposed-task-state]'))return;" +
    "rememberInitialOptionBadges();" +
    "var act=Array.isArray(activeGroups)?activeGroups.slice():[];" +
    "if(Array.isArray(activeSlots)){" +
    "for(var i=0;i<activeSlots.length;i++){" +
    "var sl=activeSlots[i];if(!sl||!sl.subGroup)continue;" +
    "var matched=matchBtnForSlot(sl.subGroup,sl.text||'');" +
    "if(matched)selectedByGroup[sl.subGroup]=matched;" +
    "}" +
    "}" +
    "if(!act.length&&typeof composerText==='string'&&/\\S/.test(composerText)&&isDecisionCardDom()){" +
    "var cNorm=composerText.replace(/\\r\\n/g,'\\n');" +
    "var bulkBtn=matchBtnForSlot('__ALL__','');" +
    "var bulkDt=bulkBtn?getOptPrompt(bulkBtn,document.body):'';" +
    "var bulkNl=bulkDt.indexOf('\\n');" +
    "var bulkL0=bulkNl>=8?bulkDt.slice(0,bulkNl).trim():'';" +
    "if(bulkBtn&&((bulkDt&&cNorm.indexOf(bulkDt)!==-1)||(bulkL0&&cNorm.indexOf(bulkL0)!==-1))){" +
    "act=['__ALL__'];selectedByGroup['__ALL__']=bulkBtn;" +
    "}else{" +
    "var scList=getSubCards();" +
    "var boxes=scList.length>=2?scList:[document.body];" +
    "for(var bi=0;bi<boxes.length;bi++){" +
    "var bx=boxes[bi];var sgKey=scList.length>=2?(bx.getAttribute('data-cd-subcard-id')||('sc'+bi)):'sc0';" +
    "var candsIn=bx.querySelectorAll('.opt-btn,[data-opt],.opt,.option,button');var hitB=null,leadHitIdx=-1,leadStr='';" +
    "for(var ci=0;ci<candsIn.length;ci++){" +
    "var ob=candsIn[ci];if(ob.classList.contains('cd-cust-btn')||ob.classList.contains('cd-clear-sel-btn')||isDismissBtn(ob)||isBulkAllEl(ob)||isCustomRowEl(ob))continue;" +
    "var odt=getOptPrompt(ob,bx);" +
    "if(!odt)continue;" +
    "if(cNorm.indexOf(odt)!==-1){hitB=ob;break;}" +
    "var onl=odt.indexOf('\\n');if(onl>=8&&leadHitIdx===-1){var ol0=odt.slice(0,onl).trim();var li=cNorm.indexOf(ol0);if(li!==-1){leadHitIdx=li;leadStr=ol0;}}" +
    "}" +
    "if(!hitB&&leadHitIdx===-1){" +
    "var bh0=extractSubCardHeader(bx,bi,scList.length);" +
    "if(bh0){var bhi=cNorm.indexOf(bh0);if(bhi===-1){var bhCore=bh0.replace(/[:\\uff1a]$/,'').trim();if(bhCore)bhi=cNorm.indexOf(bhCore);}if(bhi!==-1){leadHitIdx=bhi;leadStr=bh0;}}" +
    "}" +
    "if(!hitB&&leadHitIdx!==-1){" +
    "var blkEnd=cNorm.indexOf('\\n\\n',leadHitIdx);" +
    "var seg=cNorm.slice(leadHitIdx,blkEnd!==-1?blkEnd:(leadHitIdx+leadStr.length+260));" +
    "hitB=matchBtnForSlot(sgKey,seg);" +
    "}" +
    "if(!hitB){var crw=bx.querySelector('.cd-cust-row,[data-cd-native-cust=\"1\"],.custom-row,.other-row,.cust-row');if(crw&&crw._cdLastCustomPrompt&&cNorm.indexOf(crw._cdLastCustomPrompt)!==-1)hitB=crw.querySelector('.cd-cust-btn,#customBtn,.custom-btn,.custom-send,.other-btn,button,[role=\"button\"]');}" +
    "if(hitB){act.push(sgKey);selectedByGroup[sgKey]=hitB;}" +
    "}" +
    "}" +
    "}" +
    "resetAllOptionUI();" +
    "var nextMap={};" +
    "for(var g=0;g<act.length;g++){" +
    "var sg=act[g];var btn=selectedByGroup[sg];" +
    "if(btn&&btn.isConnected){nextMap[sg]=btn;applyBtnSelectedUI(btn);}" +
    "}" +
    "selectedByGroup=nextMap;" +
    "syncClearSelBtnVisibility();" +
    "syncDecisionStatusBar();" +
    "}" +
    "function upgradeDecisionCustomInputs(){" +
    "if(!document.body||!isDecisionCardDom()||document.body.getAttribute('data-cd-cust-upgraded')==='1')return;" +
    "document.body.setAttribute('data-cd-cust-upgraded','1');" +
    "var isEn=/^en/i.test(document.documentElement.lang||'')&&!/[\\u4e00-\\u9fff]/.test(document.body.textContent||'');" +
    "var headBar=document.querySelector('.bar,.head,.topbar,.card-head,header');" +
    "if(headBar&&!headBar.querySelector('.cd-clear-sel-btn')){" +
    "var clrBtn=document.createElement('button');clrBtn.type='button';clrBtn.className='cd-clear-sel-btn';" +
    "clrBtn.textContent=isEn?'\\u21ba Reset':'\\u21ba \\u6e05\\u7a7a\\u5df2\\u9009';" +
    "clrBtn.addEventListener('click',function(ev){ev.preventDefault();ev.stopPropagation();selectedByGroup={};resetAllOptionUI();syncClearSelBtnVisibility();syncDecisionStatusBar();var allC=collectBoxCandidates(document.body);var bk=matchBtnForSlot('__ALL__','');var bdt=bk?getOptPrompt(bk,document.body):'';if(bdt&&allC.indexOf(bdt)===-1)allC.push(bdt);try{window.parent.postMessage({type:'cd-fill-composer',mode:'clear-card',text:'__CLEAR__',candidates:allC,replace:true,sig:SIG},'*');}catch(e){}});" +
    "headBar.appendChild(clrBtn);" +
    "}" +
    "var subCards=getSubCards();" +
    "var targets=subCards.length>=2?subCards:[document.body];" +
    "for(var idx=0;idx<targets.length;idx++){" +
    "var box=targets[idx];" +
    "if(box.querySelector('.cd-cust-row,.custom-row,.other-row,.cust-row,[data-cd-native-cust=\"1\"],input:not([type=\"hidden\"]):not([type=\"checkbox\"]):not([type=\"radio\"]),textarea'))continue;" +
    "var sgId=subCards.length>=2?(box.getAttribute('data-cd-subcard-id')||('sc'+idx)):'sc0';" +
    "var candBtns=box.querySelectorAll('.opt-btn,[data-opt],.opt,.option,.choice,button');var firstBtn=null,boxPrompts=[];" +
    "for(var b=0;b<candBtns.length;b++){var cb=candBtns[b];if(cb.classList.contains('cd-clear-sel-btn')||isDismissBtn(cb)||isBulkAllEl(cb)||isCustomRowEl(cb))continue;if(!firstBtn)firstBtn=cb;var dp=getOptPrompt(cb,box);if(dp)boxPrompts.push(dp);}" +
    "if(!firstBtn)continue;" +
    "var optsHost=firstBtn.parentElement||box;" +
    "var subjPrefix=deriveBoxCustomPrefix(box,idx,Math.max(1,subCards.length));" +
    "var sampleBadge=firstBtn.querySelector('.status,.status-pill,[data-cd-init-badge]');" +
    "var initFillLbl=sampleBadge?((sampleBadge.getAttribute('data-cd-init-badge')||sampleBadge.textContent||'').trim()||'\\u586b\\u5165'):(isEn?'Fill':'\\u586b\\u5165');" +
    "if(/\\u2713|\\u5df2\\u586b\\u5165|Filled/i.test(initFillLbl))initFillLbl=isEn?'Fill':'\\u586b\\u5165';" +
    "var row=document.createElement('div');row.className='cd-cust-row';row.setAttribute('data-cd-cust-sg',sgId);" +
    "var codeSp=document.createElement('span');codeSp.className='cd-cust-code';codeSp.textContent=isEn?'Other':'\\u5176\\u4ed6';" +
    "var inp=document.createElement('input');inp.type='text';inp.className='cd-cust-inp';inp.placeholder=isEn?'Type custom decision (Enter to fill)\\u2026':'\\u8f93\\u5165\\u672c\\u9898\\u81ea\\u5b9a\\u4e49\\u5904\\u7406\\u610f\\u89c1\\uff08\\u56de\\u8f66\\u586b\\u5165\\uff0c\\u518d\\u70b9\\u9000\\u56de\\uff09\\u2026';" +
    "var actB=document.createElement('button');actB.type='button';actB.className='cd-cust-btn';actB.setAttribute('data-cd-init-badge',initFillLbl);actB.textContent=initFillLbl;" +
    "row.appendChild(codeSp);row.appendChild(inp);row.appendChild(actB);optsHost.appendChild(row);" +
    "(function(rRef,iRef,bRef,sgRef,pfxRef,baseCands,scLen,boxRef,idxRef){" +
    "function fireCustom(fromBtnClick){" +
    "var val=(iRef.value||'').trim();" +
    "var curSel=bRef.getAttribute('data-cd-sel')==='1';" +
    "if(!val){if(curSel&&rRef._cdLastCustomPrompt){var gc0=baseCands.concat([rRef._cdLastCustomPrompt]);lastActEl=bRef;pendingClick={subGroup:sgRef,btn:bRef};try{window.parent.postMessage({type:'cd-embed-preclick',subGroup:sgRef,subCardCount:scLen,wasSelected:true,groupCandidates:gc0},'*');window.parent.postMessage({type:'cd-fill-composer',text:rRef._cdLastCustomPrompt,candidates:gc0,toggleOff:true,replace:true},'*');}catch(e){}}else{iRef.focus();}return;}" +
    "var full=pfxRef?(pfxRef+val):val;" +
    "var wantToggleOff=!!(fromBtnClick&&curSel&&rRef._cdLastCustomPrompt===full);" +
    "var cands=rRef._cdLastCustomPrompt?baseCands.concat([rRef._cdLastCustomPrompt]):baseCands;" +
    "rRef._cdLastCustomPrompt=full;" +
    "lastActEl=bRef;pendingClick={subGroup:sgRef,btn:bRef};" +
    "try{window.parent.postMessage({type:'cd-embed-preclick',subGroup:sgRef,subCardCount:scLen,wasSelected:wantToggleOff,wasCustomInput:true,groupCandidates:cands,groupHeader:extractSubCardHeader(boxRef,idxRef,scLen),sig:SIG},'*');window.parent.postMessage({type:'cd-fill-composer',subGroup:sgRef,subCardCount:scLen,text:full,candidates:cands,groupCandidates:cands,toggleOff:wantToggleOff,replace:true,sig:SIG},'*');if(!wantToggleOff)window.parent.postMessage({type:'PROMPT',prompt:full,_cdFallback:true},'*');}catch(e){}" +
    "}" +
    "rRef.addEventListener('click',function(ev){if(ev.target!==bRef&&ev.target!==iRef)iRef.focus();});" +
    "bRef.addEventListener('click',function(ev){ev.preventDefault();ev.stopPropagation();fireCustom(true);});" +
    "iRef.addEventListener('keydown',function(ev){if(ev.key==='Enter'&&!ev.isComposing){ev.preventDefault();ev.stopPropagation();fireCustom(false);}});" +
    "})(row,inp,actB,sgId,subjPrefix,boxPrompts,Math.max(1,subCards.length),box,idx);" +
    "}" +
    "postResize();" +
    "}" +
    "function extractFallbackAction(el,ev){" +
    "if(!el||!el.getAttribute||isDismissBtn(el))return null;" +
    "var txt=(el.getAttribute('data-prompt')||el.getAttribute('data-chip-prompt')||el.getAttribute('data-text')||el.getAttribute('data-fill')||'').trim();" +
    "if(!txt){var row=resolveTaskRow(el);if(row&&isExecWordBtn(el))txt=(row.getAttribute('data-prompt')||'').trim();}" +
    "if(!txt)return null;" +
    "var mode='';" +
    "if(el.getAttribute('data-prefill')==='1'||(ev&&(ev.ctrlKey||ev.metaKey)))mode='prefill';" +
    "else if(el.hasAttribute('data-cd-turn-chip')||(el.matches&&el.matches('.chip,.next-step-chip,[data-chip-prompt],.chip-primary,.chip-pri,.chip-sec'))||isExecWordBtn(el)){" +
    "var act=(el.getAttribute('data-act')||'').toLowerCase();" +
    "var btTxt=(el.textContent||'').replace(/\\s+/g,' ').trim();" +
    "mode=(act==='new'||/^(\\u542f\\u52a8|Start)$/i.test(btTxt))?'new-conversation':'send';" +
    "}" +
    "return mode?{text:txt,mode:mode}:null;" +
    "}" +
    "function deriveBoxCustomPrefix(box,subIdx,subCount){" +
    "var isEn=/^en/i.test(document.documentElement.lang||'')&&!/[\\u4e00-\\u9fff]/.test(document.body.textContent||'');" +
    "var hdr=extractSubCardHeader(box,subIdx,subCount);" +
    "var cLbl=isEn?'Custom: ':(/\\uff1a$/.test(hdr)?'\\u81ea\\u5b9a\\u4e49\\uff1a':'\\u81ea\\u5b9a\\u4e49: ');" +
    "if(hdr)return hdr+'\\n'+cLbl;" +
    "return cLbl;" +
    "}" +
    "function fireNativeCustomRow(custRow,fromBtnClick){" +
    "if(!custRow)return false;" +
    "var inp=custRow.querySelector('input:not([type=\"hidden\"]):not([type=\"checkbox\"]):not([type=\"radio\"]),textarea');" +
    "var btn=custRow.querySelector('#customBtn,.custom-btn,.custom-send,.other-btn,button,[role=\"button\"]')||custRow;" +
    "if(!inp)return false;" +
    "var info=resolveSubCardInfo(btn);" +
    "var box=info.box||custRow.parentElement||document.body;" +
    "var sg=info.subGroup||'sc0';" +
    "var sIdx=typeof info.subIndex==='number'?info.subIndex:0;" +
    "var scLen=info.subCardCount||1;" +
    "var val=(inp.value||'').trim();" +
    "var curSel=!!(btn.getAttribute('data-cd-sel')==='1'||selectedByGroup[sg]===btn);" +
    "var baseCands=collectBoxCandidates(box);" +
    "var gHdr=extractSubCardHeader(box,sIdx,scLen);" +
    "if(!val){" +
    "if(curSel&&custRow._cdLastCustomPrompt){" +
    "lastActEl=btn;pendingClick={subGroup:sg,btn:btn};" +
    "try{window.parent.postMessage({type:'cd-embed-preclick',subGroup:sg,subCardCount:scLen,wasSelected:true,wasCustomInput:true,groupCandidates:baseCands,groupHeader:gHdr,sig:SIG},'*');window.parent.postMessage({type:'cd-fill-composer',subGroup:sg,subCardCount:scLen,groupHeader:gHdr,text:custRow._cdLastCustomPrompt,candidates:baseCands,groupCandidates:baseCands,toggleOff:true,replace:true,sig:SIG},'*');}catch(e){}" +
    "}else{inp.focus();}" +
    "return true;" +
    "}" +
    "var pfx=deriveBoxCustomPrefix(box,sIdx,scLen);" +
    "var full=pfx?(pfx+val):val;" +
    "var wantToggleOff=!!(fromBtnClick&&curSel&&custRow._cdLastCustomPrompt===full);" +
    "var cands=custRow._cdLastCustomPrompt&&baseCands.indexOf(custRow._cdLastCustomPrompt)===-1?baseCands.concat([custRow._cdLastCustomPrompt]):baseCands;" +
    "custRow._cdLastCustomPrompt=full;" +
    "lastActEl=btn;pendingClick={subGroup:sg,btn:btn};" +
    "try{window.parent.postMessage({type:'cd-embed-preclick',subGroup:sg,subCardCount:scLen,wasSelected:wantToggleOff,wasCustomInput:true,groupCandidates:cands,groupHeader:gHdr,sig:SIG},'*');window.parent.postMessage({type:'cd-fill-composer',subGroup:sg,subCardCount:scLen,groupHeader:gHdr,text:full,candidates:cands,groupCandidates:cands,toggleOff:wantToggleOff,replace:true,sig:SIG},'*');if(!wantToggleOff)window.parent.postMessage({type:'PROMPT',prompt:full,_cdFallback:true},'*');}catch(e){}" +
    "return true;" +
    "}" +
    "window.addEventListener('click',function(ev){" +
    "var t=ev.target;if(!t)return;" +
    "if(t.closest&&t.closest('.cd-cust-row,.cd-clear-sel-btn'))return;" +
    "if(isDecisionCardDom()){" +
    "var rawCr=findNativeCustomRow(t);" +
    "if(rawCr){" +
    "if(t.tagName==='INPUT'||t.tagName==='TEXTAREA')return;" +
    "var crBtn=t.closest&&t.closest('button,[role=\"button\"],.custom-btn,#customBtn,.custom-send,.other-btn');" +
    "if(crBtn&&fireNativeCustomRow(rawCr,true)){ev.preventDefault();ev.stopPropagation();if(ev.stopImmediatePropagation)ev.stopImmediatePropagation();return;}" +
    "}" +
    "var candAct=(t.closest&&t.closest('button,[role=\"button\"],[data-act],[data-chip-prompt],[data-prompt],[data-text],[data-val],.opt-btn,[data-opt],.opt,.option,label,[onclick]'))||t;" +
    "var bulkEl=isBulkAllEl(candAct);" +
    "if(bulkEl){" +
    "var scs=getSubCards();" +
    "if(scs.length>=2){" +
    "var recItems=[];" +
    "for(var ri=0;ri<scs.length;ri++){" +
    "var scBox=scs[ri];var rsg=scBox.getAttribute('data-cd-subcard-id')||('sc'+ri);" +
    "var rBtn=scBox.querySelector('.opt.rec,.opt-btn.rec,[data-rec=\"1\"],.rec');if(!rBtn){var rbs=scBox.querySelectorAll('.opt-btn,[data-opt],.opt,.option,button');for(var rj=0;rj<rbs.length;rj++){if(!rbs[rj].classList.contains('cd-cust-btn')&&!rbs[rj].classList.contains('cd-clear-sel-btn')&&!isDismissBtn(rbs[rj])&&!isBulkAllEl(rbs[rj])&&!isCustomRowEl(rbs[rj])){rBtn=rbs[rj];break;}}}" +
    "var rp=rBtn?getOptPrompt(rBtn,scBox):'';" +
    "if(rBtn&&rp)recItems.push({subGroup:rsg,btn:rBtn,text:rp,groupCandidates:collectBoxCandidates(scBox)});" +
    "}" +
    "if(recItems.length>=2){" +
    "ev.preventDefault();ev.stopPropagation();if(ev.stopImmediatePropagation)ev.stopImmediatePropagation();" +
    "lastActEl=bulkEl;" +
    "var allAlready=true;" +
    "for(var ai=0;ai<recItems.length;ai++){if(selectedByGroup[recItems[ai].subGroup]!==recItems[ai].btn&&recItems[ai].btn.getAttribute('data-cd-sel')!=='1'){allAlready=false;break;}}" +
    "if(allAlready){" +
    "selectedByGroup={};resetAllOptionUI();syncClearSelBtnVisibility();syncDecisionStatusBar();" +
    "try{window.parent.postMessage({type:'cd-fill-composer',mode:'clear-card',text:'__CLEAR__',candidates:collectBoxCandidates(document.body),replace:true,sig:SIG},'*');}catch(e){}" +
    "}else{" +
    "selectedByGroup={};resetAllOptionUI();" +
    "for(var si=0;si<recItems.length;si++){selectedByGroup[recItems[si].subGroup]=recItems[si].btn;applyBtnSelectedUI(recItems[si].btn);}" +
    "syncClearSelBtnVisibility();syncDecisionStatusBar();" +
    "try{window.parent.postMessage({type:'cd-fill-composer',mode:'fill-batch-slots',batchSlots:recItems.map(function(x){return{subGroup:x.subGroup,text:x.text,groupCandidates:x.groupCandidates};}),subCardCount:scs.length,replace:true,sig:SIG},'*');}catch(e){}" +
    "}" +
    "return;" +
    "}" +
    "}" +
    "}else if(!isDismissBtn(candAct)&&!candAct.classList.contains('cd-clear-sel-btn')&&!isCustomRowEl(candAct)){" +
    "var dInfo=resolveSubCardInfo(candAct);" +
    "var dBtn=dInfo.btn||candAct;" +
    "var dPrompt=getOptPrompt(dBtn,dInfo.box);" +
    "if(dPrompt){" +
    "ev.preventDefault();ev.stopPropagation();if(ev.stopImmediatePropagation)ev.stopImmediatePropagation();" +
    "lastActEl=dBtn;" +
    "var dWasSel=!!(selectedByGroup[dInfo.subGroup]===dBtn||dBtn.getAttribute('data-cd-sel')==='1');" +
    "var dCands=(dInfo.box&&dInfo.subGroup!=='__ALL__'&&dInfo.subGroup!=='__CUSTOM__')?collectBoxCandidates(dInfo.box):collectBoxCandidates(document.body);" +
    "pendingClick={subGroup:dInfo.subGroup,btn:dBtn};" +
    "try{window.parent.postMessage({type:'cd-embed-preclick',subGroup:dInfo.subGroup,subCardCount:dInfo.subCardCount,wasSelected:dWasSel,groupCandidates:dCands,sig:SIG},'*');window.parent.postMessage({type:'cd-fill-composer',subGroup:dInfo.subGroup,subCardCount:dInfo.subCardCount,text:dPrompt,candidates:dCands,groupCandidates:dCands,toggleOff:dWasSel,replace:true,sig:SIG},'*');}catch(e){}" +
    "return;" +
    "}" +
    "}" +
    "}" +
    "lastActEl=(t.closest&&t.closest('button,[role=\"button\"],[data-act],[data-chip-prompt],[data-prompt],[data-text],.opt-btn,[data-opt],.opt,.option,label,[onclick]'))||t;" +
    "var info=resolveSubCardInfo(lastActEl);" +
    "var hitB=info.btn||lastActEl;" +
    "var wasSel=!!(hitB&&(hitB.getAttribute('data-cd-sel')==='1'||selectedByGroup[info.subGroup]===hitB));" +
    "var grpCands=(info.box&&info.subGroup!=='__ALL__'&&info.subGroup!=='__CUSTOM__')?collectBoxCandidates(info.box):null;" +
    "var grpHdr=(info.box&&info.subGroup!=='__ALL__')?extractSubCardHeader(info.box,info.subIndex,info.subCardCount):'';" +
    "var fb=extractFallbackAction(lastActEl,ev);" +
    "pendingClick={subGroup:info.subGroup,btn:hitB};" +
    "try{window.parent.postMessage({type:'cd-embed-preclick',subGroup:info.subGroup,subCardCount:info.subCardCount,wasSelected:wasSel,wasCustomInput:!!info.isCustom,groupCandidates:grpCands,groupHeader:grpHdr,fallbackText:fb?fb.text:'',fallbackMode:fb?fb.mode:'',sig:SIG},'*');}catch(e){}" +
    "},true);" +
    "window.addEventListener('keydown',function(ev){" +
    "if(ev.key!=='Enter'||ev.isComposing)return;" +
    "var t=ev.target;if(!t)return;" +
    "if(isDecisionCardDom()&&t.closest){" +
    "var rawCr=findNativeCustomRow(t);" +
    "if(rawCr&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA')&&fireNativeCustomRow(rawCr,false)){ev.preventDefault();ev.stopPropagation();if(ev.stopImmediatePropagation)ev.stopImmediatePropagation();return;}" +
    "}" +
    "lastActEl=t;" +
    "var info=resolveSubCardInfo(t);" +
    "var kHdr=(info.box&&info.subGroup!=='__ALL__')?extractSubCardHeader(info.box,info.subIndex,info.subCardCount):'';" +
    "var fb=extractFallbackAction(t,ev);" +
    "pendingClick={subGroup:info.subGroup,btn:info.btn||t};" +
    "try{window.parent.postMessage({type:'cd-embed-preclick',subGroup:info.subGroup,subCardCount:info.subCardCount,wasCustomInput:!!info.isCustom,groupHeader:kHdr,fallbackText:fb?fb.text:'',fallbackMode:fb?fb.mode:'',sig:SIG},'*');}catch(e){}" +
    "},true);" +
    "function isDismissBtn(b){" +
    "if(!b)return false;" +
    "if(b.matches('[data-turn-dismiss],#dismissC,.icon-x,[data-act=\"dismiss\"]'))return true;" +
    "var al=(b.getAttribute('aria-label')||b.getAttribute('title')||'').toLowerCase();" +
    "if(/dismiss|close|\\u5173\\u95ed|\\u5ffd\\u7565/.test(al))return true;" +
    "var t=(b.textContent||'').trim();" +
    "return t==='\\u00d7'||t==='\\u2715'||t==='\\u2716'||t==='x'||t==='X'||(t===''&&!!b.querySelector('svg')&&b.getBoundingClientRect().width<=36);" +
    "}" +
    "function upgradeTurnWrapUp(){" +
    "if(!document.body||isDecisionCardDom())return;" +
    "var tw=document.querySelector('[data-turn-box],#cardC,.turn-box,.wrapup-card,[data-turn-next],[data-cd-turn-wrapup=\"1\"]');" +
    "if(!tw&&!document.querySelector('[data-proposed-task-state],.suggested-card,#cardB')&&!findTaskRows(document.body).length){" +
    "var allBtns=document.querySelectorAll('button');" +
    "for(var i=0;i<allBtns.length;i++){" +
    "var bt=allBtns[i];" +
    "if(bt.matches('[data-testid=\"next-step-chip\"],[data-chip-prompt],.next-step-chip,.chip-primary,.chip-pri')||/(?:Ctrl|Cmd|\\u2318)\\s*\\+?\\s*(?:\\u21b5|\\u23ce|Enter)/i.test(bt.textContent||'')){" +
    "var cur=bt;while(cur&&cur.parentElement&&cur.parentElement!==document.body&&!cur.parentElement.classList.contains('stack')){cur=cur.parentElement;}" +
    "tw=cur;break;" +
    "}" +
    "}" +
    "}" +
    "while(tw){" +
    "var twKids=visKids(tw);" +
    "if(twKids.length===1&&(twKids[0].tagName==='DIV'||twKids[0].tagName==='SECTION'||twKids[0].tagName==='ARTICLE'||twKids[0].tagName==='MAIN')){" +
    "tw.removeAttribute('data-cd-turn-wrapup');" +
    "tw.setAttribute('data-cd-turn-outer','1');" +
    "tw=twKids[0];" +
    "}else{break;}" +
    "}" +
    "if(!tw||tw.getAttribute('data-cd-tw-upgraded')==='1')return;" +
    "tw.setAttribute('data-cd-tw-upgraded','1');" +
    "var anc=tw.parentElement;" +
    "while(anc&&anc!==document.body){anc.removeAttribute('data-cd-turn-wrapup');if(visKids(anc).length===1)anc.setAttribute('data-cd-turn-outer','1');anc=anc.parentElement;}" +
    "tw.setAttribute('data-cd-turn-wrapup','1');" +
    "var btns=Array.prototype.slice.call(tw.querySelectorAll('button'));" +
    "var dis=null,chips=[];" +
    "for(var j=0;j<btns.length;j++){if(!dis&&isDismissBtn(btns[j]))dis=btns[j];else chips.push(btns[j]);}" +
    "if(dis){dis.setAttribute('data-cd-turn-dismiss','1');dis.style.position='';dis.style.top='';dis.style.right='';dis.innerHTML=X_SVG;dis.addEventListener('click',function(ev){ev.stopPropagation();hideBox(tw);checkRemaining();});}" +
    "var chipsRow=chips.length?chips[0].parentElement:null;" +
    "if(chipsRow)chipsRow.setAttribute('data-cd-turn-chips','1');" +
    "var isMac=/mac|iphone|ipad|ipod/i.test(navigator.userAgent||'');" +
    "var modLbl=isMac?'\\u2318':'Ctrl';" +
    "var priIdx=0;" +
    "for(var p=0;p<chips.length;p++){if(chips[p].matches('[data-cd-chip-primary=\"1\"],.chip-primary,.chip-pri,.primary,[data-primary=\"1\"]')){priIdx=p;break;}}" +
    "for(var c=0;c<chips.length;c++){" +
    "var ch=chips[c];ch.setAttribute('data-cd-turn-chip','1');" +
    "if(c===priIdx){" +
    "ch.setAttribute('data-cd-chip-primary','1');" +
    "var kbds=ch.querySelectorAll('kbd,.kbd,.kbd-row,.cd-sc,[data-cds=\"Shortcut\"]');" +
    "for(var k=0;k<kbds.length;k++)kbds[k].remove();" +
    "var rawLbl=(ch.textContent||'').replace(/\\s*(?:Ctrl|Cmd|\\u2318|\\u2303)\\s*\\+?\\s*(?:\\u21b5|\\u23ce|Enter)\\s*$/i,'').trim();" +
    "if(rawLbl){ch.setAttribute('data-cd-has-sc','1');ch.innerHTML='<span class=\"cd-chip-lbl\"></span><span class=\"cd-sc\" aria-hidden=\"true\"><kbd class=\"cd-kbd\">'+modLbl+'</kbd><kbd class=\"cd-kbd cd-kbd-sq\">\\u21b5</kbd></span>';ch.querySelector('.cd-chip-lbl').textContent=rawLbl;}" +
    "}" +
    "(function(chipRef){chipRef.addEventListener('click',function(ev){if(ev.ctrlKey||ev.metaKey)return;window.setTimeout(function(){hideBox(tw);checkRemaining();},0);});})(ch);" +
    "}" +
    "var recapEl=tw.querySelector('[data-turn-recap],.tb-recap,.recap');" +
    "var askEl=tw.querySelector('[data-turn-ask],.tb-ask,.ask,.question');" +
    "if(!recapEl&&!askEl){" +
    "var cands=tw.querySelectorAll('p,div,h1,h2,h3,h4');var leaves=[];" +
    "for(var m=0;m<cands.length;m++){" +
    "var el=cands[m];" +
    "if(el===tw||el===chipsRow||(chipsRow&&(el.contains(chipsRow)||chipsRow.contains(el)))||(dis&&dis.contains(el)))continue;" +
    "var hasBlockChild=false;for(var q=0;q<el.children.length;q++){var tag=el.children[q].tagName;if((tag==='P'||tag==='DIV')&&el.children[q]!==dis&&(el.children[q].textContent||'').trim()){hasBlockChild=true;break;}}" +
    "if(!hasBlockChild&&(el.textContent||'').trim())leaves.push(el);" +
    "}" +
    "if(leaves.length>=2){recapEl=leaves[0];askEl=leaves[1];}else if(leaves.length===1){askEl=leaves[0];}" +
    "}" +
    "var recapOldPar=recapEl?recapEl.parentElement:null;" +
    "if(recapEl)recapEl.setAttribute('data-cd-turn-recap','1');" +
    "if(askEl)askEl.setAttribute('data-cd-turn-ask','1');" +
    "var isAfterAns=root&&root.getAttribute('data-cd-after-answer')==='1';" +
    "if(isAfterAns&&recapEl&&askEl){hideBox(recapEl);}" +
    "var leadEl=(!isAfterAns&&recapEl)||askEl||recapEl;" +
    "if(dis&&leadEl){" +
    "var lp=leadEl.parentElement;" +
    "if(lp&&lp!==tw&&lp.contains(dis)){lp.setAttribute('data-cd-turn-top','1');}else{" +
    "var topWrap=document.createElement('div');topWrap.setAttribute('data-cd-turn-top','1');" +
    "leadEl.parentElement.insertBefore(topWrap,leadEl);topWrap.appendChild(leadEl);topWrap.appendChild(dis);" +
    "}" +
    "}" +
    "if(isAfterAns&&recapOldPar&&recapOldPar!==tw&&!visKids(recapOldPar).length){hideBox(recapOldPar);}" +
    "}" +
    "function bindProposedTasks(){" +
    "if(!document.body||document.body.getAttribute('data-cd-prop-bound')==='1')return;" +
    "document.body.setAttribute('data-cd-prop-bound','1');" +
    "document.addEventListener('click',function(ev){" +
    "var t=ev.target;if(!t||!t.closest)return;" +
    "var disRowBtn=t.closest('[data-act=\"dismiss\"],.sc-row .icon-x');" +
    "if(!disRowBtn){var b=t.closest('button');if(b&&isDismissBtn(b)&&!b.closest('[data-cd-turn-wrapup=\"1\"]'))disRowBtn=b;}" +
    "if(disRowBtn){" +
    "var row=resolveTaskRow(disRowBtn)||disRowBtn.closest('[data-proposed-task-state],.sc-row,.task-row');" +
    "if(row){var sig=getRowSig(row);if(sig){try{window.parent.postMessage({type:'cd-embed-row-handled',rowSig:sig},'*');}catch(e){}}window.setTimeout(function(){if(row.isConnected)row.remove();syncProposedBanner(null);},0);}" +
    "}" +
    "});" +
    "}" +
    "function handleExecAck(d){" +
    "if(d.id==='start-all'||isStartAllBtn(lastActEl)){notifyHidden();return;}" +
    "var tw=lastActEl&&lastActEl.closest&&lastActEl.closest('[data-cd-turn-wrapup=\"1\"]');" +
    "if(tw){hideBox(tw);checkRemaining();return;}" +
    "var row=resolveTaskRow(lastActEl);" +
    "if(row){" +
    "var sig=getRowSig(row)||normPref(d.promptPrefix||'');" +
    "if(sig){try{window.parent.postMessage({type:'cd-embed-row-handled',rowSig:sig},'*');}catch(e){}}" +
    "hideBox(row);if(row.parentElement)row.remove();" +
    "syncProposedBanner(null);" +
    "return;" +
    "}" +
    "notifyHidden();" +
    "}" +
    "function boot(){rememberInitialOptionBadges();upgradeTurnWrapUp();getSubCards();upgradeDecisionCustomInputs();bindProposedTasks();if(!isDecisionCardDom()&&(document.querySelectorAll('.suggested-card,#cardB,[data-proposed-task-state],[data-cd-turn-wrapup=\"1\"],[data-turn-next],[data-turn-box]').length>0||hasVisibleCardNodes()))hadTransientCard=true;if(typeof ResizeObserver==='function'&&document.body){try{new ResizeObserver(function(){checkRemaining();postResize(false);}).observe(document.body);}catch(e){}}if(typeof IntersectionObserver==='function'&&document.body){try{new IntersectionObserver(function(es){for(var i=0;i<es.length;i++){if(es[i].isIntersecting){postResize(true);break;}}}).observe(document.body);}catch(e){}}window.addEventListener('load',function(){postResize(true);});window.addEventListener('focus',function(){postResize(true);});window.addEventListener('pageshow',function(){postResize(true);});window.addEventListener('resize',function(){postResize(false);});document.addEventListener('visibilitychange',function(){if(!document.hidden)postResize(true);});if(document.fonts&&document.fonts.ready){try{document.fonts.ready.then(function(){postResize(false);});}catch(e){}}postResize(true);window.setTimeout(function(){postResize(false);checkRemaining();},20);window.setTimeout(function(){postResize(false);},120);}" +
    "if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();" +
    "window.addEventListener('message',function(ev){" +
    "var d=ev&&ev.data;if(!d||typeof d!=='object')return;" +
    "if(d.type==='cd-embed-ping-size'){if(!sentHide){postResize(true);if(typeof requestAnimationFrame==='function')requestAnimationFrame(function(){postResize(false);});}return;}" +
    "if(d.type==='cd-fill-composer-ack'){" +
    "if(d.mode==='send'||d.mode==='new-conversation'){handleExecAck(d);return;}" +
    "var sg=d.subGroup||'sc0';" +
    "if(d.mode==='batch-prefill'){" +
    "selectedByGroup={};" +
    "}else if(d.mode==='toggled-off'){delete selectedByGroup[sg];}else{" +
    "var hitBtn=(pendingClick&&pendingClick.subGroup===sg&&pendingClick.btn)||lastActEl;" +
    "if(sg==='__ALL__'){selectedByGroup={'__ALL__':hitBtn};}else{delete selectedByGroup['__ALL__'];if(hitBtn)selectedByGroup[sg]=hitBtn;}" +
    "}" +
    "var actGroups=Array.isArray(d.activeSubGroups)?d.activeSubGroups:Object.keys(selectedByGroup);" +
    "var actSlots=Array.isArray(d.activeSlots)?d.activeSlots:null;" +
    "var ackComp=typeof d.composerText==='string'?d.composerText:'';" +
    "window.setTimeout(function(){reconcileMultiSelectDOM(actGroups,actSlots,ackComp);postResize();},0);" +
    "return;" +
    "}" +
    "if(d.type!=='cd-embed-sync-state')return;" +
    "if(d.theme&&root){root.setAttribute('data-cd-theme',d.theme);if(root.classList){root.classList.toggle('dark',d.theme==='dark');root.classList.toggle('light',d.theme==='light');}}" +
    "if(d.afterAnswer&&root&&root.getAttribute('data-cd-after-answer')!=='1'){" +
    "root.setAttribute('data-cd-after-answer','1');" +
    "var rc=document.querySelector('[data-cd-turn-recap=\"1\"]');" +
    "var ak=document.querySelector('[data-cd-turn-ask=\"1\"]');" +
    "var dm=document.querySelector('[data-cd-turn-dismiss=\"1\"]');" +
    "if(rc&&ak){var rcp=rc.parentElement;hideBox(rc);if(dm&&ak.parentElement&&ak.parentElement.getAttribute('data-cd-turn-top')!=='1'){var twp=document.createElement('div');twp.setAttribute('data-cd-turn-top','1');ak.parentElement.insertBefore(twp,ak);twp.appendChild(ak);twp.appendChild(dm);}if(rcp&&!rcp.hasAttribute('data-cd-turn-wrapup')&&!visKids(rcp).length)hideBox(rcp);}" +
    "}" +
    "if(sentHide){postHideToParent();return;}" +
    "if(d.hasFollowingTurn&&!isDecisionCardDom()){var tws=document.querySelectorAll('[data-cd-turn-wrapup=\"1\"],.suggested-card,#cardB');for(var i=0;i<tws.length;i++)hideBox(tws[i]);notifyHidden();return;}" +
    "var rows=findTaskRows(document.body);var touched=false;" +
    "var usedP=Array.isArray(d.usedPrefixes)?d.usedPrefixes:[];" +
    "var usedH=Array.isArray(d.handledHashes)?d.handledHashes:[];" +
    "if(rows.length&&(usedP.length||usedH.length)){" +
    "for(var r=0;r<rows.length;r++){" +
    "var rowEl=rows[r];var p=normPref(rowEl.getAttribute('data-prompt')||'');var rs=getRowSig(rowEl);" +
    "var hit=(p&&usedP.indexOf(p)!==-1)||(rs&&usedP.indexOf(rs)!==-1)||(rs&&usedH.indexOf(fnvHex(CID+'|row|'+rs))!==-1)||(p&&usedH.indexOf(fnvHex(CID+'|row|'+p))!==-1);" +
    "if(hit){hideBox(rowEl);if(rowEl.parentElement)rowEl.remove();touched=true;}" +
    "}" +
    "}" +
    "if(Array.isArray(d.activeSubGroups)){reconcileMultiSelectDOM(d.activeSubGroups,d.activeSlots,d.composerText);}" +
    "if(touched)syncProposedBanner(null);else checkRemaining();" +
    "postResize();" +
    "});" +
    "})();" +
    "<" +
    "/script>";
