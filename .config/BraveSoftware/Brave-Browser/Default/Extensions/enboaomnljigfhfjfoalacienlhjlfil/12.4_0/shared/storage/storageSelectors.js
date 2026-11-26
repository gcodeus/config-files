/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst, getConstNotSyncing } from "../constants/storageKeys.js";

export function createStorageSelectors({ storageService }) {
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

    async getPendingVerification() {
      const result = await storageService.get(
        getConstNotSyncing.notSyncingState,
      );
      const local = result[getConstNotSyncing.notSyncingState] ?? {};
      return {
        email: local[getConstNotSyncing.temporary_username] ?? "",
        challengeId:
          local[getConstNotSyncing.verificationChallengeId] ?? "",
        expiresAt: local[getConstNotSyncing.verificationExpiresAt] ?? 0,
        type: local[getConstNotSyncing.emailVerificationType] ?? "",
        isVisible:
          local[getConstNotSyncing.isShowVerificationScreen] === true,
      };
    },
  };
}
