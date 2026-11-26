/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

const DEFAULT_RESPONSE_TIMEOUT_MS = 5_000;

function runtimeError(browserApi) {
  try {
    return browserApi?.runtime?.lastError?.message ?? null;
  } catch (_error) {
    return null;
  }
}

/**
 * Safari can deliver a tab message while leaving the returned Promise pending
 * forever after an Xcode extension replacement. The content listener answers
 * through sendResponse(), so register the callback as the authoritative
 * completion path and keep the Promise as a second compatible path.
 */
export function sendTabMessageForResponse(
  browserApi,
  tabId,
  message,
  { timeoutMs = DEFAULT_RESPONSE_TIMEOUT_MS, frameId } = {},
) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (handler, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      handler(value);
    };
    const acceptResponse = (response) => {
      const messageError = runtimeError(browserApi);
      if (messageError) {
        finish(reject, new Error(messageError));
      } else if (response !== undefined) {
        finish(resolve, response);
      }
    };
    const timeoutId = setTimeout(() => {
      finish(reject, new Error("active_tab_response_timeout"));
    }, timeoutMs);

    let pending;
    let callbackRegistered = false;
    try {
      const args = frameId === undefined ? [] : [{ frameId }];
      pending = browserApi.tabs.sendMessage(tabId, message, ...args, acceptResponse);
      callbackRegistered = true;
    } catch (_callbackError) {
      try {
        // Firefox's browser namespace may reject callback overloads.
        const args = frameId === undefined ? [] : [{ frameId }];
        pending = browserApi.tabs.sendMessage(tabId, message, ...args);
      } catch (error) {
        finish(reject, error);
        return;
      }
    }

    if (pending && typeof pending.then === "function") {
      pending.then(acceptResponse, (error) => finish(reject, error));
    } else if (!callbackRegistered) {
      finish(
        reject,
        new Error("tabs_send_message_promise_unavailable"),
      );
    }
  });
}
