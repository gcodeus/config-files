/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export const CURRENT_STORAGE_SCHEMA_VERSION = 2;
export const CURRENT_RUNTIME_SNAPSHOT_SCHEMA_VERSION = 2;
export const CURRENT_RUNTIME_CONTRACT_VERSION = 1;

export const LIFECYCLE_MESSAGES = Object.freeze({
  ensureRuntimeReady: "ensureRuntimeReady",
  rebuildRuntimeSnapshot: "rebuildRuntimeSnapshot",
  pullCloudSync: "pullCloudSync",
  pushCloudSync: "pushCloudSync",
  getCloudSyncStatus: "getCloudSyncStatus",
  setCrossPlatformSync: "setCrossPlatformSync",
  resolveLegacyCloudSync: "resolveLegacyCloudSync",
});

export function createLifecycleMeta({
  storageSchemaVersion = 0,
  extensionVersion = "",
  optionsVersion = "",
  snapshotRevision = 0,
  migrationJournal = null,
  lastReadyAt = 0,
  lastError = null,
} = {}) {
  return {
    storageSchemaVersion,
    extensionVersion,
    optionsVersion,
    snapshotRevision,
    migrationJournal,
    lastReadyAt,
    lastError,
  };
}

export function isRuntimeSnapshotCompatible(
  snapshot,
  { extensionVersion, optionsVersion },
) {
  return Boolean(
    snapshot &&
      snapshot.schemaVersion === CURRENT_RUNTIME_SNAPSHOT_SCHEMA_VERSION &&
      snapshot.extensionVersion === extensionVersion &&
      snapshot.optionsVersion === optionsVersion &&
      typeof snapshot.revision === "number" &&
      typeof snapshot.css === "string" &&
      snapshot.flags &&
      typeof snapshot.flags === "object",
  );
}
