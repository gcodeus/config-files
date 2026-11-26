/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { resolveRuntimeTargetTabs, isRuntimeTarget } from "./appContext.js";
import { withStartupDeadline } from "./startupRequest.js";
import { sendTabMessageForResponse } from "./tabMessageResponse.js";
import { isRuntimeAcknowledged, isTransientRuntimeTransportError } from "./runtimeAcknowledgement.js";
import { LIFECYCLE_MESSAGES } from "../../shared/lifecycle/lifecycleConstants.js";

async function confirmReloadedPage(target, expectedRevision, browserApi, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  const remaining = () => {
    const value = deadline - Date.now();
    if (value <= 0) throw new Error("runtime_page_recovery_timeout");
    return value;
  };
  const checkTarget = async () => {
    const requestedId = target.id;
    let current;
    try {
      current = await withStartupDeadline(() => browserApi.tabs.get(requestedId), {
        timeoutMs: Math.min(3_000, remaining()), errorCode: "runtime_page_recovery_timeout",
      });
    } catch (error) {
      // Safari can withdraw a restored tab before onReplaced reaches this view.
      // No URL-based fallback: only that event can change the target ID.
      if (/^Invalid call to tabs\.get\(\)\. Tab not found\.?$/.test(error?.message ?? "")) return null;
      throw error;
    }
    if (requestedId !== target.id) return null;
    if (current?.url !== target.url) throw new Error("runtime_page_recovery_target_changed");
    if (Number.isInteger(target.windowId) && current.windowId !== target.windowId) {
      throw new Error("runtime_page_recovery_target_changed");
    }
    return current;
  };
  while (true) {
    const current = await checkTarget();
    if (current && current.status !== "loading") {
      const appliedTabId = target.id;
      let response;
      try {
        response = await sendTabMessageForResponse(browserApi, appliedTabId, {
          action: "applyRuntime", expectedRevision,
        }, { frameId: 0, timeoutMs: Math.min(1_500, remaining()) });
      } catch (error) {
        if (!isTransientRuntimeTransportError(error) && error?.message !== "active_tab_response_timeout") throw error;
      }
      if (response !== undefined) {
        if (!isRuntimeAcknowledged(response, expectedRevision)) {
          throw new Error("runtime_page_recovery_unconfirmed");
        }
        // A response from a document being replaced must not clear its error.
        const after = await checkTarget();
        if (after && after.status !== "loading" && target.id === appliedTabId) {
          return { ...response, pageTarget: { ...target } };
        }
      }
    }
    await new Promise(resolve => setTimeout(resolve, Math.min(250, remaining())));
  }
}

export async function reloadRuntimeTargetPage(error, {
  browserApi = globalThis.browser ?? globalThis.chrome,
  documentRef = globalThis.document,
  windowRef = globalThis.window,
  confirmationTimeoutMs = 12_000,
} = {}) {
  const request = action => withStartupDeadline(action, {
    timeoutMs: 3_000, errorCode: "runtime_page_recovery_timeout",
  });
  const target = error?.runtimeActionContext?.pageTarget ??
    (await request(() => resolveRuntimeTargetTabs(browserApi, documentRef)))[0];
  if (!isRuntimeTarget(target)) {
    throw new Error("runtime_page_recovery_target_missing");
  }
  const current = await request(() => browserApi.tabs.get(target.id));
  // Never reload a replacement page or whichever tab became active meanwhile.
  if (current?.url !== target.url ||
      (Number.isInteger(target.windowId) && current.windowId !== target.windowId)) {
    throw new Error("runtime_page_recovery_target_changed");
  }
  if (error?.runtimeActionContext?.settingsCommitted === false) {
    throw new Error("runtime_page_recovery_settings_not_saved");
  }
  let expectedRevision = error?.runtimeActionContext?.expectedRevision;
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) {
    const readiness = await request(() => browserApi.runtime.sendMessage({
      action: LIFECYCLE_MESSAGES.ensureRuntimeReady,
    }));
    expectedRevision = readiness?.ready === true ? readiness.snapshot?.revision : null;
  }
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) {
    throw new Error("runtime_snapshot_revision_invalid");
  }
  const isApp = documentRef?.documentElement?.dataset?.surface === "app";
  // Dispatch the reload before activation can close a toolbar popup. Safari
  // may leave restored background tabs unloaded until they become active.
  const recoveryTarget = { ...target };
  const onReplaced = (addedTabId, removedTabId) => {
    if (removedTabId === recoveryTarget.id && Number.isInteger(addedTabId) && addedTabId >= 0) {
      recoveryTarget.id = addedTabId;
    }
  };
  browserApi.tabs.onReplaced?.addListener(onReplaced);
  try {
    await request(() => browserApi.tabs.reload(recoveryTarget.id));
    await request(() => browserApi.tabs.update(recoveryTarget.id, { active: true }));
    const result = await confirmReloadedPage(recoveryTarget, expectedRevision, browserApi, confirmationTimeoutMs);
    if (!isApp) windowRef?.close();
    return { ...result,
      // Keep the failed operation's target identity for its inline subscriber.
      // The actual acknowledged replacement is recorded separately.
      pageTarget: target,
      ...(recoveryTarget.id === target.id ? {} : { confirmedPageTarget: result.pageTarget }),
    };
  } finally {
    browserApi.tabs.onReplaced?.removeListener(onReplaced);
  }
}
