/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { mountFeatureActions } from "../../application/featureActions.js";
import { sameConfiguration, effectiveOpeningTimerConfig } from "../../application/featureConfigurationState.js";
import { getConst } from "../../../shared/constants/storageKeys.js";
import { htmlTemplates } from "../../constants/html-templates.js";
import { extensionEntryConfirmationDataEnum } from "../../../shared/constants/enums.js";
import {
  MAX_ENTRY_CONFIRMATION_COUNTDOWN,
  MAX_LENGTH_LOCKED_PROMT,
  MIN_LENGTH_LOCKED_PROMT,
} from "../../constants/general-constants.js";

import {
  checkPromtDecorator,
  getExtensionEntryAttentionFallback,
  setBackButtonListener,
} from "../../scripts/extensionHelpers.js";
import { normalizePromt } from "../../scripts/domainHelpers.js";

import { storageMutations } from "../../core/storageContext.js";
import { textAreaService } from "../../services/textAreaService.js";
import { formValidationService } from "../../services/formValidationService.js";
import {
  selectExtensionUiState,
} from "../../state/popupStateSelectors.js";
import { POPUP_STATE_DOMAINS } from "../../state/popupStateStoreCore.js";
import { runPopupStateMutation } from "../../state/popupStateActions.js";

async function saveExtensionEntrySettings({ root, isSave }) {
  const settings = {
    [extensionEntryConfirmationDataEnum.attentionPromt]:
      getExtensionEntryAttentionFallback(),
  };

  const attentionTextarea = root.querySelector("#attentionPromt textarea");
  const normalizedAttentionPromt = normalizePromt(attentionTextarea?.value);
  if (
    attentionTextarea &&
    normalizedAttentionPromt.length >= MIN_LENGTH_LOCKED_PROMT
  ) {
    settings[extensionEntryConfirmationDataEnum.attentionPromt] =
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
    selectExtensionUiState()[getConst.extensionEntryConfirmationData] ?? {};
  await runPopupStateMutation({
    patches: [
      {
        domain: POPUP_STATE_DOMAINS.extensionUi,
        key: getConst.extensionEntryConfirmationData,
        value: { ...currentSettings, ...settings },
      },
      {
        domain: POPUP_STATE_DOMAINS.extensionUi,
        key: getConst.extensionEntryConfirmationToggleFeature,
        value: isSave,
      },
    ],
    mutation: () =>
      storageMutations.configureExtensionEntry({
        settings,
        enabled: isSave,
      }),
  });
}

function setExtensionEntryStateToUi(root) {
  const extensionUiState = selectExtensionUiState();
  const data = extensionUiState[getConst.extensionEntryConfirmationData] ?? {};

  const isActive =
    extensionUiState[getConst.extensionEntryConfirmationToggleFeature] ?? false;

  root.querySelector("#extensionEntry-bottomButtons").dataset.state =
    isActive ? "active" : "inactive";

  const countDownTime =
    data[extensionEntryConfirmationDataEnum.countDownTime] ?? 3;
  const attentionPromt =
    data[extensionEntryConfirmationDataEnum.attentionPromt] ?? "";
  const preferLoader =
    data[extensionEntryConfirmationDataEnum.preferLoader] ?? "hidden";

  const attentionTextArea = root.querySelector("#attentionPromt textarea");

  if (attentionPromt) {
    attentionTextArea.value = attentionPromt;
    root.querySelector(
      "#attentionPromt .ut-field-meta .ut-field-counter__current",
    ).textContent = attentionPromt.length;
  } else {
    const fallback = getExtensionEntryAttentionFallback();
    attentionTextArea.value = fallback;
    root.querySelector(
      "#attentionPromt .ut-field-meta .ut-field-counter__current",
    ).textContent = fallback.length;
  }

  root.querySelector("#countDownTime input[type='number']").value =
    countDownTime;

  const matchingRadio = root.querySelector(
    `input[name="extensionEntryCountdownType"][value="${preferLoader}"]`,
  );
  if (matchingRadio) matchingRadio.checked = true;
}

function getUiValues(root) {
  const checkedRadio = root.querySelector(
    'input[name="extensionEntryCountdownType"]:checked',
  );
  const attentionTextArea = root.querySelector("#attentionPromt textarea");
  return {
    attentionPromt: normalizePromt(attentionTextArea.value),
    countDownTime: Number(
      root.querySelector("#countDownTime input[type='number']").value,
    ),
    preferLoader: checkedRadio ? checkedRadio.value : "hidden",
  };
}

function isFormValid(root) {
  const attentionTextarea = root.querySelector("#attentionPromt textarea");
  return (
    formValidationService.isTextAreaValid({
      element: attentionTextarea,
      minLength: MIN_LENGTH_LOCKED_PROMT,
    }) &&
    formValidationService.isNumberInputsValid([
      {
        element: root.querySelector("#countDownTime input[type='number']"),
        min: 0,
        max: MAX_ENTRY_CONFIRMATION_COUNTDOWN,
      },
    ])
  );
}

async function disableFeature() {
  await runPopupStateMutation({
    patches: [{
      domain: POPUP_STATE_DOMAINS.extensionUi,
      key: getConst.extensionEntryConfirmationToggleFeature,
      value: false,
    }],
    mutation: () => storageMutations.configureExtensionEntry({ settings: {}, enabled: false }),
  });
}

export function createOpeningTimerScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen";
  root.dataset.layout = "form";
  root.id = "openingTimerScreen";
  root.innerHTML = htmlTemplates.openingTimerScreen;
  setExtensionEntryStateToUi(root);

  const openingTimerScreenController = new AbortController();
  const { signal } = openingTimerScreenController;

  let actions;

  function mount() {
    const attentionTextArea = root.querySelector("#attentionPromt textarea");
    const attentionDynamicSymbolCount = root.querySelector(
      "#attentionPromt .ut-field-counter__current",
    );
    const attentionErrorElement = root.querySelector(
      "#attentionPromt .ut-field__error",
    );

    const setButton = root.querySelector(
      "#extensionEntry-bottomButtons #extensionEntrySetButton",
    );
    const updateButton = root.querySelector(
      "#extensionEntry-bottomButtons #extensionEntryUpdateButton",
    );

    root.querySelector("#extensionEntryUpdateButton").disabled = true;

    setBackButtonListener({
      root,
      context,
      signal,
      screenName: "bypassPreventionScreen",
    });

    attentionTextArea.addEventListener(
      "input",
      () => {
        const textPromt = normalizePromt(attentionTextArea.value);
        if (textPromt.length > MAX_LENGTH_LOCKED_PROMT) {
          attentionTextArea.value = textPromt.slice(0, MAX_LENGTH_LOCKED_PROMT);
        }

        attentionDynamicSymbolCount.textContent = textPromt.length;

        textAreaService.showLockedExtensionPromtError({
          errorElement: attentionErrorElement,
          text: textPromt,
          display: "flex",
          dynamicCount: attentionDynamicSymbolCount,
          button: root
            .querySelector("#extensionEntry-bottomButtons")
            .dataset.state === "active"
            ? updateButton
            : setButton,
        });

        actions.refresh();
      },
      { signal },
    );

    root.querySelectorAll(".ut-radio-row").forEach((item) => {
      item.addEventListener(
        "click",
        (e) => {
          if (e.target.closest(".ut-radio-row__meta, .ut-screen-info")) {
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
      onChange: () => actions.refresh(),
    });

    formValidationService.setRadioChangeListeners({
      radios: [
        ...root.querySelectorAll('input[name="extensionEntryCountdownType"]'),
      ],
      signal,
      onChange: () => actions.refresh(),
    });

    actions = mountFeatureActions({
      root, signal,
      area: root.querySelector("#extensionEntry-bottomButtons"),
      activate: setButton, update: updateButton,
      deactivate: root.querySelector("#extensionEntryDestructButton"),
      isActive: () => Boolean(selectExtensionUiState()[getConst.extensionEntryConfirmationToggleFeature]),
      isDirty: () => !sameConfiguration(
        effectiveOpeningTimerConfig(getUiValues(root)),
        effectiveOpeningTimerConfig(selectExtensionUiState()[getConst.extensionEntryConfirmationData], getExtensionEntryAttentionFallback()),
      ),
      canSave: () => isFormValid(root),
      validate: () => {
        checkPromtDecorator({
          textArea: attentionTextArea, errorElement: attentionErrorElement,
          dynamicCount: attentionDynamicSymbolCount, button: setButton,
        });
        return isFormValid(root);
      },
      save: () => saveExtensionEntrySettings({ root, isSave: true }),
      disable: disableFeature,
    });
  }

  function unmount() {
    openingTimerScreenController.abort();
  }

  return {
    element: root,
    mount,
    unmount,
  };
}
