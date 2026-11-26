/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { appObject } from "./appVars.js";
import { browser } from "../../shared/globalHelpers.js";

import { uiStateService } from "../services/uiStateService.js";
import { storageMutations } from "../core/storageContext.js";

const nativeStateController = new AbortController();
const { signal } = nativeStateController;
let nativeStatePort = null;
let nativePortSetupPromise = null;
let latestNativeStateRequestId = 0;
let latestAppliedNativeStateRequestId = 0;

function requestNativeState() {
  if (appObject.app_browser !== "safari") return;

  const requestId = ++latestNativeStateRequestId;
  void browser.runtime
    .sendMessage({ command: "getProStatus", requestId })
    .catch((error) => console.error("Unable to refresh native auth state", error));
}

function isAuthStateChangedMessage(message) {
  return [
    message?.event,
    message?.name,
    message?.message,
    message?.messageName,
    message?.userInfo?.event,
  ].includes("authStateChanged");
}

async function ensureNativeStatePort() {
  if (
    appObject.app_browser !== "safari" ||
    nativeStatePort ||
    nativePortSetupPromise
  ) {
    return;
  }

  nativePortSetupPromise = (async () => {
    const platformInfo = await browser.runtime.getPlatformInfo();
    if (platformInfo?.os !== "mac" || signal.aborted) return;

    const port = browser.runtime.connectNative("application.id");
    nativeStatePort = port;

    port.onMessage.addListener((message) => {
      if (isAuthStateChangedMessage(message)) {
        requestNativeState();
      }
    });

    port.onDisconnect.addListener(() => {
      if (nativeStatePort === port) nativeStatePort = null;
      void browser.runtime.lastError;
    });
  })()
    .catch((error) => console.error("Unable to connect native auth state", error))
    .finally(() => {
      nativePortSetupPromise = null;
    });

  await nativePortSetupPromise;
}

function reconcileNativeState() {
  requestNativeState();
  void ensureNativeStatePort().catch((error) =>
    console.error("Unable to reconcile native auth state", error),
  );
}

function visibilityChangeHandler() {
  if (document.visibilityState === "visible") {
    reconcileNativeState();
  }
}

window.addEventListener("focus", reconcileNativeState, { signal });
document.addEventListener("visibilitychange", visibilityChangeHandler, {
  signal,
});
window.addEventListener(
  "pagehide",
  () => {
    nativeStateController.abort();
    nativeStatePort?.disconnect();
    nativeStatePort = null;
    browser.runtime.onMessage.removeListener(nativeStateResponseHandler);
  },
  { once: true },
);

// Listen Messages from background.js

async function applyNativeStateResponse(request) {
  if (Number.isSafeInteger(request.requestId)) {
    if (request.requestId < latestAppliedNativeStateRequestId) return;
    latestAppliedNativeStateRequestId = request.requestId;
  }

  if (request.entitlementAvailable !== true) {
    uiStateService.setLocalAccess("unavailable");
    console.error(
      "Native entitlement status unavailable:",
      request.error ?? "unknown_error",
    );
    return;
  }

  const { isPRO, uuid, email } = request;

  if (uuid) {
    await storageMutations.setTokenIdentity({
      email: typeof email === "string" ? email : "",
      uuid,
      isUserPro: isPRO === true,
    });
  } else {
    await storageMutations.clearAuthSession();
  }

  uiStateService.setProState(isPRO);
  uiStateService.setLocalAccess(request.localAccess);
  uiStateService.setIsLoginState(uuid ? "true" : "false");
}

function nativeStateResponseHandler(request) {
  if (request.command !== "getProStatusResponse") return undefined;
  void applyNativeStateResponse(request).catch((error) =>
    console.error("Unable to apply native auth state", error),
  );
  return undefined;
}

browser.runtime.onMessage.addListener(nativeStateResponseHandler);
reconcileNativeState();
