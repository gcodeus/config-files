/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { attachBackgroundMessageRouter } from "./messaging/backgroundMessageIngress.js";
import "../shared/runtime/storageMutationContract.js";
import "../shared/auth/summaryAuthMessages.js";
import "../shared/auth/summaryRequestMessages.js";
import { CURRENT_RUNTIME_CONTRACT_VERSION } from "../shared/lifecycle/lifecycleConstants.js";
import { getConst, getConstNotSyncing } from "../shared/constants/storageKeys.js";
import { userAuthApi } from "../shared/auth/userAuthApi.js";
import { installAutomationControl } from "./automation/automationControl.js";
import { createAuthorizedAccess } from "./auth/authorizedAccess.js";
import { createAuthStatePublisher } from "./auth/authStatePublisher.js";
import { getSafariAccessToken, isSafariRuntime, isTerminalSafariAuthCode } from "./auth/safariSummaryTokenProvider.js";
import { verifyNativeIdentity } from "./auth/nativeIdentityVerifier.js";
import { requestSummary, requestSummaryLimits } from "./auth/summaryApi.js";
import { createSummaryAuthPopupCoordinator } from "./auth/summaryAuthPopupCoordinator.js";
import { createSummaryMessageHandler } from "./auth/summaryMessageHandler.js";
import { createSummaryExecutionSession } from "./auth/summaryExecutionSession.js";
import { createSummaryExecutionCoordinator } from "./auth/summaryExecutionCoordinator.js";
import { requestSummaryExecution } from "./auth/summaryExecutionApi.js";
import { createTokenSessionCoordinator } from "./auth/tokenSessionCoordinator.js";
import { createUserAuthMessageHandler } from "./auth/userAuthMessageHandler.js";
import { createBackgroundOperations } from "./core/backgroundOperations.js";
import { createAppContextTracker } from "./core/appContextTracker.js";
import { registerBackgroundEvents } from "./core/backgroundEventRegistrar.js";
import { createLifecycleCoordinator } from "./core/lifecycleCoordinator.js";
import { createRuntimeUpdateDiagnostics } from "./core/runtimeUpdateDiagnostics.js";
import { createSnapshotRebuildScheduler } from "./core/snapshotRebuildScheduler.js";
import { createTabRuntimeUpdateCoordinator } from "./core/tabRuntimeUpdateCoordinator.js";
import { registerActiveTabMessageProxy } from "./messaging/activeTabMessageProxy.js";
import { createBackgroundMessageRouter } from "./messaging/backgroundMessageRouter.js";
import { createOptionalContentFeatureLoader } from "./messaging/optionalContentFeatures.js";
import { createTrustedSenders } from "./messaging/trustedSenders.js";
import { registerFirefoxLifecycle } from "./platform/firefoxLifecycle.js";
import { registerSafariEntitlementBridge } from "./platform/safariEntitlementBridge.js";
import { getSettingsProtectionIgnoredSyncBindings } from "./settingsProtection/settingsProtectionGate.js";
import { createPendingPlusMutationHandler } from "./plus/pendingPlusMutationHandler.js";
import { createPlusAccessCoordinator } from "./plus/plusAccessCoordinator.js";
import { PLUS_FRESH_INSTALL_OPTION_DEFAULTS } from "../shared/plus/plusAccessPolicy.js";
import { loadBundledOptions, resetBundledOptionsLoader } from "./services/bundledOptionsService.js";
import { createBackgroundStateServices } from "./storage/backgroundStateComposition.js";
import { createBackgroundStorageRepository } from "./storage/backgroundStorageRepository.js";
import { createBackgroundCloudSyncCoordinator } from "./sync/cloudSyncComposition.js";
import { createExtensionTimerCoordinator } from "./timers/extensionTimerCoordinator.js";
import { registerOptionsV3UpdateEvents } from "./updates/optionsV3UpdateEventRegistrar.js";
import { createEffectiveOptionsCache } from "./services/effectiveOptionsCache.js";
import { createOptionsV3UpdateService } from "./updates/optionsV3UpdateService.js";
import { createEnvironmentOptimizationCoordinator } from "./environments/environmentOptimizationCoordinator.js";
import { createSessionArchitectureV2 } from "./sessions/sessionArchitectureV2.js";
globalThis.browser ??= globalThis.chrome;
const browser = globalThis.browser;
const contracts = globalThis.UnTrapShared;
registerFirefoxLifecycle({ browserApi: browser });
registerSafariEntitlementBridge({ browserApi: browser });
registerActiveTabMessageProxy({ browserApi: browser });
const repository = createBackgroundStorageRepository(browser);
const { settingsProtectionGate, plusAccessGate, backgroundStateCoordinator } = createBackgroundStateServices({
  repository, contract: contracts.storageMutationContract, isSafari: isSafariRuntime,
});
const authStatePublisher = createAuthStatePublisher({
  stateCoordinator: backgroundStateCoordinator,
  contract: contracts.storageMutationContract,
});
const extensionTimerCoordinator = createExtensionTimerCoordinator({
  browserApi: browser,
  patchNotSyncingState: (patch) =>
    backgroundStateCoordinator.enqueue(
      contracts.storageMutationContract.createSemanticCommand(
        contracts.storageMutationContract.semanticCommands.timerPatchState,
        { localPatch: patch },
      ),
      { source: "background" },
    ),
});
const tabRuntimeUpdateCoordinator = createTabRuntimeUpdateCoordinator({
  browserApi: browser,
});
const runtimeUpdateDiagnostics = createRuntimeUpdateDiagnostics({
  storageArea: browser.storage.local,
  runtimeVersion: browser.runtime.getManifest().version,
  runtimeContractVersion: CURRENT_RUNTIME_CONTRACT_VERSION,
});
const tokenSessionCoordinator = createTokenSessionCoordinator({
  repository,
  api: userAuthApi,
  onSessionInvalidated: authStatePublisher.clearPublishedAuthSession,
});
let rebuildAfterPlusMutation = async () => undefined;
const plusAccessCoordinator = createPlusAccessCoordinator({
  browserApi: browser,
  plusAccessGate,
  tokenSessionCoordinator,
  storageMutationContract: contracts.storageMutationContract,
  onFlowClaimed: authStatePublisher.publishTokenIdentity,
  onPendingMutation: createPendingPlusMutationHandler({
    stateCoordinator: backgroundStateCoordinator,
    rebuild: () => rebuildAfterPlusMutation(),
  }),
});
const { authorizedCloudRequest, withSummaryAccess } = createAuthorizedAccess({
  browserApi: browser,
  tokenSessionCoordinator,
  isSafariRuntime,
  getSafariAccessToken,
});
const summaryAuthPopupCoordinator = createSummaryAuthPopupCoordinator({
  browserApi: browser,
  contract: contracts.summaryAuthMessages,
  checkSession: async () => {
    if (!isSafariRuntime()) {
      return (await tokenSessionCoordinator.hasSession())
        ? { state: "authenticated" }
        : { state: "unauthenticated" };
    }
    try {
      await getSafariAccessToken({ browserApi: browser });
      return { state: "authenticated" };
    } catch (error) {
      const code = error?.code ?? "summary_auth_status_unavailable";
      return isTerminalSafariAuthCode(code)
        ? { state: "unauthenticated", error: { code } }
        : { state: "unavailable", error: { code } };
    }
  },
});
const effectiveOptions = createEffectiveOptionsCache({
  repository,
  loadOptions: () => loadBundledOptions(browser),
  resetLoader: resetBundledOptionsLoader,
});
const getBundledOptions = effectiveOptions.load;
const resetEffectiveOptions = effectiveOptions.invalidate;
const lifecycleCoordinator = createLifecycleCoordinator({
  repository,
  loadOptions: getBundledOptions,
  getOptionsGeneration: () => effectiveOptions.generation,
  extensionVersion: browser.runtime.getManifest().version,
  runtimeUpdateDiagnostics,
  defaultOptionOverrides: isSafariRuntime()
    ? {}
    : PLUS_FRESH_INSTALL_OPTION_DEFAULTS,
});
const snapshotRebuildScheduler = createSnapshotRebuildScheduler({
  rebuild: () =>
    lifecycleCoordinator.ensureRuntimeReady({ forceSnapshot: true }),
  debounceMs: 100,
});
rebuildAfterPlusMutation = () =>
  snapshotRebuildScheduler.flush("plus-purchase-completion");
void plusAccessCoordinator.resumePendingClaim();
let ensureSessionRuntimeReady = async () => undefined;
installAutomationControl({
  repository,
  stateCoordinator: backgroundStateCoordinator,
  contract: contracts.storageMutationContract,
  snapshotRebuildScheduler,
  ensureRuntimeReady: () => ensureSessionRuntimeReady(),
});
const environmentOptimizationCoordinator =
  createEnvironmentOptimizationCoordinator({
    browserApi: browser,
    repository,
    stateCoordinator: backgroundStateCoordinator,
    storageMutationContract: contracts.storageMutationContract,
    rebuildRuntimeSnapshot: (reason) => snapshotRebuildScheduler.flush(reason),
  });
const sessionArchitectureV2 = createSessionArchitectureV2({
  browserApi: browser,
  repository,
  environmentOptimizationCoordinator,
  rebuildRuntimeSnapshot: (reason) => snapshotRebuildScheduler.flush(reason),
  ensureRuntimeReady: () => ensureSessionRuntimeReady(),
});
const optionsV3UpdateService = createOptionsV3UpdateService({
  repository,
  browserApi: browser,
  runtime: globalThis.UnTrapShared.optionsDomainV3Runtime,
  productId: "untrap",
  gateCapabilityId: "untrap.runtime.managed",
  storageNamespace: getConst.optionsState,
  metaStorageKey: getConst.serverUpdateMeta,
  alarmName: "untrap-options-v3-update",
  clientVersion: browser.runtime.getManifest().version,
  isPro: (store) => Boolean(
    store[getConstNotSyncing.notSyncingState]?.[getConstNotSyncing.isUserPro],
  ),
  resetOptionsLoader: resetEffectiveOptions,
  defaultOptionOverrides: isSafariRuntime()
    ? {}
    : PLUS_FRESH_INSTALL_OPTION_DEFAULTS,
});
const cloudSyncCoordinator = createBackgroundCloudSyncCoordinator({
  repository,
  api: userAuthApi,
  authorizedRequest: authorizedCloudRequest,
  loadCatalog: async () => (await getBundledOptions()).catalog,
  getCatalogGeneration: () => effectiveOptions.generation,
  getIgnoredRemoteBindingIds: getSettingsProtectionIgnoredSyncBindings,
  rebuildRuntimeSnapshot: () =>
    snapshotRebuildScheduler.flush("cloud-pull"),
  browserApi: browser,
});
const { runCloudSync, restoreCloudSyncOrPull, ensureRuntimeReady } = createBackgroundOperations({
  lifecycleCoordinator,
  cloudSyncCoordinator,
});
ensureSessionRuntimeReady = ensureRuntimeReady;
const { trustedExtensionSender, trustedSummarySender } = createTrustedSenders({
  browserApi: browser,
});
const summaryExecutionSession = createSummaryExecutionSession({
  repository, withSummaryAccess, isSafari: isSafariRuntime,
  getFreshNativeToken: () => getSafariAccessToken({ browserApi: browser }),
});
const guardedSummaryAccess = operation => summaryExecutionSession.run(({ accessToken }) => operation(accessToken));
const handleSummaryRequestMessage = createSummaryMessageHandler({
  contract: contracts.summaryRequestMessages,
  trustedSummarySender,
  withSummaryAccess: guardedSummaryAccess,
  requestSummary,
  requestSummaryLimits,
  executionCoordinator: createSummaryExecutionCoordinator({ repository, session: summaryExecutionSession, request: requestSummaryExecution }),
});
const handleUserAuthMessage = createUserAuthMessageHandler({
  trustedExtensionSender,
  tokenSessionCoordinator,
  withSummaryAccess: guardedSummaryAccess,
  verifyIdentity: async () => {
    if (!isSafariRuntime()) return tokenSessionCoordinator.verifyIdentity();
    return verifyNativeIdentity({ withAccess: guardedSummaryAccess, api: userAuthApi });
  },
  publishTokenIdentity: authStatePublisher.publishTokenIdentity,
  clearPublishedAuthSession: authStatePublisher.clearPublishedAuthSession,
});
const messageRouter = createBackgroundMessageRouter({
  appContextTracker: createAppContextTracker({ browserApi: browser }),
  loadOptionalContentFeature: createOptionalContentFeatureLoader({ browserApi: browser, repository, ensureRuntimeReady }),
  browserApi: browser,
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
});
attachBackgroundMessageRouter(messageRouter);
void runtimeUpdateDiagnostics.recordBackgroundStart();
registerBackgroundEvents({
  browserApi: browser,
  runtimeUpdateDiagnostics,
  tabRuntimeUpdateCoordinator,
  ensureRuntimeReady,
  runCloudSync,
  restoreCloudSyncOrPull,
  cloudSyncCoordinator,
  extensionTimerCoordinator,
  snapshotRebuildScheduler,
  backgroundStateCoordinator,
  storageMutationContract: contracts.storageMutationContract,
  sessionArchitectureV2,
});
registerOptionsV3UpdateEvents({ browserApi: browser, service: optionsV3UpdateService });
