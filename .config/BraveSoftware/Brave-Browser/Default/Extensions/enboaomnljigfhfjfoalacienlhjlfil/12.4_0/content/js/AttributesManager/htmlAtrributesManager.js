/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

const storageMutations = createStorageMutations({ storageService });
const storageSelectors = createStorageSelectors({ storageService });
let attributesRuntimeController = null;

function applyAllSettings() {
  return attributesRuntimeController?.requestApply("legacy-call") ??
    Promise.resolve();
}

function applyRuntime(runtime) {
  attributesRuntimeController?.applySnapshot(runtime);
}

function applyFlags({ settingId, attribute }) {
  if (settingId === "untrap_video_card_replace_thumbnail") {
    thumbType = attribute;
    startThumbnailReplacing(thumbType);
    triggerThumbnailUpdate(thumbType);
  }

  if (settingId === "untrap_video_page_hide_related_videos") {
    summarizeWindowCenteringContentHandler();
  }

  if (settingId === "untrap_shorts_page_disable_exclude_scrolling") {
    validateDisableShortBlockHandler(attribute === true);
  }
}

function enableExtensionListener(changes) {
  attributesRuntimeController?.handleExtensionChange(changes);
}

(function installAttributesRuntimeController() {
  const diagnostics = globalThis.UnTrapContentDiagnostics;
  const createScope = globalThis.UnTrapContentRuntime.createLifecycleScope;
  const scope = createScope({ featureId: "attributesRuntime", diagnostics });
  let currentRuntime = null;
  let extensionEnabled = false;
  let extensionStateLoaded = false;
  let extensionStateGeneration = 0;
  let disposed = false;
  let centeredWatch = null;
  let initializationPhase = "background";
  let initializationErrorCode = "runtime_initialization_failed";
  let initializationPromise = null;
  let automaticRetryAvailable = true;
  const pendingWaits = new Set();

  function waitForStartup(operation, timeoutMs) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = (error, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        pendingWaits.delete(cancel);
        if (error) reject(error);
        else resolve(value);
      };
      const cancel = () => finish(new Error("runtime_disposed"));
      const timer = setTimeout(() => finish(new Error("runtime_startup_timeout")), timeoutMs);
      pendingWaits.add(cancel);
      if (disposed) { cancel(); return; }
      try {
        Promise.resolve(operation()).then(value => finish(null, value), error => finish(error));
      } catch (error) { finish(error); }
    });
  }

  function recordInitialization(phase, code = null) {
    initializationPhase = phase;
    diagnostics?.setRuntimeInitialization?.(phase, code);
  }

  diagnostics?.start("attributesRuntime");
  recordInitialization("background");

  function attemptApply(stage, callback) {
    try {
      callback();
      return true;
    } catch (error) {
      diagnostics?.count("attributesRuntime", "errors");
      console.error("UnTrap runtime apply failed", "runtime_apply_failed");
      return false;
    }
  }

  function currentFlags() {
    return currentRuntime?.flags && typeof currentRuntime.flags === "object"
      ? currentRuntime.flags
      : {};
  }

  function applyAppearance(flags) {
    const accentColor = flags["untrap_appearance_color"] ?? "default";
    const primaryColor =
      flags["untrap_appearance_primary_bg_color"] ?? "default";
    const font = flags["untrap_appearance_font"] ?? "default";

    validateSecondColor(accentColor);
    validatePrimaryColor(primaryColor);
    validateAccentColor(accentColor);
    validateFont(font);
  }

  function renderSnapshot(runtime) {
    if (!extensionEnabled || !runtime || typeof runtime !== "object") {
      return { applied: true, errors: 0 };
    }
    const flags =
      runtime.flags && typeof runtime.flags === "object" ? runtime.flags : {};
    const css = typeof runtime.css === "string" ? runtime.css : "";
    let errors = 0;
    const apply = (stage, callback) => {
      if (!attemptApply(stage, callback)) errors += 1;
    };

    apply("styles", () => {
      // A live content script can outlast its DOM root. Queuing a later style
      // retry is not proof that this document applied the requested snapshot.
      if (applyStyles(css) === false) throw new Error("runtime_styles_unavailable");
    });
    for (const [settingId, attribute] of Object.entries(flags)) {
      apply(`flag:${settingId}`, () => applyFlags({ settingId, attribute }));
    }

    if (getConst.thumbnailFilterIds.some((id) => id in flags)) {
      apply("thumbnail-filters", () => setThumbnailFilters());
    }
    apply("appearance", () => applyAppearance(flags));

    if (
      window.location.href.includes(channelPageUrlPart1) ||
      window.location.href.includes(channelPageUrlPart2)
    ) {
      apply("channel-tabs", () => hideMenuTabs(flags));
    }
    apply("centering-observer", refreshCenteringObserver);
    apply("centering", applyCenteredContent);
    return { applied: errors === 0, errors };
  }

  function applySnapshot(runtime) {
    currentRuntime = runtime && typeof runtime === "object" ? runtime : null;
    if (currentRuntime) {
      return renderSnapshot(currentRuntime);
    } else if (extensionEnabled) {
      for (const item of defaultValuesArray) {
        if (item.styles.length) {
          attemptApply(`default:${item.id}`, () => applyStyles(item.styles));
        }
      }
    }
    return { applied: true, errors: 0 };
  }

  function applyCenteredContent() {
    if (disposed || !extensionEnabled) return;
    const runtime = currentRuntime;
    const generation = extensionStateGeneration;
    diagnostics?.count("attributesRuntime", "actualChecks");
    validateCenterPageOption(
      currentFlags()["untrap_video_page_center_content"] ?? false,
      () => !disposed && extensionEnabled && currentRuntime === runtime &&
        extensionStateGeneration === generation,
    );
  }

  function scheduleCenteredContent() {
    if (!extensionEnabled) return;
    diagnostics?.count("attributesRuntime", "scheduledChecks");
    const scheduled = scope.animationFrame(
      "center-content",
      applyCenteredContent,
    );
    if (!scheduled) {
      diagnostics?.count("attributesRuntime", "scheduledChecks", -1);
      diagnostics?.count("attributesRuntime", "coalescedCallbacks");
    }
  }

  const watchToolSelector = "#playlist, ytd-playlist-panel-video-renderer, #chat, ytd-donation-shelf-renderer, " +
    "ytd-engagement-panel-section-list-renderer, #secondary, #secondary-inner";

  function stopCenteringObserver() {
    scope.cancel("observer", "watch-tools");
    scope.cancel("observer", "watch-discovery");
    scope.cancel("animationFrame", "center-content");
    centeredWatch = null;
  }

  function refreshCenteringObserver() {
    const flags = currentFlags();
    if (disposed || !extensionEnabled || !flags.untrap_video_page_center_content ||
        !flags.untrap_video_page_hide_related_videos ||
        window.location.pathname !== "/watch" || !isDesktop(window.location.href) ||
        typeof MutationObserver !== "function") {
      stopCenteringObserver();
      return;
    }
    const watch = document.querySelector("ytd-watch-flexy:not([hidden])");
    if (watch && watch === centeredWatch) return;
    stopCenteringObserver();
    if (!watch) {
      if (document.body) scope.observe("watch-discovery", new MutationObserver(() => {
        if (!document.querySelector("ytd-watch-flexy:not([hidden])")) return;
        refreshCenteringObserver();
        scheduleCenteredContent();
      }), document.body, { childList: true, subtree: true });
      return;
    }
    centeredWatch = watch;
    const hasTool = node => node.nodeType === 1 &&
      (node.matches(watchToolSelector) || node.querySelector(watchToolSelector));
    scope.observe("watch-tools", new MutationObserver(records => {
      const relevant = records.some(record => record.type === "attributes"
        ? record.target.matches(watchToolSelector)
        : record.target.matches(watchToolSelector) ||
          [...record.addedNodes, ...record.removedNodes].some(hasTool));
      if (relevant) scheduleCenteredContent();
    }), watch, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ["visibility", "hidden", "hide", "has-playlist-buttons", "playlist-type"],
    });
  }

  function handleCenteringNavigation() {
    refreshCenteringObserver();
    scheduleCenteredContent();
  }

  async function requestApply(_reason = "unspecified", expectedRevision = null) {
    if (disposed) {
      return { applied: false, error: "runtime_disposed", revision: -1 };
    }
    // The initial false value of extensionEnabled is not a committed disabled
    // state. A popup may reach us before the first storage read has completed.
    if (!await startInitialization()) {
      return { applied: false, error: disposed ? "runtime_disposed" : initializationErrorCode, revision: -1 };
    }
    const waitForSnapshot = Number.isFinite(Number(expectedRevision))
      ? runtimeSnapshotService.waitForRevision(Number(expectedRevision))
      : runtimeSnapshotService.ready;
    await waitForStartup(() => waitForSnapshot, 2500);
    if (disposed) {
      return { applied: false, error: "runtime_disposed", revision: -1 };
    }
    // A storage notification may already have applied the expected snapshot.
    // Reapplying the latest atomic snapshot is idempotent and lets the popup
    // confirm the actual revision instead of guessing from message delivery.
    currentRuntime = runtimeSnapshotService.getCurrent();
    const result = extensionEnabled
      ? applySnapshot(currentRuntime)
      : { applied: true, errors: 0 };
    return {
      applied: result.applied,
      errors: result.errors,
      revision: currentRuntime?.revision ?? -1,
    };
  }

  function handleExtensionChange(changes) {
    if (disposed) return;
    const values = getChangedValues(
      changes,
      getConstNotSyncing.notSyncingState,
      getConstNotSyncing.extensionIsEnabledData,
    );
    if (!values) return;

    const newEnabled = values.newValue ?? true;
    const oldEnabled = values.oldValue ?? true;
    extensionStateGeneration += 1;
    extensionEnabled = newEnabled;
    extensionStateLoaded = true;
    if (initializationPhase === "failed") void startInitialization();
    if (newEnabled === oldEnabled) return;
    if (newEnabled) {
      runContentChangesObserver.observe();
      applySnapshot(runtimeSnapshotService.getCurrent());
      activateAdditionalOptions();
    } else {
      stopCenteringObserver();
      removeStyles();
    }
  }

  function handleRuntimeSnapshot(runtime) {
    if (disposed) return;
    currentRuntime = runtime;
    if (initializationPhase === "failed") void startInitialization();
    if (!extensionStateLoaded || !extensionEnabled) return;
    runContentChangesObserver.observe();
    applySnapshot(runtime);
  }

  const unsubscribeSnapshot = runtimeSnapshotService.subscribe(
    handleRuntimeSnapshot,
  );

  function showChaptersFromCache() {
    if (
      !(currentFlags()[
        "untrap_video_page_auto_shows_chapters_in_sidebar"
      ] ?? false)
    ) return;

    const chaptersContainer = document.querySelector(
      `ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-macro-markers-auto-chapters"][hide],
       ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-macro-markers-description-chapters"][hide]`,
    );
    chaptersContainer?.removeAttribute("hide");
  }

  function seekVideoToTimestamp(rawSeconds) {
    const seconds = Number(rawSeconds);
    if (!Number.isFinite(seconds) || seconds < 0) return { ok: false };

    const video = document.querySelector(".html5-video-player video, video");
    if (!video) return { ok: false };

    const duration =
      Number.isFinite(video.duration) && video.duration > 0
        ? video.duration
        : seconds;
    video.currentTime = Math.min(seconds, Math.max(0, duration));
    window.scrollTo({ top: 0, behavior: "smooth" });
    return { ok: true };
  }

  function handleMessage(message) {
    switch (message.action) {
      case "applyRuntime":
        return requestApply("popup-runtime", message.expectedRevision);
      case "activateAdditionalOptions":
        return activateAdditionalOptions();
      case "resetSettingsSignal":
        extensionStateGeneration += 1;
        stopCenteringObserver();
        removeStyles();
        validateDisableShortBlockHandler(false);
        return undefined;
      case "autoTheatherMode":
        autoTheatherModeHandler(
          currentFlags()["untrap_video_page_auto_theater_mode"] ?? false,
        );
        return undefined;
      case "autoShowChapters":
        showChaptersFromCache();
        return undefined;
      case "getPopupSummaryContext":
        return globalThis.UnTrapContentRuntime.readSummaryVideoContext();
      case "seekPopupSummaryTimestamp":
        if (message.videoId && new URL(window.location.href).searchParams.get("v") !== message.videoId) {
          return { ok: false };
        }
        return seekVideoToTimestamp(message.seconds);
      default:
        return undefined;
    }
  }

  function failedRuntimeResponse(error) {
    return {
      applied: false,
      error: ["runtime_disposed", "runtime_snapshot_delivery_timeout", "runtime_revision_invalid"].includes(error?.message)
        ? error.message : "runtime_apply_failed",
      revision: runtimeSnapshotService.revision,
    };
  }

  function handleRuntimeMessage(message, _sender, sendResponse) {
    const response = handleMessage(message);
    if (response === undefined) return undefined;
    if (response && typeof response.then === "function") {
      Promise.resolve(response).then(
        sendResponse,
        (error) => sendResponse(failedRuntimeResponse(error)),
      );
      return true;
    }
    sendResponse(response);
    return true;
  }

  attributesRuntimeController = {
    applySnapshot,
    handleExtensionChange,
    requestApply,
  };
  scope.subscribe("storage-change", browser.storage.onChanged, (changes) => {
    handleExtensionChange(changes);
  });
  scope.subscribe(
    "runtime-message",
    browser.runtime.onMessage,
    handleRuntimeMessage,
  );
  let lastSummaryMetadata = null;
  function notifySummaryMetadata() {
    const context = globalThis.UnTrapContentRuntime.readSummaryVideoContext();
    const signature = JSON.stringify([context.url, context.duration]);
    if (signature === lastSummaryMetadata) return;
    lastSummaryMetadata = signature;
    Promise.resolve(browser.runtime.sendMessage({ action: "summaryVideoMetadataChanged" }))
      .catch(() => {}); // No open Summary view is a normal state.
  }
  for (const event of ["loadedmetadata", "durationchange", "yt-navigate-finish", "yt-page-data-updated"]) {
    scope.listen(`summary-${event}`, document, event, notifySummaryMetadata, true);
  }
  scope.listen("summary-pageshow", window, "pageshow", notifySummaryMetadata);
  scope.listen(
    "yt-navigate-finish",
    document,
    "yt-navigate-finish",
    handleCenteringNavigation,
  );
  scope.listen(
    "yt-page-data-updated",
    document,
    "yt-page-data-updated",
    handleCenteringNavigation,
  );
  scope.onDocumentExit("page-exit", () => {
    disposed = true;
    stopCenteringObserver();
    for (const cancel of [...pendingWaits]) cancel();
    recordInitialization("disposed");
    unsubscribeSnapshot();
    scope.dispose();
    attributesRuntimeController = null;
    diagnostics?.stop("attributesRuntime");
  });

  async function initialize() {
    try {
      await waitForStartup(() => browser.runtime.sendMessage({ action: "ensureRuntimeReady" }), 2000);
    } catch (error) {
      console.error("Background readiness unavailable", "runtime_background_readiness_failed");
    }
    if (disposed) return;
    recordInitialization("storage");
    const generation = extensionStateGeneration;
    const result = await waitForStartup(() => storageService.get(getConstNotSyncing.notSyncingState), 5000);
    if (disposed) return;
    // A storage event received during this read is newer than its result.
    // Do not undo a pause or re-enable when that older read finally completes.
    if (generation === extensionStateGeneration) {
      const notSyncingState = result[getConstNotSyncing.notSyncingState] ?? {};
      extensionEnabled =
        notSyncingState[getConstNotSyncing.extensionIsEnabledData] ?? true;
      extensionStateLoaded = true;
    }
    recordInitialization("snapshot");
    try {
      await waitForStartup(() => runtimeSnapshotService.ready, 2000);
    } catch (error) {
      // A storage event can deliver usable settings while the initial read is
      // still suspended. It is safe to use only the service's atomic snapshot.
      if (!runtimeSnapshotService.getCurrent()) throw error;
    }
    if (disposed) return;
    if (!runtimeSnapshotService.getCurrent()) {
      await waitForStartup(() => runtimeSnapshotService.waitForRevision(0), 2500);
    }
    if (disposed) return;
    currentRuntime = runtimeSnapshotService.getCurrent();
    if (!currentRuntime) throw new Error("runtime_snapshot_unavailable");
    recordInitialization("apply");
    if (extensionEnabled) {
      runContentChangesObserver.observe();
      if (!applySnapshot(currentRuntime).applied) {
        throw new Error("runtime_initial_apply_failed");
      }
    } else {
      removeStyles();
    }
    recordInitialization("ready");
  }

  function startInitialization() {
    if (disposed) return Promise.resolve(false);
    if (initializationPromise) return initializationPromise;
    if (initializationPhase === "ready") return Promise.resolve(true);
    scope.cancel("timeout", "startup-retry");
    recordInitialization("background");
    initializationPromise = initialize().then(() => !disposed).catch(() => {
      if (disposed) return false;
      initializationErrorCode = {
        storage: "runtime_storage_read_failed",
        snapshot: "runtime_snapshot_unavailable",
        apply: "runtime_initial_apply_failed",
      }[initializationPhase] ?? "runtime_initialization_failed";
      recordInitialization("failed", initializationErrorCode);
      diagnostics?.count("attributesRuntime", "errors");
      console.error("UnTrap attributes runtime initialization failed", initializationErrorCode);
      // One automatic retry per document. Later explicit apply requests or
      // actual storage deliveries can retry without a background polling loop.
      if (automaticRetryAvailable) {
        automaticRetryAvailable = false;
        scope.timeout("startup-retry", () => { void startInitialization(); }, 1000);
      }
      return false;
    }).finally(() => { initializationPromise = null; });
    return initializationPromise;
  }

  void startInitialization();
})();
