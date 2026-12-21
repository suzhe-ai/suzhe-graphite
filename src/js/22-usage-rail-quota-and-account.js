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
