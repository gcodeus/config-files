/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { isAppSurface, readAppRoute } from "../application/appMode.js";
import { ACTUAL_CATEGORIES } from "../constants/general-constants.js";
import {
  prepareActualSetting,
} from "../application/optionsCatalog.js";
import { setLanguage } from "../scripts/setBasicAttr.js";
import {
  checkUpdates,
  handleUserAuthSession,
} from "../application/startupFlow.js";
import { consumeInitialPopupRoute } from "../application/popupNavigationFlow.js";
import { readRememberedPopupRoute } from "../application/popupMenuState.js";
import { checkIfNeedToBlockExtension } from "../application/blockingNavigationFlow.js";
import { updateSettingsStringInCloud } from "../scripts/syncMethods.js";
import { storageMutations } from "./storageContext.js";
import { navigate } from "./router.js";
import { messagingService } from "../services/messagingService.js";
import { storageService } from "../services/storageService.js";
import { migrationService } from "../services/migrationService.js";
import { runtimeService } from "../services/runtimeService.js";
import { initStateService } from "../services/initStateService.js";
import { renderStartupError } from "../application/startupError.js";
import { popupStartupTimeline } from "../application/popupStartupTimeline.js";
import { installRuntimeActionErrorBoundary } from "../application/runtimeActionFeedback.js";
import { settingsProtectionConfirmationService } from "../services/settingsProtectionConfirmationService.js";
import { plusPromoModalService } from "../services/plusPromoModalService.js";
import { plusLaunchAnnouncementService } from "../services/plusLaunchAnnouncementService.js";
import { isSidePanelSurface } from "../../shared/ui/actionSurface.js";
import { popupStateStore } from "../state/popupStateStore.js";
import { setIsDisabledPopupState, setExtensionTheme, setLoginState } from "../application/popupInitialUiState.js";
export { setExtensionTheme, setLoginState } from "../application/popupInitialUiState.js";
installRuntimeActionErrorBoundary();

storageService.setSyncHook(updateSettingsStringInCloud);
storageService.setProtectionHandler(
  settingsProtectionConfirmationService.requestGrant,
);
plusPromoModalService.setNavigateHandler(navigate);
storageService.setPlusHandler(plusPromoModalService.show);
storageService.setEntitlementRefreshHandler(messagingService.userAuthStatus);

async function prepareStorageSchema() {
  try {
    await probeRuntimeReadiness("runtime_readiness");
  } catch (error) {
    // The background owns migrations. A missing response does not establish
    // an old schema, and a storage rejection must never trigger repair writes.
    if (!isRetryableReadinessFailure(error)) {
      throw error;
    }
    await new Promise(resolve => setTimeout(resolve, 200));
    await probeRuntimeReadiness("runtime_readiness_retry");
  }

  const currentUrl = await messagingService.getUrl();

  if (ACTUAL_CATEGORIES.length === 0) {
    await prepareActualSetting(currentUrl);
  }

  await storageMutations.migrateLegacySettingsProtection();
}
function isRetryableReadinessFailure(error) {
  const code = String(error?.code ?? error?.message ?? "");
  return /^(runtime_not_ready|runtime_readiness_timeout|background_unavailable)$/.test(code) ||
    /receiving end does not exist|could not establish connection|message (?:port|channel) closed/i.test(code);
}
async function probeRuntimeReadiness(stage, options) {
  const checkpoint = popupStartupTimeline.startStage(stage);

  try {
    const readiness = await messagingService.ensureRuntimeReady(options);
    if (readiness?.ready !== true) {
      const error = new Error(readiness?.error ?? "runtime_not_ready");
      error.code = readiness?.error ?? "runtime_not_ready";
      throw error;
    }
    checkpoint.succeed();
    return readiness;
  } catch (error) {
    checkpoint.fail(error);
    throw error;
  }
}
async function initializeBaseRuntimeState() {
  await initStateService.setStorageByDefault();
  await initStateService.initExtensionDate();
  await popupStateStore.initialize();
  if (!isSidePanelSurface() && !isAppSurface()) await initStateService.incrementPopupOpened();
  await setIsDisabledPopupState();
  await setExtensionTheme();
  await setLoginState();
  await initStateService.setProStatusToHtml();
}
async function initializeAppRuntime() {
  await checkUpdates();
  if (migrationService.getShouldUpdate()) {
    await runtimeService.reSnapshotRuntimeConfig();
  }
}
function restoreUserSessionInBackground() {
  void handleUserAuthSession().catch((error) => {
    console.error("User session background restore failed:", error);
  });
}
let appRouteListenerInstalled = false;
function installAppRouteListener() {
  if (!isAppSurface() || appRouteListenerInstalled) return;
  appRouteListenerInstalled = true;
  globalThis.addEventListener("hashchange", () => {
    void checkIfNeedToBlockExtension({ navigate, requestedRoute: readAppRoute() })
      .catch(error => console.error("Unable to open UnTrap section", error));
  });
}

let initialRoutePromise = null;
let startupInFlight = null;
let startupRetryAllowed = false;

async function bootstrap() {
  startupRetryAllowed = false;
  popupStartupTimeline.startAttempt();
  try {
    await popupStartupTimeline.track("popup_bootstrap", async () => {
      // The background navigation intent is consumed once. Keep it through a
      // readiness failure so manual recovery still opens the requested screen.
      initialRoutePromise ??= popupStartupTimeline.track(
        "initial_route",
        () =>
          isAppSurface() ? readAppRoute() : consumeInitialPopupRoute({
            messagingService,
            contract: globalThis.UnTrapShared.summaryAuthMessages,
          }),
      );
      const requestedRoute = await initialRoutePromise;
      // Contract markers: await setLanguage(), await prepareStorageSchema(),
      // and await checkIfNeedToBlockExtension() preserve the startup order.
      await popupStartupTimeline.track("language", setLanguage);
      try {
        await popupStartupTimeline.track("storage_schema", prepareStorageSchema);
      } catch (error) {
        startupRetryAllowed = isRetryableReadinessFailure(error);
        throw error;
      }
      await popupStartupTimeline.track("plus_launch_campaign", plusLaunchAnnouncementService.claim);
      await popupStartupTimeline.track(
        "base_runtime_state",
        initializeBaseRuntimeState,
      );
      const initialRoute =
        requestedRoute ??
        (await popupStartupTimeline.track("remembered_route", () =>
          readRememberedPopupRoute(storageService),
        ));
      await popupStartupTimeline.track("blocking_navigation", () => checkIfNeedToBlockExtension({
        navigate,
        skipOpeningTimerCheck: false,
        requestedRoute: initialRoute,
      }));
      installAppRouteListener();
      globalThis.dispatchEvent?.(new Event("untrap:popup-ready"));
      await popupStartupTimeline.track("app_runtime", initializeAppRuntime);
      restoreUserSessionInBackground();
    });
    popupStartupTimeline.completeAttempt();
    await plusLaunchAnnouncementService.showClaimed();
  } catch (error) {
    popupStartupTimeline.completeAttempt(error);
    throw error;
  }
}

export function startPopup() {
  if (startupInFlight) return startupInFlight;
  startupInFlight = bootstrap().then(() => true).catch((error) => {
    console.error("Popup startup failed", "popup_startup_failed");
    // In-place recovery is restricted to readiness failures before base state
    // initialization. Other failures retain the existing full-reopen path.
    const code = String(error?.code ?? error?.message ?? "");
    const publicError = startupRetryAllowed
      ? new Error(/^(runtime_not_ready|runtime_readiness_timeout|background_unavailable)$/.test(code)
        ? code : "background_unavailable")
      : error;
    renderStartupError(publicError, startupRetryAllowed ? { retry: startPopup } : {});
    globalThis.dispatchEvent?.(new Event("untrap:popup-failed"));
    return false;
  }).finally(() => { startupInFlight = null; });
  return startupInFlight;
}

void startPopup().catch(() => {
  console.error("Popup recovery view unavailable", "popup_startup_failed");
  globalThis.dispatchEvent?.(new Event("untrap:popup-failed"));
});
