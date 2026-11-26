/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import {
  getConst,
  getConstNotSyncing,
} from "../../shared/constants/storageKeys.js";
import { storageService } from "../services/storageService.js";
import { createPopupStateStore } from "./popupStateStoreCore.js";

const storageKeys = Object.freeze({
  system: getConst.system,
  options: getConst.optionsState,
  notSyncing: getConstNotSyncing.notSyncingState,
  youtubePage: getConst.youtubePageState,
  extensionUi: getConst.extensionUiState,
  shared: getConst.sharedState,
});

export const popupStateStore = createPopupStateStore({
  storageKeys,
  readInitialState: () =>
    storageService.get([
      storageKeys.system,
      storageKeys.options,
      storageKeys.notSyncing,
    ]),
  subscribeToStorage: (listener) => storageService.subscribe(listener),
  unsubscribeFromStorage: (listener) => storageService.unsubscribe(listener),
});
