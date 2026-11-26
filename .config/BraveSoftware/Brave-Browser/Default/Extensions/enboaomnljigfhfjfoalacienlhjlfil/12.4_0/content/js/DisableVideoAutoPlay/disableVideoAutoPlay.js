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
    featureId: "disableAutoplayController",
    diagnostics,
  });
  let unsubscribeMedia = null;
  const autoplayFlag = runtimeSnapshotService.flagKeys.disableAutoplay;
  let controllerDisposed = false;
  let isDisableAutoPlay = false;
  const controlledVideos = new Map();
  let deliberatePlayback = new WeakMap();

  diagnostics?.start("disableAutoplay");

  function isChannelPage() {
    return (
      window.location.href.includes(channelPageUrlPart1) ||
      window.location.href.includes(channelPageUrlPart2)
    );
  }

  function previewContainer(video) {
    if (!video?.closest) return null;
    const desktop = isDesktop(window.location.href);
    return video.closest(desktop ? "ytd-video-preview" : "ytm-video-preview") ||
      (desktop && isChannelPage() ? video.closest("ytd-channel-video-player-renderer") : null);
  }

  function mediaIdentity(video) {
    return video.currentSrc || video.getAttribute?.("src") || "";
  }

  function releasePreview(video) {
    const previous = controlledVideos.get(video);
    if (!previous) return;
    controlledVideos.delete(video);
    // Restore only the mute state we changed. Turning prevention off must never
    // start playback, or unmute a preview that was muted before UnTrap touched it.
    if (video.muted === true) video.muted = previous.muted;
  }

  function releaseAllPreviews() {
    for (const video of [...controlledVideos.keys()]) releasePreview(video);
  }

  function pausePreview(video) {
    if (!isDisableAutoPlay || !previewContainer(video) ||
        deliberatePlayback.get(video) === mediaIdentity(video)) {
      releasePreview(video);
      return;
    }
    if (!controlledVideos.has(video)) controlledVideos.set(video, { muted: video.muted });
    if (!video.muted) video.muted = true;
    if (!video.paused) {
      video.pause();
      diagnostics?.count("disableAutoplay", "pauseActions");
    }
  }

  function checkPreviewVideos({ videos }) {
    if (!isDisableAutoPlay) return;
    diagnostics?.count("disableAutoplay", "actualChecks");
    const execute = () => {
      const currentVideos = new Set(videos);
      for (const video of [...controlledVideos.keys()]) {
        if (!currentVideos.has(video) || !previewContainer(video)) releasePreview(video);
      }
      for (const video of videos) pausePreview(video);
    };
    if (diagnostics?.measureExecution) diagnostics.measureExecution("disableAutoplay", execute);
    else execute();
  }

  function allowDeliberatePlayback(event) {
    if (!isDisableAutoPlay || !event.isTrusted) return;
    if (event.type === "keydown" && ![" ", "Enter", "k", "K"].includes(event.key)) return;
    const container = event.target?.closest?.(
      "ytd-video-preview, ytm-video-preview, ytd-channel-video-player-renderer",
    );
    if (!container) return;
    // Hover does not grant playback. A real click/key interaction within the
    // player grants it only for this media source, never for subsequent previews.
    for (const video of container.querySelectorAll("video")) {
      deliberatePlayback.set(video, mediaIdentity(video));
      releasePreview(video);
    }
  }

  function stopSubscription() {
    unsubscribeMedia?.();
    unsubscribeMedia = null;
  }

  function applyState(nextValue) {
    if (controllerDisposed) return;
    isDisableAutoPlay = Boolean(nextValue);

    if (isDisableAutoPlay) {
      if (!unsubscribeMedia) {
        unsubscribeMedia = mediaObserver.subscribe(
          "disableAutoplay",
          checkPreviewVideos,
        );
      }
      mediaObserver.requestCheck();
    } else {
      stopSubscription();
      releaseAllPreviews();
      deliberatePlayback = new WeakMap();
    }
  }

  for (const name of ["play", "playing", "volumechange"]) {
    controllerScope.listen(`preview-${name}`, document, name, (event) => {
      if (event.target?.tagName === "VIDEO") pausePreview(event.target);
    }, true);
  }
  controllerScope.listen("preview-pointer", document, "pointerdown", allowDeliberatePlayback, true);
  controllerScope.listen("preview-key", document, "keydown", allowDeliberatePlayback, true);
  controllerScope.listen("preview-navigation", document, "yt-navigate-finish", () => {
    deliberatePlayback = new WeakMap();
    releaseAllPreviews();
    if (isDisableAutoPlay) mediaObserver.requestCheck();
  });

  controllerScope.subscribe(
    "runtime-message",
    browser.runtime.onMessage,
    (message) => {
      if (message.action === "setVideoAutoPlay") {
        applyState(message.isDisableAutoPlay);
      }
    },
  );
  controllerScope.listen("window-message", window, "message", (event) => {
    if (event.data?.action === "setVideoAutoPlay") {
      applyState(event.data.isDisableAutoPlay);
    }
  });
  controllerScope.onDocumentExit("page-exit", () => {
    controllerDisposed = true;
    unsubscribeSnapshot();
    stopSubscription();
    releaseAllPreviews();
    controllerScope.dispose();
    diagnostics?.stop("disableAutoplay");
  });

  const unsubscribeSnapshot = runtimeSnapshotService.subscribe((snapshot) => {
    applyState(snapshot.flags?.[autoplayFlag] ?? false);
  });
})();
