/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/**
 * Browser-ready contract shared by popup, content scripts, and background.
 * This file intentionally has no imports, exports, or lifecycle side effects.
 */
(function installStorageMutationContract(root) {
  root.UnTrapShared ??= {};
  if (root.UnTrapShared.storageMutationContract) return;

  const action = "untrapApplyStorageMutation";
  const diagnosticsAction = "untrapGetStorageMutationDiagnostics";
  const operations = Object.freeze({
    set: "set",
    patch: "patch",
    deepPatch: "deepPatch",
    remove: "remove",
    clear: "clear",
    semantic: "semantic",
  });
  const semanticCommands = Object.freeze({
    authClearSession: "authClearSession",
    authSetTokenIdentity: "authSetTokenIdentity",
    authSetUuid: "authSetUuid",
    authSetVerificationState: "authSetVerificationState",
    authClearVerificationState: "authClearVerificationState",
    authSetProStatus: "authSetProStatus",
    authSetUserName: "authSetUserName",
    optionSetValue: "optionSetValue",
    optionApplyValues: "optionApplyValues",
    optionApplyFreeBundle: "optionApplyFreeBundle",
    optionReplaceValues: "optionReplaceValues",
    environmentSwitch: "environmentSwitch",
    environmentCreate: "environmentCreate",
    environmentUpdateMetadata: "environmentUpdateMetadata",
    environmentUpdateSessionDefaults: "environmentUpdateSessionDefaults",
    environmentSessionStart: "environmentSessionStart",
    environmentDelete: "environmentDelete",
    environmentOptimizationSetOpen: "environmentOptimizationSetOpen",
    environmentScheduleCreate: "environmentScheduleCreate",
    environmentScheduleUpdate: "environmentScheduleUpdate",
    environmentScheduleDelete: "environmentScheduleDelete",
    settingsImport: "settingsImport",
    settingsImportFree: "settingsImportFree",
    migrationApplyPlan: "migrationApplyPlan",
    initializeDefaults: "initializeDefaults",
    catalogReplace: "catalogReplace",
    lifecycleInitializeDate: "lifecycleInitializeDate",
    lifecycleIncrementPopupOpened: "lifecycleIncrementPopupOpened",
    extensionSetEnabled: "extensionSetEnabled",
    summarizePatchState: "summarizePatchState",
    sharedSetOtherApps: "sharedSetOtherApps",
    metaSetSettingsRelease: "metaSetSettingsRelease",
    metaSetSchemaVersion: "metaSetSchemaVersion",
    shortcutSet: "shortcutSet",
    blockingSetTemporary: "blockingSetTemporary",
    blockingSetSchedule: "blockingSetSchedule",
    blockingSetPasswordLock: "blockingSetPasswordLock",
    blockingSetPasswordReset: "blockingSetPasswordReset",
    blockingSetDisableLock: "blockingSetDisableLock",
    settingsProtectionConfigure: "settingsProtectionConfigure",
    settingsProtectionRecovery: "settingsProtectionRecovery",
    settingsProtectionMigrateLegacy: "settingsProtectionMigrateLegacy",
    featureConfigureEntryConfirmation: "featureConfigureEntryConfirmation",
    featureConfigureSessionDuration: "featureConfigureSessionDuration",
    featurePatchEntryConfirmation: "featurePatchEntryConfirmation",
    featurePatchSessionDuration: "featurePatchSessionDuration",
    contentFilterSetConfig: "contentFilterSetConfig",
    contentFilterReplaceRules: "contentFilterReplaceRules",
    contentFilterAddRules: "contentFilterAddRules",
    featureConfigureExtensionEntry: "featureConfigureExtensionEntry",
    preferenceSetLocal: "preferenceSetLocal",
    preferenceSetUi: "preferenceSetUi",
    privacyAccept: "privacyAccept",
    factoryReset: "factoryReset",
    timerPatchState: "timerPatchState",
    timerApplyTransition: "timerApplyTransition",
    sessionLifecycleRecordActivity: "sessionLifecycleRecordActivity",
    sessionLifecycleEnd: "sessionLifecycleEnd",
  });

  function createSetCommand(payload) {
    return { action, operation: operations.set, payload };
  }

  function createPatchCommand({ key, patch }) {
    return { action, operation: operations.patch, key, patch };
  }

  function createDeepPatchCommand({ mainObjKey, nestedObjKey, patch }) {
    return {
      action,
      operation: operations.deepPatch,
      mainObjKey,
      nestedObjKey,
      patch,
    };
  }

  function createRemoveCommand(keys) {
    return { action, operation: operations.remove, keys };
  }

  function createClearCommand() {
    return { action, operation: operations.clear };
  }

  function createSemanticCommand(command, payload = {}) {
    return {
      action,
      operation: operations.semantic,
      command,
      payload,
    };
  }

  root.UnTrapShared.storageMutationContract = Object.freeze({
    action,
    diagnosticsAction,
    operations,
    semanticCommands,
    createSetCommand,
    createPatchCommand,
    createDeepPatchCommand,
    createRemoveCommand,
    createClearCommand,
    createSemanticCommand,
  });
})(globalThis);
