/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/**
 * Minimal per-frame storage broker.
 * Keeps iframe runtime independent from the full content storage adapter while
 * preserving one physical browser.storage listener per frame.
 */
(function installStorageChangeBroker(root) {
  root.UnTrapContentRuntime ??= {};
  if (root.UnTrapContentRuntime.storageChangeBroker) return;

  const extensionApi = root.browser ?? root.chrome;
  if (!root.browser && extensionApi) root.browser = extensionApi;

  const listeners = new Set();
  let listening = false;

  function readLocalStorage(keys) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = (handler, value) => {
        if (settled) return;
        settled = true;
        handler(value);
      };
      const callback = (result) => {
        const message = extensionApi.runtime?.lastError?.message;
        if (message) finish(reject, new Error(message));
        else finish(resolve, result ?? {});
      };

      try {
        // Safari exposes a Promise here but can leave it pending forever in a
        // content script. Its callback still fires, so support both completion
        // channels and accept whichever settles first.
        const pending = extensionApi.storage.local.get(keys, callback);
        if (pending && typeof pending.then === "function") {
          pending.then(
            (result) => finish(resolve, result ?? {}),
            (error) => finish(reject, error),
          );
        }
      } catch (_callbackError) {
        // Firefox's browser namespace may reject callback overloads. Retry its
        // native Promise form without weakening the Safari callback path.
        try {
          Promise.resolve(extensionApi.storage.local.get(keys)).then(
            (result) => finish(resolve, result ?? {}),
            (error) => finish(reject, error),
          );
        } catch (error) {
          finish(reject, error);
        }
      }
    });
  }

  function dispatch(changes, areaName) {
    for (const listener of [...listeners]) {
      try {
        listener(changes, areaName);
      } catch (_error) {
        root.UnTrapContentDiagnostics?.count(
          "contentStorageService",
          "errors",
        );
      }
    }
  }

  function syncPhysicalListener() {
    if (!extensionApi?.storage?.onChanged) return;
    if (listeners.size > 0 && !listening) {
      extensionApi.storage.onChanged.addListener(dispatch);
      listening = true;
      root.UnTrapContentDiagnostics?.subscription(
        "contentStorageService",
        "browser-storage",
        true,
      );
    } else if (listeners.size === 0 && listening) {
      extensionApi.storage.onChanged.removeListener(dispatch);
      listening = false;
      root.UnTrapContentDiagnostics?.subscription(
        "contentStorageService",
        "browser-storage",
        false,
      );
    }
  }

  root.UnTrapContentRuntime.storageChangeBroker = {
    get(keys) {
      return readLocalStorage(keys);
    },
    subscribe(listener) {
      if (typeof listener !== "function" || listeners.has(listener)) return;
      listeners.add(listener);
      syncPhysicalListener();
    },
    unsubscribe(listener) {
      if (!listeners.delete(listener)) return;
      syncPhysicalListener();
    },
    get subscriberCount() {
      return listeners.size;
    },
    get physicalSubscriptionActive() {
      return listening;
    },
  };
})(globalThis);
