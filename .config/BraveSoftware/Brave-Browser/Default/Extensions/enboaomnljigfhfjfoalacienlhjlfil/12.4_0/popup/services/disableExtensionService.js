/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { configureButton, runButtonAction } from "../../shared/ui/button.js";
import { getConstNotSyncing } from "../../shared/constants/storageKeys.js";
import { createOverlayController } from "../../shared/ui/overlayController.js";

import { extensionBlockTimerHandler } from "../scripts/extensionBlockTimerHandle.js";
import { translateScreens } from "../scripts/screenTranslation.js";

import { storageService } from "../services/storageService.js";
import { uiStateService } from "../services/uiStateService.js";

const dialogControllers = new WeakMap();

export const disableExtensionService = {
  mountDialog: function ({ root, signal }) {
    const existingController = dialogControllers.get(root);
    if (existingController) return existingController;

    const overlay = root.querySelector(".disableExtensionOverlay");
    const surface = overlay?.querySelector(".disableExtensionDialog");
    const trigger = root.querySelector("#disableExtension");
    configureButton(surface.querySelector("#disableExtensionButton"), { variant: "protective" });
    configureButton(surface.querySelector(".disableExtensionDialogFooter [data-ut-overlay-close]"), { variant: "secondary" });
    surface.querySelector(".disableExtensionDialogFooter").classList.add("ut-dialog__actions", "ut-button-group");
    const controller = createOverlayController({
      overlay,
      surface,
      trigger,
      signal,
      initialFocus: "surface",
    });
    dialogControllers.set(root, controller);
    signal?.addEventListener(
      "abort",
      () => dialogControllers.delete(root),
      { once: true },
    );
    return controller;
  },

  getDialogController: function (root) {
    return dialogControllers.get(root) ?? null;
  },

  offExtensionListener: async function (root) {
    await runButtonAction(root.querySelector("#disableExtensionButton"), () => this.disableApplicationHandler(root));
  },

  disableApplicationHandler: async function (root) {
    const select = root.querySelector(".disableExtensionSelect select");
    const selectedValue = +select.options[select.selectedIndex].dataset.value;

    let blockTimeInMinutes;
    if (selectedValue === -1) {
      const customInput = root.querySelector(".disableExtensionDurationInput");
      const parsed = parseInt(customInput?.value, 10);
      blockTimeInMinutes = Number.isInteger(parsed) && parsed >= 0 ? parsed : 0;
    } else {
      blockTimeInMinutes = selectedValue;
    }

    this.getDialogController(root)?.close({ reason: "disable-confirmed" });

    await extensionBlockTimerHandler({
      blockTime: blockTimeInMinutes,
      isDisable: true,
    });

    this.setBlockExtensionButtonText(root);
    translateScreens();
  },

  enableApplicationHandler: async function (root) {
    await extensionBlockTimerHandler({ isDisable: false });

    this.setBlockExtensionButtonText(root);
    translateScreens();
  },

  setBlockExtensionButtonText: function (root) {
    const status = uiStateService.getRootState("extensionState");
    const blockButton = root.querySelector("#disableExtension");

    (blockButton.querySelector(".disableExtensionLabel") ?? blockButton).dataset.copyKey =
      status === "disabled"
        ? "extension.enableAction"
        : "extension.disableAction";
  },

  setCustomDurationInput: function ({ root }) {
    const select = root.querySelector(".disableExtensionSelect select");
    const customWrapper = root.querySelector(".disableExtensionCustomDuration");
    const isCustom = +select.options[select.selectedIndex].dataset.value === -1;
    customWrapper.dataset.state = isCustom ? "visible" : "hidden";
  },

  callDisableExtensionModal: async function ({ root, signal, navigate }) {
    const {
      [getConstNotSyncing.notSyncingState]: notSyncingState = {},
    } = await storageService.get(getConstNotSyncing.notSyncingState);

    const status =
      notSyncingState[getConstNotSyncing.extensionIsEnabledData] ?? true;

    if (status) {
      this.getDialogController(root)?.open({ reason: "disable-trigger" });

      root.querySelector(".disableExtensionInfoCardSlot").replaceChildren();
      root.querySelector("#disableExtensionButton").disabled = false;

      this.setCustomDurationInput({ root });

    } else {
      await this.enableApplicationHandler(root);
    }
  },
};
