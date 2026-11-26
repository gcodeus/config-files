/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { htmlTemplates } from "../../../constants/html-templates.js";

import { setBackButtonListener } from "../../../scripts/extensionHelpers.js";

export function createResetPasswordSuccessdfulScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen";

  root.id = "resetPasswordSuccessfulScreen";
  root.innerHTML = htmlTemplates.resetPasswordSuccessfulScreen;

  const resetPasswordSuccessdfulScreenController = new AbortController();
  const { signal } = resetPasswordSuccessdfulScreenController;

  function mount() {
    setBackButtonListener({
      root,
      context,
      signal,
      screenName: "proLoginScreen",
    });
  }

  function unmount() {
    resetPasswordSuccessdfulScreenController.abort();
  }

  return {
    element: root,
    mount,
    unmount,
  };
}
