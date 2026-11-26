/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import {
  PLUS_LAUNCH_CAMPAIGN,
  PLUS_LAUNCH_CAMPAIGN_OUTCOMES,
  PLUS_COMMUNICATION,
} from "../../shared/plus/plusLaunchCampaignContract.js";
import { getConstNotSyncing } from "../../shared/constants/storageKeys.js";
import { isSafariRuntime } from "../auth/safariSummaryTokenProvider.js";
import { PLUS_PURCHASE_FLOW_STORAGE_KEY } from "../auth/tokenSessionCoordinator.js";

const { launch, explanation } = PLUS_COMMUNICATION.kinds;
const outcomes = new Set(Object.values(PLUS_LAUNCH_CAMPAIGN_OUTCOMES));

function normalizeState(value) {
  return value && typeof value === "object" && !Array.isArray(value) &&
    value.campaignId === PLUS_LAUNCH_CAMPAIGN.id ? value : null;
}

export function createPlusLaunchCampaignCoordinator({
  storageArea,
  isSafari = () => false,
  now = () => Date.now(),
}) {
  let queue = Promise.resolve();
  function serialize(operation) {
    const task = queue.then(operation);
    queue = task.catch(() => undefined);
    return task;
  }
  async function writeState(state) {
    await storageArea.set({
      [PLUS_LAUNCH_CAMPAIGN.storageKey]: { campaignId: PLUS_LAUNCH_CAMPAIGN.id, ...state },
    });
  }
  async function read() {
    return await storageArea.get([
      PLUS_LAUNCH_CAMPAIGN.storageKey,
      getConstNotSyncing.notSyncingState,
      PLUS_PURCHASE_FLOW_STORAGE_KEY,
    ]);
  }
  function selection(stored, state) {
    if (!state) return { show: false, reason: "not_claimed" };
    if (state.status === "ineligible") return { show: false, reason: "ineligible" };
    if (state.explanationVersionSeen >= PLUS_COMMUNICATION.explanationVersion ||
        state.launchVersionSeen >= PLUS_COMMUNICATION.launchVersion) {
      return { show: false, reason: "communication_seen" };
    }
    if (stored[getConstNotSyncing.notSyncingState]?.[getConstNotSyncing.isUserPro]) {
      return { show: false, reason: "active_plus" };
    }
    const pending = stored[PLUS_PURCHASE_FLOW_STORAGE_KEY];
    if (Array.isArray(pending) && pending.some(flow => flow?.product === "untrap" && flow.expiresAt > now())) {
      return { show: false, reason: "purchase_pending" };
    }
    // `eligible` only records classification, not a view. Historical `shown`
    // and `completed` are the existing evidence that the old launch was seen.
    const oldSeen = state.status === "shown" || state.status === "completed";
    return { show: true, campaignId: PLUS_LAUNCH_CAMPAIGN.id, kind: oldSeen ? explanation : launch };
  }
  function claim() {
    return serialize(async () => {
      if (isSafari()) return { show: false, reason: "safari" };
      const stored = await read();
      let state = normalizeState(stored[PLUS_LAUNCH_CAMPAIGN.storageKey]);
      if (!state) {
        const localState = stored[getConstNotSyncing.notSyncingState] ?? {};
        const popupOpened = Number(localState[getConstNotSyncing.popupOpened] ?? 0);
        const initializedBeforeCampaign = Boolean(localState[getConstNotSyncing.initExtensionDate]) ||
          (Number.isFinite(popupOpened) && popupOpened > 0);
        if (!initializedBeforeCampaign) {
          await writeState({ status: "ineligible", reason: "first_initialization", classifiedAt: now() });
          return { show: false, reason: "first_initialization" };
        }
        state = { status: "eligible", reason: "existing_initialized_user", eligibleAt: now() };
        await writeState(state);
      }
      return selection(stored, state);
    });
  }
  function present(kind) {
    return serialize(async () => {
      if (isSafari()) return { show: false, reason: "safari" };
      const stored = await read();
      const state = normalizeState(stored[PLUS_LAUNCH_CAMPAIGN.storageKey]);
      const candidate = selection(stored, state);
      if (!candidate.show) return candidate;
      if (candidate.kind !== kind) return { show: false, reason: "cohort_changed" };
      // Commit only when the popup is ready to display. Serialized presentation
      // prevents concurrent popups and abrupt popup closure from repeating a note.
      // The updated launch already contains explanation v1; never chain a follow-up.
      const presentedAt = now();
      await writeState({
        ...state,
        ...(kind === launch ? { status: "shown", shownAt: presentedAt, launchVersionSeen: PLUS_COMMUNICATION.launchVersion } : {}),
        explanationVersionSeen: PLUS_COMMUNICATION.explanationVersion,
        communicationKind: kind,
        communicationShownAt: presentedAt,
      });
      return { ...candidate, presentedAt };
    });
  }
  function defer(kind, presentedAt) {
    return serialize(async () => {
      const stored = await read();
      const state = normalizeState(stored[PLUS_LAUNCH_CAMPAIGN.storageKey]);
      if (!state || state.communicationKind !== kind || state.communicationShownAt !== presentedAt || state.communicationOutcome) {
        return { ok: false, reason: "not_reserved" };
      }
      const restored = { ...state };
      for (const key of ["communicationKind", "communicationShownAt", "explanationVersionSeen"]) delete restored[key];
      if (kind === launch) {
        restored.status = "eligible";
        delete restored.launchVersionSeen;
        delete restored.shownAt;
      }
      await writeState(restored);
      return { ok: true };
    });
  }
  function complete(outcome, kind) {
    return serialize(async () => {
      if (isSafari()) return { ok: false, reason: "safari" };
      if (!outcomes.has(outcome) || (kind === explanation && outcome === PLUS_LAUNCH_CAMPAIGN_OUTCOMES.explorePlus)) {
        return { ok: false, reason: "invalid_outcome" };
      }
      const stored = await read();
      const state = normalizeState(stored[PLUS_LAUNCH_CAMPAIGN.storageKey]);
      if (!state) return { ok: false, reason: "not_claimed" };
      if (state.status === "ineligible") return { ok: false, reason: "ineligible" };
      if (kind !== undefined) {
        if (state.communicationKind !== kind) return { ok: false, reason: "not_presented" };
        if (state.communicationOutcome) return { ok: true, outcome: state.communicationOutcome };
        await writeState({
          ...state,
          ...(kind === launch ? { status: "completed", outcome, completedAt: now() } : {}),
          communicationOutcome: outcome,
          communicationCompletedAt: now(),
        });
      } else {
        // An old popup may finish after an extension update. Preserve its old
        // completion without claiming it received the updated explanation.
        if (state.status === "completed" || state.communicationKind) return { ok: true, outcome: state.outcome };
        await writeState({ ...state, status: "completed", reason: "explicit_choice", outcome, completedAt: now() });
      }
      return { ok: true, outcome };
    });
  }
  return Object.freeze({ claim, present, defer, complete });
}

let defaultCoordinator = null;
function getDefaultCoordinator() {
  if (defaultCoordinator) return defaultCoordinator;
  const browserApi = globalThis.browser ?? globalThis.chrome;
  defaultCoordinator = createPlusLaunchCampaignCoordinator({ storageArea: browserApi.storage.local, isSafari: isSafariRuntime });
  return defaultCoordinator;
}
export function claimPlusLaunchCampaign() { return getDefaultCoordinator().claim(); }
export function presentPlusLaunchCampaign(kind) { return getDefaultCoordinator().present(kind); }
export function completePlusLaunchCampaign(outcome, kind) { return getDefaultCoordinator().complete(outcome, kind); }
export function deferPlusLaunchCampaign(kind, presentedAt) { return getDefaultCoordinator().defer(kind, presentedAt); }
