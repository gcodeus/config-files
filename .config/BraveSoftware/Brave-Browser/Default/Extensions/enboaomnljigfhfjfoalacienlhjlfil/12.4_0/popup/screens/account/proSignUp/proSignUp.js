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
import { createUiActionHandler } from "../../../application/uiAction.js";

import { signUpFlow } from "../../../application/authFlow.js";
import { getAuthCopy } from "../../../application/authCopy.js";
import { appObject } from "../../../scripts/appVars.js";

export function createSignUpScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen";

  root.id = "proSignUpScreen";
  root.innerHTML = htmlTemplates.proSignUpScreen;

  const signUpScreenController = new AbortController();
  const { signal } = signUpScreenController;

  function showSignUpError(text) {
    root.querySelector("#signUpError").textContent = text;
    root.querySelector("#signUpError").hidden = false;
  }

  function clearSensitiveFields() {
    root.querySelector("#proSignUpPassword").value = "";
    root.querySelector("#proSignUpConfirmPassword").value = "";
  }

  function mount() {
    configureButton(root.querySelector("#signUpButton"), {variant: "primary", size: "large", fullWidth: true});
    const copy = getAuthCopy(appObject.app_language);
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
        context.navigate("proLoginScreen");
      },
      { signal },
    );

    root.querySelector(".signUpForm").addEventListener(
      "submit",
      createUiActionHandler(async (event) => {
        event.preventDefault();

        if (isBrowserSafari()) return;

        const signUpSubmitButtonElement = root.querySelector("#signUpButton");
        if (signUpSubmitButtonElement.disabled) return;
        const email = root.querySelector("#proSignUpEmail").value;
        const password = root.querySelector("#proSignUpPassword").value;
        const confirmPassword = root.querySelector(
          "#proSignUpConfirmPassword",
        ).value;

        if (password !== confirmPassword) {
          showSignUpError(copy.passwordMismatch);
          clearSensitiveFields();
          return;
        }

        await runButtonAction(signUpSubmitButtonElement, async () => {

        try {
          const result = await signUpFlow({ email, password });
          if (signal.aborted) return;

          if (result.ok) {
            root.querySelector("#signUpError").hidden = true;
            context.navigate(result.nextRoute);
          } else {
            showSignUpError(result.message);
          }
        } catch (error) {
          if (signal.aborted) return;
          console.error(error);
          showSignUpError(copy.genericError);
        } finally {
          if (!signal.aborted) clearSensitiveFields();
        }
        });
      }, { label: "Unable to create the UnTrap account" }),
      { signal },
    );
  }

  function unmount() {
    signUpScreenController.abort();
    clearSensitiveFields();
  }

  return {
    element: root,
    mount,
    unmount,
  };
}
