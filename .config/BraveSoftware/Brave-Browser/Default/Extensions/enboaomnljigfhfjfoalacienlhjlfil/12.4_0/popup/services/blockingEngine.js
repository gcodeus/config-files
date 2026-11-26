/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst } from "../../shared/constants/storageKeys.js";
import {
  isScheduleActiveAt,
  normalizeScheduleGroups,
  wouldScheduleLockExtensionContinuously,
} from "../../shared/schedule/scheduleValidation.js";

import { addSeconds } from "../../shared/globalHelpers.js";

export const blockingEngine = {
  evaluateBlockingState: function ({ systemState, skipOpeningTimerCheck }) {
    const now = new Date();

    if (!skipOpeningTimerCheck) {
      const opening = this._checkOpeningTimer(systemState);
      if (opening) return opening;
    }

    const password = this._checkPasswordLock(systemState, now);
    if (password) return password;

    const temporary = this._checkTemporaryBlock(systemState, now);
    if (temporary) return temporary;

    const schedule = this._checkScheduleBlock(systemState, now);
    if (schedule) return schedule;

    return { type: "none" };
  },

  _checkOpeningTimer: function (systemState) {
    const extensionUiState = systemState[getConst.extensionUiState] ?? {};
    const toggleState =
      extensionUiState[getConst.extensionEntryConfirmationToggleFeature] ??
      false;

    if (!toggleState) return null;
    return { type: "openingTimer" };
  },

  _checkPasswordLock: function (systemState, now) {
    const extensionUiState = systemState[getConst.extensionUiState] ?? {};
    const lockingIsActive =
      extensionUiState[getConst.passwordLockingIsActiveData] ?? false;
    const toggleState =
      extensionUiState[getConst.passwordLockToogleFeature] ?? false;

    if (!toggleState || !lockingIsActive) return null;

    const resetIsActive =
      extensionUiState[getConst.passwordLockingResetIsActiveData] ?? false;
    const resetFinalDate =
      extensionUiState[getConst.passwordLockingResetFinalDateData] ?? null;

    if (resetIsActive && resetFinalDate) {
      const finalDate = new Date(resetFinalDate);
      if (now < finalDate) {
        return {
          type: "password",
        };
      }
      return { type: "passwordExpired" };
    }

    return { type: "password" };
  },

  _checkTemporaryBlock: function (systemState, now) {
    const youtubePageState = systemState[getConst.youtubePageState] ?? {};

    const isNeedBlockExtension =
      youtubePageState[getConst.youtubeBlockingTemporaryBlockExtensionData] ??
      false;
    const isActive =
      youtubePageState[getConst.youtubeBlockingTemporaryIsActiveData] ?? false;

    if (!isActive || !isNeedBlockExtension) return null;

    const startDate = new Date(
      youtubePageState[getConst.youtubeBlockingTemporaryStartDateData],
    );
    const duration =
      youtubePageState[getConst.youtubeBlockingTemporaryDurationData];
    const finishDate = addSeconds(startDate, duration);

    if (now < finishDate) {
      return { type: "temporary" };
    }

    return { type: "temporaryExpired" };
  },

  _checkScheduleBlock: function (systemState, now) {
    const youtubePageState = systemState[getConst.youtubePageState] ?? {};
    const extensionUiState = systemState[getConst.extensionUiState] ?? {};

    const isNeedBlockExtension =
      youtubePageState[getConst.youtubeBlockingScheduleBlockExtensionData];
    const isActive =
      youtubePageState[getConst.youtubeBlockingScheduleIsActiveData] ?? false;
    const toggleState =
      extensionUiState[getConst.scheduleBlockToggleFeature] ?? false;

    if (!toggleState || !isActive || !isNeedBlockExtension) return null;

    const groups = normalizeScheduleGroups({
      groups: youtubePageState[getConst.youtubeBlockingScheduleGroupsData],
      days: youtubePageState[getConst.youtubeBlockingScheduleDaysData],
      intervals:
        youtubePageState[getConst.youtubeBlockingScheduleTimeIntervalsData],
    });

    // Preserve access to the popup for legacy or synced 24/7 lock schedules so
    // the user can disable or correct them. YouTube blocking remains active.
    if (
      wouldScheduleLockExtensionContinuously({ groups })
    ) {
      return null;
    }

    if (isScheduleActiveAt({ groups }, now)) return { type: "schedule" };

    return null;
  },
};
