(function initSelectorOptimizer() {
  // Rewrites expensive theme selectors into equivalent, cheaper ones:
  //  - expands top-level :is(...) lists so Blink can bucket each rule by its real class/attr/tag
  //    and use the ancestor bloom filter (an :is() list in the key position is tested on every element);
  //  - keeps the exact specificity with always-true :not(#x) / :not(.x) / :not(x) padding;
  //  - drops rules gated on html[data-ag-page-type="plugin"] (never true in the main window);
  //  - verifies every rewrite matches exactly the same elements before swapping it in.
  const TARGET_SHEET = /^(ag-|cd-md-shared$|antigravity-user-custom-style$)/;
  const MAX_VARIANTS = 24;
  const PLUGIN_GATE = /^html\[data-ag-page-type="plugin"\]/;
  const DUMMY_ARG = /__ag_s|^(#cd)+$/;
  const done = new WeakSet();
  const stats = (window.__cdSelOpt = { rewritten: 0, dropped: 0, skipped: 0, failed: 0, ms: 0, sheets: 0 });

  const isIdent = (c) => /[A-Za-z0-9_\-\u00a0-\uffff\\]/.test(c);
  const scanTop = (s, onTop) => {
    let depth = 0;
    let quote = "";
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (quote) {
        if (c === "\\") i++;
        else if (c === quote) quote = "";
        continue;
      }
      if (c === "\\") {
        i++;
        continue;
      }
      if (c === '"' || c === "'") quote = c;
      else if (c === "(" || c === "[") depth++;
      else if (c === ")" || c === "]") depth--;
      else if (depth === 0 && onTop(c, i) === false) return;
    }
  };
  const splitTop = (s) => {
    const parts = [];
    let last = 0;
    scanTop(s, (c, i) => {
      if (c === ",") {
        parts.push(s.slice(last, i).trim());
        last = i + 1;
      }
    });
    parts.push(s.slice(last).trim());
    return parts.filter(Boolean);
  };
  const matchParen = (s, open) => {
    let depth = 0;
    let quote = "";
    for (let i = open; i < s.length; i++) {
      const c = s[i];
      if (quote) {
        if (c === "\\") i++;
        else if (c === quote) quote = "";
        continue;
      }
      if (c === "\\") {
        i++;
        continue;
      }
      if (c === '"' || c === "'") quote = c;
      else if (c === "(") depth++;
      else if (c === ")" && --depth === 0) return i;
    }
    return -1;
  };
  const isComplex = (s) => {
    let complex = false;
    scanTop(s.trim(), (c) => {
      if (/[\s>+~]/.test(c)) {
        complex = true;
        return false;
      }
    });
    return complex;
  };
  const LEGACY_PE = /^(before|after|first-line|first-letter)$/i;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  const maxSpec = (list) => list.map(spec).reduce((m, s) => (cmp(s, m) > 0 ? s : m), [0, 0, 0]);
  function spec(s) {
    let r = [0, 0, 0];
    let i = 0;
    const readIdent = () => {
      const start = i;
      while (i < s.length && isIdent(s[i])) i += s[i] === "\\" ? 2 : 1;
      return s.slice(start, i);
    };
    while (i < s.length) {
      const c = s[i];
      if (c === "#") {
        i++;
        readIdent();
        r = add(r, [1, 0, 0]);
      } else if (c === ".") {
        i++;
        readIdent();
        r = add(r, [0, 1, 0]);
      } else if (c === "[") {
        let quote = "";
        for (i++; i < s.length; i++) {
          const ch = s[i];
          if (quote) {
            if (ch === "\\") i++;
            else if (ch === quote) quote = "";
          } else if (ch === '"' || ch === "'") quote = ch;
          else if (ch === "]") break;
        }
        i++;
        r = add(r, [0, 1, 0]);
      } else if (c === ":") {
        const pe = s[i + 1] === ":";
        i += pe ? 2 : 1;
        const name = readIdent().toLowerCase();
        let args = null;
        if (s[i] === "(") {
          const close = matchParen(s, i);
          if (close < 0) throw new Error("paren");
          args = s.slice(i + 1, close);
          i = close + 1;
        }
        if (pe || LEGACY_PE.test(name)) r = add(r, [0, 0, 1]);
        else if (name === "where") {
          // zero specificity
        } else if (name === "is" || name === "not" || name === "has" || name === "matches" || name === "-webkit-any") r = add(r, maxSpec(splitTop(args || "")));
        else if ((name === "nth-child" || name === "nth-last-child") && args && / of /i.test(args)) r = add(add(r, [0, 1, 0]), maxSpec(splitTop(args.split(/ of /i)[1])));
        else r = add(r, [0, 1, 0]);
      } else if (c === "*") i++;
      else if (isIdent(c)) {
        readIdent();
        r = add(r, [0, 0, 1]);
      } else i++;
    }
    return r;
  }
  const pad = (d) => ":not(#__cd_z)".repeat(d[0]) + ":not(.__cd_z)".repeat(d[1]) + ":not(cd-z)".repeat(d[2]);

  // Expand the first top-level :is() of one complex selector. Returns null when not provably equivalent.
  function expandOnce(sel) {
    let at = -1;
    scanTop(sel, (c, i) => {
      if (c === ":" && sel[i - 1] !== ":" && /^:is\(/i.test(sel.slice(i, i + 4))) {
        at = i;
        return false;
      }
    });
    if (at < 0) return [sel];
    const open = at + 3;
    const close = matchParen(sel, open);
    if (close < 0) return null;
    const pre = sel.slice(0, at);
    const post = sel.slice(close + 1);
    const args = splitTop(sel.slice(open + 1, close));
    if (!args.length) return null;
    const freeLeft = !pre || /[\s>+~]$/.test(pre);
    const freeRight = !post || /^[\s>+~]/.test(post) || post.startsWith("::");
    const target = maxSpec(args);
    if (args.some(isComplex)) {
      // :is(A B) may only be flattened where the outer context cannot reach above A.
      if (!freeLeft) return null;
      if (pre.trim()) {
        if (/[>+~]\s*$/.test(pre)) return null;
        const p = pre.trim();
        if (isComplex(p) || !/^(html|body)(?![\w-])/i.test(p)) return null;
      }
    }
    const out = [];
    for (const arg of args) {
      if (DUMMY_ARG.test(arg)) continue;
      const s = spec(arg);
      const d = [target[0] - s[0], target[1] - s[1], target[2] - s[2]];
      if (d.some((x) => x < 0)) return null;
      let body = arg;
      if (arg === "*") body = freeLeft && freeRight ? "*" : "";
      else if (!freeLeft && /^[A-Za-z_\-\\*]/.test(arg)) return null;
      if (!body && !pre && !post) body = "*";
      out.push(pre + body + pad(d) + post);
    }
    return out;
  }
  function expandAll(sel) {
    let list = [sel];
    for (let round = 0; round < 4; round++) {
      const next = [];
      let changed = false;
      for (const s of list) {
        const r = expandOnce(s);
        if (r === null) return null;
        if (r.length !== 1 || r[0] !== s) changed = true;
        next.push(...r);
        if (next.length > MAX_VARIANTS) return null;
      }
      list = next;
      if (!changed) break;
    }
    return list;
  }

  const PE_RE = /::?(before|after|first-line|first-letter|marker|placeholder|selection|backdrop|file-selector-button|-webkit-[\w-]+|highlight\([^)]*\)|part\([^)]*\)|slotted\([^)]*\))/gi;
  const sameMatches = (a, b) => {
    try {
      const x = document.querySelectorAll(a.replace(PE_RE, ""));
      const y = document.querySelectorAll(b.replace(PE_RE, ""));
      if (x.length !== y.length) return false;
      const set = new Set(x);
      for (const el of y) if (!set.has(el)) return false;
      return true;
    } catch {
      return false;
    }
  };

  const isMainWindow = document.documentElement.getAttribute("data-ag-page-type") !== "plugin";
  const collect = (container, items) => {
    const rules = container.cssRules;
    for (let i = 0; i < rules.length; i++) {
      const rule = rules[i];
      if (!rule.selectorText) {
        if (rule.cssRules && rule.cssRules.length) collect(rule, items);
        continue;
      }
      if (rule.cssRules && rule.cssRules.length) continue;
      const sel = rule.selectorText;
      if (/:is\(/i.test(sel) || (isMainWindow && sel.includes('data-ag-page-type="plugin"'))) items.push([container, rule]);
    }
  };
  const processRule = (container, rule) => {
    const index = Array.prototype.indexOf.call(container.cssRules, rule);
    if (index < 0) return;
    const sel = rule.selectorText;
    let items = splitTop(sel);
    if (isMainWindow) {
      const live = items.filter((it) => !PLUGIN_GATE.test(it));
      if (!live.length) {
        container.deleteRule(index);
        stats.dropped++;
        return;
      }
      items = live;
    }
    const outItems = [];
    for (const it of items) {
      let r = null;
      try {
        r = expandAll(it);
      } catch {
        r = null;
      }
      if (!r) {
        stats.skipped++;
        return;
      }
      outItems.push(...r);
    }
    if (!outItems.length) return;
    const newSel = [...new Set(outItems)].join(", ");
    if (newSel === sel) return;
    if (!sameMatches(sel, newSel)) {
      stats.failed++;
      return;
    }
    try {
      container.insertRule(`${newSel} { ${rule.style.cssText} }`, index + 1);
    } catch {
      stats.failed++;
      return;
    }
    container.deleteRule(index);
    stats.rewritten++;
  };

  const queue = [];
  let scheduled = false;
  let timerId = 0;
  const run = () => {
    scheduled = false;
    timerId = 0;
    if (window.__cdPatchGen && _bus.gen && window.__cdPatchGen !== _bus.gen) {
      queue.length = 0;
      return;
    }
    const t0 = performance.now();
    while (queue.length) {
      if (performance.now() - t0 > 4) break;
      const [container, rule] = queue.shift();
      try {
        processRule(container, rule);
      } catch {}
    }
    stats.ms += performance.now() - t0;
    if (queue.length) schedule();
  };
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    timerId = window.setTimeout(run, 8);
  };
  const sweep = () => {
    for (const sheet of document.styleSheets) {
      if (done.has(sheet)) continue;
      const id = sheet.ownerNode && sheet.ownerNode.id;
      if (!id || !TARGET_SHEET.test(id)) continue;
      let rules;
      try {
        rules = sheet.cssRules;
      } catch {
        continue;
      }
      if (!rules.length) continue;
      done.add(sheet);
      stats.sheets++;
      const items = [];
      collect(sheet, items);
      for (let i = items.length - 1; i >= 0; i--) queue.push(items[i]);
    }
    if (queue.length) schedule();
  };
  sweep();
  _bus.styleHandlers.push(sweep);
  _bus.slowTicks.push(sweep);
  onClean(() => {
    if (timerId) window.clearTimeout(timerId);
    scheduled = false;
    queue.length = 0;
  });
})();


