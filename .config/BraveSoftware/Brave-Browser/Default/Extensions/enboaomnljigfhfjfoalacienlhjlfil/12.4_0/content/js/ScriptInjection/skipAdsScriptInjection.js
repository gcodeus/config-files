/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function () {
  const runtime = globalThis.UnTrapContentRuntime;
  if (runtime.skipAdsInjectionLoaded) return true;
  const activation = runtime.optionalFeatureLoader;
  if (activation?.isEnabled() !== true) return false;
  const diagnostics = globalThis.UnTrapContentDiagnostics;
  const createScope = globalThis.UnTrapContentRuntime.createLifecycleScope;
  const scope = createScope({
    featureId: "skipAdsScriptInjection",
    diagnostics,
  });
  const scriptMarker = "data-untrap-skip-ads-override";
  const enabledMarker = "data-untrap-skip-ads-enabled";
  let isEnabled = false;
  let stateRevision = 0;
  let disposed = false;

  diagnostics?.start("skipAdsScriptInjection");

  function getMountTarget() {
    return document.documentElement || document.head || document.body;
  }

  function findInjectedScript() {
    return document.querySelector(`script[${scriptMarker}]`);
  }

  function updateEnabledMarker() {
    const root = document.documentElement;
    if (!root) return false;
    if (isEnabled) root.setAttribute(enabledMarker, "true");
    else root.removeAttribute(enabledMarker);
    return true;
  }

  function removePendingScript() {
    findInjectedScript()?.remove();
  }

  async function injectScript(revision) {
    if (disposed || !isEnabled || revision !== stateRevision) return;
    const mountTarget = getMountTarget();
    if (!mountTarget || !updateEnabledMarker()) {
      scope.animationFrame("mount-wait", () => injectScript(revision));
      return;
    }
    if (findInjectedScript()) return;

    const script = document.createElement("script");
    script.setAttribute(scriptMarker, "true");
    const scriptSrc = browser.runtime.getURL(
      "content/js/web-accessible-resources/skipAdsOverrideClickEvent.js",
    );

    const userAgent = globalThis.navigator?.userAgent ?? "";
    const isSafariRuntime =
      typeof isSafari === "function"
        ? isSafari()
        : userAgent.includes("Safari") &&
          !userAgent.includes("Chrome") &&
          userAgent.includes("AppleWebKit");
    if (isSafariRuntime) {
      try {
        const response = await fetch(scriptSrc);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const scriptText = await response.text();
        if (disposed || !isEnabled || revision !== stateRevision) return;
        script.textContent = `(function(){\n${scriptText}\n})();`;
        getMountTarget()?.appendChild(script);
      } catch (_error) {
        diagnostics?.count("skipAdsScriptInjection", "errors");
      }
      return;
    }

    script.src = scriptSrc;
    mountTarget.appendChild(script);
  }

  function applyState(nextValue) {
    if (disposed) return;
    isEnabled = Boolean(nextValue);
    stateRevision += 1;
    updateEnabledMarker();

    if (isEnabled) {
      void injectScript(stateRevision);
    } else {
      scope.cancel("animationFrame", "mount-wait");
      removePendingScript();
    }
  }

  const unsubscribeActivation = activation.subscribe(applyState);
  scope.onDocumentExit("page-exit", () => {
    disposed = true;
    stateRevision += 1;
    isEnabled = false;
    unsubscribeActivation();
    updateEnabledMarker();
    removePendingScript();
    scope.dispose();
    diagnostics?.stop("skipAdsScriptInjection");
  });
  runtime.skipAdsInjectionLoaded = true;
  return true;
})();
