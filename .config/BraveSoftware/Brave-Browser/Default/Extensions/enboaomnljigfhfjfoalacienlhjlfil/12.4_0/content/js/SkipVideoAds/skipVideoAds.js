/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function () {
  const runtime = globalThis.UnTrapContentRuntime;
  if (runtime.skipVideoAdsLoaded) return runtime.skipAdsInjectionLoaded === true;
  const activation = runtime.optionalFeatureLoader;
  if (activation?.isEnabled() !== true) return false;
  const diagnostics = globalThis.UnTrapContentDiagnostics;
  const createScope = globalThis.UnTrapContentRuntime.createLifecycleScope;
  const controllerScope = createScope({
    featureId: "skipVideoAdsController",
    diagnostics,
  });
  const observerConfig = {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["class"],
  };
  let featureScope = null;
  let isSkipVideoAds = false;
  let stateRevision = 0;
  let controllerDisposed = false;

  diagnostics?.start("skipVideoAds");

  function dispatchSkipClick(skipButton) {
    const skipButtonText = skipButton.querySelector(
      "div.ytp-ad-skip-button-text",
    );
    const clickTarget =
      skipButtonText && skipButtonText.style.display !== "none"
        ? skipButtonText
        : skipButton;

    clickTarget.dispatchEvent(
      new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
        view: window,
      }),
    );
    diagnostics?.count("skipVideoAds", "skipActions");
  }

  function handleVideoAd() {
    if (!isSkipVideoAds) return;
    diagnostics?.count("skipVideoAds", "actualChecks");

    const videoContainer = document.querySelector(".html5-video-player");
    if (!videoContainer) return;

    if (!videoContainer.classList.contains("ad-showing")) return;

    // Skip is best-effort. Never hide the player or its controls while waiting
    // for a provider transition: a non-seekable ad can remain here indefinitely.

    const youtubeVideo = videoContainer.querySelector("video");
    const youtubeVideoDuration = youtubeVideo?.duration;
    if (
      youtubeVideo &&
      Number.isFinite(youtubeVideoDuration) &&
      youtubeVideoDuration > 0
    ) {
      try {
        youtubeVideo.currentTime = youtubeVideoDuration;
      } catch (_error) {
        diagnostics?.count("skipVideoAds", "errors");
      }
    }

    const skipButton = document.querySelector(
      "button.ytp-ad-skip-button, button.ytp-ad-skip-button-modern, button.ytp-skip-ad-button",
    );
    if (skipButton) {
      try { dispatchSkipClick(skipButton); }
      catch (_error) { diagnostics?.count("skipVideoAds", "errors"); }
    }
  }

  function scheduleAdCheck() {
    if (!featureScope || !isSkipVideoAds) return;
    diagnostics?.count("skipVideoAds", "scheduledChecks");
    const scheduled = featureScope.animationFrame("ad-check", handleVideoAd);
    if (!scheduled) {
      diagnostics?.count("skipVideoAds", "scheduledChecks", -1);
      diagnostics?.count("skipVideoAds", "coalescedCallbacks");
    }
  }

  const videoAdsObserver = new MutationObserver((mutations) => {
    if (diagnostics) {
      diagnostics.measureMutations(
        "skipVideoAds",
        mutations.length,
        scheduleAdCheck,
      );
    } else {
      scheduleAdCheck();
    }
  });

  function startObserverWhenReady() {
    if (!featureScope || !isSkipVideoAds) return;
    if (!document.body) {
      featureScope.animationFrame("body-wait", startObserverWhenReady);
      return;
    }

    featureScope.observe(
      "video-ads",
      videoAdsObserver,
      document.body,
      observerConfig,
    );
    scheduleAdCheck();
  }

  function stopFeatureScope() {
    featureScope?.dispose();
    featureScope = null;
  }

  function applyState(nextValue) {
    if (controllerDisposed) return;
    isSkipVideoAds = Boolean(nextValue);
    stateRevision += 1;

    if (isSkipVideoAds) {
      if (!featureScope) {
        featureScope = createScope({ featureId: "skipVideoAds", diagnostics });
      }
      startObserverWhenReady();
      scheduleAdCheck();
    } else {
      stopFeatureScope();
    }
  }

  controllerScope.subscribe(
    "runtime-message",
    browser.runtime.onMessage,
    (message) => {
      if (message.action === "skipYoutubeVideoAds") {
        // Legacy messages have no revision; the current activation state stays authoritative.
        applyState(activation.isEnabled());
      }
    },
  );
  controllerScope.onDocumentExit("page-exit", () => {
    controllerDisposed = true;
    stateRevision += 1;
    unsubscribeActivation();
    stopFeatureScope();
    controllerScope.dispose();
    diagnostics?.stop("skipVideoAds");
  });

  const unsubscribeActivation = activation.subscribe(applyState);
  runtime.skipVideoAdsLoaded = true;
  return runtime.skipAdsInjectionLoaded === true;
})();
