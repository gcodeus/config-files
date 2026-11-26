/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/**
 * Atomic, revision-aware runtime snapshot delivery for content scripts.
 * One storage listener is shared by every feature in the current frame.
 */
(function installRuntimeSnapshotService(root) {
  if (root.runtimeSnapshotService) return;

  const contract = root.UnTrapRuntimeContract;
  const snapshotKey = contract.snapshotKey;
  const storageBroker = root.UnTrapContentRuntime?.storageChangeBroker ?? {
    get: (keys) => root.storageService.get(keys),
    subscribe: (listener) => root.storageService.subscribe(listener),
  };
  const subscribers = new Set();
  let currentSnapshot = null;
  let currentRevision = -1;
  let readGeneration = 0;
  let readSequence = 0;
  let pendingSnapshot = null;
  let flushScheduled = false;

  function reportError(stage, error) {
    root.UnTrapContentDiagnostics?.count("runtimeSnapshotService", "errors");
    console.error("UnTrap runtime snapshot failed", "runtime_snapshot_unavailable");
  }

  function notifySubscriber(subscriber, snapshot) {
    try {
      subscriber(snapshot);
      return true;
    } catch (error) {
      reportError("subscriber", error);
      return false;
    }
  }

  function isValid(snapshot) {
    return Boolean(
      snapshot &&
      typeof snapshot === "object" &&
      Number.isFinite(snapshot.revision) &&
      snapshot.flags &&
      typeof snapshot.flags === "object" &&
      typeof snapshot.css === "string",
    );
  }

  function publish(snapshot) {
    if (!isValid(snapshot) || snapshot.revision <= currentRevision) return false;
    currentSnapshot = snapshot;
    currentRevision = snapshot.revision;
    for (const subscriber of [...subscribers]) {
      notifySubscriber(subscriber, snapshot);
    }
    return true;
  }

  function flush() {
    flushScheduled = false;
    const snapshot = pendingSnapshot;
    pendingSnapshot = null;
    if (snapshot) publish(snapshot);
  }

  function enqueue(snapshot) {
    if (!isValid(snapshot) || snapshot.revision <= currentRevision) return false;
    if (!pendingSnapshot || snapshot.revision > pendingSnapshot.revision) {
      pendingSnapshot = snapshot;
    }
    if (!flushScheduled) {
      flushScheduled = true;
      Promise.resolve().then(flush);
    }
    return true;
  }

  function resetStorageGeneration() {
    pendingSnapshot = null;
    currentSnapshot = null;
    currentRevision = -1;
  }

  function handleStorageChange(changes, areaName) {
    if (areaName && areaName !== "local") return;
    const change = changes[snapshotKey];
    if (!change) return;
    readGeneration += 1;
    if (change.newValue === undefined) {
      resetStorageGeneration();
      return;
    }
    enqueue(change.newValue);
  }

  storageBroker.subscribe(handleStorageChange);

  function refreshFromStorage(stage = "refresh") {
    const generation = readGeneration;
    const sequence = ++readSequence;
    root.UnTrapContentDiagnostics?.count("runtimeSnapshotService", "storageReads");
    // Browser storage promises can remain pending after worker/process changes.
    // Expired reads must neither hold readiness open nor overwrite later state.
    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(currentSnapshot);
      };
      const timer = setTimeout(() => {
        reportError(stage);
        finish();
      }, 2000);
      let read;
      try { read = storageBroker.get(snapshotKey); }
      catch (error) { reportError(stage); finish(); return; }
      Promise.resolve(read).then(
        async (result) => {
          if (settled) return;
          if (generation === readGeneration && sequence === readSequence) {
            enqueue(result?.[snapshotKey]);
          }
          await Promise.resolve();
          finish();
        },
        () => { if (!settled) { reportError(stage); finish(); } },
      );
    });
  }

  const ready = refreshFromStorage("initial read");

  root.runtimeSnapshotService = {
    flagKeys: contract.flags,
    ready,
    getCurrent() {
      return currentSnapshot;
    },
    subscribe(subscriber, { emitCurrent = true } = {}) {
      if (typeof subscriber !== "function") {
        throw new TypeError("Snapshot subscriber must be a function");
      }
      subscribers.add(subscriber);
      if (emitCurrent && currentSnapshot) {
        notifySubscriber(subscriber, currentSnapshot);
      }
      return () => subscribers.delete(subscriber);
    },
    async waitForRevision(targetRevision, { timeoutMs = 2000 } = {}) {
      const normalizedRevision = Number(targetRevision);
      if (!Number.isFinite(normalizedRevision)) {
        throw new Error("runtime_revision_invalid");
      }
      if (currentSnapshot && currentRevision >= normalizedRevision) {
        return currentSnapshot;
      }

      // Subscribe and start the deadline before reading: a suspended storage
      // request must not prevent an event from confirming the same revision.

      return new Promise((resolve, reject) => {
        let timerId = null;
        const unsubscribe = this.subscribe((snapshot) => {
          if (snapshot.revision < normalizedRevision) return;
          if (timerId !== null) clearTimeout(timerId);
          unsubscribe();
          resolve(snapshot);
        }, { emitCurrent: false });
        timerId = setTimeout(() => {
          unsubscribe();
          reject(new Error("runtime_snapshot_delivery_timeout"));
        }, timeoutMs);
        // Safari may miss storage.onChanged; a fresh read remains a delivery
        // path, but it shares this wait's deadline rather than preceding it.
        void refreshFromStorage("revision refresh");
      });
    },
    get revision() {
      return currentRevision;
    },
    get subscriberCount() {
      return subscribers.size;
    },
  };
})(globalThis);
