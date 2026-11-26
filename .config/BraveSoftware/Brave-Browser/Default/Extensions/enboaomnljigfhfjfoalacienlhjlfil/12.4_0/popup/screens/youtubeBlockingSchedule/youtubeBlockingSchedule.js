/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { mountFeatureActions } from "../../application/featureActions.js";
import { sameConfiguration, effectiveScheduleGroups } from "../../application/featureConfigurationState.js";
import { getConst } from "../../../shared/constants/storageKeys.js";
import { htmlTemplates } from "../../constants/html-templates.js";
import "../../../shared/sessions/sessionV2Messages.js";
import { browser } from "../../../shared/globalHelpers.js";

import {
  clearAllErrors,
  setBackButtonListener,
} from "../../scripts/extensionHelpers.js";
import { createScheduleInlineValidation } from "../../application/scheduleInlineValidation.js";
import { createScheduleDeleteConfirmation } from "../../application/scheduleDeleteConfirmation.js";
import { createUiActionHandler } from "../../application/uiAction.js";
import { showDropdownFromRow } from "../../../shared/utils/domUtils.js";
import { translateScreens } from "../../scripts/screenTranslation.js";

import {
  activateScheduleGroup,
  collectScheduleDataToStorage,
  readScheduleGroups,
  getStoredScheduleGroups,
  getScheduleValidationMessage,
  handleScheduleAction,
  renderScheduleGroups,
  revealSelectedScheduleTab,
  setScheduleBlockingState,
  toggleScheduleDay,
} from "../../application/scheduleBlockFlow.js";

import {
  selectExtensionUiState,
} from "../../state/popupStateSelectors.js";

export function createYoutubeBlockingScheduleScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen";
  root.id = "youtubeBlockingScheduleScreen";
  root.innerHTML = htmlTemplates.youtubeBlockingScheduleScreen;
  root.dataset.layout = "form";

  const youtubeScheduleController = new AbortController();
  const { signal } = youtubeScheduleController;
  const confirmDeletion = createScheduleDeleteConfirmation(root, signal);
  const validation = createScheduleInlineValidation(root, signal);
  let actions;

  function mount() {
    // Init
    renderScheduleGroups(root);

    setBackButtonListener({
      root,
      context,
      signal,
      screenName: "sessionFeaturesScreen",
    });
    clearAllErrors({ root, signal });

    // Dynamic interval groups, time ranges, and days.
    root.addEventListener(
      "click",
      createUiActionHandler(async (event) => {
        const action = event.target.closest("[data-schedule-action]");
        if (action) {
          if (["remove-range", "remove-group"].includes(action.dataset.scheduleAction)) {
            if (!await confirmDeletion(action)) return;
          }
          if (signal.aborted || !root.contains(action)) return;
          const removedGroup = action.closest(".scheduleGroup");
          handleScheduleAction(root, action);
          validation.refresh();
          actions.refresh();
          if (action.dataset.scheduleAction === "remove-range") {
            removedGroup?.querySelector(".scheduleAddRange")?.focus();
          } else if (action.dataset.scheduleAction === "remove-group") {
            root.querySelector('.scheduleGroupTab[aria-selected="true"]')?.focus();
          }
          translateScreens();
          revealSelectedScheduleTab(root);
          return;
        }

        const tab = event.target.closest("[data-schedule-group-tab]");
        if (tab) {
          if (tab.disabled || tab.getAttribute("aria-disabled") === "true") return;
          activateScheduleGroup(root, Number(tab.dataset.scheduleGroupTab));
          return;
        }

        const day = event.target.closest("[data-schedule-day]");
        if (day) {
          toggleScheduleDay(day);
          validation.refresh();
          actions.refresh();
          return;
        }

        const intervalItem = event.target.closest(".intervalItem");
        if (intervalItem) {
          showDropdownFromRow(event, intervalItem);
        }
      }, { label: "Unable to update Scheduled Block" }),
      { signal },
    );

    actions = mountFeatureActions({
      root, signal,
      area: root.querySelector("#youtubeBlockingSchedule-bottomButtons"),
      activate: root.querySelector("#youtubeBlockingScheduleSetBlocking"),
      update: root.querySelector("#youtubeBlockingScheduleUpdateButton"),
      deactivate: root.querySelector("#youtubeBlockingScheduleDestructButton"),
      isActive: () => Boolean(selectExtensionUiState()[getConst.scheduleBlockToggleFeature]),
      isDirty: () => !sameConfiguration(effectiveScheduleGroups(readScheduleGroups(root)),
        effectiveScheduleGroups(getStoredScheduleGroups())),
      validate: () => validation.submit(),
      save: async () => {
        try {
          await collectScheduleDataToStorage(root);
          const response = await browser.runtime.sendMessage({
            action: globalThis.UnTrapShared.sessionV2Messages.configureScheduledBlock,
          });
          if (response?.ok === false) throw new Error(response.error);
        } catch (error) {
          if (error?.message === "settings_protection_cancelled") throw error;
          if (!error?.code) throw error;
          if (["schedule_invalid_intervals", "schedule_zero_duration_interval", "schedule_overlapping_intervals"].includes(error.code)) {
            validation.submit();
          } else {
            const errorElement = root.querySelector("#youtubeBlockingScheduleError");
            errorElement.textContent = getScheduleValidationMessage(error);
            errorElement.hidden = false;
          }
          throw error;
        }
      },
      disable: async () => {
        await setScheduleBlockingState({ active: false });
        const response = await browser.runtime.sendMessage({
          action: globalThis.UnTrapShared.sessionV2Messages.configureScheduledBlock,
        });
        if (response?.ok === false) throw new Error(response.error);
      },
    });
  }

  function unmount() {
    youtubeScheduleController.abort();
  }

  return {
    element: root,
    mount,
    unmount,
  };
}
