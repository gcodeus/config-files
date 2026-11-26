import { passwordVisibilityCopy } from './passwordVisibilityCopy.js';

/** Enhance native inputs without replacing their values, validation or listeners. */
export function mountPasswordVisibility(root, { locale = () => root.ownerDocument.documentElement.lang || navigator.language } = {}) {
  const entries = new Map();
  const controller = new AbortController();
  const doc = root.ownerDocument;
  function paint(input, entry) {
    const enabled = input.dataset.passwordVisibility !== 'off';
    if ((!enabled || input.hidden) && entry.revealed) {
      input.type = enabled ? 'password' : input.type;
      entry.revealed = false;
    }
    if (entry.wrapper.hidden !== input.hidden) entry.wrapper.hidden = input.hidden;
    if (entry.button.hidden !== !enabled) entry.button.hidden = !enabled;
    if (entry.button.disabled !== input.disabled) entry.button.disabled = input.disabled;
    entry.wrapper.classList.toggle('ut-password-field--enabled', enabled);
    const visible = input.type === 'text' && enabled;
    entry.button.setAttribute('aria-label', passwordVisibilityCopy(locale())[visible ? 1 : 0]);
    entry.button.setAttribute('aria-pressed', String(visible));
    entry.slash.style.display = visible ? 'none' : '';
  }
  function refresh() {
    root.querySelectorAll('input[type="password"]').forEach(input => {
      if (entries.has(input) || input.closest('.ut-password-field')) return;
      const wrapper = doc.createElement('div');
      wrapper.className = 'ut-password-field';
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'ut-password-field__toggle';
      button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path data-slash d="m3 3 18 18"/></svg>';
      input.before(wrapper);
      wrapper.append(input, button);
      const entry = { wrapper, button, slash: button.querySelector('[data-slash]'), revealed: false };
      entries.set(input, entry);
      button.addEventListener('click', () => {
        if (input.disabled || input.dataset.passwordVisibility === 'off') return;
        const start = input.selectionStart, end = input.selectionEnd;
        input.type = input.type === 'password' ? 'text' : 'password';
        entry.revealed = input.type === 'text';
        if (start !== null) input.setSelectionRange(start, end);
        paint(input, entry);
      }, { signal: controller.signal });
    });
    for (const [input, entry] of entries) {
      if (!root.contains(input)) { entries.delete(input); continue; }
      paint(input, entry);
    }
  }
  const observer = new MutationObserver(refresh);
  refresh();
  observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['type', 'hidden', 'disabled', 'data-password-visibility'] });
  return { refresh, destroy() {
    observer.disconnect(); controller.abort();
    for (const [input, entry] of entries) {
      if (entry.revealed) input.type = 'password';
      entry.wrapper.replaceWith(input);
    }
    entries.clear();
  } };
}
