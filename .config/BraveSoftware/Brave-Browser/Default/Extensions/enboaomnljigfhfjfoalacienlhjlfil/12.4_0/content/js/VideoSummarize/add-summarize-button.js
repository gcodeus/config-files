/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function () {
  const diagnostics = globalThis.UnTrapContentDiagnostics;
  const summarizeButtonObserverConfig = {
    childList: true,
    subtree: true,
  };
  const mobileSummaryCardAnchorSelector =
    "yt-video-metadata-carousel-view-model:has(" +
    "yt-comment-teaser-carousel-item-view-model), " +
    "yt-video-metadata-carousel-view-model:has(" +
    "yt-comment-input-box-carousel-item-view-model), " +
    "ytm-item-section-renderer:has(ytm-comments-entry-point-header-renderer)";
  const summarizeButtonRelevantSelector =
    "ytd-watch-metadata, #top-level-buttons-computed, " +
    "segmented-like-dislike-button-view-model, " +
    mobileSummaryCardAnchorSelector;
  let isFeatureEnabled = false;
  let reconcileFrameId = null;
  let observerIsActive = false;

  diagnostics?.start("summaryButtonRuntime");

  browser.runtime.onMessage.addListener((message) => {
    if (message.action === "addSummarizeButton") {
      manageSummarizeButton(message.isAddSummarizeButton);
    }
  });

  window.addEventListener("message", (event) => {
    if (event.data.action === "addSummarizeButton") {
      manageSummarizeButton(event.data.isAddSummarizeButton);
    }
  });

  function getSummarizeButtonContainer() {
    const currentHref = window.location.href;

    return document.querySelector(
      isDesktop(currentHref)
        ? "ytd-watch-metadata div #top-level-buttons-computed"
        : mobileSummaryCardAnchorSelector,
    );
  }

  function manageSummarizeButton(isAddSummarizeButton) {
    isFeatureEnabled = Boolean(isAddSummarizeButton);

    syncRuntimeForPage();
    if (!isFeatureEnabled) {
      cancelReconcile();
      removeSummarizeButton();
      storageMutations.setSummarizeWindowVisibility(false);
    }
  }

  function isWatchPage() {
    return window.location.href.includes("/watch");
  }

  function stopSummarizeButtonObserver() {
    summarizeButtonObserver.disconnect();
    if (!observerIsActive) return;
    observerIsActive = false;
    diagnostics?.observer("summaryButtonRuntime", "button-dom", false);
  }

  function syncRuntimeForPage() {
    if (
      document.visibilityState === "hidden" ||
      !isFeatureEnabled ||
      !isWatchPage()
    ) {
      stopSummarizeButtonObserver();
      cancelReconcile();
      if (!isFeatureEnabled || !isWatchPage()) removeSummarizeButton();
      return;
    }

    startSummarizeButtonObserver();
    scheduleReconcile();
  }

  function reconcileSummarizeButton() {
    reconcileFrameId = null;
    diagnostics?.count("summaryButtonRuntime", "actualChecks");
    const summarizeButtonContainer = getSummarizeButtonContainer();
    if (!summarizeButtonContainer || !isFeatureEnabled) return;
    createSummarizeButton(summarizeButtonContainer);
  }

  function scheduleReconcile() {
    if (reconcileFrameId !== null) {
      diagnostics?.count("summaryButtonRuntime", "coalescedCallbacks");
      return;
    }
    diagnostics?.count("summaryButtonRuntime", "scheduledChecks");
    reconcileFrameId = requestAnimationFrame(reconcileSummarizeButton);
  }

  function cancelReconcile() {
    if (reconcileFrameId === null) return;
    cancelAnimationFrame(reconcileFrameId);
    reconcileFrameId = null;
  }

  function startSummarizeButtonObserver() {
    if (!document.body || !isFeatureEnabled) return;
    if (observerIsActive) return;
    summarizeButtonObserver.observe(document.body, summarizeButtonObserverConfig);
    observerIsActive = true;
    diagnostics?.observer("summaryButtonRuntime", "button-dom", true);
  }

  function isInsideRelevantContainer(node) {
    return Boolean(
      node?.matches?.(summarizeButtonRelevantSelector) ||
      node?.closest?.(summarizeButtonRelevantSelector),
    );
  }

  function containsRelevantContainer(node) {
    return (
      isInsideRelevantContainer(node) ||
      Boolean(node?.querySelector?.(summarizeButtonRelevantSelector))
    );
  }

  function hasRelevantMutation(mutations) {
    for (const mutation of mutations) {
      if (isInsideRelevantContainer(mutation.target)) return true;
      for (const node of mutation.addedNodes ?? []) {
        if (containsRelevantContainer(node)) return true;
      }
    }
    return false;
  }

  const summarizeButtonObserver = new MutationObserver((mutations) => {
    const scheduleIfRelevant = () => {
      if (hasRelevantMutation(mutations)) scheduleReconcile();
    };
    diagnostics?.measureMutations(
      "summaryButtonRuntime",
      mutations.length,
      scheduleIfRelevant,
    );
  });

  function getSummarizeButtonInsertionPoint(summarizeButtonContainer) {
    if (isDesktop(window.location.href)) {
      const buttonLikeDislikeSegment = summarizeButtonContainer.querySelector(
        "segmented-like-dislike-button-view-model",
      );
      return buttonLikeDislikeSegment
        ? { anchor: buttonLikeDislikeSegment, position: "afterend" }
        : null;
    }

    return {
      anchor: summarizeButtonContainer,
      position: "beforebegin",
    };
  }

  function applyMobileSummaryCardTheme(
    summarizeButtonInnerContainer,
    commentsPreview,
  ) {
    const commentsPreviewStyle = window.getComputedStyle(commentsPreview);
    const commentsSubtitle = commentsPreview.querySelector(
      ".ytCarouselTitleViewModelSubtitle, " +
        ".comments-entry-point-header-count",
    );
    const commentsSubtitleStyle = commentsSubtitle
      ? window.getComputedStyle(commentsSubtitle)
      : null;

    if (commentsPreviewStyle.backgroundColor !== "rgba(0, 0, 0, 0)") {
      summarizeButtonInnerContainer.style.setProperty(
        "--ut-host-summary-card-background",
        commentsPreviewStyle.backgroundColor,
      );
    }
    summarizeButtonInnerContainer.style.setProperty(
      "--ut-host-summary-card-color",
      commentsPreviewStyle.color,
    );
    if (commentsSubtitleStyle) {
      summarizeButtonInnerContainer.style.setProperty(
        "--ut-host-summary-card-secondary-color",
        commentsSubtitleStyle.color,
      );
    }
  }

  function createSummarizeButton(summarizeButtonContainer) {
    if (
      !summarizeButtonContainer ||
      document.querySelector("#summarizeButtonContainer")
    ) {
      return;
    }

    const insertionPoint = getSummarizeButtonInsertionPoint(
      summarizeButtonContainer,
    );
    if (!insertionPoint) return;

    const summarizeButtonInnerContainer = document.createElement("div");
    summarizeButtonInnerContainer.id = "summarizeButtonContainer";
    summarizeButtonInnerContainer.dataset.utSurface = "summary-trigger";
    const isDesktopPage = isDesktop(window.location.href);
    if (isDesktopPage) {
      summarizeButtonInnerContainer.innerHTML = `
        <button type="button" class="ut-button untrap-summary-youtube-button" data-ut-button data-size="default" data-variant="primary" aria-label="${globalThis.UnTrapUiCopy.get("summary.button")}">
          <span class="untrap-summary-button-icon ut-button__icon" aria-hidden="true">${buttonSvgInnerHtml}</span>
          <span class="untrap-summary-button-label ut-button__label">${globalThis.UnTrapUiCopy.get("summary.button")}</span>
        </button>`;
    } else {
      summarizeButtonInnerContainer.className = "untrap-summary-card";
      summarizeButtonInnerContainer.innerHTML = `
        <div class="untrap-summary-card-copy">
          <span class="untrap-summary-card-title">${globalThis.UnTrapUiCopy.get("summary.buttonTitle")}</span>
          <span class="untrap-summary-card-description">${globalThis.UnTrapUiCopy.get("summary.buttonDescription")}</span>
        </div>
        <button type="button" class="ut-button" data-ut-button data-size="default" data-variant="primary" aria-label="${globalThis.UnTrapUiCopy.get("summary.openButton")}">
          <span class="untrap-summary-button-icon ut-button__icon" aria-hidden="true">${buttonSvgInnerHtml}</span>
          <span class="untrap-summary-button-label ut-button__label">${globalThis.UnTrapUiCopy.get("summary.button")}</span>
        </button>`;
      applyMobileSummaryCardTheme(
        summarizeButtonInnerContainer,
        summarizeButtonContainer,
      );
    }
    const summarizeButton =
      summarizeButtonInnerContainer.querySelector("button");

    let activationPending = false;
    async function activateSummarizeButton() {
      if (activationPending) return;
      activationPending = true;
      summarizeButton.disabled = true;
      summarizeButton.setAttribute("aria-busy", "true");
      summarizeButton.setAttribute("data-loading", "true");
      try {
        const result = await storageService.get(getConst.system);
        const systemState = result[getConst.system] ?? {};
        const summarizeWindowState = systemState[getConst.summarizeWindowState] ?? {};
        const isShowSummarizeWindow = summarizeWindowState[getConst.isShowSummarizeWindow] ?? false;
        await new Promise(resolve => setTimeout(resolve, 5));
        if (!document.querySelector("#videoSummarizeWindowContainer")) {
          await renderSummarizeWindow();
        }
        const nextVisibility = !isShowSummarizeWindow;
        await storageMutations.setSummarizeWindowVisibility(nextVisibility);
        videoSummarizeDisplayHandle(nextVisibility);
      } catch (error) {
        console.error("[UnTrap] Unable to open Summary", error);
      } finally {
        activationPending = false;
        summarizeButton.disabled = false;
        summarizeButton.removeAttribute("aria-busy");
        summarizeButton.removeAttribute("data-loading");
      }
    }

    let lastPointerActivationAt = 0;
    if (!isDesktopPage) {
      summarizeButton.addEventListener("pointerup", (event) => {
        event.preventDefault();
        event.stopPropagation();
        lastPointerActivationAt = Date.now();
        activateSummarizeButton();
      });
    }

    summarizeButton.onclick = function (event) {
      event?.preventDefault();
      event?.stopPropagation();
      if (!isDesktopPage && Date.now() - lastPointerActivationAt < 500) return;
      activateSummarizeButton();
    };

    insertionPoint.anchor.insertAdjacentElement(
      insertionPoint.position,
      summarizeButtonInnerContainer,
    );
  }

  function removeSummarizeButton() {
    document.querySelector("#summarizeButtonContainer")?.remove();
  }

  function setThemeAttributeToHtml() {
    const isDark =
      window
        .getComputedStyle(document.documentElement)
        .getPropertyValue("background-color") === "rgb(15, 15, 15)";
    if (isDark) {
      document.documentElement.setAttribute("yt-dark-theme", "");
    }
  }

  async function initializeSummarizeButton() {
    diagnostics?.count("summaryButtonRuntime", "storageReads");
    const result = await storageService.get(
      getConstNotSyncing.notSyncingState,
    );
    await runtimeSnapshotService.ready;
    const { flags = {} } = runtimeSnapshotService.getCurrent() ?? {};
    const notSyncingState = result[getConstNotSyncing.notSyncingState] ?? {};
    const isExtensionEnabled =
      notSyncingState[getConstNotSyncing.extensionIsEnabledData] ?? true;

    isFeatureEnabled =
      isExtensionEnabled &&
      Boolean(flags[getConst.addSummarizeButtonState] ?? false);

    syncRuntimeForPage();
    setThemeAttributeToHtml();
  }

  document.addEventListener("yt-navigate-finish", syncRuntimeForPage);
  document.addEventListener("visibilitychange", syncRuntimeForPage);
  window.addEventListener("pageshow", syncRuntimeForPage);
  window.addEventListener("pagehide", () => {
    stopSummarizeButtonObserver();
    cancelReconcile();
  });

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      () => void initializeSummarizeButton(),
      { once: true },
    );
  } else {
    void initializeSummarizeButton();
  }

  // Popup messages are not the only supported mutation path. The automation
  // control and cross-device sync both publish a fresh runtime snapshot
  // directly, so the page runtime must reconcile from that authority as well.
  const unsubscribeSnapshot = runtimeSnapshotService.subscribe((snapshot) => {
    manageSummarizeButton(
      Boolean(snapshot.flags?.[getConst.addSummarizeButtonState] ?? false),
    );
  });

  window.addEventListener("pagehide", (event) => {
    if (event.persisted) return;
    stopSummarizeButtonObserver();
    cancelReconcile();
    unsubscribeSnapshot();
    diagnostics?.stop("summaryButtonRuntime");
  });
})();
