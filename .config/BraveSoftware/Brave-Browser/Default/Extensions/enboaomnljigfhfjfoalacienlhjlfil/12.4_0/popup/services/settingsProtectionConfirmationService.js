/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { configureButton, runButtonAction } from "../../shared/ui/button.js";

import { getConst, getConstNotSyncing } from "../../shared/constants/storageKeys.js";
import { verifySettingsProtectionCredential } from "../../shared/settingsProtection/settingsProtectionCrypto.js";
import { storageService } from "./storageService.js";
import { getProtectedChangeContext } from "./protectedChangeCopy.js";

import { mountFormControls } from "../application/formControls.js";
import { browser } from "../../shared/globalHelpers.js";
import {
  SETTINGS_PROTECTION_MESSAGES,
  SETTINGS_PROTECTION_METHODS,
} from "../../shared/settingsProtection/settingsProtectionContract.js";
import {
  createDialogController,
  createDialogShell,
} from "../../shared/ui/dialog.js";
import { appObject } from "../scripts/appVars.js";
import { getSettingsProtectionConfirmationCopy } from "./settingsProtectionConfirmationCopy.js";

function localizedCopy() {
  return getSettingsProtectionConfirmationCopy(appObject.app_language);
}

function createDialog(copy) {
  const shell = createDialogShell({
    id: "settingsProtectionConfirmDialog",
    role: "alertdialog",
    overlayClass: "settingsProtectionConfirmOverlay",
    surfaceClass: "settingsProtectionConfirmDialog",
    closeLabel: copy.cancel,
    showCloseButton: true,
  });
  shell.description.classList.add("settingsProtectionConfirmAction");
  shell.body.classList.add(
    "ut-dialog__body-stack",
    "settingsProtectionConfirmPrompt",
  );
  shell.body.innerHTML = /*html*/ `
    <p class="ut-field__description settingsProtectionConfirmHint"></p>
    <div class="ut-dialog__prompt settingsProtectionPhraseDisplay"></div>
    <div class="ut-field">
      <span class="ut-field__control">
        <textarea class="ut-textarea settingsProtectionConfirmInput" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" rows="2"></textarea>
      </span>
      <span class="ut-field__error settingsProtectionConfirmError" role="alert" hidden></span>
    </div>`;
  shell.footer.classList.add("ut-dialog__actions");
  shell.footer.dataset.layout = "stack";

  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "ut-button settingsProtectionCancel";
  cancel.dataset.variant = "secondary";
  const confirm = document.createElement("button");
  confirm.type = "button";
  confirm.className = "ut-button settingsProtectionConfirm";
  confirm.dataset.variant = "primary";
  shell.footer.append(cancel, confirm);
  document.body.appendChild(shell.overlay);
  return { ...shell, cancel, confirm };
}

async function requestGrantNow(challenge) {
  const copy = localizedCopy();
  const dialog = createDialog(copy);
  const context = getProtectedChangeContext(appObject.app_language, challenge.action);
  const { cancel, confirm, overlay } = dialog;
  let input = dialog.body.querySelector(".settingsProtectionConfirmInput");
  const phraseDisplay = dialog.body.querySelector(
    ".settingsProtectionPhraseDisplay",
  );
  const error = dialog.body.querySelector(".settingsProtectionConfirmError");
  const isPhrase = challenge.method === SETTINGS_PROTECTION_METHODS.phrase;

  dialog.title.textContent = challenge.title ?? context?.title ?? copy.title;
  dialog.description.textContent = isPhrase ? copy.phraseHint : copy.passwordHint;
  dialog.body.querySelector(".settingsProtectionConfirmHint").hidden = true;
  phraseDisplay.textContent = challenge.phrase ?? "";
  phraseDisplay.hidden = !isPhrase;
  let challengeInput = input;
  if (!isPhrase) {
    challengeInput = document.createElement("input");
    challengeInput.className = "ut-input settingsProtectionConfirmInput";
    challengeInput.type = "password";
    challengeInput.autocomplete = "current-password";
    input.replaceWith(challengeInput);
  }

  input = challengeInput;
  input.setAttribute("aria-label", isPhrase ? copy.phraseHint : copy.passwordHint);
  input.placeholder = isPhrase
    ? copy.placeholderPhrase
    : copy.placeholderPassword;
  cancel.textContent = copy.cancel;
  confirm.textContent = challenge.actionLabel ?? context?.actionLabel ?? copy.confirm;
  configureButton(cancel, {variant: "protective"});
  configureButton(confirm, {variant: "text"});
  confirm.disabled = true;

  const formControls = mountFormControls(overlay);
  return await new Promise((resolve) => {
    let finished = false;
    let challengeExpired = false;
    let controller;
    let validationRevision = 0;
    let challengeValid = false;
    const validateInput = async () => {
      const revision = ++validationRevision;
      const credential = input.value;
      challengeValid = false;
      confirm.disabled = true;
      let valid = isPhrase && credential.trim() === challenge.phrase && Boolean(challenge.phrase);
      if (!isPhrase && credential) {
        // Avoid deriving a password hash for every intermediate keystroke.
        await new Promise(resolve => setTimeout(resolve, 120));
        if (finished || revision !== validationRevision) return;
        try {
          const store = await storageService.get([getConstNotSyncing.notSyncingState, getConst.system]);
          const config = store[getConstNotSyncing.notSyncingState]?.[getConstNotSyncing.settingsProtectionConfig];
          if (config?.version) valid = config.active === true && config.method === 'password' && await verifySettingsProtectionCredential(credential, config.verifier);
          else {
            const ui = store[getConst.system]?.[getConst.extensionUiState];
            valid = ui?.[getConst.passwordLockingIsActiveData] === true && credential === ui[getConst.passwordLockingPasswordData];
          }
        } catch { valid = false; }
      }
      if (finished || revision !== validationRevision || input.value !== credential) return;
      challengeValid = Boolean(valid);
      confirm.disabled = !challengeValid;
    };
    const validateInputSafely = () => {
      if (challengeExpired) return;
      void validateInput().catch(() => {
        // Validation errors must never leave a protected action available.
        challengeValid = false;
        confirm.disabled = true;
      });
    };
    const finish = (grant, { close = true, reason = "complete" } = {}) => {
      if (finished) return;
      finished = true;
      validationRevision++;
      formControls.destroy();
      if (close) controller.close({ reason });
      resolve(grant);
    };
    controller = createDialogController({
      overlay,
      surface: dialog.surface,
      initialFocus: input,
      removeOnClose: true,
      onDismiss: () => finish(null, { close: false }),
    });

    const submit = async () => {
      confirm.disabled = true;
      error.hidden = true;
      const response = await browser.runtime.sendMessage({
        action: SETTINGS_PROTECTION_MESSAGES.verify,
        challengeId: challenge.challengeId,
        credential: input.value,
      });
      if (response?.ok === true && response.grant) {
        finish(response.grant, { reason: "verified" });
        return;
      }
      if (["settings_protection_challenge_expired", "settings_protection_inactive"].includes(response?.error)) {
        challengeExpired = true;
        error.textContent = copy.expired;
        error.hidden = false;
        input.disabled = true;
        confirm.disabled = true;
        return;
      }
      error.textContent = copy.wrong;
      error.hidden = false;
      input.select();
      validateInputSafely();
    };
    const submitSafely = () => {
      if (finished || confirm.disabled || !challengeValid) return;
      input.disabled = true;
      void runButtonAction(confirm, submit).catch(() => {
        error.textContent = copy.wrong;
        error.hidden = false;
      }).finally(() => {
        if (finished) return;
        if (challengeExpired) confirm.disabled = true;
        if (!challengeExpired) input.disabled = false;
        validateInputSafely();
      });
    };

    input.addEventListener("input", () => {
      if (isPhrase) {
        input.style.height = "auto";
        input.style.height = `${Math.min(180, Math.max(56, input.scrollHeight))}px`;
      }
      error.hidden = true;
      validateInputSafely();
    });
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && (!isPhrase || !challenge.phrase?.includes("\n") || event.ctrlKey || event.metaKey) && !confirm.disabled) {
        event.preventDefault();
        submitSafely();
      }
    });
    confirm.addEventListener("click", submitSafely);
    cancel.addEventListener("click", () =>
      finish(null, { reason: "cancel" }),
    );
    controller.open({ reason: "settings-protection" });
  });
}

let requestQueue = Promise.resolve();

export const settingsProtectionConfirmationService = Object.freeze({
  requestGrant(challenge) {
    const request = requestQueue.then(() => requestGrantNow(challenge));
    requestQueue = request.catch(() => null);
    return request;
  },
});
