/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function installContentPlusPromo(root) {
  if (root.UnTrapPlusPromo) return;
  root.browser ??= root.chrome;
  const plusContract = root.UnTrapShared.plusAccessContract;
  const PROMO_ID = "untrap-plus-content-filter-promo";
  const CLOSE_DURATION = 260;
  let activePromo = null;

  function resolveTheme() {
    const summaryTheme = document.querySelector(
      '[data-ut-surface="summary"][data-theme]',
    )?.dataset.theme;
    if (summaryTheme === "light" || summaryTheme === "dark") {
      return summaryTheme;
    }
    return root.matchMedia?.("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function closePromo({
    immediate = false,
    reason = "programmatic",
    restoreFocus = true,
  } = {}) {
    const state = activePromo;
    if (!state || state.closing) return;
    state.closing = true;
    state.lifecycle.abort();
    state.overlay.dataset.state = "closing";

    const finish = () => {
      if (activePromo !== state) return;
      activePromo = null;
      root.clearTimeout(state.closeTimer);
      state.overlay.remove();
      if (restoreFocus && state.restoreTarget?.isConnected) {
        state.restoreTarget.focus?.({ preventScroll: true });
      }
    };
    const reduceMotion = root.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (immediate || reduceMotion) {
      finish();
      return;
    }
    const finishOnTransition = (event) => {
      if (event.target === state.overlay || event.target === state.surface) {
        state.overlay.removeEventListener("transitionend", finishOnTransition);
        finish();
      }
    };
    state.overlay.addEventListener("transitionend", finishOnTransition);
    state.closeTimer = root.setTimeout(finish, CLOSE_DURATION);
    state.overlay.dataset.closeReason = reason;
  }

  function trapFocus(event, state) {
    if (event.key === "Escape") {
      event.preventDefault();
      closePromo({ reason: "escape" });
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = [state.closeButton, state.ctaButton].filter(
      (element) => element.isConnected,
    );
    const first = focusable[0];
    const last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus({ preventScroll: true });
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  }

  function show(details = {}) {
    if (
      details.plusFeature &&
      details.plusFeature !== plusContract.features.contentFilter
    ) return null;
    closePromo({ immediate: true, reason: "replace", restoreFocus: false });
    document.getElementById(PROMO_ID)?.remove();

    const overlay = document.createElement("div");
    overlay.id = PROMO_ID;
    overlay.className = "ut-overlay plusAccessPromoOverlay";
    overlay.dataset.utSurface = "content-plus-promo";
    overlay.dataset.theme = resolveTheme();
    overlay.dataset.utEnvironment = "host-page";
    overlay.dataset.presentation = "dialog";
    overlay.dataset.state = "opening";
    overlay.innerHTML = `
      <div class="ut-overlay__backdrop" data-ut-overlay-dismiss aria-hidden="true"></div>
      <section
        class="ut-surface plusAccessPromoDialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="${PROMO_ID}-title"
        aria-describedby="${PROMO_ID}-description"
        tabindex="-1"
      >
        <header class="ut-surface__header">
          <div class="ut-surface__heading">
            <h2 class="ut-surface__title" id="${PROMO_ID}-title" data-untrap-copy-text="contentFilter.getUnlimited">Free limit reached</h2>
            <p class="ut-surface__description" id="${PROMO_ID}-description" data-untrap-copy-text="plus.sidebarDescription">UnTrap Pro includes unlimited Content Filters.</p>
          </div>
          <button type="button" class="ut-icon-button" data-purpose="close" data-ut-overlay-close></button>
        </header>
        <footer class="ut-surface__footer ut-dialog__actions ut-button-group">
          <button type="button" class="ut-button plusAccessPromoCta" data-ut-button data-size="default" data-variant="primary"><span class="ut-button__label" data-untrap-copy-text="plus.explore">Unlock with Pro</span></button>
        </footer>
      </section>
    `;
    const lifecycle = new AbortController();
    const closeButton = overlay.querySelector("[data-ut-overlay-close]");
    const ctaButton = overlay.querySelector(".plusAccessPromoCta");
    const surface = overlay.querySelector(".ut-surface");
    root.UnTrapUiCopy.localize(overlay);
    if (details.error === "native_entitlement_unavailable") {
      const copy = plusContract.purchaseRecoveryCopy(root.UnTrapUiCopy.getLocale());
      for (const [element, value] of [
        [overlay.querySelector(".ut-surface__title"), copy.title],
        [overlay.querySelector(".ut-surface__description"), copy.message],
        [ctaButton.querySelector(".ut-button__label"), copy.cta],
      ]) {
        element.removeAttribute("data-untrap-copy-text");
        element.textContent = value;
      }
    }
    closeButton.setAttribute("aria-label", root.UnTrapUiCopy.get("common.close"));
    closeButton.innerHTML = '<span class="ut-close-icon" aria-hidden="true"></span>';
    const state = {
      closeButton,
      closeTimer: null,
      closing: false,
      ctaButton,
      lifecycle,
      overlay,
      restoreTarget: document.activeElement,
      surface,
    };
    activePromo = state;

    closeButton.addEventListener(
      "click",
      () => closePromo({ reason: "close-action" }),
      { signal: lifecycle.signal },
    );
    overlay.addEventListener(
      "pointerdown",
      (event) => {
        if (event.target.closest?.("[data-ut-overlay-dismiss]")) {
          closePromo({ reason: "backdrop" });
        }
      },
      { signal: lifecycle.signal },
    );
    document.addEventListener(
      "keydown",
      (event) => trapFocus(event, state),
      { signal: lifecycle.signal },
    );
    ctaButton.addEventListener("click", () => {
      closePromo({ reason: "cta" });
      if (root.browser.runtime.getURL("").startsWith("safari-web-extension:")) {
        root.open("untrapforyt://plus", "_blank");
        return;
      }
      void root.browser.runtime.sendMessage({
        action: plusContract.messages.action,
        command: plusContract.messages.commands.openPromo,
        details: { plusFeature: plusContract.features.contentFilter },
      });
    }, { signal: lifecycle.signal });
    document.body.appendChild(overlay);
    root.requestAnimationFrame(() => {
      if (activePromo !== state || state.closing) return;
      overlay.dataset.state = "open";
      ctaButton.focus({ preventScroll: true });
    });
    return overlay;
  }

  root.UnTrapPlusPromo = Object.freeze({ close: closePromo, show });
})(globalThis);
