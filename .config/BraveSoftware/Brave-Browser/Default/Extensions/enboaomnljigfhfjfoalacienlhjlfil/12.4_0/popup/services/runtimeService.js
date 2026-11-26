/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { processRuntimeStyles } from "../../shared/runtime/buildRuntimeSnapshot.js";

import { messagingService } from "./messagingService.js";
import {
  clearRuntimeActionError,
  reportRuntimeActionError,
  reportRuntimeActionNotice,
} from "../application/runtimeActionFeedback.js";
import {
  createRuntimeConfirmationError,
} from "../application/runtimeDiagnosticReport.js";
import { getExtensionActionCopy } from "../application/extensionActionCopy.js";
import { appObject } from "../scripts/appVars.js";
import { isRuntimeAcknowledged } from "../application/runtimeAcknowledgement.js";
import { getConst } from "../../shared/constants/storageKeys.js";
import { storageService } from "./storageService.js";
import { runtimeDeliveryState, runtimeDeliveryOutcome, runtimeAccessTarget } from "../application/runtimeDeliveryState.js";

const navigationOnlyOptions = new Set([
  "untrap_redirect_home_to",
  "untrap_search_page_sort_by",
  "untrap_redirect_shorts_to_exclude_player",
  "untrap_redirect_channel_to",
]);
let runtimeUpdateQueue = Promise.resolve();
let feedbackGeneration = 0;
let latestFeedbackOperation = 0;
let displayedFeedback = null;
let observingFeedback = false;

function observeFeedbackContext() {
  if (observingFeedback) return;
  observingFeedback = true;
  storageService.subscribe((changes, area) => {
  const change = changes[getConst.environmentState];
  if (area !== "local" || !change ||
      change.oldValue?.activeEnvironmentId === change.newValue?.activeEnvironmentId) return;
  feedbackGeneration++;
  runtimeDeliveryState.invalidate("settings_changed");
  if (displayedFeedback) {
    displayedFeedback.error.runtimeActionContext.feedbackSuperseded = true;
    // Another feature may have replaced our dialog. Only retire our own one.
    if (document.getElementById("runtimeActionError") === displayedFeedback.root) {
      clearRuntimeActionError();
    }
    displayedFeedback = null;
  }
  });
}

function operationContext(optionId) {
  return {
    settingsCommitted: optionId ? true : null,
    operation: optionId ? "set_option" : "runtime_rebuild",
    settingIds: optionId ? [optionId] : [],
  };
}

function withOperationContext(error, context) {
  const contextualError = error instanceof Error
    ? error
    : new Error(String(error ?? "runtime_apply_failed"));
  contextualError.runtimeActionContext ??= {
    capturedAt: Date.now(),
    ...context,
  };
  return contextualError;
}

async function rebuildAndApply({
  isNeedReload = false,
  reloadPopup = true,
  optionId = "",
  readiness: committedReadiness = null,
  feedbackIsCurrent = () => true,
  deliveryToken,
  targetSelectionRequired = false,
  accessTarget = null,
} = {}) {
  const context = operationContext(optionId);
  const readiness = committedReadiness?.ready === true
    ? committedReadiness
    : await messagingService.ensureRuntimeReady({ forceSnapshot: true });

  if (!readiness?.ready) {
    throw new Error(readiness?.error ?? "snapshot_rebuild_failed");
  }

  const expectedRevision = readiness.snapshot?.revision;
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) {
    throw new Error("runtime_snapshot_revision_invalid");
  }
  runtimeDeliveryState.saved(deliveryToken, expectedRevision);
  const delivery = targetSelectionRequired
    ? { supported: true, delivered: false, pendingReason: "target_changed" }
    : await messagingService.sendApplyRuntimeSignal(
    isNeedReload,
    { expectedRevision, reloadPopup, isCurrent: feedbackIsCurrent, target: accessTarget },
  );
  if (
    runtimeDeliveryOutcome(delivery, expectedRevision).phase === "error"
  ) {
    const error = createRuntimeConfirmationError(
      delivery.response?.error ??
        delivery.error ??
        `active_page_runtime_unconfirmed expected=${expectedRevision} actual=${delivery.response?.revision ?? "none"} errors=${delivery.response?.errors ?? "unknown"}`,
      { expectedRevision, delivery, ...context },
    );
    error.runtimeActionContext ??= {};
    error.runtimeActionContext.pageTarget = delivery.pageTarget;
    throw error;
  }
  runtimeDeliveryState.finish(deliveryToken, delivery, { navigationOnly: navigationOnlyOptions.has(optionId) });

  if (feedbackIsCurrent() && navigationOnlyOptions.has(optionId) &&
      isRuntimeAcknowledged(delivery?.response, expectedRevision)) {
    try {
      reportRuntimeActionNotice(
        getExtensionActionCopy(appObject.app_language).navigationRuleSaved,
      );
    } catch {
      // Optional presentation must not turn a committed setting into a failed action.
      console.warn("Unable to display apply-timing notification");
    }
  } else if (feedbackIsCurrent()) {
    clearRuntimeActionError();
    displayedFeedback = null;
  }

  if (runtimeDeliveryOutcome(delivery, expectedRevision).phase !== "applied") return delivery;
  if (optionId === "untrap_video_page_auto_theater_mode") {
    await messagingService.autoTheatherModeSignal();
  } else if (
    optionId === "untrap_video_page_auto_shows_chapters_in_sidebar"
  ) {
    await messagingService.autoShowChaptersSignal();
  }
  return delivery;
}

export const runtimeService = {
  processStyles: function (styles) {
    return processRuntimeStyles(styles);
  },

  reSnapshotRuntimeConfig: async function ({
    isNeedReload = false,
    reloadPopup = true,
    optionId = "",
    readiness = null,
  } = {}) {
    observeFeedbackContext();
    const generation = feedbackGeneration;
    const operationId = ++latestFeedbackOperation;
    const previous = runtimeDeliveryState.read();
    const targetSelectionRequired = previous?.reason === "target_changed";
    // A denied Safari tab has no readable URL in a fresh query. Retain only the
    // failed operation's known identity so another save still reports access
    // failure; the delivery path revalidates permission and identity before use.
    const accessTarget = runtimeAccessTarget(previous);
    const deliveryToken = runtimeDeliveryState.begin({ preserveTargetRequirement: true });
    const feedbackIsCurrent = () => generation === feedbackGeneration &&
      operationId === latestFeedbackOperation;
    const operation = runtimeUpdateQueue.then(
      () => rebuildAndApply({ isNeedReload, reloadPopup, optionId, readiness, feedbackIsCurrent, deliveryToken, targetSelectionRequired, accessTarget }),
      () => rebuildAndApply({ isNeedReload, reloadPopup, optionId, readiness, feedbackIsCurrent, deliveryToken, targetSelectionRequired, accessTarget }),
    );
    runtimeUpdateQueue = operation.catch(() => undefined);
    try {
      return await operation;
    } catch (error) {
      const contextualError = withOperationContext(
        error,
        operationContext(optionId),
      );
      contextualError.runtimeActionContext.feedbackSuperseded = !feedbackIsCurrent();
      runtimeDeliveryState.fail(deliveryToken, contextualError);
      if (feedbackIsCurrent()) {
        const root = reportRuntimeActionError(contextualError);
        displayedFeedback = { root, error: contextualError };
      }
      throw contextualError;
    }
  },
};
