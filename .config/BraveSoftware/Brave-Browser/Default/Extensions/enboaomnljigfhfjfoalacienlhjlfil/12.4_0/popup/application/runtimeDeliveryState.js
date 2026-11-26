/** UnTrap for YouTube — Copyright © 2026 Yevhen Tretiakov. All rights reserved. */
import { isRuntimeAcknowledged } from "./runtimeAcknowledgement.js";

export function runtimeAccessTarget(value) {
  return value?.error?.message?.startsWith("runtime_site_access_") ? value.pageTarget : null;
}

export function shouldShowRuntimeDelivery(value, { canChoose = false } = {}) {
  return Boolean(value) && (canChoose || value.phase === "error" ||
    (value.phase === "pending" && value.reason === "unavailable"));
}

export function runtimeDeliveryOutcome(delivery, revision) {
  if (delivery?.pendingReason) return { phase: "pending", reason: delivery.pendingReason };
  if (delivery?.supported === false) return { phase: "pending", reason: "no_target" };
  if (delivery?.delivered === true && isRuntimeAcknowledged(delivery.response, revision)) {
    return { phase: "applied", reason: null };
  }
  return { phase: "error", reason: "unconfirmed" };
}

// View-local state deliberately contains no durable tab IDs or browsing data.
// A new view confirms the persisted snapshot again instead of reusing old proof.
export function createRuntimeDeliveryState() {
  let generation = 0;
  let state = null;
  const listeners = new Set();
  const emit = () => { for (const listener of listeners) listener(state); };
  const current = token => token === generation;
  return {
    read: () => state,
    isCurrent: current,
    begin({ preserveTargetRequirement = false } = {}) {
      const token = ++generation;
      const reason = preserveTargetRequirement && state?.reason === "target_changed" ? "target_changed" : null;
      // Keep the unretired error through a check and its snapshot notifications.
      // Only an exact current confirmation may retire that feedback.
      const previousError = !reason ? state?.error : null;
      state = { token, phase: "saving", revision: null,
        pageTarget: previousError ? state.pageTarget : null,
        ...(previousError ? { error: previousError } : {}), ...(reason ? { reason } : {}) };
      emit();
      return token;
    },
    saved(token, revision) {
      if (!current(token)) return false;
      if (!Number.isSafeInteger(revision) || revision < 0) throw new Error("runtime_snapshot_revision_invalid");
      state = { ...state, phase: "checking", revision };
      emit();
      return true;
    },
    finish(token, delivery, { error = null, navigationOnly = false } = {}) {
      if (!current(token)) return false;
      const outcome = runtimeDeliveryOutcome(delivery, state.revision);
      const previousError = outcome.phase === "pending" && delivery?.pageTarget &&
        delivery?.pageTarget?.id === state.pageTarget?.id &&
        delivery?.pageTarget?.url === state.pageTarget?.url &&
        outcome.reason !== "target_changed" ? state.error : null;
      state = { ...state, ...outcome,
        pageTarget: delivery?.pendingReason === "target_changed" ? null : delivery?.pageTarget ?? null,
        error: error ?? previousError ?? null, navigationOnly };
      emit();
      return true;
    },
    fail(token, error) {
      if (!current(token)) return false;
      state = { ...state, phase: "error", error,
        pageTarget: error?.runtimeActionContext?.pageTarget ?? state.pageTarget };
      emit();
      return true;
    },
    invalidate(reason = "target_changed", revision = state?.revision) {
      if (!state) return;
      // Snapshot/access notifications cannot replace an explicit target choice.
      // Once the selected page is lost, saving more settings is not a new choice.
      if (state.reason === "target_changed") reason = "target_changed";
      state = { token: ++generation, phase: "pending", reason, revision,
        pageTarget: reason === "target_changed" ? null : state.pageTarget,
        ...(reason !== "target_changed" && state.error ? { error: state.error } : {}) };
      emit();
    },
    clear() { ++generation; state = null; emit(); },
    subscribe(listener) { listeners.add(listener); listener(state); return () => listeners.delete(listener); },
  };
}

export const runtimeDeliveryState = createRuntimeDeliveryState();
