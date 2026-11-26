/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/**
 * Reloads an outdated YouTube content runtime once, at a safe page moment.
 * It deliberately reloads the document instead of reinjecting global scripts.
 */
(function installTabRuntimeReloadGuard(root) {
  // Firefox content-script globals are distinct from their Window proxy.
  const frameWindow = root.window ?? root;
  if (frameWindow !== frameWindow.top) return;

  // Safari may inject the new release's content-script list into an already
  // running document without removing the previous release's scripts. Do not
  // reload from this outgoing document: on iOS it may remain bound to the old
  // extension generation across reloads and create an unbounded reload loop.
  // The background update coordinator dispatches one guarded reload from the
  // current extension generation instead. This legacy guard must not self-loop.
  if (root.UnTrapRuntimeReloadGuard) {
    root.UnTrapRuntimeReloadGuard.reinjectionDetected = true;
    return;
  }

  const ACTION = "untrapPrepareRuntimeReload";
  const RUNTIME_CONTRACT_VERSION = root.UnTrapRuntimeContract.contractVersion;
  const capturedVersion = browser.runtime.getManifest().version;
  const overlaySelector = [
    "#untrap-entry-confirmation-container",
    "#untrap-environment-chooser-container",
    "#untrap-session-duration-container",
    "#untrap-youtube-blocked-container",
    "#untrap-session-gate-root",
    "#videoSummarizeWindowContainer",
  ].join(",");
  let pendingVersion = null;
  let pendingContractVersion = null;
  let pendingMode = null;
  let cleanupListeners = null;

  function markerKey(version, contractVersion) {
    return `untrap-runtime-reloaded:${version}:${contractVersion}`;
  }

  function wasReloaded(version, contractVersion) {
    try {
      return sessionStorage.getItem(markerKey(version, contractVersion)) === "1";
    } catch (_error) {
      return false;
    }
  }

  function markReloaded(version, contractVersion) {
    try {
      sessionStorage.setItem(markerKey(version, contractVersion), "1");
    } catch (_error) {}
  }

  function isEditing() {
    const active = document.activeElement;
    return Boolean(
      active &&
      (active.matches?.("input, textarea, select") || active.isContentEditable),
    );
  }

  function hasBlockingOverlay() {
    return Boolean(document.querySelector(overlaySelector));
  }

  function hasPlayingVideo() {
    return [...document.querySelectorAll("video")].some(
      (video) => !video.paused && !video.ended,
    );
  }

  function canReload({ navigation = false } = {}) {
    const immediate = pendingMode === "immediate";
    return (
      (immediate || document.visibilityState === "visible") &&
      !document.fullscreenElement &&
      !isEditing() &&
      !hasBlockingOverlay() &&
      (immediate || navigation || !hasPlayingVideo())
    );
  }

  function reloadOnce() {
    if (
      !pendingVersion ||
      wasReloaded(pendingVersion, pendingContractVersion)
    ) return false;
    const targetVersion = pendingVersion;
    const targetContractVersion = pendingContractVersion;
    pendingVersion = null;
    pendingContractVersion = null;
    pendingMode = null;
    cleanupListeners?.();
    cleanupListeners = null;
    markReloaded(targetVersion, targetContractVersion);
    location.reload();
    return true;
  }

  function tryReload(options) {
    if (!pendingVersion || !canReload(options)) return false;
    return reloadOnce();
  }

  function waitForSafeMoment() {
    if (cleanupListeners) return;
    const regularEvents = ["visibilitychange", "fullscreenchange", "focusout"];
    const mediaEvents = ["pause", "ended"];
    const onRegularEvent = () => tryReload();
    const onNavigation = () => tryReload({ navigation: true });

    for (const event of regularEvents) {
      document.addEventListener(event, onRegularEvent, true);
    }
    for (const event of mediaEvents) {
      document.addEventListener(event, onRegularEvent, true);
    }
    document.addEventListener("yt-navigate-start", onNavigation, true);

    cleanupListeners = () => {
      for (const event of regularEvents) {
        document.removeEventListener(event, onRegularEvent, true);
      }
      for (const event of mediaEvents) {
        document.removeEventListener(event, onRegularEvent, true);
      }
      document.removeEventListener("yt-navigate-start", onNavigation, true);
    };
  }

  function prepare(targetVersion, targetContractVersion) {
    const normalizedContractVersion = Number(targetContractVersion);
    const contractChanged =
      Number.isFinite(normalizedContractVersion) &&
      normalizedContractVersion !== RUNTIME_CONTRACT_VERSION;
    if (
      typeof targetVersion !== "string" ||
      !targetVersion ||
      (!contractChanged && targetVersion === capturedVersion) ||
      wasReloaded(targetVersion, normalizedContractVersion)
    ) return { pending: false, reason: "current" };

    pendingVersion = targetVersion;
    pendingContractVersion = normalizedContractVersion;
    pendingMode = contractChanged ? "immediate" : "deferred";
    if (tryReload()) return { pending: false, reason: "reloading" };
    waitForSafeMoment();
    return { pending: true, reason: "unsafe", mode: pendingMode };
  }

  browser.runtime.onMessage.addListener((message) => {
    if (message?.action !== ACTION) return undefined;
    return prepare(message.targetVersion, message.targetContractVersion);
  });

  root.UnTrapRuntimeReloadGuard = {
    capturedVersion,
    runtimeContractVersion: RUNTIME_CONTRACT_VERSION,
    reinjectionDetected: false,
    prepare,
    tryReload,
    get pendingVersion() { return pendingVersion; },
    get pendingMode() { return pendingMode; },
  };
})(globalThis);
