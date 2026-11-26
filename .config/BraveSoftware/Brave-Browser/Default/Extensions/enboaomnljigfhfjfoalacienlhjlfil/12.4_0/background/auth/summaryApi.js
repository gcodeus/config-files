/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { UserAuthApiError } from "../../shared/auth/userAuthApi.js";

const SUMMARY_ENDPOINTS = Object.freeze({
  insight: "https://untrap.app/api/v2/untrap/summarize/insight",
  timestamp: "https://untrap.app/api/v2/untrap/summarize/timestamp",
  comments: "https://untrap.app/api/v2/untrap/summarize/comments",
  translate: "https://untrap.app/api/v2/untrap/summarize/transcription",
});
const SUMMARY_LIMITS_ENDPOINT =
  "https://untrap.app/api/v2/untrap/summarize/limits";

const SUMMARY_BODY_FIELDS = Object.freeze({
  insight: Object.freeze(["url", "language"]),
  timestamp: Object.freeze(["url", "language", "duration"]),
  comments: Object.freeze(["url", "language"]),
  translate: Object.freeze(["url", "language", "chunk_number", "is_initial"]),
});

const DEFAULT_TIMEOUT_MS = 60_000;
const MAX_TIMEOUT_MS = 120_000;

function normalizedTimeout(value) {
  if (!Number.isFinite(value)) return DEFAULT_TIMEOUT_MS;
  return Math.min(MAX_TIMEOUT_MS, Math.max(1_000, Math.round(value)));
}

function errorCode(payload, status) {
  if (typeof payload?.code === "string") return payload.code;
  if (typeof payload?.error?.code === "string") return payload.error.code;
  if (typeof payload?.error === "string") return payload.error;
  return `summary_http_${status}`;
}

export function normalizeSummaryCreditDetails(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const capacity = value.capacity;
  const remaining = value.remaining;
  if (
    !Number.isInteger(capacity) ||
    capacity < 1 ||
    capacity > 100 ||
    !Number.isInteger(remaining) ||
    remaining < 0 ||
    remaining > capacity
  ) {
    return null;
  }

  const nextRefillAt = value.next_refill_at;
  const hasValidNextRefill =
    nextRefillAt === null ||
    (typeof nextRefillAt === "string" &&
      nextRefillAt.length <= 64 &&
      Number.isFinite(Date.parse(nextRefillAt)));
  if (!hasValidNextRefill) return null;

  const refillIntervalSeconds = value.refill_interval_seconds;
  if (
    !Number.isInteger(refillIntervalSeconds) ||
    refillIntervalSeconds < 1 ||
    refillIntervalSeconds > 604_800
  ) {
    return null;
  }

  return Object.freeze({
    unlimited: value.unlimited === true,
    remaining,
    capacity,
    next_refill_at: nextRefillAt,
    refill_interval_seconds: refillIntervalSeconds,
  });
}

function minimalSummaryBody(operation, body) {
  const fields = SUMMARY_BODY_FIELDS[operation];
  if (!fields || !body || typeof body !== "object" || Array.isArray(body)) {
    throw new UserAuthApiError("summary_invalid_request", 400);
  }
  return Object.fromEntries(
    fields
      .filter((field) => Object.prototype.hasOwnProperty.call(body, field))
      .map((field) => [field, body[field]]),
  );
}

export async function requestSummary({
  accessToken,
  operation,
  body,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  const endpoint = SUMMARY_ENDPOINTS[operation];
  if (!endpoint) {
    throw new UserAuthApiError("summary_invalid_request", 400);
  }
  const requestBody = minimalSummaryBody(operation, body);

  const controller = new AbortController();
  const timerId = setTimeout(
    () => controller.abort(),
    normalizedTimeout(timeoutMs),
  );

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "X-Summary-Client-Events": "1",
        "Accept": "application/vnd.untrap.summary.v2+json",
      },
      body: JSON.stringify(requestBody),
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch (_error) {
      // A stable error is returned below without exposing an HTML response.
    }

    if (!response.ok) {
      throw new UserAuthApiError(
        errorCode(payload, response.status),
        response.status,
        normalizeSummaryCreditDetails(payload?.details),
      );
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw new UserAuthApiError("summary_invalid_response", 502);
    }

    const jobId = response.headers.get("X-Summary-Job-ID");
    const eventToken = response.headers.get("X-Summary-Event-Token");
    return {
      payload,
      delivery:
        jobId && eventToken
          ? {
              jobId,
              eventToken,
              eventUrl: new URL(
                `jobs/${jobId}/client-events`,
                response.url || endpoint,
              ).toString(),
            }
          : null,
    };
  } catch (error) {
    if (error instanceof UserAuthApiError) throw error;
    if (error?.name === "AbortError") {
      throw new UserAuthApiError("summary_timeout", 408);
    }
    throw new UserAuthApiError("summary_network_error", 0);
  } finally {
    clearTimeout(timerId);
  }
}

export async function requestSummaryLimits({
  accessToken,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  const controller = new AbortController();
  const timerId = setTimeout(
    () => controller.abort(),
    normalizedTimeout(timeoutMs),
  );

  try {
    const response = await fetch(SUMMARY_LIMITS_ENDPOINT, {
      method: "GET",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
    });
    let payload = null;
    try {
      payload = await response.json();
    } catch (_error) {
      // A stable error is returned below without exposing an HTML response.
    }

    if (!response.ok) {
      throw new UserAuthApiError(
        errorCode(payload, response.status),
        response.status,
        normalizeSummaryCreditDetails(payload?.details),
      );
    }
    const hasCreditContract =
      Number.isInteger(payload?.credits?.remaining) &&
      Number.isInteger(payload?.credits?.capacity) &&
      typeof payload?.credits?.unlimited === "boolean";
    const hasLegacyContract = Boolean(payload?.daily && payload?.lifetime);
    if (
      !payload ||
      typeof payload !== "object" ||
      Array.isArray(payload) ||
      typeof payload.unlimited !== "boolean" ||
      (!hasCreditContract && !hasLegacyContract)
    ) {
      throw new UserAuthApiError("summary_invalid_response", 502);
    }
    return payload;
  } catch (error) {
    if (error instanceof UserAuthApiError) throw error;
    if (error?.name === "AbortError") {
      throw new UserAuthApiError("summary_timeout", 408);
    }
    throw new UserAuthApiError("summary_network_error", 0);
  } finally {
    clearTimeout(timerId);
  }
}
