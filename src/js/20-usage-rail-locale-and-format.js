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
      updated: "Updated", gen: "Call #{n}", toggle: "Usage panel (Ctrl+Shift+U)", switchTitle: "Switch entire interface language (中文 / EN)", uiLangLabel: "UI Language",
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
      updated: "更新于", gen: "第 {n} 次调用", toggle: "用量与额度面板 (Ctrl+Shift+U)", switchTitle: "切换整个 Antigravity 界面语言（中文 / EN）", uiLangLabel: "界面语言",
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
      updated: "更新於", gen: "第 {n} 次呼叫", toggle: "用量與額度面板 (Ctrl+Shift+U)", switchTitle: "切換整個 Antigravity 介面語言（中文 / EN）", uiLangLabel: "介面語言",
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
      updated: "更新", gen: "呼出 #{n}", toggle: "使用量・利用枠パネル (Ctrl+Shift+U)", switchTitle: "アプリ全体の表示言語を切替 (中文 / EN)", uiLangLabel: "表示言語",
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
      updated: "업데이트", gen: "호출 #{n}", toggle: "사용량 및 한도 패널 (Ctrl+Shift+U)", switchTitle: "전체 인터페이스 언어 전환 (中文 / EN)", uiLangLabel: "화면 언어",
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
    if (document.documentElement.hasAttribute("data-cd-ui-lang") && DICT[lastHostLocale]) return lastHostLocale;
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
    panel: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a13.5 13.5 0 0 1 0 18a13.5 13.5 0 0 1 0-18"/>'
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
