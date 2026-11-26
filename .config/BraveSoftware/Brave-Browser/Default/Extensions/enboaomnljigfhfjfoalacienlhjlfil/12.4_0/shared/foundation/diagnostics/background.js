/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// Generated shared runtime (diagnostics/background.js); edit shared sources and run scripts/sync_shared_extension_runtime.py --write.

const MAX_RECENT_EVENTS = 20;
const SAFE_IDENTIFIER_PATTERN = /^[A-Za-z][A-Za-z0-9._:-]{0,119}$/;

function safeIdentifier(value) {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return SAFE_IDENTIFIER_PATTERN.test(normalized) ? normalized : null;
}

function safeTimestamp(value) {
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function safeDuration(value) {
  return Number.isFinite(value) && value >= 0 ? Math.round(value) : null;
}

function boundedEvents(events) {
  return events.slice(-MAX_RECENT_EVENTS);
}

function normalizeReleaseIdentity(value, defaults) {
  const source = value && typeof value === "object" ? value : {};

  return {
    extensionVersion:
      safeIdentifier(source.extensionVersion) ?? defaults.runtimeVersion,
    runtimeContractVersion:
      Number.isInteger(source.runtimeContractVersion)
        ? source.runtimeContractVersion
        : defaults.runtimeContractVersion,
    optionsVersion: safeIdentifier(source.optionsVersion),
    optionsReleaseId: safeIdentifier(source.optionsReleaseId),
    snapshotRevision: Number.isInteger(source.snapshotRevision)
      ? source.snapshotRevision
      : null,
    storageSchemaVersion: Number.isInteger(source.storageSchemaVersion)
      ? source.storageSchemaVersion
      : null,
  };
}

function normalizeRecentEvent(value) {
  const source = value && typeof value === "object" ? value : {};
  const type = safeIdentifier(source.type);
  const stage = safeIdentifier(source.stage);
  const attemptId = safeIdentifier(source.attemptId);
  const outcome = safeIdentifier(source.outcome);
  const errorCode = safeIdentifier(source.errorCode);

  if (!type || !stage) return null;

  return {
    at: safeTimestamp(source.at),
    type,
    stage,
    attemptId,
    outcome,
    durationMs: safeDuration(source.durationMs),
    errorCode,
  };
}

function normalizeCurrentAttempt(value) {
  const source = value && typeof value === "object" ? value : null;
  if (!source) return null;

  const id = safeIdentifier(source.id);
  const stage = safeIdentifier(source.stage);
  if (!id || !stage) return null;

  return {
    id,
    stage,
    startedAt: safeTimestamp(source.startedAt),
    forceSnapshot: source.forceSnapshot === true,
  };
}

function normalizeLastAttempt(value) {
  const source = value && typeof value === "object" ? value : null;
  if (!source) return null;

  const id = safeIdentifier(source.id);
  const stage = safeIdentifier(source.stage);
  const outcome = safeIdentifier(source.outcome);
  if (!id || !stage || !outcome) return null;

  return {
    id,
    stage,
    startedAt: safeTimestamp(source.startedAt),
    completedAt: safeTimestamp(source.completedAt),
    durationMs: safeDuration(source.durationMs),
    outcome,
    rebuiltSnapshot: source.rebuiltSnapshot === true,
    errorCode: safeIdentifier(source.errorCode),
  };
}

function normalizeReadiness(value) {
  const source = value && typeof value === "object" ? value : {};
  const state = safeIdentifier(source.state);

  return {
    state:
      state === "idle" || state === "running" || state === "ready" || state === "failed"
        ? state
        : "idle",
    currentAttempt: normalizeCurrentAttempt(source.currentAttempt),
    lastAttempt: normalizeLastAttempt(source.lastAttempt),
    lastSuccessfulReadyAt: safeTimestamp(source.lastSuccessfulReadyAt),
  };
}

export function createRuntimeUpdateDiagnostics({
  diagnosticsKey,
  storageArea,
  runtimeVersion,
  runtimeContractVersion,
  now = () => Date.now(),
}) {
  let writeQueue = Promise.resolve();
  let inMemorySnapshot = null;
  let recentEvents = [];
  let currentReadiness = normalizeReadiness();
  let releaseIdentity = normalizeReleaseIdentity(null, {
    runtimeVersion,
    runtimeContractVersion,
  });
  let hydrationPromise = null;

  function updateInMemory(patch) {
    inMemorySnapshot = {
      schemaVersion: 1,
      ...(inMemorySnapshot ?? {}),
      ...patch,
    };
  }

  async function bounded(operation) {
    let timer;
    try { return await Promise.race([Promise.resolve().then(operation), new Promise(resolve => {
      timer = setTimeout(() => resolve(null), 500);
    })]); } catch { return null; } finally { clearTimeout(timer); }
  }
  async function read() {
    const stored = await bounded(() => storageArea.get(diagnosticsKey));
    return stored?.[diagnosticsKey] ?? null;
  }

  async function hydrate() {
    if (!hydrationPromise) {
      hydrationPromise = read().then((stored) => {
        if (!stored || typeof stored !== "object") return;
        inMemorySnapshot = stored;
        recentEvents = boundedEvents(
          Array.isArray(stored.recentEvents)
            ? stored.recentEvents.map(normalizeRecentEvent).filter(Boolean)
            : [],
        );
        currentReadiness = normalizeReadiness(stored.readiness);
        releaseIdentity = normalizeReleaseIdentity(stored.release, {
          runtimeVersion,
          runtimeContractVersion,
        });
      }).catch(() => undefined);
    }
    await hydrationPromise;
  }

  function merge(patch) {
    updateInMemory(patch);
    writeQueue = writeQueue.catch(() => undefined).then(async () => {
      const previous = await read() ?? {};
      const next = { schemaVersion: 1, ...previous, ...patch };
      await bounded(() => storageArea.set({ [diagnosticsKey]: next }));
      return next;
    });
    return writeQueue;
  }

  function recordBackgroundStart() {
    return merge({
      background: {
        startedAt: now(),
        runtimeVersion,
        runtimeContractVersion,
      },
      release: releaseIdentity,
    });
  }

  function recordInstalledEvent(details) {
    return merge({
      lastInstalledEvent: {
        receivedAt: now(),
        reason: details?.reason ?? "unknown",
        previousVersion: details?.previousVersion ?? null,
        runtimeVersion,
        status: "received",
      },
      // A tab result belongs only to the current installation event. Safari
      // may emit a fresh `install` event for an unchanged Xcode debug build;
      // retaining the preceding update result would make that look like a
      // second reload even though no coordinator run occurred.
      lastTabUpdate: null,
    });
  }

  function recordTabUpdate(outcome) {
    const results = outcome?.results ?? [];
    return merge({
      lastTabUpdate: {
        completedAt: now(),
        supported: outcome?.supported === true,
        querySucceeded: outcome?.querySucceeded === true,
        matchedTabs: results.filter(({ tabId }) => Number.isInteger(tabId)).length,
        reloadedTabs: results.filter(({ reloaded }) => reloaded === true).length,
        hardResetTabs: results.filter(({ hardReset }) => hardReset === true).length,
        skippedTabs: results.filter(({ skipped }) => skipped === true).length,
        deferredTabs: results.filter(({ deferred, reloaded }) =>
          deferred === true && reloaded !== true
        ).length,
        failedTabs: results.filter((result) =>
          Number.isInteger(result.tabId)
          && result.reloaded !== true
          && result.skipped !== true
          && result.deferred !== true
        ).length,
      },
    });
  }

  function recordFailure(stage, error) {
    return merge({
      lastFailure: {
        occurredAt: now(),
        stage,
        message: error?.message ?? "unknown_error",
      },
    });
  }

  async function recordReadinessEvent(event) {
    await hydrate();
    const source = event && typeof event === "object" ? event : {};
    const nowAt = now();
    const normalizedEvent = normalizeRecentEvent({
      ...source,
      at: source.at ?? nowAt,
    });
    if (!normalizedEvent) return Promise.resolve(null);

    if (source.release) {
      releaseIdentity = {
        ...releaseIdentity,
        ...normalizeReleaseIdentity(source.release, {
          runtimeVersion,
          runtimeContractVersion,
        }),
      };
    }

    const previousAttempt = currentReadiness.currentAttempt;
    if (normalizedEvent.type === "readiness_started") {
      currentReadiness = {
        ...currentReadiness,
        state: "running",
        currentAttempt: normalizeCurrentAttempt({
          id: normalizedEvent.attemptId,
          stage: normalizedEvent.stage,
          startedAt: source.startedAt ?? normalizedEvent.at,
          forceSnapshot: source.forceSnapshot,
        }),
      };
    } else if (normalizedEvent.type === "readiness_stage") {
      const currentAttempt = normalizeCurrentAttempt({
        ...(previousAttempt ?? {}),
        id: normalizedEvent.attemptId ?? previousAttempt?.id,
        stage: normalizedEvent.stage,
      });
      currentReadiness = {
        ...currentReadiness,
        state: "running",
        currentAttempt,
      };
    } else if (
      normalizedEvent.type === "readiness_finished" ||
      normalizedEvent.type === "readiness_failed"
    ) {
      const outcome =
        normalizedEvent.outcome ??
        (normalizedEvent.type === "readiness_finished" ? "ready" : "failed");
      const startedAt =
        previousAttempt?.startedAt ?? safeTimestamp(source.startedAt) ?? normalizedEvent.at;
      const completedAt = normalizedEvent.at;
      const durationMs =
        normalizedEvent.durationMs ??
        (startedAt != null && completedAt != null
          ? Math.max(0, completedAt - startedAt)
          : null);
      const lastAttempt = normalizeLastAttempt({
        id: normalizedEvent.attemptId ?? previousAttempt?.id,
        stage: normalizedEvent.stage,
        startedAt,
        completedAt,
        durationMs,
        outcome,
        rebuiltSnapshot: source.rebuiltSnapshot,
        errorCode: normalizedEvent.errorCode,
      });
      currentReadiness = {
        ...currentReadiness,
        state: outcome === "ready" ? "ready" : "failed",
        currentAttempt: null,
        lastAttempt,
        lastSuccessfulReadyAt:
          outcome === "ready" ? completedAt : currentReadiness.lastSuccessfulReadyAt,
      };
    }

    recentEvents = boundedEvents([...recentEvents, normalizedEvent]);
    return merge({
      release: releaseIdentity,
      readiness: currentReadiness,
      recentEvents,
    });
  }

  async function getSnapshot() {
    let stored = null;
    try {
      stored = await read();
    } catch (_error) {
      // The in-memory state still explains the current background attempt when
      // persistent storage itself is the thing that is unavailable.
    }

    if (!inMemorySnapshot) return stored;
    return {
      ...(stored ?? {}),
      ...inMemorySnapshot,
    };
  }

  return {
    getSnapshot,
    recordBackgroundStart,
    recordInstalledEvent,
    recordTabUpdate,
    recordFailure,
    recordReadinessEvent,
  };
}
