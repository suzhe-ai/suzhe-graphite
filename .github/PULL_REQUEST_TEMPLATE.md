## Summary

<!-- Briefly describe what changed and why. -->

## Verification Checklist

- [ ] Edited modular sources in `src/` only (did not hand-edit `theme/custom.css` or `theme/custom.js`)
- [ ] Rebuilt artifacts with `npm run build`
- [ ] `npm run check` passes (`build:check` + `lint` + `test`)
- [ ] Zero `:has()`, zero active `backdrop-filter: blur()`, zero `.5px` `font-size`, zero `font-weight: 450`
- [ ] No extra `MutationObserver` or `setInterval`; all listeners/attributes cleaned up in `onClean(...)`
- [ ] If UI copy changed, updated all 5 locales (`en`, `zh-CN`, `zh-TW`, `ja`, `ko`)
- [ ] Tested in both Dark and Light modes (attach sanitized screenshots for visual changes)
- [ ] Ran `node tools/perf/bench.mjs` if touching selectors or runtime hooks (`globalInvalidatorRules === 0`)
