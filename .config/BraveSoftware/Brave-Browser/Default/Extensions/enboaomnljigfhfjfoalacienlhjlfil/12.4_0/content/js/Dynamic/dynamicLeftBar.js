/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 */

(function () {
  const featureId = "dynamicLeftBar";
  const diagnostics = globalThis.UnTrapContentDiagnostics;
  const scope = globalThis.UnTrapContentRuntime.createLifecycleScope({
    featureId,
    diagnostics,
  });
  let observer = null;
  let flags = {};
  let flagsSignature = null;

  diagnostics?.start(featureId);

  function optionEnabled(key) {
    return flags[key] ?? false;
  }

  function collapseSidebar() {
    if (!optionEnabled("untrap_sidebar_auto_collapse_sidebar")) return;
    const app = document.querySelector("ytd-app");
    if (!app?.hasAttribute("guide-persistent-and-visible")) return;
    document
      .querySelector(
        "ytd-app[guide-persistent-and-visible] #masthead #guide-button",
      )
      ?.click();
  }

  function expandLibrary() {
    if (!optionEnabled("untrap_sidebar_auto_expand_playlists")) return;
    document
      .querySelector(
        "tp-yt-app-drawer#guide[role='navigation'] #sections #items ytd-guide-collapsible-entry-renderer:has(a[href*='feed/you']) #expander-item",
      )
      ?.click();
  }

  function expandSubscriptions() {
    if (!optionEnabled("untrap_sidebar_auto_expand_subscriptions")) return;
    const expander =
      document.querySelector(
        "tp-yt-app-drawer#guide[role='navigation'] #sections ytd-guide-section-renderer:has(a[href*='feed/guide_builder']) #expander-item",
      ) ||
      document.querySelector(
        "tp-yt-app-drawer#guide[role='navigation'] #sections ytd-guide-section-renderer:has(a[href*='/@']) #expander-item",
      );
    expander?.click();
  }

  function runActions() {
    diagnostics?.count(featureId, "actualChecks");
    diagnostics?.measureExecution(featureId, () => {
      collapseSidebar();
      expandLibrary();
      expandSubscriptions();
    });
  }

  function scheduleActions(summaries = []) {
    if (document.visibilityState === "hidden") return;
    const schedule = () => {
      diagnostics?.count(featureId, "scheduledChecks");
      if (!scope.animationFrame("left-bar-actions", runActions)) {
        diagnostics?.count(featureId, "scheduledChecks", -1);
        diagnostics?.count(featureId, "coalescedCallbacks");
      }
    };
    if (diagnostics && summaries.length > 0) {
      diagnostics.measureMutations(featureId, summaries.length, schedule);
    } else {
      schedule();
    }
  }

  function hasEnabledOption() {
    return (
      optionEnabled("untrap_sidebar_auto_collapse_sidebar") ||
      optionEnabled("untrap_sidebar_auto_expand_playlists") ||
      optionEnabled("untrap_sidebar_auto_expand_subscriptions")
    );
  }

  function startObserver() {
    if (observer || document.visibilityState === "hidden") return;
    observer = new MutationSummary({
      callback: scheduleActions,
      queries: [
        {
          element: "ytd-app",
          elementAttributes: "guide-persistent-and-visible",
        },
        {
          element: "ytd-guide-collapsible-entry-renderer",
          elementAttributes: "can-show-more",
        },
      ],
    });
    diagnostics?.observer(featureId, "left-bar-summary", true);
  }

  function stopObserver() {
    if (!observer) return;
    observer.disconnect();
    observer = null;
    diagnostics?.observer(featureId, "left-bar-summary", false);
  }

  function applyFlags(nextFlags) {
    const normalizedFlags = nextFlags ?? {};
    const nextSignature = JSON.stringify([
      normalizedFlags["untrap_sidebar_auto_collapse_sidebar"] ?? false,
      normalizedFlags["untrap_sidebar_auto_expand_playlists"] ?? false,
      normalizedFlags["untrap_sidebar_auto_expand_subscriptions"] ?? false,
    ]);
    flags = normalizedFlags;
    if (nextSignature === flagsSignature) return;
    flagsSignature = nextSignature;
    if (hasEnabledOption()) {
      startObserver();
      scheduleActions();
    } else {
      stopObserver();
      scope.cancel("animationFrame", "left-bar-actions");
    }
  }

  async function initialize() {
    const unsubscribeSnapshot = runtimeSnapshotService.subscribe((snapshot) => {
      applyFlags(snapshot.flags);
    });
    scope.visibility("left-bar-dom", {
      pause() {
        scope.cancel("animationFrame", "left-bar-actions");
        stopObserver();
      },
      resume() {
        if (!hasEnabledOption()) return;
        startObserver();
        scheduleActions();
      },
    });
    scope.onDocumentExit("page-exit", () => {
      stopObserver();
      unsubscribeSnapshot();
      scope.dispose();
      diagnostics?.stop(featureId);
    });
  }

  void initialize();
})();
