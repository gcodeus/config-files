/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { inStorageTransaction } from "./storageTransactions.js";
import { validateSettingsBackupValues } from "../../shared/storage/settingsBackup.js";

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function assertKey(value, name) {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`storage_mutation_invalid_${name}`);
  }
}

function assertPatch(value) {
  if (!isPlainObject(value)) {
    throw new Error("storage_mutation_invalid_patch");
  }
}

export function createBackgroundStateCoordinator({
  repository,
  contract,
  policy = null,
  mutationGuard = null,
  semanticExecutor = null,
  now = () => Date.now(),
}) {
  let queue = Promise.resolve();
  let revision = 0;
  const knownOperations = new Set(Object.values(contract.operations));
  const knownCommands = new Set(Object.values(contract.semanticCommands ?? {}));
  function mutationIdentity(command, context) {
    return {
      operation: knownOperations.has(command?.operation) ? command.operation : "unknown",
      command: knownCommands.has(command?.command) ? command.command : null,
      source: ["extension", "content", "background", "automation-control"].includes(context?.source)
        ? context.source : "unknown",
    };
  }
  const diagnostics = {
    applied: 0,
    rejected: 0,
    lastApplied: null,
    lastRejected: null,
  };

  async function apply(command, context, repository) {
    if (!command || command.action !== contract.action) {
      throw new Error("storage_mutation_invalid_action");
    }
    policy?.validate(command, context);
    await context.assertPrecondition?.(repository);
    if (command.operation === contract.operations.semantic &&
        [contract.semanticCommands?.settingsImport, contract.semanticCommands?.settingsImportFree].filter(Boolean).includes(command.command)) {
      // Validate the original request before a Free import projects a subset.
      try { validateSettingsBackupValues(command.payload?.values); }
      catch (_) { throw new Error("storage_mutation_invalid_import_values"); }
    }
    await mutationGuard?.beforeMutation(command, context, repository);

    if (command.operation === contract.operations.semantic) {
      if (!semanticExecutor) {
        throw new Error("storage_mutation_semantic_executor_unavailable");
      }
      await semanticExecutor.apply(command, repository, context);
      return { ok: true };
    }

    if (command.operation === contract.operations.set) {
      assertPatch(command.payload);
      await repository.set(command.payload);
      return { ok: true };
    }

    if (command.operation === contract.operations.patch) {
      assertKey(command.key, "key");
      assertPatch(command.patch);
      const current = await repository.get(command.key);
      const currentValue = isPlainObject(current[command.key])
        ? current[command.key]
        : {};
      await repository.set({
        [command.key]: { ...currentValue, ...command.patch },
      });
      return { ok: true };
    }

    if (command.operation === contract.operations.deepPatch) {
      assertKey(command.mainObjKey, "main_key");
      assertKey(command.nestedObjKey, "nested_key");
      assertPatch(command.patch);
      const current = await repository.get(command.mainObjKey);
      const currentValue = isPlainObject(current[command.mainObjKey])
        ? current[command.mainObjKey]
        : {};
      const nestedValue = isPlainObject(currentValue[command.nestedObjKey])
        ? currentValue[command.nestedObjKey]
        : {};
      await repository.set({
        [command.mainObjKey]: {
          ...currentValue,
          [command.nestedObjKey]: { ...nestedValue, ...command.patch },
        },
      });
      return { ok: true };
    }

    if (command.operation === contract.operations.remove) {
      const keys = Array.isArray(command.keys) ? command.keys : [command.keys];
      if (keys.length === 0) throw new Error("storage_mutation_invalid_keys");
      for (const key of keys) assertKey(key, "key");
      await repository.remove(keys);
      return { ok: true };
    }

    if (command.operation === contract.operations.clear) {
      if (typeof repository.clear !== "function") {
        throw new Error("storage_mutation_clear_unavailable");
      }
      await repository.clear();
      return { ok: true };
    }

    throw new Error("storage_mutation_unknown_operation");
  }

  return {
    enqueue(command, context = {}) {
      const queuedAt = now();
      const task = queue.then(async () => {
        try {
          const isImport = command?.operation === contract.operations.semantic &&
            [contract.semanticCommands?.settingsImport, contract.semanticCommands?.settingsImportFree]
              .filter(Boolean).includes(command.command);
          // A rejected UI command must not become effective on the next read.
          // Keep redo recovery for background work and direct migration writers.
          const isUserMutation = context.source === "extension" || context.source === "content";
          const result = await inStorageTransaction(repository, view => apply(command, context, view), {
            recovery: isImport || isUserMutation ? "rollback" : "redo",
          });
          revision += 1;
          diagnostics.applied += 1;
          diagnostics.lastApplied = {
            revision,
            operation: command.operation,
            completedAt: now(),
            queueDelayMs: Math.max(0, now() - queuedAt),
          };
          return { ...result, revision };
        } catch (error) {
          diagnostics.rejected += 1;
          const identity = mutationIdentity(command, context);
          diagnostics.lastRejected = {
            ...identity,
            rejectedAt: now(),
            error: error?.message ?? "storage_mutation_failed",
          };
          // Only contract-owned names cross the error boundary. Never include
          // the mutation payload, storage keys/values, sender URL or grant.
          if (error && typeof error === "object") {
            error.publicDetails = { ...error.publicDetails, storageMutation: identity };
          }
          throw error;
        }
      });
      queue = task.catch(() => undefined);
      return task;
    },
    getDiagnostics() {
      return {
        revision,
        applied: diagnostics.applied,
        rejected: diagnostics.rejected,
        lastApplied: diagnostics.lastApplied
          ? { ...diagnostics.lastApplied }
          : null,
        lastRejected: diagnostics.lastRejected
          ? { ...diagnostics.lastRejected }
          : null,
      };
    },
  };
}
