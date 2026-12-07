(function initStatusStages() {
  // Unified 4-dot Organic Morphing Dots micro-animation ("row3") for all active status rows
  // (thinking / running / verifying / editing / searching / waiting / working / subagent).
  // Mounted via appendChild + CSS order:-1 so React fiber text & sibling indices stay untouched.
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const dotModeOf = () => "row3";
  const SVG_ROW3 = '<i class="cd-mdot"></i><i class="cd-mdot"></i><i class="cd-mdot"></i><i class="cd-mdot"></i>';

  // ---------- Status dots: continuous compositor-thread choreography ----------
  // Every state is a seamless parametric loop that never holds still (formation rotation, visible >=1px
  // breathing, sequential brightness chase), sampled at 60Hz into keyframes and played by the compositor via
  // Web Animations (transform + opacity only): locked to the display refresh, immune to main-thread jank.
  // State changes blend from the dots' exact current positions into the new loop over 560ms (ease-in-out).
  const DotEngine = (() => {
    const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const TAU = Math.PI * 2;
    const DEG = Math.PI / 180;
    const FPS = 60;
    const BLEND = 0.56;
    const MIN_DWELL = 900;
    const DOT_PX = 4; // element diameter; keyframe scale = visible diameter / 4
    const dots = new Map();
    let last = null;
    const perf = { builds: 0, buildMs: 0, maxBuildMs: 0 };

    const frac = (x) => x - Math.floor(x);
    const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
    const easeIO = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    const pulse = (ph) => 0.5 - 0.5 * Math.cos(TAU * frac(ph)); // 0..1..0 smooth
    // dot = [x px, y px (relative to centre), diameter px, alpha]

    // Thinking A: typing-style wave of 3 dots
    const shapeWave = (t) => {
      const out = [];
      for (let i = 0; i < 3; i++) {
        const b = Math.pow(Math.max(0, Math.sin(TAU * (t / 1.2 - i * 0.16))), 2);
        out.push([(i - 1) * 5, -1.7 * b + 0.4, 3.0 + 0.7 * b, 0.5 + 0.5 * b]);
      }
      out.push([0, 0.4, 2.6, 0]);
      return out;
    };
    // Thinking B / Reading base: tilted constellation slowly spinning with a brightness chase
    const shapeTri = (t, period, R) => {
      const th = TAU * (t / period);
      const out = [];
      const base = [-90, 30, 150];
      for (let i = 0; i < 3; i++) {
        const c = pulse(t / 1.2 - i / 3);
        const p = rot(R * Math.cos(base[i] * DEG), R * Math.sin(base[i] * DEG), th);
        out.push([p[0], p[1] + 0.3, 2.8 + 0.8 * c, 0.45 + 0.55 * c]);
      }
      out.push([out[0][0], out[0][1], 2.6, 0]);
      return out;
    };
    // Running: 2x2 square doing eased 90deg turns, contracting while turning, expanding when it lands
    const shapeTurningSquare = (t) => {
      const step = 1.0;
      const k = Math.floor(t / step);
      const f = frac(t / step);
      const turn = easeIO(Math.min(1, f / 0.62));
      const a = (k + turn) * 90 * DEG;
      const squeeze = Math.sin(Math.PI * Math.min(1, f / 0.62));
      const half = 3.5 - 0.9 * squeeze;
      const land = f > 0.62 ? pulse((f - 0.62) / 0.38 * 0.5) : 0;
      const out = [];
      const base = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (let i = 0; i < 4; i++) {
        const p = rot(base[i][0] * half, base[i][1] * half, a);
        out.push([p[0], p[1], 3.0 + 0.7 * land - 0.3 * squeeze, 0.75 + 0.25 * land + 0.1 * Math.cos(TAU * (t / 1.0) - i * Math.PI / 2)]);
      }
      return out;
    };
    // Reading: comet orbit of 3 dots (bright head, dimmer smaller tail)
    const shapeOrbit = (t) => {
      const th = TAU * (t / 1.5);
      const R = 4.7 + 0.5 * Math.sin(TAU * (t / 3.0));
      const out = [];
      const sizes = [3.7, 3.0, 2.4];
      const alphas = [1, 0.66, 0.38];
      for (let i = 0; i < 3; i++) {
        const a = th - i * 34 * DEG;
        out.push([R * Math.cos(a), R * Math.sin(a), sizes[i], alphas[i]]);
      }
      out.push([out[0][0], out[0][1], 2.6, 0]);
      return out;
    };
    // Editing: 2x2 square, clockwise sequential pulse + gentle swing
    const shapeChaseSquare = (t) => {
      const sw = 22 * DEG * Math.sin(TAU * (t / 3.2));
      const half = 3.4 + 0.35 * Math.sin(TAU * (t / 1.6));
      const order = [0, 1, 2, 3];
      const base = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      return order.map((i) => {
        const c = Math.pow(pulse(t / 0.8 - i / 4), 1.6);
        const p = rot(base[i][0] * half, base[i][1] * half, sw);
        return [p[0], p[1], 2.7 + 1.1 * c, 0.38 + 0.62 * c];
      });
    };

    const mix = (A, B, w) => A.map((a, i) => {
      const b = B[i];
      return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w, a[3] + (b[3] - a[3]) * w];
    });

    // Seamless loops (all periodic terms divide L)
    const LOOPS = {
      thinking: {
        L: 4.8,
        at(t) {
          // 0-1.8 wave, 1.8-2.4 morph, 2.4-4.2 constellation, 4.2-4.8 morph back
          const W = shapeWave(t);
          const T = shapeTri(t, 2.4, 4.6);
          if (t < 1.8) return W;
          if (t < 2.4) return mix(W, T, smooth((t - 1.8) / 0.6));
          if (t < 4.2) return T;
          return mix(T, W, smooth((t - 4.2) / 0.6));
        }
      },
      running: { L: 4.0, at: (t) => shapeTurningSquare(t) },
      reading: {
        L: 6.0,
        at(t) {
          // 0-2.4 orbit, 2.4-3.0 morph, 3.0-5.4 constellation spin, 5.4-6.0 morph back
          const O = shapeOrbit(t);
          const T = shapeTri(t, 3.0, 4.6);
          if (t < 2.4) return O;
          if (t < 3.0) return mix(O, T, smooth((t - 2.4) / 0.6));
          if (t < 5.4) return T;
          return mix(T, O, smooth((t - 5.4) / 0.6));
        }
      },
      editing: { L: 3.2, at: (t) => shapeChaseSquare(t) }
    };

    const RE = [
      ["running", /\b(run|build|test|verif|execut|install|compil|deploy|launch|restart|lint|benchmark|profil|trac)|运行|构建|测试|验证|执行|安装|编译|部署|启动|重启/i],
      ["reading", /\b(read|view|search|inspect|brows|explor|scan|look|grep|find|fetch|check|audit|review|analy[sz]|locat|list|measur|captur|diagnos)|读取|查看|搜索|检查|浏览|探索|扫描|审计|核对|定位|测量|分析|诊断/i],
      ["editing", /\b(edit|writ|fix|updat|optimi|patch|modif|creat|refactor|apply|rewir|rebuild|replac|wir|polish|slim|restor|add|remov|clean|implement|upgrad|refin|tun)|编辑|写入|修复|更新|优化|修改|创建|重构|替换|精修|升级|删除|清理|实现/i]
    ];
    const stateOfText = (txt) => {
      const s = String(txt || "");
      let best = "thinking";
      let bestIdx = Infinity;
      for (let i = 0; i < RE.length; i++) {
        const m = RE[i][1].exec(s);
        if (m && m.index < bestIdx) {
          bestIdx = m.index;
          best = RE[i][0];
        }
      }
      return best;
    };

    const toKf = (d, offset) => ({
      offset,
      transform: "translate(" + d[0].toFixed(3) + "px," + d[1].toFixed(3) + "px) scale(" + (Math.max(0.2, d[2]) / DOT_PX).toFixed(4) + ")",
      opacity: (d[3] < 0.004 ? 0 : d[3] > 1 ? 1 : d[3]).toFixed(3)
    });

    const loopCache = new Map();
    const loopFrames = (state) => {
      if (loopCache.has(state)) return loopCache.get(state);
      const lp = LOOPS[state] || LOOPS.thinking;
      const n = Math.round(lp.L * FPS);
      const samples = [];
      for (let k = 0; k <= n; k++) samples.push(lp.at((k / n) * lp.L));
      const kf = [[], [], [], []];
      for (let k = 0; k <= n; k++) for (let i = 0; i < 4; i++) kf[i].push(toKf(samples[k][i], k / n));
      const v = { L: lp.L, at: lp.at, kf };
      loopCache.set(state, v);
      return v;
    };

    const birth = () => [[0, 0, 2.4, 0], [0, 0, 3.4, 1], [0, 0, 2.4, 0], [0, 0, 2.4, 0]];

    // Exact current dot values of a running record
    const sampleRecord = (rec, now) => {
      if (!rec) return null;
      const el = (now - rec.t0) / 1000;
      if (el < BLEND) {
        const w = easeIO(el / BLEND);
        return mix(rec.from, rec.loop.at(el % rec.loop.L), w);
      }
      return rec.loop.at(el % rec.loop.L);
    };

    const cancelAnims = (st) => {
      for (const a of st.anims) {
        try {
          a.cancel();
        } catch {}
      }
      st.anims = [];
    };

    const windowHidden = () => document.hidden || document.documentElement.getAttribute("data-ag-window-hidden") === "1";

    const renderStatic = (st) => {
      cancelAnims(st);
      const d = (LOOPS[st.state] || LOOPS.thinking).at(0);
      for (let i = 0; i < 4; i++) {
        const k = toKf(d[i], 0);
        st.dots[i].style.transform = k.transform;
        st.dots[i].style.opacity = k.opacity;
      }
    };

    const choreograph = (st, from) => {
      if (reduceMq.matches) {
        renderStatic(st);
        return;
      }
      const t0p = performance.now();
      const lp = loopFrames(st.state);
      const start = from || birth();
      const n = Math.round(BLEND * FPS);
      const trans = [[], [], [], []];
      for (let k = 0; k <= n; k++) {
        const t = (k / n) * BLEND;
        const d = mix(start, lp.at(t), easeIO(k / n));
        for (let i = 0; i < 4; i++) trans[i].push(toKf(d[i], k / n));
      }
      const now = document.timeline.currentTime || performance.now();
      cancelAnims(st);
      for (let i = 0; i < 4; i++) {
        const a1 = st.dots[i].animate(trans[i], { duration: BLEND * 1000, easing: "linear", fill: "none" });
        const a2 = st.dots[i].animate(lp.kf[i], { duration: lp.L * 1000, delay: BLEND * 1000, iterationStart: BLEND / lp.L, iterations: Infinity, easing: "linear", fill: "none" });
        a1.startTime = now;
        a2.startTime = now;
        st.anims.push(a1, a2);
      }
      st.rec = { t0: now, from: start, loop: lp };
      last = st.rec;
      if (windowHidden()) for (const a of st.anims) a.pause();
      const cost = performance.now() - t0p;
      perf.builds++;
      perf.buildMs += cost;
      if (cost > perf.maxBuildMs) perf.maxBuildMs = cost;
    };

    const applyPending = (st) => {
      st.timer = 0;
      if (!st.el.isConnected || !st.pend || st.pend === st.state) {
        st.pend = "";
        return;
      }
      const from = sampleRecord(st.rec, document.timeline.currentTime || performance.now());
      st.state = st.pend;
      st.pend = "";
      st.since = performance.now();
      choreograph(st, from);
    };

    const track = (el, text) => {
      if (!el) return;
      const state = stateOfText(text);
      let st = dots.get(el);
      if (!st) {
        const dotEls = el.querySelectorAll(":scope > i.cd-mdot");
        if (dotEls.length !== 4) return;
        for (const [k, v] of dots) if (!k.isConnected) {
          if (v.timer) window.clearTimeout(v.timer);
          dots.delete(k);
        }
        const from = last ? sampleRecord(last, document.timeline.currentTime || performance.now()) : null;
        st = { el, dots: [...dotEls], anims: [], state, pend: "", since: performance.now(), timer: 0, rec: null };
        dots.set(el, st);
        choreograph(st, from);
        return;
      }
      if (state === st.state) {
        st.pend = "";
        return;
      }
      st.pend = state;
      if (st.timer) return;
      st.timer = window.setTimeout(() => applyPending(st), Math.max(0, MIN_DWELL - (performance.now() - st.since)));
    };

    const syncPlayState = () => {
      const hidden = windowHidden();
      for (const [el, st] of dots) {
        if (!el.isConnected) {
          if (st.timer) window.clearTimeout(st.timer);
          dots.delete(el);
          continue;
        }
        for (const a of st.anims) {
          if (hidden && a.playState === "running") a.pause();
          else if (!hidden && a.playState === "paused") a.play();
        }
      }
    };

    const onReduce = () => {
      for (const st of dots.values()) {
        if (reduceMq.matches) renderStatic(st);
        else {
          st.dots.forEach((d) => {
            d.style.transform = "";
            d.style.opacity = "";
          });
          choreograph(st, null);
        }
      }
    };
    if (reduceMq.addEventListener) reduceMq.addEventListener("change", onReduce);
    document.addEventListener("visibilitychange", syncPlayState);
    const warm = () => {
      for (const s of Object.keys(LOOPS)) loopFrames(s);
    };
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(warm, { timeout: 2000 });
    else window.setTimeout(warm, 800);

    window.__cdDots = {
      perf,
      running: () => [...dots.values()].some((s) => s.anims.some((a) => a.playState === "running")),
      count: () => dots.size,
      states: () => [...dots.values()].map((s) => s.state + (s.pend ? ">" + s.pend : "")),
      stateOfText,
      track: (el, text) => track(el, text)
    };

    onClean(() => {
      for (const st of dots.values()) {
        if (st.timer) window.clearTimeout(st.timer);
        cancelAnims(st);
      }
      dots.clear();
      document.removeEventListener("visibilitychange", syncPlayState);
      if (reduceMq.removeEventListener) reduceMq.removeEventListener("change", onReduce);
      try {
        delete window.__cdDots;
      } catch {}
    });

    return { track, kick: syncPlayState, stateOfText };
  })();

  const makeDotEl = () => {
    const sp = document.createElement("span");
    sp.className = "cd-dot-ind";
    sp.setAttribute("data-cd-dot-mode", "row3");
    sp.setAttribute("data-ag-plugin-ui", "1");
    sp.setAttribute("data-ag-no-i18n", "1");
    sp.setAttribute("aria-hidden", "true");
    sp.innerHTML = SVG_ROW3;
    return sp;
  };

  const ensureDot = (host, mode) => {
    if (!host) return null;
    if (!host.classList.contains("flex") && !host.classList.contains("inline-flex") && !host.classList.contains("cd-dot-host")) {
      const disp = getComputedStyle(host).display;
      if (!disp.includes("flex")) host.classList.add("cd-dot-host");
    }
    let dot = host.querySelector(":scope > .cd-dot-ind");
    if (!dot) {
      dot = makeDotEl();
      host.appendChild(dot);
    } else if (dot.querySelectorAll(":scope > i.cd-mdot").length !== 4 || dot.childElementCount !== 4) {
      dot.setAttribute("data-cd-dot-mode", mode);
      dot.innerHTML = SVG_ROW3;
    }
    return dot;
  };

  const readWorkingLabel = () => {
    const agLang = (document.documentElement.getAttribute("data-ag-lang") || "").trim().toLowerCase();
    if (agLang) return agLang.startsWith("zh") ? "处理中" : "Working";
    const docLang = (document.documentElement.lang || "").trim().toLowerCase();
    if (docLang) return docLang.startsWith("zh") ? "处理中" : "Working";
    return typeof ctx !== "undefined" && ctx && ctx.modules && ctx.modules.i18n ? "处理中" : "Working";
  };

  const streamTrack = new Map();
  const makeInstantEl = () => {
    const wrap = document.createElement("div");
    wrap.className = "cd-instant-wrap";
    wrap.setAttribute("data-cd-instant-loading", "1");
    wrap.setAttribute("data-ag-plugin-ui", "1");
    wrap.setAttribute("data-ag-no-i18n", "1");
    wrap.innerHTML =
      '<div class="cd-instant-row">' +
      '<span class="cd-dot-ind" data-cd-dot-mode="row3" data-ag-plugin-ui="1" data-ag-no-i18n="1" aria-hidden="true">' +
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
          const mode = dotModeOf(el);
          if (el.getAttribute("data-cd-stage") !== mode) el.setAttribute("data-cd-stage", mode);
          const dot = ensureDot(el.parentElement, mode);
          if (dot) {
            activeDots.add(dot);
            DotEngine.track(dot, el.textContent || el.getAttribute("title") || "");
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
        if (instDot) DotEngine.track(instDot, "thinking");
      });
      for (const k of streamTrack.keys()) if (!activeCids.has(k)) streamTrack.delete(k);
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
  _bus.visHandlers.push(DotEngine.kick);
  _bus.slowTicks.push(DotEngine.kick);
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
  _bus.slowTicks.push(sync);
  sync();
  queueMicrotask(sync);

  onClean(() => {
    document.querySelectorAll("[data-cd-instant-loading]").forEach((el) => el.remove());
    document.querySelectorAll(".cd-dot-ind").forEach((el) => el.remove());
    document.querySelectorAll(".cd-dot-host").forEach((el) => el.classList.remove("cd-dot-host"));
    document.querySelectorAll("[data-cd-stage]").forEach((el) => el.removeAttribute("data-cd-stage"));
    document.querySelectorAll("[data-cd-active-step]").forEach((el) => el.removeAttribute("data-cd-active-step"));
    streamTrack.clear();
  });
})();

