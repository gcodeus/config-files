/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { configureButton, runButtonAction } from "../../../shared/ui/button.js";
import { htmlTemplates } from "../../constants/html-templates.js";

import { clearAllErrors } from "../../scripts/extensionHelpers.js";
import { isBrowserSafari } from "../../application/optionsCatalog.js";
import { createUiActionHandler } from "../../application/uiAction.js";
import { getAuthCopy } from "../../application/authCopy.js";
import { appObject } from "../../scripts/appVars.js";

import {
  inputBlocksClear,
  inputsBlocksHandler,
} from "../../../shared/utils/domUtils.js";

import {
  completeVerificationFlow,
  clearVerificationStateFlow,
  getPendingVerificationFlow,
  resendVerificationFlow,
} from "../../application/verificationFlow.js";

function showVerificationError({ text, isSuccess = false, root }) {
  const errorEl = root.querySelector("#verificationError");

  if (!isSuccess) {
    errorEl.textContent = text;
    errorEl.hidden = false;
  } else {
    errorEl.textContent = "";
    errorEl.hidden = true;
  }
}

async function initializePendingVerification(root, context, signal) {
  const pending = await getPendingVerificationFlow();
  if (signal.aborted) return;
  const isActive =
    /^[0-9a-f]{32}$/.test(pending.challengeId) &&
    Number.isFinite(pending.expiresAt) &&
    pending.expiresAt > Date.now();

  if (!isActive) {
    await clearVerificationStateFlow();
    if (signal.aborted) return;
    context.navigate(
      pending.type?.endsWith("signUp") ? "proSignUpScreen" : "proLoginScreen",
    );
    return;
  }

  root.dataset.verificationType = pending.type;
  root.querySelector(".verification-text").textContent = pending.email;
}

async function handleBackButton(verificationCode, root, context, signal) {
  if (isBrowserSafari()) return;

  const verificationType = root.dataset.verificationType;

  await clearVerificationStateFlow();
  if (signal.aborted) return;

  inputBlocksClear(root);
  verificationCode.value = "";
  root.querySelector(".verification-text").textContent = "";

  if (verificationType?.endsWith("login")) {
    context.navigate("proLoginScreen");
  }
  if (verificationType?.endsWith("signUp")) {
    context.navigate("proSignUpScreen");
  }
}

export function createVerificationScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen";

  root.id = "emailVerification";
  root.innerHTML = htmlTemplates.emailVerification;

  const verificationScreenController = new AbortController();
  const { signal } = verificationScreenController;

  const verificationCode = { value: "" };

  function mount() {
    const copy = getAuthCopy(appObject.app_language);
    const verifyEmailButton = root.querySelector("#verifyEmail");
    const resendCodeButton = root.querySelector("#resendCode");
    configureButton(verifyEmailButton, {variant: "primary", size: "large", fullWidth: true});
    configureButton(resendCodeButton, {variant: "text"});

    inputsBlocksHandler(verifyEmailButton, verificationCode, root);
    void initializePendingVerification(root, context, signal).catch((error) =>
      console.error("Unable to initialize email verification", error),
    );
    clearAllErrors({ root, signal });

    root
      .querySelector(".backButton")
      .addEventListener(
        "click",
        createUiActionHandler(
          () => handleBackButton(verificationCode, root, context, signal),
          { label: "Unable to leave UnTrap email verification" },
        ),
        { signal },
      );

    verifyEmailButton.addEventListener(
      "click",
      createUiActionHandler(async () => {
        if (isBrowserSafari()) return;
        return runButtonAction(verifyEmailButton, async () => {
          try {
            const result = await completeVerificationFlow({
              verificationCode: verificationCode.value,
            });
            if (signal.aborted) return;
            if (result.ok) {
              showVerificationError({ text: "", isSuccess: true, root });
              context.navigate(result.nextRoute);
            } else {
              showVerificationError({ text: result.message, isSuccess: false, root });
            }
          } catch (error) {
            if (signal.aborted) return;
            console.error(error);
            showVerificationError({ text: copy.genericError, isSuccess: false, root });
          }
        }).finally(() => {
          if (!signal.aborted) verifyEmailButton.disabled = verificationCode.value.length !== 6;
        });
      }, { label: "Unable to verify the UnTrap email" }),
      { signal },
    );

    resendCodeButton.addEventListener(
      "click",
      createUiActionHandler(async () => {
        if (isBrowserSafari()) return;
        return runButtonAction(resendCodeButton, async () => {
          try {
            const result = await resendVerificationFlow();
            if (signal.aborted) return;
            showVerificationError({ text: result.ok ? "" : result.message, isSuccess: result.ok, root });
          } catch (error) {
            if (signal.aborted) return;
            console.error(error);
            showVerificationError({ text: copy.genericError, isSuccess: false, root });
          }
        });
      }, { label: "Unable to resend the UnTrap verification code" }),
      { signal },
    );
  }

  function unmount() {
    verificationScreenController.abort();
    inputBlocksClear(root);
    verificationCode.value = "";
  }

  return {
    element: root,
    mount,
    unmount,
  };
}
