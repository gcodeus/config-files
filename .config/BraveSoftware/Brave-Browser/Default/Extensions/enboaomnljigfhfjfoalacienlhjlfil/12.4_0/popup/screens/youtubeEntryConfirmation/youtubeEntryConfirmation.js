/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { configureButton, runButtonAction } from "../../../shared/ui/button.js";

import { getConst } from "../../../shared/constants/storageKeys.js";
import { htmlTemplates } from "../../constants/html-templates.js";
import { entryConfirmationDataEnum } from "../../../shared/constants/enums.js";
import {
  MAX_ENTRY_CONFIRMATION_COUNTDOWN,
  MAX_LENGTH_LOCKED_PROMT,
  MIN_LENGTH_LOCKED_PROMT,
} from "../../constants/general-constants.js";

import {
  getEntryConfirmationFallback,
  getYoutubeEntryAttentionFallback,
  setBackButtonListener,
} from "../../scripts/extensionHelpers.js";
import { normalizePromt } from "../../scripts/domainHelpers.js";
import { createUiActionHandler } from "../../application/uiAction.js";

import { storageMutations } from "../../core/storageContext.js";
import { createConfirmationModal } from "../../../shared/ui/confirmationModal.js";
import { isEntryConfirmationDirty } from "../../application/entryConfirmationState.js";
import { getSettingsProtectionConfirmationCopy } from "../../services/settingsProtectionConfirmationCopy.js";
import { appObject } from "../../scripts/appVars.js";
import { mountTextarea } from "../../../shared/ui/textarea.js";
import { createDependentSettingsGroup } from "../../../shared/ui/dependentSettingsGroup.js";
import { mountDependentSection } from "../../../shared/ui/dependentSection.js";
import { getLocalizedText, getNamesObjectFromScreenTraslation } from "../../scripts/screenTranslation.js";
import { mountNumberFields } from "../../../shared/ui/numberField.js";
import { formValidationService } from "../../services/formValidationService.js";
import {
  selectExtensionUiState,
  selectYoutubePageState,
  subscribeToPopupState,
} from "../../state/popupStateSelectors.js";
import { POPUP_STATE_DOMAINS } from "../../state/popupStateStoreCore.js";
import { runPopupStateMutation } from "../../state/popupStateActions.js";

async function saveEntryConfirmationSettings({ root }) {
  const settings = {
    [entryConfirmationDataEnum.promtActive]: root.querySelector("#entryConfirmationPromtToggle").checked,
    // A hidden draft is data, not a request to replace it with default copy.
    [entryConfirmationDataEnum.confirmActionPromt]: normalizePromt(root.querySelector("#confirmActionPromt textarea").value),
  };

  const attentionTextarea = root.querySelector("#attentionPromt textarea");
  const normalizedAttentionPromt = normalizePromt(attentionTextarea?.value);
  if (
    attentionTextarea &&
    normalizedAttentionPromt.length >= MIN_LENGTH_LOCKED_PROMT
  ) {
    settings[entryConfirmationDataEnum.attentionPromt] =
      normalizedAttentionPromt;
  }

  root.querySelectorAll(".ut-form-section").forEach((section) => {
    const numberInput = section.querySelector('input[type="number"]');
    const checkedRadio = section.querySelector('input[type="radio"]:checked');

    if (numberInput) {
      settings[section.id] = Number(numberInput.value);
    } else if (checkedRadio) {
      settings[section.id] = checkedRadio.value;
    }
  });

  const currentSettings =
    selectYoutubePageState()[getConst.entryConfirmationData] ?? {};
  await runPopupStateMutation({
    patches: [
      {
        domain: POPUP_STATE_DOMAINS.youtubePage,
        key: getConst.entryConfirmationData,
        value: { ...currentSettings, ...settings },
      },
      {
        domain: POPUP_STATE_DOMAINS.extensionUi,
        key: getConst.entryConfirmationToggleFeature,
        value: true,
      },
    ],
    mutation: () =>
      storageMutations.configureEntryConfirmation({
        settings,
        enabled: true,
      }),
  });
}

function syncEntryConfirmationActivity(root) {
  root.querySelector("#entryConfirmation-bottomButtons").dataset.state =
    selectExtensionUiState()[getConst.entryConfirmationToggleFeature]
      ? "active"
      : "inactive";
}

function setEntryConfirmationStateToUi(root) {
  const youtubePageState = selectYoutubePageState();
  const extensionUiState = selectExtensionUiState();
  const data = youtubePageState[getConst.entryConfirmationData] ?? {};

  const isEntryConfirmationActive =
    extensionUiState[getConst.entryConfirmationToggleFeature] ?? false;
  root.querySelector("#entryConfirmation-bottomButtons").dataset.state =
    isEntryConfirmationActive ? "active" : "inactive";

  const countDownTime = data[entryConfirmationDataEnum.countDownTime] ?? 3;
  const promtActive = data[entryConfirmationDataEnum.promtActive] ?? false;
  const preferLoader = data[entryConfirmationDataEnum.preferLoader] ?? "hidden";
  root.querySelector("#entryConfirmationPromtToggle").checked = promtActive;
  const dependent = root.querySelector("#confirmActionPromt");
  dependent.dataset.state = promtActive ? "active" : "inactive";
  dependent.hidden = !promtActive;
  root.querySelector("#confirmActionPromt textarea").value =
    data[entryConfirmationDataEnum.confirmActionPromt] ?? getEntryConfirmationFallback();
  root.querySelector("#attentionPromt textarea").value =
    data[entryConfirmationDataEnum.attentionPromt] ?? getYoutubeEntryAttentionFallback();

  root.querySelector("#countDownTime input[type='number']").value =
    countDownTime;
  const matchingRadio = root.querySelector(
    `input[name="countdownType"][value="${preferLoader}"]`,
  );
  if (matchingRadio) matchingRadio.checked = true;
}

function getUiValues(root) {
  const checkedRadio = root.querySelector(
    'input[name="countdownType"]:checked',
  );
  const confirmTextArea = root.querySelector("#confirmActionPromt textarea");
  const attentionTextArea = root.querySelector("#attentionPromt textarea");
  return {
    confirmActionPromt: normalizePromt(confirmTextArea.value),
    attentionPromt: normalizePromt(attentionTextArea.value),
    countDownTime: Number(
      root.querySelector("#countDownTime input[type='number']").value,
    ),
    preferLoader: checkedRadio ? checkedRadio.value : "hidden",
    promtActive: root.querySelector("#entryConfirmationPromtToggle").checked,
  };
}

function isFormValid(root) {
  const confirmTextArea = root.querySelector("#confirmActionPromt textarea");
  const attentionTextarea = root.querySelector("#attentionPromt textarea");
  const promtActive = root.querySelector(
    "#entryConfirmationPromtToggle",
  ).checked;
  return (
    normalizePromt(attentionTextarea.value).length >= MIN_LENGTH_LOCKED_PROMT &&
    (!promtActive || normalizePromt(confirmTextArea.value).length >= MIN_LENGTH_LOCKED_PROMT) &&
    formValidationService.isNumberInputsValid([
      {
        element: root.querySelector("#countDownTime input[type='number']"),
        min: 0,
        max: MAX_ENTRY_CONFIRMATION_COUNTDOWN,
      },
    ])
  );
}

function checkForChanges({ root, pending = false }) {
  const persisted = selectYoutubePageState()[getConst.entryConfirmationData] ?? {};
  const defaults = {
    attentionPromt: getYoutubeEntryAttentionFallback(),
    confirmActionPromt: getEntryConfirmationFallback(),
  };
  root.querySelector("#entryConfirmationUpdateButton").disabled =
    pending || !isEntryConfirmationDirty(getUiValues(root), persisted, defaults);
}

async function deactivateEntryConfirmation() {
  // An empty settings patch retains persisted configuration and excludes the form draft.
  await runPopupStateMutation({
    patches: [{ domain: POPUP_STATE_DOMAINS.extensionUi,
      key: getConst.entryConfirmationToggleFeature, value: false }],
    mutation: () => storageMutations.configureEntryConfirmation({ settings: {}, enabled: false }),
  });
}

export function createEntryConfirmationScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen";
  root.dataset.layout = "form";
  root.id = "youtubeEntryConfirmationScreen";
  root.innerHTML = htmlTemplates.youtubeEntryConfirmationScreen;
  setEntryConfirmationStateToUi(root);

  const entryConfirmationScreenController = new AbortController();
  const { signal } = entryConfirmationScreenController;

  const confirmation = createConfirmationModal(root, signal);
  let pending = false;
  function refreshActions() {
    if (signal.aborted) return;
    // Optimistic store patches must not replace the action slot before the request finishes.
    if (!pending) syncEntryConfirmationActivity(root);
    checkForChanges({ root, pending });
    root.querySelector("#entryConfirmationSetButton").disabled = pending;
    root.querySelector("#entryConfirmationDestructButton").disabled = pending;
  }
  async function runAction(button, action) {
    if (pending || signal.aborted) return;
    pending = true;
    const operation = runButtonAction(button, action);
    refreshActions();
    try { return await operation; }
    finally {
      pending = false;
      refreshActions();
    }
  }

  function mount() {
    for (const id of ["entryConfirmationUpdateButton", "entryConfirmationSetButton"]) {
      configureButton(root.querySelector(`#${id}`), {variant: "primary", size: "large", fullWidth: true});
    }
    const deactivateButton = root.querySelector("#entryConfirmationDestructButton");
    configureButton(deactivateButton, {variant: "text"});
    deactivateButton.classList.add("ut-inline-action");
    deactivateButton.removeAttribute("data-appearance");
    deactivateButton.removeAttribute("data-tone");
    subscribeToPopupState(refreshActions, { signal });
    const promtToggle = root.querySelector("#entryConfirmationPromtToggle");
    const master = promtToggle.closest(".ut-toggle-row");
    const dependent = root.querySelector("#confirmActionPromt");
    const anchor = document.createComment("confirmation prompt group");
    master.before(anchor);
    const group = createDependentSettingsGroup({ master, dependents: [dependent], showDependents: promtToggle.checked });
    anchor.replaceWith(group.element);
    const textFields = new Map();
    for (const id of ["attentionPromt", "confirmActionPromt"]) {
      textFields.set(id, mountTextarea(root.querySelector(`#${id} .ut-textarea-field`), {
        signal,
        maxLength: MAX_LENGTH_LOCKED_PROMT,
        validate: (value) => normalizePromt(value).length >= MIN_LENGTH_LOCKED_PROMT
          ? "" : getLocalizedText(getNamesObjectFromScreenTraslation(".ut-field-requirement").text),
        onChange: refreshActions,
      }));
    }
    mountDependentSection(root.querySelector("#confirmActionPromt"), {
      control: promtToggle, signal,
      onChange: (visible) => {
        group.setShowDependents(visible);
        const field = textFields.get("confirmActionPromt");
        if (visible) field.refresh();
        else field.clearError();
        refreshActions();
      },
    });
    function validateTextFields() {
      const active = [textFields.get("attentionPromt")];
      if (promtToggle.checked) active.push(textFields.get("confirmActionPromt"));
      const invalid = active.filter(field => !field.validate());
      if (invalid.length) {
        invalid[0].input.scrollIntoView({ block: "nearest" });
        invalid[0].input.focus({ preventScroll: true });
      }
      return invalid.length === 0;
    }
    setBackButtonListener({ root, context, signal, screenName: "sessionFeaturesScreen" });

    root.querySelectorAll(".ut-radio-row").forEach((item) => {
      item.addEventListener(
        "click",
        (e) => {
          if (e.target.closest(".ut-screen-info")) {
            e.preventDefault();
          }
        },
        { capture: true, signal },
      );
    });

    formValidationService.setNumberInputListeners({
      inputs: [
        {
          element: root.querySelector("#countDownTime input[type='number']"),
          min: 0,
          max: MAX_ENTRY_CONFIRMATION_COUNTDOWN,
        },
      ],
      signal,
      onChange: refreshActions,
    });

    mountNumberFields(root, { signal, onChange: refreshActions });
    root.querySelector("#countDownTime input").addEventListener("input", refreshActions, { signal });

    formValidationService.setRadioChangeListeners({
      radios: [...root.querySelectorAll('input[name="countdownType"]')],
      signal,
      onChange: refreshActions,
    });

    for (const id of ["entryConfirmationUpdateButton", "entryConfirmationSetButton"]) {
      const button = root.querySelector(`#${id}`);
      button.addEventListener("click", createUiActionHandler(async () => {
        if (pending || button.disabled || !validateTextFields() || !isFormValid(root)) return;
        await runAction(button, () => saveEntryConfirmationSettings({ root }));
      }, { label: "Unable to save YouTube entry confirmation" }), { signal });
    }

    const deactivate = root.querySelector("#entryConfirmationDestructButton");
    deactivate.addEventListener("click", createUiActionHandler(async () => {
      if (pending) return;
      const text = selector => getLocalizedText(getNamesObjectFromScreenTraslation(selector).text);
      const accepted = await confirmation({
        trigger: deactivate, id: "entryDeactivationDialog",
        title: text(".entry-deactivation-title"),
        description: text(".entry-deactivation-description"),
        cancelLabel: getSettingsProtectionConfirmationCopy(appObject.app_language).cancel,
        confirmLabel: deactivate.textContent.trim(),
        onConfirm: () => runAction(deactivate, deactivateEntryConfirmation),
      });
      if (accepted && !signal.aborted) {
        refreshActions();
        root.querySelector("#entryConfirmationSetButton").focus({ preventScroll: true });
      }
    }, { label: "Unable to disable YouTube entry confirmation" }), { signal });
    refreshActions();
  }

  function unmount() {
    entryConfirmationScreenController.abort();
  }

  return {
    element: root,
    mount,
    unmount,
  };
}
