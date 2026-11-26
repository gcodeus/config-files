/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConstNotSyncing } from "../../shared/constants/storageKeys.js";

export const rememberedHomeModes = Object.freeze({
  recommended: "recommended",
  active: "active",
});

const rememberedHomeModeValues = new Set(Object.values(rememberedHomeModes));

export function resolveRememberedHomeMode(localState = {}) {
  const mode = localState[getConstNotSyncing.popupHomeMode];
  return rememberedHomeModeValues.has(mode)
    ? mode
    : rememberedHomeModes.recommended;
}

export async function saveRememberedHomeMode(storageMutations, mode) {
  if (!rememberedHomeModeValues.has(mode)) return false;
  await storageMutations.setLocalPreference(
    getConstNotSyncing.popupHomeMode,
    mode,
  );
  return true;
}
