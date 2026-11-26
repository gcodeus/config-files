/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { messagingService } from "./messagingService.js";
import { plusPromoModalService } from "./plusPromoModalService.js";

const plusContract = globalThis.UnTrapShared.plusAccessContract;

export function isPlusRequiredError(error) {
  return error?.message === plusContract.errors.required;
}

export const plusAccessService = Object.freeze({
  intents: plusContract.intents,

  async requestIntent(intent, details = {}) {
    let response = await messagingService.checkPlusAccess(intent, details);
    if (response?.error === plusContract.errors.required) {
      try {
        await messagingService.userAuthStatus();
        response = await messagingService.checkPlusAccess(intent, details);
      } catch (_error) {
        // Keep the initial authoritative response when entitlement refresh fails.
      }
    }
    if (response?.ok === true && response.allowed === true) return true;
    if ([plusContract.errors.required, "native_entitlement_unavailable"].includes(response?.error)) {
      plusPromoModalService.show(response);
      return false;
    }
    throw new Error(response?.error ?? "plus_access_check_failed");
  },
});
