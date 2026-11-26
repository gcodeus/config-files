/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createEnvironmentIdToken } from "./environmentModel.js";
import {
  findWeeklyScheduleConflict,
  getNextWeeklyScheduleBoundary,
  isWeeklyRuleActive,
  normalizeWeekdays,
  normalizeWeeklyRule,
  parseLocalTime,
  resolveActiveWeeklyRules,
} from "../schedule/weeklyScheduleEngine.js";

export const ENVIRONMENT_OPTIMIZATION_SCHEMA_VERSION = 1;
export const ENVIRONMENT_OPTIMIZATION_ALARM =
  "untrap-environment-optimization-boundary";

export const ENVIRONMENT_OPEN_MODES = Object.freeze({
  keep: "keep",
  ask: "ask",
  environment: "environment",
});

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function environmentTimeToMinutes(value) {
  return parseLocalTime(value);
}

export function createDefaultEnvironmentOptimizationSettings() {
  return {
    schemaVersion: ENVIRONMENT_OPTIMIZATION_SCHEMA_VERSION,
    onYouTubeOpen: { mode: ENVIRONMENT_OPEN_MODES.keep },
    scheduleRules: [],
  };
}

export function createDefaultEnvironmentAutomationRuntime() {
  return {
    activeScheduleRuleId: null,
    activeScheduleReturnToPreviousEnvironment: false,
    previousEnvironmentId: null,
    manualOverrideEnvironmentId: null,
    manualOverrideCreatedAt: null,
    manualOverrideScheduleRuleId: null,
    nextBoundaryAt: null,
    lastEvaluatedAt: null,
  };
}

export function createEnvironmentScheduleRuleId(
  idFactory = createEnvironmentIdToken,
  rules = [],
) {
  const ids = new Set(rules.map((rule) => rule.id));
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const id = `environment-schedule-${idFactory()}`;
    if (!ids.has(id)) return id;
  }
  throw new Error("environment_schedule_id_generation_failed");
}

export function normalizeEnvironmentScheduleRule(
  rule,
  { now = Date.now(), fallbackId = null } = {},
) {
  if (!isPlainObject(rule)) return null;
  const id = String(rule.id ?? fallbackId ?? "").trim();
  if (!id) return null;
  const environmentId = String(rule.environmentId ?? "").trim();
  const createdAt = Number.isFinite(rule.createdAt) ? rule.createdAt : now;
  const normalizedSchedule = normalizeWeeklyRule({
    ...rule,
    id,
    days: normalizeWeekdays(rule.days),
    startTime: parseLocalTime(rule.startTime) === null ? "09:00" : rule.startTime,
    endTime: parseLocalTime(rule.endTime) === null ? "17:00" : rule.endTime,
  });
  if (!normalizedSchedule) return null;
  return {
    ...normalizedSchedule,
    environmentId,
    returnToPreviousEnvironment:
      rule.returnToPreviousEnvironment !== false,
    createdAt,
    updatedAt: Number.isFinite(rule.updatedAt) ? rule.updatedAt : createdAt,
  };
}

export function getEnvironmentScheduleValidationError(
  rule,
  { environmentIds = null } = {},
) {
  if (!isPlainObject(rule) || !String(rule.environmentId ?? "").trim()) {
    return "environment_schedule_environment_required";
  }
  if (
    environmentIds instanceof Set &&
    !environmentIds.has(String(rule.environmentId))
  ) {
    return "environment_schedule_environment_missing";
  }
  if (normalizeWeekdays(rule.days).length === 0) {
    return "environment_schedule_days_required";
  }
  if (rule.allDay === true) return null;
  const start = environmentTimeToMinutes(rule.startTime);
  const end = environmentTimeToMinutes(rule.endTime);
  if (start === null || end === null) {
    return "environment_schedule_time_invalid";
  }
  if (start === end) return "environment_schedule_time_range_empty";
  return null;
}

export function findEnvironmentScheduleConflict(candidate, existingRules) {
  return findWeeklyScheduleConflict(candidate, existingRules);
}

export function normalizeEnvironmentOptimizationSettings({
  settings,
  environmentIds,
  now = Date.now(),
}) {
  const availableIds = environmentIds instanceof Set
    ? environmentIds
    : new Set(environmentIds ?? []);
  const source = isPlainObject(settings) ? settings : {};
  const storedOpen = isPlainObject(source.onYouTubeOpen)
    ? source.onYouTubeOpen
    : {};
  const requestedMode = Object.values(ENVIRONMENT_OPEN_MODES).includes(
    storedOpen.mode,
  )
    ? storedOpen.mode
    : ENVIRONMENT_OPEN_MODES.keep;
  const openEnvironmentId = String(storedOpen.environmentId ?? "").trim();
  const onYouTubeOpen =
    requestedMode === ENVIRONMENT_OPEN_MODES.environment &&
    availableIds.has(openEnvironmentId)
      ? { mode: requestedMode, environmentId: openEnvironmentId }
      : requestedMode === ENVIRONMENT_OPEN_MODES.ask
        ? { mode: requestedMode }
        : { mode: ENVIRONMENT_OPEN_MODES.keep };

  const seen = new Set();
  const scheduleRules = [];
  for (const value of Array.isArray(source.scheduleRules)
    ? source.scheduleRules
    : []) {
    const rule = normalizeEnvironmentScheduleRule(value, { now });
    if (!rule || seen.has(rule.id) || !availableIds.has(rule.environmentId)) {
      continue;
    }
    if (getEnvironmentScheduleValidationError(rule, { environmentIds: availableIds })) {
      continue;
    }
    seen.add(rule.id);
    scheduleRules.push(rule);
  }

  return {
    schemaVersion: ENVIRONMENT_OPTIMIZATION_SCHEMA_VERSION,
    onYouTubeOpen,
    scheduleRules,
  };
}

export function normalizeEnvironmentAutomationRuntime(runtime) {
  const defaults = createDefaultEnvironmentAutomationRuntime();
  const source = isPlainObject(runtime) ? runtime : {};
  const optionalString = (value) =>
    typeof value === "string" && value.trim() ? value.trim() : null;
  const optionalTimestamp = (value) =>
    Number.isFinite(value) && value >= 0 ? value : null;
  return {
    ...defaults,
    activeScheduleRuleId: optionalString(source.activeScheduleRuleId),
    activeScheduleReturnToPreviousEnvironment:
      source.activeScheduleReturnToPreviousEnvironment === true,
    previousEnvironmentId: optionalString(source.previousEnvironmentId),
    manualOverrideEnvironmentId: optionalString(
      source.manualOverrideEnvironmentId,
    ),
    manualOverrideCreatedAt: optionalTimestamp(source.manualOverrideCreatedAt),
    manualOverrideScheduleRuleId: optionalString(
      source.manualOverrideScheduleRuleId,
    ),
    nextBoundaryAt: optionalTimestamp(source.nextBoundaryAt),
    lastEvaluatedAt: optionalTimestamp(source.lastEvaluatedAt),
  };
}

export function isEnvironmentScheduleRuleActive(rule, date = new Date()) {
  return isWeeklyRuleActive(rule, date);
}

export function resolveActiveEnvironmentScheduleRule(rules, date = new Date()) {
  return resolveActiveWeeklyRules(rules, date)[0] ?? null;
}

export function getNextEnvironmentScheduleBoundary(
  rules,
  date = new Date(),
) {
  return getNextWeeklyScheduleBoundary(rules, date);
}
