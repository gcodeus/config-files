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
import { storageMutations } from "../core/storageContext.js";
import { storageService } from "../services/storageService.js";
import { addSeconds } from "../../shared/globalHelpers.js";

const FOCUS_CONTROL_ROUTES = new Set([
  "mainScreen",
  "optionsScreen",
  "contentFilterScreen",
  "environmentsScreen",
  "environmentOptimizationScreen",
  "sessionFeaturesScreen",
  "bypassPreventionScreen",
  "openingTimerScreen",
  "settingsProtectionScreen",
  "youtubeBlockingScheduleScreen",
  "youtubeEntryConfirmationScreen",
  "youtubeBlockTemporaryScreen",
  "youtubeSessionDurationScreen",
]);

let focusEntryPauseCompleted = false;

export function isFocusControlRoute(routeName) {
  return FOCUS_CONTROL_ROUTES.has(routeName ?? "mainScreen");
}

function temporaryBlockExpired(systemState) {
  const page = systemState[getConst.youtubePageState] ?? {};
  if (page[getConst.youtubeBlockingTemporaryIsActiveData] !== true) {
    return false;
  }
  const start = new Date(
    page[getConst.youtubeBlockingTemporaryStartDateData],
  );
  const duration = page[getConst.youtubeBlockingTemporaryDurationData];
  if (!Number.isFinite(duration) || Number.isNaN(start.getTime())) return false;
  return new Date() >= addSeconds(start, duration);
}

/**
 * Resolves the popup's blocking state without depending on the router module.
 * Navigation is supplied by the composition root or current screen context.
 */
export async function checkIfNeedToBlockExtension({
  navigate,
  skipOpeningTimerCheck = false,
  requestedRoute = null,
}) {
  if (typeof navigate !== "function") {
    throw new TypeError("blocking_navigation_requires_navigate");
  }

  const result = await storageService.get([
    getConst.system,
    getConstNotSyncing.notSyncingState,
  ]);

  const systemState = result[getConst.system] ?? {};
  const notSyncingState = result[getConstNotSyncing.notSyncingState] ?? {};
  const extensionUiState = systemState[getConst.extensionUiState] ?? {};
  const targetRoute = requestedRoute ?? "mainScreen";

  const isShowVerification =
    notSyncingState[getConstNotSyncing.isShowVerificationScreen] ?? false;
  if (isShowVerification) {
    navigate("emailVerification");
    return;
  }

  if (temporaryBlockExpired(systemState)) {
    await storageMutations.setTemporaryBlocking({ active: false });
  }

  const shouldPause =
    !skipOpeningTimerCheck &&
    !focusEntryPauseCompleted &&
    isFocusControlRoute(targetRoute) &&
    extensionUiState[getConst.extensionEntryConfirmationToggleFeature] === true;
  if (shouldPause) {
    navigate("openingTimerWaitScreen", { targetRoute });
    return;
  }

  if (isFocusControlRoute(targetRoute)) focusEntryPauseCompleted = true;
  navigate(targetRoute);
}
