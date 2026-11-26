/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function initializeSessionActivityReporter(root) {
  // Firefox content-script globals are distinct from their Window proxy.
  const frameWindow = root.window ?? root;
  if (frameWindow !== frameWindow.top || root.UnTrapSessionActivityReporter) return;
  const browserApi = root.browser ?? root.chrome;
  const messages = root.UnTrapShared?.sessionV2Messages;
  if (!browserApi?.runtime?.sendMessage || !messages) return;

  const THROTTLE_MS = 15_000;
  const RUNTIME_KEY = "untrap_session_runtime_v2";
  const GATE_KEY = "untrap_session_gate_state_v2";
  const blockingGates = new Set([
    "temporary_block", "scheduled_block", "cooldown",
    "entry_confirmation", "session_setup",
  ]);
  let sessionActive = false;
  let sessionId = null;
  let gateType = "none";
  let lastSentAt = 0;
  let accessRequestPending = false;

  function updateState(store = {}) {
    if (Object.hasOwn(store, RUNTIME_KEY)) {
      sessionActive = store[RUNTIME_KEY]?.session?.phase === "active";
      sessionId = sessionActive ? store[RUNTIME_KEY]?.session?.id ?? null : null;
    }
    if (Object.hasOwn(store, GATE_KEY)) {
      gateType = store[GATE_KEY]?.type ?? "none";
    }
    if (!sessionActive) lastSentAt = 0;
  }

  function reportActivity() {
    const now = Date.now();
    if (!sessionActive && gateType === "none" && !accessRequestPending) {
      accessRequestPending = true;
      void browserApi.runtime.sendMessage({
        action: messages.requestAccess,
        reason: "meaningful-activity",
      }).catch(() => undefined).finally(() => {
        accessRequestPending = false;
      });
      return;
    }
    if (
      !sessionActive ||
      blockingGates.has(gateType) ||
      now - lastSentAt < THROTTLE_MS
    ) return;
    lastSentAt = now;
    void browserApi.runtime.sendMessage({
      action: messages.reportActivity,
      sessionId,
      activityAt: now,
    }).catch(() => undefined);
  }

  const events = ["pointerdown", "keydown", "touchstart", "wheel", "play", "playing", "timeupdate"];
  for (const eventName of events) {
    root.addEventListener(eventName, reportActivity, {
      capture: true,
      passive: eventName !== "keydown",
    });
  }
  const visibilityListener = () => {
    if (document.visibilityState === "visible") reportActivity();
  };
  document.addEventListener("visibilitychange", visibilityListener);
  const storageListener = (changes, areaName) => {
    if (areaName !== "local") return;
    const patch = {};
    if (changes[RUNTIME_KEY]) patch[RUNTIME_KEY] = changes[RUNTIME_KEY].newValue;
    if (changes[GATE_KEY]) patch[GATE_KEY] = changes[GATE_KEY].newValue;
    updateState(patch);
  };
  root.UnTrapContentRuntime?.storageChangeBroker?.subscribe(storageListener);
  void browserApi.storage.local.get([RUNTIME_KEY, GATE_KEY])
    .then(updateState)
    .catch(() => undefined);

  root.UnTrapSessionActivityReporter = Object.freeze({
    reportActivity,
    dispose() {
      for (const eventName of events) {
        root.removeEventListener(eventName, reportActivity, { capture: true });
      }
      document.removeEventListener("visibilitychange", visibilityListener);
      root.UnTrapContentRuntime?.storageChangeBroker?.unsubscribe(storageListener);
    },
  });
})(globalThis);
