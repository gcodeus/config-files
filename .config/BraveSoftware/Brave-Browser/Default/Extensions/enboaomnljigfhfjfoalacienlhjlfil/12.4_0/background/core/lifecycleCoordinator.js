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
  createLifecycleMeta,
  CURRENT_STORAGE_SCHEMA_VERSION,
  isRuntimeSnapshotCompatible,
} from "../../shared/lifecycle/lifecycleConstants.js";
import { createLegacyMigrationPlan } from "../../shared/migrations/migrateLegacyState.js";
import { buildRuntimeSnapshot } from "../../shared/runtime/buildRuntimeSnapshot.js";
import {
  createEnvironmentIdToken,
  normalizeEnvironmentState,
  replaceActiveEnvironmentSettings,
  resolveRetiredEnvironmentSetting,
} from "../../shared/environments/environmentModel.js";
import {
  normalizeEnvironmentAutomationRuntime,
  normalizeEnvironmentOptimizationSettings,
} from "../../shared/environments/environmentOptimizationModel.js";

function getLegacySchemaVersion(store) {
  return (
    store[getConst.lifecycleMeta]?.storageSchemaVersion ??
    store[getConst.system]?.[getConst.meta]?.[getConst.schema_version] ??
    0
  );
}

function withLegacySchemaVersion(store, version) {
  const system = store[getConst.system] ?? {};
  const meta = system[getConst.meta] ?? {};

  return {
    ...system,
    [getConst.meta]: {
      ...meta,
      [getConst.schema_version]: version,
    },
  };
}

const RETIRED_OPTIONS_STATE = "untrap_options_v3_retired_state";

// Safari's storage bridge may reorder object keys. Readiness must compare
// stored values, not their serialization order, or two open views can keep
// invalidating one another with equivalent snapshots. Array order still matters.
function storedValuesEqual(left, right) {
  if (left === right) return true;
  if (!left || !right || typeof left !== "object" || typeof right !== "object") return false;
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left) && Array.isArray(right) && left.length === right.length &&
      left.every((value, index) => storedValuesEqual(value, right[index]));
  }
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length &&
    keys.every(key => Object.hasOwn(right, key) && storedValuesEqual(left[key], right[key]));
}

function repairOptionsState(
  current,
  definitions,
  retired,
  now,
  releaseId,
  defaultOptionOverrides,
  environmentState,
) {
  const source = current && typeof current === "object" && !Array.isArray(current)
    ? current
    : {};
  const nextRetired = retired && typeof retired === "object" && !Array.isArray(retired)
    ? structuredClone(retired)
    : {};
  const state = {};

  for (const [id, value] of Object.entries(source)) {
    if (id === "untrap_global_get_testers_release") continue;
    if (definitions.has(id)) state[id] = value;
    else nextRetired[id] = { value, retiredAt: now, retiredReleaseId: releaseId };
  }
  for (const [id, definition] of definitions) {
    if (Object.hasOwn(state, id)) continue;
    const restored = resolveRetiredEnvironmentSetting(environmentState, id,
      Object.hasOwn(defaultOptionOverrides, id) ? defaultOptionOverrides[id] : definition.defaultValue ?? false);
    if (restored.found) {
      state[id] = restored.value;
      delete nextRetired[id];
    } else if (Object.hasOwn(nextRetired, id)) {
      state[id] = nextRetired[id]?.value;
      delete nextRetired[id];
    } else if (Object.hasOwn(defaultOptionOverrides, id)) {
      state[id] = structuredClone(defaultOptionOverrides[id]);
    } else if (definition.defaultValue !== false && definition.defaultValue !== undefined) {
      state[id] = structuredClone(definition.defaultValue);
    }
  }
  return {
    state,
    retired: nextRetired,
    stateChanged: !storedValuesEqual(state, source),
    retiredChanged: !storedValuesEqual(nextRetired, retired ?? {}),
  };
}

function safeErrorCode(error) {
  if (typeof error?.message === "string" && error.message) {
    return error.message.slice(0, 120);
  }

  return "runtime_readiness_failed";
}

export function createLifecycleCoordinator({
  repository,
  loadOptions,
  getOptionsGeneration = () => 0,
  extensionVersion,
  clock = { now: () => Date.now() },
  environmentIdFactory = createEnvironmentIdToken,
  defaultOptionOverrides = {},
  runtimeUpdateDiagnostics = null,
}) {
  let ensureReadyPromise = null;
  let forceSnapshotRequested = false;
  let readinessAttemptNumber = 0;

  async function persistJournal(repository, meta, journal) {
    const nextMeta = { ...meta, migrationJournal: journal, lastError: null };
    await repository.set({ [getConst.lifecycleMeta]: nextMeta });
    return nextMeta;
  }

  async function runReadiness({ forceSnapshot = false } = {}) {
    const startedAt = clock.now();
    const attemptId = `runtime-${Math.max(0, Math.floor(Number(startedAt) || 0)).toString(36)}-${++readinessAttemptNumber}`;
    const recordReadinessEvent = (event) => {
      try {
        void runtimeUpdateDiagnostics?.recordReadinessEvent?.({
          ...event,
          attemptId,
        });
      } catch (_error) {
        // Diagnostics must never make runtime readiness fail.
      }
    };
    recordReadinessEvent({
      type: "readiness_started",
      stage: "repository_read",
      at: startedAt,
      startedAt,
      forceSnapshot,
    });
    const recordReadinessFailure = (stage, error) => {
      const completedAt = clock.now();
      recordReadinessEvent({
        type: "readiness_failed",
        stage,
        at: completedAt,
        startedAt,
        durationMs: Math.max(0, completedAt - startedAt),
        outcome: "failed",
        errorCode: safeErrorCode(error),
      });
    };
    try {
      // Recover a previously admitted release/migration before loading Options.
      // The actual transaction reads again after the loader has completed.
      await repository.getAll();
    } catch (error) {
      recordReadinessFailure("repository_read", error);
      throw error;
    }
    recordReadinessEvent({ type: "readiness_stage", stage: "options_load" });
    const optionsGeneration = getOptionsGeneration();
    let bundled;
    try {
      bundled = await loadOptions();
    } catch (error) {
      recordReadinessFailure("options_load", error);
      throw error;
    }
    let readyEvent;
    try {
      const result = await inStorageTransaction(repository, async repository => {
        if (getOptionsGeneration() !== optionsGeneration) return { retryReadiness: true };
        let store;
        try {
          store = await repository.getAll();
        } catch (error) {
          recordReadinessFailure("repository_read", error);
          throw error;
        }
        const knownOptionIds = new Set(bundled.definitions.keys());
        let schemaVersion = getLegacySchemaVersion(store);
        let lifecycleMeta = createLifecycleMeta({
          ...store[getConst.lifecycleMeta],
          storageSchemaVersion: schemaVersion,
          extensionVersion,
          optionsVersion: bundled.optionsVersion,
        });

        if (schemaVersion < 1) {
          recordReadinessEvent({ type: "readiness_stage", stage: "legacy_migration" });
          lifecycleMeta = await persistJournal(repository, lifecycleMeta, {
            fromVersion: schemaVersion,
            toVersion: 1,
            phase: "prepared",
            startedAt: clock.now(),
          });

          const legacyPlan = createLegacyMigrationPlan({
            storeObject: store,
            isKnownOption: (id) => knownOptionIds.has(id),
          });

          await repository.set(legacyPlan.writes);
          await repository.remove(legacyPlan.removeKeys);
          store = await repository.getAll();
          await repository.set({
            [getConst.system]: withLegacySchemaVersion(store, 1),
          });

          schemaVersion = 1;
          lifecycleMeta = await persistJournal(
            repository,
            { ...lifecycleMeta, storageSchemaVersion: schemaVersion },
            {
              ...lifecycleMeta.migrationJournal,
              phase: "written",
            },
          );
          store = await repository.getAll();
        }

        if (schemaVersion < CURRENT_STORAGE_SCHEMA_VERSION) {
          recordReadinessEvent({ type: "readiness_stage", stage: "schema_migration" });
          lifecycleMeta = await persistJournal(repository, lifecycleMeta, {
            fromVersion: schemaVersion,
            toVersion: CURRENT_STORAGE_SCHEMA_VERSION,
            phase: "prepared",
            startedAt: clock.now(),
          });

          schemaVersion = CURRENT_STORAGE_SCHEMA_VERSION;
          lifecycleMeta = await persistJournal(
            repository,
            { ...lifecycleMeta, storageSchemaVersion: schemaVersion },
            {
              ...lifecycleMeta.migrationJournal,
              phase: "written",
            },
          );
        }

        store = await repository.getAll();
        const storedCatalog = store[getConst.remoteOptionsData];
        const shouldRefreshCatalog = !storedValuesEqual(storedCatalog, bundled.remoteOptionsData);
        const remoteOptionsData = bundled.remoteOptionsData;
        const activeOptionsVersion = bundled.optionsVersion;

        if (shouldRefreshCatalog) {
          await repository.set({
            [getConst.remoteOptionsData]: remoteOptionsData,
          });
        }

        const repaired = repairOptionsState(
          store[getConst.optionsState],
          bundled.definitions,
          store[RETIRED_OPTIONS_STATE],
          clock.now(),
          bundled.catalog.releaseId,
          defaultOptionOverrides,
          store[getConst.environmentState],
        );
        const optionsState = repaired.state;
        const optionWrites = {};
        if (repaired.stateChanged) optionWrites[getConst.optionsState] = optionsState;
        if (repaired.retiredChanged) optionWrites[RETIRED_OPTIONS_STATE] = repaired.retired;
        const normalizedEnvironments = normalizeEnvironmentState({
          state: store[getConst.environmentState],
          optionsState: store[getConst.optionsState] ?? {},
          definitions: bundled.definitions,
          now: clock.now(),
          idFactory: environmentIdFactory,
        });
        // Live options are authoritative for the active environment, including
        // installations whose older sync writer did not save that snapshot.
        const environmentState = replaceActiveEnvironmentSettings(
          normalizedEnvironments, optionsState, clock.now(), { preserveRetired: true },
        );
        if (
          !storedValuesEqual(environmentState, store[getConst.environmentState])
        ) {
          optionWrites[getConst.environmentState] = environmentState;
        }
        const environmentIds = new Set(
          environmentState.environments.map((environment) => environment.id),
        );
        const environmentOptimizationSettings =
          normalizeEnvironmentOptimizationSettings({
            settings: store[getConst.environmentOptimizationSettings],
            environmentIds,
            now: clock.now(),
          });
        if (
          !storedValuesEqual(environmentOptimizationSettings, store[getConst.environmentOptimizationSettings])
        ) {
          optionWrites[getConst.environmentOptimizationSettings] =
            environmentOptimizationSettings;
        }
        const environmentAutomationRuntime =
          normalizeEnvironmentAutomationRuntime(
            store[getConst.environmentAutomationRuntime],
          );
        if (
          !storedValuesEqual(environmentAutomationRuntime, store[getConst.environmentAutomationRuntime])
        ) {
          optionWrites[getConst.environmentAutomationRuntime] =
            environmentAutomationRuntime;
        }
        if (Object.keys(optionWrites).length) await repository.set(optionWrites);

        const currentSnapshot = store[getConst.runtimeSnapshot];
        const compatible = isRuntimeSnapshotCompatible(currentSnapshot, {
          extensionVersion,
          optionsVersion: activeOptionsVersion,
        });
        let snapshot = currentSnapshot;
        const revision = Math.max(
          lifecycleMeta.snapshotRevision ?? 0, currentSnapshot?.revision ?? 0,
        ) + 1;
        // A settings transaction may survive a worker interruption before its
        // deferred rebuild. Version compatibility alone cannot prove freshness.
        // Compare the actual projection, retaining the old revision when equal.
        const candidate = buildRuntimeSnapshot({
          optionsState,
          remoteOptionsData,
          findOptionDefinition: (id) => bundled.definitions.get(id),
          extensionVersion,
          optionsVersion: activeOptionsVersion,
          revision,
          createdAt: clock.now(),
        });
        const contentChanged = currentSnapshot?.css !== candidate.css ||
          !storedValuesEqual(currentSnapshot?.flags, candidate.flags);

        if (forceSnapshot || !compatible || shouldRefreshCatalog || contentChanged) {
          recordReadinessEvent({ type: "readiness_stage", stage: "snapshot_build" });
          snapshot = candidate;

          lifecycleMeta = {
            ...lifecycleMeta,
            storageSchemaVersion: schemaVersion,
            extensionVersion,
            optionsVersion: activeOptionsVersion,
            snapshotRevision: revision,
            migrationJournal: lifecycleMeta.migrationJournal
              ? { ...lifecycleMeta.migrationJournal, phase: "snapshotBuilt" }
              : null,
            lastError: null,
          };

          await repository.set({
            [getConst.runtimeSnapshot]: snapshot,
            [getConst.lifecycleMeta]: lifecycleMeta,
          });
        }

        lifecycleMeta = {
          ...lifecycleMeta,
          storageSchemaVersion: schemaVersion,
          extensionVersion,
          optionsVersion: activeOptionsVersion,
          snapshotRevision: snapshot?.revision ?? lifecycleMeta.snapshotRevision,
          migrationJournal: null,
          lastReadyAt: clock.now(),
          lastError: null,
        };

        await repository.set({ [getConst.lifecycleMeta]: lifecycleMeta });

        const completedAt = clock.now();
        readyEvent = {
          type: "readiness_finished",
          stage: "ready",
          at: completedAt,
          startedAt,
          durationMs: Math.max(0, completedAt - startedAt),
          outcome: "ready",
          rebuiltSnapshot: snapshot !== currentSnapshot,
          release: {
            extensionVersion,
            optionsVersion: activeOptionsVersion,
            optionsReleaseId: bundled.catalog?.releaseId,
            snapshotRevision: snapshot?.revision ?? lifecycleMeta.snapshotRevision,
            storageSchemaVersion: schemaVersion,
          },
        };

        return {
          ready: true,
          rebuiltSnapshot: snapshot !== currentSnapshot,
          lifecycleMeta,
          snapshot,
        };
      });
      if (readyEvent) recordReadinessEvent(readyEvent);
      return result;
    } catch (error) {
      recordReadinessFailure("runtime_readiness", error);
      // Preserve the last committed schema and revision when preparation fails.
      await inStorageTransaction(repository, async view => {
        const stored = await view.get(getConst.lifecycleMeta);
        await view.set({ [getConst.lifecycleMeta]: {
          ...stored[getConst.lifecycleMeta], lastError: safeErrorCode(error),
        } });
      }).catch(() => undefined);
      throw error;
    }
  }

  return {
    ensureRuntimeReady(options = {}) {
      if (options.forceSnapshot) {
        forceSnapshotRequested = true;
      }

      if (!ensureReadyPromise) {
        ensureReadyPromise = (async () => {
          let result;

          do {
            const forceSnapshot = forceSnapshotRequested;
            forceSnapshotRequested = false;
            result = await runReadiness({ forceSnapshot });
            if (result.retryReadiness) forceSnapshotRequested = true;
          } while (forceSnapshotRequested);

          return result;
        })().finally(() => {
          ensureReadyPromise = null;
        });
      }

      return ensureReadyPromise;
    },
  };
}
