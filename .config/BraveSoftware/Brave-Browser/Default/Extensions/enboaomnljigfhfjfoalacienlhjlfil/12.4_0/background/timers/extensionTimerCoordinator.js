/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConstNotSyncing } from "../../shared/constants/storageKeys.js";

export const EXTENSION_BLOCK_ALARM = "untrap-extension-block-deadline";
export const EXTENSION_ENABLE_ALARM = "untrap-extension-enable-deadline";

const TIMER_CONFIG = {
  block: {
    alarm: EXTENSION_BLOCK_ALARM,
    durationKey: getConstNotSyncing.extensionBlockTime,
    elapsedKey: getConstNotSyncing.extensionBlockLastedTime,
    deadlineKey: getConstNotSyncing.extensionBlockDeadline,
    enabledOnComplete: true,
  },
  enable: {
    alarm: EXTENSION_ENABLE_ALARM,
    durationKey: getConstNotSyncing.extensionEnableTime,
    elapsedKey: getConstNotSyncing.extensionEnableLastedTime,
    deadlineKey: getConstNotSyncing.extensionEnableDeadline,
    enabledOnComplete: false,
  },
};

export function createExtensionTimerCoordinator({
  browserApi,
  now = Date.now,
  patchNotSyncingState = null,
}) {
  let operationQueue = Promise.resolve();

  function serialize(operation) {
    const result = operationQueue.then(operation, operation);
    operationQueue = result.catch(() => {});
    return result;
  }

  async function readState() {
    const result = await browserApi.storage.local.get(
      getConstNotSyncing.notSyncingState,
    );
    return result[getConstNotSyncing.notSyncingState] ?? {};
  }

  async function patchState(patch) {
    if (patchNotSyncingState) {
      await patchNotSyncingState(patch);
      return;
    }
    const state = await readState();
    await browserApi.storage.local.set({
      [getConstNotSyncing.notSyncingState]: { ...state, ...patch },
    });
  }

  async function clearAlarm(name) {
    if (browserApi.alarms?.clear) await browserApi.alarms.clear(name);
  }

  async function finish(kind) {
    const config = TIMER_CONFIG[kind];
    await clearAlarm(config.alarm);
    await patchState({
      [getConstNotSyncing.extensionIsEnabledData]: config.enabledOnComplete,
      [config.durationKey]: 0,
      [config.elapsedKey]: 0,
      [config.deadlineKey]: 0,
    });
  }

  async function cancel(kind) {
    const config = TIMER_CONFIG[kind];
    await clearAlarm(config.alarm);
    await patchState({
      [config.durationKey]: 0,
      [config.elapsedKey]: 0,
      [config.deadlineKey]: 0,
    });
  }

  async function schedule(kind, { preserveDeadline = false } = {}) {
    const config = TIMER_CONFIG[kind];
    const oppositeKind = kind === "block" ? "enable" : "block";

    if (!preserveDeadline) await cancel(oppositeKind);

    const state = await readState();
    const durationMinutes = state[config.durationKey];
    const elapsedSeconds = state[config.elapsedKey] ?? 0;
    // A start message schedules the committed timer; it does not renew it.
    // New manual transitions clear or replace the deadline in their own write.
    let deadline = state[config.deadlineKey];

    if (!Number.isFinite(deadline) || deadline <= 0) {
      if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
        await clearAlarm(config.alarm);
        return false;
      }
      const remainingSeconds = Math.max(
        0,
        durationMinutes * 60 -
          (Number.isFinite(elapsedSeconds) ? elapsedSeconds : 0),
      );
      deadline = now() + remainingSeconds * 1000;
      await patchState({ [config.deadlineKey]: deadline });
    }

    if (deadline <= now()) {
      await finish(kind);
      return true;
    }

    if (browserApi.alarms?.create) {
      await browserApi.alarms.create(config.alarm, { when: deadline });
    }
    return true;
  }

  async function handleAlarm(alarm) {
    const entry = Object.entries(TIMER_CONFIG).find(
      ([, config]) => config.alarm === alarm?.name,
    );
    if (!entry) return false;

    const [, config] = entry;
    const state = await readState();
    const deadline = state[config.deadlineKey];

    if (!Number.isFinite(deadline) || deadline <= 0) {
      await clearAlarm(config.alarm);
      return false;
    }

    if (deadline > now()) {
      if (browserApi.alarms?.create) {
        await browserApi.alarms.create(config.alarm, { when: deadline });
      }
      return false;
    }

    await finish(entry[0]);
    return true;
  }

  async function restore() {
    const state = await readState();
    const activeKind = state[getConstNotSyncing.extensionIsEnabledData]
      ? "enable"
      : "block";
    const inactiveKind = activeKind === "block" ? "enable" : "block";

    await cancel(inactiveKind);
    await schedule(activeKind, { preserveDeadline: true });
  }

  return {
    start(kind, options) {
      return serialize(() => schedule(kind, options));
    },
    stop(kind) {
      return serialize(() => finish(kind));
    },
    restore() {
      return serialize(restore);
    },
    handleAlarm(alarm) {
      return serialize(() => handleAlarm(alarm));
    },
  };
}
