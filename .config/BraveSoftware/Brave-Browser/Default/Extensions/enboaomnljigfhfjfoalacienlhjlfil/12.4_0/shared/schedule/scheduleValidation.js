/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { DAYS } from "../constants/time.js";

const MINUTES_PER_DAY = 24 * 60;
const MINUTES_PER_WEEK = DAYS.length * MINUTES_PER_DAY;
const TIME_PATTERN = /^(\d{1,2}):([0-5]\d)$/;

export const scheduleValidationCodes = Object.freeze({
  invalidGroups: "schedule_invalid_groups",
  invalidDays: "schedule_invalid_days",
  invalidIntervals: "schedule_invalid_intervals",
  zeroDuration: "schedule_zero_duration_interval",
  overlappingIntervals: "schedule_overlapping_intervals",
  continuousExtensionLock: "schedule_continuous_extension_lock",
});

function parseTime(value) {
  if (typeof value !== "string") return null;

  const match = TIME_PATTERN.exec(value.trim());
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23) return null;

  return hours * 60 + minutes;
}

function intervalSegments(from, to) {
  if (from < to) return [{ start: from, end: to }];
  if (from > to) {
    return [
      ...(to > 0 ? [{ start: 0, end: to }] : []),
      { start: from, end: MINUTES_PER_DAY },
    ];
  }
  return [];
}

function analyzeSegments(segments, coverageTarget) {
  segments.sort((left, right) => left.start - right.start || left.end - right.end);

  let coveredMinutes = 0;
  let mergedStart = null;
  let mergedEnd = null;
  let hasOverlap = false;

  for (const segment of segments) {
    if (mergedStart === null) {
      mergedStart = segment.start;
      mergedEnd = segment.end;
      continue;
    }

    if (segment.start < mergedEnd) {
      hasOverlap = true;
      mergedEnd = Math.max(mergedEnd, segment.end);
      continue;
    }

    coveredMinutes += mergedEnd - mergedStart;
    mergedStart = segment.start;
    mergedEnd = segment.end;
  }

  if (mergedStart !== null) coveredMinutes += mergedEnd - mergedStart;

  return {
    valid: !hasOverlap,
    code: hasOverlap ? scheduleValidationCodes.overlappingIntervals : null,
    coveredMinutes,
    coversTarget: coveredMinutes === coverageTarget,
    hasOverlap,
  };
}

export function analyzeScheduleIntervals(intervals) {
  if (!Array.isArray(intervals) || intervals.length === 0) {
    return {
      valid: false,
      code: scheduleValidationCodes.invalidIntervals,
      coversFullDay: false,
      hasOverlap: false,
    };
  }

  const segments = [];

  for (const interval of intervals) {
    if (!interval || typeof interval !== "object" || Array.isArray(interval)) {
      return {
        valid: false,
        code: scheduleValidationCodes.invalidIntervals,
        coversFullDay: false,
        hasOverlap: false,
      };
    }

    const from = parseTime(interval.from);
    const to = parseTime(interval.to);
    if (from === null || to === null) {
      return {
        valid: false,
        code: scheduleValidationCodes.invalidIntervals,
        coversFullDay: false,
        hasOverlap: false,
      };
    }
    if (from === to) {
      return {
        valid: false,
        code: scheduleValidationCodes.zeroDuration,
        coversFullDay: false,
        hasOverlap: false,
      };
    }

    segments.push(...intervalSegments(from, to));
  }

  const analysis = analyzeSegments(segments, MINUTES_PER_DAY);
  return {
    valid: analysis.valid,
    code: analysis.code,
    coversFullDay: analysis.coversTarget,
    hasOverlap: analysis.hasOverlap,
  };
}

export function normalizeScheduleGroups({ groups, days, intervals } = {}) {
  if (Array.isArray(groups)) return groups;
  if (Array.isArray(days) || Array.isArray(intervals)) {
    return [{ days: days ?? [], intervals: intervals ?? [] }];
  }
  return [];
}

export function analyzeScheduleGroups(configuration = {}) {
  const groups = normalizeScheduleGroups(configuration);
  if (groups.length === 0) {
    return {
      valid: false,
      code: scheduleValidationCodes.invalidGroups,
      coversFullWeek: false,
      hasOverlap: false,
    };
  }

  const weeklySegments = [];

  for (const group of groups) {
    if (!group || typeof group !== "object" || Array.isArray(group)) {
      return {
        valid: false,
        code: scheduleValidationCodes.invalidGroups,
        coversFullWeek: false,
        hasOverlap: false,
      };
    }

    const groupDays = group.days;
    const groupIntervals = group.intervals;
    if (
      !Array.isArray(groupDays) ||
      groupDays.length === 0 ||
      new Set(groupDays).size !== groupDays.length ||
      groupDays.some((day) => !DAYS.includes(day))
    ) {
      return {
        valid: false,
        code: scheduleValidationCodes.invalidDays,
        coversFullWeek: false,
        hasOverlap: false,
      };
    }
    if (!Array.isArray(groupIntervals) || groupIntervals.length === 0) {
      return {
        valid: false,
        code: scheduleValidationCodes.invalidIntervals,
        coversFullWeek: false,
        hasOverlap: false,
      };
    }

    for (const interval of groupIntervals) {
      if (!interval || typeof interval !== "object" || Array.isArray(interval)) {
        return {
          valid: false,
          code: scheduleValidationCodes.invalidIntervals,
          coversFullWeek: false,
          hasOverlap: false,
        };
      }

      const from = parseTime(interval.from);
      const to = parseTime(interval.to);
      if (from === null || to === null) {
        return {
          valid: false,
          code: scheduleValidationCodes.invalidIntervals,
          coversFullWeek: false,
          hasOverlap: false,
        };
      }
      if (from === to) {
        return {
          valid: false,
          code: scheduleValidationCodes.zeroDuration,
          coversFullWeek: false,
          hasOverlap: false,
        };
      }

      const duration =
        to > from ? to - from : MINUTES_PER_DAY - from + to;
      for (const day of groupDays) {
        const start = DAYS.indexOf(day) * MINUTES_PER_DAY + from;
        const end = start + duration;
        if (end <= MINUTES_PER_WEEK) {
          weeklySegments.push({ start, end });
        } else {
          weeklySegments.push({ start, end: MINUTES_PER_WEEK });
          weeklySegments.push({ start: 0, end: end - MINUTES_PER_WEEK });
        }
      }
    }
  }

  const analysis = analyzeSegments(weeklySegments, MINUTES_PER_WEEK);
  return {
    valid: analysis.valid,
    code: analysis.code,
    coversFullWeek: analysis.coversTarget,
    hasOverlap: analysis.hasOverlap,
  };
}

export function wouldScheduleLockExtensionContinuously(configuration) {
  return analyzeScheduleGroups(configuration).coversFullWeek;
}

export function isScheduleActiveAt(configuration, now = new Date()) {
  const groups = normalizeScheduleGroups(configuration);
  const currentDay = DAYS[now.getDay()];
  const previousDay = DAYS[(now.getDay() + DAYS.length - 1) % DAYS.length];
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  for (const group of groups) {
    if (!Array.isArray(group?.days) || !Array.isArray(group?.intervals)) continue;

    for (const interval of group.intervals) {
      const from = parseTime(interval?.from);
      const to = parseTime(interval?.to);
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

export function validateScheduleConfiguration(configuration = {}) {
  const analysis = analyzeScheduleGroups(configuration);
  if (!analysis.valid) return analysis;

  if (
    configuration.blockExtension &&
    wouldScheduleLockExtensionContinuously(configuration)
  ) {
    return {
      valid: false,
      code: scheduleValidationCodes.continuousExtensionLock,
      coversFullWeek: true,
      hasOverlap: false,
    };
  }

  return { ...analysis, code: null };
}

export function assertValidScheduleConfiguration(configuration) {
  const result = validateScheduleConfiguration(configuration);
  if (result.valid) return result;

  const error = new Error(result.code);
  error.code = result.code;
  throw error;
}
