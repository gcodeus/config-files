/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { inStorageTransaction } from "../storage/storageTransactions.js";
import { getConst } from "../../shared/constants/storageKeys.js";
import {
  ENVIRONMENT_OPTIMIZATION_ALARM,
  createDefaultEnvironmentAutomationRuntime,
  getNextEnvironmentScheduleBoundary,
  normalizeEnvironmentAutomationRuntime,
  normalizeEnvironmentOptimizationSettings,
  resolveActiveEnvironmentScheduleRule,
} from "../../shared/environments/environmentOptimizationModel.js";
import { ENVIRONMENT_ACTIVATION_SOURCES } from "./environmentActivation.js";
import { normalizeEnvironmentSessionDefaults } from "../../shared/sessions/environmentSessionModel.js";

function sameValue(left, right) {
  if (Object.is(left, right)) return true;
  if (!left || !right || typeof left !== "object" || typeof right !== "object") return false;
  if (Array.isArray(left) !== Array.isArray(right)) return false;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length &&
    keys.every(key => Object.hasOwn(right, key) && sameValue(left[key], right[key]));
}

function clearManualOverride(runtime) {
  return {
    ...runtime,
    manualOverrideEnvironmentId: null,
    manualOverrideCreatedAt: null,
    manualOverrideScheduleRuleId: null,
  };
}

export function isTrustedYouTubeTopFrameSender(sender) {
  if (!sender?.tab || (sender.frameId !== undefined && sender.frameId !== 0)) {
    return false;
  }
  try {
    const url = new URL(sender.url ?? sender.tab.url ?? "");
    return url.hostname === "www.youtube.com" || url.hostname === "m.youtube.com";
  } catch (_error) {
    return false;
  }
}

export function createEnvironmentOptimizationCoordinator({
  browserApi,
  repository,
  stateCoordinator,
  storageMutationContract,
  rebuildRuntimeSnapshot,
  clock = { now: () => Date.now() },
}) {
  let queue = Promise.resolve();

  function serialize(task) {
    const next = queue.then(task, task);
    queue = next.catch(() => undefined);
    return next;
  }

  async function enqueue(command) {
    return await stateCoordinator.enqueue(command, { source: "background" });
  }

  async function writeRoot(payload) {
    await enqueue(storageMutationContract.createSetCommand(payload));
  }

  async function activate({
    environmentId,
    source,
    ruleId = null,
    runtimePatch,
    currentEnvironmentId,
  }) {
    await enqueue(
      storageMutationContract.createSemanticCommand(
        storageMutationContract.semanticCommands.environmentSwitch,
        { id: environmentId, source, ruleId, runtimePatch },
      ),
    );
    if (environmentId !== currentEnvironmentId) {
      await rebuildRuntimeSnapshot(`environment-${source}`);
    }
    return environmentId;
  }

  async function syncAlarm(boundary) {
    if (!browserApi.alarms?.clear || !browserApi.alarms?.create) return;
    await browserApi.alarms.clear(ENVIRONMENT_OPTIMIZATION_ALARM);
    if (!boundary?.at) return;
    await browserApi.alarms.create(ENVIRONMENT_OPTIMIZATION_ALARM, {
      when: Math.max(boundary.at, clock.now() + 100),
    });
  }

  async function readState() {
    // Normalize the current values while holding the shared writer queue.
    // Enqueuing a previously read root can undo a later schedule edit on Safari.
    return inStorageTransaction(repository, async view => {
      const store = await view.get([
        getConst.environmentState,
        getConst.environmentOptimizationSettings,
        getConst.environmentAutomationRuntime,
      ]);
      const environmentState = store[getConst.environmentState];
      if (!environmentState || !Array.isArray(environmentState.environments)) {
        throw new Error("environment_state_unavailable");
      }
      const environmentIds = new Set(
        environmentState.environments.map((environment) => environment.id),
      );
      const settings = normalizeEnvironmentOptimizationSettings({
        settings: store[getConst.environmentOptimizationSettings],
        environmentIds,
        now: clock.now(),
      });
      const runtime = normalizeEnvironmentAutomationRuntime(
        store[getConst.environmentAutomationRuntime],
      );
      if (!sameValue(settings, store[getConst.environmentOptimizationSettings])) {
        await view.set({ [getConst.environmentOptimizationSettings]: settings });
      }
      if (!sameValue(runtime, store[getConst.environmentAutomationRuntime])) {
        await view.set({ [getConst.environmentAutomationRuntime]: runtime });
      }
      return {
        environmentState,
        environmentIds,
        settings,
        runtime,
      };
    });
  }

  async function evaluateInternal({ reason } = {}) {
    const timestamp = clock.now();
    const date = new Date(timestamp);
    const state = await readState();
    const { environmentState, environmentIds, settings } = state;
    let runtime = state.runtime;
    let currentEnvironmentId = environmentState.activeEnvironmentId;
    const activeRule = resolveActiveEnvironmentScheduleRule(
      settings.scheduleRules,
      date,
    );
    const boundary = getNextEnvironmentScheduleBoundary(
      settings.scheduleRules,
      date,
    );
    const runtimeBase = {
      ...runtime,
      nextBoundaryAt: boundary?.at ?? null,
      lastEvaluatedAt: timestamp,
    };
    const previousEnvironmentId = environmentIds.has(runtime.previousEnvironmentId)
      ? runtime.previousEnvironmentId
      : null;
    const manualOverrideIsValid = Boolean(
      activeRule &&
      environmentIds.has(runtime.manualOverrideEnvironmentId) &&
      runtime.manualOverrideScheduleRuleId === activeRule.id,
    );

    if (activeRule) {
      const ruleChanged = runtime.activeScheduleRuleId !== activeRule.id;
      let nextPreviousEnvironmentId = previousEnvironmentId;
      if (
        ruleChanged &&
        !nextPreviousEnvironmentId &&
        activeRule.returnToPreviousEnvironment &&
        currentEnvironmentId !== activeRule.environmentId
      ) {
        nextPreviousEnvironmentId = currentEnvironmentId;
      }
      let nextRuntime = {
        ...runtimeBase,
        activeScheduleRuleId: activeRule.id,
        activeScheduleReturnToPreviousEnvironment:
          activeRule.returnToPreviousEnvironment,
        previousEnvironmentId: nextPreviousEnvironmentId,
      };

      if (manualOverrideIsValid && !ruleChanged) {
        if (!sameValue(nextRuntime, runtime)) {
          await writeRoot({
            [getConst.environmentAutomationRuntime]: nextRuntime,
          });
        }
        await syncAlarm(boundary);
        return {
          action: "manual_override",
          environmentId: runtime.manualOverrideEnvironmentId,
          ruleId: activeRule.id,
          reason,
        };
      }

      nextRuntime = clearManualOverride(nextRuntime);
      currentEnvironmentId = await activate({
        environmentId: activeRule.environmentId,
        source: ENVIRONMENT_ACTIVATION_SOURCES.schedule,
        ruleId: activeRule.id,
        runtimePatch: nextRuntime,
        currentEnvironmentId,
      });
      await syncAlarm(boundary);
      return {
        action: "applied",
        source: ENVIRONMENT_ACTIVATION_SOURCES.schedule,
        environmentId: currentEnvironmentId,
        ruleId: activeRule.id,
        reason,
      };
    }

    if (runtime.activeScheduleRuleId) {
      const shouldRestore = Boolean(
        runtime.activeScheduleReturnToPreviousEnvironment &&
        previousEnvironmentId,
      );
      const resetRuntime = {
        ...createDefaultEnvironmentAutomationRuntime(),
        nextBoundaryAt: boundary?.at ?? null,
        lastEvaluatedAt: timestamp,
      };
      if (shouldRestore) {
        currentEnvironmentId = await activate({
          environmentId: previousEnvironmentId,
          source: ENVIRONMENT_ACTIVATION_SOURCES.schedule,
          ruleId: runtime.activeScheduleRuleId,
          runtimePatch: resetRuntime,
          currentEnvironmentId,
        });
      } else {
        await writeRoot({
          [getConst.environmentAutomationRuntime]: resetRuntime,
        });
      }
      runtime = resetRuntime;
      await syncAlarm(boundary);
      return {
        action: shouldRestore ? "restored" : "kept",
        environmentId: currentEnvironmentId,
        reason,
      };
    }

    const idleRuntime = clearManualOverride({
      ...runtimeBase,
      activeScheduleRuleId: null,
      activeScheduleReturnToPreviousEnvironment: false,
      previousEnvironmentId: null,
    });

    if (!sameValue(idleRuntime, runtime)) {
      await writeRoot({
        [getConst.environmentAutomationRuntime]: idleRuntime,
      });
    }
    await syncAlarm(boundary);
    return { action: "idle", environmentId: currentEnvironmentId, reason };
  }

  async function saveSessionDefaultsInternal(environmentId, sessionDefaults) {
    const state = await readState();
    if (!state.environmentIds.has(environmentId)) {
      throw new Error("environment_not_found");
    }
    const normalized = normalizeEnvironmentSessionDefaults(sessionDefaults);
    if (!normalized) throw new Error("environment_session_defaults_invalid");
    await enqueue(
      storageMutationContract.createSemanticCommand(
        storageMutationContract.semanticCommands
          .environmentUpdateSessionDefaults,
        { id: environmentId, sessionDefaults: normalized },
      ),
    );
    return {
      action: "session_defaults_saved",
      environmentId,
      sessionDefaults: normalized,
    };
  }

  return {
    restore(reason = "startup") {
      return serialize(() => evaluateInternal({ reason }));
    },
    handleSettingsChange() {
      return serialize(() => evaluateInternal({ reason: "settings-change" }));
    },
    saveSessionDefaults(environmentId, sessionDefaults) {
      return serialize(() =>
        saveSessionDefaultsInternal(environmentId, sessionDefaults));
    },
  };
}
