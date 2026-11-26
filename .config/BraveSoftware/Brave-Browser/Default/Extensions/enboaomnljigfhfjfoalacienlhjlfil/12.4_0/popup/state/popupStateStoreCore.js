/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export const POPUP_STATE_DOMAINS = Object.freeze({
  options: "options",
  youtubePage: "youtubePage",
  extensionUi: "extensionUi",
  notSyncing: "notSyncing",
  shared: "shared",
});

const DOMAIN_NAMES = Object.freeze(Object.values(POPUP_STATE_DOMAINS));

function cloneAndFreeze(value) {
  if (Array.isArray(value)) {
    return Object.freeze(value.map(cloneAndFreeze));
  }
  if (value && typeof value === "object") {
    return Object.freeze(
      Object.fromEntries(
        Object.entries(value).map(([key, entry]) => [
          key,
          cloneAndFreeze(entry),
        ]),
      ),
    );
  }
  return value;
}

function freezeDomain(value) {
  return cloneAndFreeze(value ?? {});
}

function freezeState(state) {
  return Object.freeze(
    Object.fromEntries(
      DOMAIN_NAMES.map((domain) => [domain, freezeDomain(state[domain])]),
    ),
  );
}

function emptyState() {
  return freezeState({});
}

function normalizeStoredState(storedState, storageKeys) {
  const systemState = storedState?.[storageKeys.system] ?? {};
  return freezeState({
    options: storedState?.[storageKeys.options] ?? {},
    youtubePage: systemState[storageKeys.youtubePage] ?? {},
    extensionUi: systemState[storageKeys.extensionUi] ?? {},
    notSyncing: storedState?.[storageKeys.notSyncing] ?? {},
    shared: systemState[storageKeys.shared] ?? {},
  });
}

function normalizePatch(patch) {
  if (!DOMAIN_NAMES.includes(patch?.domain) || typeof patch?.key !== "string") {
    throw new TypeError("Invalid popup state patch");
  }
  return Object.freeze({
    domain: patch.domain,
    key: patch.key,
    value: patch.value,
  });
}

function patchId({ domain, key }) {
  return `${domain}:${key}`;
}

export function createPopupStateStore({
  readInitialState,
  subscribeToStorage,
  unsubscribeFromStorage,
  storageKeys,
}) {
  let baseState = emptyState();
  let snapshot = baseState;
  let initialized = false;
  let initializing = null;
  let subscribed = false;
  let nextTransactionId = 1;
  const listeners = new Set();
  const pendingStorageChanges = [];
  const optimisticPatches = new Map();
  const transactions = new Map();

  function notify() {
    for (const listener of [...listeners]) {
      try {
        listener(snapshot);
      } catch (_error) {
        // State observers are isolated from each other.
      }
    }
  }

  function rebuildSnapshot({ emit = true } = {}) {
    const nextState = Object.fromEntries(
      DOMAIN_NAMES.map((domain) => [domain, { ...baseState[domain] }]),
    );

    for (const stack of optimisticPatches.values()) {
      const latest = stack.at(-1);
      if (latest) nextState[latest.domain][latest.key] = latest.value;
    }

    snapshot = freezeState(nextState);
    if (emit) notify();
  }

  function replaceBaseDomains(patch) {
    baseState = freezeState({ ...baseState, ...patch });
  }

  function applyStorageChanges(changes, areaName) {
    if (areaName !== "local") return;

    const domainPatch = {};
    if (changes[storageKeys.options]) {
      domainPatch.options = changes[storageKeys.options].newValue ?? {};
    }
    if (changes[storageKeys.notSyncing]) {
      domainPatch.notSyncing =
        changes[storageKeys.notSyncing].newValue ?? {};
    }
    if (changes[storageKeys.system]) {
      const systemState = changes[storageKeys.system].newValue ?? {};
      domainPatch.youtubePage = systemState[storageKeys.youtubePage] ?? {};
      domainPatch.extensionUi = systemState[storageKeys.extensionUi] ?? {};
      domainPatch.shared = systemState[storageKeys.shared] ?? {};
    }

    if (Object.keys(domainPatch).length === 0) return;
    replaceBaseDomains(domainPatch);
    rebuildSnapshot({ emit: initialized });
  }

  function handleStorageChange(changes, areaName) {
    if (!initialized) {
      pendingStorageChanges.push([changes, areaName]);
      return;
    }
    applyStorageChanges(changes, areaName);
  }

  async function initialize() {
    if (initialized) return snapshot;
    if (initializing) return await initializing;

    initializing = (async () => {
      if (!subscribed) {
        subscribeToStorage(handleStorageChange);
        subscribed = true;
      }

      try {
        baseState = normalizeStoredState(await readInitialState(), storageKeys);
        for (const [changes, areaName] of pendingStorageChanges.splice(0)) {
          applyStorageChanges(changes, areaName);
        }
        initialized = true;
        rebuildSnapshot({ emit: false });
        return snapshot;
      } catch (error) {
        if (subscribed) {
          unsubscribeFromStorage(handleStorageChange);
          subscribed = false;
        }
        pendingStorageChanges.length = 0;
        throw error;
      } finally {
        initializing = null;
      }
    })();

    return await initializing;
  }

  function beginOptimistic(patches) {
    if (!initialized) {
      throw new Error("Popup state store must be initialized before mutation");
    }
    const normalizedPatches = patches.map(normalizePatch);
    const transaction = Object.freeze({ id: nextTransactionId++ });
    transactions.set(transaction.id, normalizedPatches);

    for (const patch of normalizedPatches) {
      const id = patchId(patch);
      const stack = optimisticPatches.get(id) ?? [];
      stack.push({ ...patch, transactionId: transaction.id });
      optimisticPatches.set(id, stack);
    }
    rebuildSnapshot();
    return transaction;
  }

  function finishOptimistic(transaction, { commit }) {
    const patches = transactions.get(transaction?.id);
    if (!patches) return;

    if (commit) {
      const nextBaseState = Object.fromEntries(
        DOMAIN_NAMES.map((domain) => [domain, { ...baseState[domain] }]),
      );
      for (const patch of patches) {
        nextBaseState[patch.domain][patch.key] = patch.value;
      }
      baseState = freezeState(nextBaseState);
    }

    for (const patch of patches) {
      const id = patchId(patch);
      const remaining = (optimisticPatches.get(id) ?? []).filter(
        (entry) => entry.transactionId !== transaction.id,
      );
      if (remaining.length > 0) optimisticPatches.set(id, remaining);
      else optimisticPatches.delete(id);
    }
    transactions.delete(transaction.id);
    rebuildSnapshot();
  }

  function subscribe(listener, { signal, emitCurrent = false } = {}) {
    if (typeof listener !== "function") {
      throw new TypeError("Popup state listener must be a function");
    }
    if (signal?.aborted) return () => undefined;

    listeners.add(listener);
    const unsubscribe = () => listeners.delete(listener);
    signal?.addEventListener("abort", unsubscribe, { once: true });
    if (emitCurrent) listener(snapshot);
    return unsubscribe;
  }

  function dispose() {
    if (subscribed) {
      unsubscribeFromStorage(handleStorageChange);
      subscribed = false;
    }
    initialized = false;
    initializing = null;
    baseState = emptyState();
    snapshot = baseState;
    pendingStorageChanges.length = 0;
    optimisticPatches.clear();
    transactions.clear();
    listeners.clear();
  }

  return Object.freeze({
    initialize,
    getSnapshot: () => snapshot,
    subscribe,
    beginOptimistic,
    commitOptimistic: (transaction) =>
      finishOptimistic(transaction, { commit: true }),
    rollbackOptimistic: (transaction) =>
      finishOptimistic(transaction, { commit: false }),
    dispose,
    get initialized() {
      return initialized;
    },
  });
}
