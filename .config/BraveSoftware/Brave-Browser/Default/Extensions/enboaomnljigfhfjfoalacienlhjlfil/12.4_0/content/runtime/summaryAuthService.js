/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/** Opens the extension-owned authentication surface without collecting page credentials. */
(function installSummaryAuthService(root) {
  root.UnTrapContentRuntime ??= {};
  if (root.UnTrapContentRuntime.summaryAuthService) return;

  root.UnTrapContentRuntime.summaryAuthService = Object.freeze({
    getStatus: async () => {
      const contract = root.UnTrapShared.summaryAuthMessages;
      return await browser.runtime.sendMessage({
        action: contract.action,
        command: contract.commands.getStatus,
      });
    },
    openNativeApp: () => {
      root.open("untrapforyt://account");
      return { ok: true, opened: true };
    },
    openExtensionAuth: async () => {
      const contract = root.UnTrapShared.summaryAuthMessages;
      return await browser.runtime.sendMessage({
        action: contract.action,
        command: contract.commands.openPopup,
      });
    },
  });
})(globalThis);
