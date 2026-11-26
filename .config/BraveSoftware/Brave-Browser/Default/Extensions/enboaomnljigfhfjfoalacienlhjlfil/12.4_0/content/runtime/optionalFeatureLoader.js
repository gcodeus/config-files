/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function () {
  const runtime = globalThis.UnTrapContentRuntime;
  if (runtime.optionalFeatureLoader) return;
  const service = runtimeSnapshotService;
  const diagnostics = globalThis.UnTrapContentDiagnostics;
  const scope = runtime.createLifecycleScope({ featureId: "optionalFeatureLoader", diagnostics });
  let enabled = false;
  let loading = false;
  let loaded = false;
  let disposed = false;
  let attempts = 0;
  const subscribers = new Set();
  const broker = runtime.storageChangeBroker;
  const localKey = "untrap_not_syncing_state";
  let globalEnabled = false;
  let localRevision = 0;

  function isEnabled() {
    return !disposed && globalEnabled && service.getCurrent()?.flags?.[service.flagKeys.skipVideoAds] === true;
  }
  runtime.optionalFeatureLoader = {
    isEnabled,
    subscribe(listener) {
      subscribers.add(listener);
      listener(isEnabled());
      return () => subscribers.delete(listener);
    },
  };

  function request() {
    if (disposed || !enabled || loading || loaded || attempts >= 2) return;
    const snapshot = service.getCurrent();
    if (!Number.isSafeInteger(snapshot?.revision)) return;
    loading = true;
    attempts += 1;
    diagnostics?.count("optionalFeatureLoader", "requestsStarted");
    let settled = false;
    function finish(response) {
      if (settled) return;
      settled = true;
      scope.cancel("timeout", "load-deadline");
      loading = false;
      if (disposed) return;
      loaded = response?.ok === true && response.feature === "skipVideoAds";
      if (!loaded) {
        diagnostics?.count("optionalFeatureLoader", "errors");
        if (enabled) scope.timeout("retry", request, 250);
      }
    }
    scope.timeout("load-deadline", () => finish(null), 3000);
    try {
      // Promise form is supported by the project's Chromium, Firefox and
      // Safari baselines. A deadline also bounds an abandoned worker channel.
      Promise.resolve(browser.runtime.sendMessage({
        action: "untrapLoadOptionalContentFeature", feature: "skipVideoAds", revision: snapshot.revision,
      })).then(finish, () => finish(null));
    } catch (_) { finish(null); }
  }

  function reconcile() {
    const next = isEnabled();
    if (next && !enabled) attempts = 0;
    const changed = next !== enabled;
    enabled = next;
    if (changed) for (const listener of [...subscribers]) {
      try { listener(enabled); }
      catch (_) { diagnostics?.count("optionalFeatureLoader", "errors"); }
    }
    if (enabled) request();
    else scope.cancel("timeout", "retry");
  }
  const unsubscribe = service.subscribe(reconcile);
  function localChanged(changes, area) {
    if (disposed || area !== "local" || !changes[localKey]) return;
    localRevision += 1;
    globalEnabled = changes[localKey].newValue?.untrap_global_enable ?? true;
    reconcile();
  }
  broker?.subscribe(localChanged);
  const initialRevision = localRevision;
  void Promise.resolve().then(() => broker?.get(localKey)).then(store => {
    if (disposed || initialRevision !== localRevision || !store) return;
    globalEnabled = store[localKey]?.untrap_global_enable ?? true;
    reconcile();
  }).catch(() => { diagnostics?.count("optionalFeatureLoader", "errors"); });
  scope.onDocumentExit("exit", () => {
    disposed = true;
    reconcile();
    unsubscribe();
    broker?.unsubscribe(localChanged);
    subscribers.clear();
    scope.dispose();
  });
})();
