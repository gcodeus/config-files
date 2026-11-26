/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export const CLOUD_SYNC_ALARM = "untrap-cloud-sync-retry";
export const CLOUD_SYNC_RETRY_BASE_MS = 30 * 1000;
export const CLOUD_SYNC_RETRY_MAX_MS = 60 * 60 * 1000;

export function createCloudSyncMeta(overrides = {}) {
  return {
    syncSchemaVersion: 0,
    revision: 0,
    platform: null,
    userUuid: null,
    crossPlatformEnabled: false,
    baseline: {},
    pendingOperation: null,
    desiredCrossPlatform: null,
    retryCount: 0,
    nextRetryAt: 0,
    lastSuccessAt: 0,
    lastError: null,
    ...overrides,
  };
}

export function getCloudSyncRetryDelay(retryCount) {
  return Math.min(
    CLOUD_SYNC_RETRY_BASE_MS * 2 ** Math.max(0, retryCount - 1),
    CLOUD_SYNC_RETRY_MAX_MS,
  );
}
