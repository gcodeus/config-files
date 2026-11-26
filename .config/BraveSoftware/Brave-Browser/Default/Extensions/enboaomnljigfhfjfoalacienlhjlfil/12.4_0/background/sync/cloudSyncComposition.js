/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst, getConstNotSyncing } from "../../shared/constants/storageKeys.js";
import { TOKEN_SESSION_STORAGE_KEY } from "../auth/tokenSessionCoordinator.js";
import { canUseCloudSync } from "../../shared/sync/syncApply.js";
import { filterSyncValue } from "../../shared/sync/syncFilter.js";
import {
  createSettingsSyncV2Coordinator,
  detectSettingsSyncPlatform,
} from "../../shared/sync/settingsSyncV2.js";
import { createCloudSyncAlarmScheduler } from "./cloudSyncAlarmScheduler.js";
import { createCloudSyncMeta, getCloudSyncRetryDelay } from "./cloudSyncConstants.js";
import { createCloudSettingsAdapter } from "./cloudSettingsAdapter.js";
import { prepareEnvironmentSyncCommit } from "./environmentSyncCommit.js";

export function createBackgroundCloudSyncCoordinator({
  repository,
  api,
  authorizedRequest,
  loadCatalog,
  getCatalogGeneration,
  getIgnoredRemoteBindingIds,
  rebuildRuntimeSnapshot,
  browserApi,
  createCoordinator = createSettingsSyncV2Coordinator,
}) {
  const adapter = createCloudSettingsAdapter({ api, authorizedRequest });
  return createCoordinator({
    repository,
    fetchSnapshot: adapter.fetchSync,
    mergeSnapshot: adapter.mergeSync,
    loadCatalog,
    getCatalogGeneration,
    sessionPaths: [
      [getConst.system, getConst.sharedState, getConst.userUniqueIdentifier],
      [getConstNotSyncing.notSyncingState, getConstNotSyncing.isUserPro],
      [getConstNotSyncing.notSyncingState, getConstNotSyncing.isCloudSyncingData],
      [getConstNotSyncing.notSyncingState, getConstNotSyncing.extensionIsEnabledData],
      [TOKEN_SESSION_STORAGE_KEY, "sessionId"],
      [TOKEN_SESSION_STORAGE_KEY, "user", "uuid"],
    ],
    getContext(store) {
      const system = store[getConst.system] ?? {};
      const local = store[getConstNotSyncing.notSyncingState] ?? {};
      const uuid =
        system[getConst.sharedState]?.[getConst.userUniqueIdentifier] ?? "";
      return {
        local,
        uuid,
        sessionId: store[TOKEN_SESSION_STORAGE_KEY]?.sessionId,
        eligible: canUseCloudSync({
          appIsPro: local[getConstNotSyncing.isUserPro] ?? false,
          uuid,
          isCloudSyncing:
            local[getConstNotSyncing.isCloudSyncingData] ?? false,
          isEnableExtension:
            local[getConstNotSyncing.extensionIsEnabledData] ?? true,
        }),
      };
    },
    createMeta: createCloudSyncMeta,
    retryDelay: getCloudSyncRetryDelay,
    platform: detectSettingsSyncPlatform(),
    optionsStorageKey: getConst.optionsState,
    systemStorageKey: getConst.system,
    systemBuckets: [
      getConst.extensionUiState,
      getConst.youtubePageState,
      getConst.summarizeWindowState,
    ],
    localStorageKey: getConstNotSyncing.notSyncingState,
    lastSyncKey: getConstNotSyncing.lastSyncingDateData,
    metaStorageKey: getConst.cloudSyncMeta,
    filterValue: filterSyncValue,
    prepareRelatedSettings: prepareEnvironmentSyncCommit,
    getIgnoredRemoteBindingIds,
    rebuildRuntimeSnapshot,
    scheduleRetry: createCloudSyncAlarmScheduler(browserApi),
  });
}
