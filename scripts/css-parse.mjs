export function parse(text) {
  let i = 0;
  const n = text.length;
  const skipWs = () => {
    while (i < n) {
      if (/\s/.test(text[i])) { i++; continue; }
      if (text[i] === '/' && text[i + 1] === '*') {
        const end = text.indexOf('*/', i + 2);
        i = end < 0 ? n : end + 2;
        continue;
      }
      break;
    }
  };
  const readUntil = (stops) => {
    let out = '', depth = 0, q = null;
    while (i < n) {
      const c = text[i];
      if (q) { if (c === '\\') { out += text.slice(i, i + 2); i += 2; continue; } if (c === q) q = null; out += c; i++; continue; }
      if (c === '/' && text[i + 1] === '*') {
        const end = text.indexOf('*/', i + 2);
        i = end < 0 ? n : end + 2;
        continue;
      }
      if (c === '"' || c === "'") { q = c; out += c; i++; continue; }
      if (c === '(' || c === '[') { depth++; out += c; i++; continue; }
      if (c === ')' || c === ']') { depth--; out += c; i++; continue; }
      if (depth === 0 && stops.includes(c)) break;
      out += c;
      i++;
    }
    return out;
  };
  const parseBlock = (ctx) => {
    const nodes = [];
    while (true) {
      skipWs();
      if (i >= n || text[i] === '}') return nodes;
      const start = i;
      const prelude = readUntil(['{', ';', '}']);
      if (text[i] === ';') { i++; nodes.push({ type: 'stmt', text: prelude, start, end: i }); continue; }
      if (text[i] !== '{') throw new Error('parse error at ' + i + ': ' + text.slice(start, start + 80));
      i++;
      const pre = prelude.trim();
      if (pre.startsWith('@')) {
        const name = pre.split(/[\s(]/)[0];
        const isKf = /keyframes$/.test(name);
        const children = isKf ? parseKfBody() : parseBlock([...ctx, pre.replace(/\s+/g, ' ')]);
        skipWs();
        if (text[i] !== '}') throw new Error('expected } at ' + i);
        i++;
        nodes.push({ type: 'at', prelude: pre, name, start, end: i, children, isKf });
      } else {
        const bodyStart = i;
        const decls = [];
        while (true) {
          let ws = i;
          skipWs();
          if (text[i] === '}') break;
          const dStart = ws;
          const dText = readUntil([';', '}']);
          if (text[i] === ';') i++;
          const colon = dText.indexOf(':');
          if (colon < 0) throw new Error('bad decl ' + dText);
          const prop = dText.slice(0, colon).trim();
          let value = dText.slice(colon + 1).trim();
          const important = /!\s*important\s*$/i.test(value);
          if (important) value = value.replace(/!\s*important\s*$/i, '').trim();
          decls.push({ prop, value, important, start: dStart, end: i });
        }
        const bodyEnd = i;
        i++;
        nodes.push({ type: 'rule', selector: pre, start, end: i, bodyStart, bodyEnd, decls, ctx });
      }
    }
  };
  const parseKfBody = () => {
    const start = i;
    let depth = 1, q = null;
    while (i < n) {
      const c = text[i];
      if (q) { if (c === '\\') { i += 2; continue; } if (c === q) q = null; i++; continue; }
      if (c === '"' || c === "'") { q = c; i++; continue; }
      if (c === '{') depth++;
      if (c === '}') { depth--; if (depth === 0) break; }
      i++;
    }
    return [{ type: 'raw', start, end: i }];
  };
  const nodes = parseBlock([]);
  skipWs();
  if (i < n) throw new Error('trailing at ' + i);
  return nodes;
}

export function splitSelectors(sel) {
  const out = [];
  let depth = 0, q = null, cur = '';
  for (let k = 0; k < sel.length; k++) {
    const c = sel[k];
    if (q) { cur += c; if (c === '\\') { cur += sel[++k] || ''; continue; } if (c === q) q = null; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if (c === '(' || c === '[') depth++;
    if (c === ')' || c === ']') depth--;
    if (c === ',' && depth === 0) { out.push(cur.trim().replace(/\s+/g, ' ')); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) out.push(cur.trim().replace(/\s+/g, ' '));
  return out;
}

export function walkRules(nodes, cb) {
  for (const nd of nodes) {
    if (nd.type === 'rule') cb(nd);
    else if (nd.type === 'at' && !nd.isKf) walkRules(nd.children, cb);
  }
}

export function findOverriddenDeclarations(sources) {
  const rules = [];
  for (const { file, text } of sources) {
    walkRules(parse(text), (r) => {
      const norm = splitSelectors(r.selector).map((s) => {
        const m = s.match(/^html:is\(((?:#cd)+), \*\) (.*)$/);
        return m ? { base: "html " + m[2], rank: m[1].length / 3 } : { base: s, rank: 0 };
      });
      rules.push({ file, decls: r.decls, sels: norm.map((x) => x.base), ranks: norm.map((x) => x.rank), ctx: r.ctx.join(" | "), idx: rules.length, line: text.slice(0, r.start).split("\n").length });
    });
  }
  const index = new Map();
  for (const r of rules) for (const s of r.sels) { const k = r.ctx + "\u0000" + s; if (!index.has(k)) index.set(k, []); index.get(k).push(r); }
  const found = [];
  for (const r of rules) {
    const others = new Map();
    for (const s of r.sels) for (const x of index.get(r.ctx + "\u0000" + s)) if (x.idx !== r.idx) others.set(x.idx, x);
    const cands = [...others.values()].filter((x) => r.sels.every((s) => x.sels.includes(s)));
    if (!cands.length) continue;
    const beats = (x, d, e) => {
      if (e.important !== d.important) return e.important;
      for (let k = 0; k < r.sels.length; k++) {
        const j = x.sels.indexOf(r.sels[k]);
        if (j < 0) return false;
        if (x.ranks[j] < r.ranks[k]) return false;
        if (x.ranks[j] === r.ranks[k] && x.idx < r.idx) return false;
      }
      return true;
    };
    for (const d of r.decls) {
      const killer = cands.find((x) => x.decls.some((e) => e.prop === d.prop && beats(x, d, e)));
      if (killer) found.push({ file: r.file, line: r.line, prop: d.prop, by: `${killer.file}:${killer.line}` });
    }
  }
  return found;
}
