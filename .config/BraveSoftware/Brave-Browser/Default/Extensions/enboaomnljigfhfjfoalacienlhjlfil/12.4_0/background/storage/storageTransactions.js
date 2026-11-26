/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export const STORAGE_TRANSACTION_JOURNAL = "untrap_storage_transaction_v1";
const copy = value => structuredClone(value);
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const equal = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const prefix = (left, right) => left.length <= right.length && left.every((part, index) => part === right[index]);

// All background writers share this instance. A transaction receives a private
// buffered repository; it must not call the outer repository or perform network
// work. The journal is installed before any application writes. Migrations use
// redo recovery; user imports may retain the previous state until commit.
export function createStorageTransactions(storage) {
  let queue = Promise.resolve();
  let generation = 0;
  const changes = new Map();
  const version = path => {
    let latest = 0;
    for (const { path: changed, revision } of changes.values()) {
      if (prefix(path, changed) || prefix(changed, path)) latest = Math.max(latest, revision);
    }
    return latest;
  };
  function record(before, after, path = []) {
    if (equal(before, after)) return;
    if ((object(before) || before === undefined) && (object(after) || after === undefined)) {
      const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
      if (keys.size) {
        for (const key of keys) record(before?.[key], after?.[key], [...path, key]);
        return;
      }
    }
    changes.set(JSON.stringify(path), { path, revision: generation });
  }
  function enqueue(operation) {
    const result = queue.then(operation);
    queue = result.catch(() => undefined);
    return result;
  }
  function assertKey(key) {
    if (typeof key !== "string" || !key || key === STORAGE_TRANSACTION_JOURNAL) {
      throw new Error("storage_transaction_reserved_or_invalid_key");
    }
  }
  async function recover() {
    const stored = await storage.get(STORAGE_TRANSACTION_JOURNAL);
    const journal = stored[STORAGE_TRANSACTION_JOURNAL];
    if (journal === undefined) return;
    if (journal?.version !== 1 || !object(journal.patch) || !Array.isArray(journal.remove)) {
      throw new Error("storage_transaction_journal_invalid");
    }
    for (const key of [...Object.keys(journal.patch), ...journal.remove]) assertKey(key);
    if (Object.keys(journal.patch).length) await storage.set(journal.patch);
    if (journal.remove.length) await storage.remove(journal.remove);
    await storage.remove([STORAGE_TRANSACTION_JOURNAL]);
    // A failed commit may be recovered in the same worker: invalidate all
    // in-flight claims because its original transaction did not return success.
    generation += 1;
    changes.set("[]", { path: [], revision: generation });
  }
  async function read(keys = null) {
    // Reads made through this repository also complete interrupted commits.
    // Callers inside a transaction use its buffered view instead.
    return enqueue(async () => { await recover(); return storage.get(keys); });
  }
  async function transaction(operation, { recovery = "redo" } = {}) {
    if (!["redo", "rollback"].includes(recovery)) throw new Error("storage_transaction_recovery_invalid");
    return enqueue(async () => {
      await recover();
      const before = await storage.get(null);
      let state = copy(before);
      const view = {
        version,
        async get(keys = null) {
          if (keys === null) return copy(state);
          const result = {};
          for (const key of Array.isArray(keys) ? keys : [keys]) {
            if (Object.hasOwn(state, key)) result[key] = copy(state[key]);
          }
          return result;
        },
        async getAll() { return copy(state); },
        async set(patch) {
          for (const key of Object.keys(patch)) assertKey(key);
          state = { ...state, ...copy(patch) };
        },
        async remove(keys) {
          for (const key of Array.isArray(keys) ? keys : [keys]) { assertKey(key); delete state[key]; }
        },
        async clear() { state = {}; },
        // Helpers can compose transactions without reacquiring the outer queue.
        async transaction(nested) { return nested(view); },
      };
      const result = await operation(view);
      const patch = Object.fromEntries(Object.entries(state).filter(([key, value]) => !equal(value, before[key])));
      const remove = Object.keys(before).filter(key => !Object.hasOwn(state, key));
      if (!Object.keys(patch).length && !remove.length) return result;
      const journalPatch = recovery === "rollback"
        ? Object.fromEntries([...new Set([...Object.keys(patch), ...remove])]
          .filter(key => Object.hasOwn(before, key)).map(key => [key, before[key]]))
        : patch;
      const journalRemove = recovery === "rollback"
        ? Object.keys(patch).filter(key => !Object.hasOwn(before, key))
        : remove;
      try {
        await storage.set({ [STORAGE_TRANSACTION_JOURNAL]: {
          version: 1, patch: journalPatch, remove: journalRemove,
        } });
        if (Object.keys(patch).length) await storage.set(patch);
        if (remove.length) await storage.remove(remove);
        // Removing the journal is the durable commit point. Losing a reply
        // after this point does not turn a committed import into a rollback.
        await storage.remove([STORAGE_TRANSACTION_JOURNAL]);
      } catch (error) {
        if (recovery === "rollback") {
          // Restore immediately when storage still works. If the worker/storage
          // is unavailable, retain the journal for the next repository access.
          try { await recover(); } catch (_) { /* Durable journal remains. */ }
        }
        throw error;
      }
      generation += 1;
      record(before, state);
      return result;
    });
  }
  return Object.freeze({
    get: read,
    getAll: () => read(null),
    set: patch => transaction(view => view.set(patch)),
    remove: keys => transaction(view => view.remove(keys)),
    clear: () => transaction(view => view.clear()),
    transaction,
  });
}

// Plain repositories remain useful for pure unit tests. Production composition
// always supplies the transaction repository, including to migration helpers.
export function inStorageTransaction(repository, operation, options) {
  return repository.transaction ? repository.transaction(operation, options) : operation(repository);
}
