/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/**
 * Shared zero-build observer for features reacting to YouTube media elements.
 */
(function installMediaRuntimeObserver(root) {
  root.UnTrapContentRuntime ??= {};
  if (root.UnTrapContentRuntime.mediaRuntimeObserver) return;

  const diagnostics = root.UnTrapContentDiagnostics;
  const createScope = root.UnTrapContentRuntime.createLifecycleScope;
  const subscribers = new Map();
  let scope = null;

  diagnostics?.start("mediaRuntimeObserver");

  function flush() {
    if (!scope || subscribers.size === 0) return;
    diagnostics?.count("mediaRuntimeObserver", "actualChecks");
    const execute = () => {
      const videos = Array.from(document.querySelectorAll("video"));
      const snapshot = { videos, primaryVideo: videos[0] ?? null };
      for (const callback of [...subscribers.values()]) callback(snapshot);
    };
    if (diagnostics?.measureExecution) {
      diagnostics.measureExecution("mediaRuntimeObserver", execute);
    } else {
      execute();
    }
  }

  function schedule() {
    if (
      !scope ||
      subscribers.size === 0 ||
      document.visibilityState === "hidden"
    ) return;
    diagnostics?.count("mediaRuntimeObserver", "scheduledChecks");
    const scheduled = scope.animationFrame("media-check", flush);
    if (!scheduled) {
      diagnostics?.count("mediaRuntimeObserver", "scheduledChecks", -1);
      diagnostics?.count("mediaRuntimeObserver", "coalescedCallbacks");
    }
  }

  function isVideoElement(node) {
    return node?.tagName === "VIDEO";
  }

  function containsVideo(node) {
    if (isVideoElement(node)) return true;
    return Boolean(node?.querySelector?.("video"));
  }

  function hasRelevantMutation(mutations) {
    for (const mutation of mutations) {
      if (mutation.type === "attributes") {
        if (isVideoElement(mutation.target)) return true;
        continue;
      }
      for (const node of [...(mutation.addedNodes ?? []), ...(mutation.removedNodes ?? [])]) {
        if (containsVideo(node)) return true;
      }
    }
    return false;
  }

  const observer = new MutationObserver((mutations) => {
    const scheduleIfRelevant = () => {
      if (hasRelevantMutation(mutations)) schedule();
    };
    if (diagnostics) {
      diagnostics.measureMutations(
        "mediaRuntimeObserver",
        mutations.length,
        scheduleIfRelevant,
      );
    } else {
      scheduleIfRelevant();
    }
  });

  function startWhenReady() {
    if (!scope || subscribers.size === 0) return;
    if (document.visibilityState === "hidden") return;
    if (!document.body) {
      scope.animationFrame("body-wait", startWhenReady);
      return;
    }
    scope.observe("media-dom", observer, document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["controls"],
    });
    schedule();
  }

  function pauseForHiddenPage() {
    if (!scope) return;
    scope.cancel("animationFrame", "body-wait");
    scope.cancel("animationFrame", "media-check");
    scope.cancel("observer", "media-dom");
  }

  function syncVisibility() {
    if (document.visibilityState === "hidden") {
      pauseForHiddenPage();
      return;
    }
    startWhenReady();
  }

  function ensureStarted() {
    if (scope) return;
    scope = createScope({ featureId: "mediaRuntimeObserver", diagnostics });
    scope.listen(
      "yt-navigate-finish",
      document,
      "yt-navigate-finish",
      schedule,
    );
    scope.listen("pageshow", window, "pageshow", syncVisibility);
    scope.listen(
      "visibilitychange",
      document,
      "visibilitychange",
      syncVisibility,
    );
    scope.listen("pagehide", window, "pagehide", pauseForHiddenPage);
    startWhenReady();
  }

  function stopIfIdle() {
    if (subscribers.size !== 0) return;
    scope?.dispose();
    scope = null;
  }

  root.UnTrapContentRuntime.mediaRuntimeObserver = {
    subscribe(id, callback) {
      if (typeof callback !== "function") return () => {};
      subscribers.set(id, callback);
      ensureStarted();
      schedule();
      return () => {
        if (subscribers.get(id) === callback) subscribers.delete(id);
        stopIfIdle();
      };
    },

    requestCheck: schedule,

    get subscriberCount() {
      return subscribers.size;
    },
  };
})(globalThis);
