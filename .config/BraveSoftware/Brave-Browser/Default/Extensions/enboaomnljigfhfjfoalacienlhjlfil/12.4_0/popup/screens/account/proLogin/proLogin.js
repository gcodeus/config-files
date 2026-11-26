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
import { isBrowserSafari } from "../../../application/optionsCatalog.js";
import { completeLoginFlow } from "../../../application/authFlow.js";
import { getAuthCopy } from "../../../application/authCopy.js";
import { createUiActionHandler } from "../../../application/uiAction.js";
import { appObject } from "../../../scripts/appVars.js";
import { nativeAppService } from "../../../services/nativeAppService.js";

export function createLoginScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen";

  root.id = "proLoginScreen";
  root.innerHTML = htmlTemplates.proLoginScreen;

  const loginScreenController = new AbortController();
  const { signal } = loginScreenController;

  function showLogInError(text) {
    root.querySelector("#logInError").textContent = text;
    root.querySelector("#logInError").hidden = false;
  }

  function mount() {
    configureButton(root.querySelector("#logInButton"), {variant: "primary", size: "large", fullWidth: true});
    if (isBrowserSafari()) {
      void nativeAppService
        .open("account")
        .catch((error) => console.error("Unable to open the UnTrap app", error));
      return;
    }

    clearAllErrors({ root, signal });
    setBackButtonListener({
      root,
      context,
      signal,
      screenName: "profileScreen",
    });

    root.querySelector("#proScreenNavigate").addEventListener(
      "click",
      function () {
        context.navigate("proSignUpScreen");
      },
      { signal },
    );

    root.querySelector("#loginResetPasswordButton").addEventListener(
      "click",
      function () {
        context.navigate("resetPasswordScreen");
      },
      { signal },
    );

    root.querySelector(".logInForm").addEventListener(
      "submit",
      createUiActionHandler(async (event) => {
        event.preventDefault();

        const loginSubmitButtonElement = root.querySelector("#logInButton");
        const email = root.querySelector("#proLoginEmail").value;
        const password = root.querySelector("#proLoginPassword").value;

        await runButtonAction(loginSubmitButtonElement, async () => {

        try {
          const result = await completeLoginFlow({ email, password });
          if (signal.aborted) return;

          if (result.ok) {
            root.querySelector("#proLoginEmail").value = "";
            root.querySelector("#proLoginPassword").value = "";
            root.querySelector("#logInError").hidden = true;
            context.navigate(result.nextRoute);
          } else {
            showLogInError(result.message);
          }
        } catch (error) {
          if (signal.aborted) return;
          console.error(error);
          showLogInError(getAuthCopy(appObject.app_language).genericError);
        }
        });
      }, { label: "Unable to log in to UnTrap" }),
      { signal },
    );
  }

  function unmount() {
    loginScreenController.abort();
    root.querySelector("#proLoginPassword").value = "";
  }

  return {
    element: root,
    mount,
    unmount,
  };
}
