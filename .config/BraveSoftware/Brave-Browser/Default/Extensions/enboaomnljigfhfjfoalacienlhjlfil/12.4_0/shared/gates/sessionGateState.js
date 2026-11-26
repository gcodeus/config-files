/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import {
  PREPARATION_STEPS,
  SESSION_PHASES,
  normalizeSessionRuntime,
} from "../sessions/sessionV2Model.js";

export const SESSION_GATE_SCHEMA_VERSION = 2;
export const SESSION_GATE_TYPES = Object.freeze({
  none: "none",
  temporaryBlock: "temporary_block",
  scheduledBlock: "scheduled_block",
  cooldown: "cooldown",
  entryConfirmation: "entry_confirmation",
  sessionSetup: "session_setup",
});

// This array is the only business-level fullscreen priority definition.
export const SESSION_GATE_PRIORITY = Object.freeze([
  SESSION_GATE_TYPES.temporaryBlock,
  SESSION_GATE_TYPES.scheduledBlock,
  SESSION_GATE_TYPES.cooldown,
  SESSION_GATE_TYPES.entryConfirmation,
  SESSION_GATE_TYPES.sessionSetup,
  SESSION_GATE_TYPES.none,
]);

export function createNoGateState(revision = 0) {
  return {
    schemaVersion: SESSION_GATE_SCHEMA_VERSION,
    revision,
    type: SESSION_GATE_TYPES.none,
    resolvedAt: null,
  };
}

export function resolveSessionGateState({
  accessRuntime,
  sessionRuntime,
  now = Date.now(),
}) {
  const access = accessRuntime ?? {};
  const temporary = access.temporaryBlock;
  const scheduled = access.scheduledBlock;
  const runtime = normalizeSessionRuntime(sessionRuntime);
  const revision = Math.max(access.revision ?? 0, runtime.revision ?? 0);
  const candidates = {
    [SESSION_GATE_TYPES.temporaryBlock]:
      temporary && temporary.endsAt > now ? {
      schemaVersion: SESSION_GATE_SCHEMA_VERSION,
      revision,
      type: SESSION_GATE_TYPES.temporaryBlock,
      startedAt: temporary.startedAt,
      endsAt: temporary.endsAt,
      resolvedAt: now,
    } : null,
    [SESSION_GATE_TYPES.scheduledBlock]: scheduled?.active === true ? {
      schemaVersion: SESSION_GATE_SCHEMA_VERSION,
      revision,
      type: SESSION_GATE_TYPES.scheduledBlock,
      ruleIds: [...(scheduled.activeRuleIds ?? [])],
      nextBoundaryAt: scheduled.nextBoundaryAt ?? null,
      resolvedAt: now,
    } : null,
    [SESSION_GATE_TYPES.cooldown]:
      runtime.session?.phase === SESSION_PHASES.cooldown ? {
      schemaVersion: SESSION_GATE_SCHEMA_VERSION,
      revision,
      type: SESSION_GATE_TYPES.cooldown,
      sessionId: runtime.session.id,
      endsAt: runtime.session.cooldownEndsAt,
      skipPrompt: runtime.session.cooldownSkipPrompt ?? "",
      resolvedAt: now,
    } : null,
    [SESSION_GATE_TYPES.entryConfirmation]:
      runtime.session?.phase === SESSION_PHASES.preparing &&
      runtime.preparation?.step === PREPARATION_STEPS.entryConfirmation ? {
      schemaVersion: SESSION_GATE_SCHEMA_VERSION,
      revision,
      type: SESSION_GATE_TYPES.entryConfirmation,
      preparationId: runtime.preparation.id,
      entry: runtime.preparation.plan?.entry ?? {},
      entryAvailableAt:
        runtime.preparation.createdAt +
        Math.max(
          0,
          Number(runtime.preparation.plan?.entry?.countdownSeconds) || 0,
        ) * 1_000,
      resolvedAt: now,
    } : null,
    [SESSION_GATE_TYPES.sessionSetup]:
      runtime.session?.phase === SESSION_PHASES.preparing ? {
      schemaVersion: SESSION_GATE_SCHEMA_VERSION,
      revision,
      type: SESSION_GATE_TYPES.sessionSetup,
      preparationId: runtime.preparation?.id ?? null,
      plan: runtime.preparation?.plan ?? {},
      selectedEnvironmentId:
        runtime.preparation?.selectedEnvironmentId ?? null,
      pendingValues: runtime.preparation?.pendingValues ?? null,
      resolvedAt: now,
    } : null,
    [SESSION_GATE_TYPES.none]: {
      ...createNoGateState(revision),
      resolvedAt: now,
    },
  };
  for (const type of SESSION_GATE_PRIORITY) {
    if (candidates[type]) return candidates[type];
  }
  return candidates[SESSION_GATE_TYPES.none];
}
