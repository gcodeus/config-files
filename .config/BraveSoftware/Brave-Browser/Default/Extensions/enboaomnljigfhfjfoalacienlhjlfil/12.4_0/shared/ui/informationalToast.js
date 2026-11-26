/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/** UnTrapGroup — reusable, non-blocking informational feedback. */
export function createInformationalToast({ documentRef = document, message, closeLabel = 'Dismiss notification', duration = 5000 }) {
  const root = documentRef.createElement('section');
  root.className = 'ut-toast-region';
  const toast = documentRef.createElement('div');
  toast.className = 'ut-toast';
  const icon = documentRef.createElement('span');
  icon.className = 'ut-toast__icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/></svg>';
  const content = documentRef.createElement('p');
  content.className = 'ut-toast__description';
  content.setAttribute('role', 'status');
  content.setAttribute('aria-live', 'polite');
  content.setAttribute('aria-atomic', 'true');
  const close = documentRef.createElement('button');
  close.className = 'ut-icon-button ut-toast__close';
  close.type = 'button';
  close.setAttribute('aria-label', closeLabel);
  close.innerHTML = '<span class="ut-close-icon" aria-hidden="true"></span>';
  toast.append(icon, content, close);root.append(toast);
  (documentRef.body ?? documentRef.documentElement).append(root);
  let timer, started, remaining = duration, hovered = false, focused = false, destroyed = false;
  function destroy() { destroyed = true; clearTimeout(timer); root.remove(); }
  function dismiss() {
    if (destroyed) return;
    clearTimeout(timer);
    root.dataset.state = 'closing';
    timer = setTimeout(destroy, documentRef.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 130);
  }
  function schedule() {
    clearTimeout(timer);
    if (destroyed || hovered || focused || root.dataset.state === 'closing') return;
    started = Date.now();timer = setTimeout(dismiss, remaining);
  }
  function pause() { if (!hovered && !focused && started) remaining = Math.max(0, remaining - (Date.now() - started));clearTimeout(timer); }
  root.addEventListener('pointerenter', () => { pause();hovered = true; });
  root.addEventListener('pointerleave', () => { hovered = false;schedule(); });
  root.addEventListener('focusin', () => { pause();focused = true; });
  root.addEventListener('focusout', event => { if (!root.contains(event.relatedTarget)) { focused = false;schedule(); } });
  close.addEventListener('click', destroy);
  function update(nextMessage) {
    if (destroyed) return false;
    delete root.dataset.state;
    if (content.textContent !== nextMessage) content.textContent = nextMessage;
    remaining = duration;schedule();return true;
  }
  update(message);
  return { root, update, destroy };
}
