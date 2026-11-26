/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// Generated shared runtime (runtime/feedBudget.js); edit shared sources and run scripts/sync_shared_extension_runtime.py --write.

(function installFeedBudget(root) {
  function plan({ items, rows, columns, itemLimit, isEligible = () => true }) {
    const eligible = Array.from(items).filter(isEligible);
    const rowBounded = Number.isSafeInteger(rows) && rows > 0 &&
      Number.isSafeInteger(columns) && columns > 0 && rows * columns <= 1000;
    const itemBounded = Number.isSafeInteger(itemLimit) && itemLimit > 0 && itemLimit <= 1000;
    const limits = [rowBounded ? rows * columns : null, itemBounded ? itemLimit : null]
      .filter(value => value !== null);
    const limit = limits.length ? Math.min(...limits) : null;
    const bounded = limit !== null;
    return {
      limit,
      eligible,
      hidden: bounded ? eligible.slice(limit) : [],
      atLimit: bounded && eligible.length >= limit,
    };
  }

  root.UnTrapGroupFeedBudget = Object.freeze({ plan });
})(globalThis);
