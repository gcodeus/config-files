/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { USER_AUTH_MESSAGE_ACTION } from "../../shared/auth/userAuthMessages.js";
import { OPTIONAL_CONTENT_FEATURE_ACTION } from "./optionalContentFeatures.js";
import "../../shared/plus/plusAccessContract.js";
import "../../shared/environments/environmentOptimizationMessages.js";
import "../../shared/sessions/sessionV2Messages.js";
import { LIFECYCLE_MESSAGES } from "../../shared/lifecycle/lifecycleConstants.js";
import {
  SETTINGS_PROTECTION_MESSAGES,
  SETTINGS_PROTECTION_SCOPES,
} from "../../shared/settingsProtection/settingsProtectionContract.js";
import { PLUS_LAUNCH_CAMPAIGN_MESSAGES } from "../../shared/plus/plusLaunchCampaignContract.js";
import { isTrustedYouTubeTopFrameSender } from "../environments/environmentOptimizationCoordinator.js";
import {
  claimPlusLaunchCampaign,
  completePlusLaunchCampaign,
  presentPlusLaunchCampaign,
  deferPlusLaunchCampaign,
} from "../plus/plusLaunchCampaignCoordinator.js";

const environmentOptimizationMessages =
  globalThis.UnTrapShared.environmentOptimizationMessages;

export function createBackgroundMessageRouter({
  appContextTracker,
  loadOptionalContentFeature,
  browserApi,
  contracts,
  handleSummaryRequestMessage,
  summaryAuthPopupCoordinator,
  handleUserAuthMessage,
  backgroundStateCoordinator,
  extensionTimerCoordinator,
  ensureRuntimeReady,
  snapshotRebuildScheduler,
  runCloudSync,
  cloudSyncCoordinator,
  runtimeUpdateDiagnostics,
  settingsProtectionGate,
  plusAccessCoordinator,
  environmentOptimizationCoordinator,
  sessionArchitectureV2,
}) {
  return function routeBackgroundMessage(message, sender, sendResponse) {
    if (message?.action === OPTIONAL_CONTENT_FEATURE_ACTION) {
      Promise.resolve().then(() => loadOptionalContentFeature(message, sender))
        .then(sendResponse, () => sendResponse({ ok: false, error: "optional_feature_load_failed" }));
      return true;
    }
    const sessionMessages = globalThis.UnTrapShared.sessionV2Messages;
    const isExtensionSender = sender?.url?.startsWith(
      browserApi.runtime.getURL(""),
    );
    const isYouTubeSender = isTrustedYouTubeTopFrameSender(sender);
    if (["getAppContext", "selectAppContextTab"].includes(message?.action)) {
      if (!isExtensionSender) {
        sendResponse({ ok: false, error: "app_context_sender_invalid" });
        return false;
      }
      const windowId = sender.tab?.windowId ?? message.windowId;
      const operation = message.action === "getAppContext"
        ? appContextTracker.getContext(windowId)
        : appContextTracker.selectTab(windowId, message.target);
      operation.then(result => sendResponse({ ok: true, result }),
        error => sendResponse({ ok: false, error: error.message ?? "app_context_unavailable" }));
      return true;
    }
    if (message?.action === "getAppContextTabs") {
      if (!isExtensionSender) {
        sendResponse({ ok: false, error: "app_context_sender_invalid" });
        return false;
      }
      appContextTracker.getTabs(sender.tab?.windowId ?? message.windowId)
        .then(tabs => sendResponse({ ok: true, tabs }),
          () => sendResponse({ ok: false, error: "app_context_unavailable" }));
      return true;
    }
    const plusMessages = globalThis.UnTrapShared.plusAccessContract?.messages;
    const sessionCommand = async (operation) => {
      try {
        await sessionArchitectureV2.ensureReady("message-command");
        return await sessionArchitectureV2.runCommand(operation);
      } catch (error) {
        return {
          ok: false,
          error: error.code ?? error.message ?? "SESSION_COMMAND_FAILED",
          ...(error.publicDetails ?? {}),
        };
      }
    };

    if (message?.action === PLUS_LAUNCH_CAMPAIGN_MESSAGES.action) {
      if (!isExtensionSender) {
        sendResponse({ show: false, error: "plus_campaign_sender_invalid" });
        return false;
      }
      const operation =
        message.command === PLUS_LAUNCH_CAMPAIGN_MESSAGES.commands.claim
          ? () => claimPlusLaunchCampaign()
          : message.command === PLUS_LAUNCH_CAMPAIGN_MESSAGES.commands.complete
            ? () => completePlusLaunchCampaign(message.outcome, message.kind)
            : message.command === PLUS_LAUNCH_CAMPAIGN_MESSAGES.commands.present
              ? () => presentPlusLaunchCampaign(message.kind)
              : message.command === PLUS_LAUNCH_CAMPAIGN_MESSAGES.commands.defer
                ? () => deferPlusLaunchCampaign(message.kind, message.presentedAt)
                : null;
      if (!operation) {
        sendResponse({ show: false, error: "plus_campaign_command_invalid" });
        return false;
      }
      operation()
        .then(sendResponse)
        .catch((error) =>
          sendResponse({
            show: false,
            error: error.message ?? "plus_campaign_claim_failed",
          }),
        );
      return true;
    }

    if (plusMessages && message?.action === plusMessages.action) {
      const respond = async () => {
        if (message.command === plusMessages.commands.consumeNavigation) {
          if (!isExtensionSender) {
            return { ok: false, error: "plus_sender_invalid" };
          }
          return plusAccessCoordinator.consumeNavigation();
        }
        if (message.command === plusMessages.commands.check) {
          if (!isExtensionSender) {
            return { ok: false, error: "plus_sender_invalid" };
          }
          return await plusAccessCoordinator.check(
            message.intent,
            message.details ?? {},
          );
        }
        if (message.command === plusMessages.commands.openPromo) {
          if (!isExtensionSender && !isYouTubeSender) {
            return { ok: false, error: "plus_sender_invalid" };
          }
          return await plusAccessCoordinator.openPromo(message.details ?? {}, {
            allowPendingMutation: isExtensionSender,
          });
        }
        return { ok: false, error: "plus_command_invalid" };
      };
      respond()
        .then(sendResponse)
        .catch((error) =>
          sendResponse({
            ok: false,
            error: error.message ?? "plus_access_failed",
            ...(error.publicDetails ?? {}),
          }),
        );
      return true;
    }

    if (sessionMessages && message?.action === sessionMessages.reconcileCalendar) {
      if (!isYouTubeSender) {
        sendResponse({ ok: false, error: "YOUTUBE_SENDER_INVALID" });
        return false;
      }
      // This method owns the architecture queue. Do not nest it in sessionCommand.
      sessionArchitectureV2.ensureReady("calendar-reconcile")
        .then(() => sessionArchitectureV2.reconcileCalendar())
        .then(sendResponse, error => sendResponse({
          ok: false, error: error.message ?? "CALENDAR_RECONCILE_FAILED",
        }));
      return true;
    }

    if (sessionMessages && message?.action === sessionMessages.requestAccess) {
      if (!isYouTubeSender) {
        sendResponse({ ok: false, error: "YOUTUBE_SENDER_INVALID" });
        return false;
      }
      sessionCommand(() =>
        sessionArchitectureV2.sessionManager.requestAccess(message.reason),
      ).then(sendResponse);
      return true;
    }

    if (
      sessionMessages &&
      message?.action === sessionMessages.activateFeatureOnCurrentPage
    ) {
      if (!isYouTubeSender) {
        sendResponse({ ok: false, error: "YOUTUBE_SENDER_INVALID" });
        return false;
      }
      sessionCommand(async () => {
        await sessionArchitectureV2.sessionManager.synchronizeLegacyConfig(
          "live-feature-activation",
        );
        return await sessionArchitectureV2.sessionManager
          .requestAccessAfterFeatureActivation(message.reason);
      }).then(sendResponse);
      return true;
    }

    if (sessionMessages && message?.action === sessionMessages.confirmEntry) {
      if (!isYouTubeSender) {
        sendResponse({ ok: false, error: "YOUTUBE_SENDER_INVALID" });
        return false;
      }
      sessionCommand(() =>
        sessionArchitectureV2.sessionManager.confirmEntry(message),
      ).then(sendResponse);
      return true;
    }

    if (sessionMessages && message?.action === sessionMessages.declineEntry) {
      if (!isYouTubeSender) {
        sendResponse({ ok: false, error: "YOUTUBE_SENDER_INVALID" });
        return false;
      }
      sessionCommand(() =>
        sessionArchitectureV2.sessionManager.declineEntry(message),
      ).then(sendResponse);
      return true;
    }

    if (sessionMessages && message?.action === sessionMessages.startSession) {
      if (!isYouTubeSender) {
        sendResponse({ ok: false, error: "YOUTUBE_SENDER_INVALID" });
        return false;
      }
      sessionCommand(() =>
        sessionArchitectureV2.sessionManager.startSession(message),
      ).then(sendResponse);
      return true;
    }

    if (
      sessionMessages &&
      message?.action === sessionMessages.updatePreparation
    ) {
      if (!isYouTubeSender) {
        sendResponse({ ok: false, error: "YOUTUBE_SENDER_INVALID" });
        return false;
      }
      sessionCommand(() =>
        sessionArchitectureV2.sessionManager.updatePreparation(message),
      ).then(sendResponse);
      return true;
    }

    if (sessionMessages && message?.action === sessionMessages.reportActivity) {
      if (!isYouTubeSender) {
        sendResponse({ ok: false, error: "YOUTUBE_SENDER_INVALID" });
        return false;
      }
      sessionCommand(() =>
        sessionArchitectureV2.sessionManager.recordActivity(message),
      ).then(sendResponse);
      return true;
    }

    if (sessionMessages && message?.action === sessionMessages.endSession) {
      if (!isYouTubeSender && !isExtensionSender) {
        sendResponse({ ok: false, error: "SESSION_SENDER_INVALID" });
        return false;
      }
      sessionCommand(() =>
        sessionArchitectureV2.sessionManager.endSession(
          message.reason,
          { sessionId: message.sessionId },
        ),
      ).then(sendResponse);
      return true;
    }

    if (sessionMessages && message?.action === sessionMessages.skipCooldown) {
      if (!isYouTubeSender && !isExtensionSender) {
        sendResponse({ ok: false, error: "SESSION_SENDER_INVALID" });
        return false;
      }
      sessionCommand(() =>
        sessionArchitectureV2.sessionManager.skipCooldown(message),
      ).then(sendResponse);
      return true;
    }

    if (sessionMessages && message?.action === sessionMessages.getState) {
      if (!isYouTubeSender && !isExtensionSender) {
        sendResponse({ ok: false, error: "SESSION_SENDER_INVALID" });
        return false;
      }
      sessionCommand(() =>
        sessionArchitectureV2.sessionManager.getState(),
      ).then(sendResponse);
      return true;
    }

    if (
      sessionMessages &&
      message?.action === sessionMessages.activateTemporaryBlock
    ) {
      if (!isExtensionSender) {
        sendResponse({ ok: false, error: "EXTENSION_SENDER_INVALID" });
        return false;
      }
      sessionCommand(() =>
        sessionArchitectureV2.accessPolicyManager.activateTemporaryBlock({
          durationMinutes: message.durationMinutes,
          blockExtension: false,
        }),
      ).then((result) => sendResponse({ ok: true, ...result }));
      return true;
    }

    if (
      sessionMessages &&
      message?.action === sessionMessages.deactivateTemporaryBlock
    ) {
      if (!isExtensionSender) {
        sendResponse({ ok: false, error: "EXTENSION_SENDER_INVALID" });
        return false;
      }
      sessionCommand(() =>
        sessionArchitectureV2.accessPolicyManager.deactivateTemporaryBlock(),
      ).then((result) => sendResponse({ ok: true, ...result }));
      return true;
    }

    if (
      sessionMessages &&
      message?.action === sessionMessages.configureScheduledBlock
    ) {
      if (!isExtensionSender) {
        sendResponse({ ok: false, error: "EXTENSION_SENDER_INVALID" });
        return false;
      }
      sessionCommand(() =>
        sessionArchitectureV2.accessPolicyManager.synchronizeLegacy(
          "popup-command",
        ),
      ).then((result) => sendResponse({ ok: true, ...result }));
      return true;
    }

    if (
      environmentOptimizationMessages &&
      message?.action === environmentOptimizationMessages.saveSessionDefaults
    ) {
      if (!isTrustedYouTubeTopFrameSender(sender)) {
        sendResponse({ action: "error", error: "youtube_sender_invalid" });
        return false;
      }
      environmentOptimizationCoordinator
        .saveSessionDefaults(message.environmentId, message.sessionDefaults)
        .then(sendResponse)
        .catch((error) =>
          sendResponse({
            action: "error",
            error: error.message ?? "environment_session_defaults_failed",
          }),
        );
      return true;
    }

    if (message?.action === contracts.summaryRequestMessages.action) {
      handleSummaryRequestMessage(message, sender).then(sendResponse);
      return true;
    }

    if (message?.action === contracts.summaryAuthMessages.action) {
      summaryAuthPopupCoordinator.handle(message, sender).then(sendResponse);
      return true;
    }

    if (message?.action === USER_AUTH_MESSAGE_ACTION) {
      handleUserAuthMessage(message, sender).then(sendResponse);
      return true;
    }

    if (message?.action === SETTINGS_PROTECTION_MESSAGES.verify) {
      const source = sender?.url?.startsWith(browserApi.runtime.getURL(""))
        ? "extension"
        : "content";
      settingsProtectionGate
        .verify(message, { source })
        .then(sendResponse)
        .catch((error) =>
          sendResponse({
            ok: false,
            error: error.message ?? "settings_protection_verification_failed",
          }),
        );
      return true;
    }

    if (message?.action === contracts.storageMutationContract.diagnosticsAction) {
      sendResponse(backgroundStateCoordinator.getDiagnostics());
      return false;
    }

    if (message?.action === contracts.storageMutationContract.action) {
      const applyMutation = async () => {
        const mutationResult = await backgroundStateCoordinator.enqueue(
          message,
          {
            source: sender?.url?.startsWith(browserApi.runtime.getURL(""))
              ? "extension"
              : "content",
          },
        );
        if (
          message.command &&
          message.command === contracts.storageMutationContract.semanticCommands?.extensionSetEnabled
        ) {
          // Complete timer setup before acknowledging the persisted toggle.
          // Popup lifetime and a second legacy timer message are not reliable.
          await extensionTimerCoordinator.restore();
        }
        if (message.rebuildRuntimeSnapshot !== true) return mutationResult;
        const runtimeReadiness = await snapshotRebuildScheduler.flush(
          `storage-mutation-${message.command ?? message.operation}`,
        );
        return { ...mutationResult, runtimeReadiness };
      };

      applyMutation()
        .then(sendResponse)
        .catch((error) =>
          sendResponse({
            ok: false,
            error: error.message ?? "storage_mutation_failed",
            ...(error.publicDetails ?? {}),
          }),
        );
      return true;
    }

    if (message?.action === "startBlockingExtension") {
      extensionTimerCoordinator.start("block").then(sendResponse);
      return true;
    }

    if (message?.action === "stopBlockingTimer") {
      extensionTimerCoordinator.stop("block").then(sendResponse);
      return true;
    }

    if (message?.action === "startEnableExtension") {
      extensionTimerCoordinator.start("enable").then(sendResponse);
      return true;
    }

    if (message?.action === "stopEnableTimer") {
      extensionTimerCoordinator.stop("enable").then(sendResponse);
      return true;
    }

    if (message?.action === LIFECYCLE_MESSAGES.ensureRuntimeReady) {
      ensureRuntimeReady()
        .then(sendResponse)
        .catch((error) =>
          sendResponse({
            ready: false,
            error: error.message ?? "readiness_failed",
          }),
        );
      return true;
    }

    if (message?.action === LIFECYCLE_MESSAGES.rebuildRuntimeSnapshot) {
      snapshotRebuildScheduler
        .flush("runtime-message")
        .then(sendResponse)
        .catch((error) =>
          sendResponse({
            ready: false,
            error: error.message ?? "snapshot_failed",
          }),
        );
      return true;
    }

    if (message?.action === LIFECYCLE_MESSAGES.pullCloudSync) {
      runCloudSync("pull").then(sendResponse);
      return true;
    }

    if (message?.action === LIFECYCLE_MESSAGES.pushCloudSync) {
      runCloudSync("push").then(sendResponse);
      return true;
    }

    if (message?.action === LIFECYCLE_MESSAGES.getCloudSyncStatus) {
      if (!isExtensionSender) {
        sendResponse({ error: "cloud_sync_sender_invalid" });
        return false;
      }
      cloudSyncCoordinator.status().then(sendResponse)
        .catch(error => sendResponse({ error: error.message ?? "cloud_sync_failed" }));
      return true;
    }

    if (message?.action === LIFECYCLE_MESSAGES.resolveLegacyCloudSync) {
      if (!isExtensionSender) {
        sendResponse({ synced: false, error: "cloud_sync_sender_invalid" });
        return false;
      }
      Promise.resolve().then(async () => {
        await settingsProtectionGate.beforeAction({
          scope: SETTINGS_PROTECTION_SCOPES.sync,
          action: "cloudSyncRecovery",
          protectionGrant: message.protectionGrant,
        }, { source: "extension" });
        return cloudSyncCoordinator.resolveLegacyRecovery({ choice: message.choice, reviewToken: message.reviewToken });
      }).then(sendResponse).catch(error => sendResponse({
        synced: false, error: error.message ?? "cloud_sync_failed", ...(error.publicDetails ?? {}),
      }));
      return true;
    }

    if (message?.action === LIFECYCLE_MESSAGES.setCrossPlatformSync) {
      const source = sender?.url?.startsWith(browserApi.runtime.getURL(""))
        ? "extension"
        : "content";
      Promise.resolve()
        .then(async () => {
          if (typeof message.enabled === "boolean") {
            await settingsProtectionGate.beforeAction({
              scope: SETTINGS_PROTECTION_SCOPES.sync,
              action: "cloudSync",
              protectionGrant: message.protectionGrant,
            }, { source });
          }
          return cloudSyncCoordinator.setCrossPlatformEnabled(message.enabled);
        })
        .then(sendResponse)
        .catch((error) => sendResponse({
          synced: false,
          error: error.message ?? "cloud_sync_failed",
          ...(error.publicDetails ?? {}),
        }));
      return true;
    }

    if (message?.action === "getRuntimeUpdateDiagnostics") {
      runtimeUpdateDiagnostics.getSnapshot().then(sendResponse);
      return true;
    }
  };
}
