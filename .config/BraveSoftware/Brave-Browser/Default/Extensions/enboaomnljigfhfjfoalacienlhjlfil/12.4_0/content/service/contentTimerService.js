/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

const contentTimerService = {
  _nextTimerId: 0,

  createTimer: function (makeTickFn, intervalMs = 1000) {
    let intervalId;
    const diagnosticId = `managed-${this._nextTimerId++}`;

    function stop() {
      clearInterval(intervalId);
      intervalId = undefined;
      globalThis.UnTrapContentDiagnostics?.interval(
        "contentTimerService",
        diagnosticId,
        false,
      );
    }

    function start() {
      stop();
      intervalId = setInterval(makeTickFn(stop), intervalMs);
      globalThis.UnTrapContentDiagnostics?.interval(
        "contentTimerService",
        diagnosticId,
        true,
      );
    }

    return { start, stop };
  },

  createElapsedTimer: function ({
    load,
    persist,
    complete,
    checkpointMs = 15000,
    diagnosticFeature = "contentElapsedTimer",
  }) {
    let timeoutId;
    let generation = 0;
    let startedAt = 0;
    let durationSeconds = 0;

    function clearScheduledTimeout() {
      if (timeoutId === undefined) return;
      clearTimeout(timeoutId);
      timeoutId = undefined;
      globalThis.UnTrapContentDiagnostics?.timeout(
        diagnosticFeature,
        "deadline",
        false,
      );
    }

    function stop() {
      generation += 1;
      clearScheduledTimeout();
    }

    function getElapsedSeconds() {
      return Math.min(
        durationSeconds,
        Math.max(0, Math.floor((Date.now() - startedAt) / 1000)),
      );
    }

    function schedule(localGeneration) {
      const elapsedSeconds = getElapsedSeconds();
      const remainingMs = Math.max(
        0,
        (durationSeconds - elapsedSeconds) * 1000,
      );
      const delay = Math.min(checkpointMs, remainingMs);

      timeoutId = setTimeout(() => tick(localGeneration), delay);
      globalThis.UnTrapContentDiagnostics?.timeout(
        diagnosticFeature,
        "deadline",
        true,
      );
    }

    async function tick(localGeneration) {
      clearScheduledTimeout();
      if (localGeneration !== generation) return;

      const elapsedSeconds = getElapsedSeconds();
      if (elapsedSeconds >= durationSeconds) {
        await complete();
        return;
      }

      await persist(elapsedSeconds);
      if (localGeneration === generation) schedule(localGeneration);
    }

    async function start() {
      stop();
      const localGeneration = generation;
      const state = await load();
      if (localGeneration !== generation) return false;

      durationSeconds = state?.durationSeconds;
      const elapsedSeconds = state?.elapsedSeconds;
      if (
        !Number.isFinite(durationSeconds) ||
        durationSeconds <= 0 ||
        !Number.isFinite(elapsedSeconds) ||
        elapsedSeconds < 0
      ) {
        return false;
      }

      startedAt = Date.now() - elapsedSeconds * 1000;
      if (elapsedSeconds >= durationSeconds) {
        await complete();
        return true;
      }

      schedule(localGeneration);
      return true;
    }

    return { start, stop };
  },
};
