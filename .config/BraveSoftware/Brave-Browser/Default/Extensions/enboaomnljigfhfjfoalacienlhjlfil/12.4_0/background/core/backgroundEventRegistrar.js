/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { CLOUD_SYNC_ALARM } from "../sync/cloudSyncConstants.js";
import { registerActionSurfaceCoordinator } from "../ui/actionSurfaceCoordinator.js";
import { shouldReloadTabsForInstallReason } from "./tabRuntimeUpdateCoordinator.js";

function environmentCatalogSignature(state) {
  return JSON.stringify((state?.environments ?? []).map((environment) => ({
    id: environment.id,
    name: environment.name,
    sessionDefaults: environment.sessionDefaults ?? null,
  })));
}

export function registerBackgroundEvents({
  browserApi,
  runtimeUpdateDiagnostics,
  tabRuntimeUpdateCoordinator,
  ensureRuntimeReady,
  runCloudSync,
  restoreCloudSyncOrPull,
  cloudSyncCoordinator,
  extensionTimerCoordinator,
  snapshotRebuildScheduler,
  backgroundStateCoordinator,
  storageMutationContract,
  sessionArchitectureV2,
}) {
  registerActionSurfaceCoordinator({
    browserApi,
    backgroundStateCoordinator,
    storageMutationContract,
  });
  browserApi.runtime.onInstalled.addListener((details) => {
    void runtimeUpdateDiagnostics.recordInstalledEvent(details);
    // Safari may report an unchanged Xcode debug deployment as a fresh install.
    // Both events replace the extension generation and need one browser-owned
    // tab reload so an open page receives only the current content runtime.
    if (shouldReloadTabsForInstallReason(details?.reason)) {
      void tabRuntimeUpdateCoordinator
        .reloadUpdatedTabs()
        .then((outcome) => runtimeUpdateDiagnostics.recordTabUpdate(outcome))
        .catch((error) => {
          void runtimeUpdateDiagnostics.recordFailure("tabReload", error);
        });
    }
    void ensureRuntimeReady()
      .then(async () => {
        await sessionArchitectureV2?.restore?.("installed");
        void runCloudSync("pull");
      })
      .catch((error) => {
        void runtimeUpdateDiagnostics.recordFailure("onInstalled", error);
      });
  });

  if (browserApi.runtime.onStartup) {
    browserApi.runtime.onStartup.addListener(() => {
      void ensureRuntimeReady()
        .then(async () => {
          await sessionArchitectureV2?.restore?.("browser-startup");
          void restoreCloudSyncOrPull();
        })
        .catch((error) =>
          console.error("Browser startup restore failed:", error),
        );
    });
  }

  if (browserApi.alarms?.onAlarm) {
    browserApi.alarms.onAlarm.addListener((alarm) => {
      void extensionTimerCoordinator.handleAlarm(alarm);
      sessionArchitectureV2?.handleAlarm?.(alarm);
      if (alarm.name === CLOUD_SYNC_ALARM) {
        void cloudSyncCoordinator.retryPending().catch((error) => {
          console.error("Cloud sync retry failed:", error);
        });
      }
    });
  }

  browserApi.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    if (changes.untrap_options_state || changes.untrap_remote_options_data) {
      const reasons = [];
      if (changes.untrap_options_state) reasons.push("options-state");
      if (changes.untrap_remote_options_data) reasons.push("options-catalog");
      void snapshotRebuildScheduler
        .request(reasons.join("+") || "storage-change")
        .catch((error) => console.error("Snapshot rebuild failed:", error));
    }
    const environmentCatalogChanged = Boolean(
      changes.untrap_environment_state &&
      environmentCatalogSignature(changes.untrap_environment_state.oldValue) !==
        environmentCatalogSignature(changes.untrap_environment_state.newValue),
    );
    const activeEnvironmentChanged = Boolean(
      changes.untrap_environment_state &&
      changes.untrap_environment_state.oldValue?.activeEnvironmentId !==
        changes.untrap_environment_state.newValue?.activeEnvironmentId,
    );
    if (activeEnvironmentChanged) {
      void sessionArchitectureV2
        ?.handleEnvironmentChange?.(
          changes.untrap_environment_state.newValue?.activeEnvironmentId ?? null,
        )
        .catch((error) =>
          console.error("Session Preset synchronization failed:", error),
        );
    }
    if (changes.untrap_system_config) {
      void sessionArchitectureV2
        ?.synchronizeLegacyConfiguration?.("system-change")
        .catch((error) =>
          console.error("Session v2 configuration synchronization failed:", error),
        );
    }
    if (changes.untrap_session_gate_state_v2) {
      void sessionArchitectureV2
        ?.ensureReady?.("gate-storage-change")
        .then(() =>
          sessionArchitectureV2.reconcileGateCache("gate-storage-change"),
        )
        .catch((error) =>
          console.error("Session Gate cache reconciliation failed:", error),
        );
    }
    if (
      (changes.untrap_environment_optimization_settings ||
        environmentCatalogChanged) &&
      sessionArchitectureV2?.handleEnvironmentSettingsChange
    ) {
      void sessionArchitectureV2.handleEnvironmentSettingsChange().catch(
        (error) => console.error("Preset optimization refresh failed:", error),
      );
    }
  });

  void ensureRuntimeReady()
    .then(async () => {
      if (sessionArchitectureV2?.restore) {
        await sessionArchitectureV2.restore("background-start");
      }
      void extensionTimerCoordinator.restore().catch((error) => {
        console.error("Extension timer restore failed:", error);
      });
      void restoreCloudSyncOrPull().catch((error) => {
        console.error("Cloud sync startup restore failed:", error);
      });
    })
    .catch((error) => console.error("Background startup failed:", error));
}
