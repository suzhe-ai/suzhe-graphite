(function initUsageRail() {
  const LS_OPEN = "cd.rail.open.v2";
  const LS_COLLAPSED = "cd.rail.collapsed";
  const LS_LANG = "cd.rail.lang";
  const RAIL_W = 320;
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
      quota: "Usage", geminiModels: "Gemini Models", claudeGptModels: "Claude and GPT models",
      weeklyLimit: "Weekly limit", dailyLimit: "Daily limit", timedLimit: "{n}{u} limit",
      pctLeft: "{p}% left", resetsIn: "Resets in {t}", resetsSoon: "Resets in <1m",
      unitD: "d", unitH: "h", unitM: "m", unitS: "s", compactedBadge: "Compacted",
      planLimits: "Plan usage limits", seeAll: "See all", pctUsed: "{p}% used",
      fiveHourLimit: "5-hour limit", weeklyAll: "Weekly · all models", resetsAt: "Resets {t}",
      viewLimits: "View usage limits", noQuotaData: "Usage limits will appear once synced."
    },
    "zh-CN": {
      session: "会话", model: "模型", status: "状态", live: "生成中", idle: "空闲", turns: "轮次 / 调用",
      context: "上下文", instr: "指令与工具", conv: "对话内容", free: "剩余可用", window: "窗口占用",
      speed: "输出速度", stream: "流式速度", e2e: "端到端速度", ttft: "首字延迟", wait: "等待耗时", duration: "本次耗时",
      cache: "缓存", hitLast: "本次命中", cacheRead: "缓存读取", newIn: "新增输入", hitSession: "会话命中", cacheSession: "会话缓存读取",
      tokens: "Token 用量", inputLast: "本次输入", outLast: "本次输出", outTurn: "本轮输出", inSession: "会话新增输入", outSession: "会话总输出", subagents: "子 Agent",
      think: "思考", resp: "正文", merged: "思考与正文合并计数", steps: "步", outUnit: "输出",
      empty: "当前会话暂无用量数据，发送消息后会自动显示。", waiting: "正在读取用量数据…",
      updated: "更新于", gen: "第 {n} 次调用", toggle: "用量与额度面板 (Ctrl+Shift+U)", switchTitle: "切换用量面板语言",
      rawNote: "原始数据模式（数据格式已变更）",
      usageKicker: "实时用量", kpiCtx: "上下文", kpiSpeed: "速度", kpiCache: "缓存",
      collapseAll: "全部折叠", expandAll: "全部展开",
      quota: "模型额度", geminiModels: "Gemini 模型", claudeGptModels: "Claude 与 GPT 模型",
      weeklyLimit: "每周限额", dailyLimit: "每日限额", timedLimit: "{n} {u}限额",
      pctLeft: "剩余 {p}%", resetsIn: "{t}后重置", resetsSoon: "即将重置 (<1分)",
      unitD: "天", unitH: "小时", unitM: "分", unitS: "秒", compactedBadge: "已压缩",
      planLimits: "套餐使用限额", seeAll: "查看全部", pctUsed: "已用 {p}%",
      fiveHourLimit: "5 小时限额", weeklyAll: "每周 · 全部模型", resetsAt: "{t} 重置",
      viewLimits: "查看使用限额", noQuotaData: "同步后将显示使用限额。"
    },
    "zh-TW": {
      session: "工作階段", model: "模型", status: "狀態", live: "產生中", idle: "閒置", turns: "輪次 / 呼叫",
      context: "內容視窗", instr: "指令與工具", conv: "對話內容", free: "剩餘可用", window: "視窗佔用",
      speed: "輸出速度", stream: "串流速度", e2e: "端對端速度", ttft: "首字延遲", wait: "等待耗時", duration: "本次耗時",
      cache: "快取", hitLast: "本次命中", cacheRead: "快取讀取", newIn: "新增輸入", hitSession: "工作階段命中", cacheSession: "工作階段快取讀取",
      tokens: "Token 用量", inputLast: "本次輸入", outLast: "本次輸出", outTurn: "本輪輸出", inSession: "工作階段新增輸入", outSession: "工作階段總輸出", subagents: "子 Agent",
      think: "思考", resp: "本文", merged: "思考與本文合併計數", steps: "步", outUnit: "輸出",
      empty: "目前對話尚無用量資料，傳送訊息後將自動顯示。", waiting: "正在讀取用量資料…",
      updated: "更新於", gen: "第 {n} 次呼叫", toggle: "用量與額度面板 (Ctrl+Shift+U)", switchTitle: "切換用量面板語言",
      rawNote: "原始資料模式（資料格式已變更）",
      usageKicker: "即時用量", kpiCtx: "內容視窗", kpiSpeed: "速度", kpiCache: "快取",
      collapseAll: "全部摺疊", expandAll: "全部展開",
      quota: "模型額度", geminiModels: "Gemini 模型", claudeGptModels: "Claude 與 GPT 模型",
      weeklyLimit: "每週限額", dailyLimit: "每日限額", timedLimit: "{n} {u}限額",
      pctLeft: "剩餘 {p}%", resetsIn: "{t}後重置", resetsSoon: "即將重置 (<1分)",
      unitD: "天", unitH: "小時", unitM: "分", unitS: "秒", compactedBadge: "已壓縮",
      planLimits: "方案使用限額", seeAll: "查看全部", pctUsed: "已用 {p}%",
      fiveHourLimit: "5 小時限額", weeklyAll: "每週 · 全部模型", resetsAt: "{t} 重置",
      viewLimits: "查看使用限額", noQuotaData: "同步後將顯示使用限額。"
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
      quota: "利用枠", geminiModels: "Gemini モデル", claudeGptModels: "Claude & GPT モデル",
      weeklyLimit: "週間上限", dailyLimit: "日間上限", timedLimit: "{n}{u} 上限",
      pctLeft: "残り {p}%", resetsIn: "あと {t} でリセット", resetsSoon: "まもなくリセット",
      unitD: "日", unitH: "時間", unitM: "分", unitS: "秒", compactedBadge: "圧縮済",
      planLimits: "プラン利用枠", seeAll: "すべて表示", pctUsed: "{p}% 使用",
      fiveHourLimit: "5 時間上限", weeklyAll: "週間 · 全モデル", resetsAt: "{t} リセット",
      viewLimits: "利用枠を表示", noQuotaData: "同期後に利用枠が表示されます。"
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
      quota: "모델 한도", geminiModels: "Gemini 모델", claudeGptModels: "Claude 및 GPT 모델",
      weeklyLimit: "주간 한도", dailyLimit: "일간 한도", timedLimit: "{n}{u} 한도",
      pctLeft: "{p}% 남음", resetsIn: "{t} 후 초기화", resetsSoon: "곧 초기화 (<1분)",
      unitD: "일", unitH: "시간", unitM: "분", unitS: "초", compactedBadge: "압축됨",
      planLimits: "요금제 사용 한도", seeAll: "모두 보기", pctUsed: "{p}% 사용",
      fiveHourLimit: "5시간 한도", weeklyAll: "주간 · 전체 모델", resetsAt: "{t} 초기화",
      viewLimits: "사용 한도 보기", noQuotaData: "동기화 후 사용 한도가 표시됩니다."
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
    chev: '<path d="m9 6 6 6-6 6"/>',
    fold: '<path d="m7 20 5-5 5 5"/><path d="m7 4 5 5 5-5"/>',
    unfold: '<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>',
    panel: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>'
  };
  const svg = (name, size = 16) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;
  const esc = (v) =>
    String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  const toNum = (s) => {
    if (s == null) return NaN;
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
    if (n >= 1e3) return (n / 1e3).toFixed(1) + "k";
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
  const subscribeNativeProvider = (prov) => {
    if (!prov || subscribedProviders.has(prov)) return;
    subscribedProviders.add(prov);
    if (typeof prov.onDidChange === "function") {
      try {
        const sub = prov.onDidChange(() => kick());
        if (typeof sub === "function") providerDisposers.push(sub);
        else if (sub && typeof sub.dispose === "function") providerDisposers.push(() => sub.dispose());
      } catch {}
    }
  };
  const resolveAgentStateProvider = (scope, cid) => {
    const normCid = cid ? String(cid).trim().toLowerCase() : "";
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
  let _hostStoreUnsub = null;
  let _hostQuotaFn = null;
  let _localQuotaGroups = null;
  let _localQuotaAt = 0;
  let _lastQueriesRef = null;
  let _lastStoreQuotaAt = 0;
  let _quotaInFlight = false;
  let _quotaSig = "";

  const readStoreQuotaEntry = (store) => {
    if (!store || typeof store.getState !== "function") return null;
    try {
      const queries = store.getState()?.modelQuotaApi?.queries;
      if (!queries || typeof queries !== "object") return null;
      let best = null;
      let bestAt = 0;
      const entries = Object.values(queries);
      for (let i = 0; i < entries.length; i++) {
        const q = entries[i];
        if (!q || q.data?.readFailed || !Array.isArray(q.data?.groups) || !q.data.groups.length) continue;
        const at = Number(q.fulfilledTimeStamp) || 0;
        if (at > bestAt || (!best && at === 0)) {
          best = q.data.groups;
          bestAt = at;
        }
      }
      return best ? { groups: best, at: bestAt } : null;
    } catch {
      return null;
    }
  };

  let _lastUserStatusRef = null;
  const subscribeHostStore = (store) => {
    if (!store || _hostStoreUnsub || typeof store.subscribe !== "function") return;
    try {
      const initSt = store.getState();
      _lastQueriesRef = initSt?.modelQuotaApi?.queries || null;
      _lastUserStatusRef = initSt?.userStatus || null;
      _hostStoreUnsub = store.subscribe(() => {
        let st = null;
        try {
          st = store.getState();
        } catch {
          return;
        }
        const nextUser = st?.userStatus || null;
        if (nextUser && nextUser !== _lastUserStatusRef) {
          _lastUserStatusRef = nextUser;
          kick();
        }
        const queries = st?.modelQuotaApi?.queries || null;
        if (!queries || queries === _lastQueriesRef) return;
        _lastQueriesRef = queries;
        const entry = readStoreQuotaEntry(store);
        if (!entry || entry.at <= 0 || entry.at <= _localQuotaAt || entry.at <= _lastStoreQuotaAt) return;
        _lastStoreQuotaAt = entry.at;
        _localQuotaGroups = entry.groups;
        _localQuotaAt = entry.at;
        const nextSig = computeQuotaSig(entry.groups);
        if (nextSig && nextSig !== _quotaSig) {
          _quotaSig = nextSig;
          kick();
        }
      });
    } catch {}
  };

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
          subscribeHostStore(_hostStore);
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

  const computeQuotaSig = (groups) => {
    if (!Array.isArray(groups) || !groups.length) return "";
    return groups
      .map((g) => {
        const bs = (g.buckets || [])
          .map((b) => {
            const frac = b.remaining && b.remaining.case === "remainingFraction" ? Number(b.remaining.value || 0).toFixed(3) : "na";
            const resetMin =
              b.resetTime && b.resetTime.seconds != null && Number.isFinite(Number(b.resetTime.seconds))
                ? String(Math.floor(Number(b.resetTime.seconds) / 60))
                : "";
            return `${b.bucketId || b.window || ""}:${frac}:${b.disabled ? 1 : 0}:${resetMin}`;
          })
          .join(",");
        return `${g.displayName || ""}[${bs}]`;
      })
      .join(";");
  };

  let sbUsageBtn = null;
  let sbUsagePop = null;
  let sbUsagePopOpen = false;
  let sbUsagePopSig = "";
  let sbAccSig = "";

  const normalizePlanLabel = (u) => {
    if (!u || typeof u !== "object") return "";
    const tierName = String(u.userTier?.name || "").trim();
    const tierId = String(u.userTier?.id || "").trim().toLowerCase();
    const planInfo = u.planStatus?.planInfo;
    const rawPlan = String(planInfo?.planName || "").trim();
    const g1 = String(u.g1Tier || "").trim();
    const combined = `${tierName} ${tierId} ${g1}`.toLowerCase();
    if (combined.includes("ultra")) return "Ultra";
    if (planInfo?.isEnterprise || combined.includes("enterprise")) return "Enterprise";
    if (planInfo?.isTeams || combined.includes("team")) return "Team";
    if (combined.includes("pro") || rawPlan.toLowerCase() === "pro" || u.pro === true) return "Pro";
    if (combined.includes("free") || combined.includes("standard") || rawPlan.toLowerCase() === "free") return "Free";
    const cleaned = (tierName || rawPlan || g1)
      .replace(/^(?:google\s+ai|antigravity|gemini)\s+/i, "")
      .replace(/\s+tier$/i, "")
      .trim();
    return cleaned.slice(0, 18);
  };

  const readHostAccountInfo = () => {
    if (window.__cdMockAccount && typeof window.__cdMockAccount === "object") {
      const m = window.__cdMockAccount;
      const mName = String(m.name || "").trim();
      const mPlan = String(m.plan || "").trim();
      if (!mName && !mPlan) return null;
      const mInitial = mName ? Array.from(mName)[0].toUpperCase() : "A";
      return { name: mName, plan: mPlan, photo: String(m.photo || "").trim(), initial: mInitial };
    }
    ensureHostBridges();
    if (!_hostStore || typeof _hostStore.getState !== "function") return null;
    let u = null;
    try {
      u = _hostStore.getState()?.userStatus || null;
    } catch {
      return null;
    }
    if (!u || typeof u !== "object") return null;
    let name = String(u.name || "").trim();
    if (!name && u.email) {
      const em = String(u.email).trim();
      const at = em.indexOf("@");
      name = at > 0 ? em.slice(0, at) : em;
    }
    const plan = normalizePlanLabel(u);
    if (!name && !plan) return null;
    const rawPhoto = String(u.profilePictureUrl || "").trim();
    const photo = /^(?:data:image\/|https?:\/\/)/i.test(rawPhoto) ? rawPhoto : "";
    const chars = Array.from(name || plan);
    const initial = chars.length ? chars[0].toUpperCase() : "A";
    return { name: name || plan, plan: name ? plan : "", photo, initial };
  };

  const ensureSidebarAccountFooter = (settingsBtn) => {
    if (!settingsBtn) return;
    const acc = readHostAccountInfo();
    if (!acc) {
      const oldUi = settingsBtn.querySelector('[data-cd-sb-acc-ui="1"]');
      if (oldUi) oldUi.remove();
      if (settingsBtn.hasAttribute("data-cd-sb-acc")) settingsBtn.removeAttribute("data-cd-sb-acc");
      sbAccSig = "";
      return;
    }
    const sig = `${acc.name}\x00${acc.plan}\x00${acc.initial}\x00${acc.photo ? acc.photo.length : 0}`;
    let wrap = settingsBtn.querySelector('[data-cd-sb-acc-ui="1"]');
    if (settingsBtn.getAttribute("data-cd-sb-acc") !== "1") settingsBtn.setAttribute("data-cd-sb-acc", "1");
    if (wrap && sbAccSig === sig) return;
    sbAccSig = sig;
    if (!wrap) {
      wrap = document.createElement("span");
      wrap.className = "cd-sb-acc-wrap";
      wrap.setAttribute("data-cd-sb-acc-ui", "1");
      wrap.setAttribute("data-ag-plugin-ui", "1");
      wrap.setAttribute("data-ag-no-i18n", "1");
      settingsBtn.appendChild(wrap);
    }
    const avHtml = acc.photo
      ? `<span class="cd-sb-acc-av" data-has-img="1"><img class="cd-sb-acc-img" src="${esc(acc.photo)}" alt="" draggable="false"></span>`
      : `<span class="cd-sb-acc-av"><span class="cd-sb-acc-init">${esc(acc.initial)}</span></span>`;
    const planHtml = acc.plan
      ? `<span class="cd-sb-acc-dot" aria-hidden="true">·</span><span class="cd-sb-acc-plan">${esc(acc.plan)}</span>`
      : "";
    wrap.innerHTML = `${avHtml}<span class="cd-sb-acc-words"><span class="cd-sb-acc-name">${esc(acc.name)}</span>${planHtml}</span><svg class="cd-sb-acc-caret" width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const imgEl = wrap.querySelector(".cd-sb-acc-img");
    if (imgEl) {
      imgEl.addEventListener(
        "error",
        () => {
          const av = imgEl.parentElement;
          if (!av) return;
          av.removeAttribute("data-has-img");
          av.innerHTML = `<span class="cd-sb-acc-init">${esc(acc.initial)}</span>`;
        },
        { once: true }
      );
    }
    const ariaTxt = acc.plan ? `${acc.name} · ${acc.plan}` : acc.name;
    if (settingsBtn.getAttribute("aria-label") !== ariaTxt) settingsBtn.setAttribute("aria-label", ariaTxt);
  };
  const refreshQuotaIfNeeded = (force) => {
    if (Array.isArray(window.__cdMockQuotaGroups)) {
      _localQuotaGroups = window.__cdMockQuotaGroups;
      _quotaSig = computeQuotaSig(_localQuotaGroups);
      return _localQuotaGroups;
    }
    ensureHostBridges();
    const storeEntry = readStoreQuotaEntry(_hostStore);
    if (storeEntry && ((storeEntry.at > 0 && storeEntry.at > _localQuotaAt) || !_localQuotaGroups)) {
      _localQuotaGroups = storeEntry.groups;
      if (storeEntry.at > _localQuotaAt) _localQuotaAt = storeEntry.at;
      if (storeEntry.at > _lastStoreQuotaAt) _lastStoreQuotaAt = storeEntry.at;
      _quotaSig = computeQuotaSig(_localQuotaGroups);
    }
    const now = Date.now();
    const stale = !_localQuotaGroups || now - _localQuotaAt > (force ? 4000 : 45000);
    if ((open || sbUsagePopOpen || !_localQuotaGroups) && stale && !_quotaInFlight && _hostQuotaFn) {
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

  const fmtQuotaBucketTitle = (bucket, singleGroup) => {
    const w = String(bucket.window || "").trim().toLowerCase();
    if (w === "5h") return T.fiveHourLimit;
    if (w === "weekly") return singleGroup ? T.weeklyAll : T.weeklyLimit;
    if (w === "daily") return T.dailyLimit;
    const m = w.match(/^(\d+)([smhd])$/);
    if (m) {
      const uMap = { s: T.unitS, m: T.unitM, h: T.unitH, d: T.unitD };
      return T.timedLimit.replace("{n}", m[1]).replace("{u}", uMap[m[2]] || m[2]);
    }
    return bucket.displayName || w || "—";
  };

  const fmtQuotaResetClock = (bucket) => {
    if (bucket.disabled || !bucket.resetTime || bucket.resetTime.seconds == null) return "";
    const targetMs = Number(bucket.resetTime.seconds) * 1000;
    if (!Number.isFinite(targetMs)) return "";
    if (targetMs - Date.now() <= 60000) return T.resetsSoon;
    try {
      const d = new Date(targetMs);
      const loc = lang === "en" ? "en-US" : lang;
      const dayPart = d.toLocaleDateString(loc, { weekday: "short" });
      const timePart = d.toLocaleTimeString(loc, {
        hour: "numeric",
        minute: "2-digit",
        hour12: lang === "en"
      });
      return T.resetsAt.replace("{t}", `${dayPart} ${timePart}`);
    } catch {
      return fmtQuotaReset(bucket);
    }
  };

  const collectQuotaBuckets = (groups, modelLabel) => {
    if (!Array.isArray(groups) || !groups.length) return { valid: [], peakUsed: null, peakTier: "accent" };
    const valid = groups.filter((g) => Array.isArray(g.buckets) && g.buckets.length > 0);
    if (!valid.length) return { valid: [], peakUsed: null, peakTier: "accent" };
    const isGemModel = /gemini/i.test(modelLabel || "");
    let peakUsed = null;
    valid.forEach((grp) => {
      const grpIsGem = /gemini/i.test(grp.displayName || "");
      (grp.buckets || []).forEach((b) => {
        if (b.disabled) return;
        const hasFrac = b.remaining && b.remaining.case === "remainingFraction" && Number.isFinite(Number(b.remaining.value));
        if (!hasFrac) return;
        const frac = Math.max(0, Math.min(1, Number(b.remaining.value)));
        const used = Math.round((1 - frac) * 100);
        if (peakUsed == null || (grpIsGem === isGemModel && used > peakUsed)) {
          peakUsed = used;
        }
      });
    });
    const peakTier = peakUsed == null ? "accent" : peakUsed >= 90 ? "bad" : peakUsed >= 75 ? "warn" : "accent";
    return { valid, peakUsed, peakTier };
  };

  const buildQuotaSection = (groups, modelLabel) => {
    const { valid, peakUsed, peakTier } = collectQuotaBuckets(groups, modelLabel);
    if (!valid.length) return null;
    const singleGroup = valid.length === 1;
    let body = "";
    valid.forEach((grp) => {
      const grpName = fmtQuotaGroupTitle(grp.displayName);
      if (grpName) body += `<div class="cd-q-grp">${esc(grpName)}</div>`;
      const sorted = [...(grp.buckets || [])].sort((a, b) => {
        const aw = String(a.window || "").toLowerCase();
        const bw = String(b.window || "").toLowerCase();
        if (aw === "5h" && bw !== "5h") return -1;
        if (bw === "5h" && aw !== "5h") return 1;
        return 0;
      });
      sorted.forEach((b) => {
        const hasFrac = b.remaining && b.remaining.case === "remainingFraction" && Number.isFinite(Number(b.remaining.value));
        const frac = hasFrac ? Math.max(0, Math.min(1, Number(b.remaining.value))) : null;
        const usedPct = frac == null ? null : Math.round((1 - frac) * 100);
        const disabled = !!b.disabled;
        const title = fmtQuotaBucketTitle(b, singleGroup);
        const resetTxt = fmtQuotaResetClock(b);
        const pctCompact = usedPct == null ? "—" : `${usedPct}%`;
        const pctFull = usedPct == null ? "—" : T.pctUsed.replace("{p}", String(usedPct));
        const tip = resetTxt ? `${pctFull} · ${resetTxt}` : pctFull;
        const tier = disabled ? "dis" : usedPct == null ? "accent" : usedPct >= 90 ? "bad" : usedPct >= 75 ? "warn" : "accent";
        const barPct = disabled ? 0 : usedPct == null ? 0 : usedPct > 0 ? Math.max(2, usedPct) : 0;
        const valCls = disabled
          ? "cd-q-pct cd-q-dis"
          : tier === "bad"
            ? "cd-q-pct cd-q-bad"
            : tier === "warn"
              ? "cd-q-pct cd-q-warn"
              : "cd-q-pct";
        const barHtml = frac == null ? "" : `<div class="cd-q-bar cd-q-bar-${tier}"><i style="transform:scaleX(${sx(barPct)})"></i></div>`;
        body += `<div class="cd-q-row${disabled ? " cd-q-row-dis" : ""}" title="${esc(tip)}"><div class="cd-q-main"><span class="cd-q-lbl">${esc(title)}</span><span class="cd-q-right">${resetTxt ? `<span class="cd-q-rst">${esc(resetTxt)}</span>` : ""}<span class="${valCls}">${esc(pctCompact)}</span></span></div>${barHtml}</div>`;
      });
    });
    const hTxtCls = peakTier === "accent" ? "cd-q-hd-pct" : `cd-q-hd-pct cd-tier-txt-${peakTier}`;
    const meta =
      peakUsed == null
        ? ""
        : `<span class="${hTxtCls}">${peakUsed}%</span><span class="cd-minibar cd-tier-${peakTier}"><i style="transform:scaleX(${sx(peakUsed > 0 ? Math.max(4, peakUsed) : 0)})"></i></span>`;
    return { meta, body };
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

  const shortModel = (label) => (label || "").replace(/^Claude\s+/i, "").replace(/^Gemini\s+/i, "Gemini ").trim() || "—";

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
        parts.push(`<div class="cd-foot"><span>${esc(T.rawNote)}</span><button type="button" class="cd-lang-btn" data-cd-lang title="${esc(T.switchTitle)}">${esc(toggleBadge())}</button></div>`);
        return parts.join("");
      }
      parts.push(`<div class="cd-empty">${esc(res.state === "waiting" ? T.waiting : T.empty)}</div>`);
      if (qSec) addSec("quota", T.quota, qSec.meta, qSec.body, "cd-sec-quota-bottom");
      parts.push(`<div class="cd-foot"><span></span><button type="button" class="cd-lang-btn" data-cd-lang title="${esc(T.switchTitle)}">${esc(toggleBadge())}</button></div>`);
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

  const toolbarCircleOffset = (pct) => {
    const r = 6;
    const circ = 2 * Math.PI * r;
    const clamped = Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : 0;
    const visFrac = clamped > 0 ? Math.max(0.06, clamped / 100) : 0;
    return (circ * (1 - visFrac)).toFixed(2);
  };
  const toolbarCircleHtml = (pct) => {
    const r = 6;
    const circ = (2 * Math.PI * r).toFixed(2);
    const offset = toolbarCircleOffset(pct);
    return `<span class="cd-rail-ring-wrap"><svg class="cd-rail-ring-svg" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle class="cd-rail-ring-trk" cx="8" cy="8" r="${r}"/><circle class="cd-rail-ring-arc" cx="8" cy="8" r="${r}" stroke-dasharray="${circ}" stroke-dashoffset="${offset}"/></svg></span>`;
  };
  const readActiveCtxPct = (bar) => {
    const pane = (bar && bar.closest && bar.closest('[data-testid="overview-panel-host"]')) || document;
    const view = pane.querySelector('[data-testid="conversation-view"]');
    const cid = view ? (view.getAttribute("data-cascade-id") || "").toLowerCase() : "";
    if (cid) {
      if (!open) {
        const fastPct = readFoldedCtxPct(cid, pane);
        if (Number.isFinite(fastPct)) return fastPct;
      }
      const parsed = getParsed(cid, pane);
      if (parsed.state === "data" && Number.isFinite(parsed.data?.ctxPct)) return parsed.data.ctxPct;
    }
    const direct = officialCtxPct(pane);
    if (Number.isFinite(direct)) return direct;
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
        const arc = btn.querySelector(".cd-rail-ring-arc");
        if (arc) arc.setAttribute("stroke-dashoffset", toolbarCircleOffset(pct));
        else btn.innerHTML = toolbarCircleHtml(pct);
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

  const SB_RING_CIRC = 2 * Math.PI * 6;
  const sbRingOffset = (usedPct) => {
    const p = Number.isFinite(usedPct) ? Math.max(0, Math.min(100, usedPct)) : 0;
    return (SB_RING_CIRC * (1 - p / 100)).toFixed(2);
  };
  const closeSidebarQuotaPopover = () => {
    sbUsagePopOpen = false;
    sbUsagePopSig = "";
    if (sbUsageBtn) sbUsageBtn.setAttribute("aria-expanded", "false");
    if (sbUsagePop) {
      sbUsagePop.remove();
      sbUsagePop = null;
    }
    document.removeEventListener("pointerdown", onSbPopOutside, true);
    window.removeEventListener("keydown", onSbPopKey, true);
  };
  function onSbPopOutside(ev) {
    const t = ev && ev.target;
    if (!t) return;
    if (sbUsagePop && sbUsagePop.contains(t)) return;
    if (sbUsageBtn && sbUsageBtn.contains(t)) return;
    closeSidebarQuotaPopover();
  }
  function onSbPopKey(ev) {
    if (ev && ev.key === "Escape") closeSidebarQuotaPopover();
  }
  const renderSidebarQuotaPopover = () => {
    if (!sbUsagePopOpen || !sbUsageBtn || !sbUsageBtn.isConnected) return;
    const modelEl = document.querySelector('[data-testid="model-selector-trigger"]');
    const modelLabel = modelEl ? (modelEl.textContent || "").trim() : "";
    const groups = refreshQuotaIfNeeded(false);
    const { valid } = collectQuotaBuckets(groups, modelLabel);
    const accInfo = readHostAccountInfo();
    const popPlan = accInfo && accInfo.plan ? accInfo.plan : "";
    const sig = `${lang}|${popPlan}|${_quotaSig}|${valid.length}`;
    if (!sbUsagePop || !sbUsagePop.isConnected) {
      sbUsagePop = document.createElement("div");
      sbUsagePop.className = "cd-sb-usage-pop";
      sbUsagePop.setAttribute("data-cd-sb-usage-pop", "1");
      sbUsagePop.setAttribute("data-ag-no-i18n", "1");
      sbUsagePop.setAttribute("role", "dialog");
      sbUsagePop.setAttribute("aria-label", T.planLimits);
      document.body.appendChild(sbUsagePop);
      sbUsagePopSig = "";
    }
    const r = sbUsageBtn.getBoundingClientRect();
    const sb = sbUsageBtn.closest(".bg-sidebar");
    const sbRect = sb ? sb.getBoundingClientRect() : r;
    sbUsagePop.style.left = `${Math.max(10, Math.round(sbRect.left + 10))}px`;
    sbUsagePop.style.bottom = `${Math.max(46, Math.round(window.innerHeight - r.top + 8))}px`;
    if (sbUsagePopSig === sig) return;
    sbUsagePopSig = sig;
    let rowsHtml = "";
    if (!valid.length) {
      rowsHtml = `<div class="cd-sb-pop-empty">${esc(T.noQuotaData)}</div>`;
    } else {
      const singleGroup = valid.length === 1;
      valid.forEach((grp) => {
        const grpName = fmtQuotaGroupTitle(grp.displayName);
        if (!singleGroup && grpName) rowsHtml += `<div class="cd-sb-pop-grp">${esc(grpName)}</div>`;
        const sorted = [...(grp.buckets || [])].sort((a, b) => {
          const aw = String(a.window || "").toLowerCase();
          const bw = String(b.window || "").toLowerCase();
          if (aw === "5h" && bw !== "5h") return -1;
          if (bw === "5h" && aw !== "5h") return 1;
          return 0;
        });
        sorted.forEach((b) => {
          const hasFrac = b.remaining && b.remaining.case === "remainingFraction" && Number.isFinite(Number(b.remaining.value));
          const frac = hasFrac ? Math.max(0, Math.min(1, Number(b.remaining.value))) : null;
          const usedPct = frac == null ? null : Math.round((1 - frac) * 100);
          const disabled = !!b.disabled;
          const title = fmtQuotaBucketTitle(b, singleGroup);
          const resetTxt = fmtQuotaResetClock(b);
          const pctTxt = usedPct == null ? "—" : `${usedPct}%`;
          const tier = disabled ? "dis" : usedPct == null ? "accent" : usedPct >= 90 ? "bad" : usedPct >= 75 ? "warn" : "accent";
          const pctCls = tier === "bad" ? "cd-sb-pop-pct cd-q-bad" : tier === "warn" ? "cd-sb-pop-pct cd-q-warn" : "cd-sb-pop-pct";
          const barPct = disabled || usedPct == null ? 0 : usedPct > 0 ? Math.max(2, usedPct) : 0;
          rowsHtml += `<div class="cd-sb-pop-row"><div class="cd-sb-pop-meta"><span class="cd-sb-pop-lbl">${esc(title)}</span><span class="cd-sb-pop-rhs">${resetTxt ? `<span class="cd-sb-pop-rst">${esc(resetTxt)}</span>` : ""}<span class="${pctCls}">${esc(pctTxt)}</span></span></div><div class="cd-sb-pop-bar cd-q-bar-${tier}"><i style="transform:scaleX(${sx(barPct)})"></i></div></div>`;
        });
      });
    }
    const popTitleHtml = popPlan ? `${esc(T.planLimits)} · ${esc(popPlan)}` : esc(T.planLimits);
    sbUsagePop.innerHTML = `<div class="cd-sb-pop-hd"><span class="cd-sb-pop-title">${popTitleHtml}</span><button type="button" class="cd-sb-pop-all" data-cd-sb-see-all="1"><span>${esc(T.seeAll)}</span><span aria-hidden="true">→</span></button></div><div class="cd-sb-pop-bd">${rowsHtml}</div>`;
    const seeAllBtn = sbUsagePop.querySelector('[data-cd-sb-see-all="1"]');
    if (seeAllBtn) {
      seeAllBtn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        closeSidebarQuotaPopover();
        if (!open || anyOverviewOpen()) toggleRailOpen();
      });
    }
  };
  const ensureSidebarQuotaRing = () => {
    const settingsBtn = document.querySelector('[data-cd-sb-foot="1"] [data-testid="settings-button"], .bg-sidebar [data-testid="settings-button"]');
    const rowHost = settingsBtn && settingsBtn.parentElement;
    if (!rowHost) return;
    ensureSidebarAccountFooter(settingsBtn);
    if (!sbUsageBtn || !sbUsageBtn.isConnected || sbUsageBtn.parentElement !== rowHost) {
      const existing = rowHost.querySelector('[data-cd-sb-usage-btn="1"]');
      if (existing) {
        sbUsageBtn = existing;
      } else {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "cd-sb-usage-btn";
        btn.setAttribute("data-cd-sb-usage-btn", "1");
        btn.setAttribute("data-ag-no-i18n", "1");
        btn.setAttribute("aria-expanded", "false");
        btn.setAttribute("aria-label", T.viewLimits);
        btn.setAttribute("title", T.viewLimits);
        btn.innerHTML = `<svg class="cd-sb-usage-svg" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><circle class="cd-sb-usage-trk" cx="7" cy="7" r="6"/><circle class="cd-sb-usage-arc" cx="7" cy="7" r="6" stroke-dasharray="${SB_RING_CIRC.toFixed(2)}" stroke-dashoffset="${SB_RING_CIRC.toFixed(2)}"/></svg>`;
        btn.addEventListener("pointerenter", () => refreshQuotaIfNeeded(false), { passive: true });
        btn.addEventListener("click", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if (sbUsagePopOpen) {
            closeSidebarQuotaPopover();
          } else {
            sbUsagePopOpen = true;
            btn.setAttribute("aria-expanded", "true");
            refreshQuotaIfNeeded(true);
            renderSidebarQuotaPopover();
            document.addEventListener("pointerdown", onSbPopOutside, true);
            window.addEventListener("keydown", onSbPopKey, true);
          }
        });
        rowHost.appendChild(btn);
        sbUsageBtn = btn;
      }
    }
    const modelEl = document.querySelector('[data-testid="model-selector-trigger"]');
    const modelLabel = modelEl ? (modelEl.textContent || "").trim() : "";
    const groups = refreshQuotaIfNeeded(false);
    const { peakUsed, peakTier } = collectQuotaBuckets(groups, modelLabel);
    if (sbUsageBtn.getAttribute("data-tier") !== peakTier) sbUsageBtn.setAttribute("data-tier", peakTier);
    const arc = sbUsageBtn.querySelector(".cd-sb-usage-arc");
    if (arc) {
      const off = sbRingOffset(peakUsed);
      if (arc.getAttribute("stroke-dashoffset") !== off) arc.setAttribute("stroke-dashoffset", off);
    }
    const tip = peakUsed != null ? `${T.planLimits} · ${peakUsed}%` : T.viewLimits;
    if (sbUsageBtn.getAttribute("title") !== tip) {
      sbUsageBtn.setAttribute("title", tip);
      sbUsageBtn.setAttribute("aria-label", tip);
    }
    if (sbUsagePopOpen) renderSidebarQuotaPopover();
  };

  const tick = (force) => {
    if (document.hidden && force !== true) return;
    try {
      ensureToolbarButtons();
      ensureSidebarQuotaRing();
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
    updateToolbarButtons();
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
  let microQueued = false;
  const kickMicrotask = () => {
    if (microQueued || document.hidden) return;
    if (document.querySelector('[data-testid="conversation-view"][data-cd-switching="1"]')) {
      kick();
      return;
    }
    microQueued = true;
    queueMicrotask(() => {
      microQueued = false;
      tick();
    });
  };
  const syncOverviewImmediate = () => {
    if (document.hidden) return;
    try {
      document.querySelectorAll('[data-testid="overview-panel-host"]').forEach((host) => {
        const state = rails.get(host);
        if (state) syncOverviewState(host, state);
      });
    } catch {}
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
  tick(true);
  queueMicrotask(() => tick(true));
  wrapRender();
  _bus.railKick = kick;
  _bus.railSyncOverview = syncOverviewImmediate;
  _bus.cascadeHandlers.push(kickMicrotask);
  _bus.splitHandlers.push(kick);
  _bus.langHandlers.push(syncUiLang);
  _bus.visHandlers.push(tick);
  _bus.slowTicks.push(() => { wrapRender(); tick(); });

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
    nativeParseCache.clear();
    nativeAccByCid.clear();
    providerByCid.clear();
    if (typeof _hostStoreUnsub === "function") {
      try {
        _hostStoreUnsub();
      } catch {}
      _hostStoreUnsub = null;
    }
    for (let i = providerDisposers.length - 1; i >= 0; i--) {
      try {
        providerDisposers[i]();
      } catch {}
    }
    providerDisposers.length = 0;
    toolbarButtons.forEach((btn) => btn.remove());
    toolbarButtons.clear();
    closeSidebarQuotaPopover();
    if (sbUsageBtn) {
      sbUsageBtn.remove();
      sbUsageBtn = null;
    }
    document.querySelectorAll('[data-cd-sb-usage-btn="1"], [data-cd-sb-usage-pop="1"], [data-cd-sb-acc-ui="1"]').forEach((el) => el.remove());
    document.querySelectorAll('[data-cd-sb-acc="1"]').forEach((el) => el.removeAttribute("data-cd-sb-acc"));
    sbAccSig = "";
    _lastUserStatusRef = null;
    document.documentElement.removeAttribute("data-cd-rail");
  });
})();

