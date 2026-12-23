# Third-Party Notices

`suzhe-graphite` is an independent open-source project released under the Apache License 2.0.
This project incorporates or provisions the following permissively licensed third-party resources and gratefully acknowledges their authors and contributors.

---

## 1. Simplified Chinese UI Dictionary Sources (MIT License)

The curated Simplified Chinese UI dictionary (`theme/i18n.zh-CN.json`) is derived by filtering, deduplicating, and merging UI-shell vocabulary from the following MIT-licensed open-source projects (reproducible via `node scripts/sync-i18n.mjs`), combined with original Antigravity `2.43.0+` refinements in `src/i18n/overrides.zh-CN.json`:

### 1.1 chuanban-antigravity-theme-patch

- Repository: https://github.com/Anarcadia/chuanban-antigravity-theme-patch
- File referenced: `core/i18n.json`
- License: MIT License

```text
MIT License

Copyright (c) 2026 忒修斯的船板 (Anarcadia)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### 1.2 Antigravity-Chinese-Localization

- Repository: https://github.com/antigravity-cn-community/Antigravity-Chinese-Localization
- File referenced: `src/dictionary.js`
- License: MIT License

```text
MIT License

Copyright (c) 2026 aabbWei
Copyright (c) 2026 antigravity-cn-community contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 2. Variable Font Suite (Provisioned on Install, SIL OFL-1.1)

No font binaries are committed to this repository. During `scripts/install.mjs` / `scripts/update.mjs` (unless `--skip-fonts` is passed), the installer downloads and SHA-256 verifies unmodified variable fonts from `google/fonts` into the user's local font cache under the SIL Open Font License 1.1:

- **Inter** — Copyright 2020 The Inter Project Authors (https://github.com/rsms/inter)
- **Noto Sans SC** — Copyright 2014–2024 Adobe / Google LLC (https://github.com/googlefonts/noto-cjk)
- **Google Sans Code** — Copyright 2024 Google LLC (https://github.com/googlefonts/googlesans-code)
- Full license text: https://openfontlicense.org/open-font-license-official-text/
