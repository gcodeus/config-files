/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createCalendarWakeup, CALENDAR_WATCH_ALARM } from "./calendarWakeup.js";
import { createAccessPolicyManager } from "../access/accessPolicyManager.js";
import { ACCESS_BOUNDARY_ALARM } from "../../shared/access/accessPolicyModel.js";
import { ENVIRONMENT_OPTIMIZATION_ALARM } from "../../shared/environments/environmentOptimizationModel.js";
import { SESSION_BOUNDARY_ALARM } from "../../shared/sessions/sessionV2Model.js";
import { createSessionGateCoordinator } from "../gates/sessionGateCoordinator.js";
import { createSessionManager } from "./sessionManager.js";
import { createSessionV2Migration } from "./sessionV2Migration.js";

export function createSessionArchitectureV2({
  browserApi,
  repository,
  environmentOptimizationCoordinator,
  rebuildRuntimeSnapshot,
  ensureRuntimeReady = async () => undefined,
  clock = { now: () => Date.now() },
}) {
  const gateCoordinator = createSessionGateCoordinator({ repository, clock });
  const accessPolicyManager = createAccessPolicyManager({
    browserApi,
    repository,
    clock,
    onStateChanged: (reason) => gateCoordinator.resolve(reason),
  });
  const sessionManager = createSessionManager({
    browserApi,
    repository,
    accessPolicyManager,
    rebuildRuntimeSnapshot,
    clock,
    onStateChanged: (reason) => gateCoordinator.resolve(reason),
  });
  const migration = createSessionV2Migration({ repository, clock });
  let started = false;
  let readinessPromise = null;
  let operationQueue = Promise.resolve();

  const calendarWakeup = createCalendarWakeup({
    browserApi, repository, clock,
    onWake: () => serializeOperation(reconcileCalendarInternal),
  });

  function serializeOperation(task) {
    const operation = async () => {
      try { return await task(); }
      finally { await calendarWakeup.sync(); }
    };
    const next = operationQueue.then(operation, operation);
    operationQueue = next.catch(() => undefined);
    return next;
  }

  async function refreshEnvironmentAutomation(reason) {
    const result = await environmentOptimizationCoordinator?.restore?.(reason);
    if (result && Object.hasOwn(result, "environmentId")) {
      await sessionManager.updateEnvironment(result.environmentId, "schedule");
    }
    return result;
  }

  async function restoreInternal(reason) {
    await migration.run(reason);
    await refreshEnvironmentAutomation(reason);
    await accessPolicyManager.restore(reason);
    await sessionManager.restore(reason);
    await sessionManager.reconcileEnvironmentCatalog(`restore-${reason}`);
    const gate = await gateCoordinator.resolve(`restore-${reason}`);
    started = true;
    return { started, gate };
  }

  async function reconcileCalendarInternal() {
    await refreshEnvironmentAutomation("calendar-reconcile");
    await accessPolicyManager.restore("calendar-reconcile");
    await sessionManager.restore("calendar-reconcile");
    await gateCoordinator.resolve("calendar-reconcile");
    calendarWakeup.acknowledgeZone();
    return { ok: true };
  }

  function ensureReady(reason = "runtime-entry") {
    if (started) return Promise.resolve({ started: true });
    if (!readinessPromise) {
      readinessPromise = Promise.resolve()
        .then(() => ensureRuntimeReady())
        .then(() => serializeOperation(() => restoreInternal(reason)))
        .finally(() => {
          readinessPromise = null;
        });
    }
    return readinessPromise;
  }

  return {
    accessPolicyManager,
    gateCoordinator,
    sessionManager,
    runCommand(operation) {
      return serializeOperation(operation);
    },
    ensureReady,
    restore(reason = "startup") {
      return serializeOperation(() => restoreInternal(reason));
    },
    reconcileCalendar() {
      return serializeOperation(reconcileCalendarInternal);
    },
    handleAlarm(alarm) {
      let operation = null;
      if (alarm?.name === ACCESS_BOUNDARY_ALARM) {
        operation = () => accessPolicyManager.restore("alarm");
      }
      if (alarm?.name === SESSION_BOUNDARY_ALARM) {
        operation = () => sessionManager.restore("alarm");
      }
      if (alarm?.name === ENVIRONMENT_OPTIMIZATION_ALARM) {
        operation = async () => {
          await refreshEnvironmentAutomation("schedule-boundary");
          await gateCoordinator.resolve("environment-schedule-boundary");
        };
      }
      if (alarm?.name === CALENDAR_WATCH_ALARM) {
        operation = () => calendarWakeup.isDue() ? reconcileCalendarInternal() : undefined;
      }
      if (!operation) return false;
      void ensureReady(`alarm-${alarm.name}`)
        .then(() => serializeOperation(operation))
        .catch((error) => console.error("Session v2 alarm restore failed", error));
      return true;
    },
    handleEnvironmentSettingsChange(reason = "settings-change") {
      return serializeOperation(async () => {
        const result = await environmentOptimizationCoordinator
          ?.handleSettingsChange?.();
        if (result && Object.hasOwn(result, "environmentId")) {
          await sessionManager.updateEnvironment(result.environmentId, reason);
        }
        await sessionManager.reconcileEnvironmentCatalog(reason);
        return await gateCoordinator.resolve(`environment-${reason}`);
      });
    },
    synchronizeLegacyConfiguration(reason = "storage-change") {
      return serializeOperation(async () => {
        await Promise.all([
          sessionManager.synchronizeLegacyConfig(reason),
          accessPolicyManager.synchronizeLegacy(reason),
        ]);
        return await gateCoordinator.resolve(`legacy-${reason}`);
      });
    },
    handleEnvironmentChange(environmentId, source = "environment") {
      return serializeOperation(async () => {
        await sessionManager.updateEnvironment(environmentId, source);
        await sessionManager.reconcileEnvironmentCatalog(source);
        return await gateCoordinator.resolve("environment-change");
      });
    },
    reconcileGateCache(reason = "gate-cache-change") {
      return serializeOperation(() => gateCoordinator.resolve(reason));
    },
    dispose() {
      calendarWakeup.dispose();
      sessionManager.dispose();
      accessPolicyManager.dispose();
      gateCoordinator.dispose();
      operationQueue = Promise.resolve();
      started = false;
      readinessPromise = null;
    },
    get started() {
      return started;
    },
  };
}
