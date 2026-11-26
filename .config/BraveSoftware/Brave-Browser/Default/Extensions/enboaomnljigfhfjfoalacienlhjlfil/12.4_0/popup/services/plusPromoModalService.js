/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import {
  findOptionById,
  getLocalizedOptionName,
  isBrowserSafari,
} from "../application/optionsCatalog.js";
import { resolvePlusPromoCopy } from "../application/plusPromoCopy.js";
import { createPlusPromoFlow } from "../application/plusPromoFlow.js";
import { createPlusPromoDialogView } from "../application/plusPromoDialogView.js";
import { createDialogController } from "../../shared/ui/dialog.js";
import { appObject } from "../scripts/appVars.js";
import { nativeAppService } from "./nativeAppService.js";
import { messagingService } from "./messagingService.js";

let navigateTo = null;

function startPlusPromoFlow(details) {
  if (typeof navigateTo !== "function") {
    throw new Error("plus_promo_navigation_unavailable");
  }
  return createPlusPromoFlow({
    isSafari: isBrowserSafari,
    openNativePlus: () => nativeAppService.open("plus"),
    requestPurchaseFlow: (context) =>
      messagingService.openPlusPromo({
        ...(typeof context === "string" ? { plusFeature: context } : context),
        locale: appObject.app_language,
      }),
  })(details);
}

let activeDialog = null;

function optionTitle(details) {
  if (typeof details.optionTitle === "string" && details.optionTitle.trim()) {
    return details.optionTitle.trim();
  }
  if (typeof details.optionId !== "string") return "";
  const option = findOptionById(details.optionId);
  if (!option) return "";
  const localized = getLocalizedOptionName(option.name);
  if (typeof localized !== "string") return "";
  const parser = document.createElement("span");
  parser.innerHTML = localized;
  return parser.textContent.trim();
}

function closeActiveDialog({ immediate = false, reason = "programmatic" } = {}) {
  if (!activeDialog) return;
  const dialog = activeDialog;
  activeDialog = null;
  dialog.controller.close({ immediate, reason, restoreFocus: !immediate });
}

function show(details = {}, interaction = {}) {
  const title = optionTitle(details);
  const featureId = details.featureId ?? details.optionId ?? null;
  const requestedFeature = title || details.requestedFeature || "";
  const paywallType =
    details.paywallType === "group_paywall"
      ? "group_paywall"
      : details.paywallType === "feature_paywall" || featureId
        ? "feature_paywall"
        : "group_paywall";
  const contextualDetails = {
    ...details,
    ...(requestedFeature
      ? { optionTitle: requestedFeature, requestedFeature }
      : {}),
    ...(featureId ? { featureId } : {}),
    paywallType,
  };
  const copy = resolvePlusPromoCopy(
    contextualDetails,
    appObject.app_language,
  );
  closeActiveDialog({ immediate: true, reason: "replace" });
  const shell = createPlusPromoDialogView({
    title: copy.title,
    message: copy.message,
    cta: copy.cta,
    close: copy.close,
  });
  shell.overlay.dataset.plusPromoContext = copy.context;
  shell.overlay.dataset.plusPaywallType = paywallType;

  const controller = createDialogController({
    overlay: shell.overlay,
    surface: shell.surface,
    initialFocus: shell.ctaButton,
    removeOnClose: true,
    onClosed() {
      if (activeDialog?.overlay === shell.overlay) activeDialog = null;
    },
  });
  activeDialog = { controller, overlay: shell.overlay };

  shell.cancelButton.addEventListener("click", () =>
    closeActiveDialog({ reason: "cancel" }),
  );
  let activated = false;
  shell.ctaButton.addEventListener("click", () => {
    if (activated) return;
    activated = true;
    shell.ctaButton.disabled = true;
    closeActiveDialog({ reason: "cta" });
    void startPlusPromoFlow({
      ...contextualDetails,
      source: contextualDetails.source ?? paywallType,
      ...(interaction.pendingMutation
        ? { pendingMutation: interaction.pendingMutation }
        : {}),
    }).catch((error) => {
      console.error("Unable to start the Pro offer", error);
    });
  });
  controller.open({ reason: "plus-promo" });
  return shell.overlay;
}

export const plusPromoModalService = Object.freeze({
  show,
  close: closeActiveDialog,
  setNavigateHandler(handler) {
    navigateTo = typeof handler === "function" ? handler : null;
  },
});
