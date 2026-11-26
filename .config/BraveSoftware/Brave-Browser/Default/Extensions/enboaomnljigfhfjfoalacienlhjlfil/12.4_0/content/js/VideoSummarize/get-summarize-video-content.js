/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

let currentUrl = "";
let currentSummaryVideoId = null;
let summarizeFeatureEnabled = false;
let navigationFrameId = null;
let summarizeReconcileFrameId = null;
let summarizeObserverIsActive = false;
let navigationListenersAreActive = false;
let summarizeRuntimeDisposed = false;

function renderCachedSummaryTab(
  tabItem,
  videoSummarizeContainer,
  summarizeWindowState,
  currentHref,
) {
  if (!htmlContentState[tabItem.id]) return false;

  if (
    tabItem.id === "timeStampsSummary" &&
    summaryResponse.timeStampsSummary.summary &&
    summaryResponse.timeStampsSummary.topics
  ) {
    copiedSummaryText.timeStampsSummary = `${getVideoName()}\n\n`;
    htmlContentState.timeStampsSummary =
      parseAndGenerateVideoTimestampsHTML(
        summaryResponse.timeStampsSummary.summary,
        summaryResponse.timeStampsSummary.topics,
        true,
      );
  }

  if (tabItem.id === "keyInsights" && summaryResponse.keyInsights) {
    copiedSummaryText.keyInsights = `${getVideoName()}\n\n`;
    htmlContentState.keyInsights = parseAndGenerateKeyInsightsHTML(
      summaryResponse.keyInsights,
      true,
    );
  }

  const htmlContent = htmlContentState[tabItem.id];
  if (!htmlContent) return false;

  videoSummarizeContainer.innerHTML = DOMPurify.sanitize(htmlContent);

  if (tabItem.id === "timeStampsSummary") {
  }

  if (tabItem.id === "transcripts") {
    loadMoreTranslate(videoSummarizeContainer, currentHref);
  }

  tabItem.dataset.clickDisabled = "false";
  copyButtonDisabledHandler();
  return true;
}

function videoSummaryChangeTabsHandler(
  videoSummarizeWindowContainer,
  videoSummarizeContainer,
) {
  storageService.get(getConst.system).then((result) => {
    const systemState = result[getConst.system] ?? {};
    const summarizeWindowState =
      systemState[getConst.summarizeWindowState] ?? {};

    const isShowSummarizeWindow =
      summarizeWindowState[getConst.isShowSummarizeWindow] ?? false;

    const currentHref =
      getCanonicalSummaryVideoUrl() ?? window.location.href;

    if (isShowSummarizeWindow && currentHref.includes("watch?v=")) {
      const tabsElements =
        videoSummarizeWindowContainer.querySelectorAll(".tabs-element");

      const insightTab = videoSummarizeWindowContainer.querySelector(
        `.tabs-element[id="keyInsights"]`,
      );
      const timestampsTab = videoSummarizeWindowContainer.querySelector(
        `.tabs-element[id="timeStampsSummary"]`,
      );
      const currentTab =
        summarizeWindowState[getConst.pickedTab] ?? "keyInsights";

      timestampsClickScriptHandler({ isAddScript: true });

      tabsElements.forEach((item) => {
        item.setAttribute("aria-selected", String(item.id === currentTab));
      });

      videoSummarizeWindowContainer
        .querySelectorAll(".tabs-element[aria-selected='false']")
        .forEach((tab) => {
          tab.dataset.clickDisabled = "false";
        });

      tabsElements.forEach((item) => {
        const isSelected = currentTab === item.id;

        if (isSelected) {
          const { channelsToAbort } = getFetchData(item);
          const restoredFromMemory = renderCachedSummaryTab(
            item,
            videoSummarizeContainer,
            summarizeWindowState,
            currentHref,
          );

          if (restoredFromMemory) {
            abortSummaryRequestChannels(channelsToAbort);
          } else {
            switch (item.id) {
              case "timeStampsSummary":
                onLoadGenerateSummarizeData(videoSummarizeContainer, () => {
                  generateTimestampVideoSummary(timestampsTab);
                  generateKeyInsightSummary(insightTab);
                });
                break;

              case "keyInsights":
                onLoadGenerateSummarizeData(videoSummarizeContainer, () => {
                  generateKeyInsightSummary(insightTab);
                  generateTimestampVideoSummary(timestampsTab);
                });
                break;

              case "transcripts":
                onLoadGenerateSummarizeData(videoSummarizeContainer, () =>
                  generateTranslateVideoSummary(item),
                );
                break;

              case "topComments":
                onLoadGenerateSummarizeData(videoSummarizeContainer, () =>
                  generateTopCommentsSummary(item),
                );
                break;

              default:
                break;
            }
          }
        }

        if (!item.dataset.hasClickHandler) {
          item.addEventListener("click", function () {
            storageService.get(getConst.system).then((serviceResult) => {
              const systemState = serviceResult[getConst.system] ?? {};
              const summarizeWindowState =
                systemState[getConst.summarizeWindowState] ?? {};

              videoSummarizeWindowContainer
                .querySelectorAll(".tabs-element[aria-selected='false']")
                .forEach((tab) => {
                  tab.dataset.clickDisabled = "false";
                });

              const { channelsToAbort, generateFunction } =
                getFetchData(item);

              if (item.dataset.clickDisabled === "false") {
                item.dataset.clickDisabled = "true";

                if (
                  renderCachedSummaryTab(
                    item,
                    videoSummarizeContainer,
                    summarizeWindowState,
                    currentHref,
                  )
                ) {
                  abortSummaryRequestChannels(channelsToAbort);
                } else {
                  startLoader();

                  if (channelsToAbort && generateFunction) {
                    onClickGenerateSummarizeData(
                      channelsToAbort,
                      generateFunction,
                    );
                  }
                }
              }
            });
          });

          item.dataset.hasClickHandler = true;
        }
      });
    }
  });
}

function changePickedSummaryTabListener(changes) {
  const values = getChangedValues(
    changes,
    getConst.system,
    getConst.summarizeWindowState,
    getConst.pickedTab,
  );

  if (!values || values.newValue === values.oldValue) return;

  const videoSummarizeWindowContainer = document.getElementById(
    "videoSummarizeWindowContainer",
  );
  if (!videoSummarizeWindowContainer) return;

  const selectedTabs = videoSummarizeWindowContainer.querySelectorAll(
    ".tabs-element[aria-selected='true']",
  );
  if (selectedTabs.length === 1 && selectedTabs[0].id === values.newValue) {
    return;
  }

  getVideoSummarizeContainer();
}

function makeRequestWhenVideoSummarizeWindowOpen(changes) {
  const values = getChangedValues(
    changes,
    getConst.system,
    getConst.summarizeWindowState,
    getConst.isShowSummarizeWindow,
  );

  if (!values) return;

  const { newValue, oldValue } = values;
  if (newValue === oldValue) return;

  if (newValue) {
    getVideoSummarizeContainer();
  } else {
    invalidateSummaryRequests();
  }
}

function validateRenderSummarizeWindow(snapshot) {
  const nextValue = Boolean(
    snapshot.flags?.[getConst.addSummarizeButtonState] ?? false,
  );
  if (nextValue === summarizeFeatureEnabled) return;

  if (nextValue) {
    summarizeFeatureEnabled = true;
    summaryStorageSubscriptions.setActive(true);
    addNavigationListeners();
    startSummarizeDomObserver();
  } else {
    summarizeFeatureEnabled = false;
    summaryStorageSubscriptions.setActive(false);
    removeNavigationListeners();
    if (navigationFrameId !== null) {
      cancelAnimationFrame(navigationFrameId);
      navigationFrameId = null;
    }
    stopSummarizeDomObserver();
    resetSummaryPresentation();
    reconcileSummarySingleton()?.remove();
    reconcileSummarySingleton();
  }
}

function getVideoSummarizeContainer() {
  const videoSummarizeWindowContainer = document.getElementById(
    "videoSummarizeWindowContainer",
  );
  if (videoSummarizeWindowContainer) {
    const videoSummarizeContainer =
      videoSummarizeWindowContainer.querySelector("#contentContainer");

    if (videoSummarizeContainer) {
      videoSummaryChangeTabsHandler(
        videoSummarizeWindowContainer,
        videoSummarizeContainer,
      );
    }
  }
}

const handleMobileUrlChange = () => resetSummaryPresentation();

const handleDesktopUrlChange = () => {
  resetSummaryPresentation();
  const presentationGeneration = summaryPresentationGeneration;
  storageService.get(getConst.system).then((result) => {
    if (presentationGeneration !== summaryPresentationGeneration) return;
    const systemState = result[getConst.system] ?? {};
    const sharedState = systemState[getConst.sharedState] ?? {};
    const uuid = sharedState[getConst.userUniqueIdentifier] ?? "";
    if (uuid) startLoader();
    getVideoSummarizeContainer();
  });
};

const handleUrlChange = () => {
  reconcileSummarySingleton();
  const newUrl = window.location.href;
  const newSummaryVideoId = getSummaryVideoId(newUrl);
  currentUrl = newUrl;

  if (newSummaryVideoId !== currentSummaryVideoId) {
    invalidateSummaryRequests();
    currentSummaryVideoId = newSummaryVideoId;

    if (isDesktop(newUrl)) {
      handleDesktopUrlChange();
    } else {
      handleMobileUrlChange();
    }

    startSummarizeDomObserver();
  }
};

const navigationEvents = ["yt-navigate-finish", "yt-page-data-updated"];

function scheduleUrlChange() {
  if (!summarizeFeatureEnabled || navigationFrameId !== null) return;
  navigationFrameId = requestAnimationFrame(() => {
    navigationFrameId = null;
    handleUrlChange();
  });
}

function startSummarizeDomObserver() {
  if (summarizeRuntimeDisposed || !summarizeFeatureEnabled || !document.body) {
    return;
  }
  if (summarizeObserverIsActive) {
    scheduleSummarizeReconcile();
    return;
  }

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });
  summarizeObserverIsActive = true;
  scheduleSummarizeReconcile();
}

function stopSummarizeDomObserver() {
  if (summarizeObserverIsActive) {
    observer.disconnect();
    summarizeObserverIsActive = false;
  }

  if (summarizeReconcileFrameId !== null) {
    cancelAnimationFrame(summarizeReconcileFrameId);
    summarizeReconcileFrameId = null;
  }
}

function addNavigationListeners() {
  if (navigationListenersAreActive || summarizeRuntimeDisposed) return;
  for (const eventName of navigationEvents) {
    document.addEventListener(eventName, scheduleUrlChange);
  }
  window.addEventListener("popstate", scheduleUrlChange);
  window.addEventListener("pageshow", scheduleUrlChange);
  navigationListenersAreActive = true;
}

function removeNavigationListeners() {
  if (!navigationListenersAreActive) return;
  for (const eventName of navigationEvents) {
    document.removeEventListener(eventName, scheduleUrlChange);
  }
  window.removeEventListener("popstate", scheduleUrlChange);
  window.removeEventListener("pageshow", scheduleUrlChange);
  navigationListenersAreActive = false;
};

function reconcileSummarizeWindow() {
  summarizeReconcileFrameId = null;

  const videoSummarizeWindowContainer = document.querySelector(
    `${
      isDesktop(window.location.href)
        ? `ytd-watch-flexy div#columns div#secondary`
        : "ytm-slim-video-metadata-section-renderer h2.slim-video-information-title"
    }`,
  );

  const summarizeWrapper = reconcileSummarySingleton();

  if (videoSummarizeWindowContainer && !summarizeWrapper) {
    stopSummarizeDomObserver();
    Promise.resolve(renderSummarizeWindow()).then(
      restartSummarizeObserverWhenUnmounted,
      restartSummarizeObserverWhenUnmounted,
    );
  }
}

function restartSummarizeObserverWhenUnmounted() {
  if (!document.getElementById("videoSummarizeWindowContainer")) {
    startSummarizeDomObserver();
  }
}

function scheduleSummarizeReconcile() {
  if (!summarizeFeatureEnabled || summarizeReconcileFrameId !== null) return;
  summarizeReconcileFrameId = requestAnimationFrame(reconcileSummarizeWindow);
}

const observer = new MutationObserver(scheduleSummarizeReconcile);

async function initializeSummarizeRuntime() {
  currentUrl = window.location.href;
  currentSummaryVideoId = getSummaryVideoId(currentUrl);

  await runtimeSnapshotService.ready;
  const { flags = {} } = runtimeSnapshotService.getCurrent() ?? {};
  summarizeFeatureEnabled =
    flags[getConst.addSummarizeButtonState] ?? false;

  summaryStorageSubscriptions.subscribe(makeRequestWhenVideoSummarizeWindowOpen);
  summaryStorageSubscriptions.subscribe(changePickedSummaryTabListener);
  summaryStorageSubscriptions.setActive(summarizeFeatureEnabled);
  const unsubscribeSnapshot = runtimeSnapshotService.subscribe(
    validateRenderSummarizeWindow,
    { emitCurrent: false },
  );
  summaryStorageSubscriptions.addCleanup(unsubscribeSnapshot);

  if (summarizeFeatureEnabled) addNavigationListeners();
  startSummarizeDomObserver();
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    () => void initializeSummarizeRuntime(),
    { once: true },
  );
} else {
  void initializeSummarizeRuntime();
}

window.addEventListener("pagehide", (event) => {
  if (event.persisted) return;
  summarizeRuntimeDisposed = true;
  removeNavigationListeners();
  stopSummarizeDomObserver();
  if (navigationFrameId !== null) {
    cancelAnimationFrame(navigationFrameId);
    navigationFrameId = null;
  }
});
