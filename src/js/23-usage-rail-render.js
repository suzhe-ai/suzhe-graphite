  const buildFootHtml = (metaText) => {
    const isZhUi = lang === "zh-CN";
    const metaRow = metaText ? `<div class="cd-foot-meta"><span>${esc(metaText)}</span></div>` : "";
    const seg =
      `<div class="cd-lang-bar" title="${esc(T.switchTitle)}">` +
      `<span class="cd-lang-lbl">${svg("globe", 13)}<span>${esc(T.uiLangLabel)}</span></span>` +
      `<div class="cd-lang-seg" role="group" aria-label="${esc(T.uiLangLabel)}">` +
      `<button type="button" class="cd-lang-opt" data-cd-lang="zh-CN" aria-pressed="${isZhUi ? "true" : "false"}">中文</button>` +
      `<button type="button" class="cd-lang-opt" data-cd-lang="en" aria-pressed="${isZhUi ? "false" : "true"}">EN</button>` +
      `</div></div>`;
    return `<div class="cd-foot">${metaRow}${seg}</div>`;
  };

  const buildHtml = (info) => {
    const { res, model, live } = info;
    const d = res.state === "data" ? res.data : null;
    const parts = [];
    const secKeys = [];
    const addSec = (key, title, metaHtml, bodyHtml, extraCls = "") => {
      secKeys.push(key);
      parts.push(section(key, title, metaHtml, bodyHtml, extraCls));
    };
    const statusHtml = `<span class="cd-status"><i class="cd-dot${live ? " cd-live" : ""}"></i>${esc(live ? T.live : T.idle)}</span>`;
    let sessionBody = row("model", T.model, shortModel(model), { title: model || "" });
    sessionBody += row("status", T.status, "", { valueHtml: statusHtml });
    if (d && d.calls) sessionBody += row("turns", T.turns, `${d.turns} / ${d.calls}`);
    addSec("session", T.session, "", sessionBody);
    const qSec = buildQuotaSection(info.quotaGroups, model);

    if (!d) {
      const ctxPct = info.officialCtxPct;
      if (Number.isFinite(ctxPct)) {
        addSec(
          "context",
          T.context,
          `<span>${ctxPct}%</span><span class="cd-minibar cd-tier-ok"><i style="transform:scaleX(${sx(ctxPct)})"></i></span>`,
          `<div class="cd-stack"><span class="cd-seg-conv" style="transform:scaleX(${sx(ctxPct)})"></span></div>`
        );
      }
      if (res.state === "raw") {
        res.groups.forEach((g, i) => {
          const body = g.rows.map(([l, v]) => (l ? row("sigma", locRawLabel(l), "", { sub: locSub(v) }) : `<div class="cd-empty">${esc(locSub(v))}</div>`)).join("");
          addSec("raw" + i, g.title ? locRawLabel(g.title) : T.tokens, g.meta ? `<span>${esc(locSub(g.meta))}</span>` : "", body);
        });
        if (qSec) addSec("quota", T.quota, qSec.meta, qSec.body, "cd-sec-quota-bottom");
        parts.push(buildFootHtml(T.rawNote));
        return parts.join("");
      }
      parts.push(`<div class="cd-empty">${esc(res.state === "waiting" ? T.waiting : T.empty)}</div>`);
      if (qSec) addSec("quota", T.quota, qSec.meta, qSec.body, "cd-sec-quota-bottom");
      parts.push(buildFootHtml(""));
      return parts.join("");
    }

    const hasDirectPct = Number.isFinite(d.ctxPct);
    const pct = hasDirectPct ? d.ctxPct : Number.isFinite(info.officialCtxPct) ? info.officialCtxPct : null;
    const ctxCls = d.ctxClass || (pct != null ? (pct >= 90 ? "crit" : pct >= 75 ? "warn" : "ok") : "ok");
    const compactedTag = d.compacted && T.compactedBadge ? `<span class="cd-tier-txt-good">${esc(T.compactedBadge)}</span>` : "";
    const pctPrefix = d.approxCompacted ? "~" : "";
    const ctxMeta =
      pct == null
        ? ""
        : `${compactedTag}<span>${pctPrefix}${pct}%</span><span class="cd-minibar cd-ctx-${ctxCls}"><i style="transform:scaleX(${sx(pct > 0 ? Math.max(4, pct) : 0)})"></i></span>`;
    const instrPct = Math.max(0, Math.min(100, Number(d.barInstr) || 0));
    const totalPct = hasDirectPct
      ? Math.max(instrPct, Math.min(100, instrPct + Math.max(0, Number(d.barConv) || 0)))
      : pct != null
        ? Math.max(0, Math.min(100, pct))
        : 0;
    if (pct != null || d.ctxUsed || d.legInstr || d.legConv) {
      let ctxBody = `<div class="cd-stack cd-ctx-${ctxCls}"><span class="cd-seg-conv" style="transform:scaleX(${sx(totalPct)})"></span><span class="cd-seg-instr" style="transform:scaleX(${sx(instrPct)})"></span></div>`;
      if (d.legInstr) ctxBody += row(null, T.instr, d.legInstr, { swatch: "instr" });
      if (d.legConv) ctxBody += row(null, T.conv, d.legConv, { swatch: "conv" });
      if (d.legFree) ctxBody += row(null, T.free, d.legFree, { swatch: "free" });
      if (d.ctxUsed) ctxBody += row("layers", T.window, "", { valueHtml: `<b>${esc(d.ctxUsed)}</b> / ${esc(d.ctxLimit)}` });
      addSec("context", T.context, ctxMeta, ctxBody, `cd-ctx-${ctxCls}`);
    }

    let speedBody = "";
    if (d.tpsStream) speedBody += row("stream", T.stream, "", { valueHtml: `<b>${esc(d.tpsStream)}</b> tok/s` });
    if (d.tpsE2e) speedBody += row("e2e", T.e2e, "", { valueHtml: `<b>${esc(d.tpsE2e)}</b> tok/s` });
    if (d.ttft) speedBody += row("ttft", d.isWait ? T.wait : T.ttft, fmtSec(d.ttft));
    if (d.callDur) speedBody += row("duration", T.duration, fmtSec(d.callDur));
    const speedHead = d.tpsStream || d.tpsE2e;
    if (speedBody) addSec("speed", T.speed, speedHead ? `<span>${esc(Math.round(parseFloat(speedHead)))} tok/s</span>` : "", speedBody);

    let cacheBody = "";
    if (Number.isFinite(d.hitLast)) cacheBody += row("hit", T.hitLast, `${d.hitLast.toFixed(1)}%`, { bar: d.hitLast, tier: tierOf(d.hitLast) });
    if (d.cacheLast) cacheBody += row("cache", T.cacheRead, fmtTok(d.cacheLast), { title: d.cacheLast });
    if (d.newLast) cacheBody += row("plus", T.newIn, fmtTok(d.newLast), { title: d.newLast });
    if (Number.isFinite(d.hitSession)) cacheBody += row("hit", T.hitSession, `${d.hitSession.toFixed(1)}%`, { bar: d.hitSession, tier: tierOf(d.hitSession) });
    if (d.cacheSession) cacheBody += row("cache", T.cacheSession, fmtTok(d.cacheSession));
    const cacheHead = Number.isFinite(d.hitLast) ? `<span class="cd-tier-txt-${tierOf(d.hitLast)}">${d.hitLast.toFixed(1)}%</span>` : "";
    if (cacheBody) addSec("cache", T.cache, cacheHead, cacheBody);

    let tokBody = "";
    if (d.inLast) tokBody += row("input", T.inputLast, fmtTok(d.inLast), { title: d.inLast });
    if (d.outLast) {
      const sub = d.outLastThink ? `${T.think} ${fmtTok(d.outLastThink)} · ${T.resp} ${fmtTok(d.outLastResp)}` : "";
      tokBody += row("output", T.outLast, fmtTok(d.outLast), { title: d.outLast, sub });
    }
    if (d.outTurn) {
      const stepStr = d.turnSteps ? (lang === "ko" ? `${d.turnSteps}${T.steps}` : `${d.turnSteps} ${T.steps}`) : "";
      const sub = [stepStr, d.turnDur ? fmtSec(d.turnDur) : ""].filter(Boolean).join(" · ");
      tokBody += row("output", T.outTurn, fmtTok(d.outTurn), { title: d.outTurn, sub });
    }
    if (d.inSession) tokBody += row("input", T.inSession, fmtTok(d.inSession));
    if (d.outSession) {
      const sub = d.outSessionThink ? `${T.think} ${fmtTok(d.outSessionThink)} · ${T.resp} ${fmtTok(d.outSessionResp)}` : "";
      tokBody += row("sigma", T.outSession, fmtTok(d.outSession), { sub });
    }
    if (d.subVal) tokBody += row("sub", d.subLabel ? locRawLabel(d.subLabel) : T.subagents, "", { sub: locSub(d.subVal), valueHtml: "" });
    for (const [l, v] of d.extra) tokBody += row("sigma", locRawLabel(l), "", { sub: locSub(v) });
    const tokHead = d.outSession ? `<span>${esc(fmtTok(d.outSession))} ${esc(T.outUnit)}</span>` : "";
    if (tokBody) addSec("tokens", T.tokens, tokHead, tokBody);
    if (qSec) addSec("quota", T.quota, qSec.meta, qSec.body, "cd-sec-quota-bottom");

    const time = new Date(res.at).toLocaleTimeString(lang === "en" ? "en-US" : lang, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: lang === "en" });
    const genText = d.gen ? ` · ${T.gen.replace("{n}", d.gen)}` : "";
    parts.push(buildFootHtml(`${T.updated} ${time}${genText}`));
    return parts.join("");
  };

  const rails = new Map();
  const onRailClick = (event) => {
    const langBtn = event.target.closest && event.target.closest("[data-cd-lang]");
    if (langBtn) {
      const targetLoc = langBtn.getAttribute("data-cd-lang") || "";
      if (targetLoc && targetLoc === lang && langBtn.getAttribute("aria-pressed") === "true") return;
      if (_bus.setUiLang && (targetLoc === "zh-CN" || targetLoc === "en")) {
        const nextLoc = _bus.setUiLang(targetLoc);
        lastHostLocale = nextLoc;
        lang = DICT[nextLoc] ? nextLoc : "en";
      } else if (_bus.toggleUiLang) {
        const nextLoc = _bus.toggleUiLang();
        lastHostLocale = nextLoc;
        lang = DICT[nextLoc] ? nextLoc : "en";
      } else {
        lang = nextToggleLocale();
      }
      T = DICT[lang] || DICT.en;
      try {
        localStorage.setItem(LS_LANG, lang);
      } catch {}
      toolbarButtons.forEach((b) => {
        b.setAttribute("aria-label", T.toggle);
        b.setAttribute("title", T.toggle);
      });
      for (const [host, state] of rails) {
        state.rail.setAttribute("aria-label", T.toggle);
        state.key = "";
        if (open && !state.narrow && !state.overviewOpen) renderRail(host, state);
      }
      return;
    }
    const btn = event.target.closest && event.target.closest("[data-cd-toggle]");
    if (!btn) return;
    const key = btn.getAttribute("data-cd-toggle");
    collapsed[key] = !collapsed[key];
    try {
      localStorage.setItem(LS_COLLAPSED, JSON.stringify(collapsed));
    } catch {}
    document.querySelectorAll(`.cd-rail [data-cd-sec="${key}"]`).forEach((sec) => {
      if (collapsed[key]) sec.setAttribute("data-collapsed", "");
      else sec.removeAttribute("data-collapsed");
      delete sec._cdPartHtml;
    });
    for (const [, state] of rails) state.html = "";
  };

  let pendingNarrowRaf = 0;
  const pendingNarrowUpdates = new Map();
  const flushNarrowUpdates = () => {
    pendingNarrowRaf = 0;
    if (document.hidden) {
      pendingNarrowUpdates.clear();
      return;
    }
    if (document.querySelector('[data-testid="pointer-drag-shield"]')) {
      pendingNarrowRaf = requestAnimationFrame(flushNarrowUpdates);
      return;
    }
    for (const [host, narrow] of pendingNarrowUpdates) {
      const state = rails.get(host);
      if (!state || !host.isConnected || narrow === state.narrow) continue;
      state.narrow = narrow;
      if (narrow) {
        state.rail.setAttribute("data-cd-narrow", "");
        host.removeAttribute("data-cd-rail-host");
      } else {
        state.rail.removeAttribute("data-cd-narrow");
        host.setAttribute("data-cd-rail-host", "");
      }
    }
    pendingNarrowUpdates.clear();
  };

  const resizeObserver = new ResizeObserver((entries) => {
    let anyChange = false;
    for (const entry of entries) {
      const state = rails.get(entry.target);
      if (!state) continue;
      const narrow = entry.contentRect.width < RAIL_W + MIN_CHAT_W;
      if (narrow !== state.narrow) {
        pendingNarrowUpdates.set(entry.target, narrow);
        anyChange = true;
      } else {
        pendingNarrowUpdates.delete(entry.target);
      }
    }
    if (anyChange && !pendingNarrowRaf) {
      pendingNarrowRaf = requestAnimationFrame(flushNarrowUpdates);
    }
  });

  const purgeStaleRails = (host, keep) => {
    host.querySelectorAll(":scope > .cd-rail").forEach((el) => {
      if (el === keep) return;
      if (el.hasAttribute("data-cd-gen")) {
        el.remove();
      } else if (el.getAttribute("data-cd-legacy-parked") !== "1") {
        el.setAttribute("data-cd-legacy-parked", "1");
        el.setAttribute("aria-hidden", "true");
      }
    });
  };

  const mountRail = (host) => {
    purgeStaleRails(host, null);
    const rail = document.createElement("aside");
    rail.className = "cd-rail";
    rail.setAttribute("data-cd-gen", String(_bus.gen || 1));
    rail.setAttribute("data-ag-plugin-ui", "1");
    rail.setAttribute("data-ag-no-i18n", "1");
    rail.setAttribute("aria-label", T.toggle);
    const inner = document.createElement("div");
    inner.className = "cd-rail-inner";
    rail.appendChild(inner);
    rail.addEventListener("click", onRailClick);
    host.appendChild(rail);
    host.setAttribute("data-cd-rail-host", "");
    const state = { rail, inner, key: "", narrow: false, overviewOpen: false };
    rails.set(host, state);
    resizeObserver.observe(host);
    return state;
  };

  const officialCtxPct = (host) => {
    const btn = host.querySelector('[data-testid="context-usage-indicator"]');
    const label = btn && (btn.getAttribute("data-ag-orig-aria-label") || btn.getAttribute("aria-label"));
    const m = label && label.match(/(\d+)\s*%/);
    return m ? parseInt(m[1], 10) : NaN;
  };

  const railScratchTpl = document.createElement("template");
  const railChildKey = (el) => {
    if (!el || el.nodeType !== 1) return "";
    const sec = el.getAttribute("data-cd-sec");
    return sec ? "sec:" + sec : "cls:" + (el.className || el.tagName);
  };
  const morphRailElement = (live, next) => {
    if (live.tagName !== next.tagName) {
      live.replaceWith(next.cloneNode(true));
      return;
    }
    const prevAttrs = live.attributes;
    for (let i = prevAttrs.length - 1; i >= 0; i--) {
      const name = prevAttrs[i].name;
      if (!next.hasAttribute(name)) live.removeAttribute(name);
    }
    const nextAttrs = next.attributes;
    for (let i = 0; i < nextAttrs.length; i++) {
      const a = nextAttrs[i];
      if (live.getAttribute(a.name) !== a.value) live.setAttribute(a.name, a.value);
    }
    const lNodes = live.childNodes;
    const nNodes = next.childNodes;
    if (lNodes.length !== nNodes.length) {
      live.replaceChildren(...Array.from(nNodes, (n) => n.cloneNode(true)));
      return;
    }
    for (let i = 0; i < nNodes.length; i++) {
      const ln = lNodes[i];
      const nn = nNodes[i];
      if (ln.nodeType !== nn.nodeType) {
        live.replaceChild(nn.cloneNode(true), ln);
      } else if (ln.nodeType === 3) {
        if (ln.nodeValue !== nn.nodeValue) ln.nodeValue = nn.nodeValue;
      } else if (ln.nodeType === 1) {
        if (ln.tagName !== nn.tagName) live.replaceChild(nn.cloneNode(true), ln);
        else morphRailElement(ln, nn);
      }
    }
  };
  const patchRailInner = (inner, html) => {
    if (!inner.firstElementChild) {
      inner.innerHTML = html;
      Array.from(inner.children).forEach((el) => {
        el._cdPartHtml = el.outerHTML;
      });
      return;
    }
    railScratchTpl.innerHTML = html;
    const nextKids = Array.from(railScratchTpl.content.children);
    const liveKids = Array.from(inner.children);
    let sameOrder = liveKids.length === nextKids.length;
    if (sameOrder) {
      for (let i = 0; i < nextKids.length; i++) {
        if (railChildKey(liveKids[i]) !== railChildKey(nextKids[i])) {
          sameOrder = false;
          break;
        }
      }
    }
    if (!sameOrder) {
      inner.replaceChildren(...nextKids);
      Array.from(inner.children).forEach((el) => {
        el._cdPartHtml = el.outerHTML;
      });
      return;
    }
    for (let i = 0; i < nextKids.length; i++) {
      const nextHtml = nextKids[i].outerHTML;
      if (liveKids[i]._cdPartHtml !== nextHtml) {
        morphRailElement(liveKids[i], nextKids[i]);
        liveKids[i]._cdPartHtml = nextHtml;
      }
    }
  };

  const renderRail = (host, state) => {
    if (window.__cdPatchGen && _bus.gen && window.__cdPatchGen !== _bus.gen) {
      state.rail.remove();
      return;
    }
    purgeStaleRails(host, state.rail);
    if (state.rail.parentElement !== host) host.appendChild(state.rail);
    const view = host.querySelector('[data-testid="conversation-view"]');
    const cid = view ? (view.getAttribute("data-cascade-id") || "").toLowerCase() : "";
    const res = cid ? getParsed(cid, host) : { state: "empty" };
    const modelBtn = host.querySelector('[data-testid="model-selector-trigger"]');
    const model = modelBtn ? modelBtn.getAttribute("data-model-label") || modelBtn.textContent.trim() : "";
    const sidebarRow = cid ? document.querySelector(`[data-testid="conversation-row-sidebar"][data-cascade-id="${cid}"]`) : null;
    const live = !!(
      host.querySelector('[data-testid="input-cancel-button"], [data-testid="agent-loading"], [data-testid="ephemeral-tool-status"], [data-turn-content="latest"] .animate-shimmer-text') ||
      (sidebarRow && sidebarRow.querySelector('[data-testid="status-loading-spinner"]'))
    );
    const ctxPct = res.state === "data" && Number.isFinite(res.data?.ctxPct) ? NaN : officialCtxPct(host);
    const quotaGroups = refreshQuotaIfNeeded(false);
    const resetMinBucket = Math.floor(Date.now() / 60000);
    const key = [cid, res.state, res.seq || res.at || 0, model, live ? 1 : 0, ctxPct, lang, _quotaSig, resetMinBucket].join("|");
    if (key === state.key) return;
    const sk = [cid, model, live ? 1 : 0, lang, res.state, _quotaSig].join("|");
    const nowMs = performance.now();
    if (live && sk === state.sk && state.paintAt && nowMs - state.paintAt < 480) {
      if (!state.trail) {
        state.trail = window.setTimeout(() => {
          state.trail = 0;
          if (rails.get(host) === state && host.isConnected) renderRail(host, state);
        }, 480 - (nowMs - state.paintAt));
      }
      return;
    }
    if (state.trail) {
      window.clearTimeout(state.trail);
      state.trail = 0;
    }
    state.key = key;
    state.sk = sk;
    state.paintAt = nowMs;
    const html = buildHtml({ res, model, live, officialCtxPct: ctxPct, quotaGroups });
    if (html !== state.html) {
      state.html = html;
      patchRailInner(state.inner, html);
    }
  };

  const hasOverviewPanel = (host) => {
    const p = host.querySelector(':scope > .animate-overview-panel, [data-testid="overview-panel"]');
    return !!(p && p.offsetWidth > 0 && p.offsetHeight > 0);
  };
  const OVERVIEW_MODES = {
    "overview-panel-host-gutter": "gutter",
    "overview-panel-host-sibling": "sibling",
    "overview-panel-host-overlay": "overlay"
  };
  const syncOverviewMode = (host) => {
    const p = host.querySelector(":scope > .animate-overview-panel");
    let mode = p ? OVERVIEW_MODES[p.getAttribute("data-testid") || ""] || "" : "";
    if (mode && (p.classList.contains("bg-transparent") || p.getAttribute("data-cards-overlay") === "true")) mode = "cards";
    if (mode) {
      if (host.getAttribute("data-cd-overview-mode") !== mode) host.setAttribute("data-cd-overview-mode", mode);
    } else if (host.hasAttribute("data-cd-overview-mode")) {
      host.removeAttribute("data-cd-overview-mode");
    }
  };
  const syncOverviewState = (host, state, preOv) => {
    syncOverviewMode(host);
    const ov = typeof preOv === "boolean" ? preOv : hasOverviewPanel(host);
    if (ov === state.overviewOpen) return false;
    state.overviewOpen = ov;
    if (ov) {
      host.setAttribute("data-cd-overview-open", "1");
    } else {
      host.removeAttribute("data-cd-overview-open");
      if (open && !state.narrow) {
        state.rail.setAttribute("data-cd-anim", "in");
        renderRail(host, state);
        window.setTimeout(() => state.rail.removeAttribute("data-cd-anim"), 220);
      }
    }
    return true;
  };
  const anyOverviewOpen = () => {
    for (const [, state] of rails) {
      if (state.overviewOpen) return true;
    }
    return false;
  };
  const isOverviewBtnOpen = (el) =>
    !!el && (el.getAttribute("aria-pressed") === "true" || el.getAttribute("aria-expanded") === "true" || el.getAttribute("data-state") === "open");
  const dismissOverview = (sourceBtn) => {
    const bar = sourceBtn && sourceBtn.closest ? sourceBtn.closest('[data-testid="pane-titlebar-toolbar"]') : null;
    const local = bar ? bar.querySelector('[data-testid="toggle-overview-panel"]') : null;
    if (isOverviewBtnOpen(local)) {
      local.click();
      return true;
    }
    let clicked = false;
    document.querySelectorAll('[data-testid="toggle-overview-panel"]').forEach((el) => {
      if (isOverviewBtnOpen(el)) {
        el.click();
        clicked = true;
      }
    });
    if (!clicked && rails.size === 1 && local) {
      local.click();
      clicked = true;
    }
    return clicked;
  };
