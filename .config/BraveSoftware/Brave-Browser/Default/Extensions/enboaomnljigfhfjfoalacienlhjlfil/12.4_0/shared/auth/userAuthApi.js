/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { fetchWithTimeout } from "../api/httpClient.js";

const DEFAULT_API_ROOT = "https://untrap.app/api/v2";

export class UserAuthApiError extends Error {
  constructor(code, status = 0, details = null) {
    super(code);
    this.name = "UserAuthApiError";
    this.code = code;
    this.status = status;
    if (details !== null) this.details = details;
  }
}

async function requestJson(url, { method = "GET", body, accessToken } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  try {
    const response = await fetchWithTimeout(url, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    let payload = null;
    try {
      payload = await response.json();
    } catch (_error) {
      // Non-JSON failures are normalized below without exposing response text.
    }
    if (!response.ok) {
      const code = payload?.error?.code ?? `user_auth_http_${response.status}`;
      throw new UserAuthApiError(code, response.status);
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw new UserAuthApiError("user_auth_invalid_response", 502);
    }
    return payload;
  } catch (error) {
    if (error instanceof UserAuthApiError) throw error;
    throw new UserAuthApiError(
      error?.name === "AbortError"
        ? "user_auth_timeout"
        : "user_auth_network_error",
    );
  }
}

export function createUserAuthApi({
  apiRoot = DEFAULT_API_ROOT,
  product = "untrap",
} = {}) {
  const root = `${apiRoot.replace(/\/$/, "")}/${product}`;

  return Object.freeze({
    login: ({ email, password }) =>
      requestJson(`${root}/auth/login`, {
        method: "POST",
        body: {
          email,
          password,
        },
      }),

    signup: ({ email, password }) =>
      requestJson(`${root}/auth/signup`, {
        method: "POST",
        body: { email, password },
      }),

    requestEmailVerification: ({ email, password }) =>
      requestJson(`${root}/auth/email-verification/request`, {
        method: "POST",
        body: { email, password },
      }),

    confirmEmailVerification: ({ challengeId, code }) =>
      requestJson(`${root}/auth/email-verification/confirm`, {
        method: "POST",
        body: { challenge_id: challengeId, code },
      }),

    requestPasswordReset: ({ email }) =>
      requestJson(`${root}/auth/password-reset/request`, {
        method: "POST",
        body: { email },
      }),

    refresh: ({ refreshToken }) =>
      requestJson(`${root}/auth/refresh`, {
        method: "POST",
        body: { refresh_token: refreshToken },
      }),

    logout: ({ accessToken }) =>
      requestJson(`${root}/auth/logout`, {
        method: "POST",
        accessToken,
      }),

    getMe: ({ accessToken }) =>
      requestJson(`${root}/me`, { accessToken }),

    getEntitlement: ({ accessToken }) =>
      requestJson(`${root}/me/entitlement`, { accessToken }),

    createPaddleCheckout: ({ accessToken }) =>
      requestJson(`${root}/me/billing/paddle/checkout`, {
        method: "POST",
        accessToken,
      }),

    createPlusPurchaseFlow: ({
      context,
      paywallType = null,
      featureId = null,
      accessToken = "",
    }) =>
      requestJson(
        `${root}/${accessToken ? "me/" : ""}plus/purchase-flows`,
        {
          method: "POST",
          ...(accessToken ? { accessToken } : {}),
          body: {
            context,
            ...(paywallType ? { paywall_type: paywallType } : {}),
            ...(featureId ? { feature_id: featureId } : {}),
          },
        },
      ),

    claimPlusPurchaseFlow: ({ claimToken }) =>
      requestJson(`${root}/plus/purchase-flows/claim`, {
        method: "POST",
        body: { claim_token: claimToken },
      }),

    getSettings: ({ accessToken }) =>
      requestJson(`${root}/me/settings`, { accessToken }),

    updateSettings: ({ accessToken, settings }) =>
      requestJson(`${root}/me/settings`, {
        method: "PUT",
        accessToken,
        body: settings,
      }),

    getSettingsSync: ({ accessToken, platform }) =>
      requestJson(
        `${root}/me/settings/sync?platform=${encodeURIComponent(platform)}`,
        { accessToken },
      ),

    mergeSettingsSync: ({ accessToken, request }) =>
      requestJson(`${root}/me/settings/sync`, {
        method: "POST",
        accessToken,
        body: request,
      }),

    updatePassword: ({ accessToken, currentPassword, newPassword }) =>
      requestJson(`${root}/me/password`, {
        method: "PUT",
        accessToken,
        body: {
          current_password: currentPassword,
          new_password: newPassword,
        },
      }),

    deleteAccount: ({ accessToken }) =>
      requestJson(`${root}/me`, {
        method: "DELETE",
        accessToken,
      }),
  });
}

export const userAuthApi = createUserAuthApi();
