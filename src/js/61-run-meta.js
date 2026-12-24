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

  const UNIT_MONTH = 2592000;
  const UNIT_WEEK = 604800;
  const unitFmtCache = new Map();
  const fmtUnit = (val, unit, pad2) => {
    const key = unit + "|" + (pad2 ? "2" : "1");
    let nf = unitFmtCache.get(key);
    if (nf === undefined) {
      try {
        nf = new Intl.NumberFormat("en-US", {
          style: "unit",
          unit,
          unitDisplay: "narrow",
          minimumIntegerDigits: pad2 ? 2 : 1
        });
      } catch {
        nf = null;
      }
      unitFmtCache.set(key, nf);
    }
    const fallback = String(val).padStart(pad2 ? 2 : 1, "0") + (unit === "month" ? "mo" : unit[0]);
    if (!nf) return fallback;
    try {
      const out = nf.format(val);
      if (unit === "month" && out === fmtUnit(val, "minute", false)) return val + "mo";
      return out;
    } catch {
      return fallback;
    }
  };
  const fmtDur = (sec, opts) => {
    const i = Number.isFinite(sec) ? Math.max(0, Math.floor(sec)) : 0;
    const omitSeconds = !!(opts && opts.omitSeconds);
    const padTrailing = !!(opts && opts.padTrailingUnits);
    const parts = [
      [Math.floor(i / UNIT_MONTH), "month"],
      [Math.floor((i % UNIT_MONTH) / UNIT_WEEK), "week"],
      [Math.floor(((i % UNIT_MONTH) % UNIT_WEEK) / 86400), "day"],
      [Math.floor((i % 86400) / 3600), "hour"],
      [Math.floor((i % 3600) / 60), "minute"],
      [i % 60, "second"]
    ];
    const sliced = omitSeconds ? parts.slice(0, -1) : parts;
    const firstPos = sliced.findIndex((p) => p[0] > 0);
    const picked = firstPos === -1 ? sliced.slice(-1) : sliced.slice(firstPos, firstPos + 3);
    let out = "";
    for (let k = 0; k < picked.length; k++) {
      if (k > 0) out += " ";
      const unit = picked[k][1];
      out += fmtUnit(picked[k][0], unit, padTrailing && k > 0 && unit !== "week" && unit !== "day");
    }
    return out;
  };

  const quantizeTok = (n) => {
    const step = n < 999.5 ? 1 : n < 999950 ? 100 : n < 999950000 ? 1e5 : 1e8;
    return Math.round(n / step) * step;
  };
  let nfCompact0 = null;
  let nfCompact1 = null;
  try {
    nfCompact0 = new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
      useGrouping: true,
      minimumFractionDigits: 0
    });
    nfCompact1 = new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
      useGrouping: true,
      minimumFractionDigits: 1
    });
  } catch {}
  const fmtTokNum = (raw) => {
    const q = quantizeTok(Math.max(0, raw));
    if (nfCompact0 && nfCompact1) {
      try {
        const hasCompact = nfCompact0.formatToParts(q).some((p) => p.type === "compact");
        return (hasCompact ? nfCompact1 : nfCompact0).format(q);
      } catch {}
    }
    if (q < 1000) return String(q);
    if (q < 1000000) return (q / 1000).toFixed(1) + "K";
    return (q / 1000000).toFixed(1) + "M";
  };
  const fmtTokLabel = (raw) => {
    const q = quantizeTok(Math.max(0, raw));
    return q === 1 ? "1 token" : fmtTokNum(q) + " tokens";
  };

  const SMOOTH_MAX_WINDOW_MS = 3000;
  const SMOOTH_MIN_WINDOW_MS = 300;
  const SMOOTH_FIRST_RAMP_MS = 1200;
  const SMOOTH_SNAP_AGE_MS = 5000;
  const SMOOTH_TICK_MS = 100;
  const REDUCED_TICK_MS = 1000;
  const CLOCK_SHOW_MIN_SEC = 2;
  const COMPACT_HOOK_MIN_MS = 5000;
  const STALL_STILL_SEC = 30;
  const STALL_COMPLEX_SEC = 60;
  const FINISHED_HOLD_MS = 1500;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const createTokenSmoother = () => {
    let target;
    let from = 0;
    let startAt = 0;
    let dur = 0;
    let lastUpdateAt;
    const valueAt = (now) => {
      if (target === undefined) return 0;
      if (dur <= 0) return target;
      const frac = Math.min(1, Math.max(0, (now - startAt) / dur));
      return Math.floor(from + (target - from) * frac);
    };
    const update = (next, now) => {
      if (next === undefined || next <= 0) {
        target = undefined;
        dur = 0;
        lastUpdateAt = undefined;
        return;
      }
      if (next === target) return;
      if (target === undefined) {
        from = 0;
        startAt = now;
        dur = SMOOTH_FIRST_RAMP_MS;
        target = next;
        lastUpdateAt = now;
        return;
      }
      if (next < target) {
        target = next;
        from = next;
        dur = 0;
        lastUpdateAt = now;
        return;
      }
      const cadence = lastUpdateAt === undefined ? SMOOTH_MAX_WINDOW_MS : now - lastUpdateAt;
      from = valueAt(now);
      startAt = now;
      dur = Math.min(SMOOTH_MAX_WINDOW_MS, Math.max(SMOOTH_MIN_WINDOW_MS, cadence));
      target = next;
      lastUpdateAt = now;
    };
    const snapTo = (next, now) => {
      target = next;
      from = next;
      startAt = now;
      dur = 0;
      lastUpdateAt = now;
    };
    const isRamping = (now) => {
      if (target === undefined || dur <= 0) return false;
      if (now >= startAt + dur) return false;
      return quantizeTok(valueAt(now)) !== quantizeTok(target);
    };
    return { update, snapTo, valueAt, isRamping };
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

  const stepTokCache = new WeakMap();
  const provUnsubs = new Map();
  const sendSeen = new Map();
  const shown = new Map();
  const animShownKeyByCid = new Map();
  const queuedAnchorByKey = new Map();
  const turnAnchorByKey = new Map();
  const blockedPauseByCid = new Map();
  const idleKeyByCid = new Map();
  const taskHoldByCid = new Map();
  const lastStateByCid = new Map();
  let timer = 0;
  let timerDue = 0;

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
  const TASK_STEP_CASE_RE = /subagent|background|invoke_subagent|run_workflow|task/i;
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
  const isStepRunningStatus = (status) =>
    status === 2 || status === 8 || status === "RUNNING" || status === "GENERATING" || status === "CORTEX_STEP_STATUS_RUNNING" || status === "CORTEX_STEP_STATUS_GENERATING";
  const isStepWaitingStatus = (status) =>
    status === 9 || status === "WAITING" || status === "CORTEX_STEP_STATUS_WAITING";
  const isStepPendingOrActiveStatus = (status) =>
    status === 1 || status === 2 || status === 8 || status === 9 || status === "PENDING" || status === "RUNNING" || status === "GENERATING" || status === "WAITING" || status === "CORTEX_STEP_STATUS_PENDING" || status === "CORTEX_STEP_STATUS_RUNNING" || status === "CORTEX_STEP_STATUS_GENERATING" || status === "CORTEX_STEP_STATUS_WAITING";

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
    const runStatus = st.status;
    const isCanceling = runStatus === 3 || runStatus === "CANCELING" || runStatus === "CASCADE_RUN_STATUS_CANCELING";
    const activeHookName = (st.activeHook && st.activeHook.hookName) || "";
    const hookStartMs = activeHookName === "context_summary" && st.activeHook ? tsMs(st.activeHook.startedAt) : 0;
    const isCompactingHook =
      activeHookName === "context_summary" && hookStartMs > 0 && now - hookStartMs >= COMPACT_HOOK_MIN_MS;

    let startIdx = num(turn.startStepIndex);
    let turnStartMs = num(turn.startTimeMs);
    const steps = st.trajectorySlice && Array.isArray(st.trajectorySlice.stepsInSlice) ? st.trajectorySlice.stepsInSlice : [];
    const lastIdx = steps.length - 1;
    const lastStep = lastIdx >= 0 ? steps[lastIdx] : null;
    const isCompactingCheckpoint = !!(
      lastStep &&
      lastStep.step &&
      lastStep.step.case === "checkpoint" &&
      isStepPendingOrActiveStatus(lastStep.status)
    );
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
    let runningSubagents = 0;
    let hasWaitingStep = false;
    let hasActiveToolStep = false;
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
      if (isStepWaitingStatus(s && s.status)) hasWaitingStep = true;
      if (sc !== "userInput" && sc !== "systemMessage") {
        if (isStepRunningStatus(s && s.status)) {
          if (sc !== "plannerResponse") hasActiveToolStep = true;
          if (TASK_STEP_CASE_RE.test(sc) || (s && s.taskDetails && !s.taskDetails.completedAt)) {
            runningSubagents++;
          }
        }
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
    if (isCompactingHook && hookStartMs > 0 && hookStartMs <= now + 5000) {
      liveSegStartMs = hookStartMs;
      latestMs = hookStartMs;
      elapsedMs = Math.max(0, now - hookStartMs);
    } else if (sliceHasTurnStart && execSteps.length > 0) {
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
      key: startIdx + ":" + turnStartMs,
      isCanceling,
      isCompactingHook,
      isCompactingCheckpoint,
      runningSubagents,
      hasWaitingStep,
      hasActiveToolStep
    };
  };

  const STOPPING_TEXT_RE = /^(?:Stopping|Canceling|Cancelling|正在停止|正在取消)/i;
  const COMPACTING_TEXT_RE = /^(?:Compacting|Summarizing conversation|正在压缩)/i;
  const RETRYING_TEXT_RE = /(?:Retrying|Trying again|Taking longer than usual|正在重试|重新尝试)/i;
  const PURE_THINK_TEXT_RE = /^(?:Thinking|Working|Still thinking|Working through a complex response|思考中|仍在思考中|正在思考|正在处理复杂回复|正在处理)(?:\s+for\b.*)?[.…\s]*$/i;

  const isPluginUiNode = (n) =>
    !!(
      n &&
      n.nodeType === 1 &&
      (n.hasAttribute("data-ag-plugin-ui") ||
        n.getAttribute("aria-hidden") === "true" ||
        n.hasAttribute("data-slot-out") ||
        (n.classList &&
          (n.classList.contains("cd-dot-ind") ||
            n.classList.contains("cd-run-meta") ||
            n.classList.contains("cd-shimmer-clone") ||
            n.classList.contains("cd-shimmer-base") ||
            n.classList.contains("cd-morph-ghost") ||
            n.classList.contains("cd-instant-text"))))
    );

  const readNativeChildText = (root) => {
    if (!root) return "";
    let out = "";
    for (let n = root.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) {
        out += n.nodeValue || "";
      } else if (n.nodeType === 1 && !isPluginUiNode(n)) {
        out += readNativeChildText(n);
      }
    }
    return out;
  };

  const readHostLabelText = (host) => {
    if (!host) return "";
    if (host.closest && host.closest("[data-cd-instant-loading]")) return "";
    const sh = host.querySelector(":scope > .animate-shimmer-text, :scope > [data-cd-shimmer-host]");
    if (sh) {
      const content = sh.querySelector(".shimmer-text-content");
      if (content && !isPluginUiNode(content)) return readNativeChildText(content).trim();
      return readNativeChildText(sh).trim();
    }
    return readNativeChildText(host).trim();
  };

  const isPureThinkingHost = (host, labelTxt, mode) => {
    if (mode !== "stats") return false;
    if (!host) return true;
    if (host.closest && host.closest("[data-cd-instant-loading]")) return true;
    const tid = host.getAttribute("data-testid") || "";
    if (tid === "thought-collapsible" || tid === "thinking-collapsible-trigger") return true;
    if (tid === "agent-loading" || tid === "tool-group-collapsible" || host.getAttribute("data-cd-status-row") === "1") {
      return !labelTxt || PURE_THINK_TEXT_RE.test(labelTxt);
    }
    return false;
  };

  const resolveTaskBadge = (cid, runningCount, now, isZh) => {
    let rec = taskHoldByCid.get(cid);
    if (runningCount > 0) {
      taskHoldByCid.set(cid, { lastRunning: runningCount, finishedUntil: 0 });
      return isZh
        ? runningCount + " 个任务运行中"
        : runningCount === 1
          ? "1 task running"
          : runningCount + " tasks running";
    }
    if (rec && rec.lastRunning > 0) {
      if (!rec.finishedUntil) rec.finishedUntil = now + FINISHED_HOLD_MS;
      if (now < rec.finishedUntil) {
        const cnt = rec.lastRunning;
        return isZh
          ? cnt + " 个任务已完成"
          : cnt === 1
            ? "1 task finished"
            : cnt + " tasks finished";
      }
      taskHoldByCid.delete(cid);
    }
    return "";
  };

  const resolveViewMeta = (view, cid, now, sampleHost) => {
    const isInstant = !!view.querySelector("[data-cd-instant-loading]");
    if (isInstant && !sendSeen.has(cid)) sendSeen.set(cid, now);
    const turn = readTurn(view, cid, now);
    const sent = sendSeen.get(cid) || 0;
    let elapsedMs = turn ? turn.elapsedMs : -1;
    let rawTok = turn ? turn.tok : 0;
    let key = turn ? turn.key : "";
    let originMs = turn && turn.liveSegStartMs > 0 ? turn.liveSegStartMs : sent || now;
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
      originMs = sent;
      rawTok = 0;
      key = "s:" + sent;
    } else if (sent && !isInstant) {
      sendSeen.delete(cid);
    }
    if (turn && idleKey && turn.key !== idleKey) idleKeyByCid.delete(cid);
    if (elapsedMs < 0) return null;

    const hostLabel = readHostLabelText(sampleHost);
    const isBlockedHold =
      (!!view.querySelector('.cd-dot-ind[data-cd-wm-held="1"]:not([data-cd-dot-stage="depart"])') &&
        !view.querySelector('.cd-dot-ind:not([data-cd-wm-held="1"]):not([data-cd-dot-stage="depart"])')) ||
      !!view.querySelector('[data-cd-wait-row="1"]');
    const isStopping = !!((turn && turn.isCanceling) || STOPPING_TEXT_RE.test(hostLabel));
    const isCompacting = !!(
      !isStopping &&
      ((turn && (turn.isCompactingHook || (!isStalePreSendTurn && turn.isCompactingCheckpoint))) || COMPACTING_TEXT_RE.test(hostLabel))
    );
    const isRetrying = !!(!isStopping && !isCompacting && RETRYING_TEXT_RE.test(hostLabel));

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

    const mode = isStopping
      ? "stopping"
      : isBlockedHold
        ? "blocked"
        : isCompacting
          ? "compacting"
          : isRetrying
            ? "retrying"
            : "stats";

    let rec = shown.get(cid);
    const sameTurn = !!(rec && rec.key === key);
    if (!sameTurn) {
      rec = {
        key,
        smoother: createTokenSmoother(),
        targetTok: 0,
        dispTok: 0,
        firstPositiveAt: 0
      };
      shown.set(cid, rec);
    }
    const nextTarget = Math.max(rec.targetTok, rawTok);
    const perfNow = performance.now();
    const isReduced = reduceMotion.matches;
    if (nextTarget > 0) {
      if (!rec.firstPositiveAt) {
        const shouldSnapOnMount = isReduced || elapsedMs > SMOOTH_SNAP_AGE_MS;
        rec.firstPositiveAt = perfNow - (shouldSnapOnMount ? SMOOTH_SNAP_AGE_MS + 1 : 0);
        if (shouldSnapOnMount) rec.smoother.snapTo(nextTarget, perfNow);
        else rec.smoother.update(nextTarget, perfNow);
      } else if (nextTarget !== rec.targetTok) {
        if (isReduced) rec.smoother.snapTo(nextTarget, perfNow);
        else rec.smoother.update(nextTarget, perfNow);
      }
      rec.targetTok = nextTarget;
      rec.dispTok = isReduced ? nextTarget : rec.smoother.valueAt(perfNow);
    } else {
      rec.targetTok = 0;
      rec.dispTok = 0;
    }

    const sec = Math.max(0, Math.floor(elapsedMs / 1000));
    const showClock = mode !== "stopping" && mode !== "blocked" && sec >= CLOCK_SHOW_MIN_SEC;
    const showTokens = mode === "stats" && showClock && rec.dispTok > 0;
    const isZh = !!(_bus.i18nActive || (_bus.getLocale && _bus.getLocale() === "zh-CN"));
    const runningTasks = !isStalePreSendTurn && turn ? turn.runningSubagents : 0;
    const taskBadge = mode === "stats" || mode === "stopping" ? resolveTaskBadge(cid, runningTasks, now, isZh) : "";

    let overrideLabel = "";
    if (mode === "stopping") {
      overrideLabel = isZh ? "正在停止…" : "Stopping…";
    } else if (mode === "compacting") {
      overrideLabel = isZh ? "正在压缩会话…" : "Compacting session…";
    } else if (
      mode === "stats" &&
      nextTarget === 0 &&
      !(!isStalePreSendTurn && turn && turn.hasActiveToolStep) &&
      isPureThinkingHost(sampleHost, hostLabel, mode)
    ) {
      if (sec >= STALL_COMPLEX_SEC) {
        overrideLabel = isZh ? "正在处理复杂回复…" : "Working through a complex response…";
      } else if (sec >= STALL_STILL_SEC) {
        overrideLabel = isZh ? "仍在思考中…" : "Still thinking…";
      }
    }

    const pos = !overrideLabel && isPureThinkingHost(sampleHost, hostLabel, mode) ? "before" : "after";
    const segs = [];
    if (showClock) segs.push(fmtDur(sec));
    if (showTokens) segs.push(fmtTokLabel(rec.dispTok));
    if (taskBadge) segs.push(taskBadge);

    let text = "";
    if (segs.length > 0) {
      const joined = segs.join(" · ");
      text = pos === "before" ? joined + " ·" : "· " + joined;
    }

    const ramping = showTokens && !isReduced && rec.smoother.isRamping(perfNow);
    const hasTaskHold = !!(taskHoldByCid.get(cid) && taskHoldByCid.get(cid).finishedUntil > now);
    const prevState = lastStateByCid.get(cid);
    const labelChanged = (prevState ? prevState.overrideLabel : "") !== overrideLabel;
    const stateObj = {
      mode,
      pos,
      text,
      key,
      sec,
      originMs,
      rawTok: nextTarget,
      dispTok: rec.dispTok,
      quantTok: quantizeTok(rec.dispTok),
      showClock,
      showTokens,
      runningTasks,
      taskBadge,
      overrideLabel,
      ramping,
      hasTaskHold,
      isReduced
    };
    lastStateByCid.set(cid, stateObj);
    if (labelChanged && _bus.statusKick) _bus.statusKick();
    return stateObj;
  };

  const setTextDirect = (el, txt) => {
    const fc = el.firstChild;
    if (fc && fc.nodeType === 3 && fc === el.lastChild) {
      if (fc.nodeValue !== txt) fc.nodeValue = txt;
    } else if (el.textContent !== txt) {
      el.textContent = txt;
    }
  };

  const ensureMeta = (host, dot, cid, res) => {
    let meta = host.querySelector(":scope > .cd-run-meta");
    if (!meta) {
      meta = document.createElement("span");
      meta.className = "cd-run-meta";
      meta.setAttribute("data-ag-plugin-ui", "1");
      meta.setAttribute("data-ag-no-i18n", "1");
      meta.setAttribute("aria-hidden", "true");
      const mView = host.closest && host.closest('[data-testid="conversation-view"]');
      const allowMetaIn = !mView || !_bus.isViewReadyForLiveAnims || _bus.isViewReadyForLiveAnims(mView);
      if (cid && res.key && animShownKeyByCid.get(cid) !== res.key) {
        animShownKeyByCid.set(cid, res.key);
        if (allowMetaIn) meta.setAttribute("data-cd-run-meta-in", "1");
      }
      dot.after(meta);
    } else if (res.pos === "before" && meta.previousElementSibling !== dot) {
      dot.after(meta);
    }
    if (meta.getAttribute("data-cd-meta-pos") !== res.pos) {
      meta.setAttribute("data-cd-meta-pos", res.pos);
    }
    if (host.getAttribute("data-cd-run-meta") !== "1") {
      host.setAttribute("data-cd-run-meta", "1");
      if (_bus.statusKick) _bus.statusKick();
    }
    return meta;
  };

  const hideMetaOnly = (host) => {
    const meta = host.querySelector(":scope > .cd-run-meta");
    if (meta) meta.remove();
    if (host.getAttribute("data-cd-run-meta") !== "1") host.setAttribute("data-cd-run-meta", "1");
  };

  const dropMeta = (host) => {
    const meta = host.querySelector(":scope > .cd-run-meta");
    if (meta) meta.remove();
    if (host.hasAttribute("data-cd-run-meta")) host.removeAttribute("data-cd-run-meta");
  };

  const nextAlignedSecondDelay = (now, originMs) => {
    const rem = (((now - originMs) % 1000) + 1000) % 1000;
    return Math.max(24, Math.ceil(1000 - rem) + 6);
  };

  const armNextTick = (delayMs) => {
    if (document.hidden) return;
    const ms = Math.max(24, Math.round(delayMs));
    const due = Date.now() + ms;
    if (timer) {
      if (due + 8 < timerDue) {
        window.clearTimeout(timer);
        timer = 0;
      } else {
        return;
      }
    }
    timerDue = due;
    timer = window.setTimeout(sync, ms);
  };

  const attachForHost = (host, dot) => {
    if (!host || !dot || document.hidden || !isHostVisible(host)) return;
    const view = host.closest && host.closest('[data-testid="conversation-view"]');
    if (!view) return;
    const cid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    const res = resolveViewMeta(view, cid, Date.now(), host);
    if (!res) return;
    if (!res.text) {
      hideMetaOnly(host);
    } else {
      const meta = ensureMeta(host, dot, cid, res);
      setTextDirect(meta, res.text);
    }
    const nextDelay = res.ramping
      ? res.isReduced
        ? REDUCED_TICK_MS
        : SMOOTH_TICK_MS
      : res.hasTaskHold
        ? 250
        : nextAlignedSecondDelay(Date.now(), res.originMs);
    armNextTick(nextDelay);
  };

  const sync = () => {
    if (timer) {
      window.clearTimeout(timer);
      timer = 0;
      timerDue = 0;
    }
    if (document.hidden) return;
    const now = Date.now();
    const jobs = [];
    let minDelay = Infinity;
    let anyLive = false;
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
        taskHoldByCid.delete(cid);
        lastStateByCid.delete(cid);
        continue;
      }
      anyLive = true;
      const sampleHost = live[live.length - 1][0];
      const res = resolveViewMeta(view, cid, now, sampleHost);
      if (!res) continue;
      const delay = res.ramping
        ? res.isReduced
          ? REDUCED_TICK_MS
          : SMOOTH_TICK_MS
        : res.hasTaskHold
          ? 250
          : nextAlignedSecondDelay(now, res.originMs);
      if (delay < minDelay) minDelay = delay;
      for (let i = 0; i < live.length; i++) {
        const [host, dot] = live[i];
        jobs.push(() => {
          if (!res.text) {
            hideMetaOnly(host);
            return;
          }
          const meta = ensureMeta(host, dot, cid, res);
          setTextDirect(meta, res.text);
        });
      }
    }
    for (let i = 0; i < jobs.length; i++) jobs[i]();
    if (anyLive && Number.isFinite(minDelay)) {
      armNextTick(minDelay);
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

  const getViewRunState = (view) => {
    if (!view) return null;
    const cid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
    return cid ? lastStateByCid.get(cid) || null : null;
  };

  window.__cdRunMeta = {
    fmtDur,
    fmtTokNum,
    fmtTokLabel,
    quantizeTok,
    createTokenSmoother,
    stateFor: (cid) => lastStateByCid.get((cid || "").trim().toLowerCase()) || null,
    states: () => Object.fromEntries(lastStateByCid.entries())
  };

  _bus.runMetaKick = kick;
  _bus.runMetaAttach = attachForHost;
  _bus.runMetaState = getViewRunState;
  _bus.cascadeHandlers.push(kick);
  _bus.visHandlers.push(kick);
  _bus.langHandlers.push(kick);
  kick();
  const bootTimer = window.setTimeout(kick, 600);

  onClean(() => {
    window.clearTimeout(bootTimer);
    if (timer) window.clearTimeout(timer);
    timer = 0;
    timerDue = 0;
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
    _bus.runMetaState = null;
    document.querySelectorAll("[data-cd-run-meta]").forEach(dropMeta);
    sendSeen.clear();
    shown.clear();
    animShownKeyByCid.clear();
    queuedAnchorByKey.clear();
    turnAnchorByKey.clear();
    blockedPauseByCid.clear();
    idleKeyByCid.clear();
    taskHoldByCid.clear();
    lastStateByCid.clear();
    delete window.__cdRunMeta;
  });
})();
