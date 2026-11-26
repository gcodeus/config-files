/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export function createSnapshotRebuildScheduler({
  rebuild,
  debounceMs = 100,
  setTimeoutFn = setTimeout,
  clearTimeoutFn = clearTimeout,
}) {
  let timerId = null;
  let drainPromise = null;
  let pendingReasons = new Set();
  let pendingWaiters = [];
  const stats = {
    requests: 0,
    rebuilds: 0,
    coalescedRequests: 0,
    lastReasons: [],
  };

  function clearTimer() {
    if (timerId === null) return;
    clearTimeoutFn(timerId);
    timerId = null;
  }

  function startDrain() {
    clearTimer();
    if (drainPromise) return drainPromise;

    drainPromise = (async () => {
      let lastResult;

      while (pendingWaiters.length) {
        const reasons = [...pendingReasons];
        const waiters = pendingWaiters;
        pendingReasons = new Set();
        pendingWaiters = [];
        clearTimer();
        stats.rebuilds += 1;
        stats.coalescedRequests += Math.max(0, waiters.length - 1);
        stats.lastReasons = reasons;

        try {
          lastResult = await rebuild({ reasons });
          for (const waiter of waiters) waiter.resolve(lastResult);
        } catch (error) {
          for (const waiter of waiters) waiter.reject(error);
        }
      }

      return lastResult;
    })().finally(() => {
      drainPromise = null;
      // A waiter can enqueue from a completed waiter's promise continuation
      // after the loop observed an empty queue but before this finalizer runs.
      // Start a new drain so that late confirmation cannot be stranded.
      if (pendingWaiters.length) void startDrain();
    });

    return drainPromise;
  }

  function enqueue(reason, immediate) {
    stats.requests += 1;
    if (reason) pendingReasons.add(reason);
    const promise = new Promise((resolve, reject) => {
      pendingWaiters.push({ resolve, reject });
    });

    if (immediate) {
      void startDrain();
    } else if (!drainPromise) {
      clearTimer();
      timerId = setTimeoutFn(() => {
        timerId = null;
        void startDrain();
      }, debounceMs);
    }

    return promise;
  }

  return {
    request(reason = "storage-change") {
      return enqueue(reason, false);
    },

    flush(reason = "explicit") {
      return enqueue(reason, true);
    },

    getStats() {
      return { ...stats, lastReasons: [...stats.lastReasons] };
    },
  };
}
