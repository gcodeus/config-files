/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function installSummaryReading(global) {
  let nextCommentId = 0;
  const t = key => global.UnTrapUiCopy.get(key);
  function mount(root, { mode = () => root.querySelector('.tabs-element[aria-selected="true"]')?.id ?? 'keyInsights' } = {}) {
    const controller = new AbortController();
    const comments = new Map();
    const loaders = new Map();
    let frame = 0;
    // The popup layout already owns tab keyboard navigation.
    if (!root.matches('.summary-screen')) {
      global.UnTrapSegmentedControl.mount(root.querySelector('[data-content="icon"]'), { signal: controller.signal });
    }

    function refresh() {
      frame = 0;
      if (controller.signal.aborted) return;
      for (const [text, entry] of comments) {
        if (!root.contains(text)) { comments.delete(text); continue; }
        measure(text, entry);
      }
      root.querySelectorAll('.summary-comment__text, .top-comments-item-content-text').forEach(text => {
        if (comments.has(text)) return;
        const button = text.ownerDocument.createElement('button');
        button.type = 'button'; button.className = 'summary-comment-expand ut-button';
        button.setAttribute('data-ut-button', ''); button.dataset.variant = 'text'; button.dataset.size = 'default';
        text.id ||= `summary-comment-text-${++nextCommentId}`;
        button.setAttribute('aria-controls', text.id);
        button.setAttribute('aria-expanded', 'false');
        button.textContent = t('summary.showMore');
        const entry = { button, expanded: false };
        text.classList.add('summary-comment-clamp');
        text.after(button); comments.set(text, entry);
        button.addEventListener('click', () => {
          entry.expanded = !entry.expanded;
          text.classList.toggle('summary-comment-expanded', entry.expanded);
          button.setAttribute('aria-expanded', String(entry.expanded));
          button.textContent = t(entry.expanded ? 'summary.showLess' : 'summary.showMore');
          measure(text, entry);
        }, { signal: controller.signal });
        measure(text, entry);
      });
      for (const [loader, timers] of loaders) {
        if (!root.contains(loader)) { timers.forEach(clearTimeout); loaders.delete(loader); }
      }
      root.querySelectorAll('.summary-loading').forEach(loader => {
        const key = `summary.loading.${mode()}`;
        const title = loader.querySelector('.summary-loading__title');
        if (title && title.textContent !== t(key)) title.textContent = t(key);
        loader.setAttribute('role', 'status');
        loader.querySelector('.summary-loading__spinner')?.setAttribute('aria-hidden', 'true');
        if (loaders.has(loader)) return;
        const helper = loader.ownerDocument.createElement('p');
        helper.className = 'summary-loading__helper';
        const showHelper = key => {
          if (!root.contains(loader) || controller.signal.aborted) return;
          helper.textContent = t(key);
          if (!helper.isConnected) loader.append(helper);
        };
        loaders.set(loader, [setTimeout(()=>showHelper('summary.loading.helper'),2500), setTimeout(()=>showHelper('summary.loading.longHelper'),9000)]);
      });
      root.querySelectorAll('.summary-copy-action').forEach(button => {
        button.setAttribute('aria-label', t('summary.copySummary'));
        button.title = t('summary.copySummary');
      });
    }
    function measure(text, { button, expanded }) {
      const maxHeight = parseFloat(getComputedStyle(text).lineHeight) * 4;
      // Measure the intrinsic text height; do not rely on character counts.
      const truncated = text.scrollHeight > (expanded ? maxHeight : text.clientHeight) + 1;
      button.hidden = !expanded && !truncated;
    }
    function schedule() { if (!frame) frame = requestAnimationFrame(refresh); }
    const observer = new MutationObserver(schedule);
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-selected'] });
    const resize = new ResizeObserver(schedule);
    resize.observe(root);
    refresh();
    return { refresh, destroy() {
      controller.abort(); observer.disconnect(); resize.disconnect(); cancelAnimationFrame(frame);
      loaders.forEach(timers=>timers.forEach(clearTimeout)); loaders.clear(); comments.clear();
    } };
  }
  global.UnTrapSummaryReading = Object.freeze({ mount });
})(globalThis);
