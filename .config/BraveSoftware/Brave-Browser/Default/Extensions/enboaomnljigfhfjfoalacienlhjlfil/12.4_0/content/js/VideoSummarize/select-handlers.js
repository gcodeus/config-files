/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

function updateSettingsMenuButton(settingsContainer, toggleMenuButton) {
  const isSettingsOpen = settingsContainer.dataset.state === "active";
  const tooltip = globalThis.UnTrapUiCopy.get(
    isSettingsOpen ? "common.closeSettings" : "common.settings",
  );

  toggleMenuButton.setAttribute("aria-pressed", String(isSettingsOpen));
  toggleMenuButton.setAttribute("aria-label", tooltip);
}

function setSummarySettingsOpen(videoSummarizeWindowContainer, nextValue) {
  const toggleMenuButton = videoSummarizeWindowContainer?.querySelector(
    ".transcript-language-button",
  );
  const contentContainer =
    videoSummarizeWindowContainer?.querySelector("#contentContainer");
  const settingsContainer =
    videoSummarizeWindowContainer?.querySelector("#settingsContainer");
  if (!toggleMenuButton || !contentContainer || !settingsContainer) return;

  contentContainer.dataset.state = nextValue ? "inactive" : "active";
  settingsContainer.dataset.state = nextValue ? "active" : "inactive";
  updateSettingsMenuButton(settingsContainer, toggleMenuButton);
}

function closeSummarySettingsForTab(tabElement) {
  const videoSummarizeWindowContainer = tabElement?.closest?.(
    "#videoSummarizeWindowContainer",
  );
  if (!videoSummarizeWindowContainer) return;
  setSummarySettingsOpen(videoSummarizeWindowContainer, false);
}

function setupSettingsMenuHandler() {
  const videoSummarizeWindowContainer = document.getElementById(
    "videoSummarizeWindowContainer",
  );
  if (!videoSummarizeWindowContainer) return;

  const contentContainer =
    videoSummarizeWindowContainer.querySelector("#contentContainer");
  const toggleMenuButton = videoSummarizeWindowContainer.querySelector(
    ".transcript-language-button",
  );
  if (!toggleMenuButton || !contentContainer) return;

  toggleMenuButton.onclick = function () {
    const opensSettings = contentContainer.dataset.state === "active";
    setSummarySettingsOpen(videoSummarizeWindowContainer, opensSettings);
  };

  setSummarySettingsOpen(
    videoSummarizeWindowContainer,
    videoSummarizeWindowContainer.querySelector("#settingsContainer")?.dataset
      .state === "active",
  );
}

function setupNativeSummarySelect(config) {
  const videoSummarizeWindowContainer = document.getElementById(
    "videoSummarizeWindowContainer",
  );
  const select = videoSummarizeWindowContainer?.querySelector(
    config.selectorClass,
  );
  if (!select) return;

  const visibleValue = select.parentElement.querySelector(".summary-settings-select-value");
  const refreshValue = () => {
    if (visibleValue) visibleValue.textContent = select.selectedOptions[0]?.textContent ?? "";
  };
  refreshValue();
  storageService.get(getConst.system).then((result) => {
    const systemState = result[getConst.system] ?? {};
    const summarizeWindowState =
      systemState[getConst.summarizeWindowState] ?? {};
    select.value =
      summarizeWindowState[config.storageKey] ?? config.defaultValue;
    refreshValue();
  });

  select.addEventListener("change", async () => {
    refreshValue();
    select.disabled = true;
    try {
      const currentTabElement =
        videoSummarizeWindowContainer.querySelector(".tabs-element[aria-selected='true']");
      const { channelsToAbort, generateFunction } = config.regenerateOnChange
        ? getFetchData(currentTabElement)
        : {};

      await storageService.executeSemantic(
        storageService.semanticCommands.summarizePatchState,
        { patch: { [config.storageKey]: select.value } },
        { sync: true },
      );

      if (config.regenerateOnChange) {
        startLoader();
        if (channelsToAbort && generateFunction) {
          onClickGenerateSummarizeData(channelsToAbort, generateFunction);
        }
      }
    } finally {
      select.disabled = false;
    }
  });
}
