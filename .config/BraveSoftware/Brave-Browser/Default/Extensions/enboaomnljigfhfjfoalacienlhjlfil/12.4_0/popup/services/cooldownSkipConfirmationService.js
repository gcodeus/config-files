/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { configureButton } from "../../shared/ui/button.js";

import { mountFormControls } from "../application/formControls.js";
import {
  getNamesObjectFromScreenTraslation,
} from "../scripts/screenTranslation.js";
import { appObject } from "../scripts/appVars.js";
import { normalizeSupportedLocale } from "../constants/locales.js";
import {
  createDialogController,
  createDialogShell,
} from "../../shared/ui/dialog.js";

function translated(selector) {
  const translation = getNamesObjectFromScreenTraslation(selector);
  const locale = normalizeSupportedLocale(appObject.app_language);
  const values = translation?.text ?? translation?.attrVal;
  if (!values || !locale) {
    throw new RangeError(
      `Missing cooldown confirmation translation: ${selector}`,
    );
  }
  const value = values[locale];
  if (typeof value !== "string" || value.trim() === "") {
    throw new RangeError(
      `Missing cooldown confirmation translation: ${locale}:${selector}`,
    );
  }
  return value;
}

function renderPromptMatch({ display, prompt, typedValue }) {
  const typedCharacters = [...typedValue];
  display.replaceChildren(
    ...[...prompt].map((character, index) => {
      const span = document.createElement("span");
      span.className = "ut-dialog__prompt-character";
      span.textContent = character;
      if (index < typedCharacters.length) {
        span.dataset.match = String(
          typedCharacters[index] === character,
        );
      }
      return span;
    }),
  );
}

function createModal(prompt) {
  const cancelLabel = translated(".cancel-button-text");
  const shell = createDialogShell({
    id: "cooldownSkipConfirmDialog",
    role: "alertdialog",
    overlayClass: "cooldownSkipConfirmOverlay",
    surfaceClass: "cooldownSkipConfirmDialog",
    closeLabel: cancelLabel,
  });
  const icon = document.createElement("div");
  icon.className = "ut-dialog__alert-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i>';
  const alertHeading = document.createElement("div");
  alertHeading.className = "ut-dialog__alert-heading";
  alertHeading.append(icon, shell.heading);
  shell.header.insertBefore(alertHeading, shell.closeButton);

  shell.title.textContent = translated(".skip-cooldown-text");
  shell.description.textContent =
    translated(".duration-cooldown-skip-session-modal-text");
  shell.body.classList.add("ut-dialog__body-stack");
  shell.body.innerHTML = /*html*/ `
    <div class="ut-dialog__prompt cooldownSkipPhraseDisplay"></div>
    <label class="ut-field">
      <span class="ut-field__control">
        <input class="ut-input cooldownSkipInput" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" />
      </span>
      <span class="ut-dialog__counter cooldownSkipConfirmCount" aria-live="polite"></span>
    </label>`;
  const input = shell.body.querySelector(".cooldownSkipInput");
  input.placeholder = translated(
    ".lock-disable-extension-text-area-placeholder",
  );
  shell.footer.classList.add("ut-dialog__actions", "ut-button-group");
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "ut-button cooldownSkipCancel";
  cancel.dataset.variant = "secondary";
  cancel.textContent = cancelLabel;
  const confirm = document.createElement("button");
  confirm.type = "button";
  confirm.className = "ut-button cooldownSkipConfirm";
  confirm.dataset.variant = "text";
  confirm.textContent = translated(".skip-cooldown-text");
  configureButton(cancel, {variant: "secondary"});
  configureButton(confirm, {variant: "text"});
  shell.footer.append(cancel, confirm);
  renderPromptMatch({
    display: shell.body.querySelector(".cooldownSkipPhraseDisplay"),
    prompt,
    typedValue: "",
  });
  return { ...shell, cancel, confirm, input };
}

async function requestPromptNow({ prompt, signal }) {
  if (!prompt) return "";
  if (signal?.aborted) return null;

  const dialog = createModal(prompt);
  const { cancel, confirm, input, overlay } = dialog;
  const display = dialog.body.querySelector(".cooldownSkipPhraseDisplay");
  const count = dialog.body.querySelector(".cooldownSkipConfirmCount");

  confirm.disabled = true;
  const promptLength = [...prompt].length;
  count.textContent = `0/${promptLength}`;
  document.body.appendChild(overlay);

  const formControls = mountFormControls(overlay);
  return await new Promise((resolve) => {
    let finished = false;
    let controller;
    const finish = (value, { close = true, reason = "complete" } = {}) => {
      if (finished) return;
      finished = true;
      formControls.destroy();
      signal?.removeEventListener("abort", cancelRequest);
      if (close) controller.close({ reason });
      resolve(value);
    };
    const cancelRequest = () => finish(null, { reason: "cancel" });
    const submit = () => {
      if (input.value === prompt) {
        finish(input.value, { reason: "confirmed" });
      }
    };
    const update = () => {
      const typedValue = input.value;
      count.textContent = `${[...typedValue].length}/${promptLength}`;
      confirm.disabled = typedValue !== prompt;
      renderPromptMatch({ display, prompt, typedValue });
    };
    controller = createDialogController({
      overlay,
      surface: dialog.surface,
      signal,
      initialFocus: input,
      removeOnClose: true,
      onDismiss: () => finish(null, { close: false }),
    });

    signal?.addEventListener("abort", cancelRequest, { once: true });
    input.addEventListener("input", update);
    input.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        cancelRequest();
      } else if (event.key === "Enter" && !confirm.disabled) {
        event.preventDefault();
        submit();
      }
    });
    confirm.addEventListener("click", submit);
    cancel.addEventListener("click", cancelRequest);
    controller.open({ reason: "cooldown-skip" });
  });
}

let requestQueue = Promise.resolve();

export const cooldownSkipConfirmationService = Object.freeze({
  requestPrompt(options) {
    const request = requestQueue.then(() => requestPromptNow(options));
    requestQueue = request.catch(() => null);
    return request;
  },
});
