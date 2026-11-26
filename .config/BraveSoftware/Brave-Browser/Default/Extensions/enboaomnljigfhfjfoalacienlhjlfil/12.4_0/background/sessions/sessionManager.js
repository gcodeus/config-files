/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { resolveSessionGateInRepository } from "../gates/sessionGateCoordinator.js";
import { getConst } from "../../shared/constants/storageKeys.js";
import {
  ENVIRONMENT_OPEN_MODES,
  normalizeEnvironmentOptimizationSettings,
  normalizeEnvironmentAutomationRuntime,
  resolveActiveEnvironmentScheduleRule,
} from "../../shared/environments/environmentOptimizationModel.js";
import {
  PREPARATION_STEPS,
  SESSION_BOUNDARY_ALARM,
  SESSION_ERROR_CODES,
  SESSION_PHASES,
  SESSION_SOURCES,
  advanceSessionRuntime,
  createActiveSession,
  createIdleSessionRuntime,
  createPreparationRuntime,
  deriveSessionConfigFromLegacy,
  getSessionNextBoundary,
  normalizeSessionConfig,
  normalizeSessionRuntime,
  recordSessionActivity,
  resolveSessionValues,
} from "../../shared/sessions/sessionV2Model.js";
import {
  ENVIRONMENT_ACTIVATION_SOURCES,
  activateEnvironmentInRepository,
} from "../environments/environmentActivation.js";

export const GLOBAL_ACTIVITY_WRITE_DELTA_MS = 5_000;
const DERIVED_RECOVERY_ATTEMPTS = 2;

function createId(prefix, cryptoApi = globalThis.crypto) {
  const token = typeof cryptoApi?.randomUUID === "function"
    ? cryptoApi.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${token}`;
}

function structuredError(code, details = {}) {
  const error = new Error(code);
  error.code = code;
  error.publicDetails = details;
  return error;
}

function requireSessionId(sessionId) {
  if (typeof sessionId !== "string" || !sessionId) {
    throw structuredError(SESSION_ERROR_CODES.sessionIdRequired);
  }
  return sessionId;
}

function publicEnvironment(environment) {
  return {
    id: environment.id,
    name: environment.name,
    ...(environment.sessionDefaults
      ? { sessionDefaults: environment.sessionDefaults }
      : {}),
  };
}

function configFromPreparationPlan(plan) {
  const time = plan?.time ?? {};
  const globals = time.globalDefaults ?? {};
  return normalizeSessionConfig({
    passiveSessionTimeoutMinutes: time.passiveSessionTimeoutMinutes,
    entryConfirmation: plan?.entry,
    duration: {
      enabled: time.explicitTimeControlsEnabled === true,
      defaultDurationMinutes: globals.durationMinutes,
      defaultInactivityTimeoutMinutes: globals.inactivityTimeoutMinutes,
      defaultCooldownMinutes: globals.cooldownMinutes,
      skipCooldownPrompt: time.cooldownSkipPrompt ?? "",
    },
  });
}

function planHasFeatureParticipation(plan) {
  return plan?.requiresEntryConfirmation === true ||
    plan?.time?.explicitTimeControlsEnabled === true ||
    plan?.source === SESSION_SOURCES.environmentAsk ||
    plan?.source === SESSION_SOURCES.environmentAuto;
}

function reconcileSessionFeatures(runtime, config, now) {
  const session = runtime.session;
  const preparation = runtime.preparation;
  if (
    session?.phase !== SESSION_PHASES.preparing ||
    !preparation
  ) {
    if (
      session?.phase === SESSION_PHASES.cooldown &&
      config.duration.enabled !== true
    ) {
      return {
        ...createIdleSessionRuntime(runtime.revision + 1),
        lastTransitionReason: "session-duration-disabled",
        updatedAt: now,
      };
    }
    return runtime;
  }

  const plan = preparation.plan ?? {};
  const entryWasRemoved =
    plan.requiresEntryConfirmation === true &&
    config.entryConfirmation.enabled !== true;
  const durationWasRemoved =
    plan.time?.explicitTimeControlsEnabled === true &&
    config.duration.enabled !== true;
  const entryMessageChanged =
    preparation.step === PREPARATION_STEPS.entryConfirmation &&
    plan.requiresEntryConfirmation === true &&
    config.entryConfirmation.enabled === true &&
    plan.entry?.message !== config.entryConfirmation.message;
  if (!entryWasRemoved && !durationWasRemoved && !entryMessageChanged) return runtime;

  const requiresEntryConfirmation =
    plan.requiresEntryConfirmation === true &&
    config.entryConfirmation.enabled === true;
  const explicitTimeControlsEnabled =
    plan.time?.explicitTimeControlsEnabled === true &&
    config.duration.enabled === true;
  const requiresSetup =
    plan.environment?.mode === ENVIRONMENT_OPEN_MODES.ask ||
    explicitTimeControlsEnabled;
  const entryConfirmed =
    preparation.entryConfirmed === true || !requiresEntryConfirmation;

  if (!requiresSetup && entryConfirmed) {
    return {
      ...createIdleSessionRuntime(runtime.revision + 1),
      lastTransitionReason: "session-feature-disabled",
      updatedAt: now,
    };
  }

  const nextPreparation = {
    ...preparation,
    entryConfirmed,
    step:
      preparation.step === PREPARATION_STEPS.entryConfirmation &&
      !requiresEntryConfirmation
        ? PREPARATION_STEPS.sessionSetup
        : preparation.step,
    plan: {
      ...plan,
      requiresEntryConfirmation,
      requiresSetup,
      entry: entryWasRemoved
        ? { ...(plan.entry ?? {}), enabled: false }
        : entryMessageChanged
          ? { ...plan.entry, message: config.entryConfirmation.message }
          : plan.entry,
      time: {
        ...(plan.time ?? {}),
        explicitTimeControlsEnabled,
      },
    },
  };
  return {
    ...runtime,
    revision: runtime.revision + 1,
    preparation: nextPreparation,
    lastTransitionReason: "session-features-reconciled",
    updatedAt: now,
  };
}

export function createSessionManager({
  browserApi,
  repository,
  accessPolicyManager,
  onStateChanged = null,
  rebuildRuntimeSnapshot = null,
  clock = { now: () => Date.now() },
  idFactory = createId,
  scheduleRecovery = (task) => queueMicrotask(task),
}) {
  if (!repository.transaction) throw new Error("session_storage_transaction_required");
  let queue = Promise.resolve();
  let effectQueue = Promise.resolve();
  let recoveryQueued = false;
  let pendingRecovery = null;
  const commandReconcileOptions = Object.freeze({
    notifyWhenUnchanged: false,
    syncWhenUnchanged: false,
  });

  function serialize(task) {
    const operation = async () => {
      let scope;
      let commandError;
      const result = await repository.transaction(async view => {
        scope = { repository: view };
        const before = await view.getAll();
        let result;
        try {
          result = await task(scope);
        } catch (error) {
          if (!error?.code || !error.publicDetails) throw error;
          // Reject the UI command, retaining only clock-based reconciliation.
          // A stale command must not leave an expired session/preparation live.
          // Clear/set operate on the private buffer, never on browser storage.
          await view.clear();
          await view.set(before);
          scope = { repository: view };
          await reconcileInternal(scope, "rejected-command", commandReconcileOptions);
          if (accessPolicyManager.prepareRestriction) await getCurrentRestriction(scope);
          commandError = error;
        }
        if (scope.effect || scope.accessEffects) {
          const gate = await resolveSessionGateInRepository(view, `session-${scope.effect?.reason ?? "access-check"}`, clock);
          if (result && Object.hasOwn(result, "gate")) result.gate = gate;
        }
        return result;
      });
      const warnings = [];
      if (scope.accessEffects) {
        try { await scope.accessEffects(); }
        catch (error) {
          console.error("Session access effects failed after commit", error);
          warnings.push("ACCESS_SYNC_FAILED");
        }
      }
      if (scope.effect) {
        warnings.push(...await synchronizeAfterCommit(scope.effect.reason, scope.effect));
      }
      if (scope.snapshotReason) {
        try { await rebuildRuntimeSnapshot?.(scope.snapshotReason); }
        catch (error) {
          console.error("Session runtime snapshot refresh failed after commit", error);
          warnings.push("SNAPSHOT_SYNC_FAILED");
        }
      }
      if (commandError) throw commandError;
      return warnings.length && result?.ok === true ? { ...result, warnings: [...new Set(warnings)] } : result;
    };
    const next = queue.then(operation, operation);
    queue = next.catch(() => undefined);
    return next;
  }

  function deferSessionEffects(scope, reason, { sync = true, notify = true } = {}) {
    scope.effect = { reason, sync: scope.effect?.sync || sync, notify: scope.effect?.notify || notify };
  }

  async function getCurrentRestriction(scope) {
    if (accessPolicyManager.prepareRestriction) {
      const prepared = await accessPolicyManager.prepareRestriction(scope.repository);
      scope.accessEffects = prepared.afterCommit ?? scope.accessEffects;
      return prepared.restriction;
    }
    // Pure injected policy readers remain useful in isolated state-machine tests.
    return accessPolicyManager.getCurrentRestriction();
  }

  async function readStore(scope) {
    const { repository } = scope;
    return await repository.get([
      getConst.sessionArchitectureConfig,
      getConst.sessionRuntime,
      getConst.environmentState,
      getConst.environmentOptimizationSettings,
      getConst.environmentAutomationRuntime,
      getConst.optionsState,
      getConst.system,
    ]);
  }

  async function syncAlarm(runtime) {
    const boundary = getSessionNextBoundary(runtime);
    if (!boundary) {
      await browserApi.alarms?.clear?.(SESSION_BOUNDARY_ALARM);
      return;
    }
    await browserApi.alarms?.create?.(SESSION_BOUNDARY_ALARM, {
      when: Math.max(boundary.at, clock.now() + 100),
    });
  }

  function synchronizeDerivedState(reason, options) {
    const next = effectQueue.then(() => publishCurrentDerivedState(reason, options));
    effectQueue = next.catch(() => undefined);
    return next;
  }

  async function publishCurrentDerivedState(reason, { sync = true, notify = true } = {}) {
    const current = await repository.get(getConst.sessionRuntime);
    const runtime = normalizeSessionRuntime(current[getConst.sessionRuntime]);
    const warnings = [];
    try {
      if (sync) await syncAlarm(runtime);
    } catch (error) {
      warnings.push({ code: "ALARM_SYNC_FAILED", error });
    }
    try {
      if (notify) await onStateChanged?.(`session-${reason}`);
    } catch (error) {
      warnings.push({ code: "GATE_SYNC_FAILED", error });
    }
    return warnings;
  }

  function scheduleDerivedRecovery(reason, attempt = 1) {
    pendingRecovery = { reason, attempt };
    if (recoveryQueued) return;
    recoveryQueued = true;
    scheduleRecovery(async () => {
      recoveryQueued = false;
      const recovery = pendingRecovery;
      pendingRecovery = null;
      if (!recovery) return;
      const warnings = await synchronizeDerivedState(`recovery-${recovery.reason}`);
      if (warnings.length > 0) {
        console.error("Session derived-state recovery failed", warnings);
        if (recovery.attempt < DERIVED_RECOVERY_ATTEMPTS) {
          scheduleDerivedRecovery(recovery.reason, recovery.attempt + 1);
        }
      }
    });
  }

  async function synchronizeAfterCommit(reason, options) {
    const warnings = await synchronizeDerivedState(reason, options);
    if (warnings.length > 0) {
      console.error("Session transition committed with derived-state warnings", warnings);
      scheduleDerivedRecovery(reason);
    }
    return warnings.map(({ code }) => code);
  }

  async function persistRuntime(scope, runtime, reason) {
    const { repository } = scope;
    await repository.set({ [getConst.sessionRuntime]: runtime });
    deferSessionEffects(scope, reason);
    return { runtime };
  }

  async function reconcileInternal(scope,
    reason,
    { notifyWhenUnchanged = true, syncWhenUnchanged = true } = {},
  ) {
    const { repository } = scope;
    const store = await repository.get(getConst.sessionRuntime);
    const persistedRuntime = store[getConst.sessionRuntime];
    let runtime = normalizeSessionRuntime(persistedRuntime);
    let changed = JSON.stringify(persistedRuntime) !== JSON.stringify(runtime);
    while (true) {
      const result = advanceSessionRuntime(runtime, clock.now());
      if (!result.changed) break;
      runtime = result.runtime;
      changed = true;
    }
    if (changed) await persistRuntime(scope, runtime, reason);
    else if (syncWhenUnchanged || notifyWhenUnchanged) {
      deferSessionEffects(scope, reason, { sync: syncWhenUnchanged, notify: notifyWhenUnchanged });
    }
    return runtime;
  }

  function buildPreparationPlan(store) {
    const config = normalizeSessionConfig(
      store[getConst.sessionArchitectureConfig],
    );
    const environmentState = store[getConst.environmentState] ?? {
      activeEnvironmentId: null,
      environments: [],
    };
    const environmentIds = new Set(
      environmentState.environments.map(({ id }) => id),
    );
    const automation = normalizeEnvironmentOptimizationSettings({
      settings: store[getConst.environmentOptimizationSettings],
      environmentIds,
      now: clock.now(),
    });
    const activeRule = resolveActiveEnvironmentScheduleRule(
      automation.scheduleRules,
      new Date(clock.now()),
    );
    let environment = automation.onYouTubeOpen;
    let source = SESSION_SOURCES.default;
    if (activeRule) {
      environment = {
        mode: ENVIRONMENT_OPEN_MODES.environment,
        environmentId: activeRule.environmentId,
        scheduleRuleId: activeRule.id,
      };
      source = SESSION_SOURCES.environmentAuto;
    } else if (environment.mode === ENVIRONMENT_OPEN_MODES.ask) {
      source = SESSION_SOURCES.environmentAsk;
    } else if (environment.mode === ENVIRONMENT_OPEN_MODES.environment) {
      source = SESSION_SOURCES.environmentAuto;
    }
    const requiresSetup =
      environment.mode === ENVIRONMENT_OPEN_MODES.ask || config.duration.enabled;
    return {
      requiresEntryConfirmation: config.entryConfirmation.enabled,
      requiresSetup,
      source,
      entry: { ...config.entryConfirmation },
      environment: {
        ...environment,
        currentEnvironmentId: environmentState.activeEnvironmentId ?? null,
        environments: environmentState.environments.map(publicEnvironment),
      },
      time: {
        explicitTimeControlsEnabled: config.duration.enabled,
        passiveSessionTimeoutMinutes: config.passiveSessionTimeoutMinutes,
        cooldownSkipPrompt: config.duration.skipCooldownPrompt,
        globalDefaults: {
          durationMinutes: config.duration.defaultDurationMinutes,
          inactivityTimeoutMinutes:
            config.duration.defaultInactivityTimeoutMinutes,
          cooldownMinutes: config.duration.defaultCooldownMinutes,
        },
      },
    };
  }

  function resolveEnvironment(store, preparation, requestedEnvironmentId) {
    const environmentState = store[getConst.environmentState];
    const environments = environmentState?.environments ?? [];
    const mode = preparation.plan.environment.mode;
    const canSelectEnvironment = mode === ENVIRONMENT_OPEN_MODES.ask;
    const environmentId = canSelectEnvironment && requestedEnvironmentId
      ? requestedEnvironmentId
      : mode === ENVIRONMENT_OPEN_MODES.ask
        ? null
        : mode === ENVIRONMENT_OPEN_MODES.environment
          ? preparation.plan.environment.environmentId
          : environmentState?.activeEnvironmentId ?? null;
    const environment = environments.find(({ id }) => id === environmentId);
    if (environmentId && !environment) {
      throw structuredError(SESSION_ERROR_CODES.environmentNotFound);
    }
    return { environmentId, environment };
  }

  async function startSessionInternal(scope, {
    preparationId,
    environmentId: requestedEnvironmentId = null,
    temporaryValues = null,
    confirmedPreparation = null,
  }) {
    const { repository } = scope;
    await reconcileInternal(scope, "start-command", commandReconcileOptions);
    const restriction = await getCurrentRestriction(scope);
    if (restriction) {
      throw structuredError(SESSION_ERROR_CODES.accessBlocked, { restriction });
    }
    const store = await readStore(scope);
    let runtime = normalizeSessionRuntime(store[getConst.sessionRuntime]);
    if (runtime.session?.phase === SESSION_PHASES.active) {
      throw structuredError(SESSION_ERROR_CODES.alreadyStarted, {
        sessionId: runtime.session.id,
      });
    }
    if (runtime.session?.phase === SESSION_PHASES.cooldown) {
      throw structuredError(SESSION_ERROR_CODES.cooldownActive);
    }
    if (confirmedPreparation) {
      if (runtime.preparation?.id !== confirmedPreparation.id) {
        throw structuredError(SESSION_ERROR_CODES.stalePreparation);
      }
      runtime = { ...runtime, preparation: confirmedPreparation };
    }
    const preparation = runtime.preparation;
    if (!preparation || preparation.id !== preparationId) {
      throw structuredError(SESSION_ERROR_CODES.stalePreparation);
    }
    if (
      preparation.plan.requiresEntryConfirmation &&
      preparation.entryConfirmed !== true
    ) {
      throw structuredError(SESSION_ERROR_CODES.invalidTransition);
    }
    const { environmentId, environment } = resolveEnvironment(
      store,
      preparation,
      requestedEnvironmentId ?? preparation.selectedEnvironmentId,
    );
    if (
      preparation.plan.environment.mode === ENVIRONMENT_OPEN_MODES.ask &&
      !environmentId
    ) {
      throw structuredError(SESSION_ERROR_CODES.environmentNotFound);
    }
    // Defaults are a stable preparation snapshot, never live ACTIVE policy.
    const config = configFromPreparationPlan(preparation.plan);
    const environmentSnapshot = preparation.plan.environment?.environments
      ?.find(({ id }) => id === environmentId);
    let values;
    try {
      values = resolveSessionValues({
        config,
        environmentDefaults: environmentSnapshot?.sessionDefaults,
        temporaryValues: temporaryValues ?? preparation.pendingValues,
      });
    } catch (_error) {
      throw structuredError(SESSION_ERROR_CODES.invalidValues);
    }
    const now = clock.now();
    const activeSession = createActiveSession({
      session: runtime.session,
      values,
      environmentId,
      source: preparation.plan.source,
      hasFeatureParticipation:
        planHasFeatureParticipation(preparation.plan),
      now,
    });
    const nextRuntime = {
      ...runtime,
      revision: runtime.revision + 1,
      session: activeSession,
      preparation: null,
      lastTransitionReason: "session-started",
      updatedAt: now,
    };
    let environmentChanged = false;
    if (environment) {
      const automation = normalizeEnvironmentOptimizationSettings({
        settings: store[getConst.environmentOptimizationSettings],
        environmentIds: new Set(
          store[getConst.environmentState].environments.map(({ id }) => id),
        ),
        now,
      });
      const activeRule = resolveActiveEnvironmentScheduleRule(
        automation.scheduleRules, new Date(now),
      );
      const automationRuntime = normalizeEnvironmentAutomationRuntime(
        store[getConst.environmentAutomationRuntime],
      );
      let runtimePatch = null;
      if (
        activeRule?.id === preparation.plan.environment.scheduleRuleId &&
        activeRule?.environmentId === environment.id &&
        automationRuntime.activeScheduleRuleId !== activeRule.id
      ) {
        // A Session may activate the scheduled Preset before its alarm runs.
        // Commit its predecessor atomically so the later alarm cannot lose it.
        const currentEnvironmentId =
          store[getConst.environmentState].activeEnvironmentId;
        const previousExists = store[getConst.environmentState].environments.some(
          ({ id }) => id === automationRuntime.previousEnvironmentId,
        );
        runtimePatch = {
          activeScheduleRuleId: activeRule.id,
          activeScheduleReturnToPreviousEnvironment:
            activeRule.returnToPreviousEnvironment,
          previousEnvironmentId: previousExists
            ? automationRuntime.previousEnvironmentId
            : activeRule.returnToPreviousEnvironment && currentEnvironmentId !== environment.id
              ? currentEnvironmentId
              : null,
        };
      }
      const activation = await activateEnvironmentInRepository({
        repository,
        environmentId: environment.id,
        source: ENVIRONMENT_ACTIVATION_SOURCES.sessionStart,
        runtimePatch,
        additionalWrites: { [getConst.sessionRuntime]: nextRuntime },
        now,
      });
      environmentChanged = activation.environmentChanged;
    } else {
      await repository.set({ [getConst.sessionRuntime]: nextRuntime });
    }
    // The caller commits Preset, Session, access evaluation and Gate together.
    deferSessionEffects(scope, "started");
    if (environmentChanged) scope.snapshotReason = "session-environment-activation";
    return { ok: true, committed: true, session: activeSession };
  }

  async function createPreparationInternal(scope,
    reason,
    { restartCurrentSession = false } = {},
  ) {
    await reconcileInternal(scope, `request-${reason}`);
    const restriction = await getCurrentRestriction(scope);
    if (restriction) {
      deferSessionEffects(scope, "request-blocked", { sync: false });
      return { ok: false, error: SESSION_ERROR_CODES.accessBlocked, restriction };
    }
    const store = await readStore(scope);
    const runtime = normalizeSessionRuntime(store[getConst.sessionRuntime]);
    if (
      runtime.session?.phase === SESSION_PHASES.active &&
      !restartCurrentSession
    ) {
      return { ok: true, action: "joined", session: runtime.session };
    }
    if (runtime.session?.phase === SESSION_PHASES.cooldown) {
      return { ok: false, error: SESSION_ERROR_CODES.cooldownActive };
    }
    if (
      runtime.session?.phase === SESSION_PHASES.preparing &&
      !restartCurrentSession
    ) {
      return {
        ok: true,
        action: "preparing",
        session: runtime.session,
        preparation: runtime.preparation,
      };
    }
    const plan = buildPreparationPlan(store);
    const nextRuntime = createPreparationRuntime({
      runtime,
      sessionId: idFactory("session"),
      preparationId: idFactory("preparation"),
      plan,
      now: clock.now(),
    });
    await persistRuntime(scope, nextRuntime, "preparation-created");
    if (!plan.requiresEntryConfirmation && !plan.requiresSetup) {
      return await startSessionInternal(scope, {
        preparationId: nextRuntime.preparation.id,
      });
    }
    return {
      ok: true,
      action: "preparing",
      session: nextRuntime.session,
      preparation: nextRuntime.preparation,
    };
  }

  async function endSessionInternal(scope,
    reason,
    { skipCooldown = false, sessionId = null } = {},
  ) {
    const { repository } = scope;
    const store = await repository.get(getConst.sessionRuntime);
    const runtime = normalizeSessionRuntime(store[getConst.sessionRuntime]);
    const session = runtime.session;
    if (!session) return { ok: true, action: "idle" };
    if (sessionId && session.id !== sessionId) {
      return { ok: true, action: "stale_session_ignored" };
    }
    const now = clock.now();
    let nextRuntime;
    if (
      session.phase === SESSION_PHASES.active &&
      session.cooldownMinutes > 0 &&
      !skipCooldown
    ) {
      nextRuntime = {
        ...runtime,
        revision: runtime.revision + 1,
        session: {
          ...session,
          phase: SESSION_PHASES.cooldown,
          cooldownEndsAt: now + session.cooldownMinutes * 60 * 1_000,
        },
        preparation: null,
        lastTransitionReason: reason,
        updatedAt: now,
      };
    } else {
      nextRuntime = {
        ...createIdleSessionRuntime(runtime.revision + 1),
        lastTransitionReason: reason,
        updatedAt: now,
      };
    }
    await persistRuntime(scope, nextRuntime, reason);
    return {
      ok: true,
      committed: true,
      action: nextRuntime.session?.phase ?? "idle",
    };
  }

  return {
    restore(reason = "startup") {
      return serialize(scope => reconcileInternal(scope, reason));
    },
    requestAccess(reason = "youtube-open") {
      return serialize(scope => createPreparationInternal(scope, reason));
    },
    requestAccessAfterFeatureActivation(reason = "session-feature-activated") {
      return serialize(scope =>
        createPreparationInternal(scope, reason, { restartCurrentSession: true })
      );
    },
    confirmEntry({ preparationId, confirmationPrompt = "" }) {
      return serialize(async scope => {
        const { repository } = scope;
        await reconcileInternal(scope, "entry-confirm-command", commandReconcileOptions);
        const store = await repository.get(getConst.sessionRuntime);
        const runtime = normalizeSessionRuntime(store[getConst.sessionRuntime]);
        const preparation = runtime.preparation;
        if (!preparation || preparation.id !== preparationId) {
          throw structuredError(SESSION_ERROR_CODES.stalePreparation);
        }
        if (preparation.step !== PREPARATION_STEPS.entryConfirmation) {
          throw structuredError(SESSION_ERROR_CODES.invalidTransition);
        }
        const entry = preparation.plan.entry ?? {};
        const availableAt = preparation.createdAt +
          Math.max(0, Number(entry.countdownSeconds) || 0) * 1_000;
        if (clock.now() < availableAt) {
          throw structuredError(SESSION_ERROR_CODES.invalidTransition, {
            availableAt,
          });
        }
        if (
          entry.requirePrompt === true &&
          (!String(entry.confirmationPrompt ?? "").trim() || confirmationPrompt !== entry.confirmationPrompt)
        ) {
          throw structuredError("CONFIRMATION_PROMPT_MISMATCH");
        }
        const requiresSetup = preparation.plan.requiresSetup === true;
        const confirmedPreparation = {
          ...preparation,
          entryConfirmed: true,
          step: PREPARATION_STEPS.sessionSetup,
        };
        if (!requiresSetup) {
          // Entry-only preparation transitions directly to ACTIVE in one
          // authoritative commit. Publishing session_setup here would expose a
          // transient Preset chooser that the user never requested.
          return await startSessionInternal(scope, {
            preparationId,
            confirmedPreparation,
          });
        }
        const nextRuntime = {
          ...runtime,
          revision: runtime.revision + 1,
          preparation: confirmedPreparation,
          lastTransitionReason: "entry-confirmed",
          updatedAt: clock.now(),
        };
        await persistRuntime(scope, nextRuntime, "entry-confirmed");
        return { ok: true, action: "session_setup" };
      });
    },
    declineEntry({ preparationId }) {
      return serialize(async scope => {
        const { repository } = scope;
        await reconcileInternal(scope, "entry-decline-command", commandReconcileOptions);
        const store = await repository.get(getConst.sessionRuntime);
        const runtime = normalizeSessionRuntime(store[getConst.sessionRuntime]);
        if (runtime.preparation?.id !== preparationId) {
          throw structuredError(SESSION_ERROR_CODES.stalePreparation);
        }
        const nextRuntime = {
          ...createIdleSessionRuntime(runtime.revision + 1),
          lastTransitionReason: "entry-declined",
          updatedAt: clock.now(),
        };
        await persistRuntime(scope, nextRuntime, "entry-declined");
        return { ok: true, action: "entry_declined" };
      });
    },
    updatePreparation({
      preparationId,
      environmentId = undefined,
      temporaryValues = undefined,
    }) {
      return serialize(async scope => {
        await reconcileInternal(scope,
          "preparation-update-command",
          commandReconcileOptions,
        );
        const store = await readStore(scope);
        const runtime = normalizeSessionRuntime(store[getConst.sessionRuntime]);
        const preparation = runtime.preparation;
        if (!preparation || preparation.id !== preparationId) {
          throw structuredError(SESSION_ERROR_CODES.stalePreparation);
        }
        let selectedEnvironmentId = preparation.selectedEnvironmentId;
        if (environmentId !== undefined) {
          const mode = preparation.plan.environment.mode;
          if (mode !== ENVIRONMENT_OPEN_MODES.ask) {
            throw structuredError(SESSION_ERROR_CODES.invalidTransition);
          }
          const resolved = resolveEnvironment(store, preparation, environmentId);
          selectedEnvironmentId = resolved.environmentId;
        }
        let pendingValues = preparation.pendingValues;
        if (temporaryValues === null) {
          pendingValues = null;
        } else if (temporaryValues !== undefined) {
          const selectedEnvironment = preparation.plan.environment?.environments
            ?.find(({ id }) => id === selectedEnvironmentId);
          let values;
          try {
            values = resolveSessionValues({
              config: configFromPreparationPlan(preparation.plan),
              environmentDefaults: selectedEnvironment?.sessionDefaults,
              temporaryValues,
            });
          } catch (_error) {
            throw structuredError(SESSION_ERROR_CODES.invalidValues);
          }
          pendingValues = {
            durationMinutes: values.durationMinutes,
            durationInfinite: values.durationMinutes === null,
            inactivityTimeoutMinutes: values.inactivityTimeoutMinutes,
            hasTemporaryDurationOverride: true,
            hasTemporaryInactivityOverride: true,
          };
        }
        const nextRuntime = {
          ...runtime,
          revision: runtime.revision + 1,
          preparation: {
            ...preparation,
            selectedEnvironmentId,
            pendingValues,
          },
          lastTransitionReason: "preparation-updated",
          updatedAt: clock.now(),
        };
        await persistRuntime(scope, nextRuntime, "preparation-updated");
        return {
          ok: true,
          action: "preparation_updated",
          preparation: nextRuntime.preparation,
        };
      });
    },
    startSession(payload) {
      return serialize(scope => startSessionInternal(scope, payload));
    },
    recordActivity(payload = {}) {
      return serialize(async scope => {
        const { repository } = scope;
        const sessionId = requireSessionId(payload?.sessionId);
        const activityAt = payload?.activityAt ?? clock.now();
        await reconcileInternal(scope, "activity-command", commandReconcileOptions);
        const restriction = await getCurrentRestriction(scope);
        if (restriction) return { ok: true, action: "ignored_while_blocked" };
        const store = await repository.get(getConst.sessionRuntime);
        const current = normalizeSessionRuntime(store[getConst.sessionRuntime]);
        if (
          current.session?.phase !== SESSION_PHASES.active ||
          current.session.id !== sessionId
        ) {
          throw structuredError(SESSION_ERROR_CODES.staleSession);
        }
        const result = recordSessionActivity(
          current,
          Math.min(activityAt, clock.now()),
        );
        if (!result.changed) return { ok: true, action: "ignored" };
        if (
          result.runtime.session.inactivityEndsAt <=
          current.session.inactivityEndsAt + GLOBAL_ACTIVITY_WRITE_DELTA_MS
        ) {
          return { ok: true, action: "coalesced" };
        }
        await persistRuntime(scope, result.runtime, "activity");
        return {
          ok: true,
          committed: true,
          action: "recorded",
        };
      });
    },
    endSession(reason = "explicit-end", { sessionId } = {}) {
      return serialize(async scope => {
        const { repository } = scope;
        requireSessionId(sessionId);
        await reconcileInternal(scope, "end-command", commandReconcileOptions);
        const store = await repository.get(getConst.sessionRuntime);
        const runtime = normalizeSessionRuntime(store[getConst.sessionRuntime]);
        if (!runtime.session) {
          return { ok: true, action: "already_ended" };
        }
        if (runtime.session.id !== sessionId) {
          throw structuredError(SESSION_ERROR_CODES.staleSession);
        }
        if (runtime.session.phase !== SESSION_PHASES.active) {
          return { ok: true, action: "already_ended" };
        }
        return await endSessionInternal(scope, reason, { sessionId });
      });
    },
    skipCooldown({ sessionId, confirmationPrompt = "" } = {}) {
      return serialize(async scope => {
        const { repository } = scope;
        requireSessionId(sessionId);
        await reconcileInternal(scope, "cooldown-skip-command", commandReconcileOptions);
        const store = await repository.get(getConst.sessionRuntime);
        const runtime = normalizeSessionRuntime(store[getConst.sessionRuntime]);
        if (!runtime.session) {
          return { ok: true, action: "idle" };
        }
        if (runtime.session.id !== sessionId) {
          throw structuredError(SESSION_ERROR_CODES.staleSession);
        }
        if (runtime.session.phase !== SESSION_PHASES.cooldown) {
          throw structuredError(SESSION_ERROR_CODES.invalidTransition);
        }
        const required = runtime.session.cooldownSkipPrompt;
        if (required && confirmationPrompt !== required) {
          throw structuredError("COOLDOWN_PROMPT_MISMATCH");
        }
        return await endSessionInternal(scope, "cooldown-skipped", {
          skipCooldown: true,
          sessionId,
        });
      });
    },
    updateEnvironment(environmentId, source = "manual") {
      return serialize(async scope => {
        const { repository } = scope;
        await reconcileInternal(scope, "environment-command", commandReconcileOptions);
        const store = await repository.get(getConst.sessionRuntime);
        const runtime = normalizeSessionRuntime(store[getConst.sessionRuntime]);
        if (runtime.session?.phase !== SESSION_PHASES.active ||
            runtime.session.environmentId === environmentId) {
          return { ok: true, action: "unchanged" };
        }
        // Preset changes update metadata without restarting or retiming.
        const next = {
          ...runtime,
          revision: runtime.revision + 1,
          session: { ...runtime.session, environmentId },
          lastTransitionReason: `environment-${source}`,
          updatedAt: clock.now(),
        };
        await persistRuntime(scope, next, "environment-updated");
        return { ok: true, action: "updated", environmentId };
      });
    },
    reconcileEnvironmentCatalog(reason = "catalog-change") {
      return serialize(async scope => {
        await reconcileInternal(scope,
          "environment-catalog-command",
          commandReconcileOptions,
        );
        const store = await readStore(scope);
        const runtime = normalizeSessionRuntime(store[getConst.sessionRuntime]);
        if (!runtime.session) return { ok: true, action: "idle" };

        const environmentState = store[getConst.environmentState] ?? {
          activeEnvironmentId: null,
          environments: [],
        };
        const environments = environmentState.environments ?? [];
        const environmentIds = new Set(environments.map(({ id }) => id));
        const fallbackEnvironmentId = environmentIds.has(
          environmentState.activeEnvironmentId,
        )
          ? environmentState.activeEnvironmentId
          : null;
        let session = runtime.session;
        let preparation = runtime.preparation;

        if (
          session.phase === SESSION_PHASES.active &&
          session.environmentId &&
          !environmentIds.has(session.environmentId)
        ) {
          session = { ...session, environmentId: fallbackEnvironmentId };
        }

        if (session.phase === SESSION_PHASES.preparing && preparation) {
          const currentPlan = buildPreparationPlan(store);
          const snapshotById = new Map(
            (preparation.plan.environment?.environments ?? [])
              .map((environment) => [environment.id, environment]),
          );
          const catalog = environments.map((environment) => {
            const current = publicEnvironment(environment);
            const snapshot = snapshotById.get(environment.id);
            if (!snapshot) return current;
            const { sessionDefaults: _currentDefaults, ...metadata } = current;
            return Object.hasOwn(snapshot, "sessionDefaults")
              ? { ...metadata, sessionDefaults: snapshot.sessionDefaults }
              : metadata;
          });
          let environmentPlan = {
            ...currentPlan.environment,
            currentEnvironmentId: fallbackEnvironmentId,
            environments: catalog,
          };
          const previousMode = preparation.plan.environment?.mode;
          let selectedEnvironmentId =
            previousMode === ENVIRONMENT_OPEN_MODES.ask &&
              environmentPlan.mode === ENVIRONMENT_OPEN_MODES.ask
              ? preparation.selectedEnvironmentId
              : null;
          if (selectedEnvironmentId && !environmentIds.has(selectedEnvironmentId)) {
            selectedEnvironmentId = null;
          }
          if (
            environmentPlan.mode === ENVIRONMENT_OPEN_MODES.environment &&
            !environmentIds.has(environmentPlan.environmentId)
          ) {
            const {
              environmentId: _missingEnvironmentId,
              scheduleRuleId: _missingScheduleRuleId,
              ...availablePlan
            } = environmentPlan;
            environmentPlan = {
              ...availablePlan,
              mode: ENVIRONMENT_OPEN_MODES.keep,
            };
          }
          preparation = {
            ...preparation,
            selectedEnvironmentId,
            plan: {
              ...preparation.plan,
              requiresSetup:
                environmentPlan.mode === ENVIRONMENT_OPEN_MODES.ask ||
                preparation.plan.time?.explicitTimeControlsEnabled === true,
              source: currentPlan.source,
              environment: environmentPlan,
            },
          };
        }

        if (
          JSON.stringify(session) === JSON.stringify(runtime.session) &&
          JSON.stringify(preparation) === JSON.stringify(runtime.preparation)
        ) {
          return { ok: true, action: "unchanged" };
        }
        const next = {
          ...runtime,
          revision: runtime.revision + 1,
          session,
          preparation,
          lastTransitionReason: `environment-catalog-${reason}`,
          updatedAt: clock.now(),
        };
        await persistRuntime(scope, next, "environment-catalog-updated");
        return { ok: true, action: "updated" };
      });
    },
    synchronizeLegacyConfig(reason = "configuration-change") {
      return serialize(async scope => {
        const { repository } = scope;
        const store = await repository.get([
          getConst.system,
          getConst.sessionArchitectureConfig,
          getConst.sessionRuntime,
        ]);
        const config = deriveSessionConfigFromLegacy(
          store[getConst.system],
          store[getConst.sessionArchitectureConfig],
        );
        const runtime = normalizeSessionRuntime(store[getConst.sessionRuntime]);
        const nextRuntime = reconcileSessionFeatures(
          runtime,
          config,
          clock.now(),
        );
        const configChanged =
          JSON.stringify(store[getConst.sessionArchitectureConfig]) !==
          JSON.stringify(config);
        const runtimeChanged =
          JSON.stringify(runtime) !== JSON.stringify(nextRuntime);
        const writes = {};
        if (configChanged) writes[getConst.sessionArchitectureConfig] = config;
        if (runtimeChanged) writes[getConst.sessionRuntime] = nextRuntime;
        if (Object.keys(writes).length > 0) await repository.set(writes);
        if (runtimeChanged) {
          deferSessionEffects(scope, `configuration-${reason}`);
        } else if (configChanged) {
          deferSessionEffects(scope, `config-${reason}`, { sync: false });
        }
        return config;
      });
    },
    getState() {
      return serialize(async scope => {
        const { repository } = scope;
        await reconcileInternal(scope, "state-read");
        const store = await repository.get([
          getConst.sessionArchitectureConfig,
          getConst.sessionRuntime,
          getConst.sessionGateState,
        ]);
        return {
          ok: true,
          config: normalizeSessionConfig(
            store[getConst.sessionArchitectureConfig],
          ),
          runtime: normalizeSessionRuntime(store[getConst.sessionRuntime]),
          gate: store[getConst.sessionGateState] ?? null,
        };
      });
    },
    handleAlarm(alarm) {
      if (alarm?.name !== SESSION_BOUNDARY_ALARM) return false;
      void serialize(scope => reconcileInternal(scope, "alarm")).catch((error) => {
        console.error("Session boundary restore failed", error);
      });
      return true;
    },
    dispose() {
      queue = Promise.resolve();
      recoveryQueued = false;
      pendingRecovery = null;
    },
  };
}
