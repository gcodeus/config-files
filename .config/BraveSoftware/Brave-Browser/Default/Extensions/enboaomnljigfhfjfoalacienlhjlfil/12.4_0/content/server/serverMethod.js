/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// Classic-script transport retained only for content-side summary calls.

// MARK: - Internal helpers

function _normalizeHttpError(error) {
  if (error?.name === "AbortError") {
    return new Error("Request timeout expired");
  }
  return error;
}

function _ensureSuccessfulResponse(response) {
  if (!response.ok) {
    const statusText = response.statusText ? ` ${response.statusText}` : "";
    const error = new Error(`HTTP ${response.status}${statusText}`);
    error.name = "HttpStatusError";
    error.status = response.status;
    throw error;
  }

  return response;
}

async function _fetchWithTimeout(url, options = {}, timeoutMs = 6000) {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timerId);
  }
}

async function _requestJson(url, options) {
  try {
    const response = await _fetchWithTimeout(url, options);
    _ensureSuccessfulResponse(response);
    return await response.json();
  } catch (error) {
    throw _normalizeHttpError(error);
  }
}

const _ENDPOINTS = {
  summarize: {
    insight: "https://untrap.app/api/v2/untrap/summarize/insight",
    timestamp: "https://untrap.app/api/v2/untrap/summarize/timestamp",
    comments: "https://untrap.app/api/v2/untrap/summarize/comments",
    translate: "https://untrap.app/api/v2/untrap/summarize/transcription",
  },
};
