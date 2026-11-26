/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst, getConstNotSyncing } from "../../shared/constants/storageKeys.js";
import { storageEntityKeysList } from "../../shared/constants/stateBuckets.js";
import {
  canUseCloudSync,
  getSyncFields,
  shouldApplyRemoteSettings,
} from "../../shared/sync/syncApply.js";
import {
  deserializeFeaturesSettings,
  mergeApplyPayloadWithLocal,
  serializeFeaturesSettings,
} from "../../shared/sync/syncSerialization.js";
import { filterSyncValue } from "../../shared/sync/syncFilter.js";
import {
  createCloudSyncMeta,
  getCloudSyncRetryDelay,
} from "./cloudSyncConstants.js";

function getContext(store) {
  const system = store[getConst.system] ?? {};
  const local = store[getConstNotSyncing.notSyncingState] ?? {};
  return {
    system,
    local,
    uuid: system[getConst.sharedState]?.[getConst.userUniqueIdentifier] ?? "",
    lastSync: local[getConstNotSyncing.lastSyncingDateData] ?? "0",
    eligible: canUseCloudSync({
      appIsPro: local[getConstNotSyncing.isUserPro] ?? false,
      uuid: system[getConst.sharedState]?.[getConst.userUniqueIdentifier] ?? "",
      isCloudSyncing:
        local[getConstNotSyncing.isCloudSyncingData] ?? false,
      isEnableExtension:
        local[getConstNotSyncing.extensionIsEnabledData] ?? true,
    }),
  };
}

function safeErrorCode(error) {
  return typeof error?.message === "string" && error.message
    ? error.message.slice(0, 120)
    : "cloud_sync_failed";
}

export function createCloudSyncCoordinator({
  repository,
  fetchSettings,
  updateSettings,
  rebuildRuntimeSnapshot,
  scheduleRetry,
  clock = { now: () => Date.now() },
}) {
  let queue = Promise.resolve();
  let localWriteGeneration = 0;

  function serializeStore(store) {
    return serializeFeaturesSettings({
      store,
      storageEntityKeysList,
      filterObjectRecursively: filterSyncValue,
    });
  }

  async function clearRetry(lastSuccessAt = 0) {
    await repository.set({
      [getConst.cloudSyncMeta]: createCloudSyncMeta({ lastSuccessAt }),
    });
  }

  async function saveSuccess(store, timestamp) {
    const context = getContext(store);
    await repository.set({
      [getConstNotSyncing.notSyncingState]: {
        ...context.local,
        [getConstNotSyncing.lastSyncingDateData]: String(timestamp),
      },
      [getConst.cloudSyncMeta]: createCloudSyncMeta({
        lastSuccessAt: timestamp,
      }),
    });
  }

  async function saveFailure(operation, error) {
    const store = await repository.getAll();
    const current = createCloudSyncMeta(store[getConst.cloudSyncMeta]);
    const retryCount = current.retryCount + 1;
    const nextRetryAt = clock.now() + getCloudSyncRetryDelay(retryCount);
    await repository.set({
      [getConst.cloudSyncMeta]: createCloudSyncMeta({
        ...current,
        pendingOperation: operation,
        retryCount,
        nextRetryAt,
        lastError: safeErrorCode(error),
      }),
    });
    await scheduleRetry(nextRetryAt);
  }

  async function pull() {
    const generationAtStart = localWriteGeneration;
    const before = await repository.getAll();
    const initial = getContext(before);
    if (!initial.eligible) {
      await clearRetry();
      return { synced: false, reason: "not_eligible" };
    }

    try {
      const remote = await fetchSettings({
        fields: getSyncFields(),
      });
      const latestStore = await repository.getAll();
      const latest = getContext(latestStore);
      if (localWriteGeneration !== generationAtStart) {
        return { synced: false, reason: "local_changed" };
      }
      if (!latest.eligible || latest.uuid !== initial.uuid) {
        await clearRetry();
        return { synced: false, reason: "session_changed" };
      }
      if (!shouldApplyRemoteSettings({
        remoteLastModified: remote.untrap_LastSettingsModified,
        localLastSync: latest.lastSync,
      })) {
        await clearRetry(Number(latest.lastSync) || 0);
        return { synced: false, reason: "local_is_current" };
      }
      if (typeof remote.untrap_FeaturesSettings !== "string") {
        throw new Error("cloud_sync_invalid_payload");
      }

      const payload = deserializeFeaturesSettings(
        remote.untrap_FeaturesSettings,
      );
      if (
        (payload[getConst.optionsState] !== undefined &&
          (!payload[getConst.optionsState] ||
            typeof payload[getConst.optionsState] !== "object" ||
            Array.isArray(payload[getConst.optionsState]))) ||
        (payload[getConst.system] !== undefined &&
          (!payload[getConst.system] ||
            typeof payload[getConst.system] !== "object" ||
            Array.isArray(payload[getConst.system])))
      ) {
        throw new Error("cloud_sync_invalid_payload");
      }
      const merged = mergeApplyPayloadWithLocal({
        payload,
        localSystemConfig: latest.system,
      });
      const timestamp = Number(remote.untrap_LastSettingsModified);
      await repository.set(merged);
      await saveSuccess(await repository.getAll(), timestamp);
      await rebuildRuntimeSnapshot();
      return { synced: true, direction: "pull", timestamp };
    } catch (error) {
      await saveFailure("pull", error);
      throw error;
    }
  }

  async function push() {
    const store = await repository.getAll();
    const context = getContext(store);
    if (!context.eligible) {
      await clearRetry();
      return { synced: false, reason: "not_eligible" };
    }

    const timestamp = Math.max(
      clock.now(),
      (Number(context.lastSync) || 0) + 1,
    );
    const featuresSettings = serializeStore(store);

    try {
      const result = await updateSettings({
        featuresSettings,
        lastModified: String(timestamp),
      });
      if (result !== "Updated") throw new Error("cloud_sync_update_rejected");
      const latestStore = await repository.getAll();
      const latest = getContext(latestStore);
      if (latest.uuid !== context.uuid) {
        await clearRetry();
        return { synced: false, reason: "session_changed" };
      }
      await saveSuccess(latestStore, timestamp);
      const hasPendingLocalChanges =
        serializeStore(latestStore) !== featuresSettings;

      if (hasPendingLocalChanges) {
        await repository.set({
          [getConst.cloudSyncMeta]: createCloudSyncMeta({
            pendingOperation: "push",
            nextRetryAt: clock.now(),
            lastSuccessAt: timestamp,
          }),
        });
        await scheduleRetry(clock.now());
      }

      return {
        synced: true,
        direction: "push",
        timestamp,
        pendingLocalChanges: hasPendingLocalChanges,
      };
    } catch (error) {
      await saveFailure("push", error);
      throw error;
    }
  }

  function enqueue(operation) {
    const task = queue.then(() => (operation === "push" ? push() : pull()));
    queue = task.catch(() => undefined);
    return task;
  }

  return {
    pull: () => enqueue("pull"),
    push() {
      localWriteGeneration += 1;
      return enqueue("push");
    },
    async retryPending() {
      const store = await repository.getAll();
      const meta = createCloudSyncMeta(store[getConst.cloudSyncMeta]);
      if (!meta.pendingOperation) return { synced: false, reason: "no_retry" };
      if (meta.nextRetryAt > clock.now()) {
        await scheduleRetry(meta.nextRetryAt);
        return { synced: false, reason: "not_due" };
      }
      return enqueue(meta.pendingOperation);
    },
  };
}
