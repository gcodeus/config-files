/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst } from "../constants/storageKeys.js";
import {
  entryConfirmationDataEnum,
  sessionDurationDataEnum,
} from "../constants/enums.js";

export const SESSION_SCHEMA_VERSION = 2;
export const PASSIVE_SESSION_TIMEOUT_MINUTES = 15;
export const PREPARATION_TTL_MINUTES = 15;
export const SESSION_BOUNDARY_ALARM = "untrap-session-boundary-v2";

export const SESSION_PHASES = Object.freeze({
  preparing: "preparing",
  active: "active",
  cooldown: "cooldown",
});

export const SESSION_SOURCES = Object.freeze({
  default: "default",
  manual: "manual",
  environmentAsk: "environment_ask",
  environmentAuto: "environment_auto",
});

export const PREPARATION_STEPS = Object.freeze({
  entryConfirmation: "entry_confirmation",
  sessionSetup: "session_setup",
});

export const SESSION_ERROR_CODES = Object.freeze({
  alreadyStarted: "SESSION_ALREADY_STARTED",
  sessionIdRequired: "SESSION_ID_REQUIRED",
  staleSession: "STALE_SESSION",
  stalePreparation: "STALE_PREPARATION",
  environmentNotFound: "ENVIRONMENT_NOT_FOUND",
  cooldownActive: "COOLDOWN_ACTIVE",
  accessBlocked: "ACCESS_BLOCKED",
  invalidValues: "INVALID_SESSION_VALUES",
  invalidTransition: "INVALID_SESSION_TRANSITION",
});

function isObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function finiteTimestamp(value) {
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function positiveMinutes(value, maximum = 30 * 24 * 60) {
  return Number.isFinite(value) && value > 0 && value <= maximum
    ? Math.round(value)
    : null;
}

function nonNegativeMinutes(value, maximum = 30 * 24 * 60) {
  return Number.isFinite(value) && value >= 0 && value <= maximum
    ? Math.round(value)
    : 0;
}

function normalizeNullableMinutes(value, maximum) {
  if (value === null) return null;
  return positiveMinutes(value, maximum);
}

function objectAt(value, key) {
  return isObject(value?.[key]) ? value[key] : {};
}

export function createDefaultSessionConfig() {
  return {
    schemaVersion: SESSION_SCHEMA_VERSION,
    passiveSessionTimeoutMinutes: PASSIVE_SESSION_TIMEOUT_MINUTES,
    entryConfirmation: {
      enabled: false,
      message: "",
      countdownSeconds: 5,
      countdownStyle: "hidden",
      requirePrompt: false,
      confirmationPrompt: "",
    },
    duration: {
      enabled: false,
      defaultDurationMinutes: 20,
      defaultInactivityTimeoutMinutes: 15,
      defaultCooldownMinutes: 5,
      skipCooldownPrompt: "",
    },
  };
}

export function normalizeSessionConfig(value) {
  const defaults = createDefaultSessionConfig();
  const source = isObject(value) ? value : {};
  const entry = isObject(source.entryConfirmation)
    ? source.entryConfirmation
    : {};
  const duration = isObject(source.duration) ? source.duration : {};
  const countdownStyle = ["hidden", "subtle", "detailed"].includes(
    entry.countdownStyle,
  )
    ? entry.countdownStyle
    : defaults.entryConfirmation.countdownStyle;
  const rawDuration = duration.defaultDurationMinutes;
  const defaultDurationMinutes = rawDuration === null
    ? null
    : positiveMinutes(rawDuration, 24 * 60) ??
      defaults.duration.defaultDurationMinutes;
  const rawInactivity = duration.defaultInactivityTimeoutMinutes;
  const defaultInactivityTimeoutMinutes = rawInactivity === null
    ? null
    : positiveMinutes(rawInactivity, 24 * 60) ??
      defaults.duration.defaultInactivityTimeoutMinutes;
  const legacyEnglishEntryMessage =
    "Do you really want to open YouTube right now?";
  const normalizedEntryMessage = String(
    entry.message ?? defaults.entryConfirmation.message,
  ).trim().slice(0, 1_000);

  return {
    schemaVersion: SESSION_SCHEMA_VERSION,
    passiveSessionTimeoutMinutes:
      positiveMinutes(source.passiveSessionTimeoutMinutes, 24 * 60) ??
      defaults.passiveSessionTimeoutMinutes,
    entryConfirmation: {
      enabled: entry.enabled === true,
      message: normalizedEntryMessage === legacyEnglishEntryMessage
        ? ""
        : normalizedEntryMessage,
      countdownSeconds:
        nonNegativeMinutes(entry.countdownSeconds, 300),
      countdownStyle,
      requirePrompt: entry.requirePrompt === true,
      confirmationPrompt: String(entry.confirmationPrompt ?? "")
        .slice(0, 1000),
    },
    duration: {
      enabled: duration.enabled === true,
      defaultDurationMinutes,
      defaultInactivityTimeoutMinutes,
      defaultCooldownMinutes:
        nonNegativeMinutes(duration.defaultCooldownMinutes, 24 * 60),
      skipCooldownPrompt: String(duration.skipCooldownPrompt ?? "")
        .slice(0, 200),
    },
  };
}

export function deriveSessionConfigFromLegacy(systemState, existingConfig) {
  const defaults = normalizeSessionConfig(existingConfig);
  const page = objectAt(systemState, getConst.youtubePageState);
  const ui = objectAt(systemState, getConst.extensionUiState);
  const entry = objectAt(page, getConst.entryConfirmationData);
  const duration = objectAt(page, getConst.sessionDurationData);
  const rawDuration = duration[sessionDurationDataEnum.defaultSessionDuration];
  const rawInactivity = duration[sessionDurationDataEnum.defaultSessionTimeout];
  return normalizeSessionConfig({
    ...defaults,
    entryConfirmation: {
      ...defaults.entryConfirmation,
      enabled: ui[getConst.entryConfirmationToggleFeature] === true,
      message:
        entry[entryConfirmationDataEnum.attentionPromt] ??
        defaults.entryConfirmation.message,
      countdownSeconds:
        entry[entryConfirmationDataEnum.countDownTime] ??
        defaults.entryConfirmation.countdownSeconds,
      countdownStyle:
        entry[entryConfirmationDataEnum.preferLoader] ??
        defaults.entryConfirmation.countdownStyle,
      requirePrompt:
        entry[entryConfirmationDataEnum.promtActive] === true,
      confirmationPrompt:
        entry[entryConfirmationDataEnum.confirmActionPromt] ?? "",
    },
    duration: {
      ...defaults.duration,
      enabled: ui[getConst.sessionDurationToggleFeature] === true,
      defaultDurationMinutes:
        rawDuration === 0 ? null : rawDuration ??
          defaults.duration.defaultDurationMinutes,
      defaultInactivityTimeoutMinutes:
        rawInactivity ?? defaults.duration.defaultInactivityTimeoutMinutes,
      defaultCooldownMinutes:
        duration[sessionDurationDataEnum.defaultCooldownDuration] ??
        defaults.duration.defaultCooldownMinutes,
      skipCooldownPrompt:
        duration[sessionDurationDataEnum.skipCooldownPromt] ?? "",
    },
  });
}

export function createIdleSessionRuntime(revision = 0) {
  return {
    schemaVersion: SESSION_SCHEMA_VERSION,
    revision: Number.isInteger(revision) && revision >= 0 ? revision : 0,
    session: null,
    preparation: null,
    lastTransitionReason: "idle",
    updatedAt: null,
  };
}

function normalizeSession(session) {
  if (!isObject(session) || typeof session.id !== "string" || !session.id) {
    return null;
  }
  if (!Object.values(SESSION_PHASES).includes(session.phase)) return null;
  const createdAt = finiteTimestamp(session.createdAt);
  if (createdAt === null) return null;
  const normalized = {
    id: session.id,
    phase: session.phase,
    createdAt,
    startedAt: finiteTimestamp(session.startedAt),
    environmentId:
      typeof session.environmentId === "string" && session.environmentId
        ? session.environmentId
        : null,
    source: Object.values(SESSION_SOURCES).includes(session.source)
      ? session.source
      : SESSION_SOURCES.default,
    hasFeatureParticipation: session.hasFeatureParticipation === true,
    durationMinutes: normalizeNullableMinutes(session.durationMinutes, 24 * 60),
    durationEndsAt: finiteTimestamp(session.durationEndsAt),
    inactivityTimeoutMinutes: normalizeNullableMinutes(
      session.inactivityTimeoutMinutes,
      24 * 60,
    ),
    lastActivityAt: finiteTimestamp(session.lastActivityAt),
    inactivityEndsAt: finiteTimestamp(session.inactivityEndsAt),
    cooldownMinutes: nonNegativeMinutes(session.cooldownMinutes, 24 * 60),
    cooldownEndsAt: finiteTimestamp(session.cooldownEndsAt),
    cooldownSkipPrompt: String(session.cooldownSkipPrompt ?? "").slice(0, 200),
  };
  if (normalized.durationMinutes === null) {
    normalized.durationEndsAt = null;
  } else if (
    normalized.durationEndsAt === null &&
    normalized.startedAt !== null
  ) {
    normalized.durationEndsAt =
      normalized.startedAt + normalized.durationMinutes * 60 * 1_000;
  }
  if (normalized.inactivityTimeoutMinutes === null) {
    normalized.inactivityEndsAt = null;
  } else {
    if (normalized.lastActivityAt === null && normalized.startedAt !== null) {
      normalized.lastActivityAt = normalized.startedAt;
    }
    if (
      normalized.inactivityEndsAt === null &&
      normalized.lastActivityAt !== null
    ) {
      normalized.inactivityEndsAt =
        normalized.lastActivityAt +
        normalized.inactivityTimeoutMinutes * 60 * 1_000;
    }
  }
  if (normalized.phase === SESSION_PHASES.preparing) {
    normalized.startedAt = null;
    normalized.durationEndsAt = null;
    normalized.inactivityEndsAt = null;
    normalized.cooldownEndsAt = null;
  }
  return normalized;
}

function normalizePreparation(preparation, session) {
  if (
    !isObject(preparation) ||
    session?.phase !== SESSION_PHASES.preparing ||
    typeof preparation.id !== "string"
  ) return null;
  const plan = isObject(preparation.plan) ? preparation.plan : {};
  const step = Object.values(PREPARATION_STEPS).includes(preparation.step)
    ? preparation.step
    : PREPARATION_STEPS.sessionSetup;
  const pendingValues = isObject(preparation.pendingValues)
    ? {
        durationMinutes:
          preparation.pendingValues.durationInfinite === true
            ? null
            : positiveMinutes(
                preparation.pendingValues.durationMinutes,
                24 * 60,
              ),
        durationInfinite:
          preparation.pendingValues.durationInfinite === true,
        inactivityTimeoutMinutes: normalizeNullableMinutes(
          preparation.pendingValues.inactivityTimeoutMinutes,
          24 * 60,
        ),
        hasTemporaryDurationOverride:
          preparation.pendingValues.hasTemporaryDurationOverride === true,
        hasTemporaryInactivityOverride:
          preparation.pendingValues.hasTemporaryInactivityOverride === true,
      }
    : null;
  return {
    id: preparation.id,
    sessionId: session.id,
    createdAt: finiteTimestamp(preparation.createdAt) ?? session.createdAt,
    expiresAt: finiteTimestamp(preparation.expiresAt),
    step,
    entryConfirmed: preparation.entryConfirmed === true,
    selectedEnvironmentId:
      typeof preparation.selectedEnvironmentId === "string"
        ? preparation.selectedEnvironmentId
        : null,
    pendingValues,
    plan,
  };
}

export function normalizeSessionRuntime(value) {
  const source = isObject(value) ? value : {};
  let session = normalizeSession(source.session);
  let preparation = normalizePreparation(source.preparation, session);
  const invalidActive =
    session?.phase === SESSION_PHASES.active && (
      session.startedAt === null ||
      (session.durationMinutes !== null && session.durationEndsAt === null) ||
      (session.inactivityTimeoutMinutes !== null &&
        (session.lastActivityAt === null || session.inactivityEndsAt === null))
    );
  const invalidCooldown =
    session?.phase === SESSION_PHASES.cooldown &&
    (session.startedAt === null || session.cooldownEndsAt === null);
  const invalidPreparation =
    session?.phase === SESSION_PHASES.preparing &&
    (!preparation || preparation.expiresAt === null);
  if (invalidActive || invalidCooldown || invalidPreparation) {
    session = null;
    preparation = null;
  }
  return {
    schemaVersion: SESSION_SCHEMA_VERSION,
    revision:
      Number.isInteger(source.revision) && source.revision >= 0
        ? source.revision
        : 0,
    session,
    preparation,
    lastTransitionReason:
      typeof source.lastTransitionReason === "string"
        ? source.lastTransitionReason
        : "normalized",
    updatedAt: finiteTimestamp(source.updatedAt),
  };
}

export function createPreparationRuntime({
  runtime,
  sessionId,
  preparationId,
  plan,
  now,
}) {
  const current = normalizeSessionRuntime(runtime);
  const firstStep = plan.requiresEntryConfirmation
    ? PREPARATION_STEPS.entryConfirmation
    : PREPARATION_STEPS.sessionSetup;
  return {
    ...current,
    revision: current.revision + 1,
    session: {
      id: sessionId,
      phase: SESSION_PHASES.preparing,
      createdAt: now,
      startedAt: null,
      environmentId: null,
      source: plan.source ?? SESSION_SOURCES.default,
      hasFeatureParticipation: false,
      durationMinutes: null,
      durationEndsAt: null,
      inactivityTimeoutMinutes: null,
      lastActivityAt: null,
      inactivityEndsAt: null,
      cooldownMinutes: 0,
      cooldownEndsAt: null,
      cooldownSkipPrompt: "",
    },
    preparation: {
      id: preparationId,
      sessionId,
      createdAt: now,
      expiresAt: now + PREPARATION_TTL_MINUTES * 60 * 1_000,
      step: firstStep,
      entryConfirmed: !plan.requiresEntryConfirmation,
      selectedEnvironmentId: plan.environment?.environmentId ?? null,
      pendingValues: null,
      plan,
    },
    lastTransitionReason: "preparation-created",
    updatedAt: now,
  };
}

export function resolveSessionValues({
  config,
  environmentDefaults,
  temporaryValues,
}) {
  const normalizedConfig = normalizeSessionConfig(config);
  if (!normalizedConfig.duration.enabled) {
    return {
      durationMinutes: null,
      inactivityTimeoutMinutes:
        normalizedConfig.passiveSessionTimeoutMinutes,
      cooldownMinutes: 0,
    };
  }
  const env = isObject(environmentDefaults) ? environmentDefaults : {};
  const temporary = isObject(temporaryValues) ? temporaryValues : {};
  let durationMinutes = normalizedConfig.duration.defaultDurationMinutes;
  let inactivityTimeoutMinutes =
    normalizedConfig.duration.defaultInactivityTimeoutMinutes;
  const environmentDuration = env.durationInfinite === true
    ? null
    : normalizeNullableMinutes(env.durationMinutes, 24 * 60);
  if (env.durationInfinite === true || environmentDuration !== null) {
    durationMinutes = environmentDuration;
  }
  const environmentInactivity = normalizeNullableMinutes(
    env.inactivityTimeoutMinutes ?? env.timeoutMinutes,
    24 * 60,
  );
  if (environmentInactivity !== null) {
    inactivityTimeoutMinutes = environmentInactivity;
  }
  if (temporary.hasTemporaryDurationOverride === true) {
    if (temporary.durationInfinite === true) durationMinutes = null;
    else {
      const candidate = positiveMinutes(temporary.durationMinutes, 24 * 60);
      if (candidate === null) throw new Error(SESSION_ERROR_CODES.invalidValues);
      durationMinutes = candidate;
    }
  }
  if (temporary.hasTemporaryInactivityOverride === true ||
      temporary.hasTemporaryTimeoutOverride === true) {
    const raw = Object.hasOwn(temporary, "inactivityTimeoutMinutes")
      ? temporary.inactivityTimeoutMinutes : temporary.timeoutMinutes;
    if (raw === null) inactivityTimeoutMinutes = null;
    else {
      const candidate = positiveMinutes(raw, 24 * 60);
      if (candidate === null) throw new Error(SESSION_ERROR_CODES.invalidValues);
      inactivityTimeoutMinutes = candidate;
    }
  }
  return {
    durationMinutes,
    inactivityTimeoutMinutes,
    cooldownMinutes: normalizedConfig.duration.defaultCooldownMinutes,
    cooldownSkipPrompt: normalizedConfig.duration.skipCooldownPrompt,
  };
}

export function createActiveSession({
  session,
  values,
  environmentId,
  source,
  hasFeatureParticipation = false,
  now,
}) {
  const durationMinutes = values.durationMinutes;
  const inactivityTimeoutMinutes = values.inactivityTimeoutMinutes;
  return {
    ...session,
    phase: SESSION_PHASES.active,
    startedAt: now,
    environmentId: environmentId ?? null,
    source: source ?? session.source,
    hasFeatureParticipation: hasFeatureParticipation === true,
    durationMinutes,
    durationEndsAt:
      durationMinutes === null ? null : now + durationMinutes * 60 * 1_000,
    inactivityTimeoutMinutes,
    lastActivityAt: now,
    inactivityEndsAt:
      inactivityTimeoutMinutes === null
        ? null
        : now + inactivityTimeoutMinutes * 60 * 1_000,
    cooldownMinutes: values.cooldownMinutes,
    cooldownEndsAt: null,
    cooldownSkipPrompt: values.cooldownSkipPrompt ?? "",
  };
}

export function getSessionNextBoundary(runtime) {
  const state = normalizeSessionRuntime(runtime);
  const { session, preparation } = state;
  if (!session) return null;
  const candidates = [];
  if (session.phase === SESSION_PHASES.preparing && preparation?.expiresAt) {
    candidates.push({ at: preparation.expiresAt, type: "preparation_expired" });
  }
  if (session.phase === SESSION_PHASES.active) {
    if (session.durationEndsAt) {
      candidates.push({ at: session.durationEndsAt, type: "duration_expired" });
    }
    if (session.inactivityEndsAt) {
      candidates.push({ at: session.inactivityEndsAt, type: "inactivity_expired" });
    }
  }
  if (session.phase === SESSION_PHASES.cooldown && session.cooldownEndsAt) {
    candidates.push({ at: session.cooldownEndsAt, type: "cooldown_expired" });
  }
  return candidates.sort((left, right) => left.at - right.at)[0] ?? null;
}

export function advanceSessionRuntime(runtime, now) {
  let state = normalizeSessionRuntime(runtime);
  const boundary = getSessionNextBoundary(state);
  if (!boundary || boundary.at > now) return { runtime: state, changed: false };
  const session = state.session;
  if (session.phase === SESSION_PHASES.preparing) {
    return {
      runtime: {
        ...createIdleSessionRuntime(state.revision + 1),
        lastTransitionReason: boundary.type,
        updatedAt: now,
      },
      changed: true,
      transition: boundary.type,
    };
  }
  if (session.phase === SESSION_PHASES.active) {
    if (session.cooldownMinutes > 0) {
      state = {
        ...state,
        revision: state.revision + 1,
        session: {
          ...session,
          phase: SESSION_PHASES.cooldown,
          cooldownEndsAt:
            boundary.at + session.cooldownMinutes * 60 * 1_000,
        },
        preparation: null,
        lastTransitionReason: boundary.type,
        updatedAt: now,
      };
    } else {
      state = {
        ...createIdleSessionRuntime(state.revision + 1),
        lastTransitionReason: boundary.type,
        updatedAt: now,
      };
    }
    return { runtime: state, changed: true, transition: boundary.type };
  }
  return {
    runtime: {
      ...createIdleSessionRuntime(state.revision + 1),
      lastTransitionReason: boundary.type,
      updatedAt: now,
    },
    changed: true,
    transition: boundary.type,
  };
}

export function recordSessionActivity(runtime, activityAt) {
  const state = normalizeSessionRuntime(runtime);
  const session = state.session;
  if (
    session?.phase !== SESSION_PHASES.active ||
    session.inactivityTimeoutMinutes === null ||
    activityAt <= (session.lastActivityAt ?? 0)
  ) return { runtime: state, changed: false };
  return {
    runtime: {
      ...state,
      revision: state.revision + 1,
      session: {
        ...session,
        lastActivityAt: activityAt,
        inactivityEndsAt:
          activityAt + session.inactivityTimeoutMinutes * 60 * 1_000,
      },
      lastTransitionReason: "activity",
      updatedAt: activityAt,
    },
    changed: true,
  };
}
