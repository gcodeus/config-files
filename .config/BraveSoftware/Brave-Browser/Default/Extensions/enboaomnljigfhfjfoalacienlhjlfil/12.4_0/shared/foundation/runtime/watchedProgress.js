/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// Generated shared runtime (runtime/watchedProgress.js); edit shared sources and run scripts/sync_shared_extension_runtime.py --write.

(function installWatchedProgress(root) {
  function number(value) {
    if (typeof value !== "string" || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value.trim())) return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  function percent(signal) {
    const width = typeof signal?.width === "string" ? signal.width.trim() : "";
    if (/^(?:\d+(?:\.\d*)?|\.\d+)%$/.test(width)) {
      const value = Number(width.slice(0, -1));
      if (value <= 100) return value;
    }
    const value = number(signal?.value);
    const min = signal?.min == null ? 0 : number(signal.min);
    const max = signal?.max == null ? 100 : number(signal.max);
    if (value === null || min === null || max === null || max <= min ||
        value < min || value > max) return null;
    return 100 * (value - min) / (max - min);
  }

  function classify(signals = [], threshold = 0) {
    const minimum = typeof threshold === "number" ? threshold : number(threshold);
    // Missing preferences retain the legacy any-positive-progress behavior.
    // Invalid explicit preferences cannot justify hiding a card.
    const validThreshold = minimum !== null && Number.isFinite(minimum) && minimum >= 0 && minimum <= 100;
    const values = Array.from(signals, percent).filter(value => value !== null);
    const progress = values.length ? Math.max(...values) : null;
    return {
      state: progress === null || !validThreshold ? "unknown" :
        progress > 0 && progress >= minimum ? "watched" : "unwatched",
      percent: progress,
    };
  }

  root.UnTrapGroupWatchedProgress = Object.freeze({ classify });
})(globalThis);
