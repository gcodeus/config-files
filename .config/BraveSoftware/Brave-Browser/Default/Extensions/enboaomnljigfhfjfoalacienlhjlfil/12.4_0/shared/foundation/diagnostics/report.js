/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// Generated shared runtime (diagnostics/report.js); edit shared sources and run scripts/sync_shared_extension_runtime.py --write.

(function installDiagnostics(root) {
function cleanMessage(value, fallback = "unknown") {
  return String(value ?? fallback)
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s)]+/gi, "<url>")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "<email>")
    .replace(/\b(?:Bearer\s+)[A-Za-z0-9._~+\/-]+/gi, "Bearer <redacted>")
    .replace(/\b(password|token|secret|cookie|authorization)\s*[:=]\s*[^\s,;]+/gi, "$1=<redacted>")
    .slice(0, 240);
}

// Explicit allowlist for content health evidence. Unknown fields are dropped,
// even when an older or compromised page runtime supplies extra payloads.
const contentFields = new Set(("healthy runtime violations errors activeResources performance " +
  "manifestVersion contractVersion uptimeMs isTop visibilityState missingFeatures " +
  "featureId resourceType starts stops expectedActive actualActive count " +
  "activeObservers activeIntervals activeTimeouts activeSubscriptions " +
  "byTotalExecution byMaxExecution totalExecutionMs maxExecutionMs actualChecks " +
  "phase revision optionsVersion applications applicationErrors lastAppliedAt " +
  "extensionVersion topFrame cleanupCount storageSubscribers source message at").split(" "));
function sanitizeContentEvidence(value, depth = 0) {
  if (depth > 6) return null;
  if (Array.isArray(value)) return value.slice(0, 50).map(item => sanitizeContentEvidence(item, depth + 1));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value)
    .filter(([key]) => contentFields.has(key)).map(([key, item]) => [key, sanitizeContentEvidence(item, depth + 1)]));
  if (typeof value === "string") return cleanMessage(value);
  if (typeof value === "boolean" || (typeof value === "number" && Number.isFinite(value))) return value;
  return null;
}
function finiteOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function identifierOrNull(value) {
  if (typeof value !== "string") return null;
  const identifier = value.trim().slice(0, 120);
  return /^[A-Za-z0-9_.:-]+$/.test(identifier) ? identifier : null;
}

function normalizedSettingIds(values) {
  const identifiers = Array.isArray(values) ? values : [];
  return [...new Set(identifiers.map(identifierOrNull).filter(Boolean))].slice(
    0,
    20,
  );
}

function countLeafValues(value) {
  if (!value || typeof value !== "object") return 0;
  let count = 0;
  for (const child of Object.values(value)) {
    if (child && typeof child === "object" && !Array.isArray(child)) {
      count += countLeafValues(child);
    } else {
      count += 1;
    }
  }
  return count;
}

function sanitizeLifecycleEvidence(value) {
  if (!value || typeof value !== "object") return null;
  return {
    schemaVersion: value.schemaVersion ?? null,
    background: value.background
      ? {
          startedAt: value.background.startedAt ?? null,
          runtimeVersion: value.background.runtimeVersion ?? null,
          runtimeContractVersion:
            value.background.runtimeContractVersion ?? null,
        }
      : null,
    lastInstalledEvent: value.lastInstalledEvent
      ? {
          receivedAt: value.lastInstalledEvent.receivedAt ?? null,
          reason: value.lastInstalledEvent.reason ?? null,
          previousVersion: value.lastInstalledEvent.previousVersion ?? null,
          runtimeVersion: value.lastInstalledEvent.runtimeVersion ?? null,
          status: value.lastInstalledEvent.status ?? null,
        }
      : null,
    lastTabUpdate: value.lastTabUpdate
      ? {
          completedAt: value.lastTabUpdate.completedAt ?? null,
          supported: value.lastTabUpdate.supported === true,
          querySucceeded: value.lastTabUpdate.querySucceeded === true,
          matchedTabs: value.lastTabUpdate.matchedTabs ?? null,
          reloadedTabs: value.lastTabUpdate.reloadedTabs ?? null,
          hardResetTabs: value.lastTabUpdate.hardResetTabs ?? null,
          skippedTabs: value.lastTabUpdate.skippedTabs ?? null,
          deferredTabs: value.lastTabUpdate.deferredTabs ?? null,
          failedTabs: value.lastTabUpdate.failedTabs ?? null,
        }
      : null,
    lastFailure: value.lastFailure
      ? {
          occurredAt: value.lastFailure.occurredAt ?? null,
          stage: value.lastFailure.stage ?? null,
          message: cleanMessage(value.lastFailure.message),
        }
      : null,
    release: value.release
      ? {
          extensionVersion: value.release.extensionVersion ?? null,
          runtimeContractVersion: value.release.runtimeContractVersion ?? null,
          optionsVersion: value.release.optionsVersion ?? null,
          optionsReleaseId: identifierOrNull(value.release.optionsReleaseId),
          snapshotRevision: finiteOrNull(value.release.snapshotRevision),
          storageSchemaVersion: finiteOrNull(value.release.storageSchemaVersion),
        }
      : null,
    readiness: value.readiness
      ? {
          state: identifierOrNull(value.readiness.state),
          currentAttempt: value.readiness.currentAttempt
            ? {
                id: identifierOrNull(value.readiness.currentAttempt.id),
                stage: identifierOrNull(value.readiness.currentAttempt.stage),
                startedAt: value.readiness.currentAttempt.startedAt ?? null,
                forceSnapshot: value.readiness.currentAttempt.forceSnapshot === true,
              }
            : null,
          lastAttempt: value.readiness.lastAttempt
            ? {
                id: identifierOrNull(value.readiness.lastAttempt.id),
                startedAt: value.readiness.lastAttempt.startedAt ?? null,
                completedAt: value.readiness.lastAttempt.completedAt ?? null,
                durationMs: finiteOrNull(value.readiness.lastAttempt.durationMs),
                outcome: identifierOrNull(value.readiness.lastAttempt.outcome),
                stage: identifierOrNull(value.readiness.lastAttempt.stage),
                rebuiltSnapshot: value.readiness.lastAttempt.rebuiltSnapshot === true,
                errorCode: identifierOrNull(value.readiness.lastAttempt.errorCode),
              }
            : null,
          lastSuccessfulReadyAt: value.readiness.lastSuccessfulReadyAt ?? null,
        }
      : null,
    recentEvents: Array.isArray(value.recentEvents)
      ? value.recentEvents.slice(-20).map((event) => ({
          at: event?.at ?? null,
          type: identifierOrNull(event?.type),
          attemptId: identifierOrNull(event?.attemptId),
          stage: identifierOrNull(event?.stage),
          outcome: identifierOrNull(event?.outcome),
          durationMs: finiteOrNull(event?.durationMs),
          errorCode: identifierOrNull(event?.errorCode),
        }))
      : [],
  };
}

function createReportService({ product: PRODUCT, productId, activeTabSummary, backgroundSummary, contentSummary, storageSummary, getStorageMutationContract = () => null, getPopupStartupTimelineSnapshot = () => null, copy }) {
const DEFAULT_PROBE_TIMEOUT_MS = 1_800;
const MAX_PROBE_TIMEOUT_MS = 5_000;

function storageMutationIdentity(error) {
  const value = error?.details?.storageMutation;
  if (!value || typeof value !== "object") return null;
  const contract = getStorageMutationContract() ?? { operations: {}, semanticCommands: {} };
  return {
    operation: Object.values(contract.operations).includes(value.operation) ? value.operation : "unknown",
    command: Object.values(contract.semanticCommands).includes(value.command) ? value.command : null,
    source: ["extension", "content", "background", "automation-control"].includes(value.source)
      ? value.source : "unknown",
  };
}

function isoTimestamp(value, fallback) {
  try {
    return new Date(value).toISOString();
  } catch {
    return fallback;
  }
}

function errorName(error) {
  return identifierOrNull(error?.name) ?? "Error";
}

function sanitizedStack(error) {
  if (typeof error?.stack !== "string" || !error.stack.trim()) return null;
  return error.stack
    .split("\n")
    .slice(0, 12)
    .map((line) => cleanMessage(line, ""))
    .filter(Boolean)
    .join("\n") || null;
}

function probeClock(dependencies = {}) {
  const value = dependencies.monotonicNow?.();
  return Number.isFinite(value) ? value : Date.now();
}

async function measureProbe(operation, {
  timeoutMs = DEFAULT_PROBE_TIMEOUT_MS,
  monotonicNow,
} = {}) {
  const startedAt = probeClock({ monotonicNow });
  const boundedTimeout = Math.max(
    250,
    Math.min(MAX_PROBE_TIMEOUT_MS, Number(timeoutMs) || DEFAULT_PROBE_TIMEOUT_MS),
  );
  let timeoutId;
  const timeout = new Promise((resolve) => {
    timeoutId = setTimeout(
      () => resolve({ timedOut: true }),
      boundedTimeout,
    );
  });
  try {
    const result = await Promise.race([
      Promise.resolve().then(operation).then((value) => ({ value })),
      timeout,
    ]);
    const durationMs = Math.max(0, Math.round(probeClock({ monotonicNow }) - startedAt));
    if (result?.timedOut) {
      return {
        value: null,
        probe: { status: "timed_out", durationMs, timeoutMs: boundedTimeout },
      };
    }
    return {
      value: result?.value,
      probe: { status: "completed", durationMs, timeoutMs: boundedTimeout },
    };
  } catch (error) {
    const durationMs = Math.max(0, Math.round(probeClock({ monotonicNow }) - startedAt));
    return {
      value: null,
      probe: {
        status: "failed",
        durationMs,
        timeoutMs: boundedTimeout,
        error: cleanMessage(error?.message),
      },
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

function parseErrorMessage(message) {
  const expected = message.match(/\bexpected=([^\s]+)/)?.[1];
  const actual = message.match(/\bactual=([^\s]+)/)?.[1];
  const errors = message.match(/\berrors=([^\s]+)/)?.[1];
  return {
    expectedRevision: finiteOrNull(expected),
    actualRevision: finiteOrNull(actual),
    reportedErrors: errors && errors !== "unknown" ? finiteOrNull(errors) ?? errors : null,
  };
}

function errorContext(error) {
  const context = error?.runtimeActionContext ?? {};
  const delivery = context.delivery ?? {};
  return {
    capturedAt: finiteOrNull(context.capturedAt),
    failureStage: identifierOrNull(context.failureStage),
    settingsCommitted: typeof context.settingsCommitted === "boolean" ? context.settingsCommitted : null,
    operation: identifierOrNull(context.operation),
    settingIds: normalizedSettingIds(context.settingIds),
    expectedRevision: finiteOrNull(context.expectedRevision),
    supported: typeof delivery.supported === "boolean" ? delivery.supported : null,
    delivered: typeof delivery.delivered === "boolean" ? delivery.delivered : null,
    responseReceived:
      typeof delivery.responseReceived === "boolean"
        ? delivery.responseReceived
        : null,
    responseApplied:
      typeof delivery.responseApplied === "boolean"
        ? delivery.responseApplied
        : null,
    responseRevision: finiteOrNull(delivery.responseRevision),
    responseErrors: finiteOrNull(delivery.responseErrors),
    transportError: delivery.transportError
      ? cleanMessage(delivery.transportError)
      : null,
  };
}


function describeRuntimeActionError(error) {
  const context = errorContext(error);
  const raw = String(error?.message ?? "").toLowerCase();
  const parsed = parseErrorMessage(raw);
  const expected = context.expectedRevision ?? parsed.expectedRevision;
  const actual = context.responseRevision ?? parsed.actualRevision;
  let persistence = context.settingsCommitted === true ? "saved"
    : context.settingsCommitted === false ? "not_saved" : "unknown";
  const state = { persistence, application: "unconfirmed" };
  let code = "runtime_apply_failed", title = "noResponseTitle", message = "failed", recovery = "reload_page";
  const writeFailure = context.settingsCommitted !== true &&
    (context.failureStage === "storage_write" || context.settingsCommitted === false || /storage_|settings_.*(?:write|mutation)|quota/.test(raw));
  if (raw === "settings_profile_identity_unavailable") {
    persistence = context.settingsCommitted === true ? "saved" : "not_saved";
    state.persistence = persistence;
    code = raw; title = persistence === "saved" ? "profileTitle" : "notSavedTitle";
    message = "profile"; recovery = "reopen_extension";
  } else if (writeFailure) {
    code = "settings_write_unconfirmed";
    title = persistence === "not_saved" ? "notSavedTitle" : "unknownTitle";
    message = "writeFailed"; recovery = "retry_setting";
    state.application = "not_attempted";
  } else if (/host[_ ]permission|site_access_denied|cannot access contents|missing host permission/.test(raw)) {
    code = "site_access_denied"; title = "accessTitle"; message = "access";
  } else if (expected !== null && actual !== null && actual < expected) {
    code = "runtime_out_of_date"; title = "outdatedTitle"; message = "outdated";
  } else if (context.responseReceived === false ||
    /actual=none|active_tab_(unreachable|response_timeout)|receiving end does not exist|could not establish connection|runtime_snapshot_delivery_timeout/.test(raw) ||
    (raw.includes("active_page_runtime_unconfirmed") && context.responseReceived !== true && actual === null)) {
    code = "runtime_no_response"; message = "noResponse";
  }
  return {
    code, title: copy(title),
    message: `${copy(message)} ${copy(persistence === "saved" ? "saved" : persistence === "not_saved" ? "notSaved" : "unknown")}`,
    state, recovery,
  };
}

function createRuntimeConfirmationError(message, {
  capturedAt = Date.now(),
  settingsCommitted = null,
  operation = "runtime_apply",
  settingIds = [],
  expectedRevision = null,
  delivery = null,
} = {}) {
  const error = new Error(message ?? "active_page_runtime_unconfirmed");
  error.runtimeActionContext = {
    capturedAt,
    settingsCommitted,
    operation: identifierOrNull(operation),
    settingIds: normalizedSettingIds(settingIds),
    expectedRevision,
    delivery: {
      supported:
        typeof delivery?.supported === "boolean" ? delivery.supported : null,
      delivered:
        typeof delivery?.delivered === "boolean" ? delivery.delivered : null,
      responseReceived:
        delivery == null ? null : delivery.response != null,
      responseApplied:
        typeof delivery?.response?.applied === "boolean"
          ? delivery.response.applied
          : null,
      responseRevision: delivery?.response?.revision ?? null,
      responseErrors: delivery?.response?.errors ?? null,
      transportError: delivery?.error ?? null,
    },
  };
  return error;
}

async function buildDiagnosticSnapshot({
  browserApi = globalThis.browser ?? globalThis.chrome,
  navigatorRef = globalThis.navigator,
  now = () => new Date(),
  monotonicNow,
  diagnosticTimeoutMs = DEFAULT_PROBE_TIMEOUT_MS,
} = {}) {
  const probeGeneratedAt = now().toISOString();
  const activeTabProbe = await measureProbe(
    () => activeTabSummary(browserApi),
    { timeoutMs: diagnosticTimeoutMs, monotonicNow },
  );
  const tabId = activeTabProbe.value?.tabId ?? null;
  const [backgroundProbe, contentProbe, storageProbe] = await Promise.all([
    measureProbe(() => backgroundSummary(browserApi), {
      timeoutMs: diagnosticTimeoutMs,
      monotonicNow,
    }),
    measureProbe(() => contentSummary(browserApi, tabId), {
      timeoutMs: diagnosticTimeoutMs,
      monotonicNow,
    }),
    measureProbe(() => storageSummary(browserApi), {
      timeoutMs: diagnosticTimeoutMs,
      monotonicNow,
    }),
  ]);
  const fallback = probe => ({ status: probe.probe.status === "failed" ? "error" : "timeout" });
  const background = backgroundProbe.value ?? fallback(backgroundProbe);
  const content = contentProbe.value ?? fallback(contentProbe);
  const storage = storageProbe.value ?? fallback(storageProbe);
  const manifest = browserApi?.runtime?.getManifest?.() ?? {};
  const backgroundRelease = background.data?.release ?? background.data?.updateLifecycle?.release ?? null;
  const snapshotRelease = storage.runtimeSnapshot ?? {};

  return {
    schemaVersion: 3,
    productId,
    generatedAt: probeGeneratedAt,
    probeGeneratedAt,
    product: PRODUCT,
    extensionVersion: manifest.version ?? "unknown",
    release: {
      extensionVersion: manifest.version ?? null,
      runtimeContractVersion:
        backgroundRelease?.runtimeContractVersion ?? snapshotRelease.contractVersion ?? null,
      optionsVersion:
        backgroundRelease?.optionsVersion ?? snapshotRelease.optionsVersion ?? null,
      optionsReleaseId: backgroundRelease?.optionsReleaseId ?? null,
      snapshotRevision:
        backgroundRelease?.snapshotRevision ?? snapshotRelease.revision ?? null,
      storageSchemaVersion:
        backgroundRelease?.storageSchemaVersion ?? storage.lifecycle?.storageSchemaVersion ?? null,
    },
    environment: {
      userAgent: cleanMessage(navigatorRef?.userAgent, "unknown"),
      platform: cleanMessage(
        navigatorRef?.userAgentData?.platform ?? navigatorRef?.platform,
        "unknown",
      ),
    },
    activeTab: activeTabProbe.value?.summary ?? fallback(activeTabProbe),
    activeTabProbe: activeTabProbe.probe,
    background: { ...background, probe: backgroundProbe.probe },
    content: { ...content, probe: contentProbe.probe },
    storage: { ...storage, probe: storageProbe.probe },
    popupStartup: getPopupStartupTimelineSnapshot?.() ?? null,
    privacy:
      "No page content, full URLs, account data, setting values, or authentication data included.",
  };
}

async function buildErrorDiagnosticReport(
  error,
  {
    source = "popup_error",
    code = null,
    capturedAt = Date.now(),
    operation = null,
    settingIds = [],
    details = null,
  } = {},
  dependencies = {},
) {
  const snapshot = await buildDiagnosticSnapshot(dependencies);
  const rawMessage = cleanMessage(error?.message ?? error, "unknown_error");

  return {
    ...snapshot,
    errorCapturedAt: isoTimestamp(capturedAt, snapshot.probeGeneratedAt),
    trigger: { source: identifierOrNull(source) ?? "popup_error" },
    error: {
      code:
        identifierOrNull(code) ??
        identifierOrNull(rawMessage) ??
        "unknown_error",
      name: errorName(error),
      operation: identifierOrNull(operation),
      settingIds: normalizedSettingIds(settingIds),
      rawMessage,
      stack: sanitizedStack(error),
      storageMutation: storageMutationIdentity(error),
      expectedRevision: finiteOrNull(details?.expectedRevision),
      actualRevision: finiteOrNull(details?.actualRevision),
      reportedErrors: finiteOrNull(details?.reportedErrors),
    },
    state: { persistence: "unknown", application: "unknown" },
    delivery: null,
  };
}

function buildStartupDiagnosticReport(
  error,
  { capturedAt = error?.capturedAt ?? Date.now(), ...dependencies } = {},
) {
  return buildErrorDiagnosticReport(
    error,
    {
      source: "popup_startup_error",
      code: cleanMessage(error?.message ?? error, "popup_startup_failed"),
      capturedAt,
      operation: "popup_bootstrap",
    },
    dependencies,
  );
}

async function buildRuntimeDiagnosticReport(error, dependencies = {}) {
  const message = cleanMessage(error?.message ?? error, "runtime_apply_failed");
  const description = describeRuntimeActionError(error);
  const parsed = parseErrorMessage(message);
  const context = errorContext(error);
  const report = await buildErrorDiagnosticReport(
    error,
    {
      source: "runtime_error",
      code: description.code,
      capturedAt: context.capturedAt ?? Date.now(),
      operation: context.operation,
      settingIds: context.settingIds,
      details: {
        expectedRevision:
          context.expectedRevision ?? parsed.expectedRevision,
        actualRevision: context.responseRevision ?? parsed.actualRevision,
        reportedErrors:
          context.responseErrors ?? parsed.reportedErrors,
      },
    },
    dependencies,
  );

  return {
    ...report,
    state: describeRuntimeActionError(error).state,
    recovery: describeRuntimeActionError(error).recovery,
    error: { ...report.error, rawMessage: message },
    delivery: {
      supported: context.supported,
      delivered: context.delivered,
      responseReceived: context.responseReceived,
      responseApplied: context.responseApplied,
      transportError: context.transportError,
    },
  };
}

async function buildManualDiagnosticReport(dependencies = {}) {
  const snapshot = await buildDiagnosticSnapshot(dependencies);
  return {
    ...snapshot,
    errorCapturedAt: null,
    trigger: { source: "manual_settings_page" },
    error: null,
    state: { persistence: "unknown", application: "unknown" },
    delivery: null,
  };
}

async function copyRuntimeDiagnosticReport(report, {
  navigatorRef = globalThis.navigator,
} = {}) {
  // A retry with an already collected report must invoke writeText before any
  // await: older Safari versions do not support promise-backed ClipboardItem.
  if (report && typeof report.then !== "function" && navigatorRef?.clipboard?.writeText) {
    const text = JSON.stringify(report, null, 2);
    await navigatorRef.clipboard.writeText(text);
    return text;
  }
  const textPromise = Promise.resolve(report).then(value => JSON.stringify(value, null, 2));
  void textPromise.catch(() => {});
  // Start clipboard.write during the click gesture; Safari may revoke activation
  // if collection is awaited before invoking the clipboard API.
  if (navigatorRef?.clipboard?.write && typeof globalThis.ClipboardItem === "function") {
    const blobPromise = textPromise.then(text => new Blob([text], { type: "text/plain" }));
    void blobPromise.catch(() => {});
    await navigatorRef.clipboard.write([new globalThis.ClipboardItem({ "text/plain": blobPromise })]);
    return await textPromise;
  }
  if (!navigatorRef?.clipboard?.writeText) {
    await textPromise.catch(() => {});
    throw new Error("clipboard_unavailable");
  }
  const text = await textPromise;
  await navigatorRef.clipboard.writeText(text);
  return text;
}

return Object.freeze({ build: buildRuntimeDiagnosticReport, buildManual: buildManualDiagnosticReport, buildError: buildErrorDiagnosticReport, buildStartup: buildStartupDiagnosticReport, copy: copyRuntimeDiagnosticReport, createConfirmationError: createRuntimeConfirmationError, describe: describeRuntimeActionError });
}
root.ExtensionDiagnostics = Object.freeze({ createReportService, cleanMessage, finiteOrNull, identifierOrNull, normalizedSettingIds, countLeafValues, sanitizeLifecycleEvidence, sanitizeContentEvidence });
})(globalThis);
