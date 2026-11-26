/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { browser } from "../../shared/globalHelpers.js";
import {
  ACTION_SURFACE_MESSAGE,
  closeActionPopup,
  isActionPopupReplacementSupported,
  isActionSurfaceSupported,
  isSidePanelSurface,
  openActionSidePanel,
} from "../../shared/ui/actionSurface.js";

async function send(command, payload = {}) {
  const response = await browser.runtime.sendMessage({
    action: ACTION_SURFACE_MESSAGE.action,
    command,
    ...payload,
  });
  if (response?.ok !== true) {
    throw new Error(response?.error ?? "action_surface_failed");
  }
  return response;
}

export const actionSurfaceService = {
  isSupported() {
    return isActionSurfaceSupported(browser);
  },

  async getStatus() {
    return await send(ACTION_SURFACE_MESSAGE.status);
  },

  async getCurrentWindowId() {
    const currentWindow = await browser.windows.getCurrent();
    if (!Number.isInteger(currentWindow?.id)) {
      throw new Error("action_surface_window_unavailable");
    }
    return currentWindow.id;
  },

  openSidePanel(windowId) {
    return openActionSidePanel(browser, windowId);
  },

  closePopup() {
    return closeActionPopup();
  },

  canReplaceSidePanelWithPopup() {
    return (
      isSidePanelSurface() && isActionPopupReplacementSupported(browser)
    );
  },

  replaceSidePanelWithPopup(windowId) {
    return send(ACTION_SURFACE_MESSAGE.showPopup, { windowId });
  },

  async setMode(mode) {
    return await send(ACTION_SURFACE_MESSAGE.setMode, { mode });
  },
};
