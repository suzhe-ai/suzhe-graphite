(function initStatusStages() {
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const SVG_ROW3 = '<i class="cd-mdot"></i><i class="cd-mdot"></i><i class="cd-mdot"></i><i class="cd-mdot"></i>';

  const stateOfText = (t) => {
    const s = (t || "").trim();
    if (!s) return "thinking";
    if (/wait|approv|confirm|permission|input|ask|等待|确认|授权|批准|確認|承認|待機|대기|승인/i.test(s)) return "waiting";
    if (/edit|writ|updat|creat|modif|patch|refactor|format|save|编辑|修改|写入|创建|更新|重构|編輯|寫入|編集|作成|편집|수정|작성/i.test(s)) return "editing";
    if (/read|search|find|grep|list|inspect|view|explor|check|analy|fetch|scan|browse|load|读取|搜索|查找|查看|浏览|检查|分析|探索|讀取|搜尋|読み|検索|確認|읽기|검색|확인|분석/i.test(s)) return "reading";
    if (/run|exec|bash|shell|cmd|command|build|test|compil|install|deploy|start|verif|tool|call|generat|work|运行|执行|命令|构建|测试|安装|验证|调用|工具|工作|處理|处理|運行|執行|実行|ビルド|テスト|실행|빌드|테스트/i.test(s)) return "running";
    return "thinking";
  };

  const tracked = new Set();
  const trackDot = (el, text) => {
    if (!el) return;
    const next = stateOfText(text);
    if (el.getAttribute("data-cd-dot-state") !== next) el.setAttribute("data-cd-dot-state", next);
    tracked.add(el);
  };
  const pruneTracked = () => {
    for (const el of tracked) {
      if (!el.isConnected) tracked.delete(el);
    }
  };

  window.__cdDots = {
    mode: "css",
    count: () => {
      pruneTracked();
      return tracked.size;
    },
    running: () => {
      pruneTracked();
      return tracked.size > 0 && !document.hidden;
    },
    states: () => {
      pruneTracked();
      return [...tracked].map((el) => el.getAttribute("data-cd-dot-state") || "thinking");
    },
    stateOfText,
    track: trackDot
  };

  const makeDotEl = () => {
    const sp = document.createElement("span");
    sp.className = "cd-dot-ind";
    sp.setAttribute("data-cd-dot-mode", "row3");
    sp.setAttribute("data-cd-dot-state", "thinking");
    sp.setAttribute("data-ag-plugin-ui", "1");
    sp.setAttribute("data-ag-no-i18n", "1");
    sp.setAttribute("aria-hidden", "true");
    sp.innerHTML = SVG_ROW3;
    return sp;
  };

  const ensureDot = (host) => {
    if (!host) return null;
    if (!host.classList.contains("flex") && !host.classList.contains("inline-flex") && !host.classList.contains("cd-dot-host")) {
      const disp = getComputedStyle(host).display;
      if (!disp.includes("flex")) host.classList.add("cd-dot-host");
    }
    let dot = host.querySelector(":scope > .cd-dot-ind");
    if (!dot) {
      dot = makeDotEl();
      host.appendChild(dot);
    } else if (dot.childElementCount !== 4) {
      dot.setAttribute("data-cd-dot-mode", "row3");
      dot.innerHTML = SVG_ROW3;
    }
    return dot;
  };

  const WORKING_LABELS = { en: "Working", "zh-CN": "处理中", "zh-TW": "處理中", ja: "処理中", ko: "작업 중" };
  const readWorkingLabel = () => WORKING_LABELS[_bus.getLocale ? _bus.getLocale() : "en"] || "Working";

  const streamTrack = new Map();
  const makeInstantEl = () => {
    const wrap = document.createElement("div");
    wrap.className = "cd-instant-wrap";
    wrap.setAttribute("data-cd-instant-loading", "1");
    wrap.setAttribute("data-ag-plugin-ui", "1");
    wrap.setAttribute("data-ag-no-i18n", "1");
    wrap.innerHTML =
      '<div class="cd-instant-row">' +
      '<span class="cd-dot-ind" data-cd-dot-mode="row3" data-cd-dot-state="thinking" data-ag-plugin-ui="1" data-ag-no-i18n="1" aria-hidden="true">' +
      SVG_ROW3 +
      "</span>" +
      `<span class="cd-instant-text">${readWorkingLabel()}</span>` +
      "</div>";
    return wrap;
  };

  const isStreamingProse = (view, cid, now) => {
    const responses = view.querySelectorAll('[data-testid="agent-response"]');
    const count = responses.length;
    if (!count) {
      streamTrack.delete(cid);
      return false;
    }
    const lastResp = responses[count - 1];
    const mds = lastResp.querySelectorAll("[data-markdown-root]");
    const len = mds.length ? (mds[mds.length - 1].textContent || "").length : 0;
    const prev = streamTrack.get(cid);
    if (!prev || prev.count !== count) {
      streamTrack.set(cid, { count, len, until: 0 });
      return false;
    }
    if (len > prev.len) {
      prev.len = len;
      prev.until = now + 1500;
      return true;
    }
    prev.len = len;
    return now < prev.until;
  };

  const sync = () => {
    if (document.hidden) return;
    const now = performance.now();
    try {
      const views = document.querySelectorAll('[data-testid="conversation-view"]');
      const activeCids = new Set();
      views.forEach((view) => {
        const activeCols = new Set();
        const activeDots = new Set();
        view.querySelectorAll(".animate-shimmer-text:first-child").forEach((el) => {
          if (el.getAttribute("data-cd-stage") !== "row3") el.setAttribute("data-cd-stage", "row3");
          const dot = ensureDot(el.parentElement);
          if (dot) {
            activeDots.add(dot);
            trackDot(dot, el.textContent || el.getAttribute("title") || "");
          }
          const col = el.closest('[data-testid$="-collapsible"]');
          if (col) {
            activeCols.add(col);
            if (col.getAttribute("data-cd-active-step") !== "1") col.setAttribute("data-cd-active-step", "1");
          }
        });
        view.querySelectorAll("[data-cd-stage]:not(.animate-shimmer-text)").forEach((el) => {
          el.removeAttribute("data-cd-stage");
        });
        view.querySelectorAll(".cd-dot-ind").forEach((dot) => {
          if (dot.closest("[data-cd-instant-loading]")) return;
          if (!activeDots.has(dot)) {
            tracked.delete(dot);
            const p = dot.parentElement;
            dot.remove();
            if (p && p.classList.contains("cd-dot-host")) p.classList.remove("cd-dot-host");
          }
        });
        view.querySelectorAll('[data-cd-active-step="1"]').forEach((col) => {
          if (!activeCols.has(col)) col.removeAttribute("data-cd-active-step");
        });

        const vp = view.querySelector('[data-testid="autoscroll-viewport"]');
        if (!vp) return;
        const instantHost = vp.querySelector(":scope > .mx-auto > div") || vp;
        const staleDirect = instantHost !== vp ? vp.querySelector(":scope > [data-cd-instant-loading]") : null;
        if (staleDirect) staleDirect.remove();
        const existing = instantHost.querySelector(":scope > [data-cd-instant-loading]");
        const cid = (view.getAttribute("data-cascade-id") || "").trim().toLowerCase();
        if (!UUID_RE.test(cid)) {
          if (existing) existing.remove();
          return;
        }
        activeCids.add(cid);
        const sideRow = document.querySelector(`[data-testid="conversation-row-sidebar"][data-cascade-id="${cid}"]`);
        const isRunning = !!(
          view.querySelector('[data-testid="input-cancel-button"]') ||
          (sideRow && sideRow.querySelector('[data-testid="status-loading-spinner"]'))
        );
        const hasNative = !!view.querySelector(
          '[data-testid="agent-loading"], [data-testid="ephemeral-tool-status"], .animate-shimmer-text, [data-testid="ask-question-option"], [data-testid="permission-target-editor"]'
        );
        const streaming = isRunning && !hasNative ? isStreamingProse(view, cid, now) : false;
        const need = isRunning && !hasNative && !streaming;
        if (need) {
          if (!existing) instantHost.appendChild(makeInstantEl());
          else if (existing.nextElementSibling) instantHost.appendChild(existing);
        } else if (existing) {
          existing.remove();
        }
        const instDot = need ? instantHost.querySelector(":scope > [data-cd-instant-loading] .cd-dot-ind") : null;
        if (instDot) trackDot(instDot, "thinking");
      });
      for (const k of streamTrack.keys()) if (!activeCids.has(k)) streamTrack.delete(k);
      pruneTracked();
    } catch {}
  };

  let queued = false;
  const schedule = () => {
    if (queued || document.hidden) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      sync();
    });
  };

  _bus.statusKick = schedule;
  _bus.cascadeHandlers.push(schedule);
  _bus.splitHandlers.push(schedule);
  _bus.classHandlers.push((el) => {
    if (el.classList.contains("animate-shimmer-text") || el.hasAttribute("data-cd-stage")) schedule();
  });
  _bus.langHandlers.push(() => {
    const lbl = readWorkingLabel();
    document.querySelectorAll(".cd-instant-row .cd-instant-text").forEach((n) => {
      if (n.textContent !== lbl) n.textContent = lbl;
    });
  });
  _bus.visHandlers.push(sync);
  sync();
  queueMicrotask(sync);

  onClean(() => {
    document.querySelectorAll("[data-cd-instant-loading]").forEach((el) => el.remove());
    document.querySelectorAll(".cd-dot-ind").forEach((el) => el.remove());
    document.querySelectorAll(".cd-dot-host").forEach((el) => el.classList.remove("cd-dot-host"));
    document.querySelectorAll("[data-cd-stage]").forEach((el) => el.removeAttribute("data-cd-stage"));
    document.querySelectorAll("[data-cd-active-step]").forEach((el) => el.removeAttribute("data-cd-active-step"));
    tracked.clear();
    streamTrack.clear();
    try {
      delete window.__cdDots;
    } catch {}
  });
})();
