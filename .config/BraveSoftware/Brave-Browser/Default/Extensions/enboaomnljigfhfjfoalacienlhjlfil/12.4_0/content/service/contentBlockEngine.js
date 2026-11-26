/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// COMPATIBILITY LAYER ONLY
// Source of truth lives in popup/services/blockingEngine.js*
// DO NOT ADD NEW LOGIC HERE MANUALLY
// Update popup/services/blockingEngine.js first, then sync this adapter if still needed

function normalizeContentScheduleGroups(youtubePageState) {
  const groups =
    youtubePageState[getConst.youtubeBlockingScheduleGroupsData];
  if (Array.isArray(groups)) return groups;
  return [
    {
      days:
        youtubePageState[getConst.youtubeBlockingScheduleDaysData] ?? [],
      intervals:
        youtubePageState[
          getConst.youtubeBlockingScheduleTimeIntervalsData
        ] ?? [],
    },
  ];
}

function parseContentScheduleTime(value) {
  if (typeof value !== "string") return null;
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(value.trim());
  if (!match || Number(match[1]) > 23) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function isContentScheduleActiveAt(groups, now) {
  const currentDay = DAYS[now.getDay()];
  const previousDay = DAYS[(now.getDay() + DAYS.length - 1) % DAYS.length];
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  for (const group of groups) {
    if (!Array.isArray(group?.days) || !Array.isArray(group?.intervals)) continue;

    for (const interval of group.intervals) {
      const from = parseContentScheduleTime(interval?.from);
      const to = parseContentScheduleTime(interval?.to);
      if (from === null || to === null || from === to) continue;

      if (from < to) {
        if (
          group.days.includes(currentDay) &&
          currentMinutes >= from &&
          currentMinutes < to
        ) {
          return true;
        }
        continue;
      }

      const isLatePart =
        group.days.includes(currentDay) && currentMinutes >= from;
      const isEarlyPart =
        group.days.includes(previousDay) && currentMinutes < to;
      if (isLatePart || isEarlyPart) return true;
    }
  }

  return false;
}

const blockingEngine = {
  evaluateBlockingState: function (systemState) {
    const now = new Date();

    const temporary = this._checkTemporaryBlock(systemState, now);
    if (temporary) return temporary;

    const schedule = this._checkScheduleBlock(systemState, now);
    if (schedule) return schedule;

    return { type: "none" };
  },

  _checkTemporaryBlock: function (systemState, now) {
    const youtubePageState = systemState[getConst.youtubePageState] ?? {};
    const isActive =
      youtubePageState[getConst.youtubeBlockingTemporaryIsActiveData] ?? false;

    if (!isActive) return null;

    const startDate = new Date(
      youtubePageState[getConst.youtubeBlockingTemporaryStartDateData],
    );
    const duration =
      youtubePageState[getConst.youtubeBlockingTemporaryDurationData];
    const finishDate = addSeconds(startDate, duration);

    if (now < finishDate) {
      return { type: "temporary", payload: { finishDate } };
    }

    return null;
  },

  _checkScheduleBlock: function (systemState, now) {
    const youtubePageState = systemState[getConst.youtubePageState] ?? {};
    const extensionUiState = systemState[getConst.extensionUiState] ?? {};

    const isActive =
      youtubePageState[getConst.youtubeBlockingScheduleIsActiveData] ?? false;
    const toggleState =
      extensionUiState[getConst.scheduleBlockToggleFeature] ?? false;

    if (!toggleState || !isActive) return null;

    const groups = normalizeContentScheduleGroups(youtubePageState);
    if (isContentScheduleActiveAt(groups, now)) {
      return {
        type: "schedule",
        payload: { groups },
      };
    }

    return null;
  },
};
