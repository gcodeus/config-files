/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

function senderURL(sender) {
  if (typeof sender?.url === "string") return sender.url;
  if (typeof sender?.tab?.url === "string") return sender.tab.url;
  return "";
}

function extensionSender(browserApi, sender) {
  const url = senderURL(sender);
  return (
    url.length > 0 &&
    url.startsWith(browserApi.runtime.getURL(""))
  );
}

function trustedSender(browserApi, sender) {
  if (extensionSender(browserApi, sender)) return true;
  try {
    const url = new URL(senderURL(sender));
    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      (url.hostname === "www.youtube.com" ||
        url.hostname === "m.youtube.com")
    );
  } catch (_error) {
    return false;
  }
}

export function createSummaryAuthPopupCoordinator({
  browserApi,
  contract,
  now = () => Date.now(),
  checkSession = async () => false,
}) {
  const intentContract = contract.navigationIntent;
  let pendingNavigationIntent = null;

  function normalizeSessionStatus(status) {
    if (status === true) return { state: "authenticated", active: true };
    if (status === false) return { state: "unauthenticated", active: false };
    if (status?.state === "authenticated") {
      return { state: "authenticated", active: true };
    }
    if (status?.state === "unauthenticated") {
      return {
        state: "unauthenticated",
        active: false,
        ...(status.error ? { error: status.error } : {}),
      };
    }
    return {
      state: "unavailable",
      active: null,
      ...(status?.error ? { error: status.error } : {}),
    };
  }

  function stageNavigationIntent() {
    pendingNavigationIntent = {
      route: intentContract.route,
      source: intentContract.source,
      createdAt: now(),
    };
  }

  function clearNavigationIntent() {
    pendingNavigationIntent = null;
  }

  function consumeNavigationIntent() {
    const intent = pendingNavigationIntent;
    clearNavigationIntent();
    const age = now() - intent?.createdAt;
    const isValid =
      intent?.route === intentContract.route &&
      intent?.source === intentContract.source &&
      Number.isFinite(intent?.createdAt) &&
      age >= 0 &&
      age <= intentContract.maxAgeMs;

    return { ok: true, route: isValid ? intent.route : null };
  }

  async function open() {
    stageNavigationIntent();
    for (const actionApi of [browserApi.action, browserApi.browserAction]) {
      if (typeof actionApi?.openPopup !== "function") continue;
      try {
        await actionApi.openPopup();
        return { opened: true, surface: "action_popup" };
      } catch (_error) {
        // Fall through to a standalone extension window.
      }
    }
    if (typeof browserApi.windows?.create === "function") {
      await browserApi.windows.create({
        url: browserApi.runtime.getURL("popup.html"),
        type: "popup",
        width: 460,
        height: 720,
      });
      return { opened: true, surface: "extension_window" };
    }
    if (typeof browserApi.tabs?.create === "function") {
      await browserApi.tabs.create({
        url: browserApi.runtime.getURL("popup.html"),
      });
      return { opened: true, surface: "extension_tab" };
    }
    clearNavigationIntent();
    return { opened: false, reason: "popup_unavailable" };
  }

  async function handle(message, sender) {
    if (message?.command === contract.commands.consumeNavigationIntent) {
      if (!extensionSender(browserApi, sender)) {
        return {
          ok: false,
          error: { code: "untrusted_summary_auth_intent_sender" },
        };
      }
      try {
        return consumeNavigationIntent();
      } catch (_error) {
        return {
          ok: false,
          error: { code: "summary_auth_navigation_unavailable" },
        };
      }
    }
    if (!trustedSender(browserApi, sender)) {
      return { ok: false, error: { code: "untrusted_summary_auth_sender" } };
    }
    if (message?.command === contract.commands.getStatus) {
      try {
        return { ok: true, ...normalizeSessionStatus(await checkSession()) };
      } catch (_error) {
        return {
          ok: true,
          state: "unavailable",
          active: null,
          error: { code: "summary_auth_status_unavailable" },
        };
      }
    }
    if (message?.command !== contract.commands.openPopup) {
      return { ok: false, error: { code: "unknown_summary_auth_command" } };
    }
    try {
      return { ok: true, ...(await open()) };
    } catch (_error) {
      clearNavigationIntent();
      return {
        ok: false,
        error: { code: "summary_auth_popup_unavailable" },
      };
    }
  }

  return Object.freeze({ handle });
}
