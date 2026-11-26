/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import {
  convertScheduleGroupsToWeeklyRules,
  getNextWeeklyScheduleBoundary,
  normalizeWeeklyRule,
  resolveActiveWeeklyRules,
} from "../schedule/weeklyScheduleEngine.js";

export const ACCESS_POLICY_SCHEMA_VERSION = 2;
export const ACCESS_BOUNDARY_ALARM = "untrap-access-boundary-v2";

export function createDefaultAccessPolicyConfig() {
  return {
    schemaVersion: ACCESS_POLICY_SCHEMA_VERSION,
    scheduledBlock: {
      enabled: false,
      blockExtension: false,
      rules: [],
    },
  };
}

export function createDefaultAccessPolicyRuntime(revision = 0) {
  return {
    schemaVersion: ACCESS_POLICY_SCHEMA_VERSION,
    revision,
    temporaryBlock: null,
    scheduledBlock: {
      active: false,
      activeRuleIds: [],
      nextBoundaryAt: null,
    },
    updatedAt: null,
  };
}

export function normalizeAccessPolicyConfig(value) {
  const source = value?.scheduledBlock ?? {};
  const rules = (Array.isArray(source.rules) ? source.rules : [])
    .map((rule) => normalizeWeeklyRule(rule))
    .filter(Boolean);
  return {
    schemaVersion: ACCESS_POLICY_SCHEMA_VERSION,
    scheduledBlock: {
      enabled: source.enabled === true,
      blockExtension: source.blockExtension === true,
      rules,
    },
  };
}

export function normalizeAccessPolicyRuntime(value) {
  const defaults = createDefaultAccessPolicyRuntime();
  const source = value ?? {};
  const temporary = source.temporaryBlock;
  const temporaryBlock =
    temporary &&
    Number.isFinite(temporary.startedAt) &&
    Number.isFinite(temporary.endsAt) &&
    temporary.endsAt > temporary.startedAt
      ? {
          startedAt: temporary.startedAt,
          endsAt: temporary.endsAt,
          blockExtension: temporary.blockExtension === true,
        }
      : null;
  const scheduled = source.scheduledBlock ?? {};
  return {
    schemaVersion: ACCESS_POLICY_SCHEMA_VERSION,
    revision:
      Number.isInteger(source.revision) && source.revision >= 0
        ? source.revision
        : defaults.revision,
    temporaryBlock,
    scheduledBlock: {
      active: scheduled.active === true,
      activeRuleIds: Array.isArray(scheduled.activeRuleIds)
        ? scheduled.activeRuleIds.filter((id) => typeof id === "string")
        : [],
      nextBoundaryAt:
        Number.isFinite(scheduled.nextBoundaryAt)
          ? scheduled.nextBoundaryAt
          : null,
    },
    updatedAt: Number.isFinite(source.updatedAt) ? source.updatedAt : null,
  };
}

export function evaluateAccessPolicy({ config, runtime, now }) {
  const normalizedConfig = normalizeAccessPolicyConfig(config);
  const current = normalizeAccessPolicyRuntime(runtime);
  const date = new Date(now);
  const scheduledRules = normalizedConfig.scheduledBlock.enabled
    ? normalizedConfig.scheduledBlock.rules
    : [];
  const activeRules = resolveActiveWeeklyRules(scheduledRules, date);
  const nextBoundary = getNextWeeklyScheduleBoundary(scheduledRules, date);
  const temporaryBlock = current.temporaryBlock?.endsAt > now
    ? current.temporaryBlock
    : null;
  const scheduledBlock = {
    active: activeRules.length > 0,
    activeRuleIds: activeRules.map((rule) => rule.id),
    nextBoundaryAt: nextBoundary?.at ?? null,
  };
  const stateChanged =
    JSON.stringify(current.temporaryBlock) !== JSON.stringify(temporaryBlock) ||
    JSON.stringify(current.scheduledBlock) !== JSON.stringify(scheduledBlock);
  const next = {
    ...current,
    revision: current.revision + (stateChanged ? 1 : 0),
    temporaryBlock,
    scheduledBlock,
    updatedAt: stateChanged ? now : current.updatedAt,
  };
  return {
    runtime: next,
    activeRestriction: temporaryBlock
      ? { type: "temporary_block", endsAt: temporaryBlock.endsAt }
      : activeRules.length > 0
        ? {
            type: "scheduled_block",
            ruleIds: activeRules.map((rule) => rule.id),
          }
        : null,
    nextBoundaryAt: [temporaryBlock?.endsAt, nextBoundary?.at]
      .filter((value) => Number.isFinite(value) && value > now)
      .sort((left, right) => left - right)[0] ?? null,
  };
}

export function createAccessConfigFromLegacy({ active, blockExtension, groups }) {
  return normalizeAccessPolicyConfig({
    scheduledBlock: {
      enabled: active === true,
      blockExtension: blockExtension === true,
      rules: convertScheduleGroupsToWeeklyRules(groups),
    },
  });
}
