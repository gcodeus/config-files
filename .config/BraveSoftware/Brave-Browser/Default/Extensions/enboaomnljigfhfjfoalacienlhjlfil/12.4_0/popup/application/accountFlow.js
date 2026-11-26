/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { uiStateService } from "../services/uiStateService.js";
import { authService } from "../services/authService.js";

import { storageMutations } from "../core/storageContext.js";

export async function logoutFlow() {
  await authService.logout();

  uiStateService.setIsLoginState("false");
  uiStateService.setProState(false);
}

export async function deleteAccountFlow() {
  const result = await authService.deleteAccount();

  if (result.ok !== true || result.deleted !== true) {
    return { ok: false, message: result.message };
  }

  await storageMutations.clearAuthSession();

  uiStateService.setProState(false);
  uiStateService.setIsLoginState("false");

  return { ok: true, nextRoute: "profileScreen" };
}

export async function updatePasswordFlow({
  newPassword,
  currentPassword,
}) {
  const result = await authService.updatePassword({
    newPassword,
    currentPassword,
  });

  if (result.ok !== true || result.updated !== true) {
    return { ok: false, message: result.message };
  }

  await storageMutations.clearAuthSession();
  uiStateService.setProState(false);
  uiStateService.setIsLoginState("false");

  return {
    ok: true,
    message: result.message,
    nextRoute: "profileScreen",
  };
}
