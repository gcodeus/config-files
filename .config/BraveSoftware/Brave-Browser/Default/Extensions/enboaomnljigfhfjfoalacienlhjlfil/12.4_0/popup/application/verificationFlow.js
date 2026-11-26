/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConstNotSyncing } from "../../shared/constants/storageKeys.js";

import { tryToSyncFromServer } from "../scripts/syncMethods.js";
import {
  storageMutations,
  storageSelectors,
} from "../core/storageContext.js";

import { authService } from "../services/authService.js";
import { appObject } from "../scripts/appVars.js";
import { storageService } from "../services/storageService.js";
import { messagingService } from "../services/messagingService.js";
import { uiStateService } from "../services/uiStateService.js";
import { getAuthCopy } from "./authCopy.js";

export async function clearVerificationStateFlow() {
  authService.clearVerificationCredential();
  await storageMutations.clearVerificationState();
}

export async function getPendingVerificationFlow() {
  return await storageSelectors.getPendingVerification();
}

export async function resendVerificationFlow() {
  const pending = await getPendingVerificationFlow();
  const result = await authService.resendVerificationCode({
    email: pending.email,
  });
  if (result.ok !== true || result.verificationRequired !== true) {
    return { ok: false, message: result.message };
  }
  await storageMutations.setVerificationState({
    email: result.email,
    challengeId: result.challengeId,
    expiresAt: Date.now() + result.expiresIn * 1000,
    type: pending.type,
  });
  return { ok: true };
}

async function completeVerifiedTokenFlow({ email, uuid, isPRO, type }) {
  uiStateService.setIsLoginState("true");
  uiStateService.setProState(isPRO);
  await storageMutations.clearVerificationState();

  if (type === "signUp") {
    const serviceResult = await storageService.get(
      getConstNotSyncing.notSyncingState,
    );
    const notSyncingState =
      serviceResult[getConstNotSyncing.notSyncingState] ?? {};
    const isNeedRedirect =
      notSyncingState[getConstNotSyncing.isGetUnlimitedProPlanNonAuth] ?? false;
    if (isNeedRedirect) {
      const checkout = await messagingService.openPlusPromo();
      if (checkout?.ok === true && checkout?.destination === "offer") {
        await storageMutations.setLocalPreference(
          getConstNotSyncing.isGetUnlimitedProPlanNonAuth,
          false,
        );
      }
    }
  }

  tryToSyncFromServer();
  return { ok: true, nextRoute: "profileScreen" };
}

export async function completeVerificationFlow({
  verificationCode,
}) {
  const pending = await storageSelectors.getPendingVerification();
  if (
    !/^[0-9a-f]{32}$/.test(pending.challengeId) ||
    !Number.isFinite(pending.expiresAt) ||
    pending.expiresAt <= Date.now()
  ) {
    await clearVerificationStateFlow();
    return {
      ok: false,
      message: getAuthCopy(appObject.app_language).returnSignIn,
    };
  }

  const result = await authService.verifyEmail({
    challengeId: pending.challengeId,
    verificationCode,
  });

  if (result.ok !== true || result.authenticated !== true) {
    if (result.code === "verification_code_expired") {
      await storageMutations.clearVerificationState();
    }
    return { ok: false, message: result.message };
  }

  return await completeVerifiedTokenFlow({
    email: result.email ?? pending.email,
    uuid: result.uuid,
    isPRO: result.isPRO ?? 0,
    type: pending.type,
  });
}
