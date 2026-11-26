/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { isRuntimeAcknowledged } from "./runtimeAcknowledgement.js";

// Error identity, rather than setting ID, keeps a late recovery from clearing a
// newer failure on the same control. Nothing here is persisted or exported.
const listeners = new WeakMap();

export function subscribeRuntimeRecovery(error, listener) {
  if (!error || typeof error !== "object") return () => {};
  const callbacks = listeners.get(error) ?? new Set();
  callbacks.add(listener);
  listeners.set(error, callbacks);
  return () => {
    callbacks.delete(listener);
    if (!callbacks.size) listeners.delete(error);
  };
}

export function confirmRuntimeRecovery(error, result) {
  const context = error?.runtimeActionContext;
  if (context?.settingsCommitted !== true ||
      !Number.isInteger(context.pageTarget?.id) ||
      result?.pageTarget?.id !== context.pageTarget.id ||
      result.pageTarget.url !== context.pageTarget.url ||
      (Number.isInteger(context.pageTarget.windowId) && result.pageTarget.windowId !== context.pageTarget.windowId) ||
      !isRuntimeAcknowledged(result, context.expectedRevision)) return false;
  const callbacks = listeners.get(error);
  listeners.delete(error);
  for (const callback of callbacks ?? []) callback();
  return true;
}
