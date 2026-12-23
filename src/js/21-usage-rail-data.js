  const parseCache = new Map();
  const fastPctCache = new Map();
  const nativeParseCache = new Map();
  const nativeAccByCid = new Map();
  const providerByCid = new Map();
  const subscribedProviders = new WeakSet();
  const providerDisposers = [];
  let parseSeq = 0;
  const tsSec = (ts) => {
    if (!ts || ts.seconds == null) return 0;
    const s = Number(ts.seconds);
    const n = Number(ts.nanos || 0);
    return Number.isFinite(s) && s > 0 ? s + (Number.isFinite(n) ? n / 1e9 : 0) : 0;
  };
  const getProviderCid = (prov) => {
    if (!prov || typeof prov.getState !== "function") return "";
    try {
      const st = prov.getState();
      return st && st.conversationId ? String(st.conversationId).trim().toLowerCase() : "";
    } catch {
      return "";
    }
  };
  const rememberProvider = (pCid, prov) => {
    if (!pCid || !prov) return;
    if (providerByCid.has(pCid)) providerByCid.delete(pCid);
    providerByCid.set(pCid, prov);
    if (providerByCid.size > 48) providerByCid.delete(providerByCid.keys().next().value);
  };
  const isProviderCidMounted = (pCid) => {
    if (!pCid) return true;
    const views = document.querySelectorAll('[data-testid="conversation-view"]');
    for (let i = 0; i < views.length; i++) {
      if ((views[i].getAttribute("data-cascade-id") || "").trim().toLowerCase() === pCid) return true;
    }
    return false;
  };
  const subscribeNativeProvider = (prov) => {
    if (!prov || subscribedProviders.has(prov)) return;
    subscribedProviders.add(prov);
    if (typeof prov.onDidChange === "function") {
      try {
        const sub = prov.onDidChange(() => {
          if (document.hidden) return;
          const pCid = getProviderCid(prov);
          if (isProviderCidMounted(pCid)) kick();
        });
        if (typeof sub === "function") providerDisposers.push(sub);
        else if (sub && typeof sub.dispose === "function") providerDisposers.push(() => sub.dispose());
      } catch {}
    }
  };
  const resolveAgentStateProvider = (scope, cid) => {
    const normCid = cid ? String(cid).trim().toLowerCase() : "";
    if (normCid) {
      const cached = providerByCid.get(normCid);
      if (cached && typeof cached.getState === "function" && getProviderCid(cached) === normCid) {
        try {
          const pst = cached.getState();
          if (
            pst &&
            (pst.contextWindowUsage ||
              (Array.isArray(pst.turns) && pst.turns.length > 0) ||
              (pst.trajectorySlice && Array.isArray(pst.trajectorySlice.stepsInSlice) && pst.trajectorySlice.stepsInSlice.length > 0))
          ) {
            return cached;
          }
        } catch {}
      }
    }
    const base = scope && scope.querySelector ? scope : document;
    const view =
      (normCid && base.querySelector(`[data-testid="conversation-view"][data-cascade-id="${normCid}" i]`)) ||
      base.querySelector('[data-testid="conversation-view"]');
    if (view) {
      const viewCid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
      if (!normCid || !viewCid || viewCid === normCid) {
        const anchors = [
          view.querySelector('[data-testid="autoscroll-viewport"]'),
          view.querySelector('[data-testid="agent-input-box"]'),
          view.querySelector('[data-testid="cascade-system-message-toolbar"]'),
          view.querySelector('[data-testid="context-usage-indicator"]'),
          view
        ];
        let matchedFallback = null;
        let looseCandidate = null;
        for (let a = 0; a < anchors.length; a++) {
          const el = anchors[a];
          if (!el) continue;
          const fk = Object.keys(el).find((k) => k.startsWith("__reactFiber$"));
          let cur = fk ? el[fk] : null;
          let guard = 0;
          while (cur && guard++ < 80) {
            const val = cur.memoizedProps && cur.memoizedProps.value;
            if (val && typeof val === "object") {
              const prov =
                (val.cascadeContext && val.cascadeContext.state && val.cascadeContext.state.agentStateProvider) ||
                (val.state && val.state.agentStateProvider) ||
                val.agentStateProvider;
              if (prov && typeof prov.getState === "function") {
                subscribeNativeProvider(prov);
                const pCid = getProviderCid(prov);
                if (pCid) rememberProvider(pCid, prov);
                if (!normCid || pCid === normCid) {
                  let hasLivePayload = false;
                  try {
                    const pst = prov.getState();
                    hasLivePayload = !!(
                      pst &&
                      (pst.contextWindowUsage ||
                        (Array.isArray(pst.turns) && pst.turns.length > 0) ||
                        (pst.trajectorySlice && Array.isArray(pst.trajectorySlice.stepsInSlice) && pst.trajectorySlice.stepsInSlice.length > 0))
                    );
                  } catch {}
                  if (hasLivePayload) return prov;
                  if (!matchedFallback) matchedFallback = prov;
                } else if (!pCid && !looseCandidate) {
                  looseCandidate = prov;
                }
              }
            }
            cur = cur.return;
          }
        }
        if (matchedFallback) return matchedFallback;
        if (looseCandidate) return looseCandidate;
      }
    }
    if (normCid) {
      const cached = providerByCid.get(normCid);
      if (cached && typeof cached.getState === "function" && getProviderCid(cached) === normCid) {
        return cached;
      }
    }
    return null;
  };
  const readContextSummaryObj = (cand) => {
    if (!cand || typeof cand !== "object") return null;
    const obj = Number(cand.maxTokens) > 0 && cand.usedTokens != null ? cand : cand.value && typeof cand.value === "object" && Number(cand.value.maxTokens) > 0 && cand.value.usedTokens != null ? cand.value : null;
    if (!obj) return null;
    const usedT = Math.max(0, Number(obj.usedTokens) || 0);
    const maxT = Math.max(1, Number(obj.maxTokens) || 1);
    const instrT = Math.max(0, Number(obj.instructionTokens) || 0);
    const convT = Math.max(0, obj.conversationTokens != null ? Number(obj.conversationTokens) || 0 : usedT - instrT);
    const freeT = Math.max(0, obj.freeTokens != null ? Number(obj.freeTokens) || 0 : maxT - usedT);
    return { usedT, maxT, instrT, convT, freeT };
  };
  const extractNativeContextFallback = (scope, cid) => {
    const normCid = cid ? String(cid).trim().toLowerCase() : "";
    const base = scope && scope.querySelector ? scope : document;
    if (normCid) {
      const view = base.querySelector('[data-testid="conversation-view"]');
      const viewCid = view ? (view.getAttribute("data-cascade-id") || "").trim().toLowerCase() : "";
      if (viewCid && viewCid !== normCid) return null;
    }
    const btn = base.querySelector('[data-testid="context-usage-indicator"]');
    if (!btn) return null;
    const fk = Object.keys(btn).find((k) => k.startsWith("__reactFiber$"));
    let cur = fk ? btn[fk] : null;
    let guard = 0;
    while (cur && guard++ < 16) {
      const fromProps = readContextSummaryObj(cur.memoizedProps) || readContextSummaryObj(cur.memoizedProps && cur.memoizedProps.summary);
      if (fromProps) return fromProps;
      let hs = cur.memoizedState;
      let hGuard = 0;
      while (hs && hGuard++ < 14) {
        const fromHook = readContextSummaryObj(hs.memoizedState);
        if (fromHook) return fromHook;
        hs = hs.next;
      }
      cur = cur.return;
    }
    return null;
  };
  const extractNativeMetrics = (cid, scope) => {
    const normCid = cid ? String(cid).trim().toLowerCase() : "";
    if (!normCid) return null;
    const prov = resolveAgentStateProvider(scope, normCid);
    const rawSt = prov ? prov.getState() : null;
    const stCid = rawSt && rawSt.conversationId ? String(rawSt.conversationId).trim().toLowerCase() : "";
    const st = rawSt && (!stCid || stCid === normCid) ? rawSt : null;
    const fbCtx = !st || !st.contextWindowUsage ? extractNativeContextFallback(scope, normCid) : null;
    if (!st && !fbCtx) return null;
    const turnsLen = st && Array.isArray(st.turns) ? st.turns.length : 0;
    const slice = st && st.trajectorySlice ? st.trajectorySlice : null;
    const steps = slice && Array.isArray(slice.stepsInSlice) ? slice.stepsInSlice : [];
    const totalCalls = Math.max(0, Number(slice && slice.totalGeneratorMetadataLength != null ? slice.totalGeneratorMetadataLength : 0) || 0);
    const cwu = st && st.contextWindowUsage ? st.contextWindowUsage : null;
    const cwuUsed = cwu && cwu.estimatedTokensUsed != null ? Number(cwu.estimatedTokensUsed) || 0 : fbCtx ? fbCtx.usedT : 0;
    const cwuMax = cwu && cwu.maxContextTokens != null ? Number(cwu.maxContextTokens) || 0 : fbCtx ? fbCtx.maxT : 0;
    const cwuLastStepIdx = cwu && cwu.lastStepIndex != null ? Number(cwu.lastStepIndex) : -1;
    const compactedArr = st && Array.isArray(st.compactedAtStepIndices) ? st.compactedAtStepIndices : [];
    const lastCompactedArrIdx = compactedArr.length ? Number(compactedArr[compactedArr.length - 1]) : -1;
    let cpStep = null;
    let cpStepIdx = -1;
    let postCpGenMu = null;
    for (let i = steps.length - 1; i >= 0; i--) {
      const s = steps[i];
      if (!s) continue;
      const sm = s.metadata;
      const ssi = sm && sm.sourceTrajectoryStepInfo;
      const sIdx = ssi && ssi.stepIndex != null ? Number(ssi.stepIndex) : -1;
      if (cwuLastStepIdx >= 0 && sIdx >= 0 && sIdx < cwuLastStepIdx) break;
      const isCp =
        (s.type === 23 || (s.step && s.step.case === "checkpoint")) &&
        s.status === 3 &&
        !(s.step && s.step.case === "checkpoint" && s.step.value && s.step.value.intentOnly);
      if (isCp) {
        cpStep = s;
        cpStepIdx = sIdx;
        break;
      }
      if (!postCpGenMu && sm && sm.modelUsage) {
        const postIn = Math.max(0, Number(sm.modelUsage.inputTokens || 0)) + Math.max(0, Number(sm.modelUsage.cacheReadTokens || 0));
        if (postIn > 0) postCpGenMu = sm.modelUsage;
      }
    }
    const hasPendingCompaction = !!(cpStep || (lastCompactedArrIdx >= 0 && cwuLastStepIdx >= 0 && lastCompactedArrIdx > cwuLastStepIdx));
    const lastStep = steps.length ? steps[steps.length - 1] : null;
    const lastStatus = lastStep && lastStep.status != null ? Number(lastStep.status) : 0;
    const lastMetaRaw = lastStep && lastStep.metadata ? lastStep.metadata : null;
    const lastSi = lastMetaRaw && lastMetaRaw.sourceTrajectoryStepInfo ? lastMetaRaw.sourceTrajectoryStepInfo : null;
    const lastTs = lastMetaRaw ? tsSec(lastMetaRaw.finishedGeneratingAt || lastMetaRaw.viewableAt || lastMetaRaw.createdAt) : 0;
    const lastOutSig = lastMetaRaw && lastMetaRaw.modelUsage ? String(lastMetaRaw.modelUsage.outputTokens || 0) : "";
    const sig = [
      turnsLen,
      totalCalls,
      cwuUsed,
      cwuMax,
      cwuLastStepIdx,
      cwu && cwu.estimatedAfterCompaction ? 1 : 0,
      lastCompactedArrIdx,
      cpStepIdx,
      steps.length,
      lastSi && lastSi.stepIndex != null ? lastSi.stepIndex : -1,
      lastStatus,
      lastTs,
      lastOutSig
    ].join(":");
    const hit = nativeParseCache.get(normCid);
    if (hit && hit.sig === sig) return hit.res;

    const d = { extra: [] };
    if (cwuMax > 0) {
      let convT = 0;
      let instrT = 0;
      let effUsed = cwuUsed;
      let approxCompacted = false;
      if (cwu && Array.isArray(cwu.tokenGroups)) {
        for (let i = 0; i < cwu.tokenGroups.length; i++) {
          const g = cwu.tokenGroups[i];
          if (g && (g.type === 7 || g.name === "Chat Messages")) {
            convT += Math.max(0, Number(g.numTokens) || 0);
          }
        }
        convT = Math.min(cwuUsed, convT);
        instrT = Math.max(0, cwuUsed - convT);
      } else if (fbCtx) {
        instrT = fbCtx.instrT;
        convT = fbCtx.convT;
      }
      if (hasPendingCompaction && !(cwu && cwu.estimatedAfterCompaction)) {
        if (postCpGenMu) {
          const exactIn = Math.max(0, Number(postCpGenMu.inputTokens || 0)) + Math.max(0, Number(postCpGenMu.cacheReadTokens || 0));
          if (exactIn > 0) {
            effUsed = Math.min(cwuMax, exactIn);
            instrT = Math.min(effUsed, instrT);
            convT = Math.max(0, effUsed - instrT);
          }
        } else {
          const cpMu = cpStep && cpStep.metadata ? cpStep.metadata.modelUsage : null;
          const cpSummaryT = cpMu ? Math.max(0, Number(cpMu.responseOutputTokens || cpMu.outputTokens || 0)) : 0;
          const estConv = Math.min(convT, cpSummaryT > 0 ? cpSummaryT : Math.min(8192, Math.round(cwuMax * 0.02)));
          convT = estConv;
          effUsed = Math.min(cwuUsed, instrT + convT);
          approxCompacted = true;
        }
      }
      const freeT = Math.max(0, cwuMax - effUsed);
      const pfx = approxCompacted ? "~" : "";
      d.approxCompacted = approxCompacted;
      d.compacted =
        approxCompacted ||
        (!!(cwu && cwu.estimatedAfterCompaction) && !postCpGenMu) ||
        (hasPendingCompaction && !postCpGenMu);
      d.ctxPct = Math.max(0, Math.min(100, Math.round((effUsed / cwuMax) * 100)));
      d.ctxUsed = pfx + fmtTok(effUsed);
      d.ctxLimit = fmtTok(cwuMax);
      d.barInstr = Number(((instrT / cwuMax) * 100).toFixed(2));
      d.barConv = Number(((convT / cwuMax) * 100).toFixed(2));
      d.ctxClass = d.ctxPct >= 90 ? "crit" : d.ctxPct >= 75 ? "warn" : "ok";
      d.legInstr = fmtTok(instrT);
      d.legConv = pfx + fmtTok(convT);
      d.legFree = pfx + fmtTok(freeT);
    }

    let acc = nativeAccByCid.get(normCid);
    if (!acc) {
      acc = { seen: new Map(), newIn: 0, cacheIn: 0, out: 0, think: 0, resp: 0 };
      nativeAccByCid.set(normCid, acc);
      if (nativeAccByCid.size > 32) nativeAccByCid.delete(nativeAccByCid.keys().next().value);
    }

    let lastGenStep = null;
    for (let i = 0; i < steps.length; i++) {
      const s = steps[i];
      const meta = s && s.metadata;
      const mu = meta && meta.modelUsage;
      if (!mu) continue;
      lastGenStep = s;
      const si = meta.sourceTrajectoryStepInfo;
      const key = si && si.stepIndex != null ? "s:" + String(si.stepIndex) : String(mu.messageId || meta.modelApiContentId || "i:" + i);
      const newT = Math.max(0, Number(mu.inputTokens || 0));
      const cacheT = Math.max(0, Number(mu.cacheReadTokens || 0));
      const outT = Math.max(0, Number(mu.outputTokens || 0));
      const thinkT = Math.max(0, Number(mu.thinkingOutputTokens || 0));
      const respT = Math.max(0, Number(mu.responseOutputTokens || 0));
      const prev = acc.seen.get(key);
      if (prev) {
        acc.newIn += newT - prev[0];
        acc.cacheIn += cacheT - prev[1];
        acc.out += outT - prev[2];
        acc.think += thinkT - prev[3];
        acc.resp += respT - prev[4];
      } else {
        if (acc.seen.size >= 4000) {
          const oldestKey = acc.seen.keys().next().value;
          acc.seen.delete(oldestKey);
        }
        acc.newIn += newT;
        acc.cacheIn += cacheT;
        acc.out += outT;
        acc.think += thinkT;
        acc.resp += respT;
      }
      acc.seen.set(key, [newT, cacheT, outT, thinkT, respT]);
    }

    let genCount = totalCalls;
    if (lastGenStep && lastGenStep.metadata) {
      const meta = lastGenStep.metadata;
      const mu = meta.modelUsage;
      const si = meta.sourceTrajectoryStepInfo;
      if (!genCount && si && si.metadataIndex != null) genCount = Number(si.metadataIndex) + 1;
      const newT = Math.max(0, Number(mu.inputTokens || 0));
      const cacheT = Math.max(0, Number(mu.cacheReadTokens || 0));
      const inTotal = newT + cacheT;
      if (inTotal > 0) {
        d.inLast = inTotal.toLocaleString("en-US");
        d.newLast = newT.toLocaleString("en-US");
        d.cacheLast = cacheT.toLocaleString("en-US");
        d.hitLast = (cacheT / inTotal) * 100;
      }
      const outT = Math.max(0, Number(mu.outputTokens || 0));
      const thinkT = Math.max(0, Number(mu.thinkingOutputTokens || 0));
      const respT = Math.max(0, Number(mu.responseOutputTokens || 0));
      if (outT > 0) {
        d.outLast = outT.toLocaleString("en-US");
        if (thinkT > 0) {
          d.outLastThink = thinkT.toLocaleString("en-US");
          d.outLastResp = respT.toLocaleString("en-US");
        }
      }
      const tStart = tsSec(meta.createdAt);
      const tFirst = tsSec(meta.viewableAt);
      const tEnd = tsSec(meta.finishedGeneratingAt || meta.completedAt);
      if (tFirst > tStart && tEnd >= tFirst + 0.4) {
        d.ttft = (tFirst - tStart).toFixed(2);
        d.isWait = false;
        if (outT > 0) d.tpsStream = (outT / (tEnd - tFirst)).toFixed(1);
      } else if (tFirst > tStart) {
        d.ttft = (tFirst - tStart).toFixed(2);
        d.isWait = true;
      } else if (tEnd > tStart) {
        d.ttft = (tEnd - tStart).toFixed(2);
        d.isWait = true;
      }
      if (tEnd > tStart) {
        d.callDur = (tEnd - tStart).toFixed(2);
        if (tEnd - tStart > 0.05 && outT > 0) d.tpsE2e = (outT / (tEnd - tStart)).toFixed(1);
      }
      const execId = meta.executionId || "";
      if (execId) {
        let execSteps = 0;
        let execOut = 0;
        let execStart = 0;
        let execEnd = 0;
        for (let i = 0; i < steps.length; i++) {
          const sm = steps[i] && steps[i].metadata;
          if (!sm || !sm.modelUsage || sm.executionId !== execId) continue;
          execSteps++;
          execOut += Math.max(0, Number(sm.modelUsage.outputTokens || 0));
          const cs = tsSec(sm.createdAt);
          const ce = tsSec(sm.finishedGeneratingAt || sm.completedAt);
          if (cs > 0 && (execStart === 0 || cs < execStart)) execStart = cs;
          if (ce > execEnd) execEnd = ce;
        }
        if (execOut > 0) {
          d.turnSteps = String(execSteps);
          d.outTurn = execOut.toLocaleString("en-US");
          if (execStart > 0 && execEnd > execStart) d.turnDur = (execEnd - execStart).toFixed(1);
        }
      }
    }

    if (turnsLen > 0 || genCount > 0) {
      d.turns = String(turnsLen);
      if (genCount > 0) {
        d.calls = String(genCount);
        d.gen = String(genCount);
      }
    }
    if (acc.newIn > 0 || acc.cacheIn > 0) {
      d.inSession = fmtTok(acc.newIn);
      d.cacheSession = fmtTok(acc.cacheIn);
      d.hitSession = (acc.cacheIn / (acc.newIn + acc.cacheIn)) * 100;
    }
    if (acc.out > 0) {
      d.outSession = fmtTok(acc.out);
      if (acc.think > 0) {
        d.outSessionThink = fmtTok(acc.think);
        d.outSessionResp = fmtTok(acc.resp);
      }
    }

    d.recognized = [d.ctxPct, d.tpsStream, d.tpsE2e, d.inLast, d.outLast, d.outTurn, d.inSession, d.outSession].filter(
      (v) => v != null && v !== "" && !(typeof v === "number" && Number.isNaN(v))
    ).length;
    const res = d.recognized > 0 ? { state: "data", data: d, at: Date.now(), seq: ++parseSeq } : { state: "empty" };
    nativeParseCache.set(normCid, { sig, res });
    if (nativeParseCache.size > 24) nativeParseCache.delete(nativeParseCache.keys().next().value);
    return res;
  };
  const readFoldedCtxPct = (cid, scope) => {
    const normCid = cid ? String(cid).trim().toLowerCase() : "";
    const hitNative = normCid ? nativeParseCache.get(normCid) : null;
    if (hitNative && hitNative.res.state === "data" && Number.isFinite(hitNative.res.data?.ctxPct)) {
      return hitNative.res.data.ctxPct;
    }
    const nativeRes = normCid ? extractNativeMetrics(normCid, scope) : null;
    if (nativeRes && nativeRes.state === "data" && Number.isFinite(nativeRes.data?.ctxPct)) {
      return nativeRes.data.ctxPct;
    }
    const store = window.__ag_metrics_by_id;
    const payload = store && store[cid];
    if (!payload || !payload.hasData) return NaN;
    const sig = payload.sig || payload.tooltipHtml || "";
    const cached = parseCache.get(cid);
    if (cached && cached.sig === sig) {
      return cached.res.state === "data" && Number.isFinite(cached.res.data?.ctxPct) ? cached.res.data.ctxPct : NaN;
    }
    const fast = fastPctCache.get(cid);
    if (fast && fast.sig === sig) return fast.pct;
    const html = payload.tooltipHtml || "";
    const m = html.match(/ag-tt-hdr-meta[^>]*>[^<]*?(\d+)\s*%/);
    const pct = m ? parseInt(m[1], 10) : NaN;
    fastPctCache.set(cid, { sig, pct });
    if (fastPctCache.size > 24) fastPctCache.delete(fastPctCache.keys().next().value);
    return pct;
  };
  const parsePayload = (payload) => {
    const tpl = document.createElement("template");
    tpl.innerHTML = payload.tooltipHtml || "";
    const root = tpl.content;
    const d = { extra: [] };
    const meta = root.querySelector(".ag-tt-hdr:not(.ag-tt-sec) .ag-tt-hdr-meta");
    if (meta) {
      const t = meta.textContent;
      d.ctxPct = parseInt(pick(t, /(\d+)\s*%/) || "", 10);
      const m = t.match(/([\d.,]+\s*[kKmM]?)\s*\/\s*([\d.,]+\s*[kKmM]?)/);
      if (m) {
        d.ctxUsed = m[1].replace(/\s/g, "");
        d.ctxLimit = m[2].replace(/\s/g, "");
      }
    }
    const segInstr = root.querySelector(".ag-tt-ctx-seg-instr");
    const segConv = root.querySelector(".ag-tt-ctx-seg-conv");
    d.barInstr = segInstr ? parseFloat(segInstr.style.width) || 0 : 0;
    d.barConv = segConv ? parseFloat(segConv.style.width) || 0 : 0;
    d.ctxClass = segConv && segConv.classList.contains("ag-ctx-crit") ? "crit" : segConv && segConv.classList.contains("ag-ctx-warn") ? "warn" : "ok";
    root.querySelectorAll(".ag-tt-leg-item").forEach((item) => {
      const b = item.querySelector("b");
      const val = b ? b.textContent.trim() : "";
      if (item.querySelector(".ag-tt-swatch-instr")) d.legInstr = val;
      else if (item.querySelector(".ag-tt-swatch-conv")) d.legConv = val;
      else if (item.querySelector(".ag-tt-swatch-free")) d.legFree = val;
    });
    root.querySelectorAll(".ag-tt-sec").forEach((sec) => {
      const t = sec.textContent;
      const gen = pick(t, /#\s*(\d+)/);
      if (gen) d.gen = gen;
      const s = t.match(/\(\s*(\d+)[^/\d]*\/\s*(\d+)/);
      if (s && !gen) {
        d.turns = s[1];
        d.calls = s[2];
      }
    });
    root.querySelectorAll(".ag-tt-row").forEach((row) => {
      const lblEl = row.querySelector(".ag-tt-lbl");
      const valEl = row.querySelector(".ag-tt-val") || row.querySelector(".ag-tt-compact-right");
      const lbl = lblEl ? lblEl.textContent.trim() : "";
      const val = valEl ? valEl.textContent.replace(/\s+/g, " ").trim() : "";
      let ok = true;
      if (/^(Throughput|生成速度)/.test(lbl)) {
        d.tpsStream = pick(val, /(?:Stream|流式)\s*([\d.]+)\s*tok/);
        d.tpsE2e = pick(val, /(?:E2E|端到端)[^\d]*([\d.]+)\s*tok/);
        ok = !!(d.tpsStream || d.tpsE2e);
      } else if (/^(Latency|响应耗时)/.test(lbl)) {
        d.ttft = pick(val, /(?:TTFT|Wait|等待)\s*([\d.]+)s/);
        d.isWait = /^(Wait|等待)/.test(val);
        d.callDur = pick(val, /(?:Total|总计)\s*([\d.]+)s/);
        ok = !!(d.ttft || d.callDur);
      } else if (/^(Context|当前上下文)/.test(lbl)) {
        const m = val.match(/([\d,]+)\s*\(\s*(?:New|新增)\s*([\d,]+)\s*\+\s*(?:Cache|缓存)\s*([\d,]+)\s*,\s*([\d.]+)%/);
        if (m) {
          d.inLast = m[1];
          d.newLast = m[2];
          d.cacheLast = m[3];
          d.hitLast = parseFloat(m[4]);
        }
        ok = !!m;
      } else if (/^(Step Output|本步输出量)/.test(lbl)) {
        d.outLast = pick(val, /^([\d,]+)/);
        d.outLastThink = pick(val, /(?:Think|思考链)\s*([\d,]+)/);
        d.outLastResp = pick(val, /(?:Resp|正文\/工具)\s*([\d,]+)/);
        ok = !!d.outLast;
      } else if (/^(Turn Total|本轮合计)/.test(lbl)) {
        d.turnSteps = pick(lbl, /(\d+)/);
        d.outTurn = pick(val, /(?:Out|输出)\s*([\d,]+)/);
        d.turnDur = pick(val, /([\d.]+)s\s*$/);
        ok = !!d.outTurn;
      } else if (/^(Total Input|累计输入量)/.test(lbl)) {
        d.inSession = pick(val, /(?:New|新增)\s*([\d.,]+[kKmM]?)/);
        d.cacheSession = pick(val, /(?:Cache|缓存读取)\s*([\d.,]+[kKmM]?)/);
        const hit = pick(val, /([\d.]+)%/);
        d.hitSession = hit == null ? NaN : parseFloat(hit);
        ok = !!(d.inSession || d.cacheSession);
      } else if (/^(Total Output|累计输出量)/.test(lbl)) {
        d.outSession = pick(val, /(?:Total|总计)\s*([\d.,]+[kKmM]?)/);
        d.outSessionThink = pick(val, /(?:Think|思考链)\s*([\d.,]+[kKmM]?)/);
        d.outSessionResp = pick(val, /(?:Resp|正文\/工具)\s*([\d.,]+[kKmM]?)/);
        d.outSessionSub = pick(val, /(?:Sub|子)\s*([\d.,]+[kKmM]?)/);
        ok = !!d.outSession;
      } else if (/^(Subagents|子 Agent)/.test(lbl)) {
        d.subLabel = lbl;
        d.subVal = val;
      } else {
        ok = false;
      }
      if (!ok && (lbl || val)) d.extra.push([lbl || "·", val]);
    });
    d.groups = rawGroups(root);
    d.recognized = [d.ctxPct, d.tpsStream, d.tpsE2e, d.inLast, d.outLast, d.outTurn, d.inSession, d.outSession].filter(
      (v) => v != null && v !== "" && !(typeof v === "number" && Number.isNaN(v))
    ).length;
    return d;
  };
  const rawGroups = (root) => {
    const groups = [];
    let cur = null;
    const push = (lbl, val) => {
      if (!cur) groups.push((cur = { title: "", rows: [] }));
      if (lbl || val) cur.rows.push([lbl, val]);
    };
    root.querySelectorAll(".ag-tt-hdr, .ag-tt-row, .ag-tt-leg-item, .ag-tt-compact-note, .ag-tt-warn").forEach((el) => {
      if (el.classList.contains("ag-tt-hdr")) {
        const spans = el.querySelectorAll(":scope > span");
        const title = (spans[0] || el).textContent.replace(/\s+/g, " ").trim();
        const meta = spans.length > 1 ? spans[spans.length - 1].textContent.replace(/\s+/g, " ").trim() : "";
        groups.push((cur = { title, meta, rows: [] }));
      } else if (el.classList.contains("ag-tt-row")) {
        const lblEl = el.querySelector(".ag-tt-lbl");
        const lbl = lblEl ? lblEl.textContent.trim() : "";
        const val = el.textContent.replace(/\s+/g, " ").trim().slice(lbl.length).trim();
        push(lbl, val);
      } else if (el.classList.contains("ag-tt-leg-item")) {
        const b = el.querySelector("b");
        const val = b ? b.textContent.trim() : "";
        push(el.textContent.replace(val, "").replace(/\s+/g, " ").trim(), val);
      } else {
        push("", el.textContent.replace(/\s+/g, " ").trim());
      }
    });
    return groups;
  };
  const inlineText = (payload) => {
    const tpl = document.createElement("template");
    tpl.innerHTML = payload.inlineHtml || "";
    return tpl.content.textContent.replace(/\s+/g, " ").trim();
  };
  const getParsed = (cid, scope) => {
    const nativeRes = extractNativeMetrics(cid, scope);
    if (nativeRes && nativeRes.state === "data") return nativeRes;
    const store = window.__ag_metrics_by_id;
    const payload = store && store[cid];
    if (!payload) return nativeRes || { state: "empty" };
    if (!payload.hasData) return nativeRes || { state: payload.dbFound === false ? "waiting" : "empty" };
    const sig = payload.sig || payload.tooltipHtml || "";
    const cached = parseCache.get(cid);
    if (cached && cached.sig === sig) return cached.res;
    let data = null;
    try {
      data = parsePayload(payload);
    } catch {}
    let res;
    if (data && data.recognized > 0) res = { state: "data", data, at: Date.now() };
    else if (data && data.groups.length) res = { state: "raw", groups: data.groups, at: Date.now() };
    else {
      const text = inlineText(payload);
      res = text ? { state: "raw", groups: [{ title: "", rows: [["", text]] }], at: Date.now() } : { state: "empty" };
    }
    parseCache.set(cid, { sig, res });
    if (parseCache.size > 24) parseCache.delete(parseCache.keys().next().value);
    return res;
  };
