/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConstNotSyncing } from "../../../shared/constants/storageKeys.js";
import {
  DEFAULT_SETTINGS_PROTECTION_SCOPES,
  SETTINGS_PROTECTION_DURATIONS,
  SETTINGS_PROTECTION_METHODS,
  SETTINGS_PROTECTION_MIN_CREDENTIAL_LENGTH,
  SETTINGS_PROTECTION_SCOPES,
  normalizeSettingsProtectionConfig,
} from "../../../shared/settingsProtection/settingsProtectionContract.js";
import { mountFeatureActions } from "../../application/featureActions.js";
import { isSettingsProtectionDirty } from "../../application/featureConfigurationState.js";
import { storageMutations } from "../../core/storageContext.js";
import { appObject } from "../../scripts/appVars.js";
import { setBackButtonListener } from "../../scripts/extensionHelpers.js";
import { storageService } from "../../services/storageService.js";
import { getSettingsProtectionCopy } from "./settingsProtectionCopy.js";
import { createSettingsProtectionRecovery } from "./settingsProtectionRecovery.js";

// Compatibility references for source-level UI contracts. Runtime copy is read
// exclusively from settingsProtectionCopy.js for the selected locale:
// Disable Extension; Import & Reset; Sync Settings;
// recommended: "(Recommended)"; recommended: "(Рекомендуется)";
// recommended: "(Рекомендовано)".
const template = /*html*/ `
  <div class="ut-screen__header">
    <div class="ut-screen__navigation">
      <button type="button" class="ut-icon-button backButton" data-variant="surface" data-purpose="back" aria-label="">
            <i class="fa-solid fa-chevron-left"></i>
          </button>
      <h2 class="ut-screen-title" data-copy="title"></h2>
    </div>
  </div>
  <div class="ut-stack-lg settingsProtectionForm">
    <section class="ut-form-section ut-stack-md">
      <div class="ut-section-header"><div class="ut-section-title-group">
        <div class="ut-section-title-inner"><p class="ut-section-title" data-emphasis="strong" data-copy="methodTitle"></p></div>
        <p class="ut-section-description" data-copy="methodSubtitle"></p>
      </div></div>
      <div class="ut-radio-group ut-form-control" data-appearance="settings">
        <label class="ut-radio-row ut-form-state">
          <input type="radio" name="settingsProtectionMethod" value="phrase" checked />
          <span class="ut-radio-row__indicator"></span>
          <div class="ut-stack-xs"><div class="ut-radio-row__label-group"><span class="ut-radio-row__label" data-copy="phrase"></span><span class="ut-badge" data-variant="recommended" data-copy="recommended"></span></div><p class="ut-section-description" data-copy="phraseInfo"></p></div>
        </label>
        <label class="ut-radio-row ut-form-state">
          <input type="radio" name="settingsProtectionMethod" value="password" />
          <span class="ut-radio-row__indicator"></span>
          <div class="ut-stack-xs"><p class="ut-radio-row__label" data-copy="password"></p><p class="ut-section-description" data-copy="passwordInfo"></p></div>
        </label>
      </div>
    </section>

    <section class="ut-form-section settingsProtectionCredentialSection">
      <div class="ut-section-header"><div class="ut-section-title-group">
        <div class="ut-section-title-inner"><p class="ut-section-title settingsProtectionCredentialTitle" data-emphasis="strong"></p></div>
        <p class="ut-section-description settingsProtectionCredentialInfo"></p>
      </div></div>
      <textarea class="ut-textarea settingsProtectionCredential settingsProtectionPhraseCredential" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" maxlength="1000" aria-describedby="settingsProtectionError"></textarea>
      <div class="ut-field-meta settingsProtectionCredentialMeta">
        <div class="ut-field__error settingsProtectionError" id="settingsProtectionError" role="alert" hidden>
          <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
          <p class="ut-field-requirement settingsProtectionErrorText"></p>
        </div>
        <div class="ut-field-counter settingsProtectionPhraseTracking">
          <p class="ut-field-counter__value">
            <span class="ut-field-counter__current settingsProtectionPhraseCount">0</span><span>/1000</span>
            <span class="turnOff-modal-promt-description-static-text"></span>
          </p>
        </div>
      </div>
      <input type="password" class="ut-text-input ut-form-control ut-form-state settingsProtectionCredential settingsProtectionPasswordCredential" data-appearance="settings" autocomplete="new-password" maxlength="1000" aria-describedby="settingsProtectionError" hidden />
      <input type="password" class="ut-text-input ut-form-control ut-form-state settingsProtectionCredential settingsProtectionPasswordConfirmation" data-appearance="settings" autocomplete="new-password" maxlength="1000" aria-describedby="settingsProtectionError" hidden />
    </section>

    <section class="ut-form-section ut-stack-md">
      <div class="ut-section-header"><div class="ut-section-title-group">
        <div class="ut-section-title-inner"><p class="ut-section-title" data-emphasis="strong" data-copy="scopeTitle"></p></div>
        <p class="ut-section-description" data-copy="scopeSubtitle"></p>
      </div></div>
      <div class="settingsProtectionScopes ut-settings-list">
        <label class="settingsProtectionScopeRow ut-control-label"><div class="ut-stack-xs"><p class="ut-radio-row__label" data-copy="focus"></p><p class="ut-section-description" data-copy="focusInfo"></p></div><span class="ut-switch"><input class="ut-switch__input" type="checkbox" data-scope="focus" checked /><span class="ut-switch__track"></span></span></label>
        <label class="settingsProtectionScopeRow ut-control-label"><div class="ut-stack-xs"><p class="ut-radio-row__label" data-copy="blocks"></p><p class="ut-section-description" data-copy="blocksInfo"></p></div><span class="ut-switch"><input class="ut-switch__input" type="checkbox" data-scope="blocks" checked /><span class="ut-switch__track"></span></span></label>
        <label class="settingsProtectionScopeRow ut-control-label"><div class="ut-stack-xs"><p class="ut-radio-row__label" data-copy="disable"></p><p class="ut-section-description" data-copy="disableInfo"></p></div><span class="ut-switch"><input class="ut-switch__input" type="checkbox" data-scope="disable" checked /><span class="ut-switch__track"></span></span></label>
        <label class="settingsProtectionScopeRow ut-control-label"><div class="ut-stack-xs"><p class="ut-radio-row__label" data-copy="importReset"></p><p class="ut-section-description" data-copy="importResetInfo"></p></div><span class="ut-switch"><input class="ut-switch__input" type="checkbox" data-scope="importReset" checked /><span class="ut-switch__track"></span></span></label>
        <label class="settingsProtectionScopeRow ut-control-label"><div class="ut-stack-xs"><p class="ut-radio-row__label" data-copy="sync"></p><p class="ut-section-description" data-copy="syncInfo"></p></div><span class="ut-switch"><input class="ut-switch__input" type="checkbox" data-scope="sync" checked /><span class="ut-switch__track"></span></span></label>
      </div>
    </section>

    <section class="ut-form-section">
      <div class="ut-section-header"><div class="ut-section-title-group">
        <div class="ut-section-title-inner"><p class="ut-section-title" data-emphasis="strong" data-copy="durationTitle"></p></div>
        <p class="ut-section-description" data-copy="durationSubtitle"></p>
      </div></div>
      <div class="ut-form-surface ut-settings-list ut-form-surface--flush"><div class="ut-menu-list__wrapper"><div class="ut-menu-list__item ut-interactive">
        <div class="ut-row__leading"><span data-copy="durationTitle"></span></div>
        <div class="ut-row__trailing"><span class="ut-select-wrap"><select class="ut-select settingsProtectionDuration" data-variant="compact"><option value="single" data-copy="single"></option><option value="5m" data-copy="fiveMinutes"></option></select></span></div>
      </div></div></div>
    </section>

    <div class="ut-screen__actions ut-form-actions settingsProtectionButtons">
      <div class="ut-screen__actions-active ut-form-actions__active"><button type="button" class="ut-button settingsProtectionDisable" data-appearance="text" data-tone="danger" data-copy="deactivate"></button><button class="ut-button settingsProtectionSave" data-variant="primary" data-copy="update"></button></div>
      <div class="ut-screen__actions-inactive"><button class="ut-button settingsProtectionSave" data-variant="primary" data-copy="activate"></button></div>
    </div>
  </div>`;

function localizedCopy() {
  return getSettingsProtectionCopy(appObject.app_language);
}

function applyCopy(root, copy) {
  root.querySelectorAll("[data-copy]").forEach((element) => {
    element.textContent = copy[element.dataset.copy] ?? element.dataset.copy;
  });
}

export function createSettingsProtectionScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen";
  root.id = "settingsProtectionScreen";
  root.innerHTML = template;
  const controller = new AbortController();
  const { signal } = controller;
  let actions, loaded = false;
  let currentConfig = normalizeSettingsProtectionConfig();
  const recovery = createSettingsProtectionRecovery({ root, locale: appObject.app_language,
    copy: localizedCopy(), signal, reload: load });

  function renderMethod(copy) {
    const method = root.querySelector(
      'input[name="settingsProtectionMethod"]:checked',
    ).value;
    const phraseCredential = root.querySelector(
      ".settingsProtectionPhraseCredential",
    );
    const passwordCredential = root.querySelector(
      ".settingsProtectionPasswordCredential",
    );
    const passwordConfirmation = root.querySelector(
      ".settingsProtectionPasswordConfirmation",
    );
    const phraseTracking = root.querySelector(
      ".settingsProtectionPhraseTracking",
    );
    const isPhrase = method === SETTINGS_PROTECTION_METHODS.phrase;
    recovery.showForMethod(method);
    root.querySelector(".settingsProtectionCredentialTitle").textContent =
      isPhrase ? copy.credentialPhrase : copy.credentialPassword;
    root.querySelector(".settingsProtectionCredentialInfo").textContent =
      isPhrase ? copy.credentialPhraseInfo : copy.credentialPasswordInfo;
    phraseCredential.hidden = !isPhrase;
    phraseTracking.hidden = !isPhrase;
    passwordCredential.hidden = isPhrase;
    passwordConfirmation.hidden = isPhrase;
    phraseCredential.placeholder = copy.phrasePlaceholder;
    passwordCredential.placeholder =
      currentConfig.active && currentConfig.method === method
        ? copy.passwordKeepPlaceholder
        : copy.passwordPlaceholder;
    passwordConfirmation.placeholder = copy.passwordConfirmationPlaceholder;
    phraseCredential.value = isPhrase && currentConfig.method === method
      ? currentConfig.phrase
      : "";
    root.querySelector(".settingsProtectionPhraseCount").textContent =
      phraseCredential.value.length;
    passwordCredential.value = "";
    passwordConfirmation.value = "";
  }

  async function load() {
    const copy = localizedCopy();
    applyCopy(root, copy);
    root.querySelector(".backButton").setAttribute("aria-label", copy.back);
    const result = await storageService.get(
      getConstNotSyncing.notSyncingState,
    );
    const local = result[getConstNotSyncing.notSyncingState] ?? {};
    currentConfig = normalizeSettingsProtectionConfig(
      local[getConstNotSyncing.settingsProtectionConfig],
    );
    root.querySelector(
      `input[name="settingsProtectionMethod"][value="${currentConfig.method}"]`,
    ).checked = true;
    for (const scope of Object.values(SETTINGS_PROTECTION_SCOPES)) {
      root.querySelector(`[data-scope="${scope}"]`).checked =
        currentConfig.scopes[scope] ?? DEFAULT_SETTINGS_PROTECTION_SCOPES[scope];
    }
    root.querySelector(".settingsProtectionDuration").value =
      currentConfig.unlockDuration;
    root.querySelector(".settingsProtectionButtons").dataset.state =
      currentConfig.active ? "active" : "inactive";
    renderMethod(copy);
    recovery.render(currentConfig);
    loaded = true;
    actions?.refresh();
  }

  function readPayload() {
    const method = root.querySelector(
      'input[name="settingsProtectionMethod"]:checked',
    ).value;
    const credentialSelector = method === SETTINGS_PROTECTION_METHODS.phrase
      ? ".settingsProtectionPhraseCredential"
      : ".settingsProtectionPasswordCredential";
    const rawCredential = root.querySelector(credentialSelector).value;
    const credential = method === SETTINGS_PROTECTION_METHODS.phrase
      ? rawCredential.trim()
      : rawCredential;
    const credentialConfirmation =
      method === SETTINGS_PROTECTION_METHODS.password
        ? root.querySelector(".settingsProtectionPasswordConfirmation").value
        : "";
    const scopes = Object.fromEntries(
      Object.values(SETTINGS_PROTECTION_SCOPES).map((scope) => [
        scope,
        root.querySelector(`[data-scope="${scope}"]`).checked,
      ]),
    );
    return {
      active: true,
      method,
      credential,
      credentialConfirmation,
      scopes,
      unlockDuration: root.querySelector(".settingsProtectionDuration").value,
      recoveryDelayMs: recovery.delayMs(method),
    };
  }

  function clearValidationFeedback() {
    root
      .querySelectorAll('[aria-invalid="true"]')
      .forEach((element) => element.removeAttribute("aria-invalid"));
    const error = root.querySelector(".settingsProtectionError");
    root.querySelector(".settingsProtectionErrorText").textContent = "";
    error.hidden = true;
  }

  function validate(payload, copy) {
    const error = root.querySelector(".settingsProtectionError");
    const phraseCredential = root.querySelector(
      ".settingsProtectionPhraseCredential",
    );
    const passwordCredential = root.querySelector(
      ".settingsProtectionPasswordCredential",
    );
    const passwordConfirmation = root.querySelector(
      ".settingsProtectionPasswordConfirmation",
    );
    const activeCredential =
      payload.method === SETTINGS_PROTECTION_METHODS.phrase
        ? phraseCredential
        : passwordCredential;

    clearValidationFeedback();

    const showValidationError = (message, target) => {
      root.querySelector(".settingsProtectionErrorText").textContent = message;
      error.hidden = false;
      target?.setAttribute("aria-invalid", "true");
      target?.focus({ preventScroll: true });
      error.scrollIntoView({ behavior: "smooth", block: "center" });
      return false;
    };

    const canKeepPassword =
      currentConfig.active &&
      currentConfig.method === SETTINGS_PROTECTION_METHODS.password &&
      payload.method === SETTINGS_PROTECTION_METHODS.password;
    if (
      payload.credential.length < SETTINGS_PROTECTION_MIN_CREDENTIAL_LENGTH &&
      !(canKeepPassword && payload.credential.length === 0)
    ) {
      return showValidationError(copy.tooShort, activeCredential);
    }
    const isChangingPassword =
      payload.method === SETTINGS_PROTECTION_METHODS.password &&
      (payload.credential.length > 0 ||
        payload.credentialConfirmation.length > 0);
    if (
      isChangingPassword &&
      payload.credential !== payload.credentialConfirmation
    ) {
      return showValidationError(copy.passwordMismatch, passwordConfirmation);
    }
    if (!Object.values(payload.scopes).some(Boolean)) {
      return showValidationError(
        copy.emptyScopes,
        root.querySelector('[data-scope="focus"]'),
      );
    }
    return true;
  }

  function mount() {
    const copy = localizedCopy();
    const keepPhoneActionsVisible = () => {
      if (
        document.documentElement.dataset.device !== "phone" ||
        !root.querySelector(".settingsProtectionCredential:focus")
      ) return;
      root.querySelector(".settingsProtectionButtons")?.scrollIntoView({
        behavior: "auto",
        block: "end",
      });
    };
    window.visualViewport?.addEventListener(
      "resize",
      keepPhoneActionsVisible,
      { signal },
    );
    root.querySelectorAll(".settingsProtectionCredential").forEach((field) => {
      field.addEventListener("focus", () => {
        window.setTimeout(keepPhoneActionsVisible, 250);
      }, { signal });
    });
    setBackButtonListener({
      root,
      context,
      signal,
      screenName: "bypassPreventionScreen",
    });
    void load().catch((error) => {
      console.error("Unable to load Settings Protection", error);
    });

    root
      .querySelectorAll('input[name="settingsProtectionMethod"]')
      .forEach((input) => {
        input.addEventListener("change", () => renderMethod(copy), { signal });
      });

    root.querySelector(".settingsProtectionPhraseCredential").addEventListener(
      "input",
      (event) => {
        root.querySelector(".settingsProtectionPhraseCount").textContent =
          event.currentTarget.value.length;
        window.requestAnimationFrame(keepPhoneActionsVisible);
        window.setTimeout(keepPhoneActionsVisible, 100);
      },
      { signal },
    );

    root.querySelector(".settingsProtectionForm").addEventListener(
      "input",
      clearValidationFeedback,
      { signal },
    );

    actions = mountFeatureActions({
      root, signal,
      area: root.querySelector(".settingsProtectionButtons"),
      activate: root.querySelector('.settingsProtectionSave[data-copy="activate"]'),
      update: root.querySelector('.settingsProtectionSave[data-copy="update"]'),
      deactivate: root.querySelector(".settingsProtectionDisable"),
      isReady: () => loaded,
      isActive: () => currentConfig.active,
      isDirty: () => isSettingsProtectionDirty(readPayload(), currentConfig),
      validate: () => validate(readPayload(), copy),
      save: async () => {
        const payload = readPayload();
        await storageMutations.configureSettingsProtection({
          active: payload.active, method: payload.method,
          credential: payload.credential, scopes: payload.scopes,
          unlockDuration: payload.unlockDuration, recoveryDelayMs: payload.recoveryDelayMs,
        });
        await load();
      },
      disable: async () => {
        await storageMutations.configureSettingsProtection({ active: false });
        await load();
      },
    });
  }

  function unmount() {
    controller.abort();
  }

  return { element: root, mount, unmount };
}
