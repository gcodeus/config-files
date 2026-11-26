/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function installSessionV2Messages(root) {
  root.UnTrapShared ??= {};
  if (root.UnTrapShared.sessionV2Messages) return;

  root.UnTrapShared.sessionV2Messages = Object.freeze({
    reconcileCalendar: "untrapSessionV2ReconcileCalendar",
    requestAccess: "untrapSessionV2RequestAccess",
    activateFeatureOnCurrentPage: "untrapSessionV2ActivateFeatureOnCurrentPage",
    confirmEntry: "untrapSessionV2ConfirmEntry",
    declineEntry: "untrapSessionV2DeclineEntry",
    updatePreparation: "untrapSessionV2UpdatePreparation",
    startSession: "untrapSessionV2StartSession",
    reportActivity: "untrapSessionV2ReportActivity",
    endSession: "untrapSessionV2EndSession",
    skipCooldown: "untrapSessionV2SkipCooldown",
    getState: "untrapSessionV2GetState",
    activateTemporaryBlock: "untrapAccessV2ActivateTemporaryBlock",
    deactivateTemporaryBlock: "untrapAccessV2DeactivateTemporaryBlock",
    configureScheduledBlock: "untrapAccessV2ConfigureScheduledBlock",
  });
})(globalThis);
