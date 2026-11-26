/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

let videoPageRuntimeController = null;

function autoTheatherModeHandler(attribute) {
  if (
    attribute === true &&
    !window.location.href.includes("youtube.com/watch")
  ) return;
  videoPageRuntimeController?.setTheaterMode(attribute === true);
}

function safe_autoExpandVideoDescription() {
  videoPageRuntimeController?.enableExpandDescription();
}

function safe_autoTheaterMode() {
  videoPageRuntimeController?.setTheaterMode(true);
}

function safe_autoDisableAutoplay() {
  videoPageRuntimeController?.enableDisableAutoplay();
}

function safe_autoShowsChaptersInSidebar() {
  videoPageRuntimeController?.enableChapterHandling();
}

function stopVideoPageRuntime() {
  videoPageRuntimeController?.stopRun();
}

function videoPageIsOpened() {
  void videoPageRuntimeController?.startFromSnapshot();
}

(function installVideoPageRuntime() {
  const diagnostics = globalThis.UnTrapContentDiagnostics;
  const createScope = globalThis.UnTrapContentRuntime.createLifecycleScope;
  const controllerScope = createScope({
    featureId: "dynamicVideoPageController",
    diagnostics,
  });
  let runScope = null;
  let runRevision = 0;
  let disposed = false;
  let chapterListenerId = 0;
  let chapterContainers = new WeakSet();
  let autoplayAttemptPending = false;
  let goals = createEmptyGoals();

  diagnostics?.start("dynamicVideoPage");

  let completedMix = null;
  let mixObservedPlayer = null;
  let mixWasEnded = false;
  const mixPlayerObserver = new MutationObserver(() => {
    reconcileMixPlayback({ target: document.querySelector("#movie_player video") });
  });

  function clearCompletedMix(stopObserving = false) {
    completedMix = null;
    if (!stopObserving) return;
    mixWasEnded = false;
    controllerScope.cancel("observer", "mix-player");
    mixObservedPlayer = null;
  }

  function observeMixPlayer(video) {
    const player = video?.tagName === "VIDEO" ? video.closest?.("#movie_player") : null;
    if (!player || player === mixObservedPlayer) return;
    controllerScope.cancel("observer", "mix-player");
    mixObservedPlayer = player;
    mixWasEnded = false;
    controllerScope.observe("mix-player", mixPlayerObserver, player, {
      attributes: true, attributeFilter: ["class"], childList: true, subtree: true,
    });
  }

  function currentMix() {
    try {
      const url = new URL(window.location.href);
      const list = url.searchParams.get("list");
      return url.pathname === "/watch" && /^RD[A-Za-z0-9_-]+$/.test(list ?? "") ? list : null;
    } catch (_error) { return null; }
  }

  function mixGuardEnabled() {
    return runtimeSnapshotService.getCurrent()?.flags?.untrap_video_page_disable_autoplay === true;
  }

  function mainVideo(target) {
    const player = target?.tagName === "VIDEO" ? target.closest?.("#movie_player") : null;
    return player && !player.classList.contains("ad-showing") &&
      !player.classList.contains("ad-interrupting") ? target : null;
  }

  function reconcileMixPlayback(event) {
    const mix = currentMix();
    if (!mixGuardEnabled() || !mix || (completedMix && completedMix !== mix)) {
      clearCompletedMix(true);
      return;
    }
    observeMixPlayer(event?.target);
    const video = mainVideo(event?.target);
    const ended = !!video && mixObservedPlayer?.classList.contains("ended-mode");
    // YouTube can enter its end screen without dispatching a media ended event.
    // Track the edge, so an intentional Replay does not immediately re-arm it.
    if (ended && !mixWasEnded) completedMix = mix;
    mixWasEnded = ended;
    if (completedMix === mix && video && !video.paused) video.pause();
  }

  function allowExplicitPlayback(event) {
    if (!event.isTrusted || !completedMix) return;
    const target = event.target;
    if (target?.closest?.("input, textarea, [contenteditable='true']")) return;
    if (event.type === "keydown") {
      const key = event.key?.toLowerCase();
      if (key === "k" || key === " " || (event.shiftKey && ["n", "p"].includes(key))) {
        clearCompletedMix();
      }
      return;
    }
    const control = target?.closest?.(".ytp-play-button, .ytp-large-play-button, .ytp-miniplayer-replay-button, .ytp-next-button, .ytp-prev-button, #movie_player video");
    const link = target?.closest?.("a[href]");
    let videoLink = false;
    if (link) {
      try {
        const url = new URL(link.getAttribute("href"), window.location.href);
        videoLink = ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname) &&
          (url.pathname === "/watch" || url.pathname.startsWith("/shorts/"));
      } catch (_error) { /* Not a video navigation. */ }
    }
    if (control || videoLink) clearCompletedMix();
  }

  // Leave YouTube's ended event intact so its replay/queue UI keeps working.
  // A Mix may advance its selected item, but the next video waits for Play.
  controllerScope.listen("mix-ended", document, "ended", event => {
    if (mainVideo(event.target) && mixGuardEnabled()) {
      completedMix = currentMix();
      observeMixPlayer(event.target);
    }
  }, true);
  for (const name of ["play", "playing"]) {
    controllerScope.listen(`mix-${name}`, document, name, reconcileMixPlayback, true);
  }
  for (const name of ["click", "keydown"]) {
    controllerScope.listen(`mix-intent-${name}`, document, name, allowExplicitPlayback, true);
  }
  controllerScope.listen("mix-route", document, "yt-navigate-finish", () => {
    reconcileMixPlayback({ target: document.querySelector("#movie_player video") });
  });
  const unsubscribeMix = runtimeSnapshotService.subscribe?.(snapshot => {
    if (snapshot?.flags?.untrap_video_page_disable_autoplay !== true) clearCompletedMix(true);
  });

  function createEmptyGoals() {
    return {
      theaterMode: false,
      expandDescription: false,
      disableAutoplay: false,
      chapterHandling: false,
    };
  }

  function hasActiveGoals() {
    return Object.values(goals).some(Boolean);
  }

  function stopObserverIfIdle() {
    if (!hasActiveGoals()) runScope?.cancel("observer", "video-dom");
  }

  function completeAfterGrace(goalName) {
    runScope?.timeout(`${goalName}-grace`, () => {
      goals[goalName] = false;
      stopObserverIfIdle();
    }, 2000);
  }

  function handleTheaterMode() {
    if (!goals.theaterMode) return;
    const theaterButton = document.querySelector(
      "ytd-watch-flexy:not([theater]) .ytp-size-button",
    );
    if (!theaterButton) return;
    theaterButton.click();
    diagnostics?.count("dynamicVideoPage", "theaterActions");
    completeAfterGrace("theaterMode");
  }

  function handleExpandDescription() {
    if (!goals.expandDescription) return;
    const expandButton = document.querySelector(
      "tp-yt-paper-button#expand:not([hidden])",
    );
    if (!expandButton) return;
    expandButton.click();
    diagnostics?.count("dynamicVideoPage", "expandActions");
    completeAfterGrace("expandDescription");
  }

  function handleDisableAutoplay() {
    if (!goals.disableAutoplay) return;
    // Mixes intentionally hide the ordinary toggle. Do not poll it forever;
    // the event-driven guard above owns automatic continuation in that context.
    if (currentMix()) {
      reconcileMixPlayback({ target: document.querySelector("#movie_player video") });
      goals.disableAutoplay = false;
      stopObserverIfIdle();
      return;
    }
    const retryWhenReady = () => runScope?.timeout(
      "disableAutoplay-check", () => {
        autoplayAttemptPending = false;
        scheduleChecks();
      }, 250,
    );
    const enabledButton = document.querySelector(
      ".ytp-button[data-tooltip-target-id='ytp-autonav-toggle-button']:has(.ytp-autonav-toggle-button[aria-checked='true'])",
    );
    if (enabledButton) {
      runScope?.cancel("timeout", "disableAutoplay-grace");
      // YouTube creates a hidden toggle before its player handlers are ready.
      // A click attempt is not evidence that autoplay was actually disabled.
      if (!autoplayAttemptPending && enabledButton.getClientRects().length > 0) {
        autoplayAttemptPending = true;
        enabledButton.click();
        diagnostics?.count("dynamicVideoPage", "autoplayActions");
      }
      retryWhenReady();
      return;
    }

    const disabledButton = document.querySelector(
      ".ytp-button[data-tooltip-target-id='ytp-autonav-toggle-button']:has(.ytp-autonav-toggle-button[aria-checked='false'])",
    );
    if (disabledButton?.getClientRects().length > 0) {
      autoplayAttemptPending = false;
      runScope?.cancel("timeout", "disableAutoplay-check");
      runScope?.timeout("disableAutoplay-grace", () => {
        const confirmed = document.querySelector(
          ".ytp-button[data-tooltip-target-id='ytp-autonav-toggle-button']:has(.ytp-autonav-toggle-button[aria-checked='false'])",
        );
        if (confirmed?.getClientRects().length > 0) {
          goals.disableAutoplay = false;
          stopObserverIfIdle();
        } else {
          scheduleChecks();
        }
      }, 2000);
    } else {
      runScope?.cancel("timeout", "disableAutoplay-grace");
      if (disabledButton) retryWhenReady();
      else runScope?.cancel("timeout", "disableAutoplay-check");
    }
  }

  function handleChapterContainers() {
    if (!goals.chapterHandling) return;
    const containers = document.querySelectorAll(
      `ytd-engagement-panel-section-list-renderer[visibility="ENGAGEMENT_PANEL_VISIBILITY_HIDDEN"][target-id="engagement-panel-macro-markers-auto-chapters"],
       ytd-engagement-panel-section-list-renderer[visibility="ENGAGEMENT_PANEL_VISIBILITY_HIDDEN"][target-id="engagement-panel-macro-markers-description-chapters"]`,
    );
    for (const container of containers) {
      if (chapterContainers.has(container)) continue;
      chapterContainers.add(container);
      const listenerId = `chapter-container-${chapterListenerId++}`;
      runScope?.listen(listenerId, container, "click", (event) => {
        const button = event.target?.closest?.("button");
        if (button?.closest?.("#visibility-button")) {
          container.setAttribute("hide", "");
        }
      });
    }
  }

  function runChecks() {
    if (!runScope) return;
    diagnostics?.count("dynamicVideoPage", "actualChecks");
    handleTheaterMode();
    handleExpandDescription();
    handleDisableAutoplay();
    handleChapterContainers();
  }

  function scheduleChecks() {
    if (!runScope || !hasActiveGoals()) return;
    diagnostics?.count("dynamicVideoPage", "scheduledChecks");
    const scheduled = runScope.animationFrame("video-check", runChecks);
    if (!scheduled) {
      diagnostics?.count("dynamicVideoPage", "scheduledChecks", -1);
      diagnostics?.count("dynamicVideoPage", "coalescedCallbacks");
    }
  }

  const videoObserver = new MutationObserver((mutations) => {
    if (diagnostics) {
      diagnostics.measureMutations(
        "dynamicVideoPage",
        mutations.length,
        scheduleChecks,
      );
    } else {
      scheduleChecks();
    }
  });

  function observeWhenReady() {
    if (!runScope || !hasActiveGoals()) return;
    if (!document.body) {
      runScope.animationFrame("body-wait", observeWhenReady);
      return;
    }
    runScope.observe("video-dom", videoObserver, document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-checked", "hidden", "theater", "visibility"],
    });
    scheduleChecks();
  }

  function ensureRun() {
    if (disposed) return false;
    if (!runScope) {
      runScope = createScope({ featureId: "dynamicVideoPage", diagnostics });
      chapterContainers = new WeakSet();
      observeWhenReady();
    }
    return true;
  }

  function enableGoal(goalName) {
    if (!ensureRun()) return;
    goals[goalName] = true;
    runScope.cancel("timeout", `${goalName}-grace`);
    observeWhenReady();
    scheduleChecks();
  }

  function setTheaterMode(enabled) {
    if (!enabled) {
      goals.theaterMode = false;
      runScope?.cancel("timeout", "theaterMode-grace");
      stopObserverIfIdle();
      return;
    }
    enableGoal("theaterMode");
  }

  function stopRun() {
    runRevision += 1;
    runScope?.dispose();
    runScope = null;
    goals = createEmptyGoals();
    autoplayAttemptPending = false;
    chapterContainers = new WeakSet();
  }

  async function startFromSnapshot() {
    stopRun();
    const revision = runRevision;
    await runtimeSnapshotService.ready;
    if (disposed || revision !== runRevision) return;

    const { flags = {} } = runtimeSnapshotService.getCurrent() ?? {};
    goals = {
      theaterMode:
        flags["untrap_video_page_auto_theater_mode"] ?? false,
      expandDescription:
        flags["untrap_video_page_auto_expand_description"] ?? false,
      disableAutoplay:
        flags["untrap_video_page_disable_autoplay"] ?? false,
      chapterHandling:
        flags["untrap_video_page_auto_shows_chapters_in_sidebar"] ?? false,
    };
    if (!hasActiveGoals()) return;
    ensureRun();
    observeWhenReady();
    scheduleChecks();
  }

  videoPageRuntimeController = {
    setTheaterMode,
    enableExpandDescription: () => enableGoal("expandDescription"),
    enableDisableAutoplay: () => enableGoal("disableAutoplay"),
    enableChapterHandling: () => enableGoal("chapterHandling"),
    startFromSnapshot,
    stopRun,
  };
  controllerScope.onDocumentExit("page-exit", () => {
    disposed = true;
    completedMix = null;
    unsubscribeMix?.();
    stopRun();
    controllerScope.dispose();
    videoPageRuntimeController = null;
    diagnostics?.stop("dynamicVideoPage");
  });
})();
