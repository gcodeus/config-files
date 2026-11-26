/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { inStorageTransaction } from "../storage/storageTransactions.js";
import { getConst } from "../../shared/constants/storageKeys.js";
import { normalizeEnvironmentAutomationRuntime } from "../../shared/environments/environmentOptimizationModel.js";

export const ENVIRONMENT_ACTIVATION_SOURCES = Object.freeze({
  manual: "manual",
  schedule: "schedule",
  sessionOpen: "session_open",
  sessionStart: "session_start",
});

function objectAt(store, key) {
  const value = store[key];
  return value && typeof value === "object" && !Array.isArray(value)
    ? value
    : {};
}

export async function activateEnvironmentInRepository({
  repository,
  environmentId,
  source = ENVIRONMENT_ACTIVATION_SOURCES.manual,
  ruleId = null,
  runtimePatch = null,
  additionalWrites = null,
  now = Date.now(),
}) {
  if (!Object.values(ENVIRONMENT_ACTIVATION_SOURCES).includes(source)) {
    throw new Error("environment_activation_source_invalid");
  }
  return inStorageTransaction(repository, async repository => {
    const current = await repository.get([
      getConst.optionsState,
      getConst.environmentState,
      getConst.environmentAutomationRuntime,
    ]);
    const environmentState = current[getConst.environmentState];
    if (!environmentState || !Array.isArray(environmentState.environments)) {
      throw new Error("environment_state_unavailable");
    }
    const environment = environmentState.environments.find(
      (candidate) => candidate.id === environmentId,
    );
    if (!environment) throw new Error("environment_not_found");
    const settings = objectAt(environment, "settings");
    if (Object.keys(settings).length === 0) {
      throw new Error("environment_settings_unavailable");
    }

    const currentRuntime = normalizeEnvironmentAutomationRuntime(
      current[getConst.environmentAutomationRuntime],
    );
    let nextRuntime = runtimePatch
      ? normalizeEnvironmentAutomationRuntime({
          ...currentRuntime,
          ...runtimePatch,
        })
      : currentRuntime;

    if (
      source === ENVIRONMENT_ACTIVATION_SOURCES.manual &&
      currentRuntime.activeScheduleRuleId &&
      environmentState.activeEnvironmentId !== environment.id
    ) {
      nextRuntime = normalizeEnvironmentAutomationRuntime({
        ...nextRuntime,
        manualOverrideEnvironmentId: environment.id,
        manualOverrideCreatedAt: now,
        manualOverrideScheduleRuleId:
          ruleId ?? currentRuntime.activeScheduleRuleId,
      });
    }
    if (
      source === ENVIRONMENT_ACTIVATION_SOURCES.sessionOpen ||
      source === ENVIRONMENT_ACTIVATION_SOURCES.sessionStart
    ) {
      nextRuntime = normalizeEnvironmentAutomationRuntime({
        ...nextRuntime,
        manualOverrideEnvironmentId: null,
        manualOverrideCreatedAt: null,
        manualOverrideScheduleRuleId: null,
      });
    }

    const environmentChanged =
      environmentState.activeEnvironmentId !== environment.id;
    const runtimeChanged =
      JSON.stringify(nextRuntime) !== JSON.stringify(currentRuntime);
    const hasAdditionalWrites =
      additionalWrites &&
      typeof additionalWrites === "object" &&
      Object.keys(additionalWrites).length > 0;
    if (!environmentChanged && !runtimeChanged && !hasAdditionalWrites) {
      return { changed: false, environmentChanged: false, runtimeChanged: false };
    }

    const writes = hasAdditionalWrites ? { ...additionalWrites } : {};
    if (environmentChanged) {
      writes[getConst.optionsState] = {
        ...objectAt(current, getConst.optionsState),
        ...settings,
      };
      writes[getConst.environmentState] = {
        ...environmentState,
        activeEnvironmentId: environment.id,
      };
    }
    if (runtimeChanged) {
      writes[getConst.environmentAutomationRuntime] = nextRuntime;
    }
    await repository.set(writes);
    return {
      changed: true,
      environmentChanged,
      runtimeChanged,
      environmentId: environment.id,
    };
  });
}
