/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

let additionalOptionsGeneration = 0;

function disabledAdditionalOptions() {
  additionalOptionsGeneration += 1;
  window.postMessage(
    {
      id: getConst.showNativePlayer,
      action: "setNativeVideoPlayer",
      isShowNativeVideoPlayer: false,
    },
    "*",
  );

  window.postMessage(
    {
      id: getConst.disableAutoplay,
      action: "setVideoAutoPlay",
      isDisableAutoPlay: false,
    },
    "*",
  );

  window.postMessage(
    {
      id: getConst.addSummarizeButtonState,
      action: "addSummarizeButton",
      isAddSummarizeButton: false,
    },
    "*",
  );

  window.postMessage({ type: "SET_VIDEO_QUALITY", videoQuality: "auto" }, "*");

  validateFont("default");
  validateAccentColor("default");
  validateSecondColor("default");
  validatePrimaryColor("default");
  startThumbnailReplacing("hqdefault");
  triggerThumbnailUpdate("hqdefault");
  validateDisableShortBlockHandler(false);
}

function activateAdditionalOptions() {
  const generation = ++additionalOptionsGeneration;
  return storageService
    .get([getConst.system, getConstNotSyncing.notSyncingState])
    .then((result) => {
      const enabled = result[getConstNotSyncing.notSyncingState]?.[
        getConstNotSyncing.extensionIsEnabledData
      ] ?? true;
      if (!enabled || generation !== additionalOptionsGeneration) return;
      const { flags = {} } = runtimeSnapshotService.getCurrent() ?? {};

      const systemState = result[getConst.system] ?? {};
      const summarizeWindowState =
        systemState[getConst.summarizeWindowState] ?? {};

      const videoQuality = flags[getConst.videoQuality] ?? "auto";
      const isShowNativeVideoPlayer = flags[getConst.showNativePlayer] ?? false;
      const isDisableAutoPlay = flags[getConst.disableAutoplay] ?? false;
      const isAddSummarizeButton =
        flags[getConst.addSummarizeButtonState] ?? false;
      const isShowSummarizeWindow =
        summarizeWindowState[getConst.isShowSummarizeWindow] ?? false;
      const fontToSet = flags["untrap_appearance_font"] ?? "default";
      const accentColorToSet = flags["untrap_appearance_color"] ?? "default";
      const primaryColorToSet =
        flags["untrap_appearance_primary_bg_color"] ?? "default";
      const disableShortsInfinityScroll =
        flags["untrap_shorts_page_disable_exclude_scrolling"] ?? false;

      window.postMessage(
        {
          id: getConst.showNativePlayer,
          action: "setNativeVideoPlayer",
          isShowNativeVideoPlayer,
        },
        "*",
      );

      window.postMessage(
        {
          id: getConst.disableAutoplay,
          action: "setVideoAutoPlay",
          isDisableAutoPlay,
        },
        "*",
      );

      window.postMessage(
        {
          id: getConst.addSummarizeButtonState,
          action: "addSummarizeButton",
          isAddSummarizeButton,
        },
        "*",
      );

      window.postMessage(
        {
          id: getConst.isShowSummarizeWindow,
          action: "showSummarizeWindow",
          isShowSummarizeWindow,
        },
        "*",
      );

      window.postMessage({ type: "SET_VIDEO_QUALITY", videoQuality }, "*");

      validateFont(fontToSet);
      validateAccentColor(accentColorToSet);
      validateSecondColor(accentColorToSet);
      validatePrimaryColor(primaryColorToSet);

      validateDisableShortBlockHandler(disableShortsInfinityScroll);
    });
}
