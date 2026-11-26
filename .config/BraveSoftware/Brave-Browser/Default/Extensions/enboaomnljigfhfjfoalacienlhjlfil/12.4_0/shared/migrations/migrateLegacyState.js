/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import {
  getConst,
  getConstNotSyncing,
} from "../constants/storageKeys.js";
import {
  extensionStateSettingsList,
  globalOptionsList,
  initDateSettingsList,
  metaStateSettingsList,
  scheduleDateSettingsList,
  sharedStateSettingsList,
  storageEntityKeysList,
  summarizeStateSettingsList,
  youtubePageStateSettingsList,
} from "../constants/stateBuckets.js";

export function isValueValidForLegacyMigration(
  value,
  { isRecognizedKey = false } = {},
) {
  if (value === null || value === undefined) {
    return false;
  }

  if (isRecognizedKey) {
    return true;
  }

  if (Array.isArray(value)) {
    return value.length > 0;
  }

  return Boolean(value);
}

export function createLegacyMigrationPlan({
  storeObject,
  isKnownOption = () => false,
}) {
  const storagePatch = {};
  const storagePatchWithoutSync = {};

  const storageSystemState = storeObject[getConst.system] ?? {};
  const storageState = storeObject[getConst.optionsState] ?? {};
  const storageNotSyncing =
    storeObject[getConstNotSyncing.notSyncingState] ?? {};

  const storageSharedState = storageSystemState[getConst.sharedState] ?? {};
  const storageMetaState = storageSystemState[getConst.meta] ?? {};
  const storageExtensionUIState =
    storageSystemState[getConst.extensionUiState] ?? {};
  const storageYoutubePageState =
    storageSystemState[getConst.youtubePageState] ?? {};
  const storageSummarizeState =
    storageSystemState[getConst.summarizeWindowState] ?? {};

  const storageMetaInitDateState = storageMetaState[getConst.init] ?? {};
  const storageMetaScheduleState =
    storageMetaState[getConst.updateSchedule] ?? {};

  const optionState = {};
  const notSyncingState = {};
  const sharedState = {};
  const metaState = {};
  const initDateMetaState = {};
  const scheduleUpdateMetaState = {};
  const extensionUiState = {};
  const youtubePageState = {};
  const summarizeWindowState = {};
  const keysToRemove = [];

  for (const [id, value] of Object.entries(storeObject)) {
    if (storageEntityKeysList.includes(id)) continue;

    const isOption = isKnownOption(id) || globalOptionsList.includes(id);
    const isRecognizedKey =
      isOption ||
      id === "undefined" ||
      Object.values(getConstNotSyncing).includes(id) ||
      sharedStateSettingsList.includes(id) ||
      metaStateSettingsList.includes(id) ||
      initDateSettingsList.includes(id) ||
      scheduleDateSettingsList.includes(id) ||
      extensionStateSettingsList.includes(id) ||
      youtubePageStateSettingsList.includes(id) ||
      summarizeStateSettingsList.includes(id);

    if (
      !isValueValidForLegacyMigration(value, { isRecognizedKey }) ||
      id === getConst.settingsStylesArray ||
      id === getConst.settingsStylesArrayMobile
    ) {
      keysToRemove.push(id);
      continue;
    }

    if (id === "undefined") {
      keysToRemove.push(id);
      notSyncingState[getConstNotSyncing.extensionThemeData] = value;
    } else if (Object.values(getConstNotSyncing).includes(id)) {
      notSyncingState[id] = value;
    } else if (sharedStateSettingsList.includes(id)) {
      sharedState[id] = value;
    } else if (metaStateSettingsList.includes(id)) {
      metaState[id] = value;
    } else if (initDateSettingsList.includes(id)) {
      initDateMetaState[id] = value;
    } else if (scheduleDateSettingsList.includes(id)) {
      scheduleUpdateMetaState[id] = value;
    } else if (extensionStateSettingsList.includes(id)) {
      extensionUiState[id] = value;
    } else if (youtubePageStateSettingsList.includes(id)) {
      youtubePageState[id] = value;
    } else if (summarizeStateSettingsList.includes(id)) {
      summarizeWindowState[id] = value;
    }

    if (isOption) {
      optionState[id] = value;
    }
  }

  if (Object.keys(optionState).length) {
    keysToRemove.push(...Object.keys(optionState));
    storagePatch[getConst.optionsState] = { ...storageState, ...optionState };
  }

  if (Object.keys(notSyncingState).length) {
    keysToRemove.push(...Object.keys(notSyncingState));
    storagePatchWithoutSync[getConstNotSyncing.notSyncingState] = {
      ...storageNotSyncing,
      ...notSyncingState,
    };
  }

  const hasSystemUpdates = Boolean(
    Object.keys(sharedState).length ||
      Object.keys(metaState).length ||
      Object.keys(extensionUiState).length ||
      Object.keys(youtubePageState).length ||
      Object.keys(summarizeWindowState).length ||
      Object.keys(initDateMetaState).length ||
      Object.keys(scheduleUpdateMetaState).length,
  );

  if (hasSystemUpdates) {
    keysToRemove.push(
      ...Object.keys(sharedState),
      ...Object.keys(metaState),
      ...Object.keys(extensionUiState),
      ...Object.keys(youtubePageState),
      ...Object.keys(summarizeWindowState),
      ...Object.keys(initDateMetaState),
      ...Object.keys(scheduleUpdateMetaState),
    );

    storagePatch[getConst.system] = {
      [getConst.sharedState]: Object.keys(sharedState).length
        ? { ...storageSharedState, ...sharedState }
        : storageSharedState,
      [getConst.meta]: Object.keys(metaState).length
        ? {
            ...storageMetaState,
            ...metaState,
            [getConst.init]: Object.keys(initDateMetaState).length
              ? { ...storageMetaInitDateState, ...initDateMetaState }
              : storageMetaInitDateState,
            [getConst.updateSchedule]: Object.keys(scheduleUpdateMetaState)
              .length
              ? { ...storageMetaScheduleState, ...scheduleUpdateMetaState }
              : storageMetaScheduleState,
          }
        : storageMetaState,
      [getConst.extensionUiState]: Object.keys(extensionUiState).length
        ? { ...storageExtensionUIState, ...extensionUiState }
        : storageExtensionUIState,
      [getConst.youtubePageState]: Object.keys(youtubePageState).length
        ? { ...storageYoutubePageState, ...youtubePageState }
        : storageYoutubePageState,
      [getConst.summarizeWindowState]: Object.keys(summarizeWindowState).length
        ? { ...storageSummarizeState, ...summarizeWindowState }
        : storageSummarizeState,
    };
  }

  const writes = { ...storagePatch, ...storagePatchWithoutSync };

  return {
    writes,
    removeKeys: [...new Set(keysToRemove)],
    shouldRebuildSnapshot: Object.keys(writes).length > 0,
  };
}
