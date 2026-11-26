/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst, getConstNotSyncing } from "../constants/storageKeys.js";
import {
  sessionDurationDataEnum,
  sessionDurationSessionVariantsEnum,
} from "../constants/enums.js";

export const DEFAULT_SESSION_DURATION_MINUTES = 20;
export const DEFAULT_SESSION_TIMEOUT_MINUTES = 15;
export const MAX_SESSION_DURATION_MINUTES = 1440;
export const MAX_SESSION_TIMEOUT_MINUTES = 120;
export const ENVIRONMENT_SESSION_SOURCE = "environment";

function isObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function objectAt(value, key) {
  return isObject(value?.[key]) ? value[key] : {};
}

function normalizeDurationMinutes(value) {
  return Number.isInteger(value) &&
    value > 0 &&
    value <= MAX_SESSION_DURATION_MINUTES
    ? value
    : null;
}

function normalizeTimeoutMinutes(value) {
  return Number.isInteger(value) &&
    value > 0 &&
    value <= MAX_SESSION_TIMEOUT_MINUTES
    ? value
    : null;
}

export function normalizeEnvironmentSessionDefaults(value) {
  if (!isObject(value)) return undefined;
  const normalized = {};
  if (value.durationInfinite === true) {
    normalized.durationMinutes = null;
    normalized.durationInfinite = true;
  } else {
    const durationMinutes = normalizeDurationMinutes(value.durationMinutes);
    if (durationMinutes !== null) {
      normalized.durationMinutes = durationMinutes;
      normalized.durationInfinite = false;
    }
  }
  const inactivityTimeoutMinutes = normalizeTimeoutMinutes(
    value.inactivityTimeoutMinutes ?? value.timeoutMinutes,
  );
  if (inactivityTimeoutMinutes !== null) {
    normalized.inactivityTimeoutMinutes = inactivityTimeoutMinutes;
  }
  return Object.keys(normalized).length > 0 ? normalized : undefined;
}

export function getGlobalSessionDefaults(systemState) {
  const youtubePageState = objectAt(systemState, getConst.youtubePageState);
  const data = objectAt(youtubePageState, getConst.sessionDurationData);
  const rawDuration = data[sessionDurationDataEnum.defaultSessionDuration];
  const durationInfinite = rawDuration === 0;
  const durationMinutes = durationInfinite
    ? null
    : normalizeDurationMinutes(rawDuration) ??
      DEFAULT_SESSION_DURATION_MINUTES;
  return {
    durationMinutes,
    durationInfinite,
    timeoutMinutes:
      normalizeTimeoutMinutes(
        data[sessionDurationDataEnum.defaultSessionTimeout],
      ) ?? DEFAULT_SESSION_TIMEOUT_MINUTES,
  };
}

export function resolveEnvironmentSessionValues({
  environment,
  globalDefaults,
  temporaryValues,
} = {}) {
  const global = {
    durationMinutes:
      normalizeDurationMinutes(globalDefaults?.durationMinutes) ??
      DEFAULT_SESSION_DURATION_MINUTES,
    durationInfinite: globalDefaults?.durationInfinite === true,
    timeoutMinutes:
      normalizeTimeoutMinutes(globalDefaults?.timeoutMinutes) ??
      DEFAULT_SESSION_TIMEOUT_MINUTES,
  };
  if (global.durationInfinite) global.durationMinutes = null;

  const environmentDefaults = normalizeEnvironmentSessionDefaults(
    environment?.sessionDefaults,
  );
  const resolved = { ...global };
  if (environmentDefaults) {
    if (environmentDefaults.durationInfinite === true) {
      resolved.durationMinutes = null;
      resolved.durationInfinite = true;
    } else if (environmentDefaults.durationMinutes !== undefined) {
      resolved.durationMinutes = environmentDefaults.durationMinutes;
      resolved.durationInfinite = false;
    }
    if (environmentDefaults.inactivityTimeoutMinutes !== undefined) {
      resolved.timeoutMinutes = environmentDefaults.inactivityTimeoutMinutes;
    }
  }

  if (temporaryValues?.hasTemporaryDurationOverride === true) {
    if (temporaryValues.durationInfinite === true) {
      resolved.durationMinutes = null;
      resolved.durationInfinite = true;
    } else {
      const temporaryDuration = normalizeDurationMinutes(
        temporaryValues.durationMinutes,
      );
      if (temporaryDuration !== null) {
        resolved.durationMinutes = temporaryDuration;
        resolved.durationInfinite = false;
      }
    }
  }
  if (temporaryValues?.hasTemporaryTimeoutOverride === true) {
    const temporaryTimeout = normalizeTimeoutMinutes(
      temporaryValues.timeoutMinutes,
    );
    if (temporaryTimeout !== null) resolved.timeoutMinutes = temporaryTimeout;
  }
  return resolved;
}

export function normalizeSessionStartValues(value) {
  if (!isObject(value)) return null;
  const durationInfinite = value.durationInfinite === true;
  const durationMinutes = durationInfinite
    ? null
    : normalizeDurationMinutes(value.durationMinutes);
  const timeoutMinutes = normalizeTimeoutMinutes(
    value.inactivityTimeoutMinutes ?? value.timeoutMinutes,
  );
  if ((!durationInfinite && durationMinutes === null) || timeoutMinutes === null) {
    return null;
  }
  return { durationMinutes, durationInfinite, timeoutMinutes };
}

export function getSessionLifecycleState(systemState, localState = {}) {
  const youtubePageState = objectAt(systemState, getConst.youtubePageState);
  const data = objectAt(youtubePageState, getConst.sessionDurationData);
  const active = Boolean(
    data[sessionDurationDataEnum.sessionLifecycleActive] &&
      data[sessionDurationDataEnum.sessionDurationType] ===
        sessionDurationSessionVariantsEnum.active,
  );
  return {
    active,
    source: data[sessionDurationDataEnum.sessionLifecycleSource] ?? null,
    durationMinutes:
      data[sessionDurationDataEnum.activeSessionDuration] ?? null,
    durationInfinite:
      data[sessionDurationDataEnum.activeSessionDuration] === 0,
    timeoutMinutes:
      data[sessionDurationDataEnum.activeSessionTimeout] ?? null,
    durationDeadline:
      localState[getConstNotSyncing.sessionLifecycleDurationDeadline] ?? 0,
    timeoutDeadline:
      localState[getConstNotSyncing.sessionLifecycleTimeoutDeadline] ?? 0,
    lastActivityAt:
      localState[getConstNotSyncing.sessionLifecycleLastActivityAt] ?? 0,
  };
}

export function isExistingSessionActive(systemState) {
  const youtubePageState = objectAt(systemState, getConst.youtubePageState);
  const data = objectAt(youtubePageState, getConst.sessionDurationData);
  return (
    data[sessionDurationDataEnum.sessionDurationType] ===
    sessionDurationSessionVariantsEnum.active
  );
}
