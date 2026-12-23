(function initRunMeta() {
  const num = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  const tsMs = (ts) => {
    if (!ts) return 0;
    if (typeof ts === "number") return Number.isFinite(ts) ? ts : 0;
    if (ts.seconds != null) {
      const s = Number(ts.seconds);
      const n = Number(ts.nanos || 0);
      return Number.isFinite(s) && s > 0 ? s * 1000 + (Number.isFinite(n) ? Math.round(n / 1e6) : 0) : 0;
    }
    return 0;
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
  const queuedAnchorByKey = new Map();
  const turnAnchorByKey = new Map();
  const blockedPauseByCid = new Map();
  const idleKeyByCid = new Map();
  let timer = 0;
  let timerFast = false;

  const isHostVisible = (host) =>
    !!(host && host.isConnected && !host.hidden && !(host.closest && host.closest('[hidden], [style*="display: none"], [style*="display:none"]')));

  const isCidMountedInView = (targetCid) => {
    if (!targetCid) return false;
    const views = document.querySelectorAll('[data-testid="conversation-view"]');
    for (let i = 0; i < views.length; i++) {
      if ((views[i].getAttribute("data-cascade-id") || "").trim().toLowerCase() === targetCid) return true;
    }
    return false;
  };

  const bindProviderLive = (cid, prov) => {
    if (!cid || !prov || typeof prov.onDidChange !== "function") return;
    const prev = provUnsubs.get(cid);
    if (prev && prev.prov === prov) return;
    if (prev && typeof prev.unsub === "function") {
      try {
        prev.unsub();
      } catch {}
    }
    if (provUnsubs.size >= 6) {
      for (const [oldCid, rec] of provUnsubs) {
        if (oldCid !== cid && !isCidMountedInView(oldCid)) {
          provUnsubs.delete(oldCid);
          if (rec && typeof rec.unsub === "function") {
            try {
              rec.unsub();
            } catch {}
          }
          if (provUnsubs.size < 6) break;
        }
      }
    }
    try {
      const sub = prov.onDidChange(() => {
        if (!document.hidden && isCidMountedInView(cid)) kick();
      });
      const unsub = typeof sub === "function" ? sub : sub && typeof sub.dispose === "function" ? () => sub.dispose() : null;
      provUnsubs.set(cid, { prov, unsub });
    } catch {}
  };

  const USER_WAIT_TOOL_RE = /^(?:ask_question|ask_user|request_user|confirm)/i;
  const USER_WAIT_CASE_RE = /askquestion|ask_question|userinteraction|interactiontakeover|permission|approval|waitforuser/i;
  const stepHasUserWaitToolCall = (s) => {
    const calls = s && s.step && s.step.case === "plannerResponse" && s.step.value && s.step.value.toolCalls;
    if (!Array.isArray(calls)) return false;
    for (let i = 0; i < calls.length; i++) {
      if (calls[i] && USER_WAIT_TOOL_RE.test(calls[i].name || "")) return true;
    }
    return false;
  };
  const isUserWaitStepInSlice = (steps, idx) => {
    const s = steps[idx];
    const sc = (s && s.step && s.step.case) || "";
    if (USER_WAIT_CASE_RE.test(sc)) return true;
    if (sc === "plannerResponse" || sc === "userInput" || sc === "systemMessage") return false;
    for (let p = idx - 1; p >= 0 && idx - p <= 6; p--) {
      const ps = steps[p];
      const pCase = (ps && ps.step && ps.step.case) || "";
      if (pCase === "userInput") return false;
      if (pCase === "plannerResponse") return stepHasUserWaitToolCall(ps);
    }
    return false;
  };

  const readTurn = (view, cid, now) => {
    let st = null;
    try {
      const prov = _bus.resolveAgentState ? _bus.resolveAgentState(view.parentElement || document, cid) : null;
      if (prov) bindProviderLive(cid, prov);
      st = prov && typeof prov.getState === "function" ? prov.getState() : null;
    } catch {}
    if (!st || !Array.isArray(st.turns) || !st.turns.length) return null;
    let turn = null;
    for (let ti = st.turns.length - 1; ti >= 0; ti--) {
      if (st.turns[ti]) {
        turn = st.turns[ti];
        break;
      }
    }
    if (!turn) return null;
    let startIdx = num(turn.startStepIndex);
    let turnStartMs = num(turn.startTimeMs);
    const steps = st.trajectorySlice && Array.isArray(st.trajectorySlice.stepsInSlice) ? st.trajectorySlice.stepsInSlice : [];
    const lastIdx = steps.length - 1;
    let firstSliceIdx = -1;
    for (let i = 0; i <= lastIdx; i++) {
      const si0 = steps[i] && steps[i].metadata && steps[i].metadata.sourceTrajectoryStepInfo;
      if (si0 && si0.stepIndex != null) {
        firstSliceIdx = num(si0.stepIndex);
        break;
      }
    }
    for (let i = lastIdx; i >= 0; i--) {
      const s = steps[i];
      if (s && s.step && s.step.case === "userInput") {
        const m = s.metadata;
        const si = m && m.sourceTrajectoryStepInfo;
        const uIdx = si && si.stepIndex != null ? num(si.stepIndex) : -1;
        if (uIdx > startIdx) {
          startIdx = uIdx;
          const uMs = tsMs(m && m.createdAt);
          if (uMs > 0) turnStartMs = uMs;
        }
        break;
      }
    }
    let tok = 0;
    let prevEndMs = 0;
    let prevScan = 0;
    const execSteps = [];
    for (let i = lastIdx; i >= 0; i--) {
      const s = steps[i];
      const m = s && s.metadata;
      const si = m && m.sourceTrajectoryStepInfo;
      const idx = si && si.stepIndex != null ? num(si.stepIndex) : -1;
      if (idx >= 0 && idx < startIdx) {
        const endT = tsMs(m && (m.completedAt || m.startedAt || m.createdAt));
        if (endT > prevEndMs) prevEndMs = endT;
        if (prevEndMs > 0 || ++prevScan >= 6) break;
        continue;
      }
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
      const sc = s && s.step ? s.step.case : "";
      if (sc !== "userInput" && sc !== "systemMessage") {
        if (isUserWaitStepInSlice(steps, i)) {
          if (execSteps.length > 0) execSteps[execSteps.length - 1].afterUserWait = true;
          continue;
        }
        const cMs = tsMs(m && m.createdAt);
        if (cMs > 0) {
          const eMs = tsMs((s && s.taskDetails && s.taskDetails.movedToBackgroundAt) || (m && (m.completedAt || m.createdAt)));
          execSteps.push({
            cMs,
            eMs: eMs >= cMs ? eMs : cMs,
            execId: (m && m.executionId) || "",
            afterUserWait: false
          });
          if (stepHasUserWaitToolCall(s) && execSteps.length >= 2) {
            execSteps[execSteps.length - 2].afterUserWait = true;
          }
        }
      }
    }
    const sliceHasTurnStart = firstSliceIdx >= 0 && firstSliceIdx <= startIdx;
    let elapsedMs = -1;
    let latestMs = 0;
    let liveSegStartMs = 0;
    if (sliceHasTurnStart && execSteps.length > 0) {
      let priorWorkMs = 0;
      let segExecId = "";
      let segStart = 0;
      let segEnd = 0;
      let firstSegStart = 0;
      let segStarted = false;
      for (let k = execSteps.length - 1; k >= 0; k--) {
        const es = execSteps[k];
        const eid = es.execId || segExecId;
        if (!segStarted) {
          segStarted = true;
          segExecId = eid;
          segStart = prevEndMs > 0 && es.cMs < prevEndMs ? prevEndMs : es.cMs;
          firstSegStart = segStart;
          segEnd = Math.max(segStart, es.eMs);
        } else if (!es.afterUserWait && eid === segExecId && es.cMs <= segEnd + 5000) {
          if (es.eMs > segEnd) segEnd = es.eMs;
        } else {
          priorWorkMs += Math.max(0, segEnd - segStart);
          segExecId = eid;
          segStart = es.cMs;
          segEnd = Math.max(segStart, es.eMs);
        }
      }
      if (firstSegStart > 0) {
        const tKey = cid + ":" + startIdx;
        if (turnAnchorByKey.size > 64) turnAnchorByKey.clear();
        turnAnchorByKey.set(tKey, { startMs: firstSegStart });
      }
      liveSegStartMs = segStart;
      latestMs = Math.max(execSteps[0].eMs, execSteps[0].cMs);
      elapsedMs = priorWorkMs + Math.max(0, now - segStart);
    } else if (!sliceHasTurnStart && execSteps.length > 0 && turnAnchorByKey.has(cid + ":" + startIdx)) {
      const savedAnchor = turnAnchorByKey.get(cid + ":" + startIdx);
      let priorWorkMs = 0;
      let segExecId = "";
      let segStart = 0;
      let segEnd = 0;
      let segStarted = false;
      for (let k = execSteps.length - 1; k >= 0; k--) {
        const es = execSteps[k];
        const eid = es.execId || segExecId;
        if (!segStarted) {
          segStarted = true;
          segExecId = eid;
          segStart = savedAnchor && savedAnchor.startMs > 0 && savedAnchor.startMs <= es.cMs ? savedAnchor.startMs : es.cMs;
          segEnd = Math.max(segStart, es.eMs);
        } else if (!es.afterUserWait && eid === segExecId && es.cMs <= segEnd + 5000) {
          if (es.eMs > segEnd) segEnd = es.eMs;
        } else {
          priorWorkMs += Math.max(0, segEnd - segStart);
          segExecId = eid;
          segStart = es.cMs;
          segEnd = Math.max(segStart, es.eMs);
        }
      }
      liveSegStartMs = segStart;
      latestMs = Math.max(execSteps[0].eMs, execSteps[0].cMs);
      elapsedMs = priorWorkMs + Math.max(0, now - segStart);
    } else if (sliceHasTurnStart && prevEndMs > 0 && (!turnStartMs || turnStartMs < prevEndMs - 1000)) {
      const aKey = cid + ":" + startIdx;
      let anchor = queuedAnchorByKey.get(aKey) || 0;
      if (!anchor) {
        if (queuedAnchorByKey.size > 64) queuedAnchorByKey.clear();
        anchor = now - prevEndMs >= 0 && now - prevEndMs < 15000 ? prevEndMs : now;
        queuedAnchorByKey.set(aKey, anchor);
      }
      liveSegStartMs = anchor;
      latestMs = anchor;
      elapsedMs = Math.max(0, now - anchor);
    } else if (turnStartMs > 0 && turnStartMs <= now + 5000) {
      liveSegStartMs = turnStartMs;
      latestMs = execSteps.length > 0 ? Math.max(execSteps[0].eMs, execSteps[0].cMs) : turnStartMs;
      elapsedMs = Math.max(0, now - turnStartMs);
    }
    return {
      elapsedMs,
      rawStartMs: turnStartMs,
      latestMs,
      liveSegStartMs,
      tok: Math.round(tok),
      key: startIdx + ":" + turnStartMs
    };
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
    const turn = readTurn(view, cid, now);
    const sent = sendSeen.get(cid) || 0;
    let elapsedMs = turn ? turn.elapsedMs : -1;
    let rawTok = turn ? turn.tok : 0;
    let key = turn ? turn.key : "";
    const idleKey = idleKeyByCid.get(cid) || "";
    const sameIdleTurn = !!(turn && idleKey && turn.key === idleKey && turn.liveSegStartMs < sent - 1500);
    const isStalePreSendTurn = !!(
      sent &&
      (!turn ||
        sameIdleTurn ||
        (turn.latestMs > 0 ? turn.latestMs < sent - 3000 : turn.rawStartMs < sent - 3000))
    );
    if (isStalePreSendTurn) {
      elapsedMs = Math.max(0, now - sent);
      rawTok = 0;
      key = "s:" + sent;
    } else if (sent && !isInstant) {
      sendSeen.delete(cid);
    }
    if (turn && idleKey && turn.key !== idleKey) idleKeyByCid.delete(cid);
    if (elapsedMs < 0) return null;
    const isBlockedHold =
      !!view.querySelector('.cd-dot-ind[data-cd-wm-held="1"]:not([data-cd-dot-stage="depart"])') &&
      !view.querySelector('.cd-dot-ind:not([data-cd-wm-held="1"]):not([data-cd-dot-stage="depart"])');
    if (isBlockedHold) {
      let frozen = blockedPauseByCid.get(cid);
      if (!frozen || frozen.key !== key) {
        frozen = { key, frozenElapsedMs: elapsedMs };
        blockedPauseByCid.set(cid, frozen);
      }
      elapsedMs = frozen.frozenElapsedMs;
    } else {
      blockedPauseByCid.delete(cid);
    }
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
    const sec = Math.max(0, Math.floor(elapsedMs / 1000));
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
      const mView = host.closest && host.closest('[data-testid="conversation-view"]');
      const allowMetaIn = !mView || !_bus.isViewReadyForLiveAnims || _bus.isViewReadyForLiveAnims(mView);
      if (cid && key && animShownKeyByCid.get(cid) !== key) {
        animShownKeyByCid.set(cid, key);
        if (allowMetaIn) meta.setAttribute("data-cd-run-meta-in", "1");
      }
      dot.after(meta);
    } else if (meta.previousElementSibling !== dot) {
      dot.after(meta);
    }
    if (host.getAttribute("data-cd-run-meta") !== "1") {
      host.setAttribute("data-cd-run-meta", "1");
      if (_bus.statusKick) _bus.statusKick();
    }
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
        const prevShown = shown.get(cid);
        if (prevShown && prevShown.key && prevShown.key.indexOf("s:") !== 0) {
          idleKeyByCid.set(cid, prevShown.key);
        }
        sendSeen.delete(cid);
        blockedPauseByCid.delete(cid);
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
    queuedAnchorByKey.clear();
    turnAnchorByKey.clear();
    blockedPauseByCid.clear();
    idleKeyByCid.clear();
  });
})();
