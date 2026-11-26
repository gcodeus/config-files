/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export const WEEKLY_SCHEDULE_SCHEMA_VERSION = 2;
export const WEEKDAY_NAMES = Object.freeze([
  "Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat",
]);

const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const DAY_MINUTES = 24 * 60;
const WEEK_MINUTES = 7 * DAY_MINUTES;

function isObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function parseLocalTime(value) {
  if (!TIME_PATTERN.test(String(value ?? ""))) return null;
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

export function normalizeWeekdays(days) {
  return [...new Set((Array.isArray(days) ? days : []).map((day) => {
    if (typeof day === "string") return WEEKDAY_NAMES.indexOf(day.slice(0, 3));
    return Number(day);
  }).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6))]
    .sort((left, right) => left - right);
}

export function normalizeWeeklyRule(rule, { fallbackId = null } = {}) {
  if (!isObject(rule)) return null;
  const id = String(rule.id ?? fallbackId ?? "").trim();
  if (!id) return null;
  const days = normalizeWeekdays(rule.days);
  const allDay = rule.allDay === true;
  const startTime = allDay ? "00:00" : String(rule.startTime ?? "");
  const endTime = allDay ? "00:00" : String(rule.endTime ?? "");
  if (
    days.length === 0 ||
    parseLocalTime(startTime) === null ||
    parseLocalTime(endTime) === null ||
    (!allDay && startTime === endTime)
  ) return null;
  return {
    ...rule,
    id,
    days,
    startTime,
    endTime,
    allDay,
    enabled: rule.enabled !== false,
  };
}

function localDateAt(calendarDay, time) {
  const minutes = parseLocalTime(time) ?? 0;
  return new Date(
    calendarDay.getFullYear(),
    calendarDay.getMonth(),
    calendarDay.getDate(),
    Math.floor(minutes / 60),
    minutes % 60,
    0,
    0,
  );
}

function startOfLocalDay(date, offset = 0) {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + offset,
    0,
    0,
    0,
    0,
  );
}

export function getWeeklyRuleOccurrence(rule, calendarDay) {
  const normalized = normalizeWeeklyRule(rule);
  if (!normalized || !normalized.days.includes(calendarDay.getDay())) return null;
  if (normalized.allDay) {
    return {
      rule: normalized,
      startsAt: startOfLocalDay(calendarDay).getTime(),
      endsAt: startOfLocalDay(calendarDay, 1).getTime(),
    };
  }
  const startMinutes = parseLocalTime(normalized.startTime);
  const endMinutes = parseLocalTime(normalized.endTime);
  const startsAt = localDateAt(calendarDay, normalized.startTime).getTime();
  const endDay = startOfLocalDay(calendarDay, endMinutes < startMinutes ? 1 : 0);
  return {
    rule: normalized,
    startsAt,
    endsAt: localDateAt(endDay, normalized.endTime).getTime(),
  };
}

function nearbyOccurrences(rule, date, { futureDays = 8 } = {}) {
  const occurrences = [];
  for (let offset = -1; offset <= futureDays; offset += 1) {
    const occurrence = getWeeklyRuleOccurrence(rule, startOfLocalDay(date, offset));
    if (occurrence) occurrences.push(occurrence);
  }
  return occurrences;
}

export function isWeeklyRuleActive(rule, date = new Date()) {
  const timestamp = date.getTime();
  return nearbyOccurrences(rule, date, { futureDays: 0 }).some(
    ({ startsAt, endsAt }) => startsAt <= timestamp && timestamp < endsAt,
  );
}

export function resolveActiveWeeklyRules(rules, date = new Date()) {
  return (Array.isArray(rules) ? rules : [])
    .map((rule) => normalizeWeeklyRule(rule))
    .filter((rule) => rule?.enabled && isWeeklyRuleActive(rule, date))
    .sort((left, right) =>
      (left.createdAt ?? 0) - (right.createdAt ?? 0) ||
      left.id.localeCompare(right.id));
}

export function getNextWeeklyScheduleBoundary(rules, date = new Date()) {
  const now = date.getTime();
  let next = null;
  for (const rawRule of Array.isArray(rules) ? rules : []) {
    const rule = normalizeWeeklyRule(rawRule);
    if (!rule?.enabled) continue;
    for (const occurrence of nearbyOccurrences(rule, date)) {
      for (const boundary of [
        { at: occurrence.startsAt, type: "start", ruleId: rule.id },
        { at: occurrence.endsAt, type: "end", ruleId: rule.id },
      ]) {
        if (boundary.at <= now) continue;
        if (!next || boundary.at < next.at ||
            (boundary.at === next.at && boundary.type === "end")) {
          next = boundary;
        }
      }
    }
  }
  return next;
}

function weeklyIntervals(rule) {
  const normalized = normalizeWeeklyRule(rule);
  if (!normalized) return [];
  const start = parseLocalTime(normalized.startTime);
  const end = parseLocalTime(normalized.endTime);
  return normalized.days.map((day) => {
    const dayStart = day * DAY_MINUTES;
    if (normalized.allDay) {
      return { start: dayStart, end: dayStart + DAY_MINUTES, day };
    }
    return {
      start: dayStart + start,
      end: dayStart + (end < start ? DAY_MINUTES + end : end),
      day,
    };
  });
}

function intervalsOverlap(left, right) {
  return [-WEEK_MINUTES, 0, WEEK_MINUTES].some((shift) =>
    left.start < right.end + shift && right.start + shift < left.end);
}

export function findWeeklyScheduleConflict(candidate, existingRules) {
  const normalized = normalizeWeeklyRule(candidate);
  if (!normalized?.enabled) return null;
  const candidateIntervals = weeklyIntervals(normalized);
  for (const rawRule of Array.isArray(existingRules) ? existingRules : []) {
    const rule = normalizeWeeklyRule(rawRule);
    if (!rule?.enabled || rule.id === normalized.id) continue;
    for (const candidateInterval of candidateIntervals) {
      if (weeklyIntervals(rule).some((interval) =>
        intervalsOverlap(candidateInterval, interval))) {
        return { rule, day: candidateInterval.day };
      }
    }
  }
  return null;
}

export function convertScheduleGroupsToWeeklyRules(groups = []) {
  const rules = [];
  for (const [groupIndex, group] of groups.entries()) {
    for (const [intervalIndex, interval] of (group?.intervals ?? []).entries()) {
      const normalized = normalizeWeeklyRule({
        id: `scheduled-block-${groupIndex}-${intervalIndex}`,
        days: group.days,
        startTime: interval.startTime ?? interval.from,
        endTime: interval.endTime ?? interval.to ?? interval.until,
        allDay: interval.allDay === true,
        enabled: true,
        createdAt: groupIndex * 1_000 + intervalIndex,
      });
      if (normalized) rules.push(normalized);
    }
  }
  return rules;
}
