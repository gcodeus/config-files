/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createConfirmationModal } from "../../../../shared/ui/confirmationModal.js";
import { getAccountCopy } from "./accountCopy.js";
import { getLocalizedTextForLocale, getNamesObjectFromScreenTraslation } from "../../../scripts/screenTranslation.js";

import { configureButton, runButtonAction } from "../../../../shared/ui/button.js";

import { getConstNotSyncing } from "../../../../shared/constants/storageKeys.js";
import { htmlTemplates } from "../../../constants/html-templates.js";

import {
  clearAllErrors,
  setBackButtonListener,
} from "../../../scripts/extensionHelpers.js";
import { isBrowserSafari } from "../../../application/optionsCatalog.js";
import { createUiActionHandler } from "../../../application/uiAction.js";

import {
  logoutFlow,
  deleteAccountFlow,
  updatePasswordFlow,
} from "../../../application/accountFlow.js";
import { getAuthCopy } from "../../../application/authCopy.js";
import { appObject } from "../../../scripts/appVars.js";

import { storageService } from "../../../services/storageService.js";

function hideUpdatePasswordMessages(root) {
  root.querySelector("#updatePasswordError").hidden = true;
  root.querySelector("#updatePasswordSuccess").hidden = true;
}

function showUpdatePasswordError(text, root) {
  hideUpdatePasswordMessages(root);
  root.querySelector("#updatePasswordError").textContent = text;
  root.querySelector("#updatePasswordError").hidden = false;
}

function showUpdatePasswordSuccess(text, root) {
  hideUpdatePasswordMessages(root);
  root.querySelector("#updatePasswordSuccess").textContent = text;
  root.querySelector("#updatePasswordSuccess").hidden = false;
}

function setEmailFromStorage(root) {
  storageService
    .get(getConstNotSyncing.notSyncingState)
    .then((result) => {
      const notSyncingState = result[getConstNotSyncing.notSyncingState] ?? {};
      const username =
        notSyncingState[getConstNotSyncing.pro_usernameData] ?? "";
      root.querySelector("#accountManageEmail").value = username;
    })
    .catch((error) =>
      console.error("Unable to load the UnTrap account email", error),
    );
}

export function createAccountScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen";

  root.id = "accountManageScreen";
  root.innerHTML = htmlTemplates.accountManagerScreen;

  const accountScreenController = new AbortController();
  const { signal } = accountScreenController;
  const confirm = createConfirmationModal(root, signal);
  const translated = (selector) => getLocalizedTextForLocale(
    getNamesObjectFromScreenTraslation(selector)?.text, appObject.app_language,
  );

  function mount() {
    configureButton(root.querySelector("#updatePasswordButton"), {variant: "primary"});
    configureButton(root.querySelector("#proLogOutButton"), {variant: "secondary"});
    configureButton(root.querySelector("#deleteAccountButton"), {variant: "destructive"});
    const accountCopy = getAccountCopy(appObject.app_language);
    root.querySelectorAll("[data-account-copy]").forEach((element) => {
      element.textContent = accountCopy[element.dataset.accountCopy];
    });
    const currentPassword = root.querySelector("#accountManageCurrentPassword");
    currentPassword.placeholder = accountCopy.currentPassword;
    currentPassword.setAttribute("aria-label", accountCopy.currentPassword);
    const copy = getAuthCopy(appObject.app_language);
    setEmailFromStorage(root);
    setBackButtonListener({
      root,
      context,
      signal,
      screenName: "profileScreen",
    });
    clearAllErrors({ root, signal });

    root.querySelector("#deleteAccountButton").addEventListener(
      "click",
      createUiActionHandler(async () => {
        if (isBrowserSafari()) return;
        const error = root.querySelector("#deleteAccountError");
        error.hidden = true;
        try {
          await confirm({
            trigger: root.querySelector("#deleteAccountButton"),
            id: "deleteAccountConfirmation",
            title: translated(".delete-account-screen-title"),
            description: translated(".delete-account-description-text"),
            cancelLabel: translated(".cancel-button-text"),
            confirmLabel: translated(".delete-account-text"),
            confirmVariant: "destructive",
            onConfirm: async () => {
              const result = await deleteAccountFlow();
              if (!result.ok) throw new Error(result.message || copy.genericError);
              if (!signal.aborted) context.navigate(result.nextRoute);
            },
          });
        } catch (failure) {
          if (signal.aborted) return;
          error.textContent = failure.message || copy.genericError;
          error.hidden = false;
        }
      }, { label: "Unable to delete the UnTrap account" }),
      { signal },
    );

    root.querySelector("#proLogOutButton").addEventListener(
      "click",
      createUiActionHandler(async function () {
        if (isBrowserSafari()) return;

        await runButtonAction(root.querySelector("#proLogOutButton"), async () => {
          await logoutFlow();
          context.navigate("profileScreen");
        });
      }, { label: "Unable to log out of UnTrap" }),
      { signal },
    );

    root.querySelector(".updatePasswordForm").addEventListener(
      "submit",
      createUiActionHandler(async (event) => {
        event.preventDefault();
        const submit = root.querySelector("#updatePasswordButton");
        if (isBrowserSafari() || submit.disabled) return;

        const currentPassword = root.querySelector(
          "#accountManageCurrentPassword",
        ).value;
        const newPassword = root.querySelector(
          "#accountManageNewPassword",
        ).value;
        const confirmPassword = root.querySelector(
          "#accountManageConfirmPassword",
        ).value;

        if (newPassword !== confirmPassword) {
          showUpdatePasswordError(copy.passwordMismatch, root);
          root.querySelector("#accountManageConfirmPassword").focus();
          return;
        }

        hideUpdatePasswordMessages(root);
        await runButtonAction(submit, async () => {
        try {
          const result = await updatePasswordFlow({
            newPassword,
            currentPassword,
          });

          if (result.ok) {
            showUpdatePasswordSuccess(result.message, root);
            if (result.nextRoute) context.navigate(result.nextRoute);
          } else {
            showUpdatePasswordError(result.message, root);
          }
        } catch (error) {
          console.error(error);
          showUpdatePasswordError(copy.genericError, root);
        }
        });
      }, { label: "Unable to update the UnTrap password" }),
      { signal },
    );
  }

  function unmount() {
    accountScreenController.abort();
  }

  return {
    element: root,
    mount,
    unmount,
  };
}
