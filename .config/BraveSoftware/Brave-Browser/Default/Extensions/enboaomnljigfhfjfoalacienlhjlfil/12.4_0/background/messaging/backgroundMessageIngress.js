/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

globalThis.browser ??= globalThis.chrome;

const browserApi = globalThis.browser;
const pendingMessages = [];
let activeRouter = null;

function routePendingMessage({ message, sender, sendResponse }) {
  let responded = false;
  const guardedSendResponse = (response) => {
    responded = true;
    sendResponse(response);
  };

  try {
    const keepChannelOpen = activeRouter(
      message,
      sender,
      guardedSendResponse,
    );
    if (keepChannelOpen !== true && !responded) sendResponse(undefined);
  } catch (error) {
    console.error("Background message routing failed during startup:", error);
    sendResponse({
      ready: false,
      ok: false,
      error: error?.message ?? "background_router_failed",
    });
  }
}

function receiveBackgroundMessage(message, sender, sendResponse) {
  if (activeRouter) return activeRouter(message, sender, sendResponse);

  pendingMessages.push({ message, sender, sendResponse });
  return true;
}

browserApi.runtime.onMessage.addListener(receiveBackgroundMessage);

export function attachBackgroundMessageRouter(router) {
  if (typeof router !== "function") {
    throw new TypeError("Background message router must be a function");
  }
  if (activeRouter) {
    throw new Error("Background message router is already attached");
  }

  activeRouter = router;
  pendingMessages.splice(0).forEach(routePendingMessage);
}
