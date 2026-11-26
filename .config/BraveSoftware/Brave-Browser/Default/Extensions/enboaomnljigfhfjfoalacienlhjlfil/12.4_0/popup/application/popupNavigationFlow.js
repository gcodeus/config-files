/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/** Consumes only the allowlisted, background-owned popup deep link. */
export async function consumeInitialPopupRoute({ messagingService, contract }) {
  try {
    const result = await messagingService.consumeSummaryAuthNavigationIntent();
    if (
      result?.ok === true &&
      result.route === contract.navigationIntent.route
    ) {
      return result.route;
    }
  } catch (_error) {
    // A regular toolbar popup remains available if the intent cannot be read.
  }
  try {
    const plusContract = globalThis.UnTrapShared.plusAccessContract;
    const result = await messagingService.consumePlusNavigationIntent();
    if (result?.ok === true && result.route === plusContract.signupRoute) {
      return result.route;
    }
  } catch (_error) {
    // Pro CTA navigation is best effort; the regular popup remains available.
  }
  return null;
}
