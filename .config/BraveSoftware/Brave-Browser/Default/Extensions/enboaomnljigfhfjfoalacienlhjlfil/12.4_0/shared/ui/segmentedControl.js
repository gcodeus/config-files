/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(() => {
  const mounts = new WeakMap();
  function mount(root, { signal } = {}) {
    if (!root) return;
    mounts.get(root)?.();
    const tabs = () => [...root.querySelectorAll(':scope > [role="tab"]')];
    const enabled = tab => !tab.disabled && tab.getAttribute('aria-disabled') !== 'true';
    const sync = () => {
      const items = tabs();
      const current = items.find(tab => enabled(tab) && tab.getAttribute('aria-selected') === 'true')
        ?? items.find(enabled);
      items.forEach(tab => { tab.tabIndex = tab === current ? 0 : -1; });
    };
    const click = event => {
      const tab = event.target.closest('[role="tab"]');
      if (tab?.parentElement === root && !enabled(tab)) {
        event.preventDefault(); event.stopImmediatePropagation();
      }
    };
    const keydown = event => {
      const items = tabs().filter(enabled);
      const index = items.indexOf(event.target.closest('[role="tab"]'));
      if (index < 0) return;
      const rtl = getComputedStyle(root).direction === 'rtl';
      let next;
      if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = items.length - 1;
      else if (event.key === 'ArrowRight') next = index + (rtl ? -1 : 1);
      else if (event.key === 'ArrowLeft') next = index + (rtl ? 1 : -1);
      else return;
      event.preventDefault();
      const target = items[(next + items.length) % items.length];
      target.focus({ preventScroll: true });
      target.click();
    };
    const observer = new MutationObserver(sync);
    observer.observe(root, { subtree: true, attributes: true, attributeFilter: ['aria-selected', 'disabled', 'aria-disabled'] });
    root.addEventListener('keydown', keydown);
    root.addEventListener('click', click, true);
    const destroy = () => {
      observer.disconnect();
      root.removeEventListener('keydown', keydown);
      root.removeEventListener('click', click, true);
      signal?.removeEventListener('abort', destroy);
      mounts.delete(root);
    };
    mounts.set(root, destroy);
    signal?.addEventListener('abort', destroy, { once: true });
    sync();
    return { destroy };
  }
  globalThis.UnTrapSegmentedControl = { mount };
})();
