/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { storageMutations } from "../core/storageContext.js";
import { getAuthCopy, getAuthErrorMessage } from "../application/authCopy.js";
import { appObject } from "../scripts/appVars.js";
import { messagingService } from "./messagingService.js";

let verificationCredential = null;

function accountErrorMessage(code) {
  return getAuthErrorMessage(code, appObject.app_language);
}

function authError(code) {
  return {
    ok: false,
    code,
    message: getAuthErrorMessage(code, appObject.app_language),
  };
}

function verificationResult(response, email, password) {
  if (
    response?.ok !== true ||
    response.verificationRequired !== true ||
    typeof response.challengeId !== "string" ||
    !Number.isFinite(response.expiresIn)
  ) {
    const code = response?.error?.code ?? "user_auth_invalid_response";
    return authError(code);
  }
  verificationCredential = { email, password };
  return {
    ok: true,
    verificationRequired: true,
    email: response.email ?? email,
    challengeId: response.challengeId,
    expiresIn: response.expiresIn,
  };
}

async function requestVerification({ email, password }) {
  try {
    const response = await messagingService.userAuthRequestEmailVerification({
      email,
      password,
    });
    return verificationResult(response, email, password);
  } catch (_error) {
    return authError("user_auth_unavailable");
  }
}

async function tokenLogin({ email, password }) {
  let response;
  try {
    response = await messagingService.userAuthLogin({ email, password });
  } catch (_error) {
    return authError("user_auth_unavailable");
  }
  if (response?.ok === true && response.active === true) {
    return {
      ok: true,
      authenticated: true,
      uuid: response.user.uuid,
      isPRO: response.isPro ? 1 : 0,
      authMode: "token",
      entitlementAvailable: response.entitlementAvailable === true,
    };
  }
  const code = response?.error?.code ?? "user_auth_unavailable";
  if (code === "email_verification_required") {
    return await requestVerification({ email, password });
  }
  return authError(code);
}

export const authService = {
  login: async function ({ email, password }) {
    return await tokenLogin({ email, password });
  },
  signUp: async function ({ email, password }) {
    try {
      const response = await messagingService.userAuthSignup({
        email,
        password,
      });
      return verificationResult(response, email, password);
    } catch (_error) {
      return authError("signup_unavailable");
    }
  },
  logout: async function () {
    try {
      await messagingService.userAuthLogout();
    } catch (_error) {
      // Legacy/local logout remains available if background cannot respond.
    }
    await storageMutations.clearAuthSession();
  },
  updatePassword: async function ({ newPassword, currentPassword }) {
    let response;
    try {
      response = await messagingService.userAuthUpdatePassword({
        currentPassword,
        newPassword,
      });
    } catch (_error) {
      return {
        ok: false,
        code: "account_update_unavailable",
        message: accountErrorMessage("account_update_unavailable"),
      };
    }
    if (response?.ok === true && response.updated === true) {
      return {
        ok: true,
        updated: true,
        message: getAuthCopy(appObject.app_language).passwordUpdated,
        requiresLogin: true,
      };
    }
    const code = response?.error?.code ?? "account_update_unavailable";
    return {
      ok: false,
      code,
      message: accountErrorMessage(code),
    };
  },
  deleteAccount: async function () {
    let response;
    try {
      response = await messagingService.userAuthDeleteAccount();
    } catch (_error) {
      return {
        ok: false,
        code: "account_delete_unavailable",
        message: accountErrorMessage("account_delete_unavailable"),
      };
    }
    if (response?.ok === true && response.deleted === true) {
      return { ok: true, deleted: true };
    }
    const code = response?.error?.code ?? "account_delete_unavailable";
    return {
      ok: false,
      code,
      message: accountErrorMessage(code),
    };
  },
  resetPassword: async function ({ email }) {
    try {
      const response = await messagingService.userAuthRequestPasswordReset({
        email,
      });
      if (response?.ok === true && response.accepted === true) {
        return { ok: true, accepted: true };
      }
      return authError(response?.error?.code ?? "password_reset_unavailable");
    } catch (_error) {
      return authError("password_reset_unavailable");
    }
  },
  resendVerificationCode: async function ({ email }) {
    if (
      verificationCredential?.email !== email ||
      typeof verificationCredential?.password !== "string" ||
      !verificationCredential.password
    ) {
      return authError("verification_reauthentication_required");
    }
    return await requestVerification(verificationCredential);
  },
  verifyEmail: async function ({ challengeId, verificationCode }) {
    let response;
    try {
      response = await messagingService.userAuthConfirmEmailVerification({
        challengeId,
        code: verificationCode,
      });
    } catch (_error) {
      return authError("verification_unavailable");
    }
    if (response?.ok === true && response.active === true) {
      verificationCredential = null;
      return {
        ok: true,
        authenticated: true,
        authMode: "token",
        uuid: response.user.uuid,
        email: response.user.email,
        isPRO: response.isPro ? 1 : 0,
      };
    }
    return authError(response?.error?.code ?? "verification_unavailable");
  },
  clearVerificationCredential: function () {
    verificationCredential = null;
  },
};
