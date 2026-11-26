/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

let blockedCarousel = null;
let shortsScrollController = null;

function blockScroll(event) {
  event.stopImmediatePropagation();
  event.preventDefault();
}

function setupScrollBlock() {
  shortsScrollController?.scheduleCheck();
}

function removeScrollBlock() {
  shortsScrollController?.removeBlock();
}

function validateDisableShortBlockHandler(nextValue) {
  if (typeof nextValue === "boolean") {
    shortsScrollController?.applyState(nextValue);
  } else {
    void shortsScrollController?.refreshState();
  }
}

(function installShortsScrollController() {
  const diagnostics = globalThis.UnTrapContentDiagnostics;
  const createScope = globalThis.UnTrapContentRuntime.createLifecycleScope;
  const controllerScope = createScope({
    featureId: "disableInfinityScrollShortsController",
    diagnostics,
  });
  const observerConfig = { childList: true, subtree: true };
  let featureScope = null;
  let carouselScope = null;
  let isEnabled = false;
  let stateRevision = 0;
  let disposed = false;

  diagnostics?.start("disableInfinityScrollShorts");

  function removeBlock() {
    carouselScope?.dispose();
    carouselScope = null;
    blockedCarousel = null;
  }

  function attachBlock(carousel) {
    if (carousel === blockedCarousel) return;
    removeBlock();
    blockedCarousel = carousel;
    carouselScope = createScope({
      featureId: "disableInfinityScrollShortsCarousel",
      diagnostics,
    });
    carouselScope.listen(
      "wheel",
      carousel,
      "wheel",
      blockScroll,
      { capture: true, passive: false },
    );
    carouselScope.listen(
      "touchmove",
      carousel,
      "touchmove",
      blockScroll,
      { capture: true, passive: false },
    );
  }

  function checkCarousel() {
    diagnostics?.count("disableInfinityScrollShorts", "actualChecks");
    if (!isEnabled || !window.location.href.includes("/shorts")) {
      removeBlock();
      return;
    }

    const carousel = document.querySelector("#carousel-scrollable-wrapper");
    if (carousel) attachBlock(carousel);
    else removeBlock();
  }

  function scheduleCheck() {
    if (!featureScope || !isEnabled) return;
    diagnostics?.count("disableInfinityScrollShorts", "scheduledChecks");
    const scheduled = featureScope.animationFrame(
      "carousel-check",
      checkCarousel,
    );
    if (!scheduled) {
      diagnostics?.count(
        "disableInfinityScrollShorts",
        "scheduledChecks",
        -1,
      );
      diagnostics?.count("disableInfinityScrollShorts", "coalescedCallbacks");
    }
  }

  const shortsObserver = new MutationObserver((mutations) => {
    if (diagnostics) {
      diagnostics.measureMutations(
        "disableInfinityScrollShorts",
        mutations.length,
        scheduleCheck,
      );
    } else {
      scheduleCheck();
    }
  });

  function startWhenReady() {
    if (!featureScope || !isEnabled) return;
    if (!document.body) {
      featureScope.animationFrame("body-wait", startWhenReady);
      return;
    }

    featureScope.observe(
      "shorts-dom",
      shortsObserver,
      document.body,
      observerConfig,
    );
    scheduleCheck();
  }

  function stopFeature() {
    featureScope?.dispose();
    featureScope = null;
    removeBlock();
  }

  function applyState(nextValue) {
    if (disposed) return;
    isEnabled = Boolean(nextValue);
    stateRevision += 1;

    if (!isEnabled) {
      stopFeature();
      return;
    }

    if (!featureScope) {
      featureScope = createScope({
        featureId: "disableInfinityScrollShorts",
        diagnostics,
      });
      featureScope.listen(
        "yt-navigate-finish",
        document,
        "yt-navigate-finish",
        scheduleCheck,
      );
      featureScope.listen("popstate", window, "popstate", scheduleCheck);
      featureScope.listen("pageshow", window, "pageshow", scheduleCheck);
    }
    startWhenReady();
    scheduleCheck();
  }

  async function refreshState() {
    if (disposed) return;
    await runtimeSnapshotService.ready;
    const { flags = {} } = runtimeSnapshotService.getCurrent() ?? {};
    applyState(
      flags["untrap_shorts_page_disable_exclude_scrolling"] ?? false,
    );
  }

  const unsubscribeSnapshot = runtimeSnapshotService.subscribe((snapshot) => {
    applyState(
      snapshot.flags?.["untrap_shorts_page_disable_exclude_scrolling"] ?? false,
    );
  });

  shortsScrollController = {
    applyState,
    refreshState,
    removeBlock,
    scheduleCheck,
  };
  controllerScope.onDocumentExit("page-exit", () => {
    disposed = true;
    stateRevision += 1;
    unsubscribeSnapshot();
    stopFeature();
    controllerScope.dispose();
    shortsScrollController = null;
    diagnostics?.stop("disableInfinityScrollShorts");
  });

  void refreshState();
})();
