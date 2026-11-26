/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { UserAuthApiError } from "../../shared/auth/userAuthApi.js";
import { normalizeSummaryCreditDetails } from "./summaryApi.js";

const ENDPOINT = "https://untrap.app/api/v2/untrap/summarize/jobs";
const ID = /^[a-f0-9]{32}$/;
const invalid = () => { throw new UserAuthApiError("summary_invalid_response", 502); };

export async function requestSummaryExecution({ accessToken, operation, body, requestKey, jobId = null }) {
  if ((jobId !== null && !ID.test(jobId)) || !ID.test(requestKey)) throw new UserAuthApiError("summary_invalid_request", 400);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch(jobId ? `${ENDPOINT}/${jobId}` : ENDPOINT, {
      method: jobId ? "GET" : "POST",
      redirect: "error",
      signal: controller.signal,
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json", "Accept": "application/vnd.untrap.summary.v2+json",
        ...(jobId ? {} : { "Idempotency-Key": requestKey }) },
      ...(jobId ? {} : { body: JSON.stringify({ operation, body }) }),
    });
    let data;
    try { data = await response.json(); } catch { /* Never forward an HTML error page. */ }
    if (!response.ok) {
      throw new UserAuthApiError(
        typeof data?.code === "string" ? data.code : typeof data?.error?.code === "string" ? data.error.code : `summary_http_${response.status}`,
        response.status, normalizeSummaryCreditDetails(data?.details),
      );
    }
    if (!data || !ID.test(data.jobId) || (jobId && data.jobId !== jobId) ||
        typeof data.expiresAt !== "string" || !Number.isFinite(Date.parse(data.expiresAt))) invalid();
    const result = { jobId: data.jobId, state: data.state, expiresAt: Date.parse(data.expiresAt) };
    if (["queued", "running"].includes(data.state)) {
      if (response.status !== 202) invalid();
      return { ...result, retryAfterMs: 1000 };
    }
    if (response.status !== 200 || !["completed", "failed"].includes(data.state) ||
        !Number.isInteger(data.responseStatus) || data.responseStatus < 200 || data.responseStatus > 599 ||
        (data.state === "completed") !== (data.responseStatus < 400) ||
        !data.payload || typeof data.payload !== "object" || Array.isArray(data.payload)) invalid();
    if (data.state === "completed") {
      if (data.delivery?.jobId !== data.jobId || !/^[a-f0-9]{64}$/.test(data.delivery?.eventToken ?? "")) invalid();
      result.delivery = { jobId: data.jobId, eventToken: data.delivery.eventToken,
        eventUrl: `${ENDPOINT}/${data.jobId}/client-events` };
    }
    return { ...result, payload: data.payload, responseStatus: data.responseStatus };
  } catch (error) {
    if (error instanceof UserAuthApiError) throw error;
    throw new UserAuthApiError(error?.name === "AbortError" ? "summary_timeout" : "summary_network_error", error?.name === "AbortError" ? 408 : 0);
  } finally { clearTimeout(timer); }
}
