/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getLocalizedTextForLocale, getNamesObjectFromScreenTraslation,
  resetDurationVariants } from "../../scripts/screenTranslation.js";
import { configureButton, runButtonAction } from "../../../shared/ui/button.js";
import { createUiActionHandler } from "../../application/uiAction.js";
import { storageMutations } from "../../core/storageContext.js";
import "../../recovery/copy.js";

export function createSettingsProtectionRecovery({ root, locale, copy, signal, reload }) {
  const text = selector => getLocalizedTextForLocale(getNamesObjectFromScreenTraslation(selector)?.text, locale);
  const statusCopy = key => globalThis.UnTrapRecoveryCopy(key, locale);
  const panel = document.createElement("section");
  panel.className = "ut-form-section settingsProtectionRecovery";
  panel.innerHTML = `<div class="ut-section-header"><div class="ut-section-title-group">
      <div class="ut-section-title-inner"><h3 class="ut-section-title" data-emphasis="strong"></h3></div>
      <p class="ut-section-description"></p>
    </div></div>
    <div class="ut-form-surface ut-settings-list ut-form-surface--flush"><div class="ut-menu-list__wrapper"><div class="ut-menu-list__item ut-interactive">
      <div class="ut-row__leading"><span id="settingsProtectionRecoveryDelayLabel"></span></div>
      <div class="ut-row__trailing"><span class="ut-select-wrap"><select class="ut-select settingsProtectionRecoveryDelay" data-variant="compact" aria-labelledby="settingsProtectionRecoveryDelayLabel"></select></span></div>
    </div></div></div>
    <p class="ut-section-description settingsProtectionRecoveryDate" role="status" hidden></p>
    <p class="ut-field__error settingsProtectionRecoveryError" role="alert" hidden></p>
    <div class="ut-button-group">
      <button type="button" class="ut-button" data-variant="secondary" data-recovery="start"></button>
      <button type="button" class="ut-button" data-variant="secondary" data-recovery="refresh"></button>
      <button type="button" class="ut-button" data-variant="secondary" data-recovery="cancel"></button>
      <button type="button" class="ut-button" data-variant="destructive" data-recovery="complete"></button>
    </div>`;
  panel.querySelector("h3").textContent = text(".passwordResetScreen-translate-2");
  panel.querySelector("p").textContent = text(".passwordResetScreen-translate-3");
  panel.querySelector("#settingsProtectionRecoveryDelayLabel").textContent = text(".passwordResetScreen-translate-4");
  const select = panel.querySelector("select");
  const off = document.createElement("option"); off.value = "0";
  off.textContent = text(".moreScreen-translate-33, .moreScreen-translate-31, .moreScreen-translate-29, .moreScreen-translate-27, .moreScreen-translate-25, .moreScreen-translate-18");
  select.append(off);
  for (const variant of resetDurationVariants) {
    const option = document.createElement("option"); option.value = String(variant.amountInMin * 60000);
    option.textContent = getLocalizedTextForLocale(variant.label, locale); select.append(option);
  }
  root.querySelector(".settingsProtectionButtons").before(panel);
  let current = {}, busy = false;
  const error = panel.querySelector(".settingsProtectionRecoveryError");
  function updateButtons() {
    const pending = ["pending", "eligible"].includes(current.recovery?.status);
    const available = current.active && current.method === "password" && current.recoveryDelayMs;
    for (const button of panel.querySelectorAll("[data-recovery]")) {
      const action = button.dataset.recovery;
      button.hidden = !available || (action === "start" ? pending
        : action === "complete" ? current.recovery?.status !== "eligible" : !pending);
      button.disabled = busy;
    }
  }
  for (const button of panel.querySelectorAll("[data-recovery]")) {
    const action = button.dataset.recovery;
    button.textContent = action === "cancel" ? text(".cancel-button-text")
      : action === "refresh" ? statusCopy("refresh") : text(".passwordResetScreen-translate-6");
    configureButton(button, { variant: action === "complete" ? "destructive" : action === "start" ? "primary" : action === "refresh" ? "text" : "secondary" });
    button.addEventListener("click", createUiActionHandler(async () => {
      if (busy) return;
      error.hidden = true; busy = true;
      try {
        await runButtonAction(button, async () => {
          updateButtons();
          await storageMutations.transitionSettingsProtectionRecovery({ action, requestId: current.recovery?.id });
          await reload();
        });
      } finally { busy = false; updateButtons(); }
    }, { label: "Unable to update password recovery", onError: () => {
      error.textContent = statusCopy("unavailable"); error.hidden = false;
    } }), { signal });
  }
  return {
    render(config) {
      current = config;
      select.querySelector('[data-custom-delay]')?.remove();
      const value = String(config.recoveryDelayMs ?? 0);
      if (![...select.options].some(option => option.value === value)) {
        const custom = document.createElement("option"); custom.value = value;
        custom.dataset.customDelay = "true";
        custom.textContent = new Intl.NumberFormat(locale, { style: "unit", unit: "minute", unitDisplay: "long" })
          .format(config.recoveryDelayMs / 60000);
        select.append(custom);
      }
      select.value = value;
      const pending = ["pending", "eligible"].includes(config.recovery?.status);
      const date = panel.querySelector(".settingsProtectionRecoveryDate");
      date.hidden = !pending;
      if (pending) date.textContent = `${text(".passwordResetScreen-translate-5")}: ${new Date(config.recovery.deadline).toLocaleString(locale)}`;
      updateButtons();
    },
    showForMethod(method) { panel.hidden = method !== "password"; },
    delayMs(method) { return method === "password" ? Number(select.value) : 0; },
  };
}
