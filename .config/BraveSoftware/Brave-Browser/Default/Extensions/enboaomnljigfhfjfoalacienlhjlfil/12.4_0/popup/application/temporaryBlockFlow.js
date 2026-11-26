/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst } from "../../shared/constants/storageKeys.js";

import { storageMutations } from "../core/storageContext.js";

import { selectYoutubePageState } from "../state/popupStateSelectors.js";
import { POPUP_STATE_DOMAINS } from "../state/popupStateStoreCore.js";
import { runPopupStateMutation } from "../state/popupStateActions.js";

export async function setTemporaryBlockingState(payload) {
  const pageValues = {
    [getConst.youtubeBlockingTemporaryIsActiveData]: payload.active,
    ...(payload.active
      ? {
          [getConst.youtubeBlockingTemporaryDurationData]: payload.duration,
          [getConst.youtubeBlockingTemporaryBlockExtensionData]: Boolean(
            payload.blockExtension,
          ),
          [getConst.youtubeBlockingTemporaryStartDateData]: payload.startedAt,
        }
      : {}),
  };
  await runPopupStateMutation({
    patches: [
      ...Object.entries(pageValues).map(([key, value]) => ({
        domain: POPUP_STATE_DOMAINS.youtubePage,
        key,
        value,
      })),
      {
        domain: POPUP_STATE_DOMAINS.extensionUi,
        key: getConst.temporaryBlockToggleFeature,
        value: payload.active,
      },
    ],
    mutation: () => storageMutations.setTemporaryBlocking(payload),
  });
}

export async function collectTemporaryDataToStorage(root) {
  const currentDate = new Date();
  const duration = Number(
    root.querySelector("#temporaryBlockingDuration")?.value,
  );

  if (!Number.isInteger(duration) || duration < 300 || duration > 86_400) {
    throw new Error(
      "Temporary block duration must be between 5 and 1440 minutes",
    );
  }

  await setTemporaryBlockingState({
    active: true,
    duration,
    blockExtension: false,
    startedAt: currentDate.toISOString(),
  });
  return { durationMinutes: Number(duration) / 60 };
}

export const TEMPORARY_BLOCK_DURATION_PRESETS_MINUTES = Object.freeze([
  25,
  60,
  1440,
]);

export function isValidTemporaryBlockDurationMinutes(value) {
  return Number.isInteger(value) && value >= 5 && value <= 1440;
}

export function readTemporaryBlockCustomDuration(root) {
  const hoursInput = root.querySelector("#temporaryBlockingCustomHours");
  const minutesInput = root.querySelector("#temporaryBlockingCustomMinutes");
  const hours = Number(hoursInput.value);
  const minutes = Number(minutesInput.value);
  const hoursValid =
    hoursInput.value !== "" &&
    Number.isInteger(hours) &&
    hours >= 0 &&
    hours <= 24;
  const minutesValid =
    minutesInput.value !== "" &&
    Number.isInteger(minutes) &&
    minutes >= 0 &&
    minutes <= 59;
  const durationMinutes = hours * 60 + minutes;
  const isValid =
    hoursValid &&
    minutesValid &&
    isValidTemporaryBlockDurationMinutes(durationMinutes);

  hoursInput.setAttribute("aria-invalid", String(!hoursValid || !isValid));
  minutesInput.setAttribute("aria-invalid", String(!minutesValid || !isValid));

  return { durationMinutes, isValid };
}

export function renderTemporaryBlockDurationSelection(
  root,
  durationMinutes,
  { custom = false } = {},
) {
  const isValid = isValidTemporaryBlockDurationMinutes(durationMinutes);
  const isPreset = TEMPORARY_BLOCK_DURATION_PRESETS_MINUTES.includes(
    durationMinutes,
  );
  const customSelected = custom || !isPreset;
  const durationField = root.querySelector("#temporaryBlockingDuration");
  const customField = root.querySelector(".temporaryBlockCustomField");

  durationField.value = isValid ? String(durationMinutes * 60) : "";
  customField.hidden = !customSelected;
  const error = root.querySelector("#temporaryDurationError");
  if (error) error.hidden = !customSelected || isValid;

  root.querySelectorAll("[data-duration-minutes]").forEach((button) => {
    button.setAttribute(
      "aria-pressed",
      String(
        !customSelected &&
          Number(button.dataset.durationMinutes) === durationMinutes,
      ),
    );
  });
  root
    .querySelector("[data-duration-custom]")
    .setAttribute("aria-pressed", String(customSelected));

  root
    .querySelectorAll(
      "#youtubeBlockingTemporaryUpdateButton, #startTemporaryBlockSession",
    )
    .forEach((button) => {
      button.disabled = !isValid;
    });

  return { customSelected, isValid };
}

export function initializeTemporaryBlockDurationPicker(root) {
  const youtubePageState = selectYoutubePageState();
  const storedSeconds = Number(
    youtubePageState[getConst.youtubeBlockingTemporaryDurationData] ?? 300,
  );
  const selectedMinutes = isValidTemporaryBlockDurationMinutes(
    storedSeconds / 60,
  )
    ? storedSeconds / 60
    : 5;
  const customHours = root.querySelector("#temporaryBlockingCustomHours");
  const customMinutes = root.querySelector("#temporaryBlockingCustomMinutes");

  customHours.value = String(Math.floor(selectedMinutes / 60));
  customMinutes.value = String(selectedMinutes % 60);
  renderTemporaryBlockDurationSelection(root, selectedMinutes);
}
