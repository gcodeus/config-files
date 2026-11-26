/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/** Owns the credential-free Video Summary authentication prompt. */
(function installSummaryAuthController(root) {
  root.UnTrapContentRuntime ??= {};
  if (root.UnTrapContentRuntime.summaryAuthController) return;

  let cleanups = [];
  let monitorTimer = null;
  let generation = 0;

  const MONITOR_INTERVAL_MS = 1_000;
  const MONITOR_DURATION_MS = 120_000;

  function listen(element, eventName, listener) {
    if (!element) return;
    element.addEventListener(eventName, listener);
    cleanups.push(() => element.removeEventListener(eventName, listener));
  }

  function dispose() {
    generation += 1;
    if (monitorTimer !== null) {
      root.clearTimeout(monitorTimer);
      monitorTimer = null;
    }
    for (const cleanup of cleanups.splice(0)) cleanup();
  }

  function setStatus(container, text) {
    const status = container.querySelector("#summaryAuthStatus");
    if (status) status.textContent = text;
  }

  function mount({
    container,
    authService,
    isSafari = false,
    onAuthenticated,
  } = {}) {
    dispose();
    if (!container) return dispose;
    const mountGeneration = generation;
    let resolved = false;
    let lastStatusState = "unknown";

    async function verifySession() {
      if (resolved || mountGeneration !== generation) return resolved;
      try {
        const status = await authService?.getStatus?.();
        const state = status?.state ??
          (status?.active === true ? "authenticated" : "unauthenticated");
        lastStatusState = status?.ok === true ? state : "unavailable";
        if (lastStatusState === "unavailable") {
          setStatus(container, root.UnTrapUiCopy.get("summary.authVerifying"));
          return false;
        }
        if (lastStatusState !== "authenticated") {
          setStatus(container, "");
          return false;
        }
        if (mountGeneration !== generation) return false;
        resolved = true;
        if (monitorTimer !== null) {
          root.clearTimeout(monitorTimer);
          monitorTimer = null;
        }
        await onAuthenticated?.();
        return true;
      } catch (_error) {
        lastStatusState = "unavailable";
        setStatus(container, root.UnTrapUiCopy.get("summary.authVerifying"));
        return false;
      }
    }

    function startMonitoring() {
      if (monitorTimer !== null || resolved) return;
      const deadline = Date.now() + MONITOR_DURATION_MS;
      const check = async () => {
        monitorTimer = null;
        if (await verifySession()) return;
        if (mountGeneration !== generation || Date.now() >= deadline) {
          setStatus(
            container,
            lastStatusState === "unavailable"
              ? root.UnTrapUiCopy.get("summary.authVerifyLater")
              : isSafari
              ? root.UnTrapUiCopy.get("summary.authReturnSafari")
              : "",
          );
          return;
        }
        monitorTimer = root.setTimeout(check, MONITOR_INTERVAL_MS);
      };
      monitorTimer = root.setTimeout(check, MONITOR_INTERVAL_MS);
    }

    listen(root.document, "visibilitychange", () => {
      if (root.document?.visibilityState === "visible") {
        void verifySession();
      }
    });

    listen(
      container.querySelector("#summaryOpenExtensionAuth"),
      "click",
      async (event) => {
        event.preventDefault();
        const button = event.currentTarget;
        if (button?.disabled) return;
        button.disabled = true;
        button.setAttribute("aria-busy", "true");
        button.setAttribute("data-loading", "true");
        setStatus(container, "");
        try {
          if (await verifySession()) return;
          const result = isSafari
            ? await authService?.openNativeApp()
            : await authService?.openExtensionAuth();
          if (result?.ok !== true || result?.opened !== true) {
            setStatus(
              container,
              isSafari
                ? root.UnTrapUiCopy.get("summary.authOpenApp")
                : root.UnTrapUiCopy.get("summary.authOpenToolbar"),
            );
          } else {
            setStatus(
              container,
              isSafari
                ? root.UnTrapUiCopy.get("summary.authFinishApp")
                : "",
            );
            startMonitoring();
          }
        } catch (_error) {
          setStatus(
            container,
            isSafari
              ? root.UnTrapUiCopy.get("summary.authOpenApp")
              : root.UnTrapUiCopy.get("summary.authOpenToolbar"),
          );
        } finally {
          button.disabled = false;
          button.removeAttribute("aria-busy");
          button.removeAttribute("data-loading");
        }
      },
    );

    // The panel may have been rendered from stale browser storage while a
    // valid native session already exists. Reconcile once without user input.
    void verifySession();

    return dispose;
  }

  root.addEventListener?.("pagehide", (event) => {
    if (event?.persisted !== true) dispose();
  });
  root.UnTrapContentRuntime.summaryAuthController = Object.freeze({
    mount,
    dispose,
  });
})(globalThis);
