/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function () {
  const diagnostics = globalThis.UnTrapContentDiagnostics;
  const createScope = globalThis.UnTrapContentRuntime.createLifecycleScope;
  const scope = createScope({
    featureId: "videoQualityScriptInjection",
    diagnostics,
  });
  const scriptMarker = "data-untrap-video-quality-script";
  const loadedMarker = "data-untrap-video-quality-loaded";
  const qualityFlag = runtimeSnapshotService.flagKeys.videoQuality;
  let videoQuality = "auto";
  let stateRevision = 0;
  let disposed = false;

  diagnostics?.start("videoQualityScriptInjection");

  function getMountTarget() {
    return document.documentElement || document.head || document.body;
  }

  function findInjectedScript() {
    return document.querySelector(`script[${scriptMarker}]`);
  }

  function removePendingScript() {
    const script = findInjectedScript();
    if (script && !script.hasAttribute(loadedMarker)) script.remove();
  }

  function postCurrentQuality() {
    if (disposed) return;
    window.postMessage(
      { type: "SET_VIDEO_QUALITY", videoQuality },
      "*",
    );
  }

  async function injectScript(revision) {
    if (disposed || videoQuality === "auto" || revision !== stateRevision) {
      return;
    }

    const mountTarget = getMountTarget();
    if (!mountTarget) {
      scope.animationFrame("mount-wait", () => injectScript(revision));
      return;
    }

    if (findInjectedScript()) {
      postCurrentQuality();
      return;
    }

    const script = document.createElement("script");
    script.setAttribute(scriptMarker, "true");
    const scriptSrc = browser.runtime.getURL(
      "content/js/web-accessible-resources/setVideoQuality.js",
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
        if (
          disposed ||
          videoQuality === "auto" ||
          revision !== stateRevision
        ) return;
        script.textContent = `(function(){\n${scriptText}\n})();`;
        getMountTarget()?.appendChild(script);
        script.setAttribute(loadedMarker, "true");
        postCurrentQuality();
      } catch (_error) {
        diagnostics?.count("videoQualityScriptInjection", "errors");
      }
      return;
    }

    script.addEventListener("load", () => {
      script.setAttribute(loadedMarker, "true");
      postCurrentQuality();
    }, { once: true });
    script.src = scriptSrc;
    mountTarget.appendChild(script);
  }

  function applyQuality(nextValue) {
    if (disposed || typeof nextValue !== "string") return;
    videoQuality = nextValue;
    stateRevision += 1;

    if (videoQuality === "auto") {
      scope.cancel("animationFrame", "mount-wait");
      removePendingScript();
      postCurrentQuality();
    } else {
      void injectScript(stateRevision);
    }
  }

  function handleRuntimeSnapshot(snapshot) {
    applyQuality(snapshot.flags?.[qualityFlag] ?? "auto");
  }

  const unsubscribeSnapshot = runtimeSnapshotService.subscribe(
    handleRuntimeSnapshot,
  );

  scope.subscribe("runtime-message", browser.runtime.onMessage, (message) => {
    if (message.action === "setYoutubeVideoQuality") {
      applyQuality(message.videoQuality);
      postCurrentQuality();
    }
  });
  scope.listen("window-message", window, "message", (event) => {
    if (event.source === window && event.data?.type === "REQUEST_VIDEO_QUALITY") {
      postCurrentQuality();
    }
  });
  scope.onDocumentExit("page-exit", () => {
    disposed = true;
    stateRevision += 1;
    unsubscribeSnapshot();
    removePendingScript();
    scope.dispose();
    diagnostics?.stop("videoQualityScriptInjection");
  });

})();
