/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export function createPlusPromoFlow({
  isSafari,
  openNativePlus,
  requestPurchaseFlow,
}) {
  return async function startPlusPromoFlow(context = "general") {
    if (isSafari()) {
      await openNativePlus();
      return { destination: "native_plus" };
    }

    const checkout = await requestPurchaseFlow(context);
    if (
      checkout?.ok !== true ||
      checkout?.destination !== "offer"
    ) {
      throw new Error(
        checkout?.error?.code ?? checkout?.error ?? "paddle_checkout_unavailable",
      );
    }
    return { destination: "offer" };
  };
}
