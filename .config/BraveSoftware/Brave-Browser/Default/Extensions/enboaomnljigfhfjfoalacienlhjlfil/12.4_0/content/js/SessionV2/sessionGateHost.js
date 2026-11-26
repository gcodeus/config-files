/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function initializeSessionGateHost(root) {
  // Firefox content-script globals are distinct from their Window proxy.
  const frameWindow = root.window ?? root;
  if (frameWindow !== frameWindow.top || root.UnTrapSessionGateHost) return;
  const browserApi = root.browser ?? root.chrome;
  const messages = root.UnTrapShared?.sessionV2Messages;
  const environmentMessages = root.UnTrapShared?.environmentOptimizationMessages;
  if (!browserApi?.runtime?.sendMessage || !messages) return;

  const CONTAINER_ID = "untrap-session-gate-root";
  const IFRAME_SRC = "iframes/session-gate-v2.html";
  const CHANNEL = "untrap-session-gate-v2";
  const GATE_KEY = "untrap_session_gate_state_v2";
  const RUNTIME_KEY = "untrap_session_runtime_v2";
  const SYSTEM_KEY = "untrap_system_config";
  const UI_KEY = "untrap_extension_ui_state";
  const LOCAL_STATE_KEY = "untrap_not_syncing_state";
  const LANGUAGE_KEY = "untrap_extensionLanguageData";
  const SESSION_FEATURE_KEYS = [
    "untrap_toggle_confirmation_feature",
    "untrap_toggle_session_duration_feature",
  ];
  let gateState = { type: "none" };
  let requestQueue = Promise.resolve();
  let commandPending = false;
  let commandGeneration = 0;
  let disposed = false;
  let gateRenderRevision = 0;
  let resumeRequest = null;
  const FRAME_READY_TIMEOUT = 2_000;
  const MAX_FRAME_REPLACEMENTS = 2;
  let frameProbe = null;
  let frameTimer = null;
  let frameSequence = 0;
  let frameReplacements = 0;
  let frameFailed = false;

  function withDeadline(operation) {
    let timer;
    return Promise.race([
      Promise.resolve().then(operation),
      new Promise((_, reject) => {
        timer = root.setTimeout(() => reject(new Error("session_command_timeout")), 8_000);
      }),
    ]).finally(() => root.clearTimeout(timer));
  }

  // Native alarms remain authoritative wakeups for suspended contexts. A live
  // document supplies a hint when Safari clamps a near-term alarm or the OS
  // timezone changes without a browser lifecycle event. Never report activity.
  const CALENDAR_KEYS = [
    "untrap_environment_automation_runtime", "untrap_access_policy_runtime_v2",
  ];
  let calendarState = {};
  let calendarRevision = 0;
  let calendarTimer = null;
  let calendarRequest = null;
  let calendarZone = calendarZoneIdentity();

  function calendarZoneIdentity() {
    return `${Intl.DateTimeFormat().resolvedOptions().timeZone}|${new Date().getTimezoneOffset()}`;
  }

  function calendarDeadline() {
    const environment = calendarState[CALENDAR_KEYS[0]];
    const access = calendarState[CALENDAR_KEYS[1]];
    return [environment?.nextBoundaryAt, access?.scheduledBlock?.nextBoundaryAt]
      .filter(value => Number.isFinite(value) && value > 0)
      .reduce((minimum, value) => Math.min(minimum, value), Infinity);
  }

  function scheduleCalendarProbe() {
    root.clearTimeout(calendarTimer);
    if (disposed || !messages.reconcileCalendar) return;
    calendarTimer = root.setTimeout(probeCalendar, 1_000);
  }

  function probeCalendar() {
    if (disposed) return;
    const zone = calendarZoneIdentity();
    if (!calendarRequest && (zone !== calendarZone || calendarDeadline() <= Date.now())) {
      calendarRequest = withDeadline(() => browserApi.runtime.sendMessage({
        action: messages.reconcileCalendar,
      })).then(async response => {
        if (response?.ok !== true || disposed) return;
        // Read the newly computed boundaries; no client-supplied clock or
        // timezone participates in the background's authoritative decision.
        const revision = calendarRevision;
        const store = await withDeadline(() => browserApi.storage.local.get(CALENDAR_KEYS));
        if (disposed) return;
        if (revision === calendarRevision) calendarState = store;
        calendarZone = zone;
      }).catch(() => undefined).finally(() => { calendarRequest = null; });
    }
    scheduleCalendarProbe();
  }

  function gateIdentity(gate) {
    return JSON.stringify([gate?.type, gate?.preparationId, gate?.sessionId]);
  }

  function iframe() {
    return document.getElementById(CONTAINER_ID)?.querySelector("iframe") ?? null;
  }

  function post(payload) {
    iframe()?.contentWindow?.postMessage({
      channel: CHANNEL,
      locale: root.UnTrapUiCopy.getLocale(),
      ...payload,
    }, "*");
  }

  function clearFrameTimer() {
    root.clearTimeout(frameTimer);
    frameTimer = null;
  }

  function showRecovery(failed) {
    const container = document.getElementById(CONTAINER_ID);
    if (!container) return;
    container.querySelector("[data-session-recovery]")?.remove();
    const notice = document.createElement("div");
    notice.setAttribute("data-session-recovery", failed ? "failed" : "loading");
    notice.setAttribute("role", failed ? "alert" : "status");
    const title = document.createElement("p");
    title.textContent = root.UnTrapUiCopy.get(failed ? "startup.title" : "common.loading");
    notice.appendChild(title);
    if (failed) {
      const retry = document.createElement("button");
      retry.type = "button";
      retry.textContent = root.UnTrapUiCopy.get("common.tryAgain");
      retry.addEventListener("click", () => {
        if (disposed || gateState.type === "none") return;
        frameReplacements = 0;
        frameFailed = false;
        ensureFrame({ replace: true });
        void requestAccess("gate-retry");
      });
      notice.appendChild(retry);
    }
    container.appendChild(notice);
  }

  function postState() {
    post({ action: "state", gate: gateState, renderRequestId: frameProbe?.id });
  }

  function ensureFrame({ replace = false, probe = false } = {}) {
    if (disposed || gateState.type === "none") return;
    contentIframeService.waitForBody(() => {
      if (disposed || gateState.type === "none") return;
      const current = contentIframeService.mountIframe({
        containerId: CONTAINER_ID, src: IFRAME_SRC,
        forceReload: replace, probeMaskedSource: true,
        onActivate: () => applySessionStyles(CONTAINER_ID),
      });
      const changed = frameProbe?.node !== current;
      if (changed || (probe && !frameTimer && !frameFailed)) {
        clearFrameTimer();
        frameProbe = { node: current, id: `${Date.now()}-${++frameSequence}`, ready: false };
        if (changed) showRecovery(false);
        frameTimer = root.setTimeout(() => {
          frameTimer = null;
          if (disposed || gateState.type === "none" || frameProbe?.ready) return;
          // A background tab cannot reliably run its frame. Resume will probe
          // again; do not spend the recovery budget while the page is hidden.
          if (document.visibilityState === "hidden") return;
          if (frameReplacements < MAX_FRAME_REPLACEMENTS) {
            frameReplacements += 1;
            ensureFrame({ replace: true });
          } else {
            frameFailed = true;
            showRecovery(true);
          }
        }, FRAME_READY_TIMEOUT);
      }
      postState();
    }, CONTAINER_ID);
  }

  function unmount() {
    clearFrameTimer();
    frameProbe = null;
    frameReplacements = 0;
    frameFailed = false;
    contentIframeService.unmountIframe({
      containerId: CONTAINER_ID,
      onAfterRemove: () => removeSessionStyles(CONTAINER_ID),
    });
  }

  function render(gate) {
    if (disposed) return;
    gateRenderRevision += 1;
    if (gateIdentity(gate) !== gateIdentity(gateState)) {
      // A committed command can clear its own gate before its reply arrives
      // (notably Decline, which still needs to navigate back). A new gate
      // invalidates that reply; an absent gate has no controls to overwrite.
      if ((gate?.type ?? "none") !== "none") commandGeneration += 1;
      commandPending = false;
    }
    gateState = gate ?? { type: "none" };
    if (gateState.type === "none") {
      unmount();
      return;
    }
    ensureFrame();
  }

  async function readAndRenderGate() {
    const revision = gateRenderRevision;
    const store = await withDeadline(() => browserApi.storage.local.get(GATE_KEY));
    if (revision === gateRenderRevision) render(store[GATE_KEY] ?? { type: "none" });
  }

  function requestAccess(
    reason,
    action = messages.requestAccess,
  ) {
    const request = requestQueue.then(async () => {
      if (disposed) return null;
      const response = await withDeadline(() => browserApi.runtime.sendMessage({ action, reason }))
        .catch(() => null);
      // ACCESS_BLOCKED is a successful policy evaluation. Always read the
      // authoritative gate, including when its storage notification was missed.
      await readAndRenderGate().catch(() => undefined);
      return response;
    });
    requestQueue = request.catch(() => undefined);
    return request;
  }

  function reconcileOnResume() {
    if (disposed || document.visibilityState === "hidden") return;
    ensureFrame({ probe: true });
    if (!resumeRequest) {
      resumeRequest = requestAccess("document-resume").finally(() => {
        resumeRequest = null;
      });
    }
    return resumeRequest;
  }

  function sessionFeatureWasActivated(change) {
    const oldUi = change?.oldValue?.[UI_KEY] ?? {};
    const newUi = change?.newValue?.[UI_KEY] ?? {};
    return SESSION_FEATURE_KEYS.some(
      (key) => oldUi[key] !== true && newUi[key] === true,
    );
  }

  async function runCommand(operation) {
    if (commandPending || disposed) return;
    commandPending = true;
    const generation = ++commandGeneration;
    const identity = gateIdentity(gateState);
    const isCurrent = () => !disposed && generation === commandGeneration;
    post({ action: "busy", busy: true });
    let response = await withDeadline(() => operation(
      () => isCurrent() && gateIdentity(gateState) === identity,
    ))
      .catch((error) => ({ ok: false, error: error?.message }));
    if (!isCurrent()) return response;
    // A command can commit even if its storage notification or reply is lost.
    // Read the authoritative gate after either outcome; never clear it merely
    // because Start returned success. readAndRenderGate rejects stale reads.
    try {
      await readAndRenderGate();
    } catch (error) {
      if (response?.ok === true && response?.action !== "error") {
        response = { ok: false, error: error?.message ?? "session_gate_read_failed" };
      }
    }
    if (!isCurrent()) return response;
    commandGeneration += 1;
    commandPending = false;
    post({ action: "busy", busy: false });
    if (response?.ok !== true || response?.action === "error") {
      post({ action: "error", error: response?.error ?? "session_runtime_unavailable" });
    } else {
      post({ action: "result", result: response });
      if (response?.action === "entry_declined") {
        root.history.back();
      }
    }
    return response;
  }

  function sendCommand(message) {
    return runCommand(() => browserApi.runtime.sendMessage(message));
  }

  function onMessage(event) {
    const currentIframe = iframe();
    if (
      !currentIframe ||
      event.source !== currentIframe.contentWindow ||
      event.data?.channel !== CHANNEL
    ) return;
    const data = event.data;
    if (data.action === "ready") {
      postState();
    } else if (data.action === "rendered") {
      if (frameProbe?.node !== currentIframe || data.renderRequestId !== frameProbe?.id) return;
      frameProbe.ready = true;
      clearFrameTimer();
      frameFailed = false;
      frameReplacements = 0;
      document.getElementById(CONTAINER_ID)?.querySelector("[data-session-recovery]")?.remove();
      post({ action: "busy", busy: commandPending });
    } else if (data.action === "confirm_entry") {
      void sendCommand({
        action: messages.confirmEntry,
        preparationId: data.preparationId,
        confirmationPrompt: data.confirmationPrompt ?? "",
      });
    } else if (data.action === "decline_entry") {
      void sendCommand({
        action: messages.declineEntry,
        preparationId: data.preparationId,
      });
    } else if (data.action === "update_preparation") {
      void sendCommand({
        action: messages.updatePreparation,
        preparationId: data.preparationId,
        ...(data.environmentId !== undefined
          ? { environmentId: data.environmentId }
          : {}),
        ...(data.temporaryValues !== undefined
          ? { temporaryValues: data.temporaryValues }
          : {}),
      });
    } else if (data.action === "start_session") {
      void runCommand(async (isCurrent) => {
        // Commit the visible choice before starting, including a choice whose
        // earlier update failed. Never start using a silently older duration.
        if (data.temporaryValues !== undefined || data.environmentId !== undefined) {
          const updated = await browserApi.runtime.sendMessage({
            action: messages.updatePreparation,
            preparationId: data.preparationId,
            ...(data.temporaryValues !== undefined ? { temporaryValues: data.temporaryValues } : {}),
            ...(data.environmentId !== undefined ? { environmentId: data.environmentId } : {}),
          });
          if (!isCurrent() || updated?.ok !== true || updated?.action === "error") return updated;
        }
        return browserApi.runtime.sendMessage({
          action: messages.startSession,
          preparationId: data.preparationId,
        });
      });
    } else if (data.action === "skip_cooldown") {
      void sendCommand({
        action: messages.skipCooldown,
        sessionId: data.sessionId,
        confirmationPrompt: data.confirmationPrompt ?? "",
      });
    } else if (data.action === "deadline_reached") {
      // A visible countdown is only a liveness hint. requestAccess makes the
      // background validate the persisted absolute deadline and perform every
      // authoritative transition through SessionManager.
      void requestAccess(`visible-${data.gateType ?? "session"}-boundary`);
    } else if (data.action === "save_environment_defaults") {
      void runCommand(async (isCurrent) => {
        const saved = await browserApi.runtime.sendMessage({
          action: environmentMessages.saveSessionDefaults,
          environmentId: data.environmentId,
          sessionDefaults: data.sessionDefaults,
        });
        if (!isCurrent() || saved?.ok !== true || saved?.action === "error") return saved;
        return await browserApi.runtime.sendMessage({
          action: messages.updatePreparation,
          preparationId: data.preparationId,
          temporaryValues: data.temporaryValues,
        });
      });
    }
  }

  function onStorageChange(changes, areaName) {
    if (areaName !== "local") return;
    for (const key of CALENDAR_KEYS) {
      if (changes[key]) {
        calendarRevision += 1;
        calendarState[key] = changes[key].newValue;
      }
    }
    if (changes[LOCAL_STATE_KEY]) {
      const language = changes[LOCAL_STATE_KEY].newValue?.[LANGUAGE_KEY] ?? "auto";
      root.UnTrapUiCopy.setLocale(language);
      if (gateState.type !== "none") {
        post({ action: "state", gate: gateState });
      }
    }
    if (sessionFeatureWasActivated(changes[SYSTEM_KEY])) {
      void requestAccess(
        "session-feature-activated",
        messages.activateFeatureOnCurrentPage,
      );
    }
    if (changes[GATE_KEY]) {
      const next = changes[GATE_KEY].newValue ?? { type: "none" };
      const previousType = gateState.type;
      render(next);
      if (
        next.type === "none" &&
        ["temporary_block", "scheduled_block", "cooldown"].includes(previousType)
      ) {
        void requestAccess("access-gate-cleared");
      }
    }
    const nextRuntime = changes[RUNTIME_KEY]?.newValue;
    const transitionReason = nextRuntime?.lastTransitionReason ?? "";
    if (
      changes[RUNTIME_KEY]?.oldValue?.session &&
      !nextRuntime?.session &&
      (transitionReason === "duration_expired" ||
        transitionReason === "inactivity_expired" ||
        transitionReason === "preparation_expired" ||
        transitionReason.includes("explicit-end"))
    ) {
      // Expired preparation/duration and explicit end must gate an already-open
      // document promptly; the background still owns the transition itself.
      void requestAccess("session-became-idle");
    }
  }

  root.addEventListener("message", onMessage);
  root.addEventListener("pageshow", reconcileOnResume);
  root.addEventListener("focus", reconcileOnResume);
  document.addEventListener("visibilitychange", reconcileOnResume);
  root.UnTrapContentRuntime?.storageChangeBroker?.subscribe(onStorageChange);
  if (messages.reconcileCalendar) {
    const revision = calendarRevision;
    void withDeadline(() => browserApi.storage.local.get(CALENDAR_KEYS))
      .then(store => { if (!disposed && revision === calendarRevision) calendarState = store; })
      .catch(() => undefined).finally(scheduleCalendarProbe);
  }
  const initialRevision = gateRenderRevision;
  void withDeadline(() => browserApi.storage.local.get([GATE_KEY, LOCAL_STATE_KEY])).then((store) => {
    if (disposed || initialRevision !== gateRenderRevision) return;
    root.UnTrapUiCopy.setLocale(
      store[LOCAL_STATE_KEY]?.[LANGUAGE_KEY] ?? "auto",
    );
    render(store[GATE_KEY] ?? { type: "none" });
    return requestAccess("document-start");
  }).catch(() => undefined);

  root.UnTrapSessionGateHost = Object.freeze({
    dispose() {
      disposed = true;
      root.clearTimeout(calendarTimer);
      commandGeneration += 1;
      root.removeEventListener("message", onMessage);
      root.removeEventListener("pageshow", reconcileOnResume);
      root.removeEventListener("focus", reconcileOnResume);
      document.removeEventListener("visibilitychange", reconcileOnResume);
      root.UnTrapContentRuntime?.storageChangeBroker?.unsubscribe(onStorageChange);
      unmount();
    },
  });
})(globalThis);
