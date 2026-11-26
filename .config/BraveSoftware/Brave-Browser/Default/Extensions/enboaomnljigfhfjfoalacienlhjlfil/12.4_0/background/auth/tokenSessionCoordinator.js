/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { UserAuthApiError } from "../../shared/auth/userAuthApi.js";
import "../../shared/auth/sessionIdentityChanges.js";

export const TOKEN_SESSION_STORAGE_KEY = globalThis.UnTrapShared.sessionIdentityChanges.storageKey;
export const PLUS_PURCHASE_FLOW_STORAGE_KEY =
  "untrap_plus_purchase_flows_v1";
const TOKEN_SESSION_VERSION = 1;
const PLUS_PURCHASE_FLOW_VERSION = 1;
const MAX_PENDING_PURCHASE_FLOWS = 5;
const ACCESS_REFRESH_SKEW_MS = 30_000;
const CHALLENGE_ID_PATTERN = /^[0-9a-f]{32}$/;
const FLOW_TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;
const PURCHASE_CONTEXT_PATTERN = /^[a-z][a-z0-9_]{0,47}$/;
const OFFER_LOCALE_PATTERN =
  /^[A-Za-z]{2,3}(?:-[A-Za-z]{4})?(?:-(?:[A-Za-z]{2}|\d{3}))?$/;
const PURCHASE_OFFER_HOSTS = Object.freeze({
  untrap: "untrap.app",
  social: "socialfocus.app",
});

const TERMINAL_SESSION_CODES = new Set([
  "invalid_refresh_token",
  "refresh_token_expired",
  "refresh_token_reused",
  "session_credentials_changed",
  "session_revoked",
]);

function isNonEmptyString(value) {
  return typeof value === "string" && value.length > 0;
}

function requirePositiveSeconds(value) {
  return Number.isFinite(value) && value > 0;
}

function validateTokenResponse(payload, product) {
  if (
    !payload ||
    !isNonEmptyString(payload.access_token) ||
    !isNonEmptyString(payload.refresh_token) ||
    !isNonEmptyString(payload.session_id) ||
    !requirePositiveSeconds(payload.expires_in) ||
    !requirePositiveSeconds(payload.refresh_expires_in) ||
    !payload.user ||
    !isNonEmptyString(payload.user.uuid) ||
    !isNonEmptyString(payload.user.email) ||
    payload.user.product !== product
  ) {
    throw new UserAuthApiError("user_auth_invalid_response", 502);
  }
}

function validStoredSession(value, product) {
  return Boolean(
    value &&
      value.version === TOKEN_SESSION_VERSION &&
      value.product === product &&
      isNonEmptyString(value.refreshToken) &&
      Number.isFinite(value.refreshExpiresAt) &&
      isNonEmptyString(value.sessionId) &&
      value.user?.product === product &&
      isNonEmptyString(value.user?.uuid) &&
      isNonEmptyString(value.user?.email),
  );
}

function validPendingPurchaseFlow(value, product, now) {
  return Boolean(
    value &&
      value.version === PLUS_PURCHASE_FLOW_VERSION &&
      value.product === product &&
      CHALLENGE_ID_PATTERN.test(value.flowId ?? "") &&
      FLOW_TOKEN_PATTERN.test(value.claimToken ?? "") &&
      Number.isFinite(value.expiresAt) &&
      value.expiresAt > now &&
      PURCHASE_CONTEXT_PATTERN.test(value.context ?? ""),
  );
}

function errorCode(error) {
  return typeof error?.code === "string"
    ? error.code
    : "user_auth_unavailable";
}

function verificationChallenge(payload, email, product) {
  const verification = payload?.verification;
  if (
    !verification ||
    !CHALLENGE_ID_PATTERN.test(verification.challenge_id ?? "") ||
    !requirePositiveSeconds(verification.expires_in) ||
    !isNonEmptyString(email)
  ) {
    throw new UserAuthApiError("user_auth_invalid_response", 502);
  }
  if (payload?.user && payload.user.product !== product) {
    throw new UserAuthApiError("user_auth_invalid_response", 502);
  }
  return {
    verificationRequired: true,
    email,
    challengeId: verification.challenge_id,
    expiresIn: verification.expires_in,
  };
}

export function createTokenSessionCoordinator({
  repository,
  api,
  product = "untrap",
  clock = { now: () => Date.now() },
  onSessionInvalidated = async () => {},
}) {
  let accessState = null;
  let queue = Promise.resolve();

  function enqueue(operation) {
    const task = queue.then(operation);
    queue = task.catch(() => undefined);
    return task;
  }

  async function clearStoredSession({ notify = false } = {}) {
    accessState = null;
    await repository.remove([TOKEN_SESSION_STORAGE_KEY]);
    if (notify) await onSessionInvalidated();
  }

  async function stillOwnsStoredSession(authorization) {
    const stored = (await repository.get(TOKEN_SESSION_STORAGE_KEY))[TOKEN_SESSION_STORAGE_KEY];
    return stored?.sessionId === authorization.session.sessionId &&
      stored?.user?.uuid === authorization.session.user.uuid && stored?.product === product;
  }

  async function loadStoredSession() {
    const result = await repository.get(TOKEN_SESSION_STORAGE_KEY);
    const session = result[TOKEN_SESSION_STORAGE_KEY];
    if (!validStoredSession(session, product)) {
      if (session !== undefined) await clearStoredSession({ notify: true });
      return null;
    }
    if (session.refreshExpiresAt <= clock.now()) {
      await clearStoredSession({ notify: true });
      return null;
    }
    return session;
  }

  async function saveTokenResponse(payload) {
    validateTokenResponse(payload, product);
    const now = clock.now();
    const session = {
      version: TOKEN_SESSION_VERSION,
      product,
      refreshToken: payload.refresh_token,
      refreshExpiresAt: now + payload.refresh_expires_in * 1000,
      sessionId: payload.session_id,
      user: {
        uuid: payload.user.uuid,
        email: payload.user.email,
        product,
        isTester: payload.user.is_tester === true,
      },
      updatedAt: now,
    };
    accessState = {
      token: payload.access_token,
      expiresAt: now + payload.expires_in * 1000,
      sessionId: payload.session_id,
    };
    await repository.set({ [TOKEN_SESSION_STORAGE_KEY]: session });
    return session;
  }

  async function loadPendingPurchaseFlows() {
    const result = await repository.get(PLUS_PURCHASE_FLOW_STORAGE_KEY);
    const stored = result[PLUS_PURCHASE_FLOW_STORAGE_KEY];
    if (!Array.isArray(stored)) {
      if (stored !== undefined) {
        await repository.remove([PLUS_PURCHASE_FLOW_STORAGE_KEY]);
      }
      return [];
    }
    const valid = stored.filter((flow) =>
      validPendingPurchaseFlow(flow, product, clock.now()),
    );
    if (valid.length !== stored.length) {
      if (valid.length) {
        await repository.set({ [PLUS_PURCHASE_FLOW_STORAGE_KEY]: valid });
      } else {
        await repository.remove([PLUS_PURCHASE_FLOW_STORAGE_KEY]);
      }
    }
    return valid;
  }

  async function savePendingPurchaseFlow(flow) {
    const pending = (await loadPendingPurchaseFlows()).filter(
      (item) => item.flowId !== flow.flowId,
    );
    pending.push(flow);
    await repository.set({
      [PLUS_PURCHASE_FLOW_STORAGE_KEY]: pending.slice(
        -MAX_PENDING_PURCHASE_FLOWS,
      ),
    });
  }

  function purchaseFlowFromResponse(payload, context, requestedLocale) {
    const flow = payload?.flow;
    let url;
    try {
      url = new URL(flow?.offer_url ?? "");
    } catch (_error) {
      throw new UserAuthApiError("user_auth_invalid_response", 502);
    }
    const offerToken = new URLSearchParams(url.hash.slice(1)).get("flow");
    if (
      flow?.authority !== "server" ||
      !CHALLENGE_ID_PATTERN.test(flow?.id ?? "") ||
      !FLOW_TOKEN_PATTERN.test(flow?.claim_token ?? "") ||
      !FLOW_TOKEN_PATTERN.test(offerToken ?? "") ||
      !requirePositiveSeconds(flow?.expires_in) ||
      url.protocol !== "https:" ||
      url.hostname !== PURCHASE_OFFER_HOSTS[product] ||
      url.pathname !== "/offer"
    ) {
      throw new UserAuthApiError("user_auth_invalid_response", 502);
    }
    const offerHash = new URLSearchParams(url.hash.slice(1));
    offerHash.set("locale", requestedLocale);
    url.hash = offerHash.toString();
    return {
      version: PLUS_PURCHASE_FLOW_VERSION,
      product,
      flowId: flow.id,
      claimToken: flow.claim_token,
      expiresAt: clock.now() + flow.expires_in * 1000,
      context,
      locale: requestedLocale,
      createdAt: clock.now(),
      url: url.toString(),
    };
  }

  async function refreshAccess(session) {
    try {
      const refreshed = await api.refresh({
        refreshToken: session.refreshToken,
      });
      return await saveTokenResponse(refreshed);
    } catch (error) {
      if (TERMINAL_SESSION_CODES.has(errorCode(error))) {
        await clearStoredSession({ notify: true });
      }
      throw error;
    }
  }

  async function ensureAccess() {
    const session = await loadStoredSession();
    if (!session) throw new UserAuthApiError("no_user_session", 401);
    if (
      accessState?.sessionId === session.sessionId &&
      accessState.expiresAt - ACCESS_REFRESH_SKEW_MS > clock.now()
    ) {
      return { accessToken: accessState.token, session };
    }
    const refreshedSession = await refreshAccess(session);
    return { accessToken: accessState.token, session: refreshedSession };
  }

  async function withAccess(operation) {
    let authorization = await ensureAccess();
    try {
      return await operation(authorization.accessToken);
    } catch (error) {
      const code = errorCode(error);
      if (code === "access_token_expired" || code === "invalid_access_token") {
        accessState = null;
        authorization = await ensureAccess();
        return await operation(authorization.accessToken);
      }
      if (TERMINAL_SESSION_CODES.has(code)) {
        await clearStoredSession({ notify: true });
      }
      throw error;
    }
  }

  async function entitlementSummary() {
    const payload = await withAccess((accessToken) =>
      api.getEntitlement({ accessToken }),
    );
    const entitlement = payload?.entitlement;
    if (
      !entitlement ||
      entitlement.key !== "pro" ||
      typeof entitlement.active !== "boolean" ||
      entitlement.authority !== "server"
    ) {
      throw new UserAuthApiError("user_auth_invalid_response", 502);
    }
    return entitlement;
  }

  async function paddleCheckoutOfferInternal() {
    const payload = await withAccess((accessToken) =>
      api.createPaddleCheckout({ accessToken }),
    );
    const checkout = payload?.checkout;
    let url;
    try {
      url = new URL(checkout?.url ?? "");
    } catch (_error) {
      throw new UserAuthApiError("user_auth_invalid_response", 502);
    }
    if (
      checkout?.authority !== "server" ||
      !requirePositiveSeconds(checkout?.expires_in) ||
      url.protocol !== "https:" ||
      url.hostname !== "untrap.app" ||
      url.pathname !== "/offer" ||
      !isNonEmptyString(
        new URLSearchParams(url.hash.slice(1)).get("identity"),
      )
    ) {
      throw new UserAuthApiError("user_auth_invalid_response", 502);
    }
    return {
      url: url.toString(),
      expiresIn: checkout.expires_in,
      authority: "server",
    };
  }

  async function startPlusPurchaseFlowInternal(
    context = "general",
    locale = "en",
    attribution = {},
  ) {
    if (!PURCHASE_CONTEXT_PATTERN.test(context)) {
      throw new UserAuthApiError("invalid_purchase_context", 400);
    }
    if (!OFFER_LOCALE_PATTERN.test(locale)) {
      throw new UserAuthApiError("invalid_purchase_locale", 400);
    }
    const session = await loadStoredSession();
    const purchaseRequest = {
      context,
      ...(attribution?.paywallType
        ? { paywallType: attribution.paywallType }
        : {}),
      ...(attribution?.featureId ? { featureId: attribution.featureId } : {}),
    };
    const createFlow = (request) =>
      session
        ? withAccess((accessToken) =>
            api.createPlusPurchaseFlow({ ...request, accessToken }),
          )
        : api.createPlusPurchaseFlow(request);
    let payload;
    try {
      payload = await createFlow(purchaseRequest);
    } catch (error) {
      const hasAttribution = Boolean(
        purchaseRequest.paywallType || purchaseRequest.featureId,
      );
      if (!hasAttribution || errorCode(error) !== "invalid_request") {
        throw error;
      }
      payload = await createFlow({ context });
    }
    const flow = purchaseFlowFromResponse(payload, context, locale);
    const { url, locale: flowLocale, ...claimProof } = flow;
    await savePendingPurchaseFlow(claimProof);
    return {
      url,
      expiresIn: Math.max(
        1,
        Math.floor((flow.expiresAt - clock.now()) / 1000),
      ),
      authority: "server",
      context,
      locale: flowLocale,
    };
  }

  async function claimPendingPlusPurchaseFlowInternal() {
    const pending = await loadPendingPurchaseFlows();
    if (!pending.length) return { pending: false };
    const keep = [];
    for (const flow of pending) {
      try {
        const payload = await api.claimPlusPurchaseFlow({
          claimToken: flow.claimToken,
        });
        const status = payload?.claim?.status;
        if (status === "claimed") {
          validateTokenResponse(payload.claim.auth, product);
          // A completed checkout must never silently replace a different owner.
          // Retain the proof: the server claim is idempotent and can be recovered
          // after an explicit sign-out rather than losing the paid purchase.
          const current = await loadStoredSession();
          if (current && current.user.uuid !== payload.claim.auth.user.uuid) {
            throw new UserAuthApiError("purchase_flow_account_mismatch", 409);
          }
          const activation = await activateTokenResponse(payload.claim.auth);
          await repository.remove([PLUS_PURCHASE_FLOW_STORAGE_KEY]);
          return {
            ...activation,
            pending: false,
            purchaseFlowClaimed: true,
          };
        }
        if (
          status === "awaiting_email_verification" ||
          status === "awaiting_entitlement" ||
          status === "awaiting_account_setup"
        ) {
          keep.push(flow);
          continue;
        }
        throw new UserAuthApiError("user_auth_invalid_response", 502);
      } catch (error) {
        if (
          errorCode(error) === "invalid_purchase_flow" ||
          errorCode(error) === "purchase_flow_expired"
        ) {
          continue;
        }
        throw error;
      }
    }
    if (keep.length) {
      await repository.set({ [PLUS_PURCHASE_FLOW_STORAGE_KEY]: keep });
    } else {
      await repository.remove([PLUS_PURCHASE_FLOW_STORAGE_KEY]);
    }
    return { pending: keep.length > 0 };
  }

  async function activateTokenResponse(response) {
    const session = await saveTokenResponse(response);
    try {
      const entitlement = await entitlementSummary();
      return {
        active: true,
        mode: "token",
        user: session.user,
        isPro: entitlement.active,
        entitlementAvailable: true,
      };
    } catch (error) {
      if (TERMINAL_SESSION_CODES.has(errorCode(error))) throw error;
      return {
        active: true,
        mode: "token",
        user: session.user,
        isPro: false,
        entitlementAvailable: false,
        error: errorCode(error),
      };
    }
  }

  async function loginInternal({ email, password }) {
    if (!isNonEmptyString(email) || !isNonEmptyString(password)) {
      throw new UserAuthApiError("invalid_credentials", 401);
    }
    const response = await api.login({ email, password });
    const previousSession = await loadStoredSession();
    if (previousSession) {
      try {
        await withAccess((accessToken) => api.logout({ accessToken }));
      } catch (_error) {
        // A successful new login must not depend on revoking a stale session.
      }
    }
    return await activateTokenResponse(response);
  }

  async function signupInternal({ email, password }) {
    if (!isNonEmptyString(email) || !isNonEmptyString(password)) {
      throw new UserAuthApiError("invalid_request", 400);
    }
    const response = await api.signup({ email, password });
    const canonicalEmail = response?.user?.email;
    return verificationChallenge(response, canonicalEmail, product);
  }

  async function requestEmailVerificationInternal({ email, password }) {
    if (!isNonEmptyString(email) || !isNonEmptyString(password)) {
      throw new UserAuthApiError("invalid_credentials", 401);
    }
    const response = await api.requestEmailVerification({ email, password });
    return verificationChallenge(response, email, product);
  }

  async function confirmEmailVerificationInternal({ challengeId, code }) {
    if (
      !CHALLENGE_ID_PATTERN.test(challengeId ?? "") ||
      !/^\d{6}$/.test(code ?? "")
    ) {
      throw new UserAuthApiError("verification_code_invalid", 400);
    }
    const response = await api.confirmEmailVerification({
      challengeId,
      code,
    });
    return await activateTokenResponse(response);
  }

  async function requestPasswordResetInternal({ email }) {
    if (!isNonEmptyString(email)) {
      throw new UserAuthApiError("invalid_email", 400);
    }
    const response = await api.requestPasswordReset({ email });
    if (response?.accepted !== true) {
      throw new UserAuthApiError("user_auth_invalid_response", 502);
    }
    return { accepted: true };
  }

  async function statusInternal() {
    const session = await loadStoredSession();
    if (!session) {
      try {
        const claim = await claimPendingPlusPurchaseFlowInternal();
        if (claim?.active === true) return claim;
        return { active: false, purchaseFlowPending: claim.pending === true };
      } catch (error) {
        return {
          active: false,
          purchaseFlowPending: true,
          error: errorCode(error),
        };
      }
    }
    try {
      const entitlement = await entitlementSummary();
      return {
        active: true,
        mode: "token",
        user: session.user,
        isPro: entitlement.active,
        entitlementAvailable: true,
      };
    } catch (error) {
      if (TERMINAL_SESSION_CODES.has(errorCode(error))) {
        return { active: false, error: errorCode(error) };
      }
      return {
        active: true,
        mode: "token",
        user: session.user,
        isPro: null,
        entitlementAvailable: false,
        error: errorCode(error),
      };
    }
  }

  async function verifyIdentityInternal() {
    const payload = await withAccess((accessToken) => api.getMe({ accessToken }));
    const session = await loadStoredSession();
    if (!session || !payload?.user ||
        payload.user.uuid !== session.user.uuid ||
        payload.user.product !== product ||
        payload.user.email?.trim().toLowerCase() !== session.user.email.trim().toLowerCase()) {
      throw new UserAuthApiError("user_auth_identity_mismatch", 409);
    }
    return { verified: true, uuid: session.user.uuid };
  }

  async function logoutInternal() {
    const session = await loadStoredSession();
    if (!session) return { revoked: false, hadSession: false };
    let revoked = false;
    try {
      await withAccess((accessToken) => api.logout({ accessToken }));
      revoked = true;
    } catch (_error) {
      // Local credentials are always removed even when the network is down.
    } finally {
      await clearStoredSession();
    }
    return { revoked, hadSession: true };
  }

  async function updatePasswordInternal({ currentPassword, newPassword }) {
    if (!isNonEmptyString(currentPassword)) {
      throw new UserAuthApiError("invalid_current_password", 403);
    }
    if (!isNonEmptyString(newPassword)) {
      throw new UserAuthApiError("invalid_new_password", 400);
    }
    const result = await withAccess((accessToken) =>
      api.updatePassword({
        accessToken,
        currentPassword,
        newPassword,
      }),
    );
    if (result?.updated !== true || result?.sessions_revoked !== true) {
      throw new UserAuthApiError("user_auth_invalid_response", 502);
    }
    await clearStoredSession({ notify: true });
    return { updated: true, sessionsRevoked: true };
  }

  async function deleteAccountInternal() {
    const result = await withAccess((accessToken) =>
      api.deleteAccount({ accessToken }),
    );
    if (result?.deleted !== true) {
      throw new UserAuthApiError("user_auth_invalid_response", 502);
    }
    await clearStoredSession({ notify: true });
    return { deleted: true };
  }

  return Object.freeze({
    login: (credentials) => enqueue(() => loginInternal(credentials)),
    signup: (credentials) => enqueue(() => signupInternal(credentials)),
    requestEmailVerification: (credentials) =>
      enqueue(() => requestEmailVerificationInternal(credentials)),
    confirmEmailVerification: (verification) =>
      enqueue(() => confirmEmailVerificationInternal(verification)),
    requestPasswordReset: (request) =>
      enqueue(() => requestPasswordResetInternal(request)),
    status: () => enqueue(statusInternal),
    verifyIdentity: () => enqueue(verifyIdentityInternal),
    logout: () => enqueue(logoutInternal),
    hasSession: () => enqueue(async () => Boolean(await loadStoredSession())),
    getSettings: () =>
      enqueue(() =>
        withAccess((accessToken) => api.getSettings({ accessToken })),
      ),
    updateSettings: (settings) =>
      enqueue(() =>
        withAccess((accessToken) =>
          api.updateSettings({ accessToken, settings }),
        ),
      ),
    updatePassword: (passwords) =>
      enqueue(() => updatePasswordInternal(passwords)),
    deleteAccount: () => enqueue(deleteAccountInternal),
    paddleCheckoutOffer: () => enqueue(paddleCheckoutOfferInternal),
    startPlusPurchaseFlow: (context, locale, attribution) =>
      enqueue(() =>
        startPlusPurchaseFlowInternal(context, locale, attribution),
      ),
    claimPendingPlusPurchaseFlow: () =>
      enqueue(claimPendingPlusPurchaseFlowInternal),
    authorizedRequest: async (operation) => {
      let authorization = await enqueue(ensureAccess);
      const runForCurrentSession = async () => {
        const result = await operation(authorization.accessToken);
        // A request can finish after logout, deletion, or an account switch.
        // Serialize this check behind those mutations before exposing its result.
        if (!await enqueue(() => stillOwnsStoredSession(authorization))) {
          throw new UserAuthApiError("session_credentials_changed", 401);
        }
        return result;
      };
      try {
        return await runForCurrentSession();
      } catch (error) {
        const code = errorCode(error);
        if (code === "access_token_expired" || code === "invalid_access_token") {
          authorization = await enqueue(async () => {
            if (!await stillOwnsStoredSession(authorization)) throw error;
            accessState = null;
            return await ensureAccess();
          });
          return await runForCurrentSession();
        }
        if (TERMINAL_SESSION_CODES.has(code)) {
          await enqueue(async () => {
            if (await stillOwnsStoredSession(authorization)) {
              await clearStoredSession({ notify: true });
            }
          });
        }
        throw error;
      }
    },
  });
}
