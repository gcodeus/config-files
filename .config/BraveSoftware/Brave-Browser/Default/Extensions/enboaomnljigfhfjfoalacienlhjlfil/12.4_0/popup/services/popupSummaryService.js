/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { browser } from "../../shared/globalHelpers.js";
import { getConst } from "../../shared/constants/storageKeys.js";
import "../../shared/auth/summaryRequestMessages.js";
import "../../shared/auth/summaryRequestIdentity.js";
import "../../shared/auth/summaryExecutionClient.js";

import { messagingService } from "./messagingService.js";
import { storageService } from "./storageService.js";

const executionClient = globalThis.UnTrapShared.summaryExecutionClient.create({
  sendMessage: message => browser.runtime.sendMessage(message),
});
const authRequiredCodes = new Set([
  "no_user_session",
  "missing_access_token",
  "invalid_access_token",
  "access_token_expired",
  "session_revoked",
  "session_credentials_changed",
  "token_product_mismatch",
]);

const tabOperations = Object.freeze({
  keyInsights: "insight",
  timeStampsSummary: "timestamp",
  topComments: "comments",
  transcripts: "translate",
});

function getVideoId(rawUrl) {
  return globalThis.UnTrapShared.summaryRequestIdentity.videoId(rawUrl);
}

function canonicalVideoUrl(videoId) {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

async function readSettings() {
  const result = await storageService.get([
    getConst.system,
    getConst.optionsState,
  ]);
  const systemState = result[getConst.system] ?? {};
  const optionsState = result[getConst.optionsState] ?? {};
  const summaryState = systemState[getConst.summarizeWindowState] ?? {};

  return {
    addSummaryButton:
      optionsState[getConst.addSummarizeButtonState] ?? false,
    language:
      summaryState[getConst.transcriptTranslateLanguage] ?? "English",
    generateAutomatically:
      summaryState[getConst.isGenerateAutomatically] ?? true,
  };
}

function bodyForRequest({ operation, context, settings, chunkNumber }) {
  const base = {
    url: canonicalVideoUrl(context.videoId),
    language: settings.language,
  };

  switch (operation) {
    case "insight":
      return base;
    case "timestamp":
      if (!Number.isFinite(context.duration) || context.duration <= 0) {
        throw new PopupSummaryError("summary_video_metadata_unavailable");
      }
      return {
        ...base,
        duration: context.duration,
      };
    case "comments":
      return base;
    case "translate":
      return chunkNumber
        ? { ...base, is_initial: false, chunk_number: chunkNumber }
        : { ...base, is_initial: true };
    default:
      throw new PopupSummaryError("summary_invalid_request");
  }
}

function createClientEventId() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

async function reportDelivery(delivery, eventType, timing) {
  if (!delivery?.eventUrl || !delivery?.eventToken) return;
  const now = performance.now();
  const event = {
    event_id: createClientEventId(),
    event_type: eventType,
    render_duration_ms:
      eventType === "response_received"
        ? null
        : Math.max(0, Math.round(now - timing.responseReceivedAt)),
    total_duration_ms: Math.max(0, Math.round(now - timing.requestStartedAt)),
  };

  try {
    await fetch(delivery.eventUrl, {
      method: "POST",
      keepalive: true,
      headers: {
        "Content-Type": "application/json",
        "X-Summary-Event-Token": delivery.eventToken,
      },
      body: JSON.stringify(event),
    });
  } catch (_error) {
    // Client delivery diagnostics never block the Summary UI.
  }
}

async function performRequest({ operation, context, settings, chunkNumber, signal }) {
  const requestStartedAt = performance.now();
  let response;
  try {
    response = await executionClient.request({
      operation,
      body: bodyForRequest({ operation, context, settings, chunkNumber }),
      signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new PopupSummaryError(error?.code ?? "summary_unavailable", error?.status, error?.details);
  }
  if (signal?.aborted) throw new DOMException("Summary observation aborted", "AbortError");

  const timing = {
    requestStartedAt,
    responseReceivedAt: performance.now(),
  };
  let rendered = false;
  void reportDelivery(response.delivery, "response_received", timing).catch(
    (error) => console.error("Unable to report Summary delivery", error),
  );
  return {
    payload: response.payload,
    markRendered() {
      if (rendered || signal?.aborted) return Promise.resolve(false);
      rendered = true;
      return reportDelivery(response.delivery, "rendered", timing)
        .then(() => true)
        .catch((error) => {
          console.error("Unable to report Summary rendering", error);
          return false;
        });
    },
  };
}

export class PopupSummaryError extends Error {
  constructor(code, status = null, details = null) {
    super(code);
    this.name = "PopupSummaryError";
    this.code = code;
    this.status = status;
    if (details !== null) this.details = details;
  }

  get requiresAuthentication() {
    return authRequiredCodes.has(this.code);
  }
}

export const popupSummaryService = {
  async getContext() {
    const rawContext = await messagingService.getPopupSummaryContext();
    const videoId = getVideoId(rawContext?.url ?? "");
    if (!videoId) return null;

    return {
      videoId,
      tabId: rawContext.tabId,
      url: canonicalVideoUrl(videoId),
      title:
        rawContext?.title?.replace(/\s+-\s+YouTube$/, "").trim() ||
        "YouTube video",
      duration: Number.isFinite(rawContext?.duration)
        ? Math.max(0, Math.floor(rawContext.duration))
        : 0,
    };
  },

  readSettings,

  async getSummary({ tabId, context, settings, chunkNumber = null, signal }) {
    const operation = tabOperations[tabId];
    if (!operation) throw new PopupSummaryError("summary_invalid_request");
    // The background owns reuse and identity checks. Never retain accountless
    // payload promises in the popup across navigation or session changes.
    return performRequest({ operation, context, settings, chunkNumber, signal });
  },
};
