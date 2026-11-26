/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { inStorageTransaction } from "../storage/storageTransactions.js";
import { resolveSessionGateInRepository } from "../gates/sessionGateCoordinator.js";
import { getConst } from "../../shared/constants/storageKeys.js";
import {
  ACCESS_BOUNDARY_ALARM,
  createAccessConfigFromLegacy,
  createDefaultAccessPolicyConfig,
  createDefaultAccessPolicyRuntime,
  evaluateAccessPolicy,
  normalizeAccessPolicyConfig,
  normalizeAccessPolicyRuntime,
} from "../../shared/access/accessPolicyModel.js";

function objectAt(value, key) {
  const candidate = value?.[key];
  return candidate && typeof candidate === "object" && !Array.isArray(candidate)
    ? candidate
    : {};
}

function sameValue(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function createAccessPolicyManager({
  browserApi,
  repository,
  onStateChanged = null,
  clock = { now: () => Date.now() },
}) {
  let queue = Promise.resolve();
  let effectQueue = Promise.resolve();

  function serialize(task) {
    const operation = async () => {
      let scope;
      const result = await inStorageTransaction(repository, async view => {
        scope = { repository: view };
        const result = await task(scope);
        if (scope.effect) await resolveSessionGateInRepository(view, `access-${scope.effect.reason}`, clock);
        return result;
      });
      await publishEffects(scope);
      return result;
    };
    const next = queue.then(operation, operation);
    queue = next.catch(() => undefined);
    return next;
  }

  async function syncAlarm(nextBoundaryAt) {
    await browserApi.alarms?.clear?.(ACCESS_BOUNDARY_ALARM);
    if (!nextBoundaryAt) return;
    await browserApi.alarms?.create?.(ACCESS_BOUNDARY_ALARM, {
      when: Math.max(nextBoundaryAt, clock.now() + 100),
    });
  }

  function publishEffects(scope) {
    const next = effectQueue.then(() => publishCurrentEffects(scope));
    effectQueue = next.catch(() => undefined);
    return next;
  }

  async function publishCurrentEffects(scope) {
    if (!scope.effect) return;
    // Another settings writer may have committed while browser callbacks were
    // pending. Derive the alarm from current state, never a captured deadline.
    const current = await repository.get([getConst.accessPolicyConfig, getConst.accessPolicyRuntime]);
    const evaluated = evaluateAccessPolicy({
      config: current[getConst.accessPolicyConfig], runtime: current[getConst.accessPolicyRuntime], now: clock.now(),
    });
    await syncAlarm(evaluated.nextBoundaryAt);
    if (scope.effect.notify) await onStateChanged?.(`access-${scope.effect.reason}`);
  }

  async function evaluateInternal(scope, reason) {
    const { repository } = scope;
    const store = await repository.get([
      getConst.accessPolicyConfig,
      getConst.accessPolicyRuntime,
    ]);
    const config = normalizeAccessPolicyConfig(
      store[getConst.accessPolicyConfig] ?? createDefaultAccessPolicyConfig(),
    );
    const result = evaluateAccessPolicy({
      config,
      runtime:
        store[getConst.accessPolicyRuntime] ?? createDefaultAccessPolicyRuntime(),
      now: clock.now(),
    });
    const writes = {};
    if (!sameValue(store[getConst.accessPolicyConfig], config)) {
      writes[getConst.accessPolicyConfig] = config;
    }
    if (!sameValue(store[getConst.accessPolicyRuntime], result.runtime)) {
      writes[getConst.accessPolicyRuntime] = result.runtime;
    }
    if (
      store[getConst.accessPolicyRuntime]?.temporaryBlock &&
      !result.runtime.temporaryBlock
    ) {
      const systemStore = await repository.get(getConst.system);
      const system = systemStore[getConst.system] ?? {};
      const page = objectAt(system, getConst.youtubePageState);
      const ui = objectAt(system, getConst.extensionUiState);
      writes[getConst.system] = {
        ...system,
        [getConst.youtubePageState]: {
          ...page,
          [getConst.youtubeBlockingTemporaryIsActiveData]: false,
        },
        [getConst.extensionUiState]: {
          ...ui,
          [getConst.temporaryBlockToggleFeature]: false,
        },
      };
    }
    if (Object.keys(writes).length > 0) await repository.set(writes);
    scope.effect = { reason, notify: scope.effect?.notify || Object.hasOwn(writes, getConst.accessPolicyRuntime) };
    return result;
  }

  async function synchronizeLegacyInternal(scope, reason) {
    const { repository } = scope;
    const store = await repository.get([
      getConst.system,
      getConst.accessPolicyConfig,
      getConst.accessPolicyRuntime,
    ]);
    const system = store[getConst.system] ?? {};
    const page = objectAt(system, getConst.youtubePageState);
    const ui = objectAt(system, getConst.extensionUiState);
    const currentRuntime = normalizeAccessPolicyRuntime(
      store[getConst.accessPolicyRuntime],
    );
    const temporaryActive =
      page[getConst.youtubeBlockingTemporaryIsActiveData] === true &&
      ui[getConst.temporaryBlockToggleFeature] === true;
    const startedAt = Date.parse(
      page[getConst.youtubeBlockingTemporaryStartDateData] ?? "",
    );
    const durationSeconds = Number(
      page[getConst.youtubeBlockingTemporaryDurationData],
    );
    const temporaryBlock =
      temporaryActive &&
      Number.isFinite(startedAt) &&
      Number.isFinite(durationSeconds) &&
      durationSeconds > 0
        ? {
            startedAt,
            endsAt: startedAt + durationSeconds * 1_000,
            blockExtension:
              page[getConst.youtubeBlockingTemporaryBlockExtensionData] === true,
          }
        : null;
    const config = createAccessConfigFromLegacy({
      active:
        page[getConst.youtubeBlockingScheduleIsActiveData] === true &&
        ui[getConst.scheduleBlockToggleFeature] === true,
      blockExtension:
        page[getConst.youtubeBlockingScheduleBlockExtensionData] === true,
      groups: page[getConst.youtubeBlockingScheduleGroupsData] ?? [],
    });
    if (
      sameValue(store[getConst.accessPolicyConfig], config) &&
      sameValue(currentRuntime.temporaryBlock, temporaryBlock)
    ) {
      return await evaluateInternal(scope, `legacy-${reason}`);
    }
    await repository.set({
      [getConst.accessPolicyConfig]: config,
      [getConst.accessPolicyRuntime]: {
        ...currentRuntime,
        revision: currentRuntime.revision + 1,
        temporaryBlock,
        updatedAt: clock.now(),
      },
    });
    return await evaluateInternal(scope, `legacy-${reason}`);
  }

  return {
    // Used by Session commands inside their existing transaction. Browser and
    // gate callbacks are explicitly handed back to the caller for after commit.
    async prepareRestriction(view) {
      const scope = { repository: view };
      const result = await evaluateInternal(scope, "session-check");
      return {
        restriction: result.activeRestriction,
        afterCommit: scope.effect?.notify ? () => publishEffects(scope) : null,
      };
    },
    restore(reason = "startup") {
      return serialize(async scope => {
        const { repository } = scope;
        const store = await repository.get([
          getConst.accessPolicyConfig,
          getConst.accessPolicyRuntime,
        ]);
        if (!store[getConst.accessPolicyConfig]) {
          return await synchronizeLegacyInternal(scope, reason);
        }
        return await evaluateInternal(scope, reason);
      });
    },
    synchronizeLegacy(reason = "storage-change") {
      return serialize(scope => synchronizeLegacyInternal(scope, reason));
    },
    activateTemporaryBlock({ durationMinutes, blockExtension = false }) {
      return serialize(async scope => {
        const { repository } = scope;
        if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
          throw new Error("INVALID_TEMPORARY_BLOCK_DURATION");
        }
        const store = await repository.get([
          getConst.accessPolicyRuntime,
          getConst.system,
        ]);
        const current = normalizeAccessPolicyRuntime(
          store[getConst.accessPolicyRuntime],
        );
        const now = clock.now();
        const system = store[getConst.system] ?? {};
        const page = objectAt(system, getConst.youtubePageState);
        const ui = objectAt(system, getConst.extensionUiState);
        await repository.set({
          [getConst.accessPolicyRuntime]: {
            ...current,
            revision: current.revision + 1,
            temporaryBlock: {
              startedAt: now,
              endsAt: now + Math.round(durationMinutes * 60 * 1_000),
              blockExtension: blockExtension === true,
            },
            updatedAt: now,
          },
          [getConst.system]: {
            ...system,
            [getConst.youtubePageState]: {
              ...page,
              [getConst.youtubeBlockingTemporaryIsActiveData]: true,
              [getConst.youtubeBlockingTemporaryDurationData]:
                Math.round(durationMinutes * 60),
              [getConst.youtubeBlockingTemporaryBlockExtensionData]:
                blockExtension === true,
              [getConst.youtubeBlockingTemporaryStartDateData]:
                new Date(now).toISOString(),
            },
            [getConst.extensionUiState]: {
              ...ui,
              [getConst.temporaryBlockToggleFeature]: true,
            },
          },
        });
        return await evaluateInternal(scope, "temporary-activated");
      });
    },
    deactivateTemporaryBlock() {
      return serialize(async scope => {
        const { repository } = scope;
        const store = await repository.get([
          getConst.accessPolicyRuntime,
          getConst.system,
        ]);
        const current = normalizeAccessPolicyRuntime(
          store[getConst.accessPolicyRuntime],
        );
        const system = store[getConst.system] ?? {};
        const page = objectAt(system, getConst.youtubePageState);
        const ui = objectAt(system, getConst.extensionUiState);
        await repository.set({
          [getConst.accessPolicyRuntime]: {
            ...current,
            revision: current.revision + 1,
            temporaryBlock: null,
            updatedAt: clock.now(),
          },
          [getConst.system]: {
            ...system,
            [getConst.youtubePageState]: {
              ...page,
              [getConst.youtubeBlockingTemporaryIsActiveData]: false,
            },
            [getConst.extensionUiState]: {
              ...ui,
              [getConst.temporaryBlockToggleFeature]: false,
            },
          },
        });
        return await evaluateInternal(scope, "temporary-deactivated");
      });
    },
    configureScheduledBlock(config) {
      return serialize(async scope => {
        const { repository } = scope;
        await repository.set({
          [getConst.accessPolicyConfig]: normalizeAccessPolicyConfig(config),
        });
        return await evaluateInternal(scope, "schedule-configured");
      });
    },
    getCurrentRestriction() {
      return serialize(async scope => {
        const { repository } = scope;
        const store = await repository.get([
          getConst.accessPolicyConfig,
          getConst.accessPolicyRuntime,
        ]);
        const result = evaluateAccessPolicy({
          config: store[getConst.accessPolicyConfig],
          runtime: store[getConst.accessPolicyRuntime],
          now: clock.now(),
        });
        if (!sameValue(store[getConst.accessPolicyRuntime], result.runtime)) {
          return (await evaluateInternal(scope, "access-check")).activeRestriction;
        }
        return result.activeRestriction;
      });
    },
    handleAlarm(alarm) {
      if (alarm?.name !== ACCESS_BOUNDARY_ALARM) return false;
      void serialize(scope => evaluateInternal(scope, "alarm")).catch((error) => {
        console.error("Access boundary restore failed", error);
      });
      return true;
    },
    dispose() {
      queue = Promise.resolve();
    },
  };
}
