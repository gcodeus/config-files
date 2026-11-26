/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getTemporaryBlockCopy } from "../../application/temporaryBlockCopy.js";
import { mountFeatureActions } from "../../application/featureActions.js";
import { htmlTemplates } from "../../constants/html-templates.js";
import "../../../shared/sessions/sessionV2Messages.js";

import {
  collectTemporaryDataToStorage,
  initializeTemporaryBlockDurationPicker,
  readTemporaryBlockCustomDuration,
  renderTemporaryBlockDurationSelection,
  setTemporaryBlockingState,
} from "../../application/temporaryBlockFlow.js";
import { setBackButtonListener } from "../../scripts/extensionHelpers.js";
import { browser } from "../../../shared/globalHelpers.js";
import { appObject } from "../../scripts/appVars.js";
import {
  formatLocalizedDuration,
  getAccessibilityCopy,
  getLocalizedUnitName,
} from "../../application/accessibilityCopy.js";

import { getConst } from "../../../shared/constants/storageKeys.js";
import {
  selectExtensionUiState,
  selectYoutubePageState,
} from "../../state/popupStateSelectors.js";

function localizeDurationPicker(root) {
  const locale = appObject.app_language;
  const copy = getTemporaryBlockCopy(locale);
  root.querySelector(".temporaryBlockCustomLabel").textContent = copy.custom;
  root.querySelector("#temporaryDurationLabel").textContent = copy.duration;
  root.querySelector("#temporaryCustomDurationLabel").textContent = copy.customDuration;
  root.querySelector("#temporaryDurationError").textContent = copy.rangeError;
  root.querySelector(".temporaryBlockDurationPresets").setAttribute(
    "aria-label",
    getAccessibilityCopy(locale).durationPresets,
  );

  const presetUnits = new Map([
    [25, [25, "minute"]],
    [60, [1, "hour"]],
    [1440, [24, "hour"]],
  ]);
  root.querySelectorAll("[data-duration-minutes]").forEach((button) => {
    const [value, unit] = presetUnits.get(Number(button.dataset.durationMinutes));
    button.textContent = formatLocalizedDuration(value, unit, locale);
  });

  root.querySelector("#temporaryBlockingCustomHours")
    .closest("label")
    .querySelector(".ut-visually-hidden").textContent =
      getLocalizedUnitName("hour", locale);
  root.querySelector("#temporaryBlockingCustomHours")
    .closest("label")
    .querySelector(".ut-number-field__suffix").textContent =
      getLocalizedUnitName("hour", locale);
  root.querySelector("#temporaryBlockingCustomMinutes")
    .closest("label")
    .querySelector(".ut-visually-hidden").textContent =
      getLocalizedUnitName("minute", locale);
  root.querySelector("#temporaryBlockingCustomMinutes")
    .closest("label")
    .querySelector(".ut-number-field__suffix").textContent =
      getLocalizedUnitName("minute", locale);
}

export function createYoutubeBlockTemporaryScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen";

  root.id = "youtubeBlockTemporaryScreen";
  root.innerHTML = htmlTemplates.youtubeBlockTemporaryScreen;
  root.dataset.layout = "form";
  let actions;

  const youtubeBlockTemporaryController = new AbortController();
  const { signal } = youtubeBlockTemporaryController;

  function mount() {
    localizeDurationPicker(root);
    initializeTemporaryBlockDurationPicker(root);

    setBackButtonListener({
      root,
      context,
      signal,
      screenName: "sessionFeaturesScreen",
    });

    root
      .querySelector(".temporaryBlockDurationPresets")
      .addEventListener(
        "click",
        (event) => {
          const preset = event.target.closest(".temporaryBlockDurationPreset");
          if (!preset) return;

          if (preset.hasAttribute("data-duration-custom")) {
            const customDuration = readTemporaryBlockCustomDuration(root);
            renderTemporaryBlockDurationSelection(
              root,
              customDuration.isValid ? customDuration.durationMinutes : NaN,
              { custom: true },
            );
            actions.refresh();
            root
              .querySelector("#temporaryBlockingCustomHours")
              .focus({ preventScroll: true });
            return;
          }

          renderTemporaryBlockDurationSelection(
            root,
            Number(preset.dataset.durationMinutes),
          );
          actions.refresh();
        },
        { signal },
      );

    root.querySelectorAll(".temporaryBlockCustomPart input").forEach((input) => {
      input.addEventListener(
        "input",
        () => {
          const customDuration = readTemporaryBlockCustomDuration(root);
          renderTemporaryBlockDurationSelection(
            root,
            customDuration.isValid ? customDuration.durationMinutes : NaN,
            { custom: true },
          );
          actions.refresh();
        },
        { signal },
      );
    });

    actions = mountFeatureActions({
      root, signal,
      area: root.querySelector("#youtubeBlockingTemporary-bottomButtons"),
      activate: root.querySelector("#startTemporaryBlockSession"),
      update: root.querySelector("#youtubeBlockingTemporaryUpdateButton"),
      deactivate: root.querySelector("#youtubeBlockingTemporaryDestructButton"),
      isActive: () => Boolean(selectExtensionUiState()[getConst.temporaryBlockToggleFeature]),
      isDirty: () => Number(root.querySelector("#temporaryBlockingDuration").value) !==
        Number(selectYoutubePageState()[getConst.youtubeBlockingTemporaryDurationData] ?? 300),
      canSave: () => {
        const seconds = Number(root.querySelector("#temporaryBlockingDuration").value);
        return Number.isInteger(seconds) && seconds >= 300 && seconds <= 86400;
      },
      save: async () => {
        const { durationMinutes } = await collectTemporaryDataToStorage(root);
        const response = await browser.runtime.sendMessage({
          action: globalThis.UnTrapShared.sessionV2Messages.activateTemporaryBlock, durationMinutes,
        });
        if (response?.ok === false) throw new Error(response.error);
      },
      disable: async () => {
        await setTemporaryBlockingState({ active: false });
        const response = await browser.runtime.sendMessage({
          action: globalThis.UnTrapShared.sessionV2Messages.deactivateTemporaryBlock,
        });
        if (response?.ok === false) throw new Error(response.error);
      },
    });
  }

  function unmount() {
    youtubeBlockTemporaryController.abort();
  }

  return {
    element: root,
    mount,
    unmount,
  };
}
