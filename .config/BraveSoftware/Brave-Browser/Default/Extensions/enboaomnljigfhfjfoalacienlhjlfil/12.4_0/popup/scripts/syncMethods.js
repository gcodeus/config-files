/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/**
 * Thin popup compatibility adapter. Cloud sync ownership lives in background.
 */

import { LIFECYCLE_MESSAGES } from "../../shared/lifecycle/lifecycleConstants.js";
import { storageService } from "../services/storageService.js";

const browserApi = globalThis.browser ?? globalThis.chrome;

function sendSyncMessage(action) {
  return browserApi.runtime.sendMessage({ action }).catch((error) => {
    console.error(`Unable to request ${action}:`, error);
    return { synced: false, error: error.message ?? "sync_message_failed" };
  });
}

export function tryToSyncFromServer() {
  return sendSyncMessage(LIFECYCLE_MESSAGES.pullCloudSync);
}

export function updateSettingsStringInCloud() {
  return sendSyncMessage(LIFECYCLE_MESSAGES.pushCloudSync);
}

export function getCloudSyncStatus() {
  return sendSyncMessage(LIFECYCLE_MESSAGES.getCloudSyncStatus);
}

export function resolveLegacyCloudSync(choice, reviewToken) {
  return storageService.sendProtectedMessage({
    action: LIFECYCLE_MESSAGES.resolveLegacyCloudSync, choice, reviewToken,
  });
}

export function setCrossPlatformSync(enabled) {
  return storageService.sendProtectedMessage({
    action: LIFECYCLE_MESSAGES.setCrossPlatformSync,
    enabled: Boolean(enabled),
  });
}
