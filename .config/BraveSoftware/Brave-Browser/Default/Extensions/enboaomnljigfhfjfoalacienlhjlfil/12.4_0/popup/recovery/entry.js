/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function () {
  const panel = document.getElementById("untrap-recovery-entry");
  if (!panel) return;
  let ready = false, disposed = false;
  const show = () => {
    if (disposed) return;
    clearTimeout(timer);
    for (const element of panel.querySelectorAll("[data-recovery-copy]")) {
      element.textContent = globalThis.UnTrapRecoveryCopy(element.dataset.recoveryCopy);
    }
    panel.hidden = false;
  };
  const timer = setTimeout(() => { if (!ready) show(); }, 30000);
  window.addEventListener("untrap:popup-ready", () => { ready = true; clearTimeout(timer); panel.hidden = true; });
  window.addEventListener("untrap:popup-failed", show);
  window.addEventListener("error", () => { if (!ready) show(); }, true);
  panel.querySelector("button").addEventListener("click", () => { panel.hidden = true; });
  panel.querySelector("a").addEventListener("click", event => {
    const api = globalThis.browser ?? globalThis.chrome;
    if (!api?.runtime?.openOptionsPage) return;
    event.preventDefault();
    const fallback = () => { if (!disposed) window.location.assign(panel.querySelector("a").href); };
    try { Promise.resolve(api.runtime.openOptionsPage()).catch(fallback); }
    catch (_error) { fallback(); }
  });
  window.addEventListener("pagehide", event => {
    if (!event.persisted) { disposed = true; clearTimeout(timer); }
  });
})();
