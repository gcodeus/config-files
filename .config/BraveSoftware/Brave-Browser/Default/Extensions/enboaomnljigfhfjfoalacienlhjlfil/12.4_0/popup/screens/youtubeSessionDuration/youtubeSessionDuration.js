/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { mountFeatureActions } from "../../application/featureActions.js";
import { sameConfiguration, effectiveSessionDurationConfig } from "../../application/featureConfigurationState.js";
import {
  MAX_LENGTH_LOCKED_PROMT,
  MIN_LENGTH_LOCKED_PROMT,
  MAX_SESSION_DURATION,
  MAX_SESSION_TIMEOUT_DURATION,
} from "../../constants/general-constants.js";
import { htmlTemplates } from "../../constants/html-templates.js";
import { getConst } from "../../../shared/constants/storageKeys.js";
import { sessionDurationDataEnum } from "../../../shared/constants/enums.js";

import {
  checkPromtDecorator,
  getEntryConfirmationFallback,
  setBackButtonListener,
  setQuestionMarkListener,
} from "../../scripts/extensionHelpers.js";

import { normalizePromt } from "../../scripts/domainHelpers.js";
import { storageMutations } from "../../core/storageContext.js";
import { textAreaService } from "../../services/textAreaService.js";
import { formValidationService } from "../../services/formValidationService.js";
import {
  selectExtensionUiState,
  selectYoutubePageState,
} from "../../state/popupStateSelectors.js";
import { POPUP_STATE_DOMAINS } from "../../state/popupStateStoreCore.js";
import { runPopupStateMutation } from "../../state/popupStateActions.js";

async function saveSessionDurationSettings({ root, isSave }) {
  const settings = {};

  const textarea = root.querySelector("#skipCooldownPromt textarea");
  const normalizedPromt = normalizePromt(textarea?.value);
  if (textarea && normalizedPromt.length >= MIN_LENGTH_LOCKED_PROMT) {
    settings[sessionDurationDataEnum.skipCooldownPromt] = normalizedPromt;
  }

  root.querySelectorAll(".ut-form-section").forEach((section) => {
    const numberInput = section.querySelector('input[type="number"]');
    if (numberInput) {
      settings[section.id] = Number(numberInput.value);
    }
  });

  const currentSettings =
    selectYoutubePageState()[getConst.sessionDurationData] ?? {};
  await runPopupStateMutation({
    patches: [
      {
        domain: POPUP_STATE_DOMAINS.youtubePage,
        key: getConst.sessionDurationData,
        value: { ...currentSettings, ...settings },
      },
      {
        domain: POPUP_STATE_DOMAINS.extensionUi,
        key: getConst.sessionDurationToggleFeature,
        value: isSave,
      },
    ],
    mutation: () =>
      storageMutations.configureSessionDuration({
        settings,
        enabled: isSave,
      }),
  });
}

function setSessionDurationStateToUi(root) {
  const youtubePageState = selectYoutubePageState();
  const extensionUiState = selectExtensionUiState();
  const data = youtubePageState[getConst.sessionDurationData] ?? {};
  const isActive =
    extensionUiState[getConst.sessionDurationToggleFeature] ?? false;

  root.querySelector("#sessionDuration-bottomButtons").dataset.state =
    isActive ? "active" : "inactive";

  const skipCooldownPromt =
    data[sessionDurationDataEnum.skipCooldownPromt] ?? "";
  const defaultSessionDuration =
    data[sessionDurationDataEnum.defaultSessionDuration] ?? 20;
  const defaultCooldownDuration =
    data[sessionDurationDataEnum.defaultCooldownDuration] ?? 5;
  const defaultSessionTimeout =
    data[sessionDurationDataEnum.defaultSessionTimeout] ?? 15;

  const textArea = root.querySelector("#skipCooldownPromt textarea");

  if (skipCooldownPromt) {
    textArea.value = skipCooldownPromt;
    root.querySelector(
      "#skipCooldownPromt .ut-field-meta .ut-field-counter__current",
    ).textContent = skipCooldownPromt.length;
  } else {
    const fallback = getEntryConfirmationFallback();
    textArea.value = fallback;
    root.querySelector(
      "#skipCooldownPromt .ut-field-meta .ut-field-counter__current",
    ).textContent = fallback.length;
  }

  root.querySelector("#defaultSessionDuration input[type='number']").value =
    defaultSessionDuration;

  root.querySelector("#defaultCooldownDuration input[type='number']").value =
    defaultCooldownDuration;

  root.querySelector("#defaultSessionTimeout input[type='number']").value =
    defaultSessionTimeout;
}

function getUiValues(root) {
  const textArea = root.querySelector("#skipCooldownPromt textarea");
  return {
    skipCooldownPromt: normalizePromt(textArea.value),
    defaultSessionDuration: Number(
      root.querySelector("#defaultSessionDuration input[type='number']").value,
    ),
    defaultCooldownDuration: Number(
      root.querySelector("#defaultCooldownDuration input[type='number']").value,
    ),
    defaultSessionTimeout: Number(
      root.querySelector("#defaultSessionTimeout input[type='number']").value,
    ),
  };
}

function isFormValid(root) {
  const textarea = root.querySelector("#skipCooldownPromt textarea");
  return (
    formValidationService.isTextAreaValid({
      element: textarea,
      minLength: MIN_LENGTH_LOCKED_PROMT,
    }) &&
    formValidationService.isNumberInputsValid([
      {
        element: root.querySelector(
          "#defaultSessionDuration input[type='number']",
        ),
        min: 0,
        max: MAX_SESSION_DURATION,
      },
      {
        element: root.querySelector(
          "#defaultCooldownDuration input[type='number']",
        ),
        min: 0,
        max: MAX_SESSION_DURATION,
      },
      {
        element: root.querySelector(
          "#defaultSessionTimeout input[type='number']",
        ),
        min: 1,
        max: MAX_SESSION_TIMEOUT_DURATION,
      },
    ])
  );
}

async function disableFeature() {
  await runPopupStateMutation({
    patches: [{
      domain: POPUP_STATE_DOMAINS.extensionUi,
      key: getConst.sessionDurationToggleFeature,
      value: false,
    }],
    mutation: () => storageMutations.configureSessionDuration({ settings: {}, enabled: false }),
  });
}

export function createYouyubeSessionDurationScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen";
  root.dataset.layout = "form";

  root.id = "youtubeSessionDurationScreen";
  root.innerHTML = htmlTemplates.youtubeSessionDurationScreen;
  setSessionDurationStateToUi(root);

  const youtubeSessionDurationScreenController = new AbortController();
  const { signal } = youtubeSessionDurationScreenController;

  let actions;

  function mount() {
    const textArea = root.querySelector("#skipCooldownPromt textarea");
    const textAreaDynamicSymbolCount = root.querySelector(
      "#skipCooldownPromt .ut-field-counter__current",
    );

    const errorElement = root.querySelector(
      "#skipCooldownPromt .ut-field__error",
    );

    const setButton = root.querySelector(
      "#sessionDuration-bottomButtons #sessionDurationSetButton",
    );
    const updateButton = root.querySelector(
      "#sessionDuration-bottomButtons #sessionDurationUpdateButton",
    );

    root.querySelector("#sessionDurationUpdateButton").disabled = true;

    setBackButtonListener({
      root,
      context,
      signal,
      screenName: "sessionFeaturesScreen",
    });
    setQuestionMarkListener({ root, signal });

    textArea.addEventListener(
      "input",
      () => {
        const textPromt = normalizePromt(textArea.value);
        if (textPromt.length > MAX_LENGTH_LOCKED_PROMT) {
          textArea.value = textPromt.slice(0, MAX_LENGTH_LOCKED_PROMT);
        }

        textAreaDynamicSymbolCount.textContent = textPromt.length;

        textAreaService.showLockedExtensionPromtError({
          errorElement,
          text: textPromt,
          display: "flex",
          dynamicCount: textAreaDynamicSymbolCount,
          button: root
            .querySelector("#sessionDuration-bottomButtons")
            .dataset.state === "active"
            ? updateButton
            : setButton,
        });

        actions.refresh();
      },
      { signal },
    );

    formValidationService.setNumberInputListeners({
      inputs: [
        {
          element: root.querySelector(
            "#defaultSessionDuration input[type='number']",
          ),
          min: 0,
          max: MAX_SESSION_DURATION,
        },
        {
          element: root.querySelector(
            "#defaultCooldownDuration input[type='number']",
          ),
          min: 0,
          max: MAX_SESSION_DURATION,
        },
        {
          element: root.querySelector(
            "#defaultSessionTimeout input[type='number']",
          ),
          min: 1,
          max: MAX_SESSION_TIMEOUT_DURATION,
        },
      ],
      signal,
      onChange: () => actions.refresh(),
    });

    actions = mountFeatureActions({
      root, signal,
      area: root.querySelector("#sessionDuration-bottomButtons"),
      activate: setButton, update: updateButton,
      deactivate: root.querySelector("#sessionDurationDestructButton"),
      isActive: () => Boolean(selectExtensionUiState()[getConst.sessionDurationToggleFeature]),
      isDirty: () => !sameConfiguration(
        effectiveSessionDurationConfig(getUiValues(root)),
        effectiveSessionDurationConfig(selectYoutubePageState()[getConst.sessionDurationData], getEntryConfirmationFallback()),
      ),
      canSave: () => isFormValid(root),
      validate: () => {
        checkPromtDecorator({
          textArea: textArea, errorElement: errorElement,
          dynamicCount: textAreaDynamicSymbolCount, button: setButton,
        });
        return isFormValid(root);
      },
      save: () => saveSessionDurationSettings({ root, isSave: true }),
      disable: disableFeature,
    });
  }

  function unmount() {
    youtubeSessionDurationScreenController.abort();
  }

  return {
    element: root,
    mount,
    unmount,
  };
}
