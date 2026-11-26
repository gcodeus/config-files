/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { popupStateStore } from "./popupStateStore.js";
import { POPUP_STATE_DOMAINS } from "./popupStateStoreCore.js";

export const selectOptionsState = () =>
  popupStateStore.getSnapshot()[POPUP_STATE_DOMAINS.options];
export const selectYoutubePageState = () =>
  popupStateStore.getSnapshot()[POPUP_STATE_DOMAINS.youtubePage];
export const selectExtensionUiState = () =>
  popupStateStore.getSnapshot()[POPUP_STATE_DOMAINS.extensionUi];
export const selectNotSyncingState = () =>
  popupStateStore.getSnapshot()[POPUP_STATE_DOMAINS.notSyncing];
export const selectSharedState = () =>
  popupStateStore.getSnapshot()[POPUP_STATE_DOMAINS.shared];

export function selectPopupStateValue(domain, key, fallback) {
  return popupStateStore.getSnapshot()[domain]?.[key] ?? fallback;
}

export function subscribeToPopupState(listener, options) {
  return popupStateStore.subscribe(listener, options);
}
