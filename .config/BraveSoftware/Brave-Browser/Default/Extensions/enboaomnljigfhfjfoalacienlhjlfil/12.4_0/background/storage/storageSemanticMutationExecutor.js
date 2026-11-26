import { isolateLegacyProtection } from '../../shared/settingsProtection/legacyProtectionTransfer.js';
/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { validateSettingsBackupValues } from "../../shared/storage/settingsBackup.js";
import { getConst, getConstNotSyncing } from "../../shared/constants/storageKeys.js";
import { createCloudSyncMeta } from "../sync/cloudSyncConstants.js";
import { ACTION_SURFACE_MODES } from "../../shared/ui/actionSurface.js";
import {
  entryConfirmationDataEnum,
  extensionEntryConfirmationDataEnum,
  sessionDurationDataEnum,
  sessionDurationSessionVariantsEnum,
} from "../../shared/constants/enums.js";
import {
  assertValidScheduleConfiguration,
  normalizeScheduleGroups,
} from "../../shared/schedule/scheduleValidation.js";
import {
  SETTINGS_PROTECTION_DURATIONS,
  SETTINGS_PROTECTION_METHODS,
  SETTINGS_PROTECTION_MIN_CREDENTIAL_LENGTH,
  SETTINGS_PROTECTION_SCOPES,
  normalizeSettingsProtectionConfig,
  legacyRecoveryDelayMs,
} from "../../shared/settingsProtection/settingsProtectionContract.js";
import { createSettingsProtectionVerifier } from "../../shared/settingsProtection/settingsProtectionCrypto.js";
import { createRecoveryTrustedTime } from "../settingsProtection/recoveryTrustedTime.js";
import { transitionRecovery } from "../settingsProtection/recoveryState.js";
import {
  createEmptyEnvironmentSettings,
  createEnvironmentRecord,
  createEnvironmentIdToken,
  generateEnvironmentId,
  normalizeEnvironmentMetadata,
  updateActiveEnvironmentSettings,
  replaceActiveEnvironmentSettings,
} from "../../shared/environments/environmentModel.js";
import {
  ENVIRONMENT_OPEN_MODES,
  createEnvironmentScheduleRuleId,
  findEnvironmentScheduleConflict,
  getEnvironmentScheduleValidationError,
  normalizeEnvironmentAutomationRuntime,
  normalizeEnvironmentOptimizationSettings,
  normalizeEnvironmentScheduleRule,
} from "../../shared/environments/environmentOptimizationModel.js";
import {
  ENVIRONMENT_ACTIVATION_SOURCES,
  activateEnvironmentInRepository,
} from "../environments/environmentActivation.js";
import { validateHideAllAdsFreeBundle } from "../../shared/plus/plusAccessPolicy.js";
import { storageEntityKeysList } from "../../shared/constants/stateBuckets.js";
import {
  ENVIRONMENT_SESSION_SOURCE,
  normalizeEnvironmentSessionDefaults,
  normalizeSessionStartValues,
} from "../../shared/sessions/environmentSessionModel.js";

function objectAt(store, key) {
  const value = store[key];
  return value && typeof value === "object" && !Array.isArray(value)
    ? value
    : {};
}

function assertString(value, errorCode) {
  if (typeof value !== "string") throw new Error(errorCode);
}

function assertFiniteNumber(value, errorCode) {
  if (!Number.isFinite(value)) throw new Error(errorCode);
}

function clearVerificationState(local) {
  return {
    ...local,
    [getConstNotSyncing.temporary_username]: "",
    [getConstNotSyncing.temporary_password]: "",
    [getConstNotSyncing.temporary_uuid]: "",
    [getConstNotSyncing.verificationChallengeId]: "",
    [getConstNotSyncing.verificationExpiresAt]: 0,
    [getConstNotSyncing.isShowVerificationScreen]: false,
    [getConstNotSyncing.emailVerificationType]: "",
  };
}

const TIMER_LOCAL_KEYS = new Set([
  getConstNotSyncing.extensionIsEnabledData,
  getConstNotSyncing.extensionBlockTime,
  getConstNotSyncing.extensionBlockLastedTime,
  getConstNotSyncing.extensionBlockDeadline,
  getConstNotSyncing.extensionEnableTime,
  getConstNotSyncing.extensionEnableLastedTime,
  getConstNotSyncing.extensionEnableDeadline,
  getConstNotSyncing.entryConfiramationSessionLastedTime,
  getConstNotSyncing.entryConfirmationSessionStartedTime,
  getConstNotSyncing.sessionDurationLastedTime,
  getConstNotSyncing.breakSessionLastedTime,
  getConstNotSyncing.activeSessionStartedTime,
  getConstNotSyncing.breakSessionStartedTime,
  getConstNotSyncing.sessionLifecycleDurationDeadline,
  getConstNotSyncing.sessionLifecycleTimeoutDeadline,
  getConstNotSyncing.sessionLifecycleLastActivityAt,
]);

const TIMER_PAGE_KEYS = new Set([
  getConst.entryConfirmationData,
  getConst.sessionDurationData,
]);
const ENTRY_CONFIRMATION_SETTING_KEYS = new Set(
  Object.values(entryConfirmationDataEnum),
);
const SESSION_DURATION_SETTING_KEYS = new Set(
  Object.values(sessionDurationDataEnum),
);
const CONTENT_FILTER_RULE_KEYS = new Set([
  getConst.filterVideosRulesData,
  getConst.filterChannelsRulesData,
  getConst.filterCommentsRulesData,
  getConst.filterPostsRulesData,
]);
const LOCAL_PREFERENCE_KEYS = new Set([
  getConstNotSyncing.popupMenuSection,
  getConstNotSyncing.popupHomeMode,
  getConstNotSyncing.extensionOpenMode,
  getConstNotSyncing.isGetUnlimitedProPlanNonAuth,
  getConstNotSyncing.leaveReviewVisited,
  getConstNotSyncing.askAgainDate,
  getConstNotSyncing.reviewPromptDismissCount,
  getConstNotSyncing.lastSyncingDateData,
  getConstNotSyncing.isCloudSyncingData,
  getConstNotSyncing.extensionThemeData,
  getConstNotSyncing.extensionLanguage,
]);
const UI_PREFERENCE_KEYS = new Set([getConst.optimizeSectionsExpand]);
const SUMMARIZE_STATE_KEYS = new Set([
  getConst.isShowSummarizeWindow,
  getConst.isGenerateAutomatically,
  getConst.pickedTab,
  getConst.transcriptTranslateLanguage,
]);
const SETTINGS_IMPORT_ROOTS = new Set([
  getConst.optionsState,
  getConst.system,
  getConstNotSyncing.notSyncingState,
]);
const SETTINGS_IMPORT_PRESERVED_LOCAL_KEYS = new Set([
  getConstNotSyncing.settingsProtectionConfig,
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
]);
const SETTINGS_IMPORT_PRESERVED_SHARED_KEYS = new Set([
  getConst.userUniqueIdentifier,
]);
const MIGRATION_WRITE_ROOTS = new Set([
  getConst.optionsState,
  getConst.system,
  getConstNotSyncing.notSyncingState,
]);

function assertAllowedPatch(patch, allowedKeys, errorCode) {
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) {
    throw new Error(errorCode);
  }
  for (const key of Object.keys(patch)) {
    if (
      key === "__proto__" ||
      key === "constructor" ||
      key === "prototype" ||
      !allowedKeys.has(key)
    ) {
      throw new Error(errorCode);
    }
  }
}

function assertTimestamp(value) {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error("storage_mutation_invalid_timer_timestamp");
  }
}

function preserveOwnedProperties(current, imported, keys) {
  const next = { ...imported };
  for (const key of keys) {
    if (Object.hasOwn(current, key)) {
      next[key] = current[key];
    } else {
      delete next[key];
    }
  }
  return next;
}

function throwEnvironmentScheduleError(code, details = {}) {
  const error = new Error(code);
  error.publicDetails = details;
  throw error;
}

export function createStorageSemanticMutationExecutor({
  contract,
  now = () => Date.now(),
  environmentIdFactory = createEnvironmentIdToken,
  readRecoveryTime = createRecoveryTrustedTime(),
  recoveryIdFactory = () => [...globalThis.crypto.getRandomValues(new Uint8Array(32))]
    .map(value => value.toString(16).padStart(2, "0")).join(""),
}) {
  return {
    async apply(command, repository, context = {}) {
      const type = command.command;
      const payload = command.payload ?? {};

      if (type === contract.semanticCommands.authClearSession) {
        const store = await repository.get([
          getConstNotSyncing.notSyncingState,
          getConst.system,
        ]);
        const local = objectAt(store, getConstNotSyncing.notSyncingState);
        const system = objectAt(store, getConst.system);
        const shared = objectAt(system, getConst.sharedState);
        await repository.set({
          [getConstNotSyncing.notSyncingState]: clearVerificationState({
            ...local,
            [getConstNotSyncing.isUserPro]: false,
            [getConstNotSyncing.isCloudSyncingData]: false,
            [getConstNotSyncing.pro_usernameData]: "",
            [getConstNotSyncing.pro_passwordData]: "",
          }),
          [getConst.system]: {
            ...system,
            [getConst.sharedState]: {
              ...shared,
              [getConst.userUniqueIdentifier]: "",
            },
          },
        });
        return;
      }

      if (type === contract.semanticCommands.authSetTokenIdentity) {
        assertString(payload.email, "storage_mutation_invalid_email");
        assertString(payload.uuid, "storage_mutation_invalid_uuid");
        if (typeof payload.isUserPro !== "boolean") {
          throw new Error("storage_mutation_invalid_pro_status");
        }
        const store = await repository.get([
          getConstNotSyncing.notSyncingState,
          getConst.system,
        ]);
        const local = objectAt(store, getConstNotSyncing.notSyncingState);
        const system = objectAt(store, getConst.system);
        const shared = objectAt(system, getConst.sharedState);
        await repository.set({
          [getConstNotSyncing.notSyncingState]: clearVerificationState({
            ...local,
            [getConstNotSyncing.isUserPro]: payload.isUserPro,
            [getConstNotSyncing.pro_usernameData]: payload.email,
            [getConstNotSyncing.pro_passwordData]: "",
          }),
          [getConst.system]: {
            ...system,
            [getConst.sharedState]: {
              ...shared,
              [getConst.userUniqueIdentifier]: payload.uuid,
            },
          },
        });
        return;
      }

      if (type === contract.semanticCommands.authSetVerificationState) {
        assertString(payload.email, "storage_mutation_invalid_email");
        assertString(
          payload.challengeId,
          "storage_mutation_invalid_verification_challenge",
        );
        assertFiniteNumber(
          payload.expiresAt,
          "storage_mutation_invalid_verification_expiry",
        );
        assertString(payload.type, "storage_mutation_invalid_verification_type");
        const current = await repository.get(
          getConstNotSyncing.notSyncingState,
        );
        const local = objectAt(current, getConstNotSyncing.notSyncingState);
        await repository.set({
          [getConstNotSyncing.notSyncingState]: {
            ...local,
            [getConstNotSyncing.temporary_username]: payload.email,
            [getConstNotSyncing.temporary_password]: "",
            [getConstNotSyncing.temporary_uuid]: "",
            [getConstNotSyncing.verificationChallengeId]: payload.challengeId,
            [getConstNotSyncing.verificationExpiresAt]: payload.expiresAt,
            [getConstNotSyncing.isShowVerificationScreen]:
              payload.isVisible !== false,
            [getConstNotSyncing.emailVerificationType]: payload.type,
          },
        });
        return;
      }

      if (type === contract.semanticCommands.authClearVerificationState) {
        const current = await repository.get(
          getConstNotSyncing.notSyncingState,
        );
        const local = objectAt(current, getConstNotSyncing.notSyncingState);
        await repository.set({
          [getConstNotSyncing.notSyncingState]: clearVerificationState(local),
        });
        return;
      }

      if (type === contract.semanticCommands.authSetProStatus) {
        if (typeof payload.isUserPro !== "boolean") {
          throw new Error("storage_mutation_invalid_pro_status");
        }
        const current = await repository.get(
          getConstNotSyncing.notSyncingState,
        );
        const local = objectAt(current, getConstNotSyncing.notSyncingState);
        await repository.set({
          [getConstNotSyncing.notSyncingState]: {
            ...local,
            [getConstNotSyncing.isUserPro]: payload.isUserPro,
          },
        });
        return;
      }

      if (type === contract.semanticCommands.authSetUserName) {
        assertString(payload.email, "storage_mutation_invalid_email");
        const current = await repository.get(
          getConstNotSyncing.notSyncingState,
        );
        const local = objectAt(current, getConstNotSyncing.notSyncingState);
        await repository.set({
          [getConstNotSyncing.notSyncingState]: {
            ...local,
            [getConstNotSyncing.pro_usernameData]: payload.email,
          },
        });
        return;
      }

      if (type === contract.semanticCommands.authSetUuid) {
        assertString(payload.uuid, "storage_mutation_invalid_uuid");
        const current = await repository.get(getConst.system);
        const system = objectAt(current, getConst.system);
        const shared = objectAt(system, getConst.sharedState);
        await repository.set({
          [getConst.system]: {
            ...system,
            [getConst.sharedState]: {
              ...shared,
              [getConst.userUniqueIdentifier]: payload.uuid,
            },
          },
        });
        return;
      }

      if (type === contract.semanticCommands.optionSetValue) {
        assertString(payload.id, "storage_mutation_invalid_option_id");
        const current = await repository.get([
          getConst.optionsState,
          getConst.environmentState,
          getConst.cloudSyncMeta,
        ]);
        const options = objectAt(current, getConst.optionsState);
        const environmentState = current[getConst.environmentState];
        const nextEnvironmentState = updateActiveEnvironmentSettings(
          environmentState,
          { [payload.id]: payload.value },
          now(),
        );
        const writes = {
          [getConst.optionsState]: {
            ...options,
            [payload.id]: payload.value,
          },
        };
        const syncMeta = createCloudSyncMeta(current[getConst.cloudSyncMeta]);
        if (!syncMeta.userUuid && !Object.is(options[payload.id], payload.value)) {
          // An explicit local edit before first sync must not be replaced by a
          // nonempty cloud without the owner's recovery choice.
          writes[getConst.cloudSyncMeta] = createCloudSyncMeta({
            ...syncMeta,
            pendingOperation: "push",
          });
        }
        if (nextEnvironmentState !== environmentState) {
          writes[getConst.environmentState] = nextEnvironmentState;
        }
        await repository.set(writes);
        return;
      }

      if (
        type === contract.semanticCommands.optionApplyValues ||
        type === contract.semanticCommands.optionApplyFreeBundle
      ) {
        let values = type === contract.semanticCommands.optionApplyFreeBundle
          ? validateHideAllAdsFreeBundle(payload)
          : payload.values;
        if (!values || typeof values !== "object" || Array.isArray(values)) {
          throw new Error("storage_mutation_invalid_option_values");
        }
        assertAllowedPatch(
          values,
          new Set(Object.keys(values)),
          "storage_mutation_invalid_option_values",
        );
        if (Object.keys(values).length === 0) {
          throw new Error("storage_mutation_empty_option_values");
        }
        const current = await repository.get([
          getConst.optionsState,
          getConst.environmentState,
          getConst.cloudSyncMeta,
        ]);
        const options = objectAt(current, getConst.optionsState);
        if (type === contract.semanticCommands.optionApplyValues && payload.onlyMissing === true) {
          // Catalog bootstrap can finish after a user changes a visible option.
          // Decide which defaults are still missing inside the transaction.
          values = Object.fromEntries(Object.entries(values)
            .filter(([id]) => !Object.hasOwn(options, id)));
          if (Object.keys(values).length === 0) return;
        }
        const environmentState = current[getConst.environmentState];
        const nextEnvironmentState = updateActiveEnvironmentSettings(
          environmentState,
          values,
          now(),
        );
        const writes = {
          [getConst.optionsState]: { ...options, ...values },
        };
        const syncMeta = createCloudSyncMeta(current[getConst.cloudSyncMeta]);
        if (payload.onlyMissing !== true && !syncMeta.userUuid &&
            Object.entries(values).some(([id, value]) => !Object.is(options[id], value))) {
          // Managed controls and free bundles use a batch command. Preserve
          // their explicit local choice before the first cloud connection too.
          writes[getConst.cloudSyncMeta] = createCloudSyncMeta({
            ...syncMeta,
            pendingOperation: "push",
          });
        }
        if (nextEnvironmentState !== environmentState) {
          writes[getConst.environmentState] = nextEnvironmentState;
        }
        await repository.set(writes);
        return;
      }

      if (type === contract.semanticCommands.optionReplaceValues) {
        const values = payload.values;
        if (!values || typeof values !== "object" || Array.isArray(values)) {
          throw new Error("storage_mutation_invalid_option_values");
        }
        const current = await repository.get(getConst.environmentState);
        const environmentState = current[getConst.environmentState];
        const nextEnvironmentState = replaceActiveEnvironmentSettings(
          environmentState,
          values,
          now(),
        );
        const writes = { [getConst.optionsState]: { ...values } };
        if (nextEnvironmentState !== environmentState) {
          writes[getConst.environmentState] = nextEnvironmentState;
        }
        await repository.set(writes);
        return;
      }

      if (type === contract.semanticCommands.environmentSwitch) {
        assertString(payload.id, "storage_mutation_invalid_environment_id");
        const isBackground = context.source === "background";
        await activateEnvironmentInRepository({
          repository,
          environmentId: payload.id,
          source: isBackground
            ? payload.source ?? ENVIRONMENT_ACTIVATION_SOURCES.manual
            : ENVIRONMENT_ACTIVATION_SOURCES.manual,
          ruleId: isBackground ? payload.ruleId ?? null : null,
          runtimePatch: isBackground ? payload.runtimePatch ?? null : null,
          now: now(),
        });
        return;
      }

      if (type === contract.semanticCommands.environmentSessionStart) {
        assertString(payload.id, "storage_mutation_invalid_environment_id");
        const sessionValues = normalizeSessionStartValues(payload);
        if (!sessionValues) {
          throw new Error("environment_session_values_invalid");
        }
        const startedAt = payload.startedAt ?? now();
        assertTimestamp(startedAt);
        const current = await repository.get([
          getConst.optionsState,
          getConst.environmentState,
          getConst.environmentAutomationRuntime,
          getConst.system,
          getConstNotSyncing.notSyncingState,
        ]);
        const environmentState = current[getConst.environmentState];
        if (!environmentState || !Array.isArray(environmentState.environments)) {
          throw new Error("environment_state_unavailable");
        }
        const environment = environmentState.environments.find(
          (candidate) => candidate.id === payload.id,
        );
        if (!environment) throw new Error("environment_not_found");
        const settings = objectAt(environment, "settings");
        if (Object.keys(settings).length === 0) {
          throw new Error("environment_settings_unavailable");
        }

        const system = objectAt(current, getConst.system);
        const page = objectAt(system, getConst.youtubePageState);
        const sessionData = objectAt(page, getConst.sessionDurationData);
        const entryData = objectAt(page, getConst.entryConfirmationData);
        const local = objectAt(
          current,
          getConstNotSyncing.notSyncingState,
        );
        const activeDuration = sessionValues.durationInfinite
          ? 0
          : sessionValues.durationMinutes;
        const durationDeadline = sessionValues.durationInfinite
          ? 0
          : startedAt + sessionValues.durationMinutes * 60 * 1000;
        const timeoutDeadline =
          startedAt + sessionValues.timeoutMinutes * 60 * 1000;
        const automationRuntime = normalizeEnvironmentAutomationRuntime(
          current[getConst.environmentAutomationRuntime],
        );
        const runtimePatch =
          payload.runtimePatch && typeof payload.runtimePatch === "object"
            ? payload.runtimePatch
            : {};
        const nextAutomationRuntime = normalizeEnvironmentAutomationRuntime({
          ...automationRuntime,
          ...runtimePatch,
        });

        await repository.set({
          [getConst.optionsState]: {
            ...objectAt(current, getConst.optionsState),
            ...settings,
          },
          [getConst.environmentState]: {
            ...environmentState,
            activeEnvironmentId: environment.id,
          },
          [getConst.environmentAutomationRuntime]: {
            ...nextAutomationRuntime,
            manualOverrideEnvironmentId: null,
            manualOverrideCreatedAt: null,
            manualOverrideScheduleRuleId: null,
          },
          [getConst.system]: {
            ...system,
            [getConst.youtubePageState]: {
              ...page,
              [getConst.sessionDurationData]: {
                ...sessionData,
                [sessionDurationDataEnum.activeSessionDuration]:
                  activeDuration,
                [sessionDurationDataEnum.activeSessionTimeout]:
                  sessionValues.timeoutMinutes,
                [sessionDurationDataEnum.sessionLifecycleActive]: true,
                [sessionDurationDataEnum.sessionLifecycleSource]:
                  ENVIRONMENT_SESSION_SOURCE,
                [sessionDurationDataEnum.sessionDurationType]:
                  sessionDurationSessionVariantsEnum.active,
              },
              [getConst.entryConfirmationData]: {
                ...entryData,
                [entryConfirmationDataEnum.sessionActive]: true,
              },
            },
          },
          [getConstNotSyncing.notSyncingState]: {
            ...local,
            [getConstNotSyncing.sessionDurationLastedTime]: 0,
            [getConstNotSyncing.activeSessionStartedTime]: startedAt,
            [getConstNotSyncing.breakSessionLastedTime]: 0,
            [getConstNotSyncing.breakSessionStartedTime]: null,
            [getConstNotSyncing.entryConfiramationSessionLastedTime]: 0,
            [getConstNotSyncing.entryConfirmationSessionStartedTime]:
              startedAt,
            [getConstNotSyncing.sessionLifecycleDurationDeadline]:
              durationDeadline,
            [getConstNotSyncing.sessionLifecycleTimeoutDeadline]:
              timeoutDeadline,
            [getConstNotSyncing.sessionLifecycleLastActivityAt]: startedAt,
          },
        });
        return;
      }

      if (type === contract.semanticCommands.environmentOptimizationSetOpen) {
        if (!Object.values(ENVIRONMENT_OPEN_MODES).includes(payload.mode)) {
          throw new Error("environment_open_mode_invalid");
        }
        const current = await repository.get([
          getConst.environmentState,
          getConst.environmentOptimizationSettings,
        ]);
        const environmentState = current[getConst.environmentState];
        if (!environmentState || !Array.isArray(environmentState.environments)) {
          throw new Error("environment_state_unavailable");
        }
        const environmentIds = new Set(
          environmentState.environments.map((environment) => environment.id),
        );
        if (
          payload.mode === ENVIRONMENT_OPEN_MODES.environment &&
          !environmentIds.has(payload.environmentId)
        ) {
          throw new Error("environment_open_environment_missing");
        }
        const settings = normalizeEnvironmentOptimizationSettings({
          settings: current[getConst.environmentOptimizationSettings],
          environmentIds,
          now: now(),
        });
        await repository.set({
          [getConst.environmentOptimizationSettings]: {
            ...settings,
            onYouTubeOpen:
              payload.mode === ENVIRONMENT_OPEN_MODES.environment
                ? {
                    mode: payload.mode,
                    environmentId: payload.environmentId,
                  }
                : { mode: payload.mode },
          },
        });
        return;
      }

      if (
        type === contract.semanticCommands.environmentScheduleCreate ||
        type === contract.semanticCommands.environmentScheduleUpdate ||
        type === contract.semanticCommands.environmentScheduleDelete
      ) {
        const current = await repository.get([
          getConst.environmentState,
          getConst.environmentOptimizationSettings,
        ]);
        const environmentState = current[getConst.environmentState];
        if (!environmentState || !Array.isArray(environmentState.environments)) {
          throw new Error("environment_state_unavailable");
        }
        const environmentIds = new Set(
          environmentState.environments.map((environment) => environment.id),
        );
        const timestamp = now();
        const settings = normalizeEnvironmentOptimizationSettings({
          settings: current[getConst.environmentOptimizationSettings],
          environmentIds,
          now: timestamp,
        });

        if (type === contract.semanticCommands.environmentScheduleDelete) {
          assertString(payload.id, "environment_schedule_id_invalid");
          const scheduleRules = settings.scheduleRules.filter(
            (rule) => rule.id !== payload.id,
          );
          if (scheduleRules.length === settings.scheduleRules.length) {
            throw new Error("environment_schedule_not_found");
          }
          await repository.set({
            [getConst.environmentOptimizationSettings]: {
              ...settings,
              scheduleRules,
            },
          });
          return;
        }

        const existing =
          type === contract.semanticCommands.environmentScheduleUpdate
            ? settings.scheduleRules.find((rule) => rule.id === payload.id)
            : null;
        if (
          type === contract.semanticCommands.environmentScheduleUpdate &&
          !existing
        ) {
          throw new Error("environment_schedule_not_found");
        }
        const id = existing?.id ?? createEnvironmentScheduleRuleId(
          environmentIdFactory,
          settings.scheduleRules,
        );
        const candidate = {
          ...(existing ?? {}),
          ...payload,
          id,
          createdAt: existing?.createdAt ?? timestamp,
          updatedAt: timestamp,
          enabled: existing?.enabled ?? true,
        };
        const validationError = getEnvironmentScheduleValidationError(
          candidate,
          { environmentIds },
        );
        if (validationError) throwEnvironmentScheduleError(validationError);
        const normalized = normalizeEnvironmentScheduleRule(candidate, {
          now: timestamp,
        });
        const conflict = findEnvironmentScheduleConflict(
          normalized,
          settings.scheduleRules,
        );
        if (conflict) {
          throwEnvironmentScheduleError("environment_schedule_conflict", {
            conflictRuleId: conflict.rule.id,
            conflictEnvironmentId: conflict.rule.environmentId,
            conflictDay: conflict.day,
          });
        }
        const scheduleRules = existing
          ? settings.scheduleRules.map((rule) =>
              rule.id === existing.id ? normalized : rule)
          : [...settings.scheduleRules, normalized];
        await repository.set({
          [getConst.environmentOptimizationSettings]: {
            ...settings,
            scheduleRules,
          },
        });
        return;
      }

      if (type === contract.semanticCommands.environmentCreate) {
        assertString(payload.name, "storage_mutation_invalid_environment_name");
        if (
          payload.sourceEnvironmentId !== null &&
          payload.sourceEnvironmentId !== undefined &&
          typeof payload.sourceEnvironmentId !== "string"
        ) {
          throw new Error("storage_mutation_invalid_environment_source");
        }
        const current = await repository.get([
          getConst.optionsState,
          getConst.environmentState,
          getConst.environmentAutomationRuntime,
        ]);
        const environmentState = current[getConst.environmentState];
        if (!environmentState || !Array.isArray(environmentState.environments)) {
          throw new Error("environment_state_unavailable");
        }
        const activeEnvironment = environmentState.environments.find(
          (candidate) => candidate.id === environmentState.activeEnvironmentId,
        );
        const sourceEnvironment = payload.sourceEnvironmentId
          ? environmentState.environments.find(
              (candidate) => candidate.id === payload.sourceEnvironmentId,
            )
          : null;
        if (payload.sourceEnvironmentId && !sourceEnvironment) {
          throw new Error("environment_source_not_found");
        }
        const currentOptions = objectAt(current, getConst.optionsState);
        const settings = sourceEnvironment
          ? structuredClone(sourceEnvironment.settings)
          : createEmptyEnvironmentSettings(activeEnvironment?.settings);
        const id = generateEnvironmentId(
          environmentIdFactory,
          environmentState.environments,
        );
        const environment = createEnvironmentRecord({
          id,
          name: payload.name,
          settings,
          retiredSettings: sourceEnvironment?.retiredSettings,
          sessionDefaults: sourceEnvironment?.sessionDefaults,
          now: now(),
        });
        const writes = {
          [getConst.optionsState]: { ...currentOptions, ...settings },
          [getConst.environmentState]: {
            ...environmentState,
            activeEnvironmentId: id,
            environments: [...environmentState.environments, environment],
          },
        };
        const automationRuntime = normalizeEnvironmentAutomationRuntime(
          current[getConst.environmentAutomationRuntime],
        );
        if (automationRuntime.activeScheduleRuleId) {
          writes[getConst.environmentAutomationRuntime] = {
            ...automationRuntime,
            manualOverrideEnvironmentId: id,
            manualOverrideCreatedAt: now(),
            manualOverrideScheduleRuleId:
              automationRuntime.activeScheduleRuleId,
          };
        }
        await repository.set(writes);
        return;
      }

      if (type === contract.semanticCommands.environmentUpdateMetadata) {
        assertString(payload.id, "storage_mutation_invalid_environment_id");
        assertString(payload.name, "storage_mutation_invalid_environment_name");
        const current = await repository.get(getConst.environmentState);
        const environmentState = current[getConst.environmentState];
        if (!environmentState || !Array.isArray(environmentState.environments)) {
          throw new Error("environment_state_unavailable");
        }
        let found = false;
        const metadata = normalizeEnvironmentMetadata(payload);
        const environments = environmentState.environments.map((environment) => {
          if (environment.id !== payload.id) return environment;
          found = true;
          return { ...environment, ...metadata, updatedAt: now() };
        });
        if (!found) throw new Error("environment_not_found");
        await repository.set({
          [getConst.environmentState]: { ...environmentState, environments },
        });
        return;
      }

      if (
        type === contract.semanticCommands.environmentUpdateSessionDefaults
      ) {
        assertString(payload.id, "storage_mutation_invalid_environment_id");
        const clearDefaults = payload.sessionDefaults === null;
        const sessionDefaults = clearDefaults
          ? undefined
          : normalizeEnvironmentSessionDefaults(payload.sessionDefaults);
        if (!clearDefaults && !sessionDefaults) {
          throw new Error("environment_session_defaults_invalid");
        }
        const current = await repository.get(getConst.environmentState);
        const environmentState = current[getConst.environmentState];
        if (!environmentState || !Array.isArray(environmentState.environments)) {
          throw new Error("environment_state_unavailable");
        }
        let found = false;
        const environments = environmentState.environments.map((environment) => {
          if (environment.id !== payload.id) return environment;
          found = true;
          const next = { ...environment, updatedAt: now() };
          if (sessionDefaults) next.sessionDefaults = sessionDefaults;
          else delete next.sessionDefaults;
          return next;
        });
        if (!found) throw new Error("environment_not_found");
        await repository.set({
          [getConst.environmentState]: { ...environmentState, environments },
        });
        return;
      }

      if (type === contract.semanticCommands.environmentDelete) {
        assertString(payload.id, "storage_mutation_invalid_environment_id");
        const current = await repository.get([
          getConst.optionsState,
          getConst.environmentState,
          getConst.environmentOptimizationSettings,
        ]);
        const environmentState = current[getConst.environmentState];
        if (!environmentState || !Array.isArray(environmentState.environments)) {
          throw new Error("environment_state_unavailable");
        }
        if (environmentState.environments.length <= 1) {
          throw new Error("environment_last_delete_forbidden");
        }
        const deletedIndex = environmentState.environments.findIndex(
          (environment) => environment.id === payload.id,
        );
        if (deletedIndex < 0) throw new Error("environment_not_found");
        const environments = environmentState.environments.filter(
          (environment) => environment.id !== payload.id,
        );
        const deletingActive = environmentState.activeEnvironmentId === payload.id;
        const replacement = deletingActive
          ? environments[Math.min(deletedIndex, environments.length - 1)]
          : null;
        const writes = {
          [getConst.environmentState]: {
            ...environmentState,
            activeEnvironmentId:
              replacement?.id ?? environmentState.activeEnvironmentId,
            environments,
          },
        };
        if (replacement) {
          writes[getConst.optionsState] = {
            ...objectAt(current, getConst.optionsState),
            ...replacement.settings,
          };
        }
        const nextOptimizationSettings =
          normalizeEnvironmentOptimizationSettings({
            settings: current[getConst.environmentOptimizationSettings],
            environmentIds: new Set(
              environments.map((environment) => environment.id),
            ),
            now: now(),
          });
        if (
          JSON.stringify(nextOptimizationSettings) !==
          JSON.stringify(current[getConst.environmentOptimizationSettings])
        ) {
          writes[getConst.environmentOptimizationSettings] =
            nextOptimizationSettings;
        }
        await repository.set(writes);
        return;
      }

      if (
        type === contract.semanticCommands.settingsImport ||
        type === contract.semanticCommands.settingsImportFree
      ) {
        const values = payload.values;
        if (!values || typeof values !== "object" || Array.isArray(values)) {
          throw new Error("storage_mutation_invalid_import_values");
        }
        assertAllowedPatch(
          values,
          SETTINGS_IMPORT_ROOTS,
          "storage_mutation_invalid_import_values",
        );
        if (Object.keys(values).length === 0) {
          throw new Error("storage_mutation_empty_import");
        }
        for (const root of Object.values(values)) {
          assertAllowedPatch(root, new Set(Object.keys(root ?? {})), "storage_mutation_invalid_import_values");
        }
        validateSettingsBackupValues(values);
        const current = await repository.get([
          getConst.environmentState,
          getConst.system,
          getConstNotSyncing.notSyncingState,
        ]);
        const writes = { ...values };
        if (Object.hasOwn(values, getConstNotSyncing.notSyncingState)) {
          writes[getConstNotSyncing.notSyncingState] =
            preserveOwnedProperties(
              objectAt(current, getConstNotSyncing.notSyncingState),
              objectAt(values, getConstNotSyncing.notSyncingState),
              SETTINGS_IMPORT_PRESERVED_LOCAL_KEYS,
            );
        }
        if (Object.hasOwn(values, getConst.system)) {
          const currentSystem = objectAt(current, getConst.system);
          const importedSystem = objectAt(values, getConst.system);
          const currentShared = objectAt(currentSystem, getConst.sharedState);
          const importedShared = objectAt(importedSystem, getConst.sharedState);
          writes[getConst.system] = {
            ...importedSystem,
            [getConst.sharedState]: preserveOwnedProperties(
              currentShared,
              importedShared,
              SETTINGS_IMPORT_PRESERVED_SHARED_KEYS,
            ),
          };
          writes[getConst.system] = isolateLegacyProtection(writes[getConst.system], currentSystem);
        }
        if (Object.hasOwn(values, getConst.optionsState)) {
          const environmentState = current[getConst.environmentState];
          const nextEnvironmentState = replaceActiveEnvironmentSettings(
            environmentState,
            values[getConst.optionsState],
            now(),
          );
          if (nextEnvironmentState !== environmentState) {
            writes[getConst.environmentState] = nextEnvironmentState;
          }
        }
        await repository.set(writes);
        return;
      }

      if (type === contract.semanticCommands.migrationApplyPlan) {
        const writes = payload.writes;
        const removeKeys = payload.removeKeys;
        if (!writes || typeof writes !== "object" || Array.isArray(writes)) {
          throw new Error("storage_mutation_invalid_migration_plan");
        }
        assertAllowedPatch(
          writes,
          MIGRATION_WRITE_ROOTS,
          "storage_mutation_invalid_migration_plan",
        );
        if (!Array.isArray(removeKeys)) {
          throw new Error("storage_mutation_invalid_migration_plan");
        }
        for (const key of removeKeys) {
          if (
            typeof key !== "string" ||
            !/^untrap_[A-Za-z0-9_]+$/.test(key) ||
            storageEntityKeysList.includes(key)
          ) {
            throw new Error("storage_mutation_invalid_migration_plan");
          }
        }
        const current = await repository.get([
          getConst.system,
          getConstNotSyncing.notSyncingState,
        ]);
        const protectedWrites = { ...writes };
        if (Object.hasOwn(writes, getConstNotSyncing.notSyncingState)) {
          protectedWrites[getConstNotSyncing.notSyncingState] =
            preserveOwnedProperties(
              objectAt(current, getConstNotSyncing.notSyncingState),
              objectAt(writes, getConstNotSyncing.notSyncingState),
              SETTINGS_IMPORT_PRESERVED_LOCAL_KEYS,
            );
        }
        if (Object.hasOwn(writes, getConst.system)) {
          const currentSystem = objectAt(current, getConst.system);
          const migratedSystem = objectAt(writes, getConst.system);
          protectedWrites[getConst.system] = {
            ...migratedSystem,
            [getConst.sharedState]: preserveOwnedProperties(
              objectAt(currentSystem, getConst.sharedState),
              objectAt(migratedSystem, getConst.sharedState),
              SETTINGS_IMPORT_PRESERVED_SHARED_KEYS,
            ),
          };
        }
        if (Object.keys(protectedWrites).length > 0) {
          await repository.set(protectedWrites);
        }
        if (removeKeys.length > 0) await repository.remove(removeKeys);
        return;
      }

      if (type === contract.semanticCommands.initializeDefaults) {
        const runtimeSnapshot = payload.runtimeSnapshot;
        const optionValues = payload.optionValues;
        if (
          !runtimeSnapshot ||
          typeof runtimeSnapshot !== "object" ||
          Array.isArray(runtimeSnapshot) ||
          !optionValues ||
          typeof optionValues !== "object" ||
          Array.isArray(optionValues)
        ) {
          throw new Error("storage_mutation_invalid_defaults");
        }
        const current = await repository.get([
          getConst.runtimeSnapshot,
          getConst.optionsState,
        ]);
        // A missing derived snapshot does not mean this is a fresh install.
        // Preserve even an empty saved options map; the caller rebuilds the
        // authoritative snapshot from those options after this seed command.
        if (
          current[getConst.runtimeSnapshot] ||
          Object.hasOwn(current, getConst.optionsState)
        ) return;
        await repository.set({
          [getConst.runtimeSnapshot]: runtimeSnapshot,
          [getConst.optionsState]: optionValues,
        });
        return;
      }

      if (type === contract.semanticCommands.catalogReplace) {
        if (!Array.isArray(payload.desktop) || !Array.isArray(payload.mobile)) {
          throw new Error("storage_mutation_invalid_catalog");
        }
        await repository.set({
          [getConst.remoteOptionsData]: {
            desktop: payload.desktop,
            mobile: payload.mobile,
          },
        });
        return;
      }

      if (type === contract.semanticCommands.lifecycleInitializeDate) {
        assertString(payload.date, "storage_mutation_invalid_init_date");
        const current = await repository.get(
          getConstNotSyncing.notSyncingState,
        );
        const local = objectAt(current, getConstNotSyncing.notSyncingState);
        if (local[getConstNotSyncing.initExtensionDate]) return;
        await repository.set({
          [getConstNotSyncing.notSyncingState]: {
            ...local,
            [getConstNotSyncing.initExtensionDate]: payload.date,
          },
        });
        return;
      }

      if (type === contract.semanticCommands.lifecycleIncrementPopupOpened) {
        const current = await repository.get(
          getConstNotSyncing.notSyncingState,
        );
        const local = objectAt(current, getConstNotSyncing.notSyncingState);
        const count = local[getConstNotSyncing.popupOpened];
        await repository.set({
          [getConstNotSyncing.notSyncingState]: {
            ...local,
            [getConstNotSyncing.popupOpened]:
              (Number.isFinite(count) && count >= 0 ? count : 0) + 1,
          },
        });
        return;
      }

      if (type === contract.semanticCommands.extensionSetEnabled) {
        if (typeof payload.enabled !== "boolean") {
          throw new Error("storage_mutation_invalid_extension_state");
        }
        if (
          payload.enabled === false &&
          payload.blockTime !== undefined &&
          (!Number.isFinite(payload.blockTime) || payload.blockTime < 0)
        ) {
          throw new Error("storage_mutation_invalid_extension_block_time");
        }
        const current = await repository.get(
          getConstNotSyncing.notSyncingState,
        );
        const local = objectAt(current, getConstNotSyncing.notSyncingState);
        const nextLocal = {
          ...local,
          [getConstNotSyncing.extensionIsEnabledData]: payload.enabled,
          [getConstNotSyncing.extensionBlockTime]: 0,
          [getConstNotSyncing.extensionBlockLastedTime]: 0,
          [getConstNotSyncing.extensionBlockDeadline]: 0,
          [getConstNotSyncing.extensionEnableTime]: 0,
          [getConstNotSyncing.extensionEnableLastedTime]: 0,
          [getConstNotSyncing.extensionEnableDeadline]: 0,
        };
        if (payload.enabled === false && payload.blockTime !== undefined) {
          nextLocal[getConstNotSyncing.extensionBlockTime] = payload.blockTime;
          if (payload.blockTime > 0) {
            const deadline = now() + payload.blockTime * 60_000;
            if (!Number.isSafeInteger(deadline)) {
              throw new Error("storage_mutation_invalid_extension_block_time");
            }
            // Persist the expiration with the disabled state, before the popup
            // can close or the worker can stop between storage and alarm setup.
            nextLocal[getConstNotSyncing.extensionBlockDeadline] = deadline;
          }
        }
        await repository.set({
          [getConstNotSyncing.notSyncingState]: nextLocal,
        });
        return;
      }

      if (type === contract.semanticCommands.summarizePatchState) {
        const patch = payload.patch;
        assertAllowedPatch(
          patch,
          SUMMARIZE_STATE_KEYS,
          "storage_mutation_invalid_summarize_patch",
        );
        if (Object.keys(patch).length === 0) {
          throw new Error("storage_mutation_empty_summarize_patch");
        }
        const current = await repository.get(getConst.system);
        const system = objectAt(current, getConst.system);
        const summarize = objectAt(system, getConst.summarizeWindowState);
        await repository.set({
          [getConst.system]: {
            ...system,
            [getConst.summarizeWindowState]: { ...summarize, ...patch },
          },
        });
        return;
      }

      if (type === contract.semanticCommands.sharedSetOtherApps) {
        if (typeof payload.value !== "boolean") {
          throw new Error("storage_mutation_invalid_other_apps_state");
        }
        const current = await repository.get(getConst.system);
        const system = objectAt(current, getConst.system);
        const shared = objectAt(system, getConst.sharedState);
        await repository.set({
          [getConst.system]: {
            ...system,
            [getConst.sharedState]: {
              ...shared,
              [getConst.myOtherAppsData]: payload.value,
            },
          },
        });
        return;
      }

      if (type === contract.semanticCommands.metaSetSettingsRelease) {
        if (
          typeof payload.version !== "string" &&
          typeof payload.version !== "number"
        ) {
          throw new Error("storage_mutation_invalid_settings_release");
        }
        const current = await repository.get(getConst.system);
        const system = objectAt(current, getConst.system);
        const meta = objectAt(system, getConst.meta);
        await repository.set({
          [getConst.system]: {
            ...system,
            [getConst.meta]: {
              ...meta,
              [getConst.currentVersionOnSettingsRelease]: payload.version,
            },
          },
        });
        return;
      }

      if (type === contract.semanticCommands.metaSetSchemaVersion) {
        if (!Number.isInteger(payload.version) || payload.version < 0) {
          throw new Error("storage_mutation_invalid_schema_version");
        }
        const current = await repository.get(getConst.system);
        const system = objectAt(current, getConst.system);
        const meta = objectAt(system, getConst.meta);
        await repository.set({
          [getConst.system]: {
            ...system,
            [getConst.meta]: {
              ...meta,
              [getConst.schema_version]: payload.version,
            },
          },
        });
        return;
      }

      if (type === contract.semanticCommands.shortcutSet) {
        const shortcut = payload.shortcut;
        if (
          shortcut !== null &&
          (!Array.isArray(shortcut) ||
            shortcut.some((key) => typeof key !== "string" || key.length === 0))
        ) {
          throw new Error("storage_mutation_invalid_shortcut");
        }
        const current = await repository.get(getConst.system);
        const system = objectAt(current, getConst.system);
        const shared = objectAt(system, getConst.sharedState);
        await repository.set({
          [getConst.system]: {
            ...system,
            [getConst.sharedState]: {
              ...shared,
              [getConst.shortcuts[0]]: shortcut,
            },
          },
        });
        return;
      }

      if (type === contract.semanticCommands.blockingSetTemporary) {
        if (typeof payload.active !== "boolean") {
          throw new Error("storage_mutation_invalid_temporary_block_state");
        }
        const store = await repository.get(getConst.system);
        const system = objectAt(store, getConst.system);
        const page = objectAt(system, getConst.youtubePageState);
        const ui = objectAt(system, getConst.extensionUiState);
        const nextPage = {
          ...page,
          [getConst.youtubeBlockingTemporaryIsActiveData]: payload.active,
        };
        if (payload.active) {
          if (!Number.isFinite(payload.duration) || payload.duration <= 0) {
            throw new Error("storage_mutation_invalid_temporary_block_duration");
          }
          assertString(
            payload.startedAt,
            "storage_mutation_invalid_temporary_block_start",
          );
          nextPage[getConst.youtubeBlockingTemporaryDurationData] =
            payload.duration;
          nextPage[getConst.youtubeBlockingTemporaryBlockExtensionData] =
            Boolean(payload.blockExtension);
          nextPage[getConst.youtubeBlockingTemporaryStartDateData] =
            payload.startedAt;
        }
        await repository.set({
          [getConst.system]: {
            ...system,
            [getConst.youtubePageState]: nextPage,
            [getConst.extensionUiState]: {
              ...ui,
              [getConst.temporaryBlockToggleFeature]: payload.active,
            },
          },
        });
        return;
      }

      if (type === contract.semanticCommands.blockingSetSchedule) {
        if (typeof payload.active !== "boolean") {
          throw new Error("storage_mutation_invalid_schedule_block_state");
        }
        const store = await repository.get(getConst.system);
        const system = objectAt(store, getConst.system);
        const page = objectAt(system, getConst.youtubePageState);
        const ui = objectAt(system, getConst.extensionUiState);
        const nextPage = {
          ...page,
          [getConst.youtubeBlockingScheduleIsActiveData]: payload.active,
        };
        if (payload.active) {
          const groups = normalizeScheduleGroups(payload);
          assertValidScheduleConfiguration({
            groups,
            blockExtension: Boolean(payload.blockExtension),
          });
          nextPage[getConst.youtubeBlockingScheduleGroupsData] = groups;
          // Keep the first group in the legacy fields so older installations
          // can still read a useful schedule after a synced update.
          nextPage[getConst.youtubeBlockingScheduleDaysData] = groups[0].days;
          nextPage[getConst.youtubeBlockingScheduleTimeIntervalsData] =
            groups[0].intervals;
          nextPage[getConst.youtubeBlockingScheduleBlockExtensionData] =
            Boolean(payload.blockExtension);
        }
        await repository.set({
          [getConst.system]: {
            ...system,
            [getConst.youtubePageState]: nextPage,
            [getConst.extensionUiState]: {
              ...ui,
              [getConst.scheduleBlockToggleFeature]: payload.active,
            },
          },
        });
        return;
      }

      if (type === contract.semanticCommands.blockingSetPasswordLock) {
        if (typeof payload.active !== "boolean") {
          throw new Error("storage_mutation_invalid_password_lock_state");
        }
        const store = await repository.get(getConst.system);
        const system = objectAt(store, getConst.system);
        const ui = objectAt(system, getConst.extensionUiState);
        const nextUi = {
          ...ui,
          [getConst.passwordLockingIsActiveData]: payload.active,
          [getConst.passwordLockToogleFeature]: payload.active,
        };
        if (payload.active) {
          assertString(
            payload.password,
            "storage_mutation_invalid_password_lock_password",
          );
          assertString(
            payload.prompt,
            "storage_mutation_invalid_password_lock_prompt",
          );
          if (!Number.isFinite(payload.resetPeriod) || payload.resetPeriod < 0) {
            throw new Error("storage_mutation_invalid_password_reset_period");
          }
          nextUi[getConst.passwordLockingPasswordData] = payload.password;
          nextUi[getConst.passwordLockingPromptData] = payload.prompt;
          nextUi[getConst.passwordLockingResetPeriodData] = payload.resetPeriod;
        } else {
          nextUi[getConst.passwordLockingPasswordData] = "";
          nextUi[getConst.passwordLockingPromptData] = "";
          nextUi[getConst.passwordLockingResetIsActiveData] = false;
          nextUi[getConst.passwordLockingResetPeriodData] = 9;
          nextUi[getConst.passwordLockingResetFinalDateData] = "";
        }
        await repository.set({
          [getConst.system]: {
            ...system,
            [getConst.extensionUiState]: nextUi,
          },
        });
        return;
      }

      if (type === contract.semanticCommands.blockingSetPasswordReset) {
        if (typeof payload.active !== "boolean") {
          throw new Error("storage_mutation_invalid_password_reset_state");
        }
        if (payload.active) {
          assertString(
            payload.finalDate,
            "storage_mutation_invalid_password_reset_date",
          );
        }
        const store = await repository.get(getConst.system);
        const system = objectAt(store, getConst.system);
        const ui = objectAt(system, getConst.extensionUiState);
        await repository.set({
          [getConst.system]: {
            ...system,
            [getConst.extensionUiState]: {
              ...ui,
              [getConst.passwordLockingResetIsActiveData]: payload.active,
              ...(payload.active
                ? { [getConst.passwordLockingResetFinalDateData]: payload.finalDate }
                : {}),
            },
          },
        });
        return;
      }

      if (type === contract.semanticCommands.blockingSetDisableLock) {
        if (typeof payload.active !== "boolean") {
          throw new Error("storage_mutation_invalid_disable_lock_state");
        }
        const prompt = payload.active ? payload.prompt : "";
        assertString(prompt, "storage_mutation_invalid_disable_lock_prompt");
        const store = await repository.get(getConst.system);
        const system = objectAt(store, getConst.system);
        const ui = objectAt(system, getConst.extensionUiState);
        await repository.set({
          [getConst.system]: {
            ...system,
            [getConst.extensionUiState]: {
              ...ui,
              [getConst.lockDisableExtensionToogleFeature]: payload.active,
              [getConst.lockedDisableExtensionPromt]: prompt,
            },
          },
        });
        return;
      }

      if (type === contract.semanticCommands.settingsProtectionRecovery) {
        const store = await repository.get(getConstNotSyncing.notSyncingState);
        const local = objectAt(store, getConstNotSyncing.notSyncingState);
        const current = normalizeSettingsProtectionConfig(local[getConstNotSyncing.settingsProtectionConfig]);
        if (!current.active || !current.recoveryDelayMs || !current.generation) {
          throw new Error("recovery_unavailable");
        }
        if (!["start", "refresh", "cancel", "complete"].includes(payload.action)) {
          throw new Error("recovery_invalid_request");
        }
        // The caller supplies only an action and attempt identity. Time, delay
        // and protection generation are obtained inside the serialized writer.
        const result = transitionRecovery({
          state: current.recovery, action: payload.action, generation: current.generation,
          delayMs: current.recoveryDelayMs, requestId: payload.requestId,
          newId: payload.action === "start" ? recoveryIdFactory() : undefined,
          sample: payload.action === "cancel" ? undefined : await readRecoveryTime(),
        });
        await repository.set({ [getConstNotSyncing.notSyncingState]: {
          ...local, [getConstNotSyncing.settingsProtectionConfig]: {
            ...current, recovery: result.state,
            ...(result.clearProtection ? { active: false, phrase: "", verifier: null } : {}),
          },
        } });
        return;
      }

      if (type === contract.semanticCommands.settingsProtectionConfigure) {
        if (typeof payload.active !== "boolean") {
          throw new Error("settings_protection_invalid_active_state");
        }
        const store = await repository.get(
          getConstNotSyncing.notSyncingState,
        );
        const local = objectAt(store, getConstNotSyncing.notSyncingState);
        const current = normalizeSettingsProtectionConfig(
          local[getConstNotSyncing.settingsProtectionConfig],
        );
        const recoveryDelayMs = payload.recoveryDelayMs ?? current.recoveryDelayMs ?? 0;
        if (!Number.isSafeInteger(recoveryDelayMs) || (recoveryDelayMs !== 0 &&
            (recoveryDelayMs < 60000 || recoveryDelayMs > 525960 * 60000))) {
          throw new Error("recovery_invalid_delay");
        }

        if (!payload.active) {
          await repository.set({
            [getConstNotSyncing.notSyncingState]: {
              ...local,
              [getConstNotSyncing.settingsProtectionConfig]: {
                ...current,
                active: false,
                phrase: "",
                verifier: null,
              },
            },
          });
          return;
        }

        if (!Object.values(SETTINGS_PROTECTION_METHODS).includes(payload.method)) {
          throw new Error("settings_protection_invalid_method");
        }
        if (
          !Object.values(SETTINGS_PROTECTION_DURATIONS).includes(
            payload.unlockDuration,
          )
        ) {
          throw new Error("settings_protection_invalid_unlock_duration");
        }
        if (!payload.scopes || typeof payload.scopes !== "object") {
          throw new Error("settings_protection_invalid_scopes");
        }
        const scopes = Object.fromEntries(
          Object.values(SETTINGS_PROTECTION_SCOPES).map((scope) => {
            if (typeof payload.scopes[scope] !== "boolean") {
              throw new Error("settings_protection_invalid_scopes");
            }
            return [scope, payload.scopes[scope]];
          }),
        );
        if (!Object.values(scopes).some(Boolean)) {
          throw new Error("settings_protection_empty_scopes");
        }

        const rawCredential = typeof payload.credential === "string"
          ? payload.credential
          : "";
        const credential = payload.method === SETTINGS_PROTECTION_METHODS.phrase
          ? rawCredential.trim()
          : rawCredential;
        if (
          credential.length > 0 &&
          credential.length < SETTINGS_PROTECTION_MIN_CREDENTIAL_LENGTH
        ) {
          throw new Error("settings_protection_credential_too_short");
        }
        let phrase = "";
        let verifier = null;
        if (payload.method === SETTINGS_PROTECTION_METHODS.phrase) {
          phrase = credential || (
            current.method === SETTINGS_PROTECTION_METHODS.phrase
              ? current.phrase
              : ""
          );
          if (phrase.length < SETTINGS_PROTECTION_MIN_CREDENTIAL_LENGTH) {
            throw new Error("settings_protection_credential_too_short");
          }
        } else {
          verifier = credential
            ? await createSettingsProtectionVerifier(credential)
            : current.method === SETTINGS_PROTECTION_METHODS.password
              ? current.verifier
              : null;
          if (!verifier) {
            throw new Error("settings_protection_credential_required");
          }
        }

        await repository.set({
          [getConstNotSyncing.notSyncingState]: {
            ...local,
            [getConstNotSyncing.settingsProtectionConfig]: {
              version: 2,
              active: true,
              method: payload.method,
              phrase,
              verifier,
              scopes,
              unlockDuration: payload.unlockDuration,
              ...(recoveryDelayMs ? { recoveryDelayMs, generation: recoveryIdFactory(), recovery: null } : {}),
            },
          },
        });
        return;
      }

      if (type === contract.semanticCommands.settingsProtectionMigrateLegacy) {
        const store = await repository.get([
          getConst.system,
          getConstNotSyncing.notSyncingState,
        ]);
        const system = objectAt(store, getConst.system);
        const ui = objectAt(system, getConst.extensionUiState);
        const page = objectAt(system, getConst.youtubePageState);
        const local = objectAt(store, getConstNotSyncing.notSyncingState);
        const hasCurrentConfig = Boolean(
          local[getConstNotSyncing.settingsProtectionConfig]?.version,
        );
        const legacyKeys = [
          getConst.passwordLockingIsActiveData,
          getConst.passwordLockingPasswordData,
          getConst.passwordLockingPromptData,
          getConst.passwordLockingResetIsActiveData,
          getConst.passwordLockingResetPeriodData,
          getConst.passwordLockingResetFinalDateData,
          getConst.passwordLockToogleFeature,
          getConst.lockDisableExtensionToogleFeature,
          getConst.lockedDisableExtensionPromt,
        ];
        const hasLegacyFullPopupLock =
          page[getConst.youtubeBlockingTemporaryBlockExtensionData] === true ||
          page[getConst.youtubeBlockingScheduleBlockExtensionData] === true;
        if (
          hasCurrentConfig &&
          !hasLegacyFullPopupLock &&
          !legacyKeys.some((key) => key in ui)
        ) {
          return;
        }

        let config = normalizeSettingsProtectionConfig(
          local[getConstNotSyncing.settingsProtectionConfig],
        );
        if (!hasCurrentConfig) {
          const legacyPasswordActive =
            ui[getConst.passwordLockingIsActiveData] === true &&
            typeof ui[getConst.passwordLockingPasswordData] === "string" &&
            ui[getConst.passwordLockingPasswordData].length > 0;
          const legacyDisableActive =
            ui[getConst.lockDisableExtensionToogleFeature] === true &&
            typeof ui[getConst.lockedDisableExtensionPromt] === "string" &&
            ui[getConst.lockedDisableExtensionPromt].trim().length >=
              SETTINGS_PROTECTION_MIN_CREDENTIAL_LENGTH;

          if (legacyPasswordActive) {
            const recoveryDelayMs = legacyRecoveryDelayMs(ui[getConst.passwordLockingResetPeriodData]);
            config = {
              ...config,
              active: true,
              method: SETTINGS_PROTECTION_METHODS.password,
              phrase: "",
              verifier: await createSettingsProtectionVerifier(
                ui[getConst.passwordLockingPasswordData],
              ),
              // Preserve an explicitly selected legacy waiting period, never
              // its caller-written reset deadline or early-clear state.
              ...(recoveryDelayMs ? { recoveryDelayMs, generation: recoveryIdFactory(), recovery: null } : {}),
            };
          } else if (legacyDisableActive) {
            config = {
              ...config,
              active: true,
              method: SETTINGS_PROTECTION_METHODS.phrase,
              phrase: ui[getConst.lockedDisableExtensionPromt].trim(),
              verifier: null,
              scopes: {
                [SETTINGS_PROTECTION_SCOPES.focus]: false,
                [SETTINGS_PROTECTION_SCOPES.blocks]: false,
                [SETTINGS_PROTECTION_SCOPES.disable]: true,
                [SETTINGS_PROTECTION_SCOPES.importReset]: false,
                [SETTINGS_PROTECTION_SCOPES.sync]: false,
              },
            };
          }
        }

        const nextUi = { ...ui };
        for (const key of legacyKeys) {
          delete nextUi[key];
        }
        const nextPage = {
          ...page,
          [getConst.youtubeBlockingTemporaryBlockExtensionData]: false,
          [getConst.youtubeBlockingScheduleBlockExtensionData]: false,
        };

        await repository.set({
          [getConst.system]: {
            ...system,
            [getConst.extensionUiState]: nextUi,
            [getConst.youtubePageState]: nextPage,
          },
          [getConstNotSyncing.notSyncingState]: {
            ...local,
            [getConstNotSyncing.settingsProtectionConfig]: config,
          },
        });
        return;
      }

      if (
        type === contract.semanticCommands.featureConfigureEntryConfirmation ||
        type === contract.semanticCommands.featureConfigureSessionDuration
      ) {
        if (typeof payload.enabled !== "boolean") {
          throw new Error("storage_mutation_invalid_feature_enabled_state");
        }
        const isEntry =
          type ===
          contract.semanticCommands.featureConfigureEntryConfirmation;
        const settings = payload.settings ?? {};
        assertAllowedPatch(
          settings,
          isEntry
            ? ENTRY_CONFIRMATION_SETTING_KEYS
            : SESSION_DURATION_SETTING_KEYS,
          "storage_mutation_invalid_feature_settings",
        );
        const store = await repository.get(getConst.system);
        const system = objectAt(store, getConst.system);
        const page = objectAt(system, getConst.youtubePageState);
        const ui = objectAt(system, getConst.extensionUiState);
        const dataKey = isEntry
          ? getConst.entryConfirmationData
          : getConst.sessionDurationData;
        const toggleKey = isEntry
          ? getConst.entryConfirmationToggleFeature
          : getConst.sessionDurationToggleFeature;
        const currentSettings = objectAt(page, dataKey);
        await repository.set({
          [getConst.system]: {
            ...system,
            [getConst.youtubePageState]: {
              ...page,
              [dataKey]: { ...currentSettings, ...settings },
            },
            [getConst.extensionUiState]: {
              ...ui,
              [toggleKey]: payload.enabled,
            },
          },
        });
        return;
      }

      if (
        type === contract.semanticCommands.featurePatchEntryConfirmation ||
        type === contract.semanticCommands.featurePatchSessionDuration
      ) {
        const isEntry =
          type === contract.semanticCommands.featurePatchEntryConfirmation;
        const settings = payload.settings ?? {};
        assertAllowedPatch(
          settings,
          isEntry
            ? ENTRY_CONFIRMATION_SETTING_KEYS
            : SESSION_DURATION_SETTING_KEYS,
          "storage_mutation_invalid_feature_settings",
        );
        if (Object.keys(settings).length === 0) {
          throw new Error("storage_mutation_empty_feature_settings");
        }
        const store = await repository.get(getConst.system);
        const system = objectAt(store, getConst.system);
        const page = objectAt(system, getConst.youtubePageState);
        const dataKey = isEntry
          ? getConst.entryConfirmationData
          : getConst.sessionDurationData;
        const currentSettings = objectAt(page, dataKey);
        await repository.set({
          [getConst.system]: {
            ...system,
            [getConst.youtubePageState]: {
              ...page,
              [dataKey]: { ...currentSettings, ...settings },
            },
          },
        });
        return;
      }

      if (type === contract.semanticCommands.contentFilterSetConfig) {
        const config = payload.config ?? {};
        const allowedConfigKeys = new Set([
          getConst.filterIsEnabledData,
          getConst.blocklistContextMenuButtonsData,
        ]);
        assertAllowedPatch(
          config,
          allowedConfigKeys,
          "storage_mutation_invalid_content_filter_config",
        );
        if (Object.keys(config).length === 0) {
          throw new Error("storage_mutation_empty_content_filter_config");
        }
        for (const value of Object.values(config)) {
          if (typeof value !== "boolean") {
            throw new Error("storage_mutation_invalid_content_filter_config");
          }
        }
        const store = await repository.get(getConst.system);
        const system = objectAt(store, getConst.system);
        const page = objectAt(system, getConst.youtubePageState);
        await repository.set({
          [getConst.system]: {
            ...system,
            [getConst.youtubePageState]: { ...page, ...config },
          },
        });
        return;
      }

      if (
        type === contract.semanticCommands.contentFilterReplaceRules ||
        type === contract.semanticCommands.contentFilterAddRules
      ) {
        if (!CONTENT_FILTER_RULE_KEYS.has(payload.key)) {
          throw new Error("storage_mutation_invalid_content_filter_key");
        }
        if (
          !Array.isArray(payload.rules) ||
          payload.rules.some(
            (rule) => typeof rule !== "string" || rule.trim().length === 0,
          )
        ) {
          throw new Error("storage_mutation_invalid_content_filter_rules");
        }
        if (
          Object.hasOwn(payload, "enableFilter") &&
          typeof payload.enableFilter !== "boolean"
        ) {
          throw new Error("storage_mutation_invalid_content_filter_activation");
        }
        const normalizedRules = [...new Set(payload.rules.map((rule) => rule.trim()))];
        const store = await repository.get(getConst.system);
        const system = objectAt(store, getConst.system);
        const page = objectAt(system, getConst.youtubePageState);
        const existing = Array.isArray(page[payload.key]) ? page[payload.key] : [];
        if (type === contract.semanticCommands.contentFilterReplaceRules) {
          if (!Array.isArray(payload.expectedRules) || payload.expectedRules.some(rule => typeof rule !== "string")) {
            throw new Error("storage_mutation_content_filter_baseline_required");
          }
          if (JSON.stringify(existing) !== JSON.stringify(payload.expectedRules)) {
            throw new Error("storage_mutation_content_filter_conflict");
          }
        }
        const rules =
          type === contract.semanticCommands.contentFilterAddRules
            ? [...new Set([...normalizedRules, ...existing])]
            : normalizedRules;
        await repository.set({
          [getConst.system]: {
            ...system,
            [getConst.youtubePageState]: {
              ...page,
              [payload.key]: rules,
              ...(type === contract.semanticCommands.contentFilterAddRules &&
              payload.enableFilter === true
                ? { [getConst.filterIsEnabledData]: true }
                : {}),
            },
          },
        });
        return;
      }

      if (type === contract.semanticCommands.featureConfigureExtensionEntry) {
        if (typeof payload.enabled !== "boolean") {
          throw new Error("storage_mutation_invalid_feature_enabled_state");
        }
        const settings = payload.settings ?? {};
        assertAllowedPatch(
          settings,
          new Set(Object.values(extensionEntryConfirmationDataEnum)),
          "storage_mutation_invalid_feature_settings",
        );
        const store = await repository.get(getConst.system);
        const system = objectAt(store, getConst.system);
        const ui = objectAt(system, getConst.extensionUiState);
        const currentSettings = objectAt(
          ui,
          getConst.extensionEntryConfirmationData,
        );
        await repository.set({
          [getConst.system]: {
            ...system,
            [getConst.extensionUiState]: {
              ...ui,
              [getConst.extensionEntryConfirmationData]: {
                ...currentSettings,
                ...settings,
              },
              [getConst.extensionEntryConfirmationToggleFeature]:
                payload.enabled,
            },
          },
        });
        return;
      }

      if (type === contract.semanticCommands.preferenceSetLocal) {
        if (!LOCAL_PREFERENCE_KEYS.has(payload.key)) {
          throw new Error("storage_mutation_invalid_local_preference");
        }
        if (
          payload.key === getConstNotSyncing.popupMenuSection &&
          payload.value !== "focus" &&
          payload.value !== "summary"
        ) {
          throw new Error("storage_mutation_invalid_local_preference");
        }
        if (
          payload.key === getConstNotSyncing.popupHomeMode &&
          payload.value !== "recommended" &&
          payload.value !== "active"
        ) {
          throw new Error("storage_mutation_invalid_local_preference");
        }
        if (
          payload.key === getConstNotSyncing.extensionOpenMode &&
          payload.value !== ACTION_SURFACE_MODES.popup &&
          payload.value !== ACTION_SURFACE_MODES.sidePanel
        ) {
          throw new Error("storage_mutation_invalid_local_preference");
        }
        if (
          payload.key === getConstNotSyncing.reviewPromptDismissCount &&
          (!Number.isInteger(payload.value) ||
            payload.value < 0 ||
            payload.value > 3)
        ) {
          throw new Error("storage_mutation_invalid_local_preference");
        }
        const store = await repository.get(
          getConstNotSyncing.notSyncingState,
        );
        const local = objectAt(store, getConstNotSyncing.notSyncingState);
        await repository.set({
          [getConstNotSyncing.notSyncingState]: {
            ...local,
            [payload.key]: payload.value,
          },
        });
        return;
      }

      if (type === contract.semanticCommands.preferenceSetUi) {
        if (!UI_PREFERENCE_KEYS.has(payload.key)) {
          throw new Error("storage_mutation_invalid_ui_preference");
        }
        const store = await repository.get(getConst.system);
        const system = objectAt(store, getConst.system);
        const ui = objectAt(system, getConst.extensionUiState);
        await repository.set({
          [getConst.system]: {
            ...system,
            [getConst.extensionUiState]: {
              ...ui,
              [payload.key]: payload.value,
            },
          },
        });
        return;
      }

      if (type === contract.semanticCommands.privacyAccept) {
        await repository.set({ untrap_is_agree_privacy_policy: true });
        return;
      }

      if (type === contract.semanticCommands.factoryReset) {
        if (typeof repository.clear !== "function") {
          throw new Error("storage_mutation_clear_unavailable");
        }
        await repository.clear();
        return;
      }

      if (type === contract.semanticCommands.timerPatchState) {
        const localPatch = payload.localPatch ?? {};
        const youtubePagePatch = payload.youtubePagePatch ?? {};
        assertAllowedPatch(
          localPatch,
          TIMER_LOCAL_KEYS,
          "storage_mutation_invalid_timer_local_patch",
        );
        assertAllowedPatch(
          youtubePagePatch,
          TIMER_PAGE_KEYS,
          "storage_mutation_invalid_timer_page_patch",
        );
        if (
          Object.keys(localPatch).length === 0 &&
          Object.keys(youtubePagePatch).length === 0
        ) {
          throw new Error("storage_mutation_empty_timer_patch");
        }

        const store = await repository.get([
          getConstNotSyncing.notSyncingState,
          getConst.system,
        ]);
        const local = objectAt(store, getConstNotSyncing.notSyncingState);
        const system = objectAt(store, getConst.system);
        const youtubePageState = objectAt(system, getConst.youtubePageState);
        const next = {};
        if (Object.keys(localPatch).length > 0) {
          next[getConstNotSyncing.notSyncingState] = {
            ...local,
            ...localPatch,
          };
        }
        if (Object.keys(youtubePagePatch).length > 0) {
          next[getConst.system] = {
            ...system,
            [getConst.youtubePageState]: {
              ...youtubePageState,
              ...youtubePagePatch,
            },
          };
        }
        await repository.set(next);
        return;
      }

      if (
        type === contract.semanticCommands.sessionLifecycleRecordActivity
      ) {
        const activityAt = payload.activityAt ?? now();
        assertTimestamp(activityAt);
        const store = await repository.get([
          getConstNotSyncing.notSyncingState,
          getConst.system,
        ]);
        const system = objectAt(store, getConst.system);
        const page = objectAt(system, getConst.youtubePageState);
        const sessionData = objectAt(page, getConst.sessionDurationData);
        if (
          sessionData[sessionDurationDataEnum.sessionLifecycleActive] !== true ||
          sessionData[sessionDurationDataEnum.sessionLifecycleSource] !==
            ENVIRONMENT_SESSION_SOURCE
        ) {
          return;
        }
        const timeoutMinutes =
          sessionData[sessionDurationDataEnum.activeSessionTimeout];
        if (
          !Number.isInteger(timeoutMinutes) ||
          timeoutMinutes <= 0 ||
          timeoutMinutes > 120
        ) {
          throw new Error("environment_session_timeout_invalid");
        }
        const local = objectAt(store, getConstNotSyncing.notSyncingState);
        await repository.set({
          [getConstNotSyncing.notSyncingState]: {
            ...local,
            [getConstNotSyncing.sessionLifecycleLastActivityAt]: activityAt,
            [getConstNotSyncing.sessionLifecycleTimeoutDeadline]:
              activityAt + timeoutMinutes * 60 * 1000,
          },
        });
        return;
      }

      if (type === contract.semanticCommands.sessionLifecycleEnd) {
        const store = await repository.get([
          getConstNotSyncing.notSyncingState,
          getConst.system,
        ]);
        const system = objectAt(store, getConst.system);
        const page = objectAt(system, getConst.youtubePageState);
        const sessionData = objectAt(page, getConst.sessionDurationData);
        if (
          sessionData[sessionDurationDataEnum.sessionLifecycleActive] !== true ||
          sessionData[sessionDurationDataEnum.sessionLifecycleSource] !==
            ENVIRONMENT_SESSION_SOURCE
        ) {
          return;
        }
        const entryData = objectAt(page, getConst.entryConfirmationData);
        const local = objectAt(store, getConstNotSyncing.notSyncingState);
        await repository.set({
          [getConst.system]: {
            ...system,
            [getConst.youtubePageState]: {
              ...page,
              [getConst.sessionDurationData]: {
                ...sessionData,
                [sessionDurationDataEnum.activeSessionDuration]: null,
                [sessionDurationDataEnum.activeSessionTimeout]: null,
                [sessionDurationDataEnum.sessionLifecycleActive]: false,
                [sessionDurationDataEnum.sessionLifecycleSource]: null,
                [sessionDurationDataEnum.sessionDurationType]:
                  sessionDurationSessionVariantsEnum.setup,
              },
              [getConst.entryConfirmationData]: {
                ...entryData,
                [entryConfirmationDataEnum.sessionActive]: false,
              },
            },
          },
          [getConstNotSyncing.notSyncingState]: {
            ...local,
            [getConstNotSyncing.sessionDurationLastedTime]: 0,
            [getConstNotSyncing.activeSessionStartedTime]: null,
            [getConstNotSyncing.breakSessionLastedTime]: 0,
            [getConstNotSyncing.breakSessionStartedTime]: null,
            [getConstNotSyncing.entryConfiramationSessionLastedTime]: 0,
            [getConstNotSyncing.entryConfirmationSessionStartedTime]: null,
            [getConstNotSyncing.sessionLifecycleDurationDeadline]: 0,
            [getConstNotSyncing.sessionLifecycleTimeoutDeadline]: 0,
            [getConstNotSyncing.sessionLifecycleLastActivityAt]: 0,
          },
        });
        return;
      }

      if (type === contract.semanticCommands.timerApplyTransition) {
        const transition = payload.transition;
        const store = await repository.get([
          getConstNotSyncing.notSyncingState,
          getConst.system,
        ]);
        const local = objectAt(store, getConstNotSyncing.notSyncingState);
        const system = objectAt(store, getConst.system);
        const youtubePageState = objectAt(system, getConst.youtubePageState);
        const sessionData = objectAt(
          youtubePageState,
          getConst.sessionDurationData,
        );
        const entryData = objectAt(
          youtubePageState,
          getConst.entryConfirmationData,
        );
        const nextLocal = { ...local };
        const nextPage = { ...youtubePageState };

        if (transition === "sessionStartActive") {
          assertTimestamp(payload.startedAt);
          nextLocal[getConstNotSyncing.sessionDurationLastedTime] = 0;
          nextLocal[getConstNotSyncing.activeSessionStartedTime] =
            payload.startedAt;
          nextLocal[getConstNotSyncing.breakSessionLastedTime] = 0;
          nextLocal[getConstNotSyncing.breakSessionStartedTime] = null;
          nextPage[getConst.sessionDurationData] = {
            ...sessionData,
            [sessionDurationDataEnum.sessionDurationType]:
              sessionDurationSessionVariantsEnum.active,
          };
        } else if (transition === "sessionStartBreak") {
          assertTimestamp(payload.startedAt);
          const elapsed = payload.elapsed ?? 0;
          if (!Number.isFinite(elapsed) || elapsed < 0) {
            throw new Error("storage_mutation_invalid_timer_elapsed");
          }
          nextLocal[getConstNotSyncing.sessionDurationLastedTime] = 0;
          nextLocal[getConstNotSyncing.activeSessionStartedTime] = null;
          nextLocal[getConstNotSyncing.breakSessionLastedTime] = elapsed;
          nextLocal[getConstNotSyncing.breakSessionStartedTime] =
            payload.startedAt;
          nextPage[getConst.sessionDurationData] = {
            ...sessionData,
            [sessionDurationDataEnum.sessionDurationType]:
              sessionDurationSessionVariantsEnum.break,
          };
        } else if (transition === "sessionSetup") {
          nextLocal[getConstNotSyncing.sessionDurationLastedTime] = 0;
          nextLocal[getConstNotSyncing.activeSessionStartedTime] = null;
          nextLocal[getConstNotSyncing.breakSessionLastedTime] = 0;
          nextLocal[getConstNotSyncing.breakSessionStartedTime] = null;
          nextPage[getConst.sessionDurationData] = {
            ...sessionData,
            [sessionDurationDataEnum.sessionDurationType]:
              sessionDurationSessionVariantsEnum.setup,
          };
        } else if (transition === "entryStart") {
          assertTimestamp(payload.startedAt);
          nextLocal[getConstNotSyncing.entryConfiramationSessionLastedTime] = 0;
          nextLocal[getConstNotSyncing.entryConfirmationSessionStartedTime] =
            payload.startedAt;
          nextPage[getConst.entryConfirmationData] = {
            ...entryData,
            [entryConfirmationDataEnum.sessionActive]: true,
          };
        } else if (transition === "entryStop") {
          nextLocal[getConstNotSyncing.entryConfiramationSessionLastedTime] = 0;
          nextLocal[getConstNotSyncing.entryConfirmationSessionStartedTime] =
            null;
          nextPage[getConst.entryConfirmationData] = {
            ...entryData,
            [entryConfirmationDataEnum.sessionActive]: false,
          };
        } else {
          throw new Error("storage_mutation_unknown_timer_transition");
        }

        await repository.set({
          [getConstNotSyncing.notSyncingState]: nextLocal,
          [getConst.system]: {
            ...system,
            [getConst.youtubePageState]: nextPage,
          },
        });
        return;
      }

      throw new Error("storage_mutation_unknown_semantic_command");
    },
  };
}
