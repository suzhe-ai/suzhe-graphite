  const TXT_CHAR_THRESHOLD = 1200;
  const TXT_LINE_THRESHOLD = 28;
  const TXT_DOC_LABELS = {
    en: {
      untitled: "pasted-text.txt",
      meta: "TXT · {lines} lines · {size}",
      tileLines: "{lines}L",
      removeDoc: "Remove pasted document",
      restoreEdit: "Edit in input",
      closePreview: "Close",
      expand: "Expand",
      collapse: "Collapse",
      showMore: "Show more",
      showLess: "Show less",
      copy: "Copy",
      copied: "Copied",
      download: "Download .txt"
    },
    "zh-CN": {
      untitled: "长文本内容.txt",
      meta: "TXT · {lines} 行 · {size}",
      tileLines: "{lines} 行",
      removeDoc: "移除粘贴文档",
      restoreEdit: "放回输入框编辑",
      closePreview: "关闭",
      expand: "展开全文",
      collapse: "收起",
      showMore: "展开",
      showLess: "收起",
      copy: "复制",
      copied: "已复制",
      download: "下载 .txt"
    },
    "zh-TW": {
      untitled: "長文字內容.txt",
      meta: "TXT · {lines} 行 · {size}",
      tileLines: "{lines} 行",
      removeDoc: "移除貼上文件",
      restoreEdit: "放回輸入框編輯",
      closePreview: "關閉",
      expand: "展開全文",
      collapse: "收起",
      showMore: "展開",
      showLess: "收起",
      copy: "複製",
      copied: "已複製",
      download: "下載 .txt"
    },
    ja: {
      untitled: "長文テキスト.txt",
      meta: "TXT · {lines} 行 · {size}",
      tileLines: "{lines} 行",
      removeDoc: "貼り付けテキストを削除",
      restoreEdit: "入力欄に戻して編集",
      closePreview: "閉じる",
      expand: "全文を表示",
      collapse: "折りたたむ",
      showMore: "もっと見る",
      showLess: "折りたたむ",
      copy: "コピー",
      copied: "コピー済み",
      download: ".txt を保存"
    },
    ko: {
      untitled: "장문-텍스트.txt",
      meta: "TXT · {lines}줄 · {size}",
      tileLines: "{lines}줄",
      removeDoc: "붙여넣은 문서 제거",
      restoreEdit: "입력창에서 편집",
      closePreview: "닫기",
      expand: "전문 펼치기",
      collapse: "접기",
      showMore: "더보기",
      showLess: "접기",
      copy: "복사",
      copied: "복사됨",
      download: ".txt 다운로드"
    }
  };

  const getTxtLocale = () => {
    try {
      const saved = localStorage.getItem("cd.rail.lang");
      if (saved) {
        const norm = _bus.normLocale ? _bus.normLocale(saved) : saved === "zh" ? "zh-CN" : saved;
        if (TXT_DOC_LABELS[norm]) return norm;
      }
    } catch {}
    const host = _bus.getLocale ? _bus.getLocale() : "en";
    return TXT_DOC_LABELS[host] ? host : "en";
  };

  const getTxtCopy = () => TXT_DOC_LABELS[getTxtLocale()] || TXT_DOC_LABELS.en;

  const STEP_PLAN_LABELS = {
    en: {
      running: "Status · {rem} remaining",
      remaining: "Status · {rem} remaining",
      complete: "Status · {total} completed",
      cta: "+ Add to chat",
      filled: "✓ Added",
      promptPrefix: "Continue unfinished step: "
    },
    "zh-CN": {
      running: "状态 · 剩余 {rem} 项",
      remaining: "状态 · 尚余 {rem} 项",
      complete: "状态 · 全部 {total} 项已完成",
      cta: "+ 填入对话框",
      filled: "✓ 已填入",
      promptPrefix: "继续完成未完成步骤："
    },
    "zh-TW": {
      running: "狀態 · 剩餘 {rem} 項",
      remaining: "狀態 · 尚餘 {rem} 項",
      complete: "狀態 · 全部 {total} 項已完成",
      cta: "+ 填入對話框",
      filled: "✓ 已填入",
      promptPrefix: "繼續完成未完成步驟："
    },
    ja: {
      running: "ステータス · 残り {rem} 件",
      remaining: "ステータス · 残り {rem} 件",
      complete: "ステータス · 全 {total} 件完了",
      cta: "+ チャットに追加",
      filled: "✓ 追加済み",
      promptPrefix: "未完了のステップを続行："
    },
    ko: {
      running: "상태 · {rem}개 남음",
      remaining: "상태 · {rem}개 남음",
      complete: "상태 · 전체 {total}개 완료",
      cta: "+ 채팅에 추가",
      filled: "✓ 추가됨",
      promptPrefix: "미완료 단계 계속 진행: "
    }
  };

  const getStepPlanCopy = () => STEP_PLAN_LABELS[getTxtLocale()] || STEP_PLAN_LABELS.en;

  const COMPACT_RECEIPT_LABELS = {
    en: { running: "Compacting context…", done: "Context compacted" },
    "zh-CN": { running: "正在压缩上下文…", done: "上下文已压缩" },
    "zh-TW": { running: "正在壓縮內容視窗…", done: "內容視窗已壓縮" },
    ja: { running: "コンテキストを圧縮中…", done: "コンテキストを圧縮しました" },
    ko: { running: "컨텍스트 압축 중…", done: "컨텍스트가 압축되었습니다" }
  };

  const getCompactReceiptCopy = () => COMPACT_RECEIPT_LABELS[getTxtLocale()] || COMPACT_RECEIPT_LABELS.en;

  const COMPACT_CHECK_SVG =
    '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.5 6.5 11.5 12.5 4.5"/></svg>';

  const INVALID_EMBED_LABELS = {
    en: { unavailable: "Inline preview unavailable", dismiss: "Dismiss" },
    "zh-CN": { unavailable: "内嵌预览未加载", dismiss: "关闭" },
    "zh-TW": { unavailable: "內嵌預覽未載入", dismiss: "關閉" },
    ja: { unavailable: "埋め込みプレビュー未読込", dismiss: "閉じる" },
    ko: { unavailable: "인라인 미리보기 로드 안 됨", dismiss: "닫기" }
  };

  const getInvalidEmbedCopy = () => INVALID_EMBED_LABELS[getTxtLocale()] || INVALID_EMBED_LABELS.en;

  const MEDIA_GALLERY_LABELS = {
    en: {
      prev: "Previous image (↑ / ← / Scroll up)",
      next: "Next image (↓ / → / Scroll down)",
      hint: "Scroll or press Arrow keys to switch · Ctrl+Scroll to zoom",
      copied: "Copied"
    },
    "zh-CN": {
      prev: "上一张（↑ / ← / 滚轮向上）",
      next: "下一张（↓ / → / 滚轮向下）",
      hint: "滚轮上下或方向键切图 · Ctrl+滚轮缩放",
      copied: "已复制"
    },
    "zh-TW": {
      prev: "上一張（↑ / ← / 滾輪向上）",
      next: "下一張（↓ / → / 滾輪向下）",
      hint: "滾輪上下或方向鍵切圖 · Ctrl+滾輪縮放",
      copied: "已複製"
    },
    ja: {
      prev: "前の画像 (↑ / ← / 上スクロール)",
      next: "次の画像 (↓ / → / 下スクロール)",
      hint: "ホイールまたは矢印キーで切替 · Ctrl+ホイールで拡大",
      copied: "コピー済み"
    },
    ko: {
      prev: "이전 이미지 (↑ / ← / 위로 스크롤)",
      next: "다음 이미지 (↓ / → / 아래로 스크롤)",
      hint: "휠 또는 방향키로 전환 · Ctrl+휠로 확대",
      copied: "복사됨"
    }
  };

  const getGalleryCopy = () => MEDIA_GALLERY_LABELS[getTxtLocale()] || MEDIA_GALLERY_LABELS.en;

  const INV_EMBED_SEL = 'div.p-2.border.border-red-500.text-red-500.rounded, [data-testid="agent-embed-fallback"]';
  const TRANSIENT_EMBED_SRC_RE =
    /(?:wrap[-_]?up|turn[-_]?next|turn[-_]?box|suggest|proposed|next[-_]?step|follow[-_]?up|card[-_]?[bc]|todo)/i;
  const INV_ERR_SUFFIX_RE =
    /\s*\((?:\[unknown\]|Failed to read|failed to stat|ENOENT|Error|Not found|Invalid)[\s\S]*\)\s*$/i;
  const INV_WIDGET_SVG =
    '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.2" y="2.6" width="11.6" height="10.8" rx="2.2"/><path d="M2.4 6h11.2"/><circle cx="4.6" cy="4.3" r="0.6" fill="currentColor" stroke="none"/><circle cx="6.6" cy="4.3" r="0.6" fill="currentColor" stroke="none"/></svg>';
  const INV_X_SVG =
    '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>';

  const setInvalidEmbedHidden = (el, hidden) => {
    if (!el || el.nodeType !== 1) return;
    if (hidden) {
      if (el.getAttribute("data-cd-invalid-embed-hidden") !== "1") {
        el.setAttribute("data-cd-invalid-embed-hidden", "1");
      }
      const p = el.parentElement;
      if (
        p &&
        (p.tagName === "P" || p.tagName === "DIV") &&
        !p.hasAttribute("data-testid") &&
        !p.hasAttribute("data-markdown-root") &&
        p.children.length === 1
      ) {
        p.setAttribute("data-cd-embed-wrap-hidden", "1");
      }
    } else {
      if (el.hasAttribute("data-cd-invalid-embed-hidden")) el.removeAttribute("data-cd-invalid-embed-hidden");
      const p = el.parentElement;
      if (p && p.hasAttribute("data-cd-embed-wrap-hidden")) p.removeAttribute("data-cd-embed-wrap-hidden");
    }
  };

  const syncInvalidEmbeds = (root) => {
    const scope = root && root.nodeType === 1 ? root : document;
    const list =
      scope.matches && scope.matches(INV_EMBED_SEL)
        ? [scope]
        : scope.querySelectorAll
          ? scope.querySelectorAll(INV_EMBED_SEL)
          : [];
    if (!list.length) return;
    const locale = getTxtLocale();
    const copy = getInvalidEmbedCopy();
    for (let i = 0; i < list.length; i++) {
      const el = list[i];
      const view = el.closest && el.closest('[data-testid="conversation-view"]');
      if (!view) continue;
      const isFallbackCard = el.getAttribute("data-testid") === "agent-embed-fallback";
      if (!el.hasAttribute("data-cd-invalid-embed")) {
        if (isFallbackCard) {
          const linkEl = el.querySelector("a[href]");
          const titleEl = el.querySelector(".font-medium");
          const rawHref = (linkEl && linkEl.getAttribute("href")) || (titleEl && titleEl.textContent) || "";
          const srcClean = String(rawHref || "").trim();
          const baseClean = srcClean.split(/[\\/]/).pop().split(/[?#]/)[0].trim() || "widget.html";
          el.setAttribute("data-cd-inv-src", srcClean);
          el.setAttribute("data-cd-inv-base", baseClean);
          el.setAttribute("data-cd-invalid-embed", "1");
        } else {
          const origText = String(el.textContent || "").trim();
          const isMdCard = !!(el.classList && el.classList.contains("md-block-card"));
          const hasEmbedPrefix = /^Invalid embed:/i.test(origText);
          if (!hasEmbedPrefix && !(isMdCard && /(?:file:\/\/|\.html?\b)/i.test(origText))) {
            el.setAttribute("data-cd-invalid-embed", "pass");
            continue;
          }
          const rawDetail = hasEmbedPrefix
            ? origText.replace(/^Invalid embed:\s*/i, "").trim()
            : origText.replace(/^[^:：]{2,28}[:：]\s*/, "").trim();
          const srcPart = rawDetail.replace(INV_ERR_SUFFIX_RE, "").trim() || rawDetail;
          const baseName = srcPart.split(/[\\/]/).pop().split(/[?#]/)[0].trim() || "widget.html";
          el.setAttribute("data-cd-orig-inv-text", origText);
          el.setAttribute("data-cd-inv-src", srcPart);
          el.setAttribute("data-cd-inv-base", baseName);
          el.setAttribute("data-cd-invalid-embed", "1");
        }
      } else if (el.getAttribute("data-cd-invalid-embed") !== "1") {
        continue;
      }
      const srcPart = el.getAttribute("data-cd-inv-src") || "";
      const baseName = el.getAttribute("data-cd-inv-base") || "widget.html";
      const cid = getCascadeScopeId(view);
      const invKey = cid + "|inv|" + srcPart;
      const shouldHide =
        !srcPart ||
        TRANSIENT_EMBED_SRC_RE.test(srcPart) ||
        hasHandledKey(invKey) ||
        getFollowingUserTurns(view, el).length > 0;
      if (shouldHide) {
        setInvalidEmbedHidden(el, true);
        continue;
      }
      setInvalidEmbedHidden(el, false);
      if (el.getAttribute("data-cd-inv-lang") !== locale || !el.querySelector(".cd-inv-lbl")) {
        el.setAttribute("data-cd-inv-lang", locale);
        el.innerHTML =
          '<span class="cd-inv-ico">' +
          INV_WIDGET_SVG +
          "</span>" +
          '<span class="cd-inv-lbl">' +
          escHtml(copy.unavailable) +
          "</span>" +
          '<code class="cd-inv-file">' +
          escHtml(baseName) +
          "</code>" +
          '<button type="button" class="cd-inv-x" aria-label="' +
          escHtml(copy.dismiss) +
          '">' +
          INV_X_SVG +
          "</button>";
        const xBtn = el.querySelector(".cd-inv-x");
        if (xBtn) {
          xBtn.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            recordHandledKey(invKey);
            setInvalidEmbedHidden(el, true);
          });
        }
      }
    }
  };
