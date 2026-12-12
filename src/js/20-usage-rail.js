(function initUsageRail() {
  const LS_OPEN = "cd.rail.open.v2";
  const LS_COLLAPSED = "cd.rail.collapsed";
  const LS_LANG = "cd.rail.lang";
  const RAIL_W = 296;
  const MIN_CHAT_W = 600;
  const sx = (pct) => (Math.max(0, Math.min(100, Number(pct) || 0)) / 100).toFixed(4);
  const LOCALE_BADGE = { en: "EN", "zh-CN": "中文", "zh-TW": "繁中", ja: "日本語", ko: "한국어" };
  const readHostLocale = () => (_bus.getLocale ? _bus.getLocale() : "en");
  let lastHostLocale = readHostLocale();
  const DICT = {
    en: {
      session: "Session", model: "Model", status: "Status", live: "Generating", idle: "Idle", turns: "Turns / calls",
      context: "Context", instr: "Instructions & tools", conv: "Conversation", free: "Free", window: "Window",
      speed: "Speed", stream: "Output speed", e2e: "End-to-end", ttft: "Time to first token", wait: "Wait", duration: "Call duration",
      cache: "Cache", hitLast: "Hit rate (last call)", cacheRead: "Cache read", newIn: "New input", hitSession: "Hit rate (session)", cacheSession: "Cache read (session)",
      tokens: "Tokens", inputLast: "Input (last call)", outLast: "Output (last call)", outTurn: "Output (this turn)", inSession: "New input (session)", outSession: "Output (session)", subagents: "Subagents",
      think: "think", resp: "resp", merged: "think + resp merged", steps: "steps", outUnit: "out",
      empty: "No usage data for this conversation yet. It appears after the next reply.", waiting: "Loading usage data…",
      updated: "Updated", gen: "Call #{n}", toggle: "Usage panel (Ctrl+Shift+U)", switchTitle: "Switch usage panel language",
      rawNote: "Raw mode (data format changed)",
      usageKicker: "Usage", kpiCtx: "Context", kpiSpeed: "Speed", kpiCache: "Cache",
      collapseAll: "Collapse all", expandAll: "Expand all",
      quota: "Usage", geminiModels: "Gemini Models", claudeGptModels: "Claude & GPT",
      weeklyLimit: "Weekly", dailyLimit: "Daily", timedLimit: "{n}{u} window",
      pctLeft: "{p}%", resetsIn: "Resets in {t}", resetsSoon: "Resets in <1m",
      unitD: "d", unitH: "h", unitM: "m", unitS: "s",
      activeBadge: "Active", compacted: "Compacted", workspace: "Workspace", bgTasks: "{n} bg",
      instrShort: "Sys & tools", convShort: "Chat", freeShort: "Free", kpiTokens: "Output",
      resetShort: "in {t}", resetSoonShort: "<1m", allFull: "100% available"
    },
    "zh-CN": {
      session: "会话", model: "模型", status: "状态", live: "生成中", idle: "空闲", turns: "轮次 / 调用",
      context: "上下文", instr: "指令与工具", conv: "对话内容", free: "剩余可用", window: "窗口占用",
      speed: "输出速度", stream: "流式速度", e2e: "端到端速度", ttft: "首字延迟", wait: "等待耗时", duration: "本次耗时",
      cache: "缓存", hitLast: "本次命中", cacheRead: "缓存读取", newIn: "新增输入", hitSession: "会话命中", cacheSession: "会话缓存读取",
      tokens: "Token 明细", inputLast: "本次输入", outLast: "本次输出", outTurn: "本轮输出", inSession: "会话新增输入", outSession: "会话总输出", subagents: "子 Agent",
      think: "思考", resp: "正文", merged: "思考与正文合并计数", steps: "步", outUnit: "输出",
      empty: "当前会话暂无用量数据，发送消息后会自动显示。", waiting: "正在读取用量数据…",
      updated: "更新于", gen: "第 {n} 次调用", toggle: "用量与额度面板 (Ctrl+Shift+U)", switchTitle: "切换用量面板语言",
      rawNote: "原始数据模式（数据格式已变更）",
      usageKicker: "实时用量", kpiCtx: "上下文", kpiSpeed: "速度", kpiCache: "缓存",
      collapseAll: "全部折叠", expandAll: "全部展开",
      quota: "模型额度", geminiModels: "Gemini 模型", claudeGptModels: "Claude 与 GPT",
      weeklyLimit: "每周限额", dailyLimit: "每日限额", timedLimit: "{n} {u}限额",
      pctLeft: "{p}%", resetsIn: "{t}后重置", resetsSoon: "即将重置 (<1分)",
      unitD: "天", unitH: "小时", unitM: "分", unitS: "秒",
      activeBadge: "当前", compacted: "已压缩", workspace: "工作区", bgTasks: "{n} 后台",
      instrShort: "指令工具", convShort: "对话", freeShort: "剩余", kpiTokens: "输出",
      resetShort: "{t}后重置", resetSoonShort: "<1分重置", allFull: "全部 100%"
    },
    "zh-TW": {
      session: "工作階段", model: "模型", status: "狀態", live: "產生中", idle: "閒置", turns: "輪次 / 呼叫",
      context: "內容視窗", instr: "指令與工具", conv: "對話內容", free: "剩餘可用", window: "視窗佔用",
      speed: "輸出速度", stream: "串流速度", e2e: "端對端速度", ttft: "首字延遲", wait: "等待耗時", duration: "本次耗時",
      cache: "快取", hitLast: "本次命中", cacheRead: "快取讀取", newIn: "新增輸入", hitSession: "工作階段命中", cacheSession: "工作階段快取讀取",
      tokens: "Token 明細", inputLast: "本次輸入", outLast: "本次輸出", outTurn: "本輪輸出", inSession: "工作階段新增輸入", outSession: "工作階段總輸出", subagents: "子 Agent",
      think: "思考", resp: "本文", merged: "思考與本文合併計數", steps: "步", outUnit: "輸出",
      empty: "目前對話尚無用量資料，傳送訊息後將自動顯示。", waiting: "正在讀取用量資料…",
      updated: "更新於", gen: "第 {n} 次呼叫", toggle: "用量與額度面板 (Ctrl+Shift+U)", switchTitle: "切換用量面板語言",
      rawNote: "原始資料模式（資料格式已變更）",
      usageKicker: "即時用量", kpiCtx: "內容視窗", kpiSpeed: "速度", kpiCache: "快取",
      collapseAll: "全部摺疊", expandAll: "全部展開",
      quota: "模型額度", geminiModels: "Gemini 模型", claudeGptModels: "Claude 與 GPT",
      weeklyLimit: "每週限額", dailyLimit: "每日限額", timedLimit: "{n} {u}限額",
      pctLeft: "{p}%", resetsIn: "{t}後重置", resetsSoon: "即將重置 (<1分)",
      unitD: "天", unitH: "小時", unitM: "分", unitS: "秒",
      activeBadge: "目前", compacted: "已壓縮", workspace: "工作區", bgTasks: "{n} 背景",
      instrShort: "指令工具", convShort: "對話", freeShort: "剩餘", kpiTokens: "輸出",
      resetShort: "{t}後重置", resetSoonShort: "<1分重置", allFull: "全部 100%"
    },
    ja: {
      session: "セッション", model: "モデル", status: "ステータス", live: "生成中", idle: "待機中", turns: "ターン / 呼出",
      context: "コンテキスト", instr: "指示とツール", conv: "会話", free: "空き", window: "使用量",
      speed: "速度", stream: "出力速度", e2e: "全体速度", ttft: "初回トークン", wait: "待機時間", duration: "所要時間",
      cache: "キャッシュ", hitLast: "ヒット率（直近）", cacheRead: "キャッシュ読込", newIn: "新規入力", hitSession: "ヒット率（累計）", cacheSession: "キャッシュ読込（累計）",
      tokens: "トークン", inputLast: "入力（直近）", outLast: "出力（直近）", outTurn: "出力（今ターン）", inSession: "新規入力（累計）", outSession: "総出力（累計）", subagents: "サブエージェント",
      think: "思考", resp: "応答", merged: "思考・応答合算", steps: "ステップ", outUnit: "出力",
      empty: "この会話の使用量データはまだありません。次の返信後に表示されます。", waiting: "使用量を読み込み中…",
      updated: "更新", gen: "呼出 #{n}", toggle: "使用量・利用枠パネル (Ctrl+Shift+U)", switchTitle: "使用量パネルの言語を切替",
      rawNote: "生データ表示（形式変更のため）",
      usageKicker: "使用量", kpiCtx: "コンテキスト", kpiSpeed: "速度", kpiCache: "キャッシュ",
      collapseAll: "すべて折りたたむ", expandAll: "すべて展開",
      quota: "利用枠", geminiModels: "Gemini モデル", claudeGptModels: "Claude & GPT",
      weeklyLimit: "週間上限", dailyLimit: "日間上限", timedLimit: "{n}{u} 上限",
      pctLeft: "{p}%", resetsIn: "あと {t} でリセット", resetsSoon: "まもなくリセット",
      unitD: "日", unitH: "時間", unitM: "分", unitS: "秒",
      activeBadge: "使用中", compacted: "圧縮済", workspace: "ワークスペース", bgTasks: "{n} BG",
      instrShort: "指示・ツール", convShort: "会話", freeShort: "空き", kpiTokens: "出力",
      resetShort: "あと {t}", resetSoonShort: "<1分", allFull: "残り 100%"
    },
    ko: {
      session: "세션", model: "모델", status: "상태", live: "생성 중", idle: "유휴", turns: "턴 / 호출",
      context: "컨텍스트", instr: "지침 및 도구", conv: "대화", free: "여유", window: "사용량",
      speed: "속도", stream: "출력 속도", e2e: "종단 간 속도", ttft: "첫 토큰 지연", wait: "대기 시간", duration: "소요 시간",
      cache: "캐시", hitLast: "적중률 (최근)", cacheRead: "캐시 읽기", newIn: "신규 입력", hitSession: "적중률 (세션)", cacheSession: "캐시 읽기 (세션)",
      tokens: "토큰", inputLast: "입력 (최근)", outLast: "출력 (최근)", outTurn: "출력 (이번 턴)", inSession: "신규 입력 (세션)", outSession: "총 출력 (세션)", subagents: "하위 에이전트",
      think: "추론", resp: "응답", merged: "추론·응답 합산", steps: "단계", outUnit: "출력",
      empty: "이 대화의 사용량 데이터가 아직 없습니다. 다음 응답 후 표시됩니다.", waiting: "사용량 데이터 불러오는 중…",
      updated: "업데이트", gen: "호출 #{n}", toggle: "사용량 및 한도 패널 (Ctrl+Shift+U)", switchTitle: "사용량 패널 언어 전환",
      rawNote: "원본 데이터 모드 (형식 변경)",
      usageKicker: "사용량", kpiCtx: "컨텍스트", kpiSpeed: "속도", kpiCache: "캐시",
      collapseAll: "모두 접기", expandAll: "모두 펼치기",
      quota: "모델 한도", geminiModels: "Gemini 모델", claudeGptModels: "Claude & GPT",
      weeklyLimit: "주간 한도", dailyLimit: "일간 한도", timedLimit: "{n}{u} 한도",
      pctLeft: "{p}%", resetsIn: "{t} 후 초기화", resetsSoon: "곧 초기화 (<1분)",
      unitD: "일", unitH: "시간", unitM: "분", unitS: "초",
      activeBadge: "활성", compacted: "압축됨", workspace: "작업 공간", bgTasks: "{n} 백그라운드",
      instrShort: "지침·도구", convShort: "대화", freeShort: "여유", kpiTokens: "출력",
      resetShort: "{t} 후", resetSoonShort: "<1분", allFull: "100% 가능"
    }
  };
  const SUB_TERMS = {
    en: { sub: "Subagents", sync: "syncing", calls: "calls", newT: "New", cache: "Cache", out: "Out", idx: "Indexing", sess: "sub-sessions", think: "Think", resp: "Resp", total: "Total" },
    "zh-CN": { sub: "子 Agent", sync: "同步中", calls: "次调用", newT: "新增", cache: "缓存", out: "输出", idx: "正在索引", sess: "个子会话", think: "思考", resp: "正文", total: "总计" },
    "zh-TW": { sub: "子 Agent", sync: "同步中", calls: "次呼叫", newT: "新增", cache: "快取", out: "輸出", idx: "正在索引", sess: "個子工作階段", think: "思考", resp: "本文", total: "總計" },
    ja: { sub: "サブエージェント", sync: "同期中", calls: "回呼出", newT: "新規", cache: "キャッシュ", out: "出力", idx: "インデックス中", sess: "件のサブセッション", think: "思考", resp: "応答", total: "合計" },
    ko: { sub: "하위 에이전트", sync: "동기화 중", calls: "회 호출", newT: "신규", cache: "캐시", out: "출력", idx: "인덱싱 중", sess: "개 하위 세션", think: "추론", resp: "응답", total: "합계" }
  };
  const RAW_LABEL_MAP = [
    [/^(Throughput|生成速度)$/i, "speed"],
    [/^(Latency|响应耗时)$/i, "duration"],
    [/^(Context|当前上下文)$/i, "context"],
    [/^(Step Output|本步输出量)$/i, "outLast"],
    [/^(Turn Total|本轮合计)$/i, "outTurn"],
    [/^(Total Input|累计输入量)$/i, "inSession"],
    [/^(Total Output|累计输出量)$/i, "outSession"],
    [/^(Subagents|子\s*Agent)$/i, "subagents"]
  ];
  const detectLocale = () => {
    try {
      const saved = localStorage.getItem(LS_LANG);
      if (saved) {
        const norm = _bus.normLocale ? _bus.normLocale(saved) : saved === "zh" ? "zh-CN" : saved;
        if (DICT[norm]) return norm;
      }
    } catch {}
    return DICT[lastHostLocale] ? lastHostLocale : "en";
  };
  let lang = detectLocale();
  let T = DICT[lang] || DICT.en;
  const nextToggleLocale = () => (lang === "en" ? (lastHostLocale !== "en" && DICT[lastHostLocale] ? lastHostLocale : "zh-CN") : "en");
  const toggleBadge = () => LOCALE_BADGE[nextToggleLocale()] || "EN";
  const locSub = (s) => {
    if (!s) return s;
    const m = SUB_TERMS[lang] || SUB_TERMS.en;
    return String(s)
      .replace(/子\s*Agent|\bSubagents?\b/gi, m.sub)
      .replace(/正在索引|\bIndexing\b/gi, m.idx)
      .replace(/同步中|\bsyncing\b/gi, m.sync)
      .replace(/个子会话|\bsub-sessions?\b/gi, m.sess)
      .replace(/次调用|\bcalls?\b/gi, m.calls)
      .replace(/思考链|\bThink\b/g, m.think)
      .replace(/正文\/工具|\bResp\b/g, m.resp)
      .replace(/新增|\bNew\b/g, m.newT)
      .replace(/缓存读取|缓存|\bCache\b/g, m.cache)
      .replace(/输出|\bOut\b/g, m.out)
      .replace(/总计|\bTotal\b/g, m.total);
  };
  const locRawLabel = (lbl) => {
    const s = String(lbl || "").trim();
    for (let i = 0; i < RAW_LABEL_MAP.length; i++) {
      if (RAW_LABEL_MAP[i][0].test(s)) return T[RAW_LABEL_MAP[i][1]] || s;
    }
    return locSub(s);
  };

  const ICON = {
    model: '<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9.5 9.5h5v5h-5zM9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
    status: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    turns: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
    branch: '<line x1="6" x2="6" y1="3" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>',
    stream: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
    e2e: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
    ttft: '<path d="M10 2h4M12 14l3-3"/><circle cx="12" cy="14" r="8"/>',
    duration: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    hit: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    cache: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    input: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
    output: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    sigma: '<path d="M18 7V4H6l6 8-6 8h12v-3"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
    sub: '<rect x="4" y="8" width="16" height="12" rx="2"/><path d="M12 8V4M9 13v2M15 13v2"/>',
    chev: '<path d="m9 6 6 6-6 6"/>'
  };
  const svg = (name, size = 14) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;
  const esc = (v) =>
    String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  const toNum = (s) => {
    if (s == null) return NaN;
    if (typeof s === "number") return s;
    const m = String(s).trim().match(/^([\d.,]+)\s*([kKmM]?)/);
    if (!m) return NaN;
    const n = parseFloat(m[1].replace(/,/g, ""));
    const u = m[2].toLowerCase();
    return u === "k" ? n * 1e3 : u === "m" ? n * 1e6 : n;
  };
  const fmtTok = (s) => {
    const n = typeof s === "number" ? s : toNum(s);
    if (!Number.isFinite(n)) return s == null ? "—" : String(s);
    if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 1 : 2) + "M";
    if (n >= 1e4) return Math.round(n / 1e3) + "k";
    if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, "") + "k";
    return String(Math.round(n));
  };
  const fmtSec = (s) => {
    const n = parseFloat(s);
    if (!Number.isFinite(n)) return "—";
    const sp = lang === "zh-CN" || lang === "zh-TW" || lang === "ja" ? " " : "";
    if (n >= 59.95) {
      const total = Math.round(n);
      const hrs = Math.floor(total / 3600);
      const mins = Math.floor((total % 3600) / 60);
      const secs = total % 60;
      if (hrs > 0) return mins ? `${hrs}${sp}${T.unitH} ${mins}${sp}${T.unitM}` : `${hrs}${sp}${T.unitH}`;
      return secs ? `${mins}${sp}${T.unitM} ${secs}${sp}${T.unitS}` : `${mins}${sp}${T.unitM}`;
    }
    return (n >= 10 ? n.toFixed(1) : n.toFixed(2)) + sp + T.unitS;
  };
  const pick = (text, re) => {
    const m = text.match(re);
    return m ? m[1] : null;
  };
  const tierOf = (pct) => (pct >= 95 ? "good" : pct >= 90 ? "fair" : pct >= 50 ? "low" : "bad");

  const parseCache = new Map();
  const fastPctCache = new Map();
  const readFoldedCtxPct = (cid) => {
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

  const scanReactContextSummary = (node, depth) => {
    if (!node || depth > 6) return null;
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) {
        const hit = scanReactContextSummary(node[i], depth + 1);
        if (hit) return hit;
      }
      return null;
    }
    if (typeof node === "object") {
      if (node.summary && typeof node.summary === "object" && (node.summary.usedTokens != null || node.summary.maxTokens != null)) {
        return node.summary;
      }
      if (node.usedTokens != null && node.maxTokens != null) return node;
      if (node.props) {
        return scanReactContextSummary(node.props, depth + 1) || scanReactContextSummary(node.props.children, depth + 1);
      }
    }
    return null;
  };

  const extractNativeContextSummary = (host) => {
    const ctxEl = host && host.querySelector ? host.querySelector('[data-testid="context-usage-indicator"]') : null;
    if (!ctxEl) return null;
    const keys = Object.keys(ctxEl);
    let fk = "";
    for (let i = 0; i < keys.length; i++) {
      if (keys[i].startsWith("__reactFiber$")) {
        fk = keys[i];
        break;
      }
    }
    if (!fk) return null;
    let f = ctxEl[fk];
    for (let i = 0; i < 16 && f; i++, f = f.return) {
      const hit = scanReactContextSummary(f.memoizedProps, 0);
      if (hit) {
        const maxT = Number(hit.maxTokens) || 0;
        const usedT = Number(hit.usedTokens) || 0;
        const instrT = Number(hit.instructionTokens) || 0;
        const convT = Number(hit.conversationTokens) || Math.max(0, usedT - instrT);
        const freeT = hit.freeTokens != null ? Number(hit.freeTokens) : Math.max(0, maxT - usedT);
        const frac = Number.isFinite(Number(hit.usedFraction))
          ? Number(hit.usedFraction)
          : maxT > 0
          ? usedT / maxT
          : NaN;
        if (maxT > 0 || Number.isFinite(frac)) {
          const pct = Number.isFinite(frac) ? Math.round(Math.max(0, Math.min(1, frac)) * 100) : Math.round((usedT / maxT) * 100);
          return {
            ctxPct: pct,
            ctxUsed: fmtTok(usedT),
            ctxLimit: fmtTok(maxT),
            barInstr: maxT > 0 ? (instrT / maxT) * 100 : 0,
            barConv: maxT > 0 ? (convT / maxT) * 100 : 0,
            ctxClass: pct >= 90 ? "crit" : pct >= 75 ? "warn" : "ok",
            legInstr: fmtTok(instrT),
            legConv: fmtTok(convT),
            legFree: fmtTok(freeT),
            compacted: !!hit.compactedSinceLastCall
          };
        }
      }
    }
    return null;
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
    root.querySelectorAll(".ag-tt-row").forEach((rowEl) => {
      const lblEl = rowEl.querySelector(".ag-tt-lbl");
      const valEl = rowEl.querySelector(".ag-tt-val") || rowEl.querySelector(".ag-tt-compact-right");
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

  const inlineText = (payload) => {
    const tpl = document.createElement("template");
    tpl.innerHTML = payload.inlineHtml || "";
    return tpl.content.textContent.replace(/\s+/g, " ").trim();
  };

  const getParsed = (cid) => {
    const store = window.__ag_metrics_by_id;
    const payload = store && store[cid];
    if (!payload) return { state: "waiting" };
    if (!payload.hasData) return { state: payload.dbFound === false ? "waiting" : "empty" };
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

  const DEFAULT_COLLAPSED = { speed: true, cache: true, tokens: true };
  let collapsed = { ...DEFAULT_COLLAPSED };
  try {
    const raw = localStorage.getItem(LS_COLLAPSED);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && Object.keys(parsed).length > 0) {
        collapsed = { ...DEFAULT_COLLAPSED, ...parsed };
      }
    }
  } catch {}
  const readOpen = () => {
    try {
      return localStorage.getItem(LS_OPEN) === "1";
    } catch {
      return false;
    }
  };
  let open = readOpen();
  const syncOpenAttr = () => document.documentElement.setAttribute("data-cd-rail", open ? "open" : "closed");

  let _hostStore = null;
  let _hostQuotaFn = null;
  let _localQuotaGroups = null;
  let _localQuotaAt = 0;
  let _quotaInFlight = false;
  let _quotaSig = "";

  const ensureHostBridges = () => {
    if (_hostStore && _hostQuotaFn) return;
    const root = document.getElementById("root") || document.body.firstElementChild;
    if (!root) return;
    const fk = Object.keys(root).find((k) => k.startsWith("__reactContainer$") || k.startsWith("__reactFiber$"));
    if (!fk) return;
    const queue = [root[fk]];
    const seen = new Set();
    let steps = 0;
    while (queue.length && steps < 600 && (!_hostStore || !_hostQuotaFn)) {
      const n = queue.shift();
      if (!n || seen.has(n)) continue;
      seen.add(n);
      steps++;
      const mp = n.memoizedProps;
      if (mp) {
        if (!_hostStore && mp.store && typeof mp.store.getState === "function") {
          _hostStore = mp.store;
        }
        const val = mp.value;
        if (!_hostQuotaFn && val && typeof val === "object") {
          if (typeof val.retrieveUserQuotaSummary === "function") {
            _hostQuotaFn = val.retrieveUserQuotaSummary.bind(val);
          } else if (val.core && val.core.cloudCodeService && typeof val.core.cloudCodeService.retrieveUserQuotaSummary === "function") {
            _hostQuotaFn = val.core.cloudCodeService.retrieveUserQuotaSummary.bind(val.core.cloudCodeService);
          }
        }
      }
      if (n.child) queue.push(n.child);
      if (n.sibling) queue.push(n.sibling);
    }
  };

  const extractNativeWorkspaceMeta = (cid) => {
    ensureHostBridges();
    if (!_hostStore || !cid) return null;
    try {
      const st = _hostStore.getState();
      const map = st?.trajectorySummaries?.summaries;
      if (!map) return null;
      const entry = map[cid] || map[Object.keys(map).find((k) => k.toLowerCase() === cid)];
      if (!entry) return null;
      let workspace = "";
      let branch = "";
      const wsList = entry.workspaces || entry.trajectoryMetadata?.workspaces;
      if (Array.isArray(wsList) && wsList.length) {
        const uri = String(wsList[0].workspaceFolderAbsoluteUri || "");
        if (uri) {
          const clean = decodeURIComponent(uri).replace(/[\\/]+$/, "");
          const parts = clean.split(/[\\/]/);
          workspace = parts[parts.length - 1] || "";
        }
        branch = String(wsList[0].branchName || "").trim();
      }
      return {
        workspace,
        branch,
        stepCount: Number(entry.stepCount) || 0,
        bgTasks: Number(entry.backgroundTaskCount) || 0,
        subActive: !!entry.hasRunningSubagents
      };
    } catch {
      return null;
    }
  };

  const computeQuotaSig = (groups) => {
    if (!Array.isArray(groups) || !groups.length) return "";
    return groups
      .map((g) => {
        const bs = (g.buckets || [])
          .map((b) => {
            const frac = b.remaining && b.remaining.case === "remainingFraction" ? Number(b.remaining.value || 0).toFixed(3) : "na";
            const sec = b.resetTime && b.resetTime.seconds != null ? String(b.resetTime.seconds) : "";
            return `${b.bucketId || b.window || ""}:${frac}:${b.disabled ? 1 : 0}:${sec}`;
          })
          .join(",");
        return `${g.displayName || ""}[${bs}]`;
      })
      .join(";");
  };

  const refreshQuotaIfNeeded = (force) => {
    if (Array.isArray(window.__cdMockQuotaGroups)) {
      _localQuotaGroups = window.__cdMockQuotaGroups;
      _quotaSig = computeQuotaSig(_localQuotaGroups);
      return _localQuotaGroups;
    }
    ensureHostBridges();
    let storeGroups = null;
    let storeAt = 0;
    if (_hostStore) {
      try {
        const qAll = _hostStore.getState()?.modelQuotaApi?.queries?.all;
        if (qAll && Array.isArray(qAll.data?.groups) && qAll.data.groups.length) {
          storeGroups = qAll.data.groups;
          storeAt = Number(qAll.fulfilledTimeStamp) || 0;
        }
      } catch {}
    }
    if (storeGroups && storeAt >= _localQuotaAt) {
      _localQuotaGroups = storeGroups;
      _localQuotaAt = storeAt || Date.now();
      _quotaSig = computeQuotaSig(_localQuotaGroups);
    }
    const now = Date.now();
    const stale = !_localQuotaGroups || now - _localQuotaAt > (force ? 4000 : 45000);
    if (open && stale && !_quotaInFlight && _hostQuotaFn) {
      _quotaInFlight = true;
      Promise.resolve(_hostQuotaFn(false))
        .then((resp) => {
          const groups = resp && resp.response && Array.isArray(resp.response.groups) ? resp.response.groups : null;
          if (groups && groups.length) {
            _localQuotaGroups = groups;
            _localQuotaAt = Date.now();
            const nextSig = computeQuotaSig(groups);
            if (nextSig !== _quotaSig) {
              _quotaSig = nextSig;
              kick();
            }
          }
        })
        .catch(() => {})
        .finally(() => {
          _quotaInFlight = false;
        });
    }
    return _localQuotaGroups;
  };

  const fmtQuotaGroupTitle = (name) => {
    const s = String(name || "").trim();
    if (/^gemini\s+models$/i.test(s)) return T.geminiModels;
    if (/^claude\s+and\s+gpt\s+models$/i.test(s)) return T.claudeGptModels;
    return s;
  };

  const fmtQuotaBucketTitle = (bucket) => {
    const w = String(bucket.window || "").trim().toLowerCase();
    if (w === "weekly") return T.weeklyLimit;
    if (w === "daily") return T.dailyLimit;
    const m = w.match(/^(\d+)([smhd])$/);
    if (m) {
      const uMap = { s: T.unitS, m: T.unitM, h: T.unitH, d: T.unitD };
      return T.timedLimit.replace("{n}", m[1]).replace("{u}", uMap[m[2]] || m[2]);
    }
    return bucket.displayName || w || "—";
  };

  const fmtQuotaResetInline = (bucket) => {
    if (bucket.disabled || !bucket.resetTime || bucket.resetTime.seconds == null) return "";
    const targetMs = Number(bucket.resetTime.seconds) * 1000;
    if (!Number.isFinite(targetMs)) return "";
    const diffMs = targetMs - Date.now();
    if (diffMs <= 60000) return T.resetSoonShort;
    const totalMins = Math.floor(diffMs / 60000);
    const days = Math.floor(totalMins / 1440);
    const hours = Math.floor((totalMins % 1440) / 60);
    const mins = totalMins % 60;
    const sp = lang === "en" ? "" : "";
    let span = "";
    if (days > 0) {
      span = hours > 0 ? `${days}${sp}${T.unitD} ${hours}${sp}${T.unitH}` : `${days}${sp}${T.unitD}`;
    } else if (hours > 0) {
      span = mins > 0 ? `${hours}${sp}${T.unitH} ${mins}${sp}${T.unitM}` : `${hours}${sp}${T.unitH}`;
    } else {
      span = `${mins}${sp}${T.unitM}`;
    }
    return T.resetShort.replace("{t}", span);
  };

  const sortQuotaBuckets = (buckets) =>
    buckets.slice().sort((a, b) => {
      const wa = String(a.window || "").toLowerCase();
      const wb = String(b.window || "").toLowerCase();
      const rank = (w) => (/^\d+[mh]$/.test(w) ? 0 : w === "daily" ? 1 : w === "weekly" ? 2 : 3);
      return rank(wa) - rank(wb);
    });

  const buildQuotaSection = (groups, modelLabel) => {
    if (!Array.isArray(groups) || !groups.length) return null;
    const valid = groups.filter((g) => Array.isArray(g.buckets) && g.buckets.length > 0);
    if (!valid.length) return null;
    const isGemModel = /gemini/i.test(modelLabel || "");
    const isClaudeOrGpt = /claude|gpt|sonnet|opus|haiku|o1|o3|o4/i.test(modelLabel || "");
    let headlineFrac = null;
    let headlineWin = "";
    const cards = [];

    valid.forEach((grp, idx) => {
      const grpName = fmtQuotaGroupTitle(grp.displayName);
      const grpIsGem = /gemini/i.test(grp.displayName || "");
      const isCurrentFamily = grpIsGem ? isGemModel || !isClaudeOrGpt : isClaudeOrGpt;
      const ordered = sortQuotaBuckets(grp.buckets || []);
      let allUntouched = ordered.length > 0;
      let rowsHtml = "";

      ordered.forEach((b) => {
        const hasFrac = b.remaining && b.remaining.case === "remainingFraction" && Number.isFinite(Number(b.remaining.value));
        const frac = hasFrac ? Math.max(0, Math.min(1, Number(b.remaining.value))) : null;
        const pct = frac == null ? null : Math.round(frac * 100);
        const disabled = !!b.disabled;
        if (disabled || pct == null || pct < 100) allUntouched = false;
        if (!disabled && frac != null && isCurrentFamily) {
          const w = String(b.window || "").toLowerCase();
          if (headlineFrac == null || /^\d+h$/.test(w) || frac < headlineFrac) {
            if (headlineFrac == null || !(headlineWin && /^\d+h$/.test(headlineWin) && !/^\d+h$/.test(w) && frac >= headlineFrac)) {
              headlineFrac = frac;
              headlineWin = w;
            }
          }
        }
        const title = fmtQuotaBucketTitle(b);
        const resetTxt = fmtQuotaResetInline(b);
        const pctTxt = pct == null ? "—" : T.pctLeft.replace("{p}", String(pct));
        const tier = disabled ? "dis" : frac == null ? "good" : frac < 0.1 ? "bad" : frac < 0.25 ? "warn" : "good";
        const barPct = disabled ? 0 : pct == null ? 0 : pct > 0 ? Math.max(3, pct) : 0;
        const valCls =
          disabled
            ? "cd-q-pct cd-q-dis"
            : pct === 0
            ? "cd-q-pct cd-q-zero"
            : tier === "bad"
            ? "cd-q-pct cd-q-bad"
            : tier === "warn"
            ? "cd-q-pct cd-q-warn"
            : "cd-q-pct";
        const barHtml = frac == null ? "" : `<div class="cd-q-bar cd-q-bar-${tier}"><i style="transform:scaleX(${sx(barPct)})"></i></div>`;
        rowsHtml += `<div class="cd-q-row${disabled ? " cd-q-row-dis" : ""}"><div class="cd-q-main"><span class="cd-q-lbl-wrap"><span class="cd-q-lbl">${esc(title)}</span>${resetTxt ? `<span class="cd-q-sub-inline">· ${esc(resetTxt)}</span>` : ""}</span><span class="cd-q-right"><span class="${valCls}">${esc(pctTxt)}</span></span></div>${barHtml}</div>`;
      });

      const famKey = `qfam_${idx}`;
      const compactAllowed = !isCurrentFamily && allUntouched;
      const isCompact = compactAllowed && collapsed[famKey] !== false;
      if (isCompact) {
        cards.push(
          `<button type="button" class="cd-q-card cd-q-card-compact" data-cd-toggle="${famKey}" data-cd-qcompact="1"><span class="cd-q-grp">${esc(grpName)}</span><span class="cd-q-compact-meta"><span>${esc(T.allFull)}</span><span class="cd-q-compact-chev">${svg("chev", 11)}</span></span></button>`
        );
      } else {
        const activeBadge = isCurrentFamily ? `<span class="cd-q-active-pill">${esc(T.activeBadge)}</span>` : "";
        const hdInner = `<span class="cd-q-grp-wrap"><span class="cd-q-grp">${esc(grpName)}</span>${activeBadge}</span>${compactAllowed ? `<span class="cd-q-compact-chev" style="transform:rotate(90deg)">${svg("chev", 11)}</span>` : ""}`;
        const hdHtml = compactAllowed
          ? `<button type="button" class="cd-q-card-hd" data-cd-toggle="${famKey}">${hdInner}</button>`
          : `<div class="cd-q-card-hd" style="cursor:default">${hdInner}</div>`;
        cards.push(`<div class="cd-q-card">${hdHtml}<div class="cd-q-rows">${rowsHtml}</div></div>`);
      }
    });

    const hPct = headlineFrac == null ? null : Math.round(headlineFrac * 100);
    const hTier = headlineFrac == null ? "good" : headlineFrac < 0.1 ? "bad" : headlineFrac < 0.25 ? "warn" : "good";
    const winPrefix = headlineWin && /^\d+[mh]$/.test(headlineWin) ? `${headlineWin} · ` : "";
    const meta = hPct == null ? "" : `<span class="cd-tier-txt-${hTier}">${esc(winPrefix)}${hPct}%</span>`;
    return { meta, body: cards.join("") };
  };

  const row = (icon, label, value, opts = {}) => {
    const lead = opts.swatch ? `<i class="cd-swatch cd-swatch-${opts.swatch}"></i>` : `<span class="cd-row-ic">${svg(icon)}</span>`;
    const bar =
      opts.bar != null && Number.isFinite(opts.bar)
        ? `<span class="cd-minibar cd-tier-${opts.tier || "ok"}"><i style="transform:scaleX(${sx(opts.bar)})"></i></span>`
        : "";
    const main = `${lead}<span class="cd-row-lbl">${esc(label)}</span>${bar}<span class="cd-row-val">${opts.valueHtml || esc(value)}</span>`;
    if (opts.sub) {
      return `<div class="cd-row cd-row-multi"${opts.title ? ` title="${esc(opts.title)}"` : ""}><div class="cd-row-main">${main}</div><div class="cd-sub">${esc(opts.sub)}</div></div>`;
    }
    return `<div class="cd-row"${opts.title ? ` title="${esc(opts.title)}"` : ""}>${main}</div>`;
  };

  const section = (key, title, metaHtml, bodyHtml, extraCls = "") => {
    const isCollapsed = !!collapsed[key];
    const cls = extraCls ? `cd-sec ${extraCls}` : "cd-sec";
    return `<section class="${cls}" data-cd-sec="${key}"${isCollapsed ? " data-collapsed" : ""}><button type="button" class="cd-sec-hd" data-cd-toggle="${key}"><span class="cd-sec-title">${esc(title)}</span><span class="cd-chev">${svg("chev", 12)}</span><span class="cd-sec-meta">${metaHtml || ""}</span></button><div class="cd-sec-bd">${bodyHtml}</div></section>`;
  };

  const drawer = (key, title, bodyHtml) => {
    const isCollapsed = !!collapsed[key];
    return `<section class="cd-sec cd-drawer" data-cd-sec="${key}"${isCollapsed ? " data-collapsed" : ""}><div class="cd-drawer-card"><div class="cd-drawer-hd"><span>${esc(title)}</span></div><div class="cd-sec-bd">${bodyHtml}</div></div></section>`;
  };

  const shortModel = (label) => (label || "").replace(/^Claude\s+/i, "Claude ").replace(/^Gemini\s+/i, "Gemini ").trim() || "—";

  const buildSessionCard = (model, live, d, wsMeta, domTurns) => {
    const statusCls = live ? "cd-status-pill is-live" : "cd-status-pill";
    const statusHtml = `<span class="${statusCls}"><i class="cd-dot${live ? " cd-live" : ""}"></i><span>${esc(live ? T.live : T.idle)}</span></span>`;
    const metaItems = [];
    if (wsMeta && wsMeta.workspace) {
      const branchTxt = wsMeta.branch ? ` · ${wsMeta.branch}` : "";
      metaItems.push(
        `<span class="cd-meta-item" title="${esc(T.workspace)}: ${esc(wsMeta.workspace + branchTxt)}">${svg(wsMeta.branch ? "branch" : "folder", 12)}<span class="cd-meta-txt"><b>${esc(wsMeta.workspace)}</b>${esc(branchTxt)}</span></span>`
      );
    }
    if (d && d.calls) {
      metaItems.push(`<span class="cd-meta-item" title="${esc(T.turns)}">${svg("turns", 12)}<span class="cd-meta-txt"><b>${esc(d.turns)}</b> / ${esc(d.calls)}</span></span>`);
    } else if (wsMeta && wsMeta.stepCount > 0) {
      const turnPrefix = domTurns > 0 ? `<b>${domTurns}</b> · ` : "";
      metaItems.push(`<span class="cd-meta-item">${svg("turns", 12)}<span class="cd-meta-txt">${turnPrefix}${wsMeta.stepCount} ${esc(T.steps)}</span></span>`);
    } else if (domTurns > 0) {
      metaItems.push(`<span class="cd-meta-item">${svg("turns", 12)}<span class="cd-meta-txt"><b>${domTurns}</b></span></span>`);
    }
    if (wsMeta && wsMeta.bgTasks > 0) {
      metaItems.push(`<span class="cd-meta-tag">${esc(T.bgTasks.replace("{n}", String(wsMeta.bgTasks)))}</span>`);
    }
    if (wsMeta && wsMeta.subActive) {
      metaItems.push(`<span class="cd-meta-tag">${esc(T.subagents)}</span>`);
    }
    const metaHtml = metaItems.length ? `<div class="cd-sess-meta">${metaItems.join("")}</div>` : "";
    return `<div class="cd-card cd-card-session"><div class="cd-sess-top"><span class="cd-sess-model" title="${esc(model || "")}"><span class="cd-sess-ic">${svg("model", 14)}</span><span class="cd-sess-name">${esc(shortModel(model))}</span></span>${statusHtml}</div>${metaHtml}</div>`;
  };

  const buildContextCard = (ctx) => {
    const pct = Number.isFinite(ctx.ctxPct) ? ctx.ctxPct : null;
    if (pct == null && !ctx.ctxUsed) return "";
    const tierCls = ctx.ctxClass === "crit" ? "cd-ctx-crit" : ctx.ctxClass === "warn" ? "cd-ctx-warn" : "cd-ctx-ok";
    const instrPct = Math.max(0, Math.min(100, Number(ctx.barInstr) || 0));
    const totalPct =
      ctx.barInstr != null || ctx.barConv != null
        ? Math.max(instrPct, Math.min(100, instrPct + Math.max(0, Number(ctx.barConv) || 0)))
        : Math.max(0, Math.min(100, pct || 0));
    const compactBadge = ctx.compacted ? `<span class="cd-badge-subtle">${esc(T.compacted)}</span>` : "";
    const winNums = ctx.ctxUsed && ctx.ctxLimit ? `<span><b>${esc(ctx.ctxUsed)}</b> / ${esc(ctx.ctxLimit)}</span>` : "";
    const pctBadge = pct == null ? "" : `<span class="cd-pct-pill">${pct}%</span>`;
    let gridHtml = "";
    if (ctx.legInstr || ctx.legConv || ctx.legFree) {
      gridHtml =
        `<div class="cd-ctx-grid">` +
        `<div class="cd-ctx-cell" title="${esc(T.instr)}"><span class="cd-ctx-cell-hd"><i class="cd-swatch cd-swatch-instr"></i><span class="cd-ctx-cell-lbl">${esc(T.instrShort)}</span></span><span class="cd-ctx-cell-val">${esc(ctx.legInstr || "—")}</span></div>` +
        `<div class="cd-ctx-cell" title="${esc(T.conv)}"><span class="cd-ctx-cell-hd"><i class="cd-swatch cd-swatch-conv"></i><span class="cd-ctx-cell-lbl">${esc(T.convShort)}</span></span><span class="cd-ctx-cell-val">${esc(ctx.legConv || "—")}</span></div>` +
        `<div class="cd-ctx-cell" title="${esc(T.free)}"><span class="cd-ctx-cell-hd"><i class="cd-swatch cd-swatch-free"></i><span class="cd-ctx-cell-lbl">${esc(T.freeShort)}</span></span><span class="cd-ctx-cell-val">${esc(ctx.legFree || "—")}</span></div>` +
        `</div>`;
    }
    return `<div class="cd-card cd-card-ctx ${tierCls}"><div class="cd-card-hd"><span class="cd-card-title-wrap"><span class="cd-card-title">${esc(T.context)}</span>${compactBadge}</span><span class="cd-ctx-nums">${winNums}${pctBadge}</span></div><div class="cd-stack"><span class="cd-seg-conv" style="transform:scaleX(${sx(totalPct > 0 ? Math.max(2, totalPct) : 0)})"></span><span class="cd-seg-instr" style="transform:scaleX(${sx(instrPct)})"></span></div>${gridHtml}</div>`;
  };

  const buildHtml = (info) => {
    const { res, model, live, nativeCtx, wsMeta, domTurns } = info;
    const rawD = res.state === "data" ? res.data : null;
    const d = rawD ? (nativeCtx ? { ...rawD, ...nativeCtx } : rawD) : null;
    const parts = [];

    parts.push(buildSessionCard(model, live, d, wsMeta, domTurns));
    const qSec = buildQuotaSection(info.quotaGroups, model);

    if (!d) {
      if (nativeCtx) {
        parts.push(buildContextCard(nativeCtx));
      } else if (Number.isFinite(info.officialCtxPct)) {
        parts.push(
          buildContextCard({
            ctxPct: info.officialCtxPct,
            ctxClass: info.officialCtxPct >= 90 ? "crit" : info.officialCtxPct >= 75 ? "warn" : "ok"
          })
        );
      }
      if (res.state === "raw") {
        res.groups.forEach((g, i) => {
          const body = g.rows.map(([l, v]) => (l ? row("sigma", locRawLabel(l), "", { sub: locSub(v) }) : `<div class="cd-empty">${esc(locSub(v))}</div>`)).join("");
          parts.push(section("raw" + i, g.title ? locRawLabel(g.title) : T.tokens, g.meta ? `<span>${esc(locSub(g.meta))}</span>` : "", body));
        });
        if (qSec) parts.push(section("quota", T.quota, qSec.meta, qSec.body, "cd-sec-quota-bottom"));
        parts.push(`<div class="cd-foot"><span>${esc(T.rawNote)}</span><button type="button" class="cd-lang-btn" data-cd-lang title="${esc(T.switchTitle)}">${esc(toggleBadge())}</button></div>`);
        return parts.join("");
      }
      if (!nativeCtx && !Number.isFinite(info.officialCtxPct)) {
        parts.push(`<div class="cd-empty">${esc(res.state === "waiting" ? T.waiting : T.empty)}</div>`);
      }
      if (qSec) parts.push(section("quota", T.quota, qSec.meta, qSec.body, "cd-sec-quota-bottom"));
      parts.push(`<div class="cd-foot"><span></span><button type="button" class="cd-lang-btn" data-cd-lang title="${esc(T.switchTitle)}">${esc(toggleBadge())}</button></div>`);
      return parts.join("");
    }

    const ctxCardHtml = buildContextCard(d);
    if (ctxCardHtml) parts.push(ctxCardHtml);

    let speedBody = "";
    if (d.tpsStream) speedBody += row("stream", T.stream, "", { valueHtml: `<b>${esc(d.tpsStream)}</b> tok/s` });
    if (d.tpsE2e) speedBody += row("e2e", T.e2e, "", { valueHtml: `<b>${esc(d.tpsE2e)}</b> tok/s` });
    if (d.ttft) speedBody += row("ttft", d.isWait ? T.wait : T.ttft, fmtSec(d.ttft));
    if (d.callDur) speedBody += row("duration", T.duration, fmtSec(d.callDur));

    let cacheBody = "";
    if (Number.isFinite(d.hitLast)) cacheBody += row("hit", T.hitLast, `${d.hitLast.toFixed(1)}%`, { bar: d.hitLast, tier: tierOf(d.hitLast) });
    if (d.cacheLast) cacheBody += row("cache", T.cacheRead, fmtTok(d.cacheLast), { title: d.cacheLast });
    if (d.newLast) cacheBody += row("plus", T.newIn, fmtTok(d.newLast), { title: d.newLast });
    if (Number.isFinite(d.hitSession)) cacheBody += row("hit", T.hitSession, `${d.hitSession.toFixed(1)}%`, { bar: d.hitSession, tier: tierOf(d.hitSession) });
    if (d.cacheSession) cacheBody += row("cache", T.cacheSession, fmtTok(d.cacheSession));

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

    const tiles = [];
    const speedHead = d.tpsStream || d.tpsE2e;
    if (speedBody) {
      const spVal = speedHead ? `${esc(Math.round(parseFloat(speedHead)))}<small>tok/s</small>` : "—";
      const spSub = d.ttft ? `TTFT ${fmtSec(d.ttft)}` : d.callDur ? fmtSec(d.callDur) : "";
      tiles.push(
        `<button type="button" class="cd-kpi-tile" data-cd-toggle="speed" data-cd-kpi="speed" aria-expanded="${collapsed.speed ? "false" : "true"}"><span class="cd-kpi-hd"><span class="cd-kpi-lbl">${esc(T.kpiSpeed)}</span><span class="cd-kpi-chev">${svg("chev", 10)}</span></span><span class="cd-kpi-val">${spVal}</span>${spSub ? `<span class="cd-kpi-sub">${esc(spSub)}</span>` : ""}</button>`
      );
    }
    if (cacheBody) {
      const hitNum = Number.isFinite(d.hitLast) ? d.hitLast : Number.isFinite(d.hitSession) ? d.hitSession : NaN;
      const hitCls = Number.isFinite(hitNum) ? ` cd-tier-txt-${tierOf(hitNum)}` : "";
      const caVal = Number.isFinite(hitNum) ? `${hitNum.toFixed(1)}%` : "—";
      const caSub = d.cacheLast ? fmtTok(d.cacheLast) : d.cacheSession ? fmtTok(d.cacheSession) : "";
      tiles.push(
        `<button type="button" class="cd-kpi-tile" data-cd-toggle="cache" data-cd-kpi="cache" aria-expanded="${collapsed.cache ? "false" : "true"}"><span class="cd-kpi-hd"><span class="cd-kpi-lbl">${esc(T.kpiCache)}</span><span class="cd-kpi-chev">${svg("chev", 10)}</span></span><span class="cd-kpi-val${hitCls}">${esc(caVal)}</span>${caSub ? `<span class="cd-kpi-sub">${esc(caSub)}</span>` : ""}</button>`
      );
    }
    if (tokBody) {
      const tkVal = d.outSession ? fmtTok(d.outSession) : d.outTurn ? fmtTok(d.outTurn) : d.outLast ? fmtTok(d.outLast) : "—";
      const tkSub = d.outLast ? `+${fmtTok(d.outLast)}` : d.inSession ? `In ${fmtTok(d.inSession)}` : "";
      tiles.push(
        `<button type="button" class="cd-kpi-tile" data-cd-toggle="tokens" data-cd-kpi="tokens" aria-expanded="${collapsed.tokens ? "false" : "true"}"><span class="cd-kpi-hd"><span class="cd-kpi-lbl">${esc(T.kpiTokens)}</span><span class="cd-kpi-chev">${svg("chev", 10)}</span></span><span class="cd-kpi-val">${esc(tkVal)}</span>${tkSub ? `<span class="cd-kpi-sub">${esc(tkSub)}</span>` : ""}</button>`
      );
    }

    if (tiles.length) {
      parts.push(`<div class="cd-kpi-grid">${tiles.join("")}</div>`);
      if (speedBody) parts.push(drawer("speed", T.speed, speedBody));
      if (cacheBody) parts.push(drawer("cache", T.cache, cacheBody));
      if (tokBody) parts.push(drawer("tokens", T.tokens, tokBody));
    }

    if (qSec) parts.push(section("quota", T.quota, qSec.meta, qSec.body, "cd-sec-quota-bottom"));

    const time = new Date(res.at).toLocaleTimeString(lang === "en" ? "en-US" : lang, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: lang === "en" });
    const genText = d.gen ? ` · ${T.gen.replace("{n}", d.gen)}` : "";
    parts.push(`<div class="cd-foot"><span>${esc(T.updated)} ${esc(time)}${esc(genText)}</span><button type="button" class="cd-lang-btn" data-cd-lang title="${esc(T.switchTitle)}">${esc(toggleBadge())}</button></div>`);
    return parts.join("");
  };

  const rails = new Map();
  const onRailClick = (event) => {
    const langBtn = event.target.closest && event.target.closest("[data-cd-lang]");
    if (langBtn) {
      lang = nextToggleLocale();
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
    if (key.startsWith("qfam_")) {
      collapsed[key] = collapsed[key] === false ? true : false;
      try {
        localStorage.setItem(LS_COLLAPSED, JSON.stringify(collapsed));
      } catch {}
      for (const [host, state] of rails) {
        state.key = "";
        if (open && !state.narrow && !state.overviewOpen) renderRail(host, state);
      }
      return;
    }
    collapsed[key] = !collapsed[key];
    try {
      localStorage.setItem(LS_COLLAPSED, JSON.stringify(collapsed));
    } catch {}
    document.querySelectorAll(`.cd-rail [data-cd-sec="${key}"]`).forEach((sec) => {
      if (collapsed[key]) sec.setAttribute("data-collapsed", "");
      else sec.removeAttribute("data-collapsed");
    });
    document.querySelectorAll(`.cd-rail [data-cd-kpi="${key}"]`).forEach((tile) => {
      tile.setAttribute("aria-expanded", collapsed[key] ? "false" : "true");
    });
  };

  const resizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const state = rails.get(entry.target);
      if (!state) continue;
      const narrow = entry.contentRect.width < RAIL_W + MIN_CHAT_W;
      if (narrow !== state.narrow) {
        state.narrow = narrow;
        if (narrow) {
          state.rail.setAttribute("data-cd-narrow", "");
          entry.target.removeAttribute("data-cd-rail-host");
        } else {
          state.rail.removeAttribute("data-cd-narrow");
          entry.target.setAttribute("data-cd-rail-host", "");
        }
      }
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

  const renderRail = (host, state) => {
    if (window.__cdPatchGen && _bus.gen && window.__cdPatchGen !== _bus.gen) {
      state.rail.remove();
      return;
    }
    purgeStaleRails(host, state.rail);
    if (state.rail.parentElement !== host) host.appendChild(state.rail);
    const view = host.querySelector('[data-testid="conversation-view"]');
    const cid = view ? (view.getAttribute("data-cascade-id") || "").toLowerCase() : "";
    const res = cid ? getParsed(cid) : { state: "empty" };
    const nativeCtx = extractNativeContextSummary(host);
    const wsMeta = cid ? extractNativeWorkspaceMeta(cid) : null;
    const domTurns = view && (!res.data || !res.data.calls) ? view.querySelectorAll('[data-testid="user-message"], [data-testid="user-input-step"]').length : 0;
    const modelBtn = host.querySelector('[data-testid="model-selector-trigger"]');
    const model = modelBtn ? modelBtn.getAttribute("data-model-label") || modelBtn.textContent.trim() : "";
    const sidebarRow = cid ? document.querySelector(`[data-testid="conversation-row-sidebar"][data-cascade-id="${cid}"]`) : null;
    const live = !!(
      host.querySelector('[data-testid="input-cancel-button"], [data-testid="agent-loading"], [data-testid="ephemeral-tool-status"], .animate-shimmer-text') ||
      (sidebarRow && sidebarRow.querySelector('[data-testid="status-loading-spinner"]'))
    );
    const ctxPct = nativeCtx ? nativeCtx.ctxPct : res.state === "data" ? NaN : officialCtxPct(host);
    const quotaGroups = refreshQuotaIfNeeded(false);
    const resetMinBucket = Math.floor(Date.now() / 60000);
    const nativeSig = nativeCtx ? `${nativeCtx.ctxPct}:${nativeCtx.ctxUsed}:${nativeCtx.compacted ? 1 : 0}` : "";
    const wsSig = wsMeta ? `${wsMeta.workspace}:${wsMeta.branch}:${wsMeta.stepCount}:${wsMeta.bgTasks}:${wsMeta.subActive ? 1 : 0}` : "";
    const key = [cid, res.state, res.at || 0, model, live ? 1 : 0, ctxPct, nativeSig, wsSig, domTurns, lang, _quotaSig, resetMinBucket].join("|");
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
    const html = buildHtml({ res, model, live, officialCtxPct: ctxPct, nativeCtx, wsMeta, domTurns, quotaGroups });
    if (html !== state.html) {
      state.html = html;
      state.inner.innerHTML = html;
    }
  };

  const hasOverviewPanel = (host) => {
    const p = host.querySelector(":scope > .animate-overview-panel");
    return !!(p && p.offsetWidth > 0 && p.offsetHeight > 0);
  };
  const syncOverviewState = (host, state) => {
    const ov = hasOverviewPanel(host);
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

  const toggleRailOpen = (sourceBtn) => {
    if (open && anyOverviewOpen()) {
      dismissOverview(sourceBtn);
      kick();
      return;
    }
    open = !open;
    if (open && anyOverviewOpen()) dismissOverview(sourceBtn);
    try {
      localStorage.setItem(LS_OPEN, open ? "1" : "0");
    } catch {}
    syncOpenAttr();
    updateToolbarButtons();
    if (open) {
      refreshQuotaIfNeeded(true);
      for (const [host, state] of rails) {
        if (!state.narrow && !state.overviewOpen) {
          state.rail.setAttribute("data-cd-anim", "in");
          renderRail(host, state);
          window.setTimeout(() => state.rail.removeAttribute("data-cd-anim"), 220);
        }
      }
    }
  };
  const onRailShortcut = (event) => {
    if (event.defaultPrevented || event.isComposing || event.altKey) return;
    if (!(event.ctrlKey || event.metaKey) || !event.shiftKey) return;
    if ((event.key || "").toLowerCase() !== "u") return;
    if (document.querySelector('[role="dialog"]')) return;
    if (!rails.size) return;
    event.preventDefault();
    event.stopPropagation();
    toggleRailOpen();
  };
  window.addEventListener("keydown", onRailShortcut, true);

  const toolbarCircleHtml = (pct) => {
    const r = 6;
    const circ = 2 * Math.PI * r;
    const clamped = Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : 0;
    const visFrac = clamped > 0 ? Math.max(0.06, clamped / 100) : 0;
    const offset = (circ * (1 - visFrac)).toFixed(2);
    return `<span class="cd-rail-ring-wrap"><svg class="cd-rail-ring-svg" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle class="cd-rail-ring-trk" cx="8" cy="8" r="${r}"/><circle class="cd-rail-ring-arc" cx="8" cy="8" r="${r}" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset}"/></svg></span>`;
  };
  const readActiveCtxPct = (bar) => {
    const pane = (bar && bar.closest && bar.closest('[data-testid="overview-panel-host"]')) || document;
    const direct = officialCtxPct(pane);
    if (Number.isFinite(direct)) return direct;
    const nativeHit = extractNativeContextSummary(pane);
    if (nativeHit && Number.isFinite(nativeHit.ctxPct)) return nativeHit.ctxPct;
    const view = pane.querySelector('[data-testid="conversation-view"]');
    const cid = view ? (view.getAttribute("data-cascade-id") || "").toLowerCase() : "";
    if (cid) {
      if (!open) {
        const fastPct = readFoldedCtxPct(cid);
        if (Number.isFinite(fastPct)) return fastPct;
      }
      const parsed = getParsed(cid);
      if (parsed.state === "data" && Number.isFinite(parsed.data?.ctxPct)) return parsed.data.ctxPct;
    }
    return NaN;
  };
  const toolbarButtons = new Set();
  const updateToolbarButtons = () => {
    const active = open && !anyOverviewOpen();
    toolbarButtons.forEach((btn) => {
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.classList.toggle("cd-rail-btn-on", active);
      const bar = btn.closest && btn.closest('[data-testid="pane-titlebar-toolbar"]');
      const pct = readActiveCtxPct(bar);
      const tier = Number.isFinite(pct) ? (pct >= 90 ? "crit" : pct >= 75 ? "warn" : "ok") : "idle";
      if (btn.getAttribute("data-cd-ctx-tier") !== tier) btn.setAttribute("data-cd-ctx-tier", tier);
      const pctKey = Number.isFinite(pct) ? String(pct) : "na";
      if (btn.getAttribute("data-cd-ctx-pct") !== pctKey) {
        btn.setAttribute("data-cd-ctx-pct", pctKey);
        btn.innerHTML = toolbarCircleHtml(pct);
      }
      const tip = Number.isFinite(pct) ? `${T.context} ${pct}% · ${T.toggle}` : T.toggle;
      if (btn.getAttribute("aria-label") !== tip) {
        btn.setAttribute("aria-label", tip);
        btn.setAttribute("title", tip);
      }
    });
  };
  const ensureToolbarButtons = () => {
    document.querySelectorAll('[data-testid="pane-titlebar-toolbar"]').forEach((bar) => {
      const ref = bar.querySelector('[data-testid="toggle-overview-panel"]') || bar.querySelector("button:not(.cd-rail-btn)");
      const group = (ref && ref.parentElement) || bar.firstElementChild || bar;
      const existing = bar.querySelector(".cd-rail-btn");
      if (existing) {
        if (existing.parentElement !== group) {
          if (ref && ref.parentElement === group) group.insertBefore(existing, ref);
          else group.appendChild(existing);
        }
        return;
      }
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = (ref ? ref.className : "agy-button agy-button-icon-lg inline-flex items-center") + " cd-rail-btn";
      btn.setAttribute("aria-label", T.toggle);
      btn.setAttribute("title", T.toggle);
      btn.setAttribute("data-no-drag", "");
      btn.setAttribute("data-ag-no-i18n", "1");
      btn.innerHTML = toolbarCircleHtml(NaN);
      btn.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        toggleRailOpen(btn);
      });
      if (ref && ref.parentElement === group) group.insertBefore(btn, ref);
      else group.appendChild(btn);
      toolbarButtons.add(btn);
    });
    toolbarButtons.forEach((btn) => {
      if (!btn.isConnected) toolbarButtons.delete(btn);
    });
    updateToolbarButtons();
  };

  const tick = () => {
    if (document.hidden) return;
    try {
      ensureToolbarButtons();
      const hosts = document.querySelectorAll('[data-testid="overview-panel-host"]');
      const seen = new Set();
      let ovChanged = false;
      hosts.forEach((host) => {
        if (!host.querySelector('[data-testid="conversation-view"]')) return;
        seen.add(host);
        const state = rails.get(host) || mountRail(host);
        if (syncOverviewState(host, state)) ovChanged = true;
        if (open && !state.narrow && !state.overviewOpen) renderRail(host, state);
      });
      for (const [host, state] of rails) {
        if (!seen.has(host) || !host.isConnected) {
          resizeObserver.unobserve(host);
          host.removeAttribute("data-cd-rail-host");
          host.removeAttribute("data-cd-overview-open");
          state.rail.remove();
          rails.delete(host);
          ovChanged = true;
        }
      }
      if (ovChanged) updateToolbarButtons();
    } catch {}
  };

  let kickQueued = false;
  const kick = () => {
    if (kickQueued || document.hidden) return;
    kickQueued = true;
    requestAnimationFrame(() => {
      kickQueued = false;
      tick();
    });
  };
  const syncUiLang = () => {
    const nextLocale = readHostLocale();
    if (nextLocale === lastHostLocale) return;
    lastHostLocale = nextLocale;
    try {
      localStorage.removeItem(LS_LANG);
    } catch {}
    lang = DICT[nextLocale] ? nextLocale : "en";
    T = DICT[lang] || DICT.en;
    toolbarButtons.forEach((b) => {
      b.setAttribute("aria-label", T.toggle);
      b.setAttribute("title", T.toggle);
    });
    for (const [host, state] of rails) {
      state.rail.setAttribute("aria-label", T.toggle);
      state.key = "";
    }
    kick();
  };
  let renderOrig = null;
  const wrapRender = () => {
    const fn = window.__ag_render_metrics;
    if (typeof fn !== "function" || fn.__cdWrapped) return;
    renderOrig = fn;
    const wrapped = function () {
      const out = fn.apply(this, arguments);
      kick();
      return out;
    };
    wrapped.__cdWrapped = true;
    window.__ag_render_metrics = wrapped;
  };

  syncOpenAttr();
  tick();
  queueMicrotask(tick);
  wrapRender();
  _bus.railKick = kick;
  _bus.cascadeHandlers.push(kick);
  _bus.splitHandlers.push(kick);
  _bus.langHandlers.push(syncUiLang);
  _bus.visHandlers.push(tick);
  _bus.slowTicks.push(() => {
    wrapRender();
    tick();
  });

  onClean(() => {
    window.removeEventListener("keydown", onRailShortcut, true);
    if (renderOrig && window.__ag_render_metrics && window.__ag_render_metrics.__cdWrapped) window.__ag_render_metrics = renderOrig;
    resizeObserver.disconnect();
    for (const [host, state] of rails) {
      state.rail.remove();
      host.removeAttribute("data-cd-rail-host");
      host.removeAttribute("data-cd-overview-open");
    }
    rails.clear();
    parseCache.clear();
    fastPctCache.clear();
    toolbarButtons.forEach((btn) => btn.remove());
    toolbarButtons.clear();
    document.documentElement.removeAttribute("data-cd-rail");
  });
})();
