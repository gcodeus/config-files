/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// COMPATIBILITY LAYER ONLY
// Source of truth lives in shared/storage/contentStorageSelectors.js*
// DO NOT ADD NEW LOGIC HERE MANUALLY
// Update shared/storage/contentStorageSelectors.js first, then sync this adapter if still needed

function createStorageSelectors({ storageService }) {
  return {
    async getUserUuid() {
      const storageResult = await storageService.get(getConst.system);
      const systemState = storageResult[getConst.system] ?? {};
      const sharedState = systemState[getConst.sharedState] ?? {};
      return sharedState[getConst.userUniqueIdentifier] ?? "";
    },

    async getIsUserPro() {
      const result = await storageService.get(
        getConstNotSyncing.notSyncingState,
      );
      const notSyncingState = result[getConstNotSyncing.notSyncingState] ?? {};
      return notSyncingState[getConstNotSyncing.isUserPro] ?? "";
    },
  };
}
