/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { popupStateStore } from "./popupStateStore.js";

export async function runPopupStateMutation({ patches, mutation }) {
  const transaction = popupStateStore.beginOptimistic(patches);
  try {
    const result = await mutation();
    popupStateStore.commitOptimistic(transaction);
    return result;
  } catch (error) {
    popupStateStore.rollbackOptimistic(transaction);
    throw error;
  }
}
