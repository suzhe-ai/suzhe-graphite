(function initRunMeta() {
  const num = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  const fmtDur = (sec) => {
    if (sec < 60) return sec + "s";
    if (sec < 3600) return Math.floor(sec / 60) + "m " + (sec % 60) + "s";
    return Math.floor(sec / 3600) + "h " + Math.floor((sec % 3600) / 60) + "m";
  };
  const fmtTok = (n) => {
    if (n < 1000) return String(n);
    if (n < 100000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
    return Math.round(n / 1000) + "k";
  };
  const estTok = (s) => {
    if (typeof s !== "string" || !s) return 0;
    let a = 0;
    let w = 0;
    for (let i = 0; i < s.length; i++) {
      if (s.charCodeAt(i) < 128) a++;
      else w++;
    }
    return a / 4 + w;
  };
  const estStep = (v) => {
    let t = estTok(v.thinking) + estTok(v.response) + estTok(v.modifiedResponse);
    if (Array.isArray(v.toolCalls)) {
      for (let i = 0; i < v.toolCalls.length; i++) {
        const tc = v.toolCalls[i];
        if (tc) t += estTok(tc.name || "") + estTok(tc.argumentsJson || tc.originalArgumentsJson || tc.arguments || "");
      }
    }
    return t;
  };

  const CHASE_TICK_MS = 60;
  const stepTokCache = new WeakMap();
  const provUnsubs = new Map();
  const sendSeen = new Map();
  const shown = new Map();
  const animShownKeyByCid = new Map();
  let timer = 0;
  let timerFast = false;

  const isHostVisible = (host) =>
    !!(host && host.isConnected && !host.hidden && !(host.closest && host.closest('[hidden], [style*="display: none"], [style*="display:none"]')));

  const bindProviderLive = (cid, prov) => {
    if (!cid || !prov || typeof prov.onDidChange !== "function") return;
    const prev = provUnsubs.get(cid);
    if (prev && prev.prov === prov) return;
    if (prev && typeof prev.unsub === "function") {
      try {
        prev.unsub();
      } catch {}
    }
    try {
      const sub = prov.onDidChange(() => kick());
      const unsub = typeof sub === "function" ? sub : sub && typeof sub.dispose === "function" ? () => sub.dispose() : null;
      provUnsubs.set(cid, { prov, unsub });
    } catch {}
  };

  const readTurn = (view, cid) => {
    let st = null;
    try {
      const prov = _bus.resolveAgentState ? _bus.resolveAgentState(view, cid) : null;
      if (prov) bindProviderLive(cid, prov);
      st = prov && typeof prov.getState === "function" ? prov.getState() : null;
    } catch {}
    if (!st || !Array.isArray(st.turns) || !st.turns.length) return null;
    const turn = st.turns[st.turns.length - 1];
    const startIdx = num(turn.startStepIndex);
    const startMs = num(turn.startTimeMs);
    const steps = st.trajectorySlice && Array.isArray(st.trajectorySlice.stepsInSlice) ? st.trajectorySlice.stepsInSlice : [];
    const lastIdx = steps.length - 1;
    let tok = 0;
    for (let i = lastIdx; i >= 0; i--) {
      const s = steps[i];
      const m = s && s.metadata;
      const si = m && m.sourceTrajectoryStepInfo;
      const idx = si && si.stepIndex != null ? num(si.stepIndex) : -1;
      if (idx >= 0 && idx < startIdx) break;
      if (m && m.modelUsage) {
        tok += num(m.modelUsage.outputTokens);
      } else if (s && s.step && s.step.case === "plannerResponse" && s.step.value) {
        if (i < lastIdx && stepTokCache.has(s)) {
          tok += stepTokCache.get(s);
        } else {
          const est = estStep(s.step.value);
          if (i < lastIdx) stepTokCache.set(s, est);
          tok += est;
        }
      }
    }
    return { startMs, tok: Math.round(tok), key: startIdx + ":" + startMs };
  };

  const advanceDisplayTok = (prevDisp, targetTok, dtMs) => {
    if (prevDisp >= targetTok) return targetTok;
    if (dtMs < 32) return prevDisp;
    const gap = targetTok - prevDisp;
    const ticks = Math.min(4, dtMs / CHASE_TICK_MS);
    const frac = 1 - Math.pow(0.84, ticks);
    const step = Math.max(1, Math.ceil(gap * frac));
    return Math.min(targetTok, prevDisp + step);
  };

  const resolveViewMetaText = (view, cid, now) => {
    const isInstant = !!view.querySelector("[data-cd-instant-loading]");
    if (isInstant && !sendSeen.has(cid)) sendSeen.set(cid, now);
    const turn = readTurn(view, cid);
    const sent = sendSeen.get(cid) || 0;
    let startMs = turn ? turn.startMs : 0;
    let rawTok = turn ? turn.tok : 0;
    let key = turn ? turn.key : "";
    if (sent && (!startMs || startMs < sent - 3000)) {
      startMs = sent;
      rawTok = 0;
      key = "s:" + sent;
    } else if (sent && !isInstant) {
      sendSeen.delete(cid);
    }
    if (!startMs || startMs > now + 5000) return null;
    const prev = shown.get(cid);
    const sameTurn = !!(prev && prev.key === key);
    const targetTok = sameTurn ? Math.max(prev.targetTok, rawTok) : rawTok;
    let dispTok = targetTok;
    let chaseAt = now;
    if (sameTurn) {
      if (prev.dispTok < targetTok) {
        const nextDisp = advanceDisplayTok(prev.dispTok, targetTok, now - prev.chaseAt);
        dispTok = nextDisp;
        chaseAt = nextDisp !== prev.dispTok ? now : prev.chaseAt;
      } else {
        dispTok = targetTok;
      }
    } else if (sent && now - sent < 4000 && targetTok > 12) {
      dispTok = advanceDisplayTok(0, targetTok, CHASE_TICK_MS);
    }
    shown.set(cid, { key, targetTok, dispTok, chaseAt });
    const tok = dispTok;
    const sec = Math.max(0, Math.floor((now - startMs) / 1000));
    return {
      text: fmtDur(sec) + (tok > 0 ? " · " + fmtTok(tok) + " tokens" : "") + " ·",
      key,
      chasing: dispTok < targetTok
    };
  };

  const ensureMeta = (host, dot, cid, key) => {
    let meta = host.querySelector(":scope > .cd-run-meta");
    if (!meta) {
      meta = document.createElement("span");
      meta.className = "cd-run-meta";
      meta.setAttribute("data-ag-plugin-ui", "1");
      meta.setAttribute("data-ag-no-i18n", "1");
      meta.setAttribute("aria-hidden", "true");
      if (cid && key && animShownKeyByCid.get(cid) !== key) {
        animShownKeyByCid.set(cid, key);
        meta.setAttribute("data-cd-run-meta-in", "1");
      }
      dot.after(meta);
    } else if (meta.previousElementSibling !== dot) {
      dot.after(meta);
    }
    if (host.getAttribute("data-cd-run-meta") !== "1") host.setAttribute("data-cd-run-meta", "1");
    return meta;
  };

  const dropMeta = (host) => {
    const meta = host.querySelector(":scope > .cd-run-meta");
    if (meta) meta.remove();
    if (host.hasAttribute("data-cd-run-meta")) host.removeAttribute("data-cd-run-meta");
  };

  const armNextTick = (fast) => {
    if (document.hidden) return;
    if (timer) {
      if (fast && !timerFast) {
        window.clearTimeout(timer);
        timer = 0;
      } else {
        return;
      }
    }
    timerFast = !!fast;
    const delay = fast ? CHASE_TICK_MS : 1000 - (Date.now() % 1000) + 8;
    timer = window.setTimeout(sync, delay);
  };

  const attachForHost = (host, dot) => {
    if (!host || !dot || document.hidden || !isHostVisible(host)) return;
    const view = host.closest && host.closest('[data-testid="conversation-view"]');
    if (!view) return;
    const cid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    const res = resolveViewMetaText(view, cid, Date.now());
    if (!res) return;
    const meta = ensureMeta(host, dot, cid, res.key);
    if (meta.textContent !== res.text) meta.textContent = res.text;
    armNextTick(res.chasing);
  };

  const sync = () => {
    if (timer) {
      window.clearTimeout(timer);
      timer = 0;
      timerFast = false;
    }
    if (document.hidden) return;
    const now = Date.now();
    const jobs = [];
    let anyChasing = false;
    const views = document.querySelectorAll('[data-testid="conversation-view"]');
    for (let v = 0; v < views.length; v++) {
      const view = views[v];
      const cid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
      const dots = view.querySelectorAll('.cd-dot-ind:not([data-cd-dot-stage="depart"])');
      const live = [];
      for (let i = 0; i < dots.length; i++) {
        const host = dots[i].parentElement;
        if (isHostVisible(host)) live.push([host, dots[i]]);
      }
      const stale = view.querySelectorAll("[data-cd-run-meta]");
      for (let i = 0; i < stale.length; i++) {
        if (!live.some((p) => p[0] === stale[i])) jobs.push(() => dropMeta(stale[i]));
      }
      if (!live.length) {
        sendSeen.delete(cid);
        continue;
      }
      const res = resolveViewMetaText(view, cid, now);
      if (!res) continue;
      if (res.chasing) anyChasing = true;
      for (let i = 0; i < live.length; i++) {
        const [host, dot] = live[i];
        jobs.push(() => {
          const meta = ensureMeta(host, dot, cid, res.key);
          if (meta.textContent !== res.text) meta.textContent = res.text;
        });
      }
    }
    for (let i = 0; i < jobs.length; i++) jobs[i]();
    if (document.querySelector("[data-cd-run-meta]")) {
      armNextTick(anyChasing);
    }
  };

  let queued = false;
  const kick = () => {
    if (queued || document.hidden) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      sync();
    });
  };

  _bus.runMetaKick = kick;
  _bus.runMetaAttach = attachForHost;
  _bus.cascadeHandlers.push(kick);
  _bus.visHandlers.push(kick);
  kick();
  const bootTimer = window.setTimeout(kick, 600);

  onClean(() => {
    window.clearTimeout(bootTimer);
    if (timer) window.clearTimeout(timer);
    timer = 0;
    timerFast = false;
    for (const rec of provUnsubs.values()) {
      if (rec && typeof rec.unsub === "function") {
        try {
          rec.unsub();
        } catch {}
      }
    }
    provUnsubs.clear();
    _bus.runMetaKick = null;
    _bus.runMetaAttach = null;
    document.querySelectorAll("[data-cd-run-meta]").forEach(dropMeta);
    sendSeen.clear();
    shown.clear();
    animShownKeyByCid.clear();
  });
})();
