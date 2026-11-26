/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst, getConstNotSyncing } from "../../shared/constants/storageKeys.js";

const allowedPatchRoots = new Set([
  getConst.optionsState,
  getConstNotSyncing.notSyncingState,
]);

const allowedSystemBuckets = new Set([
  getConst.sharedState,
  getConst.meta,
  getConst.extensionUiState,
  getConst.youtubePageState,
  getConst.summarizeWindowState,
]);

const forbiddenPropertyNames = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);
const backgroundOwnedRoots = new Set([
  getConst.lifecycleMeta,
  getConst.serverUpdateMeta,
  getConst.cloudSyncMeta,
  getConst.sessionArchitectureConfig,
  getConst.sessionRuntime,
  getConst.sessionGateState,
  getConst.sessionArchitectureMeta,
  getConst.accessPolicyConfig,
  getConst.accessPolicyRuntime,
]);
const extensionSetRoots = new Set([
  getConst.runtimeSnapshot,
  getConst.remoteOptionsData,
  getConst.optionsState,
  getConst.system,
  getConstNotSyncing.notSyncingState,
]);
const semanticOnlyAuthProperties = new Set([
  getConstNotSyncing.isUserPro,
  getConstNotSyncing.pro_usernameData,
  getConstNotSyncing.pro_passwordData,
  getConstNotSyncing.temporary_username,
  getConstNotSyncing.temporary_password,
  getConstNotSyncing.temporary_uuid,
  getConstNotSyncing.verificationChallengeId,
  getConstNotSyncing.verificationExpiresAt,
  getConstNotSyncing.isShowVerificationScreen,
  getConstNotSyncing.emailVerificationType,
  getConstNotSyncing.isGetUnlimitedProPlanNonAuth,
  getConstNotSyncing.leaveReviewVisited,
  getConstNotSyncing.askAgainDate,
  getConstNotSyncing.reviewPromptDismissCount,
]);
const semanticOnlySharedProperties = new Set([
  getConst.userUniqueIdentifier,
  getConst.shortcuts[0],
]);
const semanticOnlyYoutubePageProperties = new Set([
  getConst.youtubeBlockingTemporaryIsActiveData,
  getConst.youtubeBlockingTemporaryDurationData,
  getConst.youtubeBlockingTemporaryBlockExtensionData,
  getConst.youtubeBlockingTemporaryStartDateData,
  getConst.youtubeBlockingScheduleIsActiveData,
  getConst.youtubeBlockingScheduleDaysData,
  getConst.youtubeBlockingScheduleBlockExtensionData,
  getConst.youtubeBlockingScheduleTimeIntervalsData,
  getConst.youtubeBlockingScheduleGroupsData,
  getConst.entryConfirmationData,
  getConst.sessionDurationData,
  getConst.filterIsEnabledData,
  getConst.filterVideosRulesData,
  getConst.filterChannelsRulesData,
  getConst.filterCommentsRulesData,
  getConst.filterPostsRulesData,
  getConst.blocklistContextMenuButtonsData,
]);
const semanticOnlyExtensionUiProperties = new Set([
  getConst.temporaryBlockToggleFeature,
  getConst.scheduleBlockToggleFeature,
  getConst.passwordLockingIsActiveData,
  getConst.passwordLockingPasswordData,
  getConst.passwordLockingPromptData,
  getConst.passwordLockingResetIsActiveData,
  getConst.passwordLockingResetPeriodData,
  getConst.passwordLockingResetFinalDateData,
  getConst.passwordLockToogleFeature,
  getConst.lockDisableExtensionToogleFeature,
  getConst.lockedDisableExtensionPromt,
  getConst.entryConfirmationToggleFeature,
  getConst.sessionDurationToggleFeature,
  getConst.extensionEntryConfirmationData,
  getConst.extensionEntryConfirmationToggleFeature,
  getConst.optimizeSectionsExpand,
]);

function assertNoSemanticOnlyAuthProperties(value, context) {
  if (context.source === "background") return;
  for (const key of Object.keys(value ?? {})) {
    if (semanticOnlyAuthProperties.has(key)) {
      throw new Error("storage_mutation_auth_property_requires_semantic_command");
    }
  }
}

function assertSafeProperties(object) {
  for (const key of Object.keys(object ?? {})) {
    if (forbiddenPropertyNames.has(key)) {
      throw new Error("storage_mutation_forbidden_property");
    }
  }
}

function assertStorageRoot(key) {
  if (typeof key !== "string" || !/^untrap_[A-Za-z0-9_]+$/.test(key)) {
    throw new Error("storage_mutation_forbidden_root");
  }
}

export function createStorageMutationPolicy({ contract }) {
  const allowedSemanticCommands = new Set(
    Object.values(contract.semanticCommands),
  );
  return {
    validate(command, context = {}) {
      if (command.operation === contract.operations.patch) {
        if (!allowedPatchRoots.has(command.key)) {
          throw new Error("storage_mutation_forbidden_patch_root");
        }
        assertSafeProperties(command.patch);
        if (command.key === getConstNotSyncing.notSyncingState) {
          assertNoSemanticOnlyAuthProperties(command.patch, context);
        }
        if (context.source === "extension" || context.source === "content") {
          throw new Error("storage_mutation_operation_not_allowed");
        }
        return;
      }

      if (command.operation === contract.operations.deepPatch) {
        if (
          command.mainObjKey !== getConst.system ||
          !allowedSystemBuckets.has(command.nestedObjKey)
        ) {
          throw new Error("storage_mutation_forbidden_nested_target");
        }
        assertSafeProperties(command.patch);
        if (command.nestedObjKey === getConst.sharedState) {
          for (const key of Object.keys(command.patch ?? {})) {
            if (
              semanticOnlySharedProperties.has(key) &&
              context.source !== "background"
            ) {
              throw new Error(
                "storage_mutation_auth_property_requires_semantic_command",
              );
            }
          }
        }
        const semanticOnlyBucketProperties =
          command.nestedObjKey === getConst.youtubePageState
            ? semanticOnlyYoutubePageProperties
            : command.nestedObjKey === getConst.extensionUiState
              ? semanticOnlyExtensionUiProperties
              : null;
        if (semanticOnlyBucketProperties && context.source !== "background") {
          for (const key of Object.keys(command.patch ?? {})) {
            if (semanticOnlyBucketProperties.has(key)) {
              throw new Error(
                "storage_mutation_blocking_property_requires_semantic_command",
              );
            }
          }
        }
        if (
          context.source === "content" &&
          command.nestedObjKey !== getConst.summarizeWindowState
        ) {
          throw new Error("storage_mutation_source_forbidden_nested_target");
        }
        if (
          context.source === "extension" &&
          command.nestedObjKey !== getConst.meta
        ) {
          throw new Error("storage_mutation_source_forbidden_nested_target");
        }
        if (context.source === "extension" || context.source === "content") {
          throw new Error("storage_mutation_operation_not_allowed");
        }
        return;
      }

      if (command.operation === contract.operations.set) {
        for (const key of Object.keys(command.payload ?? {})) {
          assertStorageRoot(key);
          if (backgroundOwnedRoots.has(key) && context.source !== "background") {
            throw new Error("storage_mutation_background_owned_root");
          }
          if (key === getConstNotSyncing.notSyncingState) {
            assertNoSemanticOnlyAuthProperties(command.payload[key], context);
          }
          if (
            context.source === "extension" &&
            !extensionSetRoots.has(key)
          ) {
            throw new Error("storage_mutation_forbidden_set_root");
          }
        }
        if (context.source === "content") {
          throw new Error("storage_mutation_operation_not_allowed");
        }
        if (context.source === "extension") {
          throw new Error("storage_mutation_operation_not_allowed");
        }
        return;
      }

      if (command.operation === contract.operations.remove) {
        if (context.source !== "background") {
          throw new Error("storage_mutation_operation_not_allowed");
        }
        const keys = Array.isArray(command.keys) ? command.keys : [command.keys];
        for (const key of keys) assertStorageRoot(key);
        return;
      }

      if (
        command.operation === contract.operations.clear &&
        context.source !== "background"
      ) {
        throw new Error("storage_mutation_operation_not_allowed");
      }

      if (
        command.operation === contract.operations.semantic &&
        !allowedSemanticCommands.has(command.command)
      ) {
        throw new Error("storage_mutation_unknown_semantic_command");
      }
      if (
        command.operation === contract.operations.semantic &&
        [
          contract.semanticCommands.blockingSetPasswordLock,
          contract.semanticCommands.blockingSetPasswordReset,
          contract.semanticCommands.blockingSetDisableLock,
        ].filter(Boolean).includes(command.command)
      ) {
        // Retired popup routes are not an authorization boundary. Their old
        // commands could clear/replace legacy protection or accept a caller's
        // reset deadline before migration. Only current guarded configuration
        // and the preserving legacy migration may change this protection.
        throw new Error("storage_mutation_legacy_protection_command_disabled");
      }
      if (
        command.operation === contract.operations.semantic &&
        [
          contract.semanticCommands.timerApplyTransition,
          contract.semanticCommands.environmentSessionStart,
          contract.semanticCommands.sessionLifecycleRecordActivity,
          contract.semanticCommands.sessionLifecycleEnd,
        ].includes(command.command)
      ) {
        // These v1 commands remain declared only for source compatibility.
        // Session Architecture v2 never permits them to mutate runtime.
        throw new Error("storage_mutation_legacy_session_command_disabled");
      }
      if (
        command.operation === contract.operations.semantic &&
        (command.command === contract.semanticCommands.factoryReset ||
          command.command === contract.semanticCommands.settingsImport ||
          command.command === contract.semanticCommands.settingsImportFree ||
          command.command === contract.semanticCommands.migrationApplyPlan ||
          command.command === contract.semanticCommands.initializeDefaults ||
          command.command === contract.semanticCommands.catalogReplace ||
          command.command === contract.semanticCommands.optionApplyFreeBundle ||
          command.command === contract.semanticCommands.environmentCreate ||
          command.command ===
            contract.semanticCommands.environmentUpdateMetadata ||
          command.command === contract.semanticCommands.environmentDelete ||
          command.command ===
            contract.semanticCommands.environmentOptimizationSetOpen ||
          command.command ===
            contract.semanticCommands.environmentScheduleCreate ||
          command.command ===
            contract.semanticCommands.environmentScheduleUpdate ||
          command.command ===
            contract.semanticCommands.environmentScheduleDelete ||
          command.command === contract.semanticCommands.lifecycleInitializeDate ||
          command.command ===
            contract.semanticCommands.lifecycleIncrementPopupOpened ||
          command.command === contract.semanticCommands.sharedSetOtherApps ||
          command.command === contract.semanticCommands.metaSetSettingsRelease ||
          command.command === contract.semanticCommands.metaSetSchemaVersion ||
          command.command ===
            contract.semanticCommands.settingsProtectionConfigure ||
          command.command ===
            contract.semanticCommands.settingsProtectionRecovery ||
          command.command ===
            contract.semanticCommands.settingsProtectionMigrateLegacy) &&
        context.source !== "extension"
      ) {
        throw new Error("storage_mutation_operation_not_allowed");
      }
      if (
        command.operation === contract.operations.semantic &&
        command.command === contract.semanticCommands.environmentSwitch &&
        context.source !== "extension" &&
        context.source !== "background"
      ) {
        throw new Error("storage_mutation_operation_not_allowed");
      }
      if (
        command.operation === contract.operations.semantic &&
        command.command ===
          contract.semanticCommands.environmentUpdateSessionDefaults &&
        context.source !== "extension" &&
        context.source !== "background"
      ) {
        throw new Error("storage_mutation_operation_not_allowed");
      }
      if (
        command.operation === contract.operations.semantic &&
        command.command === contract.semanticCommands.summarizePatchState &&
        context.source !== "content" &&
        context.source !== "extension"
      ) {
        throw new Error("storage_mutation_operation_not_allowed");
      }
    },
  };
}
