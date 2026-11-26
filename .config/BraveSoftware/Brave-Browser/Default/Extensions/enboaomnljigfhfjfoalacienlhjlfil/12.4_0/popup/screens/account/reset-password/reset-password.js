/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { configureButton, runButtonAction } from "../../../../shared/ui/button.js";

import { htmlTemplates } from "../../../constants/html-templates.js";

import {
  clearAllErrors,
  setBackButtonListener,
} from "../../../scripts/extensionHelpers.js";

import { resetPasswordFlow } from "../../../application/authFlow.js";
import { getAuthCopy } from "../../../application/authCopy.js";
import { createUiActionHandler } from "../../../application/uiAction.js";
import { appObject } from "../../../scripts/appVars.js";

function showResetPasswordError(text, root) {
  root.querySelector("#resetPasswordError").textContent = text;
  root.querySelector("#resetPasswordError").hidden = false;
}

export function createResetPasswordScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen";

  root.id = "resetPasswordScreen";
  root.innerHTML = htmlTemplates.resetPasswordScreen;

  const resetPasswordScreenController = new AbortController();
  const { signal } = resetPasswordScreenController;

  function mount() {
    configureButton(root.querySelector("#submitResetPasswordButton"), {variant: "primary", size: "large", fullWidth: true});
    const copy = getAuthCopy(appObject.app_language);
    clearAllErrors({ root, signal });
    setBackButtonListener({
      root,
      context,
      signal,
      screenName: "proLoginScreen",
    });

    root.querySelector(".backToLogin").addEventListener(
      "click",
      function () {
        context.navigate("proLoginScreen");
      },
      { signal },
    );

    root.querySelector(".resetPasswordForm").addEventListener(
      "submit",
      createUiActionHandler(async (event) => {
        event.preventDefault();

        const email = root.querySelector("#resetPasswordEmailInput").value;
        const resetPassButton = root.querySelector(
          "#submitResetPasswordButton",
        );

        await runButtonAction(resetPassButton, async () => {

        try {
          const result = await resetPasswordFlow({ email });

          if (result.ok) {
            context.navigate(result.nextRoute);
          } else {
            showResetPasswordError(result.message, root);
          }
        } catch (error) {
          console.error(error);
          showResetPasswordError(copy.genericError, root);
        }
        });
      }, { label: "Unable to request an UnTrap password reset" }),
      { signal },
    );
  }

  function unmount() {
    resetPasswordScreenController.abort();
  }

  return {
    element: root,
    mount,
    unmount,
  };
}
