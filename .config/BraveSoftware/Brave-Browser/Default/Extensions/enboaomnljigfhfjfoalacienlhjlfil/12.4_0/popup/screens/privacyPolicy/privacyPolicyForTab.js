/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// This file inject not on youtube, so we can`t reuse logic from service here

import { configureButton, runButtonAction } from "../../../shared/ui/button.js";
import { createUiActionHandler } from "../../application/uiAction.js";

async function acceptPrivacyPolicy() {
  const contract = globalThis.UnTrapShared.storageMutationContract;
  const response = await browser.runtime.sendMessage(
    contract.createSemanticCommand(contract.semanticCommands.privacyAccept),
  );
  if (response?.ok !== true) {
    throw new Error(response?.error ?? "storage_mutation_failed");
  }
}

const agreeButton = document.querySelector(
  "#privacyPolicyScreen #consent-agree",
);
const uninstallButton = document.querySelector(
  "#privacyPolicyScreen #uninstall-extension-button",
);

configureButton(agreeButton, { variant: "primary" });
configureButton(uninstallButton, { variant: "text" });

agreeButton.addEventListener("click", createUiActionHandler(() => runButtonAction(agreeButton, async () => {
  await acceptPrivacyPolicy();
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  const updates = [browser.tabs.create({ url: "https://www.youtube.com" })];
  if (Number.isInteger(tabs[0]?.id)) {
    updates.push(browser.tabs.remove(tabs[0].id));
  }
  await Promise.all(updates);
}), { label: "Unable to accept the UnTrap privacy policy" }));

uninstallButton.addEventListener("click", createUiActionHandler(() => runButtonAction(uninstallButton, async () => {
  if (browser.management && browser.management.uninstallSelf) {
    await browser.management.uninstallSelf({
      showConfirmDialog: true,
    });
  } else {
    console.error("API management.uninstallSelf not allowed");
  }
}), { label: "Unable to remove UnTrap" }));
