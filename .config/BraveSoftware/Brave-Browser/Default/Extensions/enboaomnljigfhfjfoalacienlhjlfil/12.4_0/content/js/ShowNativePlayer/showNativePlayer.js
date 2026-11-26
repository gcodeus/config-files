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
  const mediaObserver = globalThis.UnTrapContentRuntime.mediaRuntimeObserver;
  const controllerScope = createScope({
    featureId: "showNativePlayerController",
    diagnostics,
  });
  let unsubscribeMedia = null;
  const nativePlayerFlag = runtimeSnapshotService.flagKeys.showNativePlayer;
  let isShowNativeVideoPlayer = false;
  let stateRevision = 0;
  let controllerDisposed = false;
  const ownedControls = new Set();

  function releaseControls(video) {
    if (video.controls === true) video.controls = false;
    ownedControls.delete(video);
  }

  function restoreOwnedControls() {
    for (const video of ownedControls) releaseControls(video);
  }

  diagnostics?.start("showNativePlayer");

  function applyNativeControls({ videos }) {
    if (!isShowNativeVideoPlayer) return;
    diagnostics?.count("showNativePlayer", "actualChecks");
    const execute = () => {
      for (const video of ownedControls) {
        if (video.isConnected === false) releaseControls(video);
      }
      diagnostics?.count("showNativePlayer", "videosScanned", videos.length);
      for (const video of videos) {
        if (video instanceof HTMLElement && video.controls !== true) {
          ownedControls.add(video);
          video.controls = true;
          diagnostics?.count("showNativePlayer", "controlsWrites");
        }
      }
    };
    if (diagnostics?.measureExecution) {
      diagnostics.measureExecution("showNativePlayer", execute);
    } else {
      execute();
    }
  }

  function stopSubscription() {
    unsubscribeMedia?.();
    unsubscribeMedia = null;
  }

  function applyState(nextValue) {
    if (controllerDisposed) return;
    isShowNativeVideoPlayer = Boolean(nextValue);
    stateRevision += 1;

    if (isShowNativeVideoPlayer) {
      if (!unsubscribeMedia) {
        unsubscribeMedia = mediaObserver.subscribe(
          "showNativePlayer",
          applyNativeControls,
        );
      }
      mediaObserver.requestCheck();
    } else {
      stopSubscription();
      // Disabled snapshots must not remove controls owned by the page/browser.
      restoreOwnedControls();
    }
  }

  controllerScope.subscribe(
    "runtime-message",
    browser.runtime.onMessage,
    (message) => {
      if (message.action === "setNativeVideoPlayer") {
        applyState(message.isShowNativeVideoPlayer);
      }
    },
  );
  controllerScope.listen("window-message", window, "message", (event) => {
    if (event.data?.action === "setNativeVideoPlayer") {
      applyState(event.data.isShowNativeVideoPlayer);
    }
  });
  controllerScope.onDocumentExit("page-exit", () => {
    controllerDisposed = true;
    stateRevision += 1;
    unsubscribeSnapshot();
    stopSubscription();
    restoreOwnedControls();
    controllerScope.dispose();
    diagnostics?.stop("showNativePlayer");
  });

  const unsubscribeSnapshot = runtimeSnapshotService.subscribe((snapshot) => {
    applyState(snapshot.flags?.[nativePlayerFlag] ?? false);
  });
})();
