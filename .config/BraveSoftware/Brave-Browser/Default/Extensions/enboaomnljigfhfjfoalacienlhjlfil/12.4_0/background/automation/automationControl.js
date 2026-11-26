/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst } from "../../shared/constants/storageKeys.js";

function findStoredOptionValue(options, id) {
  const pending = [options];
  while (pending.length > 0) {
    const candidate = pending.pop();
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(candidate, id)) {
      return { found: true, value: candidate[id] };
    }
    pending.push(...Object.values(candidate));
  }
  return { found: false, value: undefined };
}

export function installAutomationControl({
  target = globalThis,
  repository,
  stateCoordinator,
  contract,
  snapshotRebuildScheduler,
  ensureRuntimeReady,
}) {
  // This bridge is service-worker-local and intentionally not exposed through
  // runtime messaging or web-accessible resources.
  target.UnTrapAutomationControl = Object.freeze({
    async replaceOptionValues(values, minimumRevision = null) {
      await ensureRuntimeReady();
      const command = contract.createSemanticCommand(
        contract.semanticCommands.optionReplaceValues,
        { values },
      );
      await stateCoordinator.enqueue(command, { source: "automation-control" });
      await snapshotRebuildScheduler.flush("automation-control-baseline-reset");
      const state = await repository.get([
        getConst.optionsState,
        getConst.runtimeSnapshot,
      ]);
      const stored = state[getConst.optionsState] ?? {};
      const revision = state[getConst.runtimeSnapshot]?.revision ?? null;
      return {
        ok: Object.entries(values).every(([key, value]) =>
          Object.is(stored[key], value)
        ) && Number.isSafeInteger(revision) &&
          (minimumRevision === null || revision > minimumRevision),
        revision,
      };
    },

    async setOptionValue(id, value, minimumRevision = null) {
      // The bridge can be observed before background migration finishes. Join
      // readiness so startup cannot overwrite the acknowledged value.
      await ensureRuntimeReady();
      const command = contract.createSemanticCommand(
        contract.semanticCommands.optionSetValue,
        { id, value },
      );
      await stateCoordinator.enqueue(command, { source: "automation-control" });
      await snapshotRebuildScheduler.flush("automation-control");
      let state = await repository.get([
        getConst.optionsState,
        getConst.runtimeSnapshot,
      ]);
      if (
        Number.isSafeInteger(minimumRevision) &&
        (state[getConst.runtimeSnapshot]?.revision ?? -1) <= minimumRevision
      ) {
        await snapshotRebuildScheduler.flush("automation-control-confirmation");
        state = await repository.get([
          getConst.optionsState,
          getConst.runtimeSnapshot,
        ]);
      }
      const persisted = findStoredOptionValue(state[getConst.optionsState], id);
      return {
        ok: persisted.found && Object.is(persisted.value, value),
        revision: state[getConst.runtimeSnapshot]?.revision ?? null,
      };
    },
  });

  return target.UnTrapAutomationControl;
}
