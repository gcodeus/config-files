/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { tryToSyncFromServer } from "../scripts/syncMethods.js";

import { authService } from "../services/authService.js";
import { uiStateService } from "../services/uiStateService.js";
import { storageMutations } from "../core/storageContext.js";
import { appObject } from "../scripts/appVars.js";
import { getAuthErrorMessage } from "./authCopy.js";

export async function completeLoginFlow({ email, password }) {
  const signInResult = await authService.login({ email, password });

  if (signInResult.ok === true && signInResult.authenticated === true) {
    uiStateService.setIsLoginState("true");
    uiStateService.setProState(signInResult.isPRO);

    await storageMutations.clearVerificationState();

    tryToSyncFromServer();

    return { ok: true, nextRoute: "profileScreen" };
  }

  if (signInResult.ok === true && signInResult.verificationRequired === true) {
    await storageMutations.setVerificationState({
      email: signInResult.email,
      challengeId: signInResult.challengeId,
      expiresAt: Date.now() + signInResult.expiresIn * 1000,
      type: "login",
    });
    return { ok: true, nextRoute: "emailVerification" };
  }

  return { ok: false, message: signInResult.message };
}

export async function signUpFlow({ email, password }) {
  const signUpResult = await authService.signUp({ email, password });

  if (signUpResult.ok !== true || signUpResult.verificationRequired !== true) {
    return { ok: false, message: signUpResult.message };
  }

  await storageMutations.setVerificationState({
    email: signUpResult.email,
    challengeId: signUpResult.challengeId,
    expiresAt: Date.now() + signUpResult.expiresIn * 1000,
    type: "signUp",
  });

  return { ok: true, nextRoute: "emailVerification" };
}

export async function resetPasswordFlow({ email }) {
  const response = await authService.resetPassword({ email });

  if (response.ok === true && response.accepted === true) {
    return { ok: true, nextRoute: "resetPasswordSuccessfulScreen" };
  }

  return {
    ok: false,
    message:
      response.message ??
      getAuthErrorMessage("password_reset_unavailable", appObject.app_language),
  };
}
