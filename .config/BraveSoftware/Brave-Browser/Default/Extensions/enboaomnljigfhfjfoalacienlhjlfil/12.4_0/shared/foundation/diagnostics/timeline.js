/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// Generated shared runtime (diagnostics/timeline.js); edit shared sources and run scripts/sync_shared_extension_runtime.py --write.

(function installTimeline(root) {
const SCHEMA_VERSION = 1;
const DEFAULT_MAX_ENTRIES = 20;
const MAX_ENTRIES = 50;
const MAX_IDENTIFIER_LENGTH = 120;
const SAFE_IDENTIFIER = /^[A-Za-z][A-Za-z0-9_.:-]*$/;

function boundedEntryCount(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return DEFAULT_MAX_ENTRIES;
  return Math.max(1, Math.min(MAX_ENTRIES, Math.floor(numeric)));
}

function identifierOrFallback(value, fallback) {
  const identifier = String(value ?? "").trim().slice(0, MAX_IDENTIFIER_LENGTH);
  return SAFE_IDENTIFIER.test(identifier) ? identifier : fallback;
}

function safeErrorCode(error, fallback = "popup_stage_failed") {
  return identifierOrFallback(error?.code, null)
    ?? identifierOrFallback(error?.message ?? error, null)
    ?? fallback;
}

function safeErrorName(error) {
  return identifierOrFallback(error?.name, "Error");
}

function safeTimestamp(value) {
  const timestamp = Number(value);
  if (!Number.isFinite(timestamp)) return null;

  try {
    return new Date(timestamp).toISOString();
  } catch {
    return null;
  }
}

function safeDuration(startedAt, completedAt) {
  const duration = Number(completedAt) - Number(startedAt);
  return Number.isFinite(duration) ? Math.max(0, Math.round(duration)) : null;
}

function cloneEntry(entry) {
  return {
    stage: entry.stage,
    outcome: entry.outcome,
    startedAt: entry.startedAt,
    completedAt: entry.completedAt,
    durationMs: entry.durationMs,
    errorCode: entry.errorCode,
    errorName: entry.errorName,
  };
}

/**
 * Privacy-safe, in-memory breadcrumbs for one popup bootstrap attempt.
 *
 * Entries intentionally contain only fixed stage identifiers, result status,
 * timing, and normalized error codes. They never retain URLs, settings,
 * request payloads, raw error messages, stacks, or account data.
 */
function createPopupStartupTimeline({
  now = () => Date.now(),
  maxEntries = DEFAULT_MAX_ENTRIES,
} = {}) {
  const limit = boundedEntryCount(maxEntries);
  let attemptNumber = 0;
  let attempt = null;
  let entries = [];

  function startAttempt() {
    const startedAt = now();
    attemptNumber += 1;
    entries = [];
    attempt = {
      attemptId: `popup-${Math.max(0, Math.floor(Number(startedAt) || 0)).toString(36)}-${attemptNumber}`,
      startedAt,
      completedAt: null,
      outcome: "in_progress",
      errorCode: null,
      errorName: null,
    };
  }

  function ensureAttempt() {
    if (!attempt) startAttempt();
    return attempt;
  }

  function append(entry) {
    entries.push(entry);
    if (entries.length > limit) {
      entries = entries.slice(entries.length - limit);
    }
  }

  function startStage(stage) {
    ensureAttempt();
    const normalizedStage = identifierOrFallback(stage, "unknown_stage");
    const startedAt = now();
    let settled = false;

    function settle(outcome, error = null) {
      if (settled) return false;
      settled = true;

      const completedAt = now();
      append({
        stage: normalizedStage,
        outcome,
        startedAt: safeTimestamp(startedAt),
        completedAt: safeTimestamp(completedAt),
        durationMs: safeDuration(startedAt, completedAt),
        errorCode: outcome === "failed" ? safeErrorCode(error) : null,
        errorName: outcome === "failed" ? safeErrorName(error) : null,
      });
      return true;
    }

    return Object.freeze({
      succeed: () => settle("succeeded"),
      fail: (error) => settle("failed", error),
    });
  }

  async function track(stage, operation) {
    const checkpoint = startStage(stage);
    try {
      const result = await operation();
      checkpoint.succeed();
      return result;
    } catch (error) {
      checkpoint.fail(error);
      throw error;
    }
  }

  function completeAttempt(error = null) {
    const current = ensureAttempt();
    if (current.outcome !== "in_progress") return getSnapshot();

    const completedAt = now();
    current.completedAt = completedAt;
    current.outcome = error ? "failed" : "succeeded";
    current.errorCode = error ? safeErrorCode(error, "popup_bootstrap_failed") : null;
    current.errorName = error ? safeErrorName(error) : null;
    return getSnapshot();
  }

  function getSnapshot() {
    const current = ensureAttempt();
    const finishedAt = current.completedAt;
    const currentTime = finishedAt ?? now();

    return {
      schemaVersion: SCHEMA_VERSION,
      source: "popup_startup",
      attemptId: current.attemptId,
      startedAt: safeTimestamp(current.startedAt),
      completedAt: safeTimestamp(finishedAt),
      outcome: current.outcome,
      durationMs: safeDuration(current.startedAt, currentTime),
      errorCode: current.errorCode,
      errorName: current.errorName,
      entries: entries.map(cloneEntry),
    };
  }

  return Object.freeze({
    startAttempt,
    startStage,
    track,
    completeAttempt,
    getSnapshot,
  });
}

const popupStartupTimeline = createPopupStartupTimeline();

function getPopupStartupTimelineSnapshot() {
  return popupStartupTimeline.getSnapshot();
}

root.ExtensionDiagnosticTimeline = { createPopupStartupTimeline, popupStartupTimeline, getPopupStartupTimelineSnapshot };
})(globalThis);
