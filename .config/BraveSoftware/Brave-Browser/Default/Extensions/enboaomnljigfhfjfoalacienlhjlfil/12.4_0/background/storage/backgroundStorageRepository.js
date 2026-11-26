/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createStorageTransactions } from "./storageTransactions.js";

export function createBackgroundStorageRepository(browserApi) {
  const storage = browserApi.storage.local;
  const retryDelays = [25, 75];
  async function call(method, value) {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await storage[method](value);
      } catch (error) {
        if (attempt === retryDelays.length) throw error;
        await new Promise(resolve => setTimeout(resolve, retryDelays[attempt]));
      }
    }
  }
  // Repeat only identical, idempotent storage operations while the transaction
  // owns the queue. Never rerun semantic commands, guards or their side effects.
  return createStorageTransactions({
    get: keys => call("get", keys),
    set: patch => call("set", patch),
    remove: keys => call("remove", keys),
  });
}
