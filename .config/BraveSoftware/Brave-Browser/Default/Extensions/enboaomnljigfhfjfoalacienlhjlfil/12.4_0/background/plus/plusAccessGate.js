/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { readSafariEntitlement } from "../platform/safariEntitlementBridge.js";
import "../../shared/plus/plusAccessContract.js";
import { getConst, getConstNotSyncing } from "../../shared/constants/storageKeys.js";
import { ENVIRONMENT_OPEN_MODES } from "../../shared/environments/environmentOptimizationModel.js";
import {
  PLUS_SEARCH_OPTION_BASELINES,
  PLUS_TWEAK_OPTION_BASELINES,
  canApplyCountTransition,
  countUniqueStringRulesAcrossKeys,
  isPlusRecommendedFreeOption,
  isPlusSearchOptionActive,
  isPlusTweakFreeOption,
  isPlusTweakOptionActive,
  normalizeUniqueStringRules,
  validateHideAllAdsFreeBundle,
} from "../../shared/plus/plusAccessPolicy.js";
import { loadBundledOptions } from "../services/bundledOptionsService.js";

const plusContract = globalThis.UnTrapShared.plusAccessContract;
const CONTENT_FILTER_KEYS = Object.freeze([
  getConst.filterChannelsRulesData,
  getConst.filterVideosRulesData,
  getConst.filterCommentsRulesData,
  getConst.filterPostsRulesData,
]);
const BACKGROUND_BYPASS_SOURCES = new Set([
  "background",
  "automation-control",
]);

function isFreeAllFeaturesOption(optionId) {
  return (
    isPlusRecommendedFreeOption(optionId) ||
    isPlusTweakFreeOption(optionId)
  );
}

function objectAt(value, key) {
  const candidate = value?.[key];
  return candidate && typeof candidate === "object" && !Array.isArray(candidate)
    ? candidate
    : {};
}

function plusRequired(feature, reason, details = {}) {
  const error = new Error(plusContract.errors.required);
  error.publicDetails = {
    plusFeature: feature,
    plusReason: reason,
    featureId: details.featureId ?? details.optionId ?? feature,
    ...details,
  };
  throw error;
}

function assertSearchTransitions(currentOptions, requestedValues) {
  for (const [optionId, requestedValue] of Object.entries(requestedValues ?? {})) {
    if (!Object.hasOwn(PLUS_SEARCH_OPTION_BASELINES, optionId)) continue;
    const currentValue = Object.hasOwn(currentOptions, optionId)
      ? currentOptions[optionId]
      : PLUS_SEARCH_OPTION_BASELINES[optionId];
    if (
      !isPlusSearchOptionActive(optionId, currentValue) &&
      isPlusSearchOptionActive(optionId, requestedValue)
    ) {
      plusRequired(plusContract.features.searchPage, "activation", {
        optionId,
        currentValue,
        requestedValue,
      });
    }
  }
}

function assertTweakTransitions(currentOptions, requestedValues) {
  for (const [optionId, requestedValue] of Object.entries(
    requestedValues ?? {},
  )) {
    if (!Object.hasOwn(PLUS_TWEAK_OPTION_BASELINES, optionId)) continue;
    const currentValue = Object.hasOwn(currentOptions, optionId)
      ? currentOptions[optionId]
      : PLUS_TWEAK_OPTION_BASELINES[optionId];
    if (
      !isPlusTweakOptionActive(optionId, currentValue) &&
      isPlusTweakOptionActive(optionId, requestedValue)
    ) {
      plusRequired(plusContract.features.tweaks, "activation", {
        optionId,
        currentValue,
        requestedValue,
      });
    }
  }
}

function activatesAllFeaturesOption(definition, currentValue, requestedValue) {
  const isBoolean =
    definition.type === "checkbox" ||
    typeof definition.defaultValue === "boolean";
  if (isBoolean) {
    return currentValue !== true && requestedValue === true;
  }
  return (
    Object.is(currentValue, definition.defaultValue) &&
    !Object.is(requestedValue, definition.defaultValue)
  );
}

function assertAllFeaturesTransitions(
  currentOptions,
  requestedValues,
  optionDefinitions,
) {
  for (const [optionId, requestedValue] of Object.entries(
    requestedValues ?? {},
  )) {
    if (isFreeAllFeaturesOption(optionId)) continue;
    const definition = optionDefinitions.get(optionId);
    if (!definition || !Object.hasOwn(definition, "defaultValue")) continue;
    const baseline = definition.defaultValue;
    const currentValue = Object.hasOwn(currentOptions, optionId)
      ? currentOptions[optionId]
      : baseline;
    if (activatesAllFeaturesOption(definition, currentValue, requestedValue)) {
      plusRequired(plusContract.features.allFeatures, "activation", {
        optionId,
        currentValue,
        requestedValue,
      });
    }
  }
}

function cloneObject(value) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? JSON.parse(JSON.stringify(value))
    : {};
}

function limitImportedRules(page, currentPage, limit) {
  const currentCount = countUniqueStringRulesAcrossKeys(
    currentPage,
    CONTENT_FILTER_KEYS,
  );
  const capacity = Math.max(limit, currentCount);
  const acceptedUniqueRules = new Set();
  for (const key of CONTENT_FILTER_KEYS) {
    if (!Object.hasOwn(page, key)) continue;
    const rules = normalizeUniqueStringRules(page[key]).filter((rule) => {
      if (acceptedUniqueRules.has(rule)) return true;
      if (acceptedUniqueRules.size >= capacity) return false;
      acceptedUniqueRules.add(rule);
      return true;
    });
    page[key] = rules;
  }
}

function createFreeImportValues(store, importedValues, optionDefinitions) {
  const imported = cloneObject(importedValues);
  const currentOptions = objectAt(store, getConst.optionsState);
  const currentSystem = objectAt(store, getConst.system);
  const currentLocal = objectAt(store, getConstNotSyncing.notSyncingState);

  if (Object.hasOwn(imported, getConst.optionsState)) {
    const requestedOptions = objectAt(imported, getConst.optionsState);
    const nextOptions = { ...currentOptions, ...requestedOptions };
    for (const [optionId, baseline] of Object.entries(
      PLUS_SEARCH_OPTION_BASELINES,
    )) {
      const currentValue = Object.hasOwn(currentOptions, optionId)
        ? currentOptions[optionId]
        : baseline;
      const requestedValue = nextOptions[optionId];
      if (
        !isPlusSearchOptionActive(optionId, currentValue) &&
        isPlusSearchOptionActive(optionId, requestedValue)
      ) {
        nextOptions[optionId] = currentValue;
      }
    }
    for (const [optionId, baseline] of Object.entries(
      PLUS_TWEAK_OPTION_BASELINES,
    )) {
      const currentValue = Object.hasOwn(currentOptions, optionId)
        ? currentOptions[optionId]
        : baseline;
      const requestedValue = nextOptions[optionId];
      if (
        !isPlusTweakOptionActive(optionId, currentValue) &&
        isPlusTweakOptionActive(optionId, requestedValue)
      ) {
        nextOptions[optionId] = currentValue;
      }
    }
    for (const [optionId, definition] of optionDefinitions) {
      if (
        isFreeAllFeaturesOption(optionId) ||
        !Object.hasOwn(definition, "defaultValue")
      ) {
        continue;
      }
      const baseline = definition.defaultValue;
      const currentValue = Object.hasOwn(currentOptions, optionId)
        ? currentOptions[optionId]
        : baseline;
      const requestedValue = nextOptions[optionId];
      if (activatesAllFeaturesOption(
        definition,
        currentValue,
        requestedValue,
      )) {
        nextOptions[optionId] = currentValue;
      }
    }
    imported[getConst.optionsState] = nextOptions;
  }

  if (Object.hasOwn(imported, getConst.system)) {
    const requestedSystem = objectAt(imported, getConst.system);
    const currentPage = objectAt(currentSystem, getConst.youtubePageState);
    const currentUi = objectAt(currentSystem, getConst.extensionUiState);
    const nextPage = {
      ...currentPage,
      ...objectAt(requestedSystem, getConst.youtubePageState),
    };
    const nextUi = {
      ...currentUi,
      ...objectAt(requestedSystem, getConst.extensionUiState),
    };

    if (
      currentUi[getConst.extensionEntryConfirmationToggleFeature] !== true &&
      nextUi[getConst.extensionEntryConfirmationToggleFeature] === true
    ) {
      nextUi[getConst.extensionEntryConfirmationToggleFeature] = false;
    }
    if (
      currentUi[getConst.entryConfirmationToggleFeature] !== true &&
      nextUi[getConst.entryConfirmationToggleFeature] === true
    ) {
      nextUi[getConst.entryConfirmationToggleFeature] = false;
    }
    if (
      currentUi[getConst.sessionDurationToggleFeature] !== true &&
      nextUi[getConst.sessionDurationToggleFeature] === true
    ) {
      nextUi[getConst.sessionDurationToggleFeature] = false;
    }
    if (!isScheduledBlockActive(currentSystem)) {
      nextPage[getConst.youtubeBlockingScheduleIsActiveData] = false;
      nextUi[getConst.scheduleBlockToggleFeature] = false;
    }
    limitImportedRules(
      nextPage,
      currentPage,
      plusContract.limits.contentFilterRules,
    );
    imported[getConst.system] = {
      ...currentSystem,
      ...requestedSystem,
      [getConst.youtubePageState]: nextPage,
      [getConst.extensionUiState]: nextUi,
    };
  }
  if (Object.hasOwn(imported, getConstNotSyncing.notSyncingState)) {
    const nextLocal = {
      ...objectAt(imported, getConstNotSyncing.notSyncingState),
    };
    if (
      Object.hasOwn(
        currentLocal,
        getConstNotSyncing.settingsProtectionConfig,
      )
    ) {
      nextLocal[getConstNotSyncing.settingsProtectionConfig] =
        currentLocal[getConstNotSyncing.settingsProtectionConfig];
    } else {
      delete nextLocal[getConstNotSyncing.settingsProtectionConfig];
    }
    imported[getConstNotSyncing.notSyncingState] = nextLocal;
  }
  return imported;
}

function valuesEqual(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function createMigrationBaseline(store, payload, optionDefinitions) {
  const writes = payload?.writes ?? {};
  const removeKeys = new Set(payload?.removeKeys ?? []);
  const currentOptions = cloneObject(objectAt(store, getConst.optionsState));
  const requestedOptions = objectAt(writes, getConst.optionsState);
  const currentSystem = cloneObject(objectAt(store, getConst.system));
  const currentLocal = cloneObject(
    objectAt(store, getConstNotSyncing.notSyncingState),
  );
  const requestedSystem = objectAt(writes, getConst.system);
  const currentPage = objectAt(currentSystem, getConst.youtubePageState);
  const requestedPage = objectAt(requestedSystem, getConst.youtubePageState);
  const currentUi = objectAt(currentSystem, getConst.extensionUiState);
  const requestedUi = objectAt(requestedSystem, getConst.extensionUiState);

  const adoptProvenLegacyValue = (target, requested, key) => {
    if (
      Object.hasOwn(requested, key) &&
      removeKeys.has(key) &&
      Object.hasOwn(store, key) &&
      valuesEqual(store[key], requested[key])
    ) {
      target[key] = requested[key];
    }
  };

  for (const optionId of Object.keys(PLUS_SEARCH_OPTION_BASELINES)) {
    adoptProvenLegacyValue(currentOptions, requestedOptions, optionId);
  }
  for (const optionId of Object.keys(PLUS_TWEAK_OPTION_BASELINES)) {
    adoptProvenLegacyValue(currentOptions, requestedOptions, optionId);
  }
  for (const optionId of optionDefinitions.keys()) {
    if (!isFreeAllFeaturesOption(optionId)) {
      adoptProvenLegacyValue(currentOptions, requestedOptions, optionId);
    }
  }
  for (const key of [
    getConst.scheduleBlockToggleFeature,
    getConst.extensionEntryConfirmationToggleFeature,
    getConst.entryConfirmationToggleFeature,
    getConst.sessionDurationToggleFeature,
  ]) {
    adoptProvenLegacyValue(currentUi, requestedUi, key);
  }
  for (const key of [
    getConst.youtubeBlockingScheduleIsActiveData,
    getConst.youtubeBlockingScheduleGroupsData,
    getConst.youtubeBlockingScheduleDaysData,
    getConst.youtubeBlockingScheduleTimeIntervalsData,
    getConst.youtubeBlockingScheduleBlockExtensionData,
    ...CONTENT_FILTER_KEYS,
  ]) {
    adoptProvenLegacyValue(currentPage, requestedPage, key);
  }

  currentSystem[getConst.youtubePageState] = currentPage;
  currentSystem[getConst.extensionUiState] = currentUi;
  return { currentOptions, currentSystem, currentLocal };
}

function isScheduledBlockActive(system) {
  return objectAt(system, getConst.youtubePageState)[getConst.youtubeBlockingScheduleIsActiveData] === true ||
    objectAt(system, getConst.extensionUiState)[getConst.scheduleBlockToggleFeature] === true;
}

function assertScheduledBlockTransition(currentSystem, payload) {
  if (payload?.active === true && !isScheduledBlockActive(currentSystem)) {
    plusRequired(plusContract.features.scheduledBlock, "activation", {
      featureId: plusContract.features.scheduledBlock,
      currentValue: false,
      requestedValue: true,
    });
  }
}

function assertFeatureActivation(currentSystem, payload, feature, toggleKey) {
  if (payload?.enabled !== true) return;
  const ui = objectAt(currentSystem, getConst.extensionUiState);
  if (ui[toggleKey] !== true) {
    plusRequired(feature, "activation", {
      featureId: feature,
      currentValue: ui[toggleKey] === true,
      requestedValue: true,
    });
  }
}

function assertSettingsProtectionActivation(currentLocal, requestedConfig) {
  if (requestedConfig?.active !== true) return;
  const currentConfig = currentLocal[getConstNotSyncing.settingsProtectionConfig];
  if (currentConfig?.active !== true) {
    plusRequired(plusContract.features.settingsProtection, "activation");
  }
}

function assertContentFilterPageTransition(
  currentSystem,
  requestedPage,
  details = {},
) {
  const page = objectAt(currentSystem, getConst.youtubePageState);
  const currentCount = countUniqueStringRulesAcrossKeys(
    page,
    CONTENT_FILTER_KEYS,
  );
  const requestedCount = countUniqueStringRulesAcrossKeys(
    requestedPage,
    CONTENT_FILTER_KEYS,
  );
  const limit = plusContract.limits.contentFilterRules;
  if (
    !canApplyCountTransition({ currentCount, requestedCount, freeLimit: limit })
  ) {
    plusRequired(plusContract.features.contentFilter, "rule_limit", {
      promoSource: "content_filter_limit",
      limit,
      currentCount,
      requestedCount,
      ...details,
    });
  }
}

function assertContentFilterTransition(currentSystem, key, requestedRules) {
  if (!CONTENT_FILTER_KEYS.includes(key)) return;
  const page = objectAt(currentSystem, getConst.youtubePageState);
  assertContentFilterPageTransition(
    currentSystem,
    { ...page, [key]: requestedRules },
    { storageKey: key },
  );
}

function assertContentFilterMutation(currentSystem, type, payload, contract) {
  if (!CONTENT_FILTER_KEYS.includes(payload?.key)) return;
  const page = objectAt(currentSystem, getConst.youtubePageState);
  const currentRules = normalizeUniqueStringRules(page[payload.key]);
  const incoming = normalizeUniqueStringRules(payload.rules);
  const requestedRules =
    type === contract.semanticCommands.contentFilterAddRules
      ? [...new Set([...incoming, ...currentRules])]
      : incoming;
  assertContentFilterTransition(currentSystem, payload.key, requestedRules);
}

function assertImportedSystemTransitions(currentSystem, requestedSystem) {
  const requestedPage = objectAt(requestedSystem, getConst.youtubePageState);
  const requestedUi = objectAt(requestedSystem, getConst.extensionUiState);
  const currentUi = objectAt(currentSystem, getConst.extensionUiState);

  if (
    requestedUi[getConst.extensionEntryConfirmationToggleFeature] === true &&
    currentUi[getConst.extensionEntryConfirmationToggleFeature] !== true
  ) {
    plusRequired(plusContract.features.focusEntryPause, "activation");
  }
  if (
    requestedUi[getConst.entryConfirmationToggleFeature] === true &&
    currentUi[getConst.entryConfirmationToggleFeature] !== true
  ) {
    plusRequired(plusContract.features.entryConfirmation, "activation");
  }
  if (
    requestedUi[getConst.sessionDurationToggleFeature] === true &&
    currentUi[getConst.sessionDurationToggleFeature] !== true
  ) {
    plusRequired(plusContract.features.sessionDurations, "activation");
  }
  if (
    requestedPage[getConst.youtubeBlockingScheduleIsActiveData] === true ||
    requestedUi[getConst.scheduleBlockToggleFeature] === true
  ) {
    assertScheduledBlockTransition(currentSystem, {
      active: true,
      groups: requestedPage[getConst.youtubeBlockingScheduleGroupsData],
      days: requestedPage[getConst.youtubeBlockingScheduleDaysData],
      intervals:
        requestedPage[getConst.youtubeBlockingScheduleTimeIntervalsData],
      blockExtension: Boolean(
        requestedPage[getConst.youtubeBlockingScheduleBlockExtensionData],
      ),
    });
  }
  const importedContentFilterKeys = CONTENT_FILTER_KEYS.filter((key) =>
    Object.hasOwn(requestedPage, key),
  );
  if (importedContentFilterKeys.length > 0) {
    const currentPage = objectAt(currentSystem, getConst.youtubePageState);
    const mergedPage = { ...currentPage };
    for (const key of importedContentFilterKeys) {
      mergedPage[key] = requestedPage[key];
    }
    assertContentFilterPageTransition(currentSystem, mergedPage, {
      storageKeys: importedContentFilterKeys,
    });
  }
}

export function createPlusAccessGate({
  repository,
  contract,
  isSafari = () => false,
  readNativeEntitlement = () => readSafariEntitlement(globalThis.browser),
  loadOptionDefinitions = async () =>
    (await loadBundledOptions(globalThis.browser)).definitions,
}) {
  const optionDefinitions = async () => {
    const definitions = await loadOptionDefinitions();
    return definitions instanceof Map ? definitions : new Map();
  };

  async function readState(repositoryView = repository) {
    return await repositoryView.get([
      getConst.optionsState,
      getConst.environmentState,
      getConst.environmentOptimizationSettings,
      getConst.system,
      getConstNotSyncing.notSyncingState,
    ]);
  }

  function isEntitled(store) {
    return (
      objectAt(store, getConstNotSyncing.notSyncingState)[
        getConstNotSyncing.isUserPro
      ] === true
    );
  }

  const gatedCommands = new Set([
    contract.semanticCommands.optionSetValue,
    contract.semanticCommands.optionApplyValues,
    contract.semanticCommands.optionReplaceValues,
    contract.semanticCommands.optionApplyFreeBundle,
    contract.semanticCommands.environmentCreate,
    contract.semanticCommands.environmentOptimizationSetOpen,
    contract.semanticCommands.environmentScheduleCreate,
    contract.semanticCommands.blockingSetSchedule,
    contract.semanticCommands.featureConfigureExtensionEntry,
    contract.semanticCommands.featureConfigureEntryConfirmation,
    contract.semanticCommands.featureConfigureSessionDuration,
    contract.semanticCommands.settingsProtectionConfigure,
    contract.semanticCommands.contentFilterReplaceRules,
    contract.semanticCommands.contentFilterAddRules,
    contract.semanticCommands.settingsImport,
    contract.semanticCommands.settingsImportFree,
    contract.semanticCommands.migrationApplyPlan,
  ]);

  async function beforeMutation(command, context = {}, repositoryView = repository, access = null) {
    if (BACKGROUND_BYPASS_SOURCES.has(context.source)) return;
    if (command?.operation !== contract.operations.semantic) return;

    const type = command.command;
    const payload = command.payload ?? {};
    if (type === contract.semanticCommands.optionApplyFreeBundle) {
      validateHideAllAdsFreeBundle(payload);
    }

    if (!gatedCommands.has(type)) return;

    const store =
      type === contract.semanticCommands.migrationApplyPlan
        ? await repositoryView.getAll()
        : await readState(repositoryView);
    if (access ? access.allowed : isEntitled(store)) return;
    const currentOptions = objectAt(store, getConst.optionsState);
    const currentSystem = objectAt(store, getConst.system);
    const currentLocal = objectAt(store, getConstNotSyncing.notSyncingState);

    if (type === contract.semanticCommands.optionSetValue) {
      const definitions = await optionDefinitions();
      assertTweakTransitions(currentOptions, { [payload.id]: payload.value });
      assertSearchTransitions(currentOptions, { [payload.id]: payload.value });
      assertAllFeaturesTransitions(
        currentOptions,
        { [payload.id]: payload.value },
        definitions,
      );
      return;
    }
    if (
      type === contract.semanticCommands.optionApplyValues ||
      type === contract.semanticCommands.optionReplaceValues ||
      type === contract.semanticCommands.optionApplyFreeBundle
    ) {
      const requestedValues =
        type === contract.semanticCommands.optionApplyFreeBundle
          ? validateHideAllAdsFreeBundle(payload)
          : payload.values;
      const definitions = await optionDefinitions();
      assertTweakTransitions(currentOptions, requestedValues);
      assertSearchTransitions(currentOptions, requestedValues);
      assertAllFeaturesTransitions(
        currentOptions,
        requestedValues,
        definitions,
      );
      return;
    }
    if (type === contract.semanticCommands.environmentCreate) {
      const environments = store[getConst.environmentState]?.environments;
      if (
        Array.isArray(environments) &&
        environments.length >= plusContract.limits.presets
      ) {
        plusRequired(plusContract.features.presets, "preset_limit", {
          limit: plusContract.limits.presets,
          currentCount: environments.length,
        });
      }
      return;
    }
    if (type === contract.semanticCommands.environmentOptimizationSetOpen) {
      const currentMode =
        store[getConst.environmentOptimizationSettings]?.onYouTubeOpen?.mode ??
        ENVIRONMENT_OPEN_MODES.keep;
      if (
        currentMode === ENVIRONMENT_OPEN_MODES.keep &&
        payload.mode !== ENVIRONMENT_OPEN_MODES.keep
      ) {
        plusRequired(plusContract.features.presetOptimization, "activation");
      }
      return;
    }
    if (type === contract.semanticCommands.environmentScheduleCreate) {
      plusRequired(
        plusContract.features.presetOptimization,
        "new_optimization_schedule",
      );
    }
    if (type === contract.semanticCommands.blockingSetSchedule) {
      assertScheduledBlockTransition(currentSystem, payload);
      return;
    }
    if (type === contract.semanticCommands.featureConfigureExtensionEntry) {
      assertFeatureActivation(
        currentSystem,
        payload,
        plusContract.features.focusEntryPause,
        getConst.extensionEntryConfirmationToggleFeature,
      );
      return;
    }
    if (type === contract.semanticCommands.featureConfigureEntryConfirmation) {
      assertFeatureActivation(
        currentSystem,
        payload,
        plusContract.features.entryConfirmation,
        getConst.entryConfirmationToggleFeature,
      );
      return;
    }
    if (type === contract.semanticCommands.featureConfigureSessionDuration) {
      assertFeatureActivation(
        currentSystem,
        payload,
        plusContract.features.sessionDurations,
        getConst.sessionDurationToggleFeature,
      );
      return;
    }
    if (type === contract.semanticCommands.settingsProtectionConfigure) {
      assertSettingsProtectionActivation(currentLocal, payload);
      return;
    }
    if (
      type === contract.semanticCommands.contentFilterReplaceRules ||
      type === contract.semanticCommands.contentFilterAddRules
    ) {
      assertContentFilterMutation(currentSystem, type, payload, contract);
      return;
    }
    if (type === contract.semanticCommands.settingsImportFree) {
      const definitions = await optionDefinitions();
      command.payload = {
        ...payload,
        values: createFreeImportValues(
          store,
          payload.values,
          definitions,
        ),
      };
      return;
    }
    if (type === contract.semanticCommands.settingsImport) {
      const imported = payload.values ?? {};
      if (Object.hasOwn(imported, getConst.optionsState)) {
        const definitions = await optionDefinitions();
        assertTweakTransitions(
          currentOptions,
          objectAt(imported, getConst.optionsState),
        );
        assertSearchTransitions(
          currentOptions,
          objectAt(imported, getConst.optionsState),
        );
        assertAllFeaturesTransitions(
          currentOptions,
          objectAt(imported, getConst.optionsState),
          definitions,
        );
      }
      if (Object.hasOwn(imported, getConst.system)) {
        assertImportedSystemTransitions(
          currentSystem,
          objectAt(imported, getConst.system),
        );
      }
      if (Object.hasOwn(imported, getConstNotSyncing.notSyncingState)) {
        assertSettingsProtectionActivation(
          currentLocal,
          objectAt(imported, getConstNotSyncing.notSyncingState)[
            getConstNotSyncing.settingsProtectionConfig
          ],
        );
      }
      return;
    }
    if (type === contract.semanticCommands.migrationApplyPlan) {
      const writes = payload.writes ?? {};
      const definitions = await optionDefinitions();
      const baseline = createMigrationBaseline(store, payload, definitions);
      if (Object.hasOwn(writes, getConst.optionsState)) {
        assertTweakTransitions(
          baseline.currentOptions,
          objectAt(writes, getConst.optionsState),
        );
        assertSearchTransitions(
          baseline.currentOptions,
          objectAt(writes, getConst.optionsState),
        );
        assertAllFeaturesTransitions(
          baseline.currentOptions,
          objectAt(writes, getConst.optionsState),
          definitions,
        );
      }
      if (Object.hasOwn(writes, getConst.system)) {
        assertImportedSystemTransitions(
          baseline.currentSystem,
          objectAt(writes, getConst.system),
        );
      }
      if (Object.hasOwn(writes, getConstNotSyncing.notSyncingState)) {
        assertSettingsProtectionActivation(
          baseline.currentLocal,
          objectAt(writes, getConstNotSyncing.notSyncingState)[
            getConstNotSyncing.settingsProtectionConfig
          ],
        );
      }
    }
  }

  async function checkIntent(intent, details = {}, access = null) {
    const store = await readState();
    if (access ? access.allowed : isEntitled(store)) {
      return { ok: true, allowed: true, bypass: access?.reason ?? "plus" };
    }

    if (intent === plusContract.intents.createPreset) {
      const count = store[getConst.environmentState]?.environments?.length ?? 0;
      if (count >= plusContract.limits.presets) {
        plusRequired(plusContract.features.presets, "preset_limit", {
          limit: plusContract.limits.presets,
          currentCount: count,
        });
      }
    } else if (
      intent === plusContract.intents.addPresetOptimizationSchedule
    ) {
      plusRequired(
        plusContract.features.presetOptimization,
        "new_optimization_schedule",
      );
    } else if (intent === plusContract.intents.openPresetOptimization) {
      const optimization = store[getConst.environmentOptimizationSettings] ?? {};
      const active =
        (
          optimization.onYouTubeOpen?.mode !== undefined &&
          optimization.onYouTubeOpen.mode !== ENVIRONMENT_OPEN_MODES.keep
        ) ||
        (
          Array.isArray(optimization.scheduleRules) &&
          optimization.scheduleRules.length > 0
        );
      if (!active) {
        plusRequired(plusContract.features.presetOptimization, "activation");
      }
    } else if (intent === plusContract.intents.openEntryConfirmation) {
      const ui = objectAt(objectAt(store, getConst.system), getConst.extensionUiState);
      if (ui[getConst.entryConfirmationToggleFeature] !== true) {
        plusRequired(plusContract.features.entryConfirmation, "activation");
      }
    } else if (intent === plusContract.intents.openSessionDurations) {
      const ui = objectAt(objectAt(store, getConst.system), getConst.extensionUiState);
      if (ui[getConst.sessionDurationToggleFeature] !== true) {
        plusRequired(plusContract.features.sessionDurations, "activation");
      }
    } else if (intent === plusContract.intents.openSettingsProtection) {
      const local = objectAt(store, getConstNotSyncing.notSyncingState);
      if (local[getConstNotSyncing.settingsProtectionConfig]?.active !== true) {
        plusRequired(plusContract.features.settingsProtection, "activation");
      }
    }
    return { ok: true, allowed: true };
  }

  // Only native evidence can authorize Safari. Never trust an imported or stale
  // browser-local Pro mirror. This gate covers local features only; Summary and
  // cloud sync continue to use their independent server authorization.
  async function withNativeAccess(operation) {
    if (!isSafari()) return operation(null);
    let native;
    try { native = await readNativeEntitlement(); } catch { /* Recover below. */ }
    const localAccess = native?.localAccess ?? "unavailable";
    const access = {
      allowed: native?.isPRO === true || ["legacy", "paidDistribution"].includes(localAccess),
      reason: native?.isPRO === true ? "plus" : localAccess,
    };
    try { return await operation(access); }
    catch (error) {
      // Free edits and disabling remain available. Only a rejected expansion
      // needs purchase recovery; failed verification is not a confirmed Free user.
      if (error?.message === plusContract.errors.required && localAccess === "unavailable") {
        const unavailable = new Error("native_entitlement_unavailable");
        unavailable.publicDetails = error.publicDetails;
        throw unavailable;
      }
      throw error;
    }
  }

  return Object.freeze({
    beforeMutation(command, context = {}, view = repository) {
      if (BACKGROUND_BYPASS_SOURCES.has(context.source) ||
          command?.operation !== contract.operations.semantic ||
          !gatedCommands.has(command.command)) return Promise.resolve();
      return withNativeAccess(access => beforeMutation(command, context, view, access));
    },
    checkIntent(intent, details = {}) {
      return withNativeAccess(access => checkIntent(intent, details, access));
    },
  });
}
