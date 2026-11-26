/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

const LIVE = new Set(["pending", "eligible"]);
const integer = value => Number.isSafeInteger(value) && value > 0;

function assertSample(sample, previous = 0) {
  if (!integer(sample?.unixMs) || sample.unixMs < previous ||
      !Number.isSafeInteger(sample.uncertaintyMs) || sample.uncertaintyMs < 0 ||
      sample.uncertaintyMs > 10000) throw new Error("recovery_time_unavailable");
}

// Called only inside the background mutation queue, with a fresh sample obtained
// by its trusted-time client. Payload timestamps must never reach this function.
export function transitionRecovery({ state = null, action, generation, delayMs,
  requestId, newId, sample }) {
  if (typeof generation !== "string" || !generation) throw new Error("recovery_unavailable");
  if (action === "start") {
    if (!integer(delayMs) || delayMs < 60000 || delayMs > 525960 * 60000) {
      throw new Error("recovery_unavailable");
    }
    if (LIVE.has(state?.status) && state.generation === generation) {
      return { state, clearProtection: false };
    }
    if (typeof newId !== "string" || !newId) throw new Error("recovery_invalid_request");
    assertSample(sample);
    const deadline = sample.unixMs + delayMs + sample.uncertaintyMs;
    if (!integer(deadline)) throw new Error("recovery_time_unavailable");
    return { clearProtection: false, state: {
      version: 1, id: newId, generation, status: "pending",
      startedAt: sample.unixMs, deadline, checkedAt: sample.unixMs,
    } };
  }
  if (!state || state.version !== 1 || state.generation !== generation ||
      state.id !== requestId || !LIVE.has(state.status) ||
      !integer(state.startedAt) || !integer(state.deadline) ||
      state.deadline <= state.startedAt || !integer(state.checkedAt)) {
    throw new Error("recovery_stale_request");
  }
  if (action === "cancel") {
    return { state: { ...state, status: "canceled" }, clearProtection: false };
  }
  if (action !== "refresh" && action !== "complete") throw new Error("recovery_invalid_request");
  assertSample(sample, state.checkedAt);
  const eligible = sample.unixMs >= state.deadline;
  if (action === "complete" && !eligible) throw new Error("recovery_not_eligible");
  return { clearProtection: action === "complete", state: {
    ...state, checkedAt: sample.unixMs,
    status: action === "complete" ? "completed" : eligible ? "eligible" : "pending",
    ...(action === "complete" ? { completedAt: sample.unixMs } : {}),
  } };
}
