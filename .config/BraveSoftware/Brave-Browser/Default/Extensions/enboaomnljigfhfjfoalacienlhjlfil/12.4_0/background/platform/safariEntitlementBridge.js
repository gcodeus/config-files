/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import {
  safariLocalAccessExceptionEnabled,
  effectiveSafariLocalAccess,
} from "../../shared/plus/safariLocalAccessPolicy.js";

const NATIVE_APPLICATION_ID = "application.id";
const GET_PRO_STATUS_COMMAND = "getProStatus";
const GET_PRO_STATUS_RESPONSE_COMMAND = "getProStatusResponse";

// Only the native host may classify an original App Store purchase. Do not
// accept browser-local/imported legacy flags, and do not turn a failed read
// into a confirmed free entitlement.
export function readSafariEntitlement(browserApi, {
  timeoutMs = 3000,
  localAccessExceptionEnabled = safariLocalAccessExceptionEnabled,
} = {}) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("native_entitlement_unavailable")), timeoutMs);
    try {
      browserApi.runtime.sendNativeMessage(NATIVE_APPLICATION_ID,
        { message: GET_PRO_STATUS_COMMAND }, response => {
          clearTimeout(timer);
          const error = browserApi.runtime.lastError?.message;
          if (error || response?.error || response?.entitlementSchema !== 1 ||
              typeof response?.isPRO !== "boolean" ||
              !["paidDistribution", "legacy", "free", "unavailable"].includes(response.localAccess)) {
            reject(Error("native_entitlement_unavailable")); return;
          }
          resolve({ supported: true, isPRO: response.isPRO,
            localAccess: effectiveSafariLocalAccess(response.localAccess, localAccessExceptionEnabled),
            uuid: typeof response.uuid === "string" ? response.uuid : "",
            email: typeof response.email === "string" ? response.email : "" });
        });
    } catch {
      clearTimeout(timer);
      reject(Error("native_entitlement_unavailable"));
    }
  });
}

function isSafari(userAgent) {
  return userAgent.includes("Safari") && !userAgent.includes("Chrome");
}

function createEntitlementResponse(appResponse, requestId) {
  const entitlementAvailable =
    appResponse !== null &&
    typeof appResponse === "object" &&
    typeof appResponse.isPRO === "boolean" &&
    ["paidDistribution", "legacy", "free", "unavailable"].includes(appResponse.localAccess);

  return {
    command: GET_PRO_STATUS_RESPONSE_COMMAND,
    ...(Number.isSafeInteger(requestId) ? { requestId } : {}),
    entitlementAvailable,
    ...(entitlementAvailable
      ? {
          isPRO: appResponse.isPRO,
          localAccess: appResponse.localAccess,
          uuid: appResponse.uuid ?? null,
          email: appResponse.email ?? null,
        }
      : { error: "native_entitlement_unavailable" }),
  };
}

export function registerSafariEntitlementBridge({
  browserApi,
  userAgent = globalThis.navigator?.userAgent ?? "",
}) {
  if (!isSafari(userAgent)) return false;

  browserApi.runtime.onMessage.addListener((request) => {
    if (request?.command !== GET_PRO_STATUS_COMMAND) return undefined;

    void readSafariEntitlement(browserApi).then(
      response => createEntitlementResponse(response, request.requestId),
      () => createEntitlementResponse(null, request.requestId),
    ).then(response => browserApi.runtime.sendMessage(response)).catch(error =>
      console.error("Unable to publish native entitlement state", error),
    );

    return undefined;
  });

  return true;
}
