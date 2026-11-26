/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst, getConstNotSyncing } from "../../shared/constants/storageKeys.js";
import { isBrowserSafari } from "./optionsCatalog.js";
import { uiStateService } from "../services/uiStateService.js";
import { themeService } from "../services/themeService.js";
import { selectNotSyncingState, selectSharedState } from "../state/popupStateSelectors.js";
import { popupStateStore } from "../state/popupStateStore.js";

let unsubscribeDisabledState = null;
let unsubscribeThemeState = null;

function updateDisabledPopupState() {
  const notSyncingState = selectNotSyncingState();
  const status =
    notSyncingState[getConstNotSyncing.extensionIsEnabledData] ?? true;
  uiStateService.setDisableState(status !== true);
}

export async function setIsDisabledPopupState() {
  // The store belongs to this popup document. Keep the root projection current
  // when a background alarm ends a pause while the popup remains open.
  unsubscribeDisabledState ??= popupStateStore.subscribe(updateDisabledPopupState);
  updateDisabledPopupState();
}

function updateExtensionTheme() {
  const notSyncingState = selectNotSyncingState();
  const data = notSyncingState[getConstNotSyncing.extensionThemeData] ?? "auto";
  themeService.setThemeMode(data);
}

export async function setExtensionTheme() {
  unsubscribeThemeState ??= popupStateStore.subscribe(updateExtensionTheme);
  updateExtensionTheme();
}

export async function setLoginState() {
  const sharedState = selectSharedState();
  const uuid = sharedState[getConst.userUniqueIdentifier] ?? "";

  if (uuid !== "" && !isBrowserSafari()) {
    uiStateService.setIsLoginState("true");
  }
}
