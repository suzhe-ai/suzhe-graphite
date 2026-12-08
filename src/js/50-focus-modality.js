(function initFocusHasModality() {
  // Antigravity ships ~40 `:has(:focus-visible)` rules (keyboard-only focus styling). Each focus change
  // makes Blink restyle the whole window (2,600+ elements, 13-60 ms) because of them. Mouse users never
  // see their effect, so while the pointer is in use they are parked as inert placeholders, and they are
  // restored the moment Tab is pressed, keeping keyboard focus visuals intact.
  const hasFocusVisibleHas = (sel) => {
    let from = 0;
    for (;;) {
      const at = sel.indexOf(":has(", from);
      if (at < 0) return false;
      let depth = 0;
      let end = -1;
      for (let i = at + 4; i < sel.length; i++) {
        if (sel[i] === "(") depth++;
        else if (sel[i] === ")" && --depth === 0) {
          end = i;
          break;
        }
      }
      if (end < 0) return false;
      if (sel.slice(at, end).includes("focus-visible")) return true;
      from = at + 5;
    }
  };
  const FV_HAS = { test: hasFocusVisibleHas };
  const PLACEHOLDER = "cd-z{}";
  const seen = new WeakSet();
  const records = [];
  let mode = "keyboard";

  const pointerText = (rule) => {
    const sel = rule.selectorText;
    const stripped = sel.replace(/,\s*:has\(:focus-visible\)/g, "");
    if (stripped !== sel && !hasFocusVisibleHas(stripped)) return rule.cssText.replace(sel, stripped);
    return null;
  };
  const collect = (container) => {
    const rules = container.cssRules;
    if (!rules) return;
    for (let i = 0; i < rules.length; i++) {
      const r = rules[i];
      if (r.selectorText && FV_HAS.test(r.selectorText)) {
        records.push({ container, original: r.cssText, pointer: pointerText(r), rule: r, state: "keyboard" });
        continue;
      }
      if (r.cssRules && r.cssRules.length) collect(r);
    }
  };
  const swapTo = (rec, text) => {
    const idx = Array.prototype.indexOf.call(rec.container.cssRules, rec.rule);
    if (idx < 0) return false;
    try {
      rec.container.insertRule(text, idx + 1);
      rec.container.deleteRule(idx);
      rec.rule = rec.container.cssRules[idx];
      return true;
    } catch {
      return false;
    }
  };
  const apply = (rec) => {
    if (rec.state === mode || !rec.rule) return;
    if (swapTo(rec, mode === "pointer" ? rec.pointer || PLACEHOLDER : rec.original)) rec.state = mode;
  };
  const setMode = (next) => {
    if (next === mode) return;
    mode = next;
    for (const rec of records) apply(rec);
    document.documentElement.setAttribute("data-cd-input", next);
  };
  const scan = () => {
    let added = false;
    for (const sheet of document.styleSheets) {
      if (seen.has(sheet)) continue;
      seen.add(sheet);
      added = true;
      try {
        collect(sheet);
      } catch {}
    }
    if (!added) return;
    for (const rec of records) apply(rec);
  };

  const onKey = (event) => {
    if (event.key === "Tab") setMode("keyboard");
  };
  const onPointer = () => setMode("pointer");
  scan();
  setMode("pointer");
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("pointerdown", onPointer, { capture: true, passive: true });
  _bus.styleHandlers.push(scan);
  _bus.slowTicks.push(scan);

  onClean(() => {
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("pointerdown", onPointer, { capture: true });
    setMode("keyboard");
    document.documentElement.removeAttribute("data-cd-input");
  });
})();

