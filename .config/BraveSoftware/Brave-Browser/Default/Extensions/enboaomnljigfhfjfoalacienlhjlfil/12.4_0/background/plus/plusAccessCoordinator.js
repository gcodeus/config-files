/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import "../../shared/plus/plusAccessContract.js";
import { readPendingPlusContext, samePendingPlusContext } from "./pendingPlusMutationContext.js";
import { getConstNotSyncing } from "../../shared/constants/storageKeys.js";

const plusContract = globalThis.UnTrapShared.plusAccessContract;
const CLAIM_DELAYS_MS = Object.freeze([2000, 3000, 5000, 8000, 13000, 21000]);
export const PLUS_PENDING_MUTATION_STORAGE_KEY =
  "untrap_plus_pending_mutation_v1";
const PENDING_MUTATION_VERSION = 1;
const PENDING_MUTATION_TTL_MS = 30 * 60 * 1000;
const PURCHASE_CONTEXTS = new Set([
  "general",
  plusContract.features.searchPage,
  plusContract.features.presets,
  plusContract.features.scheduledBlock,
  plusContract.features.presetOptimization,
  plusContract.features.entryConfirmation,
  plusContract.features.sessionDurations,
  plusContract.features.settingsProtection,
  plusContract.features.tweaks,
  plusContract.features.contentFilter,
  plusContract.features.videoSummary,
]);
const PAYWALL_TYPES = new Set(["feature_paywall", "group_paywall"]);
const OFFER_LOCALE_PATTERN =
  /^[A-Za-z]{2,3}(?:-[A-Za-z]{4})?(?:-(?:[A-Za-z]{2}|\d{3}))?$/;

function wait(delay) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, delay);
    timer?.unref?.();
  });
}

function valuesEqual(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function pendingMutationFrom(details, contract, now) {
  const mutation = details.pendingMutation;
  const featureId = details.featureId ?? details.optionId;
  if (
    !mutation ||
    mutation.action !== contract?.action ||
    mutation.operation !== contract?.operations?.semantic ||
    typeof featureId !== "string" ||
    featureId.length === 0 ||
    !Object.hasOwn(details, "currentValue") ||
    !Object.hasOwn(details, "requestedValue")
  ) {
    return null;
  }

  let stateKind = null;
  let mutationValue;
  if (mutation.command === contract.semanticCommands.optionSetValue) {
    if (mutation.payload?.id !== featureId) return null;
    stateKind = "option";
    mutationValue = mutation.payload.value;
  } else if (mutation.command === contract.semanticCommands.optionApplyValues) {
    const values = mutation.payload?.values;
    if (
      !values ||
      typeof values !== "object" ||
      Array.isArray(values) ||
      Object.keys(values).length !== 1 ||
      !Object.hasOwn(values, featureId)
    ) {
      return null;
    }
    stateKind = "option";
    mutationValue = values[featureId];
  } else if (
    mutation.command ===
      contract.semanticCommands.featureConfigureEntryConfirmation ||
    mutation.command ===
      contract.semanticCommands.featureConfigureSessionDuration ||
    mutation.command ===
      contract.semanticCommands.featureConfigureExtensionEntry
  ) {
    if (featureId !== details.plusFeature) return null;
    stateKind = mutation.command ===
      contract.semanticCommands.featureConfigureEntryConfirmation
      ? "entry_confirmation"
      : mutation.command === contract.semanticCommands.featureConfigureExtensionEntry
        ? "focus_entry_pause"
        : "session_durations";
    mutationValue = mutation.payload?.enabled;
  } else if (mutation.command === contract.semanticCommands.blockingSetSchedule) {
    if (featureId !== plusContract.features.scheduledBlock) return null;
    stateKind = "scheduled_block";
    mutationValue = mutation.payload?.active;
  } else {
    return null;
  }

  if (!valuesEqual(mutationValue, details.requestedValue)) return null;
  return {
    version: PENDING_MUTATION_VERSION,
    featureId,
    stateKind,
    expectedValue: details.currentValue,
    requestedValue: details.requestedValue,
    mutation: JSON.parse(JSON.stringify(mutation)),
    createdAt: now,
  };
}

export function createPlusAccessCoordinator({
  browserApi,
  plusAccessGate,
  tokenSessionCoordinator,
  storageMutationContract = globalThis.UnTrapShared.storageMutationContract,
  onFlowClaimed = async () => {},
  onPendingMutation = async () => {},
  now = () => Date.now(),
}) {
  let claimGeneration = 0;

  function purchaseContext(details = {}) {
    return PURCHASE_CONTEXTS.has(details.plusFeature)
      ? details.plusFeature
      : "general";
  }

  function contextualOfferUrl(rawUrl, details = {}) {
    const url = new URL(rawUrl);
    const hash = new URLSearchParams(url.hash.slice(1));
    const source = PAYWALL_TYPES.has(details.paywallType)
      ? details.paywallType
      : purchaseContext(details);
    hash.set("source", source);
    if (typeof details.plusFeature === "string") {
      hash.set("plus_feature", details.plusFeature);
    }
    const featureId = details.featureId ?? details.optionId;
    if (typeof featureId === "string" && featureId.length > 0) {
      hash.set("feature_id", featureId);
    }
    url.hash = hash.toString();
    return url.toString();
  }

  async function savePendingMutation(pending) {
    if (!browserApi.storage?.local) return;
    if (!pending) {
      await removePendingMutation();
      return;
    }
    await browserApi.storage.local.set({
      [PLUS_PENDING_MUTATION_STORAGE_KEY]: pending,
    });
  }

  async function removePendingMutation() {
    await browserApi.storage?.local?.remove?.([
      PLUS_PENDING_MUTATION_STORAGE_KEY,
    ]);
  }

  async function completePendingMutation(beforeClaim, result) {
    const storage = browserApi.storage?.local;
    if (!storage) return;
    const stored = await storage.get(PLUS_PENDING_MUTATION_STORAGE_KEY);
    const pending = stored?.[PLUS_PENDING_MUTATION_STORAGE_KEY];
    if (
      pending?.version !== PENDING_MUTATION_VERSION ||
      !samePendingPlusContext(pending.context, beforeClaim) ||
      !Number.isFinite(pending.createdAt) ||
      now() - pending.createdAt > PENDING_MUTATION_TTL_MS
    ) {
      if (pending !== undefined) await removePendingMutation();
      return;
    }
    try {
      const current = await readPendingPlusContext(storage);
      // A successful claim may legitimately create/rotate the buyer's session.
      // It must not redirect an old intent to another existing account.
      const sameSession = samePendingPlusContext(beforeClaim, current);
      const claimedIdentity = result?.purchaseFlowClaimed === true &&
        current?.account === result?.user?.uuid &&
        (beforeClaim.account === null || beforeClaim.account === current.account);
      if (current?.preset !== beforeClaim.preset || current?.catalog !== beforeClaim.catalog ||
          (!sameSession && !claimedIdentity)) return;
      await onPendingMutation({ ...pending, context: current });
    } finally {
      await removePendingMutation();
    }
  }

  async function purchaseLocale(details = {}) {
    if (OFFER_LOCALE_PATTERN.test(details.locale ?? "")) {
      return details.locale;
    }
    try {
      const stored = await browserApi.storage?.local?.get(
        getConstNotSyncing.notSyncingState,
      );
      const selected = stored?.[getConstNotSyncing.notSyncingState]?.[
        getConstNotSyncing.extensionLanguage
      ];
      if (selected !== "auto" && OFFER_LOCALE_PATTERN.test(selected ?? "")) {
        return selected;
      }
    } catch (_error) {
      // Browser UI locale remains a safe fallback for content-page entry points.
    }
    const browserLocale = browserApi.i18n?.getUILanguage?.() ?? "en";
    return OFFER_LOCALE_PATTERN.test(browserLocale) ? browserLocale : "en";
  }

  async function claimOnce() {
    const beforeClaim = await readPendingPlusContext(browserApi.storage?.local);
    const result = await tokenSessionCoordinator.claimPendingPlusPurchaseFlow();
    if (result?.active === true) {
      await onFlowClaimed(result);
      await completePendingMutation(beforeClaim, result);
    }
    return result;
  }

  function startClaimPolling() {
    const generation = ++claimGeneration;
    void (async () => {
      for (const delay of CLAIM_DELAYS_MS) {
        await wait(delay);
        if (generation !== claimGeneration) return;
        const result = await claimOnce();
        if (result?.active === true || result?.pending !== true) return;
      }
    })().catch(() => {
      // The proof remains in extension-local storage for the next popup/startup.
    });
  }

  async function openPromo(details = {}, { allowPendingMutation = false } = {}) {
    const context = await readPendingPlusContext(browserApi.storage?.local);
    const locale = await purchaseLocale(details);
    const offer = await tokenSessionCoordinator.startPlusPurchaseFlow(
      purchaseContext(details),
      locale,
      {
        paywallType: PAYWALL_TYPES.has(details.paywallType)
          ? details.paywallType
          : null,
        featureId:
          details.paywallType === "feature_paywall"
            ? details.featureId ?? details.optionId ?? null
            : null,
      },
    );
    const pending = allowPendingMutation
      ? pendingMutationFrom(details, storageMutationContract, now())
      : null;
    if (pending) pending.context = context;
    await savePendingMutation(pending);
    try {
      await browserApi.tabs.create({
        url: contextualOfferUrl(offer.url, details),
      });
    } catch (error) {
      if (pending) await removePendingMutation();
      throw error;
    }
    startClaimPolling();
    return { ok: true, destination: "offer" };
  }

  async function resumePendingClaim() {
    try {
      return await claimOnce();
    } catch (_error) {
      return { pending: true };
    }
  }

  return Object.freeze({
    check: (intent, details) => plusAccessGate.checkIntent(intent, details),
    openPromo,
    resumePendingClaim,
    consumeNavigation: () => ({ ok: true, route: null }),
  });
}
