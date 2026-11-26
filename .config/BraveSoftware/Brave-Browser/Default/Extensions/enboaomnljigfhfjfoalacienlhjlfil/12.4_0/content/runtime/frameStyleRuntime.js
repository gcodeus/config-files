/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/**
 * Applies the immutable runtime CSS snapshot inside YouTube child frames.
 * The full content application intentionally remains top-frame-only; embeds
 * need only the small snapshot subscriber and a single style element.
 */
(function installFrameStyleRuntime(root) {
  // Firefox content-script globals are distinct from their Window proxy.
  const frameWindow = root.window ?? root;
  root.UnTrapContentRuntime ??= {};
  if (root.UnTrapContentRuntime.frameStyleRuntime || frameWindow.top === frameWindow) return;

  const runtimeSnapshotService = root.runtimeSnapshotService;
  if (!runtimeSnapshotService) return;

  const styleAttribute = "data-untrap-frame-runtime-styles";
  let pendingCss = "";
  let retryRegistered = false;
  let enabled = false;
  let stateRevision = 0;
  let disposed = false;
  const storageBroker = root.UnTrapContentRuntime.storageChangeBroker;
  const localKey = "untrap_not_syncing_state";
  const enabledKey = "untrap_global_enable";

  function retryPendingCss() {
    retryRegistered = false;
    applyPendingCss();
  }

  function applyPendingCss() {
    if (disposed || !enabled) {
      if (retryRegistered) {
        root.document.removeEventListener("readystatechange", retryPendingCss);
        retryRegistered = false;
      }
      root.document.querySelector(`style[${styleAttribute}]`)?.remove();
      return true;
    }
    const mountTarget = root.document.head || root.document.documentElement;
    if (!mountTarget) {
      if (!retryRegistered) {
        retryRegistered = true;
        root.document.addEventListener("readystatechange", retryPendingCss, {
          once: true,
        });
      }
      return false;
    }

    let style = root.document.querySelector(`style[${styleAttribute}]`);
    if (!style) {
      style = root.document.createElement("style");
      style.setAttribute(styleAttribute, "");
      mountTarget.appendChild(style);
    }
    style.textContent = pendingCss;
    return true;
  }

  function applySnapshot(snapshot) {
    if (disposed) return;
    pendingCss = typeof snapshot?.css === "string" ? snapshot.css : "";
    applyPendingCss();
  }

  const unsubscribe = runtimeSnapshotService.subscribe(applySnapshot);
  function storageChanged(changes, areaName) {
    if (disposed || areaName !== "local" || !changes[localKey]) return;
    stateRevision += 1;
    enabled = changes[localKey].newValue?.[enabledKey] ?? true;
    applyPendingCss();
  }
  storageBroker?.subscribe(storageChanged);
  const initialRevision = stateRevision;
  void storageBroker?.get(localKey).then(store => {
    if (disposed || initialRevision !== stateRevision) return;
    enabled = store[localKey]?.[enabledKey] ?? true;
    applyPendingCss();
  }).catch(() => { /* Keep effects off until persisted state is available. */ });
  root.UnTrapContentRuntime.frameStyleRuntime = {
    applySnapshot,
    unsubscribe() {
      disposed = true;
      unsubscribe();
      storageBroker?.unsubscribe(storageChanged);
      applyPendingCss();
    },
    get styleAttribute() {
      return styleAttribute;
    },
  };
})(globalThis);
