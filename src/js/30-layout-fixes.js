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
  let nextEmbedSlotSeq = 1;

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

  const registerEmbedFrame = (frame, origEmbed) => {
    if (!frame || frame.nodeType !== 1) return;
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
    const orig = (embed && embed._cdOrigEmbed) || embed;
    if (!orig || orig.nodeType !== 1) return;
    const tail = orig._cdTailEmbed;
    if (hidden) {
      if (orig.getAttribute("data-cd-embed-hidden") !== "1") {
        orig.setAttribute("data-cd-embed-hidden", "1");
      }
      if (orig.hasAttribute("data-cd-embed-holding")) orig.removeAttribute("data-cd-embed-holding");
      const hiddenCid = getCascadeScopeId(orig);
      if (hiddenCid && orig.closest && orig.closest('[data-turn-content="latest"]')) {
        if (tailHeightByCid.delete(hiddenCid)) saveEmbedHeightCache();
      }
      hideEmptyEmbedWrapper(orig);
      if (tail) {
        if (tail.hasAttribute("data-cd-embed-holding")) tail.removeAttribute("data-cd-embed-holding");
        if (tail.getAttribute("data-cd-embed-hidden") !== "1") {
          tail.setAttribute("data-cd-embed-hidden", "1");
        }
        const tf = tail.querySelector("iframe");
        if (tf) {
          registerEmbedFrame(tf, orig);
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
            if (orig._cdTailEmbed === tail) delete orig._cdTailEmbed;
            if (p) syncTailSlotState(p);
          }
        }, 380);
      }
    } else {
      if (orig.hasAttribute("data-cd-embed-hidden")) orig.removeAttribute("data-cd-embed-hidden");
      if (orig.getAttribute("data-cd-embed-docked") !== "1") {
        const p = orig.parentElement;
        if (p && p.hasAttribute("data-cd-embed-wrap-hidden")) p.removeAttribute("data-cd-embed-wrap-hidden");
      } else {
        hideEmptyEmbedWrapper(orig);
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

  const EMBED_ALIGN_REV = "14";

  const buildEmbedAlignStyle = (themeMode) =>
    '<style id="cd-embed-align-v1" data-cd-align-rev="' +
    EMBED_ALIGN_REV +
    '" data-cd-embed-theme="' +
    themeMode +
    '">' +
    ":root{" +
    "color-scheme:" +
    (themeMode === "light" ? "light" : "dark") +
    "!important;" +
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
    'html[data-cd-theme="dark"],html.dark{' +
    "color-scheme:dark!important;" +
    "}" +
    'html[data-cd-theme="light"],html.light,html.is-light{' +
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
    'body{margin:0!important;padding:0!important;width:100%!important;max-width:100%!important;height:auto!important;min-height:0!important;background:transparent!important;background-color:transparent!important;box-sizing:border-box!important;overflow-x:hidden!important;scrollbar-width:none!important;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI Variable Text","Segoe UI","PingFang SC","Microsoft YaHei UI",sans-serif!important;-webkit-font-smoothing:antialiased!important;}' +
    "body>div,body>section,body>main,body>div>div:only-child{width:100%!important;max-width:100%!important;margin-left:0!important;margin-right:0!important;box-sizing:border-box!important;}" +
    ".stack{padding:0!important;width:100%!important;max-width:100%!important;}" +
    '.suggested-card,.wrapup-card,.turn-box,.tasks-card,.task-card,.card,#cardB,#cardC,.stack>div,[data-turn-box],[data-turn-next],[data-cd-turn-wrapup="1"],[class*="max-w-"]{width:100%!important;max-width:100%!important;margin-left:0!important;margin-right:0!important;box-sizing:border-box!important;}' +
    '[data-cd-dismissed="1"]{display:none!important;height:0!important;margin:0!important;padding:0!important;}' +
    '[data-cd-turn-outer="1"]{margin:0!important;padding:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;outline:none!important;background:transparent!important;background-color:transparent!important;}' +
    '[data-cd-turn-wrapup="1"]:not([data-cd-dismissed="1"]):not([hidden]):not([style*="display: none"]):not([style*="display:none"]){position:relative!important;background:transparent!important;background-color:transparent!important;border:0!important;border-radius:12px!important;box-shadow:inset 0 0 0 1px var(--cd-tw-ring)!important;padding:16px!important;display:flex!important;flex-direction:column!important;gap:12px!important;}' +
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
    "var tw=document.querySelector('[data-turn-box],#cardC,.turn-box,.wrapup-card,[data-turn-next]');" +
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
    "tw.setAttribute('data-cd-turn-outer','1');" +
    "tw=twKids[0];" +
    "}else{break;}" +
    "}" +
    "if(!tw||tw.getAttribute('data-cd-tw-upgraded')==='1')return;" +
    "tw.setAttribute('data-cd-tw-upgraded','1');" +
    "var anc=tw.parentElement;" +
    "while(anc&&anc!==document.body){if(visKids(anc).length===1)anc.setAttribute('data-cd-turn-outer','1');anc=anc.parentElement;}" +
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
    "if(d.theme&&root)root.setAttribute('data-cd-theme',d.theme);" +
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

  const handleUserComposerMutation = (lexEl) => {
    if (!lexEl || internalCardFilling) return;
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
      if (view && (hadSlots || view.querySelector('[data-testid="agent-embed"]'))) {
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
    if (view && (pruned || view.querySelector('[data-testid="agent-embed"]'))) {
      syncEmbedLifecycleForView(view);
    }
  };

  const scheduleUserComposerMutation = (lexEl) => {
    if (!lexEl || internalCardFilling || lexEl._cdDraftSyncQueued) return;
    lexEl._cdDraftSyncQueued = true;
    queueMicrotask(() => {
      lexEl._cdDraftSyncQueued = false;
      if (lexEl.isConnected) handleUserComposerMutation(lexEl);
    });
  };

  const bindCardDraftEditTracker = (lexEl) => {
    if (!lexEl) return;
    if (!lexEl._cdDraftTrackBound) {
      lexEl._cdDraftTrackBound = true;
      const onDomInput = () => scheduleUserComposerMutation(lexEl);
      const onDomCut = () => scheduleUserComposerMutation(lexEl);
      const onDomKeyUp = (ev) => {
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
      draftTrackerCleanups.push(() => {
        lexEl.removeEventListener("input", onDomInput);
        lexEl.removeEventListener("cut", onDomCut);
        lexEl.removeEventListener("keyup", onDomKeyUp);
        delete lexEl._cdDraftTrackBound;
      });
    }
    const ed = lexEl.__lexicalEditor;
    if (ed && typeof ed.registerUpdateListener === "function" && !lexEl._cdLexDraftBound) {
      lexEl._cdLexDraftBound = true;
      const unsub = ed.registerUpdateListener((arg) => {
        if (internalCardFilling || isSelOnlyUpdate(arg)) return;
        scheduleUserComposerMutation(lexEl);
      });
      if (typeof unsub === "function") {
        draftTrackerCleanups.push(() => {
          try {
            unsub();
          } catch {}
          delete lexEl._cdLexDraftBound;
        });
      }
    }
  };

  const maybeRestoreCardDraftForView = (view, cid) => {
    if (!view) return "";
    const localLex = view.querySelector('.surface-composer-card [data-lexical-editor="true"], [data-lexical-editor="true"]');
    if (!localLex) return "";
    bindCardDraftEditTracker(localLex);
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

  const dismissTransientTailCards = (scope) => {
    const view =
      (scope && scope.getAttribute && scope.getAttribute("data-testid") === "conversation-view"
        ? scope
        : scope && scope.closest && scope.closest('[data-testid="conversation-view"]')) ||
      getActiveSwitchView();
    if (!view) return;
    const cid = getCascadeScopeId(view);
    const embeds = view.querySelectorAll('[data-testid="agent-embed"]');
    for (let i = 0; i < embeds.length; i++) {
      const embed = embeds[i];
      if (!embed || embed._cdForceHidden) continue;
      const raw = getCanonicalEmbedRaw(embed);
      if (!raw || isDecisionOrPatrolCardHtml(raw)) continue;
      if (isTurnWrapUpOnlyHtml(raw) || hasProposedTasksHtml(raw)) {
        const sig = getEmbedSigHash(cid, raw);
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
          if (Array.isArray(entry) && typeof entry[0] === "string" && typeof entry[1] === "number" && entry[1] >= 24 && entry[1] <= 2400) {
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

  const syncPendingTailRoomHold = (view) => {
    if (!view || !view.isConnected) return;
    const cid = getCascadeScopeId(view);
    const latestTurn = view.querySelector('[data-turn-content="latest"]');
    const placeholder = latestTurn && latestTurn.querySelector(EMBED_LOADING_PLACEHOLDER_SEL);
    if (!placeholder) {
      view.querySelectorAll('.cd-turn-tail-slot[data-cd-room-hold="1"]').forEach((sl) => {
        if (sl.querySelector('.cd-turn-tail-embed[data-cd-embed-ready="1"], .cd-turn-tail-embed[data-cd-embed-holding="1"]')) {
          clearSlotRoomHold(sl);
        }
      });
      return;
    }
    const agentResp = placeholder.closest && placeholder.closest('[data-testid="agent-response"]');
    if (!agentResp) return;
    const existingVisTail = agentResp.querySelector('.cd-turn-tail-embed:not([data-cd-embed-hidden="1"])');
    if (existingVisTail) return;
    const heldH = (cid && tailHeightByCid.get(cid)) || 0;
    if (heldH < 24) return;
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
    const px = Math.min(2400, Math.max(24, Math.ceil(heldH))) + "px";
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
      const scopeEl = tailHost || embed;
      if (scopeEl && scopeEl.closest && scopeEl.closest('[data-turn-content="latest"]') && scopeEl.getAttribute("data-cd-embed-hidden") !== "1") {
        const latestCid = getCascadeScopeId(scopeEl);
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
        if (!tailHost._cdTailEntered) {
          tailHost._cdTailEntered = 1;
          const thView = tailHost.closest && tailHost.closest('[data-testid="conversation-view"]');
          if (
            thView &&
            !thView.hasAttribute("data-cd-switching") &&
            !thView.hasAttribute("data-cd-hydrating") &&
            tailHost.closest('[data-turn-content="latest"]')
          ) {
            const animAttr = wasHolding ? "data-cd-tail-fade" : "data-cd-tail-enter";
            tailHost.setAttribute(animAttr, "1");
            tailHost._cdEnterTimer = window.setTimeout(() => {
              tailHost._cdEnterTimer = 0;
              if (tailHost.isConnected) tailHost.removeAttribute(animAttr);
            }, wasHolding ? 150 : 240);
          } else if (wasHolding) {
            tailHost.setAttribute("data-cd-tail-fade", "1");
            tailHost._cdEnterTimer = window.setTimeout(() => {
              tailHost._cdEnterTimer = 0;
              if (tailHost.isConnected) tailHost.removeAttribute("data-cd-tail-fade");
            }, 140);
          }
        }
      }
    }
    if (frame && frame.nodeType === 1) {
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

  const armEmbedSizeWatch = (frame, embed, tailHost) => {
    if (!frame) return;
    const host = tailHost || embed;
    pingFrameForSize(frame, host);
    if (frame._cdSizeWatchTimers) {
      for (let i = 0; i < frame._cdSizeWatchTimers.length; i++) {
        window.clearTimeout(frame._cdSizeWatchTimers[i]);
      }
    }
    const delays = [35, 110, 280, 650, 1300, 2400, 4200];
    frame._cdSizeWatchTimers = delays.map((ms) =>
      window.setTimeout(() => {
        if (!frame.isConnected) return;
        if (host && host.getAttribute && host.getAttribute("data-cd-embed-sized") === "1" && (host._cdMeasuredH || 0) >= 24) {
          return;
        }
        pingFrameForSize(frame, host);
        if (
          ms >= 280 &&
          host &&
          host.isConnected &&
          !host.hasAttribute("data-cd-embed-hidden") &&
          host.getAttribute("data-cd-embed-sized") !== "1" &&
          host.getAttribute("data-cd-embed-ready") !== "1"
        ) {
          let sLen = 0;
          try {
            sLen = (frame.srcdoc || frame.getAttribute("srcdoc") || "").length;
          } catch {}
          if (sLen > 160) {
            const ownerRef = embed || (host && host._cdOrigEmbed) || host;
            const nativeH = (host._cdNativeResizeH || (ownerRef && ownerRef._cdNativeResizeH) || 0);
            const fbH = nativeH >= 40 ? nativeH : estimateEmbedFallbackHeight(ownerRef);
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

  const syncEmbedLifecycleForView = (view, singleEmbed) => {
    if (!view) return;
    if (!singleEmbed) {
      syncInvalidEmbeds(view);
      view.querySelectorAll(".cd-turn-tail-embed").forEach((te) => {
        const origGone = !te._cdOrigEmbed || !te._cdOrigEmbed.isConnected || !view.contains(te._cdOrigEmbed);
        if (origGone) {
          const ownerResp = te.closest && te.closest('[data-testid="agent-response"]');
          const keepVirt =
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
    const isBusy = !!view.querySelector(
      '[data-testid="send-button-loading"], [data-testid="send-button-pending"], [data-testid="input-cancel-button"], [data-testid="agent-loading"]'
    );
    const cid = getCascadeScopeId(view);
    const curComposerText = maybeRestoreCardDraftForView(view, cid);
    const themeMode = getEmbedThemeMode();
    const allViewEmbeds = view.querySelectorAll('[data-testid="agent-embed"]');
    const embeds = singleEmbed ? [singleEmbed] : allViewEmbeds;
    for (let i = 0; i < embeds.length; i++) {
      const embed = embeds[i];
      if (!embed) continue;
      if (embed._cdForceHidden) {
        setEmbedHidden(embed, true);
        continue;
      }
      const origFrame = embed.querySelector(
        'iframe[data-testid="agent-embed-iframe"], iframe[data-testid="artifact-dynamic-ui-iframe"], iframe'
      );
      if (origFrame) {
        registerEmbedFrame(origFrame, embed);
        if (!origFrame._cdAlignBound) {
          origFrame._cdAlignBound = true;
          origFrame.addEventListener("load", () => {
            registerEmbedFrame(origFrame, embed);
            const v = embed.closest && embed.closest('[data-testid="conversation-view"]');
            if (v) syncEmbedLifecycleForView(v, embed);
            else normalizeGraphiteCardEmbed(embed);
          });
        }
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
        if (!frame._cdAlignBound) {
          frame._cdAlignBound = true;
          frame.addEventListener("load", () => {
            registerEmbedFrame(frame, embed);
            pingFrameForSize(frame, (docked && docked.tailEmbed) || embed);
            const v = embed.closest && embed.closest('[data-testid="conversation-view"]');
            if (v) syncEmbedLifecycleForView(v, embed);
          });
        }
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

  const patchPassiveFrameSrcdoc = (frame, explicitBaseRaw, ownerEmbed) => {
    if (!frame || frame.nodeType !== 1) return;
    if (frame.getAttribute("src")) {
      if (ownerEmbed && ownerEmbed.getAttribute("data-cd-embed-ready") !== "1") {
        ownerEmbed.setAttribute("data-cd-embed-ready", "1");
      }
      return;
    }
    const themeMode = getEmbedThemeMode();
    const expectedTag = 'id="cd-embed-scheme-v1" data-cd-scheme-rev="4" data-cd-embed-theme="' + themeMode + '"';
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
    const cidScope = getCascadeScopeId(ownerEmbed || frame);
    const embedSig = getEmbedSigHash(cidScope, baseRaw);
    if (embedSig) frame._cdStableId = embedSig;
    if (ownerEmbed) resetEmbedReadyIfUnsized(ownerEmbed, embedSig);
    const cachedPassiveH = embedSig ? embedHeightCacheBySig.get(embedSig) : 0;
    if (cachedPassiveH >= 24) {
      holdEmbedRoom(ownerEmbed, null, cachedPassiveH);
    }
    const styleBlock =
      '<style id="cd-embed-scheme-v1" data-cd-scheme-rev="4" data-cd-embed-theme="' +
      themeMode +
      '">:root,html,body{color-scheme:' +
      (themeMode === "light" ? "light" : "dark") +
      "!important;}html,body{height:auto!important;min-height:0!important;background:transparent!important;background-color:transparent!important;}</style>";
    const resizeScript =
      '<script id="cd-embed-resize-v1">(function(){var SIG=' +
      JSON.stringify(embedSig || "") +
      ',lastH=0,ra=false;function mh(){if(!document.body)return 0;var b=document.body,br=b.getBoundingClientRect?b.getBoundingClientRect():null;var maxB=br?Math.ceil(br.height):0;var bTop=br?br.top:0;var kids=b.children;for(var i=0;i<kids.length;i++){var ch=kids[i],tg=ch.tagName;if(tg==="SCRIPT"||tg==="STYLE"||tg==="LINK"||ch.hidden)continue;var cs=window.getComputedStyle?window.getComputedStyle(ch):null;if(cs&&cs.display==="none")continue;var cr=ch.getBoundingClientRect?ch.getBoundingClientRect():null;if(cr&&cr.height>0){var mb=cs?parseFloat(cs.marginBottom)||0:0;var endY=Math.ceil(cr.bottom-bTop+mb);if(endY>maxB)maxB=endY;}}var sh=Math.ceil(b.scrollHeight||0),oh=Math.ceil(b.offsetHeight||0);var raw=Math.max(maxB,oh);if(sh>raw&&sh-raw<=48)raw=sh;return raw;}function retry0(){if(ra)return;ra=true;var ds=[80,240,650,1500,3000];for(var i=0;i<ds.length;i++){(function(ms,last){window.setTimeout(function(){if(last)ra=false;if(lastH<16)r(true);},ms);})(ds[i],i===ds.length-1);}}function r(force){if(!document.body)return;var h=mh();if(h>=16){if(force===true||Math.abs(h-lastH)>1){lastH=h;try{window.parent.postMessage({type:"cd-embed-size",height:h,sig:SIG},"*");}catch(e){}}}else{retry0();}}function boot(){r(true);if(typeof ResizeObserver==="function"&&document.body){try{new ResizeObserver(function(){r(false);}).observe(document.body);}catch(e){}}if(typeof IntersectionObserver==="function"&&document.body){try{new IntersectionObserver(function(es){for(var i=0;i<es.length;i++){if(es[i].isIntersecting){r(true);break;}}}).observe(document.body);}catch(e){}}window.setTimeout(function(){r(false);},30);window.setTimeout(function(){r(false);},140);}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();window.addEventListener("load",function(){r(true);});window.addEventListener("focus",function(){r(true);});window.addEventListener("pageshow",function(){r(true);});document.addEventListener("visibilitychange",function(){if(!document.hidden)r(true);});window.addEventListener("message",function(ev){var d=ev&&ev.data;if(d&&d.type==="cd-embed-ping-size"){r(true);if(typeof requestAnimationFrame==="function")requestAnimationFrame(function(){r(false);});}});})();<' +
      "/script>";
    const closeHead = baseRaw.indexOf("</head>");
    let patched =
      closeHead !== -1
        ? baseRaw.slice(0, closeHead) + styleBlock + baseRaw.slice(closeHead)
        : styleBlock + baseRaw;
    const closeBody = patched.lastIndexOf("</body>");
    patched =
      closeBody !== -1
        ? patched.slice(0, closeBody) + resizeScript + patched.slice(closeBody)
        : patched + resizeScript;
    try {
      frame.srcdoc = patched;
    } catch {}
    armEmbedSizeWatch(frame, ownerEmbed, null);
  };

  const patchCardFrameSrcdoc = (frame, explicitBaseRaw, ownerEmbed, afterAnswer, tailHost) => {
    if (!frame || frame.nodeType !== 1) return;
    if (frame.getAttribute("src")) {
      if (ownerEmbed && ownerEmbed.getAttribute("data-cd-embed-ready") !== "1") {
        ownerEmbed.setAttribute("data-cd-embed-ready", "1");
      }
      return;
    }
    let curFrameRaw = "";
    try {
      curFrameRaw = frame.srcdoc || frame.getAttribute("srcdoc") || "";
    } catch {}
    const activeHost = tailHost || ownerEmbed;
    if (
      curFrameRaw &&
      curFrameRaw.indexOf('data-cd-align-rev="' + EMBED_ALIGN_REV + '"') !== -1 &&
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
    if (!isInteractiveActionCardHtml(baseRaw)) {
      return;
    }
    const sanitizedRaw = baseRaw.replace(/https:\/\/fonts\.googleapis\.com\/css2\?[^"'\s)]+/g, "data:text/css,");
    const themeMode = getEmbedThemeMode();
    const cidScope = getCascadeScopeId(ownerEmbed || frame);
    const embedSig = getEmbedSigHash(cidScope, sanitizedRaw);
    if (embedSig) frame._cdStableId = embedSig;
    if (ownerEmbed) resetEmbedReadyIfUnsized(ownerEmbed, embedSig);
    if (tailHost) resetEmbedReadyIfUnsized(tailHost, embedSig);
    const cachedCardH = embedSig ? embedHeightCacheBySig.get(embedSig) : 0;
    if (cachedCardH >= 24) {
      holdEmbedRoom(ownerEmbed, tailHost, cachedCardH);
    } else if (isTurnWrapUpOnlyHtml(sanitizedRaw) || hasProposedTasksHtml(sanitizedRaw)) {
      const estH = estimateEmbedFallbackHeight(ownerEmbed, !!afterAnswer);
      if (estH >= 24) holdEmbedRoom(ownerEmbed, tailHost, estH);
    }
    const styleBlock = buildEmbedAlignStyle(themeMode);
    const scriptBlock = buildEmbedLifecycleScript(themeMode, cidScope, embedSig, !!afterAnswer);
    const closeHead = sanitizedRaw.indexOf("</head>");
    let patched =
      closeHead !== -1
        ? sanitizedRaw.slice(0, closeHead) + styleBlock + sanitizedRaw.slice(closeHead)
        : styleBlock + sanitizedRaw;
    const closeBody = patched.lastIndexOf("</body>");
    patched =
      closeBody !== -1
        ? patched.slice(0, closeBody) + scriptBlock + patched.slice(closeBody)
        : patched + scriptBlock;
    try {
      frame.srcdoc = patched;
    } catch {}
    armEmbedSizeWatch(frame, ownerEmbed, tailHost);
  };

  const normalizeGraphiteCardEmbed = (embed) => {
    if (!embed || !embed.querySelector) return;
    const view = embed.closest && embed.closest('[data-testid="conversation-view"]');
    if (view) {
      syncEmbedLifecycleForView(view, embed);
      return;
    }
    const origFrame = embed.querySelector('iframe[data-testid="agent-embed-iframe"], iframe[data-testid="artifact-dynamic-ui-iframe"], iframe');
    if (origFrame) {
      registerEmbedFrame(origFrame, embed);
      if (!origFrame._cdAlignBound) {
        origFrame._cdAlignBound = true;
        origFrame.addEventListener("load", () => normalizeGraphiteCardEmbed(embed));
      }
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
        const cs = getComputedStyle(view);
        const navRes = Math.round(parseFloat(cs.getPropertyValue("--conversation-nav-reserve")) || 0);
        const ovRes = Math.round(parseFloat(cs.getPropertyValue("--overview-panel-reserve")) || 0);
        const odd = ((w - navRes - ovRes) & 1) === 1;
        if (odd !== (view.getAttribute("data-cd-odd-w") === "1")) {
          if (odd) view.setAttribute("data-cd-odd-w", "1");
          else view.removeAttribute("data-cd-odd-w");
        }
      }
      vp._cdLastDomShiftAt = performance.now();
      if (w > 0 && Math.abs((vp._cdUmW || 0) - w) >= 24) {
        vp._cdUmW = w;
        upgradeLargeUserMessages(vp);
      }
      evalEmbeds(vp);
    }
  });
  const contentState = new WeakMap();
  const vpCleanups = new WeakMap();
  const settlingViews = new Set();
  const getScrollContentEl = (vp) =>
    (vp && (vp.querySelector(":scope > .mx-auto > div > div") || vp.querySelector(":scope > .mx-auto > div"))) || null;
  const resetVpScrollGuard = (vp) => {
    if (!vp) return;
    vp._cdScrollCooldownUntil = 0;
    vp._cdOscFlips = 0;
    vp._cdOscLastSign = 0;
    vp._cdOscLastAt = 0;
    vp._cdWriteCount = 0;
    vp._cdWriteWindowAt = 0;
  };
  const isVpScrollCooling = (vp, now) => !!(vp && (now || performance.now()) < (vp._cdScrollCooldownUntil || 0));
  const tripVpScrollCooldown = (vp, view, now) => {
    if (!vp) return;
    vp._cdScrollCooldownUntil = (now || performance.now()) + 2500;
    vp._cdOscFlips = 0;
    vp._cdWriteCount = 0;
    if (view) settlingViews.delete(view);
  };
  const recordVpScrollWrite = (vp, view, now) => {
    if (!vp) return false;
    const ts = now || performance.now();
    if (ts < (vp._cdScrollCooldownUntil || 0)) return false;
    if (!vp._cdWriteWindowAt || ts - vp._cdWriteWindowAt > 500) {
      vp._cdWriteWindowAt = ts;
      vp._cdWriteCount = 1;
    } else {
      vp._cdWriteCount = (vp._cdWriteCount || 0) + 1;
    }
    if (vp._cdWriteCount >= 6) {
      tripVpScrollCooldown(vp, view, ts);
      return false;
    }
    return true;
  };
  const recordVpResizeOsc = (vp, view, dh, now) => {
    if (!vp || !dh) return false;
    const ts = now || performance.now();
    const sign = dh > 0 ? 1 : -1;
    if (vp._cdOscLastAt && ts - vp._cdOscLastAt <= 700 && vp._cdOscLastSign && vp._cdOscLastSign !== sign) {
      vp._cdOscFlips = (vp._cdOscFlips || 0) + 1;
    } else if (!vp._cdOscLastAt || ts - vp._cdOscLastAt > 800) {
      vp._cdOscFlips = 0;
    }
    vp._cdOscLastSign = sign;
    vp._cdOscLastAt = ts;
    if ((vp._cdOscFlips || 0) >= 3) {
      tripVpScrollCooldown(vp, view, ts);
      return true;
    }
    return ts < (vp._cdScrollCooldownUntil || 0);
  };
  const syncVpPinned = (vp, pinned) => {
    if (!vp || !vp.isConnected) return;
    if (pinned) {
      if (vp.getAttribute("data-cd-pinned") !== "1") vp.setAttribute("data-cd-pinned", "1");
    } else if (vp.hasAttribute("data-cd-pinned")) {
      vp.removeAttribute("data-cd-pinned");
    }
  };
  const IMG_DIM_STORE_KEY = "graphite.imgDims.v1";
  const imgDimCacheBySrc = new Map();
  const IMG_DIM_CACHE_MAX = 600;
  let imgDimSaveTimer = 0;
  const loadImgDimCache = () => {
    try {
      const raw = window.localStorage && window.localStorage.getItem(IMG_DIM_STORE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      for (let i = 0; i < parsed.length; i++) {
        const e = parsed[i];
        if (Array.isArray(e) && typeof e[0] === "string" && e[0] && typeof e[1] === "number" && typeof e[2] === "number" && e[1] > 32 && e[2] > 32) {
          const renW = typeof e[3] === "number" && e[3] >= 24 ? e[3] : 0;
          const renH = typeof e[4] === "number" && e[4] >= 24 ? e[4] : 0;
          imgDimCacheBySrc.set(e[0], { natW: e[1], natH: e[2], renW, renH });
        }
      }
    } catch {}
  };
  const flushImgDimCache = () => {
    imgDimSaveTimer = 0;
    try {
      if (!window.localStorage) return;
      const out = [];
      const entries = Array.from(imgDimCacheBySrc.entries()).slice(-240);
      for (let i = 0; i < entries.length; i++) {
        const [k, v] = entries[i];
        if (!k || k.length > 380) continue;
        out.push([k, v.natW, v.natH, v.renW || 0, v.renH || 0]);
      }
      window.localStorage.setItem(IMG_DIM_STORE_KEY, JSON.stringify(out));
    } catch {}
  };
  const saveImgDimCache = () => {
    if (imgDimSaveTimer) return;
    imgDimSaveTimer = window.setTimeout(flushImgDimCache, 200);
  };
  loadImgDimCache();
  const releaseImgHold = (img) => {
    if (!img || img.nodeType !== 1) return;
    if (img._cdImgHoldTimer) {
      window.clearTimeout(img._cdImgHoldTimer);
      img._cdImgHoldTimer = 0;
    }
    if (img.hasAttribute("data-cd-img-hold")) {
      img.removeAttribute("data-cd-img-hold");
      if (img.style && img.style.minHeight) img.style.minHeight = "";
    }
  };
  const holdImgRenderedHeight = (img, renH) => {
    if (!img || img.nodeType !== 1 || img.complete) return;
    const clamped = Math.min(900, Math.max(24, Math.round(renH)));
    if (clamped < 24 || img.style.minHeight) return;
    img.style.minHeight = clamped + "px";
    img.setAttribute("data-cd-img-hold", "1");
    if (!img._cdImgErrBound) {
      img._cdImgErrBound = true;
      img.addEventListener("error", () => releaseImgHold(img), { once: true });
    }
    if (img._cdImgHoldTimer) window.clearTimeout(img._cdImgHoldTimer);
    img._cdImgHoldTimer = window.setTimeout(() => releaseImgHold(img), 2500);
  };
  const recordImgDim = (img) => {
    if (!img || img.tagName !== "IMG" || !img.complete) return;
    const nw = img.naturalWidth || 0;
    const nh = img.naturalHeight || 0;
    if (nw <= 32 || nh <= 32) return;
    const src = img.getAttribute("src") || "";
    if (!src || src.startsWith("data:") || src.startsWith("blob:")) return;
    const rect = img.getBoundingClientRect ? img.getBoundingClientRect() : null;
    const rw = rect && rect.width >= 24 ? Math.round(rect.width) : 0;
    const rh = rect && rect.height >= 24 ? Math.round(rect.height) : 0;
    const prev = imgDimCacheBySrc.get(src);
    const next = {
      natW: nw,
      natH: nh,
      renW: rw || (prev && prev.renW) || 0,
      renH: rh || (prev && prev.renH) || 0
    };
    const changed = !prev || prev.natW !== next.natW || prev.natH !== next.natH || Math.abs((prev.renH || 0) - (next.renH || 0)) >= 4;
    if (imgDimCacheBySrc.has(src)) imgDimCacheBySrc.delete(src);
    imgDimCacheBySrc.set(src, next);
    if (imgDimCacheBySrc.size > IMG_DIM_CACHE_MAX) {
      const oldest = imgDimCacheBySrc.keys().next().value;
      if (oldest !== undefined) imgDimCacheBySrc.delete(oldest);
    }
    if (changed) saveImgDimCache();
  };
  const applyImgDimFromCache = (img) => {
    if (!img || img.tagName !== "IMG") return;
    if (img.decoding !== "async") img.decoding = "async";
    if (img.complete && img.naturalWidth > 32 && img.naturalHeight > 32) {
      releaseImgHold(img);
      recordImgDim(img);
      return;
    }
    const src = img.getAttribute("src") || "";
    if (!src) return;
    const cached = imgDimCacheBySrc.get(src);
    if (!cached) return;
    const inMediaStrip = !!(img.closest && img.closest('[data-testid="media-card-frame"], [data-testid="image-strip"], [data-testid="media-link-preview-strip"]'));
    const cls = String(img.className || "");
    const constrainedCls = /\b(?:max-h-|object-contain|w-full)\b/.test(cls);
    const isTallShot = cached.natH > 640 || cached.natH / Math.max(1, cached.natW) > 1.8;
    if (inMediaStrip || constrainedCls || isTallShot) {
      if (cached.renH >= 24 && cached.renH <= 900) {
        holdImgRenderedHeight(img, cached.renH);
      }
      return;
    }
    if (img.getAttribute("width") || img.getAttribute("height")) return;
    img.setAttribute("width", String(cached.natW));
    img.setAttribute("height", String(cached.natH));
    if (!img.style.aspectRatio) {
      img.style.aspectRatio = cached.natW + " / " + cached.natH;
    }
  };
  const pinBottomExact = (vp, content, meta, respectBudget) => {
    if (!vp || !vp.isConnected) return false;
    const now = performance.now();
    if (isVpScrollCooling(vp, now)) return false;
    const maxTop = Math.max(0, vp.scrollHeight - vp.clientHeight);
    const needSnap = Math.abs(vp.scrollTop - maxTop) > 1.5;
    if (needSnap) {
      if (respectBudget) {
        const cnt = vp._cdResnapCount || 0;
        if (cnt >= 3) return false;
        vp._cdResnapCount = cnt + 1;
        if (!vp._cdResnapResetRaf) {
          vp._cdResnapResetRaf = requestAnimationFrame(() => {
            vp._cdResnapResetRaf = 0;
            vp._cdResnapCount = 0;
          });
        }
      }
      const view = (meta && meta.view) || (vp.closest && vp.closest('[data-testid="conversation-view"]'));
      if (!recordVpScrollWrite(vp, view, now)) return false;
      const dprPad = (window.devicePixelRatio || 1) !== 1 ? 8 : 0;
      vp._cdLastOwnWriteAt = now;
      vp.scrollTop = maxTop + dprPad;
      vp._cdLastScrollTop = vp.scrollTop;
    }
    if (meta) {
      meta.h = Math.round(content ? content.offsetHeight : meta.h);
      meta.atBottom = true;
    }
    syncVpPinned(vp, true);
    return needSnap;
  };
  const detachViewAutoFollow = (view, vp, meta) => {
    if (!view) return;
    view._cdNavDetached = true;
    settlingViews.delete(view);
    if (meta) meta.atBottom = false;
    syncVpPinned(vp, false);
    if (view.hasAttribute("data-cd-switching") || view.hasAttribute("data-cd-hydrating")) {
      finishViewSwitch(view);
    }
  };
  const bindViewportTracker = (vp, view, meta) => {
    const prev = vpCleanups.get(vp);
    if (prev) prev();
    vp._cdLastScrollTop = vp.scrollTop;
    const onVpScroll = () => {
      const now = performance.now();
      const curTop = vp.scrollTop;
      const prevTop = typeof vp._cdLastScrollTop === "number" ? vp._cdLastScrollTop : curTop;
      vp._cdLastScrollTop = curTop;
      const dist = vp.scrollHeight - curTop - vp.clientHeight;
      if (now - (vp._cdLastOwnWriteAt || 0) <= 80) {
        meta.atBottom = dist <= 16;
        syncVpPinned(vp, meta.atBottom);
        return;
      }
      if (view._cdNavDetached || now < (view._cdNavGuardUntil || 0)) {
        meta.atBottom = false;
        syncVpPinned(vp, false);
        return;
      }
      const scrolledUp = curTop < prevTop - 0.5;
      const recentUser = now - (vp._cdLastUserInputAt || 0) < 300;
      const explainedDomShift = !recentUser && now - (vp._cdLastDomShiftAt || 0) <= 120;
      if (scrolledUp && dist > 2) {
        if (settlingViews.has(view) && now <= (view._cdSettleGuardUntil || 0) && explainedDomShift && !isVpScrollCooling(vp, now)) {
          const content = getScrollContentEl(vp);
          pinBottomExact(vp, content, meta, true);
        } else {
          detachViewAutoFollow(view, vp, meta);
        }
        return;
      }
      if (dist > 24 && !explainedDomShift) {
        if (settlingViews.has(view)) {
          detachViewAutoFollow(view, vp, meta);
        } else {
          meta.atBottom = false;
          syncVpPinned(vp, false);
        }
        return;
      }
      meta.atBottom = dist <= 16;
      syncVpPinned(vp, meta.atBottom);
    };
    const onVpWheel = (ev) => {
      vp._cdLastUserInputAt = performance.now();
      if (ev.deltaY < 0) {
        detachViewAutoFollow(view, vp, meta);
      } else if (ev.deltaY > 0) {
        requestAnimationFrame(() => {
          if (!vp.isConnected) return;
          if (vp.scrollHeight - vp.scrollTop - vp.clientHeight <= 4) {
            view._cdNavDetached = false;
            view._cdNavGuardUntil = 0;
            meta.atBottom = true;
            syncVpPinned(vp, true);
          }
        });
      }
    };
    const onVpMediaLoad = (ev) => {
      const t = ev && ev.target;
      if (!t || t.tagName !== "IMG") return;
      releaseImgHold(t);
      recordImgDim(t);
      const now = performance.now();
      if (view._cdNavDetached || now < (view._cdNavGuardUntil || 0)) return;
      if (now - (vp._cdLastUserInputAt || 0) < 350 || isVpScrollCooling(vp, now)) return;
      const inSettle = view.hasAttribute("data-cd-switching") || view.hasAttribute("data-cd-hydrating") || settlingViews.has(view);
      if (!meta.atBottom && !inSettle) return;
      vp._cdLastDomShiftAt = now;
      const content = getScrollContentEl(vp);
      pinBottomExact(vp, content, meta, false);
      if (!view._cdSwitchSettled && view.hasAttribute("data-cd-switching")) {
        stepSwitchSettle(view, true);
      }
    };
    let touchY = null;
    const onVpTouchStart = (ev) => {
      vp._cdLastUserInputAt = performance.now();
      touchY = ev.touches && ev.touches.length === 1 ? ev.touches[0].clientY : null;
    };
    const onVpTouchMove = (ev) => {
      vp._cdLastUserInputAt = performance.now();
      if (touchY === null || !ev.touches || ev.touches.length !== 1) return;
      if (ev.touches[0].clientY - touchY > 2) {
        touchY = null;
        detachViewAutoFollow(view, vp, meta);
      }
    };
    vp.addEventListener("scroll", onVpScroll, { passive: true });
    vp.addEventListener("wheel", onVpWheel, { passive: true });
    vp.addEventListener("load", onVpMediaLoad, true);
    vp.addEventListener("touchstart", onVpTouchStart, { passive: true });
    vp.addEventListener("touchmove", onVpTouchMove, { passive: true });
    const clean = () => {
      vp.removeEventListener("scroll", onVpScroll);
      vp.removeEventListener("wheel", onVpWheel);
      vp.removeEventListener("load", onVpMediaLoad, true);
      vp.removeEventListener("touchstart", onVpTouchStart);
      vp.removeEventListener("touchmove", onVpTouchMove);
      if (vp._cdResnapResetRaf) {
        cancelAnimationFrame(vp._cdResnapResetRaf);
        vp._cdResnapResetRaf = 0;
      }
      vp._cdResnapCount = 0;
      if (vp._cdCollapseFlushRaf) {
        cancelAnimationFrame(vp._cdCollapseFlushRaf);
        vp._cdCollapseFlushRaf = 0;
      }
      if (vp._cdCollapsePaintRaf) {
        cancelAnimationFrame(vp._cdCollapsePaintRaf);
        vp._cdCollapsePaintRaf = 0;
      }
      if (vp.style && vp.style.outline) vp.style.outline = "";
      if (vp._cdPaintedResp && vp._cdPaintedResp.style && vp._cdPaintedResp.style.outline) {
        vp._cdPaintedResp.style.outline = "";
      }
      vp._cdPaintedResp = null;
      syncVpPinned(vp, false);
      resetVpScrollGuard(vp);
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
      const content = getScrollContentEl(vp);
      const meta = content ? contentState.get(content) : null;
      if (meta) meta.atBottom = false;
      syncVpPinned(vp, false);
      if (vp && vp.scrollTop > 2 && vp.scrollHeight - vp.scrollTop - vp.clientHeight <= 84) {
        vp.scrollTop = Math.max(0, vp.scrollTop - 4);
        vp.dispatchEvent(new Event("scroll"));
      }
      return;
    }
    const sbHit = tgt.closest('[data-testid="overlay-scrollbar"], [data-overlay-scrollbar-track]');
    if (sbHit) {
      const view =
        sbHit.closest('[data-testid="conversation-view"]') ||
        document.querySelector('[data-testid="conversation-view"]');
      if (view) {
        const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
        if (vp) vp._cdLastUserInputAt = performance.now();
        const content = getScrollContentEl(vp);
        const meta = content ? contentState.get(content) : null;
        detachViewAutoFollow(view, vp, meta);
      }
      return;
    }
    if (ev.button === 1) {
      const midVp = tgt.closest('[data-testid="autoscroll-viewport"]');
      if (midVp) {
        midVp._cdLastUserInputAt = performance.now();
        const view = midVp.closest('[data-testid="conversation-view"]');
        const content = getScrollContentEl(midVp);
        const meta = content ? contentState.get(content) : null;
        detachViewAutoFollow(view, midVp, meta);
        return;
      }
    }
    const toBottomBtn = tgt.closest("[data-autoscroll-overlay-host] > button, .agy-scroll-bottom");
    if (toBottomBtn) {
      const view = toBottomBtn.closest('[data-testid="conversation-view"]');
      if (view) {
        view._cdNavDetached = false;
        view._cdNavGuardUntil = 0;
        const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
        resetVpScrollGuard(vp);
        const content = getScrollContentEl(vp);
        const meta = content ? contentState.get(content) : null;
        if (meta) meta.atBottom = true;
        syncVpPinned(vp, true);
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
    const isSpaceUp = k === " " && ev.shiftKey;
    const isSpaceDown = k === " " && !ev.shiftKey;
    if (
      k !== "PageUp" &&
      k !== "Home" &&
      k !== "ArrowUp" &&
      k !== "End" &&
      k !== "PageDown" &&
      k !== "ArrowDown" &&
      !isSpaceUp &&
      !isSpaceDown
    ) {
      return;
    }
    const tgt = ev.target;
    if (tgt && tgt.closest && tgt.closest('input, textarea, [contenteditable="true"]')) return;
    const view =
      (tgt && tgt.closest && tgt.closest('[data-testid="conversation-view"]')) ||
      document.querySelector('[data-testid="conversation-view"]');
    if (!view) return;
    const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
    if (vp) vp._cdLastUserInputAt = performance.now();
    if (k === "PageUp" || k === "Home" || k === "ArrowUp" || isSpaceUp) {
      const content = getScrollContentEl(vp);
      const meta = content ? contentState.get(content) : null;
      detachViewAutoFollow(view, vp, meta);
    } else {
      requestAnimationFrame(() => {
        const vp2 = view.querySelector('[data-testid="autoscroll-viewport"]');
        if (vp2 && vp2.scrollHeight - vp2.scrollTop - vp2.clientHeight <= 4) {
          view._cdNavDetached = false;
          view._cdNavGuardUntil = 0;
          resetVpScrollGuard(vp2);
          const content = getScrollContentEl(vp2);
          const meta = content ? contentState.get(content) : null;
          if (meta) meta.atBottom = true;
          syncVpPinned(vp2, true);
        }
      });
    }
  };

  document.addEventListener("pointerdown", onNavPointerDownCapture, true);
  document.addEventListener("click", onNavClickCapture, true);
  document.addEventListener("keydown", onNavKeyDownCapture, true);

  function flushViewportAfterCollapse(vp, snapBottom) {
    if (!vp || !vp.isConnected) return;
    if (snapBottom) vp._cdFlushSnapBottom = true;
    if (document.hidden) {
      vp._cdNeedsWakeFlush = true;
      return;
    }
    if (vp._cdCollapseFlushRaf) return;
    if (vp._cdCollapsePaintRaf) {
      cancelAnimationFrame(vp._cdCollapsePaintRaf);
      vp._cdCollapsePaintRaf = 0;
    }
    vp._cdCollapseFlushRaf = requestAnimationFrame(() => {
      vp._cdCollapseFlushRaf = 0;
      const doSnap = !!vp._cdFlushSnapBottom;
      vp._cdFlushSnapBottom = false;
      if (!vp.isConnected) {
        vp._cdNeedsWakeFlush = false;
        return;
      }
      if (document.hidden) {
        if (doSnap) vp._cdFlushSnapBottom = true;
        vp._cdNeedsWakeFlush = true;
        return;
      }
      vp._cdNeedsWakeFlush = false;
      const view = vp.closest && vp.closest('[data-testid="conversation-view"]');
      const content = getScrollContentEl(vp);
      const meta = content ? contentState.get(content) : null;
      const now = performance.now();
      const navLocked = !!(view && (view._cdNavDetached || now < (view._cdNavGuardUntil || 0)));
      const recentUser = now - (vp._cdLastUserInputAt || 0) < 350;
      if (doSnap && !navLocked && !recentUser && !isVpScrollCooling(vp, now)) {
        const maxBottom = Math.max(0, vp.scrollHeight - vp.clientHeight);
        if (Math.abs(vp.scrollTop - maxBottom) > 1.5 && recordVpScrollWrite(vp, view, now)) {
          vp._cdLastOwnWriteAt = now;
          vp.scrollTop = maxBottom;
          vp._cdLastScrollTop = vp.scrollTop;
        }
        if (meta) {
          meta.h = Math.round(content ? content.offsetHeight : meta.h);
          meta.atBottom = true;
        }
        syncVpPinned(vp, true);
      }
      const allResps = vp.querySelectorAll('[data-testid="agent-response"]');
      const latestResp =
        vp.querySelector('[data-turn-content="latest"] [data-testid="agent-response"]') ||
        (allResps.length ? allResps[allResps.length - 1] : null);
      vp.style.outline = "1px solid rgba(0, 0, 0, 0)";
      if (latestResp) latestResp.style.outline = "1px solid rgba(0, 0, 0, 0)";
      vp._cdPaintedResp = latestResp || null;
      vp._cdCollapsePaintRaf = requestAnimationFrame(() => {
        vp._cdCollapsePaintRaf = 0;
        if (vp.style && vp.style.outline) vp.style.outline = "";
        const paintedResp = vp._cdPaintedResp;
        vp._cdPaintedResp = null;
        if (paintedResp && paintedResp.style && paintedResp.style.outline) {
          paintedResp.style.outline = "";
        }
      });
    });
  }

  function pinSettlingViews() {
    if (!settlingViews.size) return;
    const now = performance.now();
    for (const view of settlingViews) {
      if (!view || !view.isConnected || view._cdNavDetached || now > (view._cdSettleGuardUntil || 0)) {
        settlingViews.delete(view);
        continue;
      }
      const target = view._cdSwitchTargetCid || "";
      if (target && (view.getAttribute("data-cascade-id") || "").trim().toLowerCase() !== target) continue;
      const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
      if (!vp || !vp.isConnected) continue;
      if (now - (vp._cdLastUserInputAt || 0) < 350 || isVpScrollCooling(vp, now)) {
        settlingViews.delete(view);
        continue;
      }
      vp._cdLastDomShiftAt = now;
      syncViewAuxTags(view);
      upgradeLargeUserMessages(view);
      markAsyncImages(vp);
      const content = getScrollContentEl(vp);
      const meta = content ? contentState.get(content) : null;
      pinBottomExact(vp, content, meta, true);
    }
  }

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
      const navLocked = !!(view._cdNavDetached || now < (view._cdNavGuardUntil || 0));
      const recentUser = now - (vp._cdLastUserInputAt || 0) < 350;
      const dh = newH - prevH;
      const cooling = recordVpResizeOsc(vp, view, dh, now);
      if (cooling) {
        if (navLocked || recentUser) {
          meta.atBottom = false;
          syncVpPinned(vp, false);
        }
        continue;
      }
      if (!recentUser) vp._cdLastDomShiftAt = now;
      const isSettling = !navLocked && !recentUser && settlingViews.has(view) && now <= (view._cdSettleGuardUntil || 0);
      if (dh <= 0) {
        if (navLocked || recentUser) {
          meta.atBottom = false;
          syncVpPinned(vp, false);
        }
        if (dh < 0) {
          const maxTopAfter = Math.max(0, vp.scrollHeight - vp.clientHeight);
          const clampedAtBottom = !navLocked && !recentUser && (isSettling || meta.atBottom || maxTopAfter - vp.scrollTop <= 40);
          if (clampedAtBottom) {
            if (isSettling) pinBottomExact(vp, content, meta, false);
            else {
              meta.atBottom = true;
              syncVpPinned(vp, true);
            }
          }
          if (dh <= -400 && clampedAtBottom && !view.hasAttribute("data-cd-hydrating")) {
            if (!document.hasFocus()) vp._cdCollapsedUnfocused = true;
            flushViewportAfterCollapse(vp, clampedAtBottom);
          }
        }
        continue;
      }
      if (navLocked || recentUser) {
        meta.atBottom = false;
        syncVpPinned(vp, false);
        continue;
      }
      const prevScrollH = vp.scrollHeight - dh;
      const prevDist = prevScrollH - vp.scrollTop - vp.clientHeight;
      if (isSettling || (meta.atBottom && prevDist >= -16 && prevDist <= 28)) {
        const targetTop = Math.max(0, vp.scrollHeight - vp.clientHeight);
        const oldTop = vp.scrollTop;
        if (Math.abs(oldTop - targetTop) > 1.5) {
          pinBottomExact(vp, content, meta, false);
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
        const permHint = (permEl.getAttribute("aria-label") || "") + " " + (permEl.textContent || "");
        const isTurbo = /\b(turbo|bypass|always\s*proceed|auto\s*approve)\b/i.test(permHint);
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
    if (!view || document.body.getAttribute("data-cd-page") === "home") return null;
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

  const syncComposerEnvBar = (card) => {
    const meta = readComposerWorkspaceMeta(card);
    let bar = card.querySelector(':scope > [data-cd-comp-env="1"]');
    if (!meta) {
      if (bar) bar.remove();
      return;
    }
    const key = `${meta.wsName}|${meta.hostLabel}`;
    if (!bar) {
      bar = document.createElement("div");
      bar.className = "cd-comp-env-bar";
      bar.setAttribute("data-cd-comp-env", "1");
      bar.setAttribute("data-ag-no-i18n", "1");
      const wsBtn = document.createElement("button");
      wsBtn.type = "button";
      wsBtn.className = "cd-comp-env-btn cd-comp-env-ws";
      wsBtn.innerHTML = `${ENV_FOLDER_SVG}<span class="cd-comp-env-txt"></span>`;
      wsBtn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const cur = readComposerWorkspaceMeta(card);
        if (cur && cur.segEl && typeof cur.segEl.click === "function") {
          cur.segEl.click();
        }
      });
      const hostItem = document.createElement("span");
      hostItem.className = "cd-comp-env-item cd-comp-env-host";
      hostItem.innerHTML = `${ENV_HOST_SVG}<span class="cd-comp-env-txt"></span>`;
      bar.appendChild(wsBtn);
      bar.appendChild(hostItem);
      card.appendChild(bar);
    }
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
        let prevLen = 0;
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
          const shrank = len < prevLen;
          prevLen = len;
          if (shrank || len < 2400) return fn(arg);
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
        let prevLen = 0;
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
          const shrank = len < prevLen;
          prevLen = len;
          const isAudioSync = !!(arg && arg.tags && typeof arg.tags.has === "function" && arg.tags.has("audio-streaming-sync"));
          if (shrank || len < 600 || isAudioSync || el.querySelector('[data-lexical-decorator="true"]')) return fn(arg);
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
      if (
        card &&
        (card.getAttribute("data-cd-has-paste-docs") === "1" ||
          card.getAttribute("data-cd-has-unrecognized-text") === "1" ||
          !card.querySelector('[data-testid="send-button"]'))
      ) {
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

  const COMPACT_RECEIPT_LABELS = {
    en: { running: "Compacting context…", done: "Context compacted" },
    "zh-CN": { running: "正在压缩上下文…", done: "上下文已压缩" },
    "zh-TW": { running: "正在壓縮內容視窗…", done: "內容視窗已壓縮" },
    ja: { running: "コンテキストを圧縮中…", done: "コンテキストを圧縮しました" },
    ko: { running: "컨텍스트 압축 중…", done: "컨텍스트가 압축되었습니다" }
  };

  const getCompactReceiptCopy = () => COMPACT_RECEIPT_LABELS[getTxtLocale()] || COMPACT_RECEIPT_LABELS.en;

  const COMPACT_CHECK_SVG =
    '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.5 6.5 11.5 12.5 4.5"/></svg>';

  const INVALID_EMBED_LABELS = {
    en: { unavailable: "Inline preview unavailable", dismiss: "Dismiss" },
    "zh-CN": { unavailable: "内嵌预览未加载", dismiss: "关闭" },
    "zh-TW": { unavailable: "內嵌預覽未載入", dismiss: "關閉" },
    ja: { unavailable: "埋め込みプレビュー未読込", dismiss: "閉じる" },
    ko: { unavailable: "인라인 미리보기 로드 안 됨", dismiss: "닫기" }
  };

  const getInvalidEmbedCopy = () => INVALID_EMBED_LABELS[getTxtLocale()] || INVALID_EMBED_LABELS.en;

  const INV_EMBED_SEL = "div.p-2.border.border-red-500.text-red-500.rounded";
  const TRANSIENT_EMBED_SRC_RE =
    /(?:wrap[-_]?up|turn[-_]?next|turn[-_]?box|suggest|proposed|next[-_]?step|follow[-_]?up|card[-_]?[bc]|todo)/i;
  const INV_WIDGET_SVG =
    '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.2" y="2.6" width="11.6" height="10.8" rx="2.2"/><path d="M2.4 6h11.2"/><circle cx="4.6" cy="4.3" r="0.6" fill="currentColor" stroke="none"/><circle cx="6.6" cy="4.3" r="0.6" fill="currentColor" stroke="none"/></svg>';
  const INV_X_SVG =
    '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>';

  const setInvalidEmbedHidden = (el, hidden) => {
    if (!el || el.nodeType !== 1) return;
    if (hidden) {
      if (el.getAttribute("data-cd-invalid-embed-hidden") !== "1") {
        el.setAttribute("data-cd-invalid-embed-hidden", "1");
      }
      const p = el.parentElement;
      if (
        p &&
        (p.tagName === "P" || p.tagName === "DIV") &&
        !p.hasAttribute("data-testid") &&
        !p.hasAttribute("data-markdown-root") &&
        p.children.length === 1
      ) {
        p.setAttribute("data-cd-embed-wrap-hidden", "1");
      }
    } else {
      if (el.hasAttribute("data-cd-invalid-embed-hidden")) el.removeAttribute("data-cd-invalid-embed-hidden");
      const p = el.parentElement;
      if (p && p.hasAttribute("data-cd-embed-wrap-hidden")) p.removeAttribute("data-cd-embed-wrap-hidden");
    }
  };

  const syncInvalidEmbeds = (root) => {
    const scope = root && root.nodeType === 1 ? root : document;
    const list =
      scope.matches && scope.matches(INV_EMBED_SEL)
        ? [scope]
        : scope.querySelectorAll
          ? scope.querySelectorAll(INV_EMBED_SEL)
          : [];
    if (!list.length) return;
    const locale = getTxtLocale();
    const copy = getInvalidEmbedCopy();
    for (let i = 0; i < list.length; i++) {
      const el = list[i];
      const view = el.closest && el.closest('[data-testid="conversation-view"]');
      if (!view) continue;
      if (el.getAttribute("data-cd-invalid-embed") !== "1") {
        const origText = String(el.textContent || "").trim();
        if (!/^Invalid embed:/i.test(origText)) continue;
        const rawDetail = origText.replace(/^Invalid embed:\s*/i, "").trim();
        const srcPart =
          rawDetail.replace(/\s*\((?:Failed to read|ENOENT|Error|Not found|Invalid)[^()]*\)\s*$/i, "").trim() ||
          rawDetail;
        const baseName = srcPart.split(/[\\/]/).pop().split(/[?#]/)[0].trim() || "widget.html";
        el.setAttribute("data-cd-orig-inv-text", origText);
        el.setAttribute("data-cd-inv-src", srcPart);
        el.setAttribute("data-cd-inv-base", baseName);
        el.setAttribute("data-cd-invalid-embed", "1");
      }
      const srcPart = el.getAttribute("data-cd-inv-src") || "";
      const baseName = el.getAttribute("data-cd-inv-base") || "widget.html";
      const cid = getCascadeScopeId(view);
      const invKey = cid + "|inv|" + srcPart;
      const shouldHide =
        !srcPart ||
        TRANSIENT_EMBED_SRC_RE.test(srcPart) ||
        hasHandledKey(invKey) ||
        getFollowingUserTurns(view, el).length > 0;
      if (shouldHide) {
        setInvalidEmbedHidden(el, true);
        continue;
      }
      setInvalidEmbedHidden(el, false);
      if (el.getAttribute("data-cd-inv-lang") !== locale || !el.querySelector(".cd-inv-lbl")) {
        el.setAttribute("data-cd-inv-lang", locale);
        el.innerHTML =
          '<span class="cd-inv-ico">' +
          INV_WIDGET_SVG +
          "</span>" +
          '<span class="cd-inv-lbl">' +
          escHtml(copy.unavailable) +
          "</span>" +
          '<code class="cd-inv-file">' +
          escHtml(baseName) +
          "</code>" +
          '<button type="button" class="cd-inv-x" aria-label="' +
          escHtml(copy.dismiss) +
          '">' +
          INV_X_SVG +
          "</button>";
        const xBtn = el.querySelector(".cd-inv-x");
        if (xBtn) {
          xBtn.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            recordHandledKey(invKey);
            setInvalidEmbedHidden(el, true);
          });
        }
      }
    }
  };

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
      const rawLexTxt = lexEl
        ? String(lexEl.innerText || lexEl.textContent || "").replace(/\u200B/g, "").trim()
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
      if (!card || !lexEl) return;
      const hasDocs = getScopeDocs(card).length > 0;
      const existingTxt = String(lexEl.innerText || lexEl.textContent || "").replace(/\u200B/g, "").trim();
      if (!hasDocs && !existingTxt) return;
      dismissTransientTailCards(card);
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

  const startInNewConversation = (cleanPrompt, autoSendNew, fallbackLex) => {
    const newBtn = document.querySelector('[data-testid="new-conversation-button"]');
    if (!newBtn) {
      if (fallbackLex && fillPlainTextIntoLexical(fallbackLex, cleanPrompt, true)) {
        fallbackLex.__cdLastCardFill = cleanPrompt;
        ensureComposerSendReady(fallbackLex, autoSendNew);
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
        tries >= 2 &&
        targetLex &&
        (!!targetLex.__lexicalEditor || tries >= 10) &&
        (targetLex !== fallbackLex ||
          !!document.querySelector('[data-testid="home-greeting"]') ||
          (tries >= 8 && readLexicalPlainText(targetLex) === ""));
      if (switched || (tries >= 28 && targetLex)) {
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
      let pendingCount = 0;
      for (let i = 0; i < total; i++) {
        const s0 = items[i].getAttribute("data-status") || "";
        if (s0 === "in_progress") activeCount++;
        else if (s0 === "pending") pendingCount++;
      }
      if (!plan._cdSpSeen) {
        plan._cdSpSeen = 1;
        const pView = plan.closest && plan.closest('[data-testid="conversation-view"]');
        if (
          pView &&
          !pView.hasAttribute("data-cd-switching") &&
          !pView.hasAttribute("data-cd-hydrating") &&
          (activeCount > 0 || pendingCount > 0) &&
          plan.closest('[data-turn-content="latest"]')
        ) {
          plan.setAttribute("data-cd-sp-enter", "1");
          plan._cdSpEnterTimer = window.setTimeout(() => {
            plan._cdSpEnterTimer = 0;
            if (plan.isConnected) plan.removeAttribute("data-cd-sp-enter");
          }, 240);
        }
      }
      const runningVal = activeCount > 0 ? "1" : "0";
      if (plan.getAttribute("data-cd-sp-running") !== runningVal) {
        plan.setAttribute("data-cd-sp-running", runningVal);
      }
      for (let i = 0; i < total; i++) {
        const it = items[i];
        const st = it.getAttribute("data-status") || "";
        const prevSt = it._cdPrevStatus;
        if (prevSt !== undefined && prevSt !== "done" && st === "done") {
          const pView = plan.closest && plan.closest('[data-testid="conversation-view"]');
          if (!pView || (!pView.hasAttribute("data-cd-switching") && !pView.hasAttribute("data-cd-hydrating"))) {
            it.setAttribute("data-cd-check-draw", "1");
          }
        } else if (st !== "done" && it.hasAttribute("data-cd-check-draw")) {
          it.removeAttribute("data-cd-check-draw");
        }
        it._cdPrevStatus = st;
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
    const fillPlan = computeMultiCardComposerFill(lexEl, spCid, planId, "item" + itemIdx, cleanPrompt, null, 2, wantClickSend, false);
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
    if (isExecAction) {
      const pref = normPromptPrefix(cleanPrompt);
      if (pref) {
        executedEmbedPrompts.add(pref);
        recordHandledKey(cid + "|row|" + pref);
      }
      if (hostEmbed && (isTurnWrapUpOnlyHtml(rawDoc) || data.id === "chip" || data.id === "start-all")) {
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
    if (!lexEl) return;
    bindCardDraftEditTracker(lexEl);
    const isClearSub = cleanPrompt === "__CLEAR_SUBGROUP__";
    const isClearCard = data.mode === "clear-card" || cleanPrompt === "__CLEAR__";
    const wantSend = !isClearCard && !isClearSub && data.mode === "send";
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
      const rEmbed = (rFrame && rFrame._cdOrigEmbed) || (rFrame && rFrame.closest && rFrame.closest('[data-testid="agent-embed"]'));
      const tailHost = rFrame && rFrame.closest && rFrame.closest(".cd-turn-tail-embed");
      if (rEmbed && rEmbed.getAttribute("data-cd-embed-docked") === "1" && !tailHost) return;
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
      const visEmbed =
        (visFrame && visFrame._cdOrigEmbed) ||
        (visFrame && visFrame.closest && visFrame.closest('[data-testid="agent-embed"]'));
      if (visEmbed && data.hidden === true) {
        const rawVis = getCanonicalEmbedRaw(visEmbed);
        if (isDecisionOrPatrolCardHtml(rawVis)) return;
        visEmbed._cdForceHidden = true;
        setEmbedHidden(visEmbed, true);
        const sig =
          (typeof data.sig === "string" && /^h[0-9a-f]{8}$/.test(data.sig) ? data.sig : "") ||
          getEmbedSigHash(getCascadeScopeId(resolveHostViewForEmbed(visFrame) || visEmbed), rawVis);
        if (sig) recordHandledKey(sig);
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
        if (firstCh && firstCh !== listBox && firstCh.getAttribute("data-cd-ask-receipt-head") !== "1") {
          firstCh.setAttribute("data-cd-ask-receipt-head", "1");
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

  const onAskCardEvent = (event) => {
    const tgt = event && event.target;
    if (!tgt || !tgt.closest) return;
    const card = tgt.closest('[data-cd-ask-card="1"], [data-cd-ask-frame="1"]');
    if (!card) return;
    const isMulti = card.getAttribute("data-cd-ask-multi") === "1";
    if (!isMulti) {
      if (tgt.closest('[data-cd-ask-writein-row="1"], [data-testid="ask-question-writein"]')) {
        card._cdWriteInSuppressedByOption = false;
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
    scheduleAskCardSync(card);
  };
  document.addEventListener("change", onAskCardEvent, true);
  document.addEventListener("input", onAskCardEvent, true);
  document.addEventListener("click", onAskCardEvent, true);
  document.addEventListener("pointerdown", onAskCardEvent, true);
  document.addEventListener("focusin", onAskCardEvent, true);
  document.addEventListener("focusout", onAskCardEvent, true);
  _bus.classHandlers.push((el) => {
    const tid = el.getAttribute("data-testid") || "";
    if (tid === "ask-question-option" || el.hasAttribute("data-cd-ask-writein-row")) {
      const card = el.closest('[data-cd-ask-card="1"], [data-cd-ask-frame="1"]');
      if (card) scheduleAskCardSync(card);
    }
  });

  const getActiveSwitchView = () => {
    const views = document.querySelectorAll('[data-testid="conversation-view"]');
    if (views.length === 1) return views[0];
    for (let i = 0; i < views.length; i++) {
      if (!views[i].closest("[data-pane-unfocused]")) return views[i];
    }
    return views[0] || null;
  };

  const cancelSwitchBounceAnims = (view) => {
    const qr = view && view.querySelector && view.querySelector('[data-quotable-root="true"]');
    if (!qr || typeof qr.getAnimations !== "function") return;
    try {
      const anims = qr.getAnimations({ subtree: true });
      for (let i = 0; i < anims.length; i++) {
        const a = anims[i];
        if (!a || a.animationName || a.transitionProperty) continue;
        const tgt = a.effect && a.effect.target;
        if (
          tgt &&
          tgt.nodeType === 1 &&
          !tgt.classList.contains("cd-wm-strip") &&
          !tgt.classList.contains("cd-dot-ind") &&
          tgt.getAttribute("data-testid") !== "status-loading-spinner"
        ) {
          a.finish();
        }
      }
    } catch {}
  };

  const clearRowsEnter = (view) => {
    if (!view) return;
    if (view._cdRowsEnterTimer) {
      window.clearTimeout(view._cdRowsEnterTimer);
      view._cdRowsEnterTimer = 0;
    }
    if (view._cdRowsEnterEl && view._cdRowsEnterEnd) {
      view._cdRowsEnterEl.removeEventListener("animationend", view._cdRowsEnterEnd);
    }
    view._cdRowsEnterEl = null;
    view._cdRowsEnterEnd = null;
    if (view.hasAttribute("data-cd-rows-enter")) view.removeAttribute("data-cd-rows-enter");
  };

  const syncViewOddWidth = (view, vp) => {
    if (!view || !vp || !vp.isConnected) return;
    const w = Math.round(vp.offsetWidth);
    if (w <= 0) return;
    const cs = getComputedStyle(view);
    const navRes = Math.round(parseFloat(cs.getPropertyValue("--conversation-nav-reserve")) || 0);
    const ovRes = Math.round(parseFloat(cs.getPropertyValue("--overview-panel-reserve")) || 0);
    const odd = ((w - navRes - ovRes) & 1) === 1;
    if (odd !== (view.getAttribute("data-cd-odd-w") === "1")) {
      if (odd) view.setAttribute("data-cd-odd-w", "1");
      else view.removeAttribute("data-cd-odd-w");
    }
  };

  let cachedTrajPool = null;
  const warmSubs = new Map();
  const visitedCids = new Set();
  const MAX_WARM_SUBS = 36;
  const idleWarmTimers = [];
  let prewarmSbEl = null;
  let prewarmSbScrollTimer = 0;
  const findTrajectoriesPool = () => {
    if (cachedTrajPool && typeof cachedTrajPool.subscribe === "function" && typeof cachedTrajPool.getAgentStates === "function") {
      return cachedTrajPool;
    }
    const anchor =
      document.querySelector('[data-testid="conversation-view"]') ||
      document.querySelector("[data-main-content-body]") ||
      document.querySelector('[data-testid="conversation-list-sidebar"]');
    if (!anchor) return null;
    const fk = Object.keys(anchor).find((k) => k.startsWith("__reactFiber$"));
    let cur = fk ? anchor[fk] : null;
    for (let i = 0; cur && i < 220; i++, cur = cur.return) {
      const val = cur.memoizedProps && cur.memoizedProps.value;
      if (
        val &&
        typeof val === "object" &&
        typeof val.subscribe === "function" &&
        typeof val.peek === "function" &&
        typeof val.getAgentStates === "function"
      ) {
        cachedTrajPool = val;
        return val;
      }
    }
    return null;
  };
  const warmCascade = (rawCid) => {
    const rawTrim = String(rawCid || "").trim();
    const cid = rawTrim.toLowerCase();
    if (!cid || cid === "conversation" || cid.indexOf("+") !== -1) return false;
    if (warmSubs.has(cid)) {
      const rec = warmSubs.get(cid);
      rec.at = performance.now();
      warmSubs.delete(cid);
      warmSubs.set(cid, rec);
      return true;
    }
    const pool = findTrajectoriesPool();
    if (!pool) return false;
    let sub = null;
    try {
      sub = pool.subscribe(rawTrim);
    } catch {
      return false;
    }
    if (!sub || typeof sub.unsubscribe !== "function") return false;
    warmSubs.set(cid, { sub, at: performance.now() });
    const activeCids = new Set();
    document.querySelectorAll('[data-testid="conversation-view"]').forEach((v) => {
      const vc = (v.getAttribute("data-cascade-id") || "").trim().toLowerCase();
      if (vc) activeCids.add(vc);
    });
    for (const [oldCid, rec] of warmSubs) {
      if (warmSubs.size <= MAX_WARM_SUBS) break;
      if (oldCid === cid || activeCids.has(oldCid)) continue;
      warmSubs.delete(oldCid);
      try {
        rec.sub.unsubscribe();
      } catch {}
    }
    return true;
  };
  const isCascadeWarmInPool = (rawCid) => {
    const cid = String(rawCid || "").trim().toLowerCase();
    if (!cid || cid === "conversation") return false;
    const pool = findTrajectoriesPool();
    if (!pool || typeof pool.peek !== "function") return true;
    let prov = null;
    try {
      prov = pool.peek(cid);
    } catch {}
    if (!prov && typeof pool.getAgentStates === "function") {
      try {
        const states = pool.getAgentStates();
        if (states && typeof states.get === "function") {
          const rec = states.get(cid);
          prov = rec && rec.provider;
        }
      } catch {}
    }
    if (!prov || typeof prov.getState !== "function") return false;
    try {
      const st = prov.getState();
      return !!(st && Array.isArray(st.turns) && st.turns.length > 0);
    } catch {
      return false;
    }
  };
  const schedulePinnedPrewarm = (initialDelayMs) => {
    if (document.hidden) return;
    const sb = document.querySelector('[data-testid="conversation-list-sidebar"]');
    const sbRect = sb && sb.getBoundingClientRect ? sb.getBoundingClientRect() : null;
    const rows = (sb || document).querySelectorAll('[data-testid="conversation-row-sidebar"][data-cascade-id]');
    const targets = [];
    const seen = new Set();
    for (let i = 0; i < rows.length && targets.length < 30; i++) {
      const r = rows[i];
      if (r.getAttribute("data-selected") === "true") continue;
      const c = (r.getAttribute("data-cascade-id") || "").trim();
      const lc = c.toLowerCase();
      if (!lc || seen.has(lc) || warmSubs.has(lc)) continue;
      if (sbRect && sbRect.height > 80) {
        const rr = r.getBoundingClientRect();
        if (rr.height > 0 && (rr.bottom < sbRect.top - 160 || rr.top > sbRect.bottom + 360)) continue;
      }
      seen.add(lc);
      targets.push(c);
    }
    const baseDelay = typeof initialDelayMs === "number" ? initialDelayMs : 400;
    for (let i = 0; i < targets.length; i++) {
      const tCid = targets[i];
      const tid = window.setTimeout(() => {
        if (!document.hidden) warmCascade(tCid);
      }, baseDelay + i * 80);
      idleWarmTimers.push(tid);
    }
  };
  const onSidebarPrewarmScroll = () => {
    if (document.hidden) return;
    if (prewarmSbScrollTimer) window.clearTimeout(prewarmSbScrollTimer);
    prewarmSbScrollTimer = window.setTimeout(() => {
      prewarmSbScrollTimer = 0;
      schedulePinnedPrewarm(80);
    }, 320);
  };
  const bindSidebarPrewarmScroll = () => {
    const sb = document.querySelector('[data-testid="conversation-list-sidebar"]');
    if (!sb || sb === prewarmSbEl) return;
    if (prewarmSbEl) prewarmSbEl.removeEventListener("scroll", onSidebarPrewarmScroll, true);
    prewarmSbEl = sb;
    sb.addEventListener("scroll", onSidebarPrewarmScroll, { capture: true, passive: true });
    schedulePinnedPrewarm(500);
  };

  const syncViewComposerReserve = (view) => {
    if (!view || !view.isConnected) return;
    const lastCh = view.lastElementChild;
    const region =
      lastCh && lastCh.classList && lastCh.classList.contains("flex-shrink-0")
        ? lastCh
        : view.querySelector(":scope > .flex-shrink-0");
    if (!region) return;
    const st = viewState.get(view);
    if (st && st.region === region && st.h > 0 && view.style.getPropertyValue("--cd-composer-h")) return;
    const h = Math.round(region.getBoundingClientRect().height);
    if (h > 0) {
      view.style.setProperty("--cd-composer-h", h + "px");
      if (st && st.region === region) st.h = h;
    }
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
    if (view._cdSettleRaf) {
      window.cancelAnimationFrame(view._cdSettleRaf);
      view._cdSettleRaf = 0;
    }
    clearRowsEnter(view);
    view._cdSwitchingUntil = 0;
    view._cdSettleGuardUntil = 0;
    view._cdSwitchTargetCid = "";
    view._cdSwitchPressAt = 0;
    view._cdSwitchSettled = false;
    view._cdBodySeenAt = 0;
    view._cdStableSince = 0;
    view._cdLastSettleH = -1;
    view._cdColdGated = false;
    view._cdPreparedCid = "";
    view._cdPostSwitchCid = "";
    if (view._cdPostSwitchRaf) {
      window.cancelAnimationFrame(view._cdPostSwitchRaf);
      view._cdPostSwitchRaf = 0;
    }
    settlingViews.delete(view);
    if (view.hasAttribute("data-cd-hydrating")) view.removeAttribute("data-cd-hydrating");
    if (view.hasAttribute("data-cd-switching")) view.removeAttribute("data-cd-switching");
    if (view.isConnected) syncEmbedLifecycleForView(view);
  };

  const COLD_SETTLE_STABLE_MS = 24;
  const COLD_SETTLE_CAP_MS = 180;
  const COLD_EMBED_CAP_MS = 480;
  const hasRealTurnSteps = (view) => {
    if (!view) return false;
    if (
      view.querySelector(
        '[data-quotable-root="true"] [data-testid="user-message"], [data-quotable-root="true"] [data-testid="agent-response"], [data-quotable-root="true"] [data-turn-content]'
      )
    ) {
      return true;
    }
    const rows = view.querySelectorAll(
      '[data-quotable-root="true"] > .gap-y-3 > :not([data-testid="hidden-slice-loading"]):not(.animate-pulse):not([role="status"])'
    );
    for (let i = 0; i < rows.length; i++) {
      if (rows[i].offsetHeight >= 16) return true;
    }
    return false;
  };
  const hasPendingColdAssets = (view, vp) => {
    let pendingEmbed = false;
    let pendingImg = false;
    const latestTurn = view.querySelector('[data-turn-content="latest"]');
    if (latestTurn) {
      const cid = getCascadeScopeId(view);
      if (latestTurn.querySelector(EMBED_LOADING_PLACEHOLDER_SEL) && !(cid && tailHeightByCid.get(cid) >= 24)) {
        pendingEmbed = true;
      }
      if (!pendingEmbed) {
        const embeds = latestTurn.querySelectorAll('[data-testid="agent-embed"], .cd-turn-tail-embed');
        for (let i = 0; i < embeds.length; i++) {
          const em = embeds[i];
          if (
            em.getAttribute("data-cd-embed-hidden") === "1" ||
            em.getAttribute("data-cd-embed-docked") === "1" ||
            em.getAttribute("data-cd-embed-ready") === "1" ||
            em.getAttribute("data-cd-embed-holding") === "1"
          ) {
            continue;
          }
          if (em.querySelector('iframe[data-testid="agent-embed-iframe"], iframe')) {
            pendingEmbed = true;
            break;
          }
        }
      }
    }
    if (vp) {
      const imgs = vp.querySelectorAll("img");
      const n = imgs.length;
      const start = Math.max(0, n - 6);
      for (let i = start; i < n; i++) {
        const im = imgs[i];
        if (!im.complete && !im.hasAttribute("data-cd-img-hold") && !im.getAttribute("height")) {
          pendingImg = true;
          break;
        }
      }
    }
    return { pendingEmbed, pendingImg };
  };
  const schedulePostSwitchPolish = (view, cid) => {
    if (!view || !view.isConnected) return;
    if (cid && view._cdPostSwitchCid === cid) return;
    view._cdPostSwitchCid = cid || "";
    if (view._cdPostSwitchRaf) window.cancelAnimationFrame(view._cdPostSwitchRaf);
    view._cdPostSwitchRaf = window.requestAnimationFrame(() => {
      view._cdPostSwitchRaf = 0;
      if (!view.isConnected) return;
      if (_bus.railSyncOverview) _bus.railSyncOverview();
      if (_bus.railKick) _bus.railKick();
      const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
      if (vp) {
        syncViewOddWidth(view, vp);
        sanitizeEscapedCurrencyCodes(vp);
      }
      syncViewAuxTags(view);
    });
  };

  const prepareSwitchSilent = (view) => {
    if (!view || !view.isConnected) return null;
    const curCid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    const firstForCid = !curCid || view._cdPreparedCid !== curCid;
    syncViewComposerReserve(view);
    if (firstForCid) {
      if (curCid) view._cdPreparedCid = curCid;
      const qr = view.querySelector('[data-quotable-root="true"]');
      if (qr) {
        const gap = qr.firstElementChild;
        const hr = gap && gap.classList && gap.classList.contains("gap-y-3") ? gap.nextElementSibling : qr.querySelector(":scope > .gap-y-3")?.nextElementSibling;
        const sp = hr && hr.classList && hr.classList.contains("h-px") ? hr.nextElementSibling : null;
        if (sp && sp.tagName === "DIV" && !sp.hasAttribute("data-testid") && sp.getAttribute("data-cd-tail-spacer") !== "1") {
          sp.setAttribute("data-cd-tail-spacer", "1");
        }
      }
    }
    const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
    if (vp) {
      markAsyncImages(vp);
      if (vp.querySelector('[data-testid="agent-embed"]')) evalEmbeds(vp);
      syncEmbedLifecycleForView(view);
      if (!view._cdNavDetached) {
        vp._cdLastDomShiftAt = performance.now();
        const content = getScrollContentEl(vp);
        const meta = content ? contentState.get(content) : null;
        pinBottomExact(vp, content, meta, false);
      }
    } else {
      syncEmbedLifecycleForView(view);
    }
    if (firstForCid) {
      cancelSwitchBounceAnims(view);
      upgradeLargeUserMessages(view);
    }
    return vp;
  };

  const isSwitchFastReady = (view, curCid, vp) => {
    if (!curCid || !isCascadeWarmInPool(curCid)) return false;
    if (visitedCids.has(curCid) && !view.hasAttribute("data-cd-hydrating")) return true;
    const pending = hasPendingColdAssets(view, vp);
    return !pending.pendingEmbed && !pending.pendingImg;
  };

  const pinAndRevealSwitch = (view, preVp) => {
    if (!view || !view.isConnected) return;
    if (view._cdHydrateTimer) {
      window.clearTimeout(view._cdHydrateTimer);
      view._cdHydrateTimer = 0;
    }
    if (view._cdSettleRaf) {
      window.cancelAnimationFrame(view._cdSettleRaf);
      view._cdSettleRaf = 0;
    }
    const now = performance.now();
    const curCid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    const pendingSw = _bus.pendingSwitchTarget;
    if (pendingSw && (!pendingSw.cid || pendingSw.cid === curCid)) {
      _bus.pendingSwitchTarget = null;
    }
    const waitMs = view._cdSwitchPressAt ? now - view._cdSwitchPressAt : 0;
    view._cdSwitchSettled = true;
    view._cdSwitchPressAt = 0;
    view._cdColdGated = false;
    const isHome = !!view.querySelector('[data-testid="home-greeting"]');
    const vp = preVp !== undefined ? preVp : prepareSwitchSilent(view);
    if (vp && !view._cdNavDetached) {
      const content = getScrollContentEl(vp);
      const meta = content ? contentState.get(content) : null;
      if (meta) meta.enteredAt = now;
    }
    if (!isHome && curCid && curCid !== "conversation") {
      visitedCids.add(curCid);
      warmCascade(curCid);
    }
    const wasHydrating = view.getAttribute("data-cd-hydrating") === "1";
    if (wasHydrating) view.removeAttribute("data-cd-hydrating");
    clearRowsEnter(view);
    if (!isHome && !view._cdNavDetached && wasHydrating && waitMs >= 100) {
      const rowsEl = view.querySelector('[data-quotable-root="true"] > .gap-y-3');
      if (rowsEl) {
        view.setAttribute("data-cd-rows-enter", "1");
        const onEnd = (ev) => {
          if (ev && ev.target !== rowsEl) return;
          clearRowsEnter(view);
        };
        view._cdRowsEnterEl = rowsEl;
        view._cdRowsEnterEnd = onEnd;
        rowsEl.addEventListener("animationend", onEnd);
        view._cdRowsEnterTimer = window.setTimeout(() => clearRowsEnter(view), 180);
      }
    }
    schedulePostSwitchPolish(view, curCid);
    if (view._cdSwitchEndTimer) window.clearTimeout(view._cdSwitchEndTimer);
    if (view._cdNavDetached) {
      finishViewSwitch(view);
      return;
    }
    view._cdSwitchingUntil = now + 260;
    view._cdSettleGuardUntil = now + 1400;
    settlingViews.add(view);
    view._cdSwitchEndTimer = window.setTimeout(() => {
      view._cdSwitchEndTimer = 0;
      if (!view.isConnected) return;
      if (view.hasAttribute("data-cd-switching")) view.removeAttribute("data-cd-switching");
      if (view.hasAttribute("data-cd-hydrating")) view.removeAttribute("data-cd-hydrating");
      view._cdSwitchingUntil = 0;
      view._cdSwitchSettled = false;
      syncEmbedLifecycleForView(view);
    }, 260);
  };

  const stepSwitchSettle = (view, fromMicrotask) => {
    if (!fromMicrotask) view._cdSettleRaf = 0;
    if (!view || !view.isConnected || view._cdSwitchSettled || !view.hasAttribute("data-cd-switching")) return;
    if (view._cdNavDetached) {
      pinAndRevealSwitch(view);
      return;
    }
    const curCid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    const target = view._cdSwitchTargetCid || "";
    const targetMatched = !target || curCid === target;
    if (!targetMatched) return;
    const isHome = !!view.querySelector('[data-testid="home-greeting"]');
    if (isHome) {
      pinAndRevealSwitch(view);
      return;
    }
    const hasSteps = hasRealTurnSteps(view);
    if (hasSteps) {
      const now = performance.now();
      const vp = prepareSwitchSilent(view);
      if (isSwitchFastReady(view, curCid, vp)) {
        pinAndRevealSwitch(view, vp);
        return;
      }
      if (!view._cdBodySeenAt) {
        view._cdBodySeenAt = now;
        view._cdStableSince = 0;
        view._cdLastSettleH = -1;
      }
      const content = getScrollContentEl(vp);
      const curH = content ? Math.round(content.offsetHeight) : 0;
      const pending = hasPendingColdAssets(view, vp);
      const hasPending = pending.pendingEmbed || pending.pendingImg;
      const elapsedBody = now - view._cdBodySeenAt;
      const capMs = pending.pendingEmbed ? COLD_EMBED_CAP_MS : COLD_SETTLE_CAP_MS;
      if (curH > 0) {
        if (curH !== view._cdLastSettleH) {
          view._cdLastSettleH = curH;
          view._cdStableSince = hasPending ? 0 : now;
        } else if (!hasPending && !view._cdStableSince) {
          view._cdStableSince = now;
        }
      } else {
        view._cdLastSettleH = -1;
        view._cdStableSince = 0;
      }
      const stableReady = !hasPending && view._cdStableSince > 0 && now - view._cdStableSince >= COLD_SETTLE_STABLE_MS;
      if (stableReady || elapsedBody >= capMs) {
        pinAndRevealSwitch(view, vp);
        return;
      }
      view._cdColdGated = true;
      if (vp && view.getAttribute("data-cd-hydrating") !== "1") {
        view.setAttribute("data-cd-hydrating", "1");
      }
      if (!view._cdSettleRaf) {
        view._cdSettleRaf = window.requestAnimationFrame(() => stepSwitchSettle(view, false));
      }
      return;
    }
    if (!hasSteps) {
      if (view.querySelector('[data-testid="autoscroll-viewport"]') && view.getAttribute("data-cd-hydrating") !== "1") {
        view.setAttribute("data-cd-hydrating", "1");
      }
    }
    if (!fromMicrotask && !view._cdSettleRaf) {
      view._cdSettleRaf = window.requestAnimationFrame(() => stepSwitchSettle(view, false));
    }
  };

  const scheduleSwitchSettle = (view) => {
    if (!view || view._cdSettleRaf) return;
    view._cdSettleRaf = window.requestAnimationFrame(() => stepSwitchSettle(view, false));
  };

  const armViewSwitch = (view, targetCid) => {
    if (!view) return;
    if (view._cdHydrateTimer) window.clearTimeout(view._cdHydrateTimer);
    if (view._cdSwitchEndTimer) window.clearTimeout(view._cdSwitchEndTimer);
    if (view._cdSettleRaf) {
      window.cancelAnimationFrame(view._cdSettleRaf);
      view._cdSettleRaf = 0;
    }
    clearRowsEnter(view);
    const now = performance.now();
    const normTarget = (targetCid || "").trim().toLowerCase();
    const pendingSw = _bus.pendingSwitchTarget;
    const pressAt =
      pendingSw && now - pendingSw.at < 1500 && (!pendingSw.cid || !normTarget || pendingSw.cid === normTarget)
        ? pendingSw.at
        : now;
    view._cdNavDetached = false;
    view._cdNavGuardUntil = 0;
    const prevVp = view.querySelector('[data-testid="autoscroll-viewport"]');
    if (prevVp) {
      prevVp._cdLastUserInputAt = 0;
      resetVpScrollGuard(prevVp);
      syncVpPinned(prevVp, true);
    }
    view._cdSwitchedAt = now;
    view._cdSwitchPressAt = pressAt;
    view._cdSwitchSettled = false;
    view._cdSwitchingUntil = now + 1800;
    view._cdSettleGuardUntil = now + 1800;
    view._cdSwitchTargetCid = normTarget;
    view._cdBodySeenAt = 0;
    view._cdStableSince = 0;
    view._cdLastSettleH = -1;
    view._cdColdGated = false;
    view._cdPreparedCid = "";
    view._cdPostSwitchCid = "";
    settlingViews.add(view);
    if (view.getAttribute("data-cd-switching") !== "1") view.setAttribute("data-cd-switching", "1");
    const curCid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    const targetMatched = !normTarget || curCid === normTarget;
    if (targetMatched) {
      const isHome = !!view.querySelector('[data-testid="home-greeting"]');
      if (isHome) {
        pinAndRevealSwitch(view);
        return;
      }
      if (hasRealTurnSteps(view)) {
        stepSwitchSettle(view, true);
      } else if (view.querySelector('[data-testid="autoscroll-viewport"]')) {
        if (view.getAttribute("data-cd-hydrating") !== "1") view.setAttribute("data-cd-hydrating", "1");
      }
    } else if (view.hasAttribute("data-cd-hydrating")) {
      view.removeAttribute("data-cd-hydrating");
    }
    if (!view._cdSwitchSettled) {
      if (targetMatched) scheduleSwitchSettle(view);
      view._cdHydrateTimer = window.setTimeout(() => {
        if (!view._cdSwitchSettled) pinAndRevealSwitch(view);
      }, 1200);
      view._cdSwitchEndTimer = window.setTimeout(() => finishViewSwitch(view), 1800);
    }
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
    const now = performance.now();
    const pendingSw = _bus.pendingSwitchTarget;
    if (pendingSw && now - pendingSw.at < 1500) {
      const allViews = document.querySelectorAll('[data-testid="conversation-view"]');
      for (let i = 0; i < allViews.length; i++) {
        const v = allViews[i];
        const vCid = (v.getAttribute("data-cascade-id") || "").trim().toLowerCase();
        if (
          vCid &&
          vCid !== "conversation" &&
          (!pendingSw.cid || vCid === pendingSw.cid) &&
          !v.hasAttribute("data-cd-switching") &&
          !v._cdSwitchSettled
        ) {
          armViewSwitch(v, vCid);
        }
      }
    }
    const views = document.querySelectorAll('[data-testid="conversation-view"][data-cd-switching="1"]');
    for (let i = 0; i < views.length; i++) {
      const view = views[i];
      if (view._cdNavDetached || now > (view._cdSwitchingUntil || 0)) {
        finishViewSwitch(view);
        continue;
      }
      if (!view._cdSwitchSettled) {
        stepSwitchSettle(view, true);
      }
    }
  };

  const ESCAPED_CURRENCY_CODE_RE =
    /^(?:[~≈±+\-]?\s*\\\$\d[\d,]*(?:\.\d+)?(?:[kKmMbB]|\/(?:mo|yr|month|year|天|月|年))?(?:\s*(?:USD|USDT|CAD|AUD|SGD|HKD))?)(?:\s*(?:\/|~|-|–|—|→|←|↔|⇒|->|=>|\+|±|vs\.?|至|到|\||,|、)\s*[~≈±+\-]?\s*\\\$\d[\d,]*(?:\.\d+)?(?:[kKmMbB]|\/(?:mo|yr|month|year|天|月|年))?(?:\s*(?:USD|USDT|CAD|AUD|SGD|HKD))?)*$/;

  const sanitizeSingleCurrencyCode = (code) => {
    const tn = code.firstChild;
    if (!tn || tn !== code.lastChild || tn.nodeType !== 3) return;
    const raw = tn.nodeValue || "";
    if (raw.indexOf("\\$") === -1) return;
    if (!code.closest || !code.closest("[data-markdown-root]") || code.closest("pre, .md-code-surface")) return;
    if (!ESCAPED_CURRENCY_CODE_RE.test(raw.trim())) return;
    if (typeof code._cdOrigEscCode !== "string") code._cdOrigEscCode = raw;
    tn.nodeValue = raw.replace(/\\\$(?=\d)/g, "$");
  };

  const sanitizeEscapedCurrencyCodes = (root) => {
    const scope = root && root.nodeType === 1 ? root : document;
    if (scope.tagName === "CODE") {
      sanitizeSingleCurrencyCode(scope);
      return;
    }
    if (!scope.querySelectorAll) return;
    const codes = scope.querySelectorAll(
      scope === document ? '[data-testid="conversation-view"] [data-markdown-root] code' : "code"
    );
    for (let i = 0; i < codes.length; i++) sanitizeSingleCurrencyCode(codes[i]);
  };

  const markAsyncImages = (root) => {
    const scope = root && root.nodeType === 1 ? root : document;
    if (scope.tagName === "IMG") {
      applyImgDimFromCache(scope);
      return;
    }
    if (!scope.querySelectorAll) return;
    const imgs = scope.querySelectorAll(
      scope === document ? '[data-testid="conversation-view"] img' : "img"
    );
    for (let i = 0; i < imgs.length; i++) {
      applyImgDimFromCache(imgs[i]);
    }
  };

  const isModalZoomState = (v) =>
    !!(v && typeof v === "object" && typeof v.zoom === "number" && v.pan && typeof v.pan.x === "number" && typeof v.pan.y === "number");

  const findMediaModalZoomHook = (img) => {
    if (!img) return null;
    const fk = Object.keys(img).find((k) => k.startsWith("__reactFiber$"));
    let cur = fk ? img[fk] : null;
    for (let i = 0; cur && i < 14; i++, cur = cur.return) {
      let h = cur.memoizedState;
      let found = null;
      const refs = [];
      for (let j = 0; h && j < 18; j++, h = h.next) {
        const ms = h.memoizedState;
        if (!found && isModalZoomState(ms) && h.queue && typeof h.queue.dispatch === "function") {
          found = { state: ms, dispatch: h.queue.dispatch, isV242: typeof ms.animated === "boolean", refs };
        } else if (ms && typeof ms === "object" && Object.prototype.hasOwnProperty.call(ms, "current") && isModalZoomState(ms.current)) {
          refs.push(ms);
        }
      }
      if (found) return found;
    }
    return null;
  };

  const readModalLiveState = (hook, img) => {
    if (hook && hook.refs && hook.refs.length) {
      const live = hook.refs[hook.refs.length - 1].current;
      if (isModalZoomState(live)) return live;
    }
    if (hook && isModalZoomState(hook.state)) return hook.state;
    return parseModalTransform(img);
  };

  const applyModalZoomState = (hook, nextState) => {
    if (!hook || !nextState) return;
    if (hook.refs && hook.refs.length) {
      for (let i = 0; i < hook.refs.length; i++) {
        hook.refs[i].current = nextState;
      }
    }
    hook.dispatch(nextState);
  };

  const clampModalPanAxis = (panVal, scaledDim, centerCoord, boundMin, boundMax) => {
    const viewSpan = boundMax - boundMin;
    if (!Number.isFinite(scaledDim) || !Number.isFinite(viewSpan) || scaledDim <= 0 || viewSpan <= 0) {
      return panVal === 0 ? 0 : panVal;
    }
    const margin = Math.min(64, scaledDim / 2, viewSpan / 2);
    const half = scaledDim / 2;
    return Math.min(boundMax - margin - centerCoord + half, Math.max(boundMin + margin - centerCoord - half, panVal)) || 0;
  };

  const computeV242ModalGeom = (img, prev) => {
    const rect = img.getBoundingClientRect();
    const stage = img.closest && img.closest('[data-testid="media-modal-stage"]');
    const stageRect = stage ? stage.getBoundingClientRect() : null;
    let liveZoom = Math.max(0.1, Number(prev.zoom) || 1);
    let livePanX = liveZoom > 1 && prev.pan ? Number(prev.pan.x) || 0 : 0;
    let livePanY = liveZoom > 1 && prev.pan ? Number(prev.pan.y) || 0 : 0;
    if (prev.animated && typeof DOMMatrixReadOnly === "function") {
      try {
        const tf = getComputedStyle(img).transform;
        if (tf && tf !== "none") {
          const mat = new DOMMatrixReadOnly(tf);
          if (Number.isFinite(mat.a) && mat.a > 0 && Number.isFinite(mat.e) && Number.isFinite(mat.f)) {
            liveZoom = mat.a;
            livePanX = mat.e;
            livePanY = mat.f;
          }
        }
      } catch {}
    }
    const baseW = rect.width > 0 ? rect.width / liveZoom : 0;
    const baseH = rect.height > 0 ? rect.height / liveZoom : 0;
    const cx = rect.left + rect.width / 2 - livePanX;
    const cy = rect.top + rect.height / 2 - livePanY;
    return { rect, stageRect, baseW, baseH, cx, cy, liveZoom, livePanX, livePanY };
  };

  const computeV242NextState = (img, prev, r2, clientX, clientY, animated) => {
    const g = computeV242ModalGeom(img, prev);
    const r1 = prev.animated ? g.liveZoom : Math.max(0.1, Number(prev.zoom) || 1);
    const tx1 = prev.animated ? g.livePanX : r1 > 1 && prev.pan ? Number(prev.pan.x) || 0 : 0;
    const ty1 = prev.animated ? g.livePanY : r1 > 1 && prev.pan ? Number(prev.pan.y) || 0 : 0;
    if (r2 <= 1) {
      return { zoom: r2, pan: { x: 0, y: 0 }, animated: !!animated };
    }
    const ratio = r2 / r1;
    const offX = clientX - g.cx;
    const offY = clientY - g.cy;
    let nx = offX - (offX - tx1) * ratio || 0;
    let ny = offY - (offY - ty1) * ratio || 0;
    if (g.stageRect && g.baseW > 0 && g.baseH > 0) {
      nx = clampModalPanAxis(nx, g.baseW * r2, g.cx, g.stageRect.left, g.stageRect.right);
      ny = clampModalPanAxis(ny, g.baseH * r2, g.cy, g.stageRect.top, g.stageRect.bottom);
    }
    return { zoom: r2, pan: { x: nx, y: ny }, animated: !!animated };
  };

  const parseModalTransform = (img) => {
    const tf = (img && img.style && img.style.transform) || "";
    const sm = tf.match(/scale\(\s*([\d.]+)\s*\)/);
    const tm = tf.match(/translate\(\s*([-\d.]+)px\s*,\s*([-\d.]+)px\s*\)/);
    return {
      zoom: sm ? Math.max(0.1, Number(sm[1]) || 1) : 1,
      pan: {
        x: tm ? Number(tm[1]) || 0 : 0,
        y: tm ? Number(tm[2]) || 0 : 0
      }
    };
  };

  let modalPress = null;
  let lastModalZoomClickAt = 0;
  let modalWheelTimer = 0;
  let inSyntheticModalWheel = false;

  const stepModalImageZoom = (img, clientX, clientY) => {
    if (!img || !img.isConnected) return;
    const hook = findMediaModalZoomHook(img);
    if (hook && hook.isV242) {
      const prev = readModalLiveState(hook, img);
      const g = computeV242ModalGeom(img, prev);
      const r1 = Math.max(0.1, Number(prev.zoom) || 1);
      const natRatioW = img.naturalWidth > 0 && g.baseW > 0 ? img.naturalWidth / g.baseW : 0;
      const natRatioH = img.naturalHeight > 0 && g.baseH > 0 ? img.naturalHeight / g.baseH : 0;
      const natRatio = Math.max(natRatioW, natRatioH, 2);
      let r2 = 1;
      if (r1 < 1.85) {
        r2 = 2;
      } else if (natRatio > 2.35 && r1 < Math.min(4, natRatio) - 0.25) {
        r2 = Math.min(4, Math.max(3, Math.round(natRatio * 2) / 2));
      } else {
        r2 = 1;
      }
      applyModalZoomState(hook, computeV242NextState(img, prev, r2, clientX, clientY, true));
      return;
    }
    const rect = img.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    if (hook) {
      hook.dispatch((prev) => {
        const pObj = prev && typeof prev === "object" ? prev : { zoom: 1, pan: { x: 0, y: 0 } };
        const r1 = Math.max(0.1, Number(pObj.zoom) || 1);
        const tx1 = r1 > 1 && pObj.pan ? Number(pObj.pan.x) || 0 : 0;
        const ty1 = r1 > 1 && pObj.pan ? Number(pObj.pan.y) || 0 : 0;
        const baseW = rect.width > 0 ? rect.width / r1 : 0;
        const baseH = rect.height > 0 ? rect.height / r1 : 0;
        const natRatioW = img.naturalWidth > 0 && baseW > 0 ? img.naturalWidth / baseW : 0;
        const natRatioH = img.naturalHeight > 0 && baseH > 0 ? img.naturalHeight / baseH : 0;
        const natRatio = Math.max(natRatioW, natRatioH, 2);
        let r2 = 1;
        if (r1 < 1.85) {
          r2 = 2;
        } else if (natRatio > 2.35 && r1 < Math.min(4.5, natRatio) - 0.25) {
          r2 = Math.min(4.5, Math.max(3, Math.round(natRatio * 2) / 2));
        } else {
          r2 = 1;
        }
        const nextPan =
          r2 <= 1
            ? { x: 0, y: 0 }
            : {
                x: tx1 * (r1 / r2) + (clientX - cx) * (1 / r2 - 1 / r1),
                y: ty1 * (r1 / r2) + (clientY - cy) * (1 / r2 - 1 / r1)
              };
        return { zoom: r2, pan: nextPan };
      });
      return;
    }
    img.dispatchEvent(
      new MouseEvent("dblclick", {
        bubbles: true,
        cancelable: true,
        clientX,
        clientY
      })
    );
  };

  const onModalPointerDownCapture = (ev) => {
    if (ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.altKey) {
      modalPress = null;
      return;
    }
    const tgt = ev.target;
    const img = tgt && tgt.closest ? tgt.closest('[data-testid="media-modal-image"]') : null;
    if (!img) {
      modalPress = null;
      return;
    }
    modalPress = {
      img,
      pointerId: ev.pointerId,
      x: ev.clientX,
      y: ev.clientY,
      at: performance.now(),
      moved: false
    };
  };

  const onModalPointerMoveCapture = (ev) => {
    if (!modalPress || ev.pointerId !== modalPress.pointerId) return;
    if (!modalPress.moved && Math.hypot(ev.clientX - modalPress.x, ev.clientY - modalPress.y) > 5) {
      modalPress.moved = true;
    }
  };

  const onModalPointerUpCapture = (ev) => {
    if (!modalPress || ev.pointerId !== modalPress.pointerId) return;
    const press = modalPress;
    modalPress = null;
    if (press.moved || ev.button !== 0 || !press.img.isConnected) return;
    const now = performance.now();
    if (now - press.at > 600) return;
    if (now - lastModalZoomClickAt < 320) return;
    lastModalZoomClickAt = now;
    const cx = ev.clientX;
    const cy = ev.clientY;
    queueMicrotask(() => stepModalImageZoom(press.img, cx, cy));
  };

  const onModalDblClickCapture = (ev) => {
    const tgt = ev.target;
    if (!tgt || !tgt.closest || !tgt.closest('[data-testid="media-modal-image"]')) return;
    if (performance.now() - lastModalZoomClickAt < 450) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
    }
  };

  const onModalWheelCapture = (ev) => {
    if (inSyntheticModalWheel) return;
    const tgt = ev.target;
    if (!tgt || !tgt.closest) return;
    const stage = tgt.closest('[data-testid="media-modal-stage"]');
    if (!stage) return;
    const img = stage.querySelector('[data-testid="media-modal-image"]');
    if (!img) return;
    const hook = findMediaModalZoomHook(img);
    if (hook && hook.isV242) {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.shiftKey) return;
      if (Math.abs(ev.deltaX) > 0) return;
      const prev = readModalLiveState(hook, img);
      const r1 = Math.max(0.1, Number(prev.zoom) || 1);
      if (r1 > 1 && ev.deltaMode === 0 && (!Number.isInteger(ev.deltaY) || Math.abs(ev.deltaY) < 48)) return;
      const rawDelta = ev.deltaMode === 1 ? ev.deltaY * 32 : ev.deltaMode === 2 ? ev.deltaY * 320 : ev.deltaY;
      if (!rawDelta) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      const clamped = Math.max(-64, Math.min(64, rawDelta));
      let r2 = Math.min(6, Math.max(0.5, r1 * Math.exp(-clamped * 0.0045)));
      if (((r1 > 1 && r2 < 1) || (r1 < 1 && r2 > 1)) && Math.abs(r2 - 1) < 0.03) r2 = 1;
      if (Math.abs(r2 - r1) < 1e-4) return;
      applyModalZoomState(hook, computeV242NextState(img, prev, r2, ev.clientX, ev.clientY, false));
      return;
    }
    ev.preventDefault();
    ev.stopImmediatePropagation();
    const rawDelta = ev.deltaMode === 1 ? ev.deltaY * 32 : ev.deltaMode === 2 ? ev.deltaY * 320 : ev.deltaY;
    if (!rawDelta) return;
    const clamped = Math.max(-64, Math.min(64, rawDelta));
    if (hook) {
      const rect = img.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const evX = ev.clientX;
      const evY = ev.clientY;
      img.style.transition = "none";
      if (modalWheelTimer) window.clearTimeout(modalWheelTimer);
      modalWheelTimer = window.setTimeout(() => {
        modalWheelTimer = 0;
        if (img.isConnected) img.style.transition = "";
      }, 140);
      hook.dispatch((prev) => {
        const pObj = prev && typeof prev === "object" ? prev : parseModalTransform(img);
        const r1 = Math.max(0.1, Number(pObj.zoom) || 1);
        const tx1 = r1 > 1 && pObj.pan ? Number(pObj.pan.x) || 0 : 0;
        const ty1 = r1 > 1 && pObj.pan ? Number(pObj.pan.y) || 0 : 0;
        let r2 = Math.min(6, Math.max(0.5, r1 * Math.exp(-clamped * 0.0045)));
        if (((r1 > 1 && r2 < 1) || (r1 < 1 && r2 > 1)) && Math.abs(r2 - 1) < 0.03) r2 = 1;
        if (Math.abs(r2 - r1) < 1e-4) return pObj;
        const nextPan =
          r2 <= 1
            ? { x: 0, y: 0 }
            : {
                x: tx1 * (r1 / r2) + (evX - cx) * (1 / r2 - 1 / r1),
                y: ty1 * (r1 / r2) + (evY - cy) * (1 / r2 - 1 / r1)
              };
        return { zoom: r2, pan: nextPan };
      });
      return;
    }
    inSyntheticModalWheel = true;
    try {
      stage.dispatchEvent(
        new WheelEvent("wheel", {
          bubbles: false,
          cancelable: true,
          ctrlKey: true,
          deltaY: clamped * 0.45,
          clientX: ev.clientX,
          clientY: ev.clientY
        })
      );
    } finally {
      inSyntheticModalWheel = false;
    }
  };

  document.addEventListener("pointerdown", onModalPointerDownCapture, true);
  document.addEventListener("pointermove", onModalPointerMoveCapture, true);
  document.addEventListener("pointerup", onModalPointerUpCapture, true);
  document.addEventListener("dblclick", onModalDblClickCapture, true);
  document.addEventListener("wheel", onModalWheelCapture, { capture: true, passive: false });

  _bus.tagPortalCards = tagPortalCards;
  _bus.markAsyncImages = markAsyncImages;
  _bus.sanitizeCurrencyCodes = sanitizeEscapedCurrencyCodes;
  _bus.beginCascadeSwitch = beginCascadeSwitch;
  _bus.checkSwitchProgress = checkSwitchProgress;
  const readMentionCmd = (m) => {
    const sel = m.querySelector(".select-text, [data-pill-label]");
    if (sel) return (sel.textContent || "").trim();
    let out = "";
    const walk = (n) => {
      if (!n) return;
      if (n.nodeType === 3) {
        out += n.nodeValue || "";
        return;
      }
      if (n.nodeType !== 1) return;
      const tag = (n.tagName || "").toUpperCase();
      if (tag === "SVG" || tag === "STYLE") return;
      if (n.getAttribute("aria-hidden") === "true") return;
      if (n.classList && (n.classList.contains("google-symbols") || n.classList.contains("codicon"))) return;
      for (let c = n.firstChild; c; c = c.nextSibling) walk(c);
    };
    walk(m);
    return out.trim();
  };

  const syncCompactReceipts = (view) => {
    if (!view || !view.querySelector) return;
    const qr = view.querySelector('[data-quotable-root="true"]');
    const gap =
      qr &&
      (qr.firstElementChild && qr.firstElementChild.classList && qr.firstElementChild.classList.contains("gap-y-3")
        ? qr.firstElementChild
        : qr.querySelector(".gap-y-3"));
    if (!gap) return;
    const kids = gap.children;
    if (!kids.length) return;
    let lastTurnWrap = null;
    for (let i = kids.length - 1; i >= 0; i--) {
      const k = kids[i];
      if (k.tagName === "H1" || k.hasAttribute("data-ag-plugin-ui")) continue;
      lastTurnWrap = k;
      break;
    }
    const cid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    const sbSpin = cid
      ? !!document.querySelector(`[data-testid="conversation-row-sidebar"][data-cascade-id="${cid}" i] [data-testid="status-loading-spinner"]`)
      : false;
    const viewBusy = !!view.querySelector('[data-testid="input-cancel-button"]') || sbSpin;
    const locale = getTxtLocale();
    const copy = COMPACT_RECEIPT_LABELS[locale] || COMPACT_RECEIPT_LABELS.en;
    for (let i = 0; i < kids.length; i++) {
      const wrap = kids[i];
      if (wrap.tagName === "H1" || wrap.hasAttribute("data-ag-plugin-ui")) continue;
      const um = wrap.querySelector('[data-testid="user-message"]');
      const turnCol = um ? um.parentElement : null;
      if (!turnCol) continue;
      const contentEl = um.querySelector('[data-testid="user-message-content"]');
      let isCompact = false;
      if (contentEl && !contentEl.hasAttribute("data-cd-txt-upgraded")) {
        const rawTxt = (contentEl.textContent || "").trim();
        if (rawTxt.length > 0 && rawTxt.length <= 48) {
          const mentions = contentEl.querySelectorAll(".context-scope-mention");
          if (mentions.length === 1) {
            if (rawTxt === (mentions[0].textContent || "").trim()) {
              isCompact = /^\/?compact$/i.test(readMentionCmd(mentions[0]));
            }
          } else if (mentions.length === 0) {
            isCompact = /^\/compact$/i.test(rawTxt);
          }
        }
      }
      const existing = turnCol.querySelector(':scope > [data-testid="cd-compact-receipt"]');
      if (
        !isCompact ||
        turnCol.querySelector('[role="alert"], [data-testid="error-message"], [data-testid="planner-response-text"], [data-markdown-root]')
      ) {
        if (existing) existing.remove();
        continue;
      }
      const isLatest = wrap === lastTurnWrap;
      const hasNativeLoading = !!turnCol.querySelector(
        '[data-testid="agent-loading"], [data-testid="ephemeral-tool-status"], .animate-shimmer-text'
      );
      let desired = "done";
      if (isLatest && (viewBusy || hasNativeLoading)) {
        desired = hasNativeLoading ? "hide" : "running";
      }
      if (desired === "hide") {
        if (existing) existing.remove();
        continue;
      }
      const labelTxt = desired === "running" ? copy.running : copy.done;
      let el = existing;
      if (!el) {
        el = document.createElement("div");
        el.className = "cd-compact-receipt";
        el.setAttribute("data-testid", "cd-compact-receipt");
        el.setAttribute("data-ag-plugin-ui", "1");
        el.setAttribute("data-ag-no-i18n", "1");
        um.insertAdjacentElement("afterend", el);
      } else if (um.nextElementSibling !== el) {
        um.insertAdjacentElement("afterend", el);
      }
      if (el.getAttribute("data-cd-compact-state") !== desired || el.getAttribute("data-cd-lang") !== locale) {
        el.setAttribute("data-cd-compact-state", desired);
        el.setAttribute("data-cd-lang", locale);
        el.innerHTML =
          desired === "running"
            ? `<span class="cd-compact-ic cd-compact-ic-run" aria-hidden="true"></span><span class="cd-compact-lbl"></span>`
            : `<span class="cd-compact-ic cd-compact-ic-done" aria-hidden="true">${COMPACT_CHECK_SVG}</span><span class="cd-compact-lbl"></span>`;
        const lblNode = el.lastElementChild;
        if (lblNode) lblNode.textContent = labelTxt;
      }
    }
  };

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
    syncCompactReceipts(view);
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
  _bus.syncInvalidEmbeds = syncInvalidEmbeds;
  _bus.dismissTransientTailCards = dismissTransientTailCards;
  _bus.evalEmbed = (el) => {
    if (!el) return;
    const embed =
      el.getAttribute && el.getAttribute("data-testid") === "agent-embed"
        ? el
        : el.closest && el.closest('[data-testid="agent-embed"]');
    if (embed) normalizeGraphiteCardEmbed(embed);
    if (!embed || !seenEmbeds.has(embed)) evalEmbeds((embed && embed.parentElement) || el.parentElement || el);
  };

  const scan = (force) => {
    if (document.hidden && !force) return;
    try {
      if (!compTaggedThisTurn) tagComposers();
      upgradeLargeUserMessages(document);
      syncStepPlans(document);
      document.querySelectorAll('[data-testid="conversation-view"]').forEach((view) => {
        syncViewAuxTags(view);
        const lastCh = view.lastElementChild;
        const region =
          lastCh && lastCh.classList && lastCh.classList.contains("flex-shrink-0")
            ? lastCh
            : view.querySelector(":scope > .flex-shrink-0");
        const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
        const content = getScrollContentEl(vp);
        const cid = view.getAttribute("data-cascade-id") || "";
        let st = viewState.get(view);
        const prevCid = st ? st.cid : "";
        const normCid = cid.trim().toLowerCase();
        const pendingSw = _bus.pendingSwitchTarget;
        const freshMountedSwitch =
          !st &&
          !!normCid &&
          normCid !== "conversation" &&
          !!(pendingSw && performance.now() - pendingSw.at < 1500 && (!pendingSw.cid || pendingSw.cid === normCid));
        if ((st && prevCid !== cid) || freshMountedSwitch) {
          const hadPrevCid = !!(st && prevCid);
          view._cdNavDetached = false;
          view._cdNavGuardUntil = 0;
          if ((hadPrevCid || freshMountedSwitch) && !view.hasAttribute("data-cd-switching")) {
            armViewSwitch(view, cid);
          } else if (view.hasAttribute("data-cd-switching")) {
            checkSwitchProgress();
          }
          if (freshMountedSwitch && _bus.pendingSwitchTarget === pendingSw) _bus.pendingSwitchTarget = null;
        }
        if (st && st.region === region && st.vp === vp && st.content === content) {
          if (st.cid !== cid) {
            st.cid = cid;
            const meta = content ? contentState.get(content) : null;
            if (meta) {
              meta.enteredAt = performance.now();
              meta.h = content.offsetHeight;
              meta.atBottom =
                !view._cdNavDetached &&
                (view.hasAttribute("data-cd-switching") ||
                  view.hasAttribute("data-cd-hydrating") ||
                  !vp ||
                  vp.scrollHeight - vp.scrollTop - vp.clientHeight <= 36);
              syncVpPinned(vp, meta.atBottom);
            }
          }
          if (normCid && normCid !== "conversation" && !view.hasAttribute("data-cd-switching") && !view.hasAttribute("data-cd-hydrating")) {
            visitedCids.add(normCid);
            warmCascade(normCid);
          }
          bindSidebarPrewarmScroll();
          const embedScope = vp || view;
          embedScope.querySelectorAll('[data-testid="agent-embed"]').forEach((embed) => {
            normalizeGraphiteCardEmbed(embed);
            if (!seenEmbeds.has(embed)) evalEmbeds(embed.parentElement || embedScope);
          });
          syncEmbedLifecycleForView(view);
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
          evalEmbeds(vp || view);
          sanitizeEscapedCurrencyCodes(vp || view);
          syncEmbedLifecycleForView(view);
          viewState.delete(view);
          return;
        }
        const initH = Math.round(region.getBoundingClientRect().height);
        st = { region, vp, content, cid, h: initH > 0 ? initH : -1 };
        if (initH > 0) view.style.setProperty("--cd-composer-h", initH + "px");
        if (vp) {
          const w = Math.round(vp.offsetWidth);
          const cs = getComputedStyle(view);
          const navRes = Math.round(parseFloat(cs.getPropertyValue("--conversation-nav-reserve")) || 0);
          const ovRes = Math.round(parseFloat(cs.getPropertyValue("--overview-panel-reserve")) || 0);
          if (((w - navRes - ovRes) & 1) === 1) view.setAttribute("data-cd-odd-w", "1");
          else view.removeAttribute("data-cd-odd-w");
        }
        evalEmbeds(vp || view);
        sanitizeEscapedCurrencyCodes(vp || view);
        syncEmbedLifecycleForView(view);
        viewState.set(view, st);
        regionObserver.observe(region);
        if (vp) viewportObserver.observe(vp);
        if (content && vp) {
          const initAtBottom =
            !view._cdNavDetached &&
            (view.hasAttribute("data-cd-switching") ||
              view.hasAttribute("data-cd-hydrating") ||
              vp.scrollHeight - vp.scrollTop - vp.clientHeight <= 36);
          const meta = { vp, view, h: content.offsetHeight, enteredAt: performance.now(), atBottom: initAtBottom };
          contentState.set(content, meta);
          syncVpPinned(vp, initAtBottom);
          bindViewportTracker(vp, view, meta);
          contentObserver.observe(content);
          if (normCid && normCid !== "conversation" && !view.hasAttribute("data-cd-switching") && !view.hasAttribute("data-cd-hydrating")) {
            visitedCids.add(normCid);
            warmCascade(normCid);
          }
          bindSidebarPrewarmScroll();
          if (view.hasAttribute("data-cd-switching") || view.hasAttribute("data-cd-hydrating")) {
            checkSwitchProgress();
          }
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

  const UNREADY_ACTIVE_EMBED_SEL =
    '[data-testid="agent-embed"]:not([data-cd-embed-sized="1"]):not([data-cd-embed-hidden="1"]):not([data-cd-embed-docked="1"]), .cd-turn-tail-embed:not([data-cd-embed-sized="1"]):not([data-cd-embed-hidden="1"])';

  let scanQueued = false;
  let scanRaf = 0;
  const queueScan = () => {
    if (scanQueued || document.hidden) return;
    if (document.querySelector('[data-testid="conversation-view"][data-cd-switching="1"]')) {
      if (scanRaf) return;
      scanRaf = window.requestAnimationFrame(() => {
        scanRaf = 0;
        if (!document.hidden) scan();
      });
      return;
    }
    scanQueued = true;
    queueMicrotask(() => {
      scanQueued = false;
      scan();
    });
  };
  const flushPendingViewports = () => {
    if (document.hidden) return;
    const vps = document.querySelectorAll('[data-testid="autoscroll-viewport"]');
    for (let i = 0; i < vps.length; i++) {
      const vp = vps[i];
      if (vp._cdNeedsWakeFlush || vp._cdCollapsedUnfocused) {
        vp._cdCollapsedUnfocused = false;
        flushViewportAfterCollapse(vp, !!vp._cdFlushSnapBottom);
      }
    }
  };
  const onWinFocusWakeEmbeds = () => {
    if (!document.hidden) {
      flushPendingViewports();
      if (document.querySelector(UNREADY_ACTIVE_EMBED_SEL)) {
        queueScan();
      }
    }
  };
  window.addEventListener("focus", onWinFocusWakeEmbeds, { passive: true });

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
      if (!needScan && document.querySelector(UNREADY_ACTIVE_EMBED_SEL)) {
        needScan = true;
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
  scan(true);
  tagPortalCards(document);
  markAsyncImages(document);
  sanitizeEscapedCurrencyCodes(document);
  queueMicrotask(() => scan(true));
  _bus.layoutKick = queueScan;
  _bus.tagComposers = tagComposers;
  _bus.pinSettlingViews = pinSettlingViews;
  _bus.syncPendingTailRoomHold = syncPendingTailRoomHold;
  _bus.pinViewToBottomIfAtBottom = (view) => {
    if (!view || !view.isConnected) return;
    const now = performance.now();
    if (view._cdNavDetached || now < (view._cdNavGuardUntil || 0)) return;
    const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
    if (!vp || now - (vp._cdLastUserInputAt || 0) < 350 || isVpScrollCooling(vp, now)) return;
    const content = getScrollContentEl(vp);
    const meta = content ? contentState.get(content) : null;
    const maxT = Math.max(0, vp.scrollHeight - vp.clientHeight);
    if ((meta && meta.atBottom) || maxT - vp.scrollTop <= 56) {
      vp._cdLastDomShiftAt = now;
      pinBottomExact(vp, content, meta, false);
    }
  };
  _bus.warmCascade = warmCascade;
  schedulePinnedPrewarm();
  _bus.onCollapsibleShrink = (el, snapHint) => {
    const vp = el && el.closest && el.closest('[data-testid="autoscroll-viewport"]');
    if (!vp) return;
    const view = vp.closest && vp.closest('[data-testid="conversation-view"]');
    if (view && view.hasAttribute("data-cd-hydrating")) return;
    const now = performance.now();
    if (isVpScrollCooling(vp, now)) return;
    if (!document.hasFocus()) vp._cdCollapsedUnfocused = true;
    const navLocked = !!(view && (view._cdNavDetached || now < (view._cdNavGuardUntil || 0)));
    const content = getScrollContentEl(vp);
    const meta = content ? contentState.get(content) : null;
    const maxT = Math.max(0, vp.scrollHeight - vp.clientHeight);
    const shouldSnap = !!(snapHint && !navLocked && ((meta && meta.atBottom) || maxT - vp.scrollTop <= 40));
    flushViewportAfterCollapse(vp, shouldSnap);
  };
  _bus.cascadeHandlers.push(queueScan);
  _bus.langHandlers.push(syncTxtDocLabels);
  _bus.langHandlers.push(() => syncInvalidEmbeds(document));
  _bus.langHandlers.push(() => {
    document.querySelectorAll('[data-testid="conversation-view"]').forEach(syncCompactReceipts);
  });
  _bus.visHandlers.push(() => {
    if (document.hidden) flushAllPatchedEditors();
    else {
      scan();
      flushPendingViewports();
    }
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
    document.removeEventListener("change", onAskCardEvent, true);
    document.removeEventListener("input", onAskCardEvent, true);
    document.removeEventListener("click", onAskCardEvent, true);
    document.removeEventListener("pointerdown", onAskCardEvent, true);
    document.removeEventListener("focusin", onAskCardEvent, true);
    document.removeEventListener("focusout", onAskCardEvent, true);
    document.removeEventListener("pointerdown", onModalPointerDownCapture, true);
    document.removeEventListener("pointermove", onModalPointerMoveCapture, true);
    document.removeEventListener("pointerup", onModalPointerUpCapture, true);
    document.removeEventListener("dblclick", onModalDblClickCapture, true);
    document.removeEventListener("wheel", onModalWheelCapture, true);
    if (modalWheelTimer) window.clearTimeout(modalWheelTimer);
    modalWheelTimer = 0;
    modalPress = null;
    window.removeEventListener("message", onEmbedFillMessage, true);
    window.removeEventListener("focus", onWinFocusWakeEmbeds);
    window.removeEventListener("pagehide", onPageHideFlush);
    closePastePreview();
    pastedDocsByScope.clear();
    composerCardSlotsByCid.clear();
    cardComposerDraftsByCid.clear();
    while (draftTrackerCleanups.length) {
      const cleanFn = draftTrackerCleanups.pop();
      try {
        cleanFn();
      } catch {}
    }
    for (const [, st] of patchedEditors) {
      restorePatchedUpd(st);
    }
    patchedEditors.clear();
    document.querySelectorAll('[data-markdown-root] code').forEach((code) => {
      if (typeof code._cdOrigEscCode === "string") {
        if (code.firstChild && code.firstChild === code.lastChild && code.firstChild.nodeType === 3) {
          code.firstChild.nodeValue = code._cdOrigEscCode;
        }
        delete code._cdOrigEscCode;
      }
    });
    document.querySelectorAll(".cd-txt-doc-card, .cd-um-fold-btn, .cd-paste-doc-strip, .cd-paste-queue-send-btn, .cd-sp-head, .cd-ask-rec-pill, .cd-compact-receipt").forEach((el) => {
      if (el.classList.contains("cd-ask-rec-pill")) {
        const ns = el.nextSibling;
        if (ns && ns.nodeType === 3 && typeof ns._cdOrigRecPrefix === "string") {
          ns.nodeValue = ns._cdOrigRecPrefix + ns.nodeValue;
          delete ns._cdOrigRecPrefix;
        }
      }
      el.remove();
    });
    document.querySelectorAll("[data-cd-ask-receipt]").forEach((bx) => {
      if (bx._cdRecEnterTimer) window.clearTimeout(bx._cdRecEnterTimer);
      bx.removeAttribute("data-cd-ask-receipt");
      bx.removeAttribute("data-cd-receipt-enter");
    });
    document.querySelectorAll("[data-cd-ask-receipt-head]").forEach((hd) => {
      hd.removeAttribute("data-cd-ask-receipt-head");
    });
    document.querySelectorAll('[data-testid="step-plan"]').forEach((pl) => {
      if (pl._cdSpEnterTimer) window.clearTimeout(pl._cdSpEnterTimer);
      delete pl._cdSpSeen;
      pl.removeAttribute("data-cd-sp-enter");
      pl.removeAttribute("data-cd-sp-running");
    });
    document.querySelectorAll('[data-testid="step-plan-item"]').forEach((el) => {
      if (el._cdSpTimer) window.clearTimeout(el._cdSpTimer);
      delete el._cdPrevStatus;
      el.removeAttribute("data-cd-sp-cta");
      el.removeAttribute("data-cd-sp-filled");
      el.removeAttribute("data-cd-check-draw");
    });
    document.querySelectorAll('[data-testid="send-button"][data-cd-paste-ready="1"]').forEach((btn) => {
      btn.removeAttribute("data-cd-paste-ready");
    });
    document.querySelectorAll(".cd-turn-tail-embed").forEach((te) => {
      if (te._cdRemoveTimer) window.clearTimeout(te._cdRemoveTimer);
      if (te._cdEnterTimer) window.clearTimeout(te._cdEnterTimer);
      te.removeAttribute("data-cd-tail-enter");
      te.removeAttribute("data-cd-tail-fade");
      te.removeAttribute("data-cd-embed-holding");
    });
    document.querySelectorAll(".cd-turn-tail-slot").forEach((sl) => {
      if (sl._cdRoomHoldTimer) window.clearTimeout(sl._cdRoomHoldTimer);
      sl.removeAttribute("data-cd-room-hold");
      sl.style.removeProperty("--cd-room-h");
    });
    document.querySelectorAll(".cd-turn-tail-iframe, [data-testid=\"agent-embed\"] iframe").forEach((fr) => {
      clearPendingEmbedFallback(fr);
    });
    document.querySelectorAll('[data-testid="agent-embed"][data-cd-embed-docked="1"]').forEach((el) => {
      delete el._cdRawCache;
      delete el._cdOrigSandbox;
      delete el._cdTailEmbed;
      el.removeAttribute("data-cd-embed-docked");
    });
    document.querySelectorAll('[data-testid="agent-embed"]').forEach((el) => {
      delete el._cdRawCache;
    });
    document.querySelectorAll(".cd-turn-tail-slot").forEach((el) => el.remove());
    document.querySelectorAll('[data-testid="agent-embed"][data-cd-embed-hidden="1"]').forEach((el) => {
      delete el._cdForceHidden;
      el.removeAttribute("data-cd-embed-hidden");
    });
    document.querySelectorAll('[data-cd-invalid-embed="1"]').forEach((el) => {
      const orig = el.getAttribute("data-cd-orig-inv-text");
      if (orig !== null) el.textContent = orig;
      el.removeAttribute("data-cd-invalid-embed");
      el.removeAttribute("data-cd-invalid-embed-hidden");
      el.removeAttribute("data-cd-orig-inv-text");
      el.removeAttribute("data-cd-inv-src");
      el.removeAttribute("data-cd-inv-base");
      el.removeAttribute("data-cd-inv-lang");
    });
    document.querySelectorAll('[data-cd-embed-wrap-hidden="1"]').forEach((el) => {
      el.removeAttribute("data-cd-embed-wrap-hidden");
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
      delete view._cdSettleGuardUntil;
      delete view._cdSwitchedAt;
      delete view._cdSwitchPressAt;
      delete view._cdSwitchSettled;
      delete view._cdSwitchTargetCid;
      delete view._cdHydrateTimer;
      delete view._cdSwitchEndTimer;
      delete view._cdSettleRaf;
      delete view._cdRowsEnterTimer;
      delete view._cdRowsEnterEl;
      delete view._cdRowsEnterEnd;
      delete view._cdBodySeenAt;
      delete view._cdStableSince;
      delete view._cdLastSettleH;
      delete view._cdColdGated;
      delete view._cdPreparedCid;
      delete view._cdPostSwitchCid;
      delete view._cdPostSwitchRaf;
    }
    if (scanRaf) {
      window.cancelAnimationFrame(scanRaf);
      scanRaf = 0;
    }
    settlingViews.clear();
    if (embedHeightSaveTimer) {
      window.clearTimeout(embedHeightSaveTimer);
      flushEmbedHeightCache();
    }
    if (imgDimSaveTimer) {
      window.clearTimeout(imgDimSaveTimer);
      flushImgDimCache();
    }
    if (prewarmSbScrollTimer) {
      window.clearTimeout(prewarmSbScrollTimer);
      prewarmSbScrollTimer = 0;
    }
    if (prewarmSbEl) {
      prewarmSbEl.removeEventListener("scroll", onSidebarPrewarmScroll, true);
      prewarmSbEl = null;
    }
    embedHeightCacheBySig.clear();
    tailHeightByCid.clear();
    imgDimCacheBySrc.clear();
    visitedCids.clear();
    document.querySelectorAll('[data-cd-img-hold="1"]').forEach((im) => releaseImgHold(im));
    while (idleWarmTimers.length) {
      window.clearTimeout(idleWarmTimers.pop());
    }
    for (const [, rec] of warmSubs) {
      try {
        rec.sub.unsubscribe();
      } catch {}
    }
    warmSubs.clear();
    cachedTrajPool = null;
    viewState.clear();
    document.querySelectorAll('[data-cd-comp-env="1"]').forEach((el) => el.remove());
    document.querySelectorAll("[data-cd-gutter]").forEach((el) => el.removeAttribute("data-cd-gutter"));
    ["data-cd-comp-shell","data-cd-has-toolbar","data-cd-comp-toolbar","data-cd-comp-card","data-cd-comp-editor","data-cd-comp-lex","data-cd-comp-att","data-cd-comp-flat","data-cd-comp-add","data-cd-comp-model","data-cd-comp-actions","data-cd-voice-slot","data-cd-comp-perm","data-cd-perm-turbo","data-cd-comp-ctx","data-cd-model-fallback","data-cd-tail-spacer","data-cd-exp-rail","data-cd-txt-host","data-cd-txt-collapsed","data-cd-um-host","data-cd-um-folded","data-cd-has-paste-docs","data-cd-has-unrecognized-text","data-cd-hover-card","data-cd-hover-shell","data-cd-ask-frame","data-cd-ask-card","data-cd-ask-inner","data-cd-ask-kind","data-cd-ask-multi","data-cd-ask-head","data-cd-ask-head-wrap","data-cd-ask-body","data-cd-ask-list","data-cd-ask-opt-item","data-cd-ask-sel","data-cd-ask-bottom","data-cd-ask-writein-sel","data-cd-ask-writein-row","data-cd-writein-active","data-cd-rec-upgraded","data-cd-ask-footer","data-cd-ask-primary","data-cd-switching","data-cd-hydrating","data-cd-rows-enter","data-cd-pinned","data-cd-img-hold","data-cd-has-tail-slot","data-cd-embed-ready","data-cd-embed-provisional","data-cd-embed-sized","data-cd-embed-holding","data-cd-room-hold","data-cd-tail-fade"].forEach((a) => {
      document.querySelectorAll("[" + a + "]").forEach((el) => el.removeAttribute(a));
    });
  });
})();


