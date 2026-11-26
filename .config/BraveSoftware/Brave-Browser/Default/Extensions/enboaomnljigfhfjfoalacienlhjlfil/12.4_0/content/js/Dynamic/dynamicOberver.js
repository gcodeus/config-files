/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

let lastLocation = location.href;

(function () {
  const diagnostics = globalThis.UnTrapContentDiagnostics;
  const documentEvents = ["yt-navigate-finish", "yt-page-data-updated"];
  const windowEvents = ["popstate", "hashchange", "pageshow"];
  let listenersAreActive = false;
  let scheduledFrameId = null;
  let hasRunInitially = false;

  diagnostics?.start("dynamicNavigation");

  function runNavigationCheck() {
    scheduledFrameId = null;
    const nextLocation = location.href;
    if (hasRunInitially && lastLocation === nextLocation) return;

    hasRunInitially = true;
    lastLocation = nextLocation;
    diagnostics?.count("dynamicNavigation", "actualChecks");
    pageIsChanged();
  }

  function scheduleNavigationCheck() {
    if (scheduledFrameId !== null) {
      diagnostics?.count("dynamicNavigation", "coalescedCallbacks");
      return;
    }

    diagnostics?.count("dynamicNavigation", "scheduledChecks");
    scheduledFrameId = requestAnimationFrame(runNavigationCheck);
  }

  function startNavigationListeners() {
    if (listenersAreActive) return;
    listenersAreActive = true;

    for (const eventName of documentEvents) {
      document.addEventListener(eventName, scheduleNavigationCheck);
    }
    for (const eventName of windowEvents) {
      window.addEventListener(eventName, scheduleNavigationCheck);
    }
    // Mobile YouTube's History API navigation does not consistently emit the
    // desktop yt-* events. Observe committed entries without polling the DOM.
    window.navigation?.addEventListener("currententrychange", scheduleNavigationCheck);

    scheduleNavigationCheck();
  }

  function stopNavigationListeners() {
    if (!listenersAreActive) return;
    listenersAreActive = false;

    for (const eventName of documentEvents) {
      document.removeEventListener(eventName, scheduleNavigationCheck);
    }
    for (const eventName of windowEvents) {
      window.removeEventListener(eventName, scheduleNavigationCheck);
    }
    window.navigation?.removeEventListener("currententrychange", scheduleNavigationCheck);
    if (scheduledFrameId !== null) {
      cancelAnimationFrame(scheduledFrameId);
      scheduledFrameId = null;
    }
    diagnostics?.stop("dynamicNavigation");
  }

  // Compatibility surface used by contentStyleService during SPA navigation.
  globalThis.runContentChangesObserver = {
    observe: startNavigationListeners,
    disconnect: stopNavigationListeners,
  };

  async function initializeNavigation() {
    diagnostics?.count("dynamicNavigation", "storageReads");
    const result = await storageService.get(
      getConstNotSyncing.notSyncingState,
    );
    const notSyncingState = result[getConstNotSyncing.notSyncingState] ?? {};
    const isEnabled =
      notSyncingState[getConstNotSyncing.extensionIsEnabledData] ?? true;

    if (isEnabled) startNavigationListeners();
  }

  void initializeNavigation();
})();

// Detect page where should run an action

function pageIsChanged() {
  if (typeof stopVideoPageRuntime === "function") stopVideoPageRuntime();
  if (typeof stopChannelPageRuntime === "function") stopChannelPageRuntime();

  const urlWithoutParameters =
    location.protocol + "//" + location.host + location.pathname;
  const locationHref = location.href;

  // Search Page
  if (locationHref.includes(searchPageUrlPart)) {
    searchPageIsOpened();

    // Video Page
  } else if (locationHref.includes(videoPageUrlPart)) {
    videoPageIsOpened();

    // Shorts Page
  } else if (shortsPageRegex.test(locationHref)) {
    shortsPageIsOpened();

    // Channel Page
  } else if (
    locationHref.includes(channelPageUrlPart1) ||
    locationHref.includes(channelPageUrlPart2)
  ) {
    channelPagesIsOpened();

    // Home Page
  } else if (
    urlWithoutParameters == homePageUrlPartDesktop ||
    urlWithoutParameters == homePageUrlPartMobile
  ) {
    homePageIsOpened();
  }
}
