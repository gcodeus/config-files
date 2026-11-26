/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { configureButton, runButtonAction } from "../../../shared/ui/button.js";
import { createOutlineIcon } from "../../../shared/ui/outlineIcons.js";

import { htmlTemplates } from "../../constants/html-templates.js";

import { isBrowserSafari } from "../../application/optionsCatalog.js";
import { createPlusPromoFlow } from "../../application/plusPromoFlow.js";

import { nativeAppService } from "../../services/nativeAppService.js";
import { messagingService } from "../../services/messagingService.js";
import {
  getExtensionActionCopy,
} from "../../application/extensionActionCopy.js";
import { appObject } from "../../scripts/appVars.js";

function createStartPlusPromoFlow(context) {
  return createPlusPromoFlow({
    isSafari: isBrowserSafari,
    openNativePlus: () => nativeAppService.open("plus"),
    requestPurchaseFlow: (plusFeature) =>
      messagingService.openPlusPromo({ plusFeature }),
  });
}

export function createPlusPromoScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen";

  root.id = "plusPromoScreen";
  root.innerHTML = htmlTemplates.plusPromoScreen;
  for (const target of root.querySelectorAll('[data-feature-icon]')) {
    target.replaceChildren(createOutlineIcon(target.dataset.featureIcon));
  }

  const plusPromoScreenController = new AbortController();
  const { signal } = plusPromoScreenController;
  const startPlusPromoFlow = createStartPlusPromoFlow(context);

  function mount() {
    root.querySelector(".backButton").addEventListener(
      "click",
      () => {
        context.navigate("profileScreen");
      },
      { signal },
    );

    const button = configureButton(root.querySelector(".plusPromoAction"), { variant: "primary", size: "large", fullWidth: true });
    button.addEventListener(
      "click",
      () => {
        const errorElement = root.querySelector("#plusPromoError");
        errorElement.hidden = true;
        void runButtonAction(button, startPlusPromoFlow)
          .catch((error) => {
            console.error("Unable to start the Pro offer", error);
            errorElement.textContent =
              getExtensionActionCopy(appObject.app_language).plusUnavailable;
            errorElement.hidden = false;
          });
      },
      { signal },
    );
  }

  function unmount() {
    plusPromoScreenController.abort();
  }

  return {
    element: root,
    mount,
    unmount,
  };
}
