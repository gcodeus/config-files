/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import {
  getConst,
  getConstNotSyncing,
} from "../../shared/constants/storageKeys.js";
import {
  SETTINGS_PROTECTION_DURATIONS,
  SETTINGS_PROTECTION_METHODS,
  SETTINGS_PROTECTION_MIN_CREDENTIAL_LENGTH,
  SETTINGS_PROTECTION_SCOPES,
  normalizeSettingsProtectionConfig,
} from "../../shared/settingsProtection/settingsProtectionContract.js";
import { verifySettingsProtectionCredential } from "../../shared/settingsProtection/settingsProtectionCrypto.js";

const CHALLENGE_TTL_MS = 2 * 60 * 1000;
const SINGLE_GRANT_TTL_MS = 5 * 1000;
const FIVE_MINUTE_GRANT_TTL_MS = 5 * 60 * 1000;

function objectAt(store, key) {
  const value = store[key];
  return value && typeof value === "object" && !Array.isArray(value)
    ? value
    : {};
}

function randomToken(cryptoApi = globalThis.crypto) {
  if (typeof cryptoApi?.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }
  const bytes = cryptoApi.getRandomValues(new Uint8Array(24));
  return [...bytes]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function currentBlockingState(store) {
  const system = objectAt(store, getConst.system);
  return {
    local: objectAt(store, getConstNotSyncing.notSyncingState),
    page: objectAt(system, getConst.youtubePageState),
  };
}

function configFromStore(store) {
  const local = objectAt(store, getConstNotSyncing.notSyncingState);
  const stored = local[getConstNotSyncing.settingsProtectionConfig];
  if (stored?.version) return normalizeSettingsProtectionConfig(stored);

  const system = objectAt(store, getConst.system);
  const ui = objectAt(system, getConst.extensionUiState);
  const legacyPassword = ui[getConst.passwordLockingPasswordData];
  if (
    ui[getConst.passwordLockingIsActiveData] === true &&
    typeof legacyPassword === "string" &&
    legacyPassword.length > 0
  ) {
    return {
      ...normalizeSettingsProtectionConfig({
        active: true,
        method: SETTINGS_PROTECTION_METHODS.password,
      }),
      legacyPassword,
    };
  }

  const legacyPhrase = ui[getConst.lockedDisableExtensionPromt];
  if (
    ui[getConst.lockDisableExtensionToogleFeature] === true &&
    typeof legacyPhrase === "string" &&
    legacyPhrase.trim().length >= SETTINGS_PROTECTION_MIN_CREDENTIAL_LENGTH
  ) {
    return normalizeSettingsProtectionConfig({
      active: true,
      method: SETTINGS_PROTECTION_METHODS.phrase,
      phrase: legacyPhrase.trim(),
      scopes: {
        focus: false,
        blocks: false,
        disable: true,
        importReset: false,
        sync: false,
      },
    });
  }

  return normalizeSettingsProtectionConfig(stored);
}

function scopeForMutation(command, contract, store, context, now) {
  if (
    context.source === "background" ||
    command.operation !== contract.operations.semantic
  ) {
    return null;
  }

  const type = command.command;
  const payload = command.payload ?? {};
  const { local, page } = currentBlockingState(store);

  if (type === contract.semanticCommands.settingsProtectionConfigure) {
    return { scope: "settings", action: "settingsProtection" };
  }
  if (type === contract.semanticCommands.settingsProtectionMigrateLegacy) {
    return null;
  }

  if (
    type === contract.semanticCommands.optionSetValue ||
    type === contract.semanticCommands.optionApplyValues ||
    type === contract.semanticCommands.optionApplyFreeBundle ||
    type === contract.semanticCommands.environmentSwitch ||
    type === contract.semanticCommands.environmentCreate ||
    type === contract.semanticCommands.environmentDelete ||
    type === contract.semanticCommands.environmentOptimizationSetOpen ||
    type === contract.semanticCommands.environmentScheduleCreate ||
    type === contract.semanticCommands.environmentScheduleUpdate ||
    type === contract.semanticCommands.environmentScheduleDelete ||
    type === contract.semanticCommands.shortcutSet ||
    type === contract.semanticCommands.contentFilterSetConfig ||
    type === contract.semanticCommands.contentFilterReplaceRules ||
    type === contract.semanticCommands.featureConfigureEntryConfirmation ||
    type === contract.semanticCommands.featureConfigureSessionDuration ||
    type === contract.semanticCommands.featurePatchEntryConfirmation ||
    type === contract.semanticCommands.featurePatchSessionDuration ||
    type === contract.semanticCommands.featureConfigureExtensionEntry
  ) {
    return { scope: SETTINGS_PROTECTION_SCOPES.focus, action: "focusSettings" };
  }

  if (type === contract.semanticCommands.blockingSetTemporary) {
    const currentlyActive =
      page[getConst.youtubeBlockingTemporaryIsActiveData] === true;
    const start = new Date(
      page[getConst.youtubeBlockingTemporaryStartDateData],
    ).getTime();
    const duration = page[getConst.youtubeBlockingTemporaryDurationData];
    const expired =
      Number.isFinite(start) &&
      Number.isFinite(duration) &&
      now >= start + duration * 1000;
    if (payload.active === false && expired) return null;
    return currentlyActive
      ? { scope: SETTINGS_PROTECTION_SCOPES.blocks, action: "temporaryBlock" }
      : null;
  }

  if (type === contract.semanticCommands.blockingSetSchedule) {
    const currentlyActive =
      page[getConst.youtubeBlockingScheduleIsActiveData] === true;
    return currentlyActive
      ? { scope: SETTINGS_PROTECTION_SCOPES.blocks, action: "schedule" }
      : null;
  }

  if (
    type === contract.semanticCommands.timerApplyTransition &&
    context.source === "extension" &&
    ["sessionStartBreak", "sessionSetup", "entryStop"].includes(
      payload.transition,
    )
  ) {
    return { scope: SETTINGS_PROTECTION_SCOPES.blocks, action: "activeSession" };
  }

  if (
    type === contract.semanticCommands.extensionSetEnabled &&
    payload.enabled === false
  ) {
    return { scope: SETTINGS_PROTECTION_SCOPES.disable, action: "disableUnTrap" };
  }

  if (
    type === contract.semanticCommands.timerPatchState &&
    payload.localPatch?.[getConstNotSyncing.extensionIsEnabledData] === false
  ) {
    const completesPlannedEnableWindow =
      context.source === "content" &&
      Number(local[getConstNotSyncing.extensionEnableTime]) > 0 &&
      payload.localPatch[getConstNotSyncing.extensionEnableTime] === 0 &&
      payload.localPatch[getConstNotSyncing.extensionEnableLastedTime] === 0;
    if (completesPlannedEnableWindow) return null;
    return { scope: SETTINGS_PROTECTION_SCOPES.disable, action: "disableUnTrap" };
  }

  if (
    type === contract.semanticCommands.settingsImport ||
    type === contract.semanticCommands.settingsImportFree ||
    type === contract.semanticCommands.factoryReset
  ) {
    return {
      scope: SETTINGS_PROTECTION_SCOPES.importReset,
      action: "resetSettings",
    };
  }

  if (
    type === contract.semanticCommands.preferenceSetLocal &&
    payload.key === getConstNotSyncing.isCloudSyncingData &&
    typeof payload.value === "boolean"
  ) {
    return { scope: SETTINGS_PROTECTION_SCOPES.sync, action: "cloudSync" };
  }

  return null;
}

export class SettingsProtectionRequiredError extends Error {
  constructor(details) {
    super("settings_protection_required");
    this.publicDetails = details;
  }
}

export function getSettingsProtectionIgnoredSyncBindings({
  store,
  descriptors,
}) {
  const config = configFromStore(store);
  if (!config.active) return new Set();

  const protectFocus = config.scopes[SETTINGS_PROTECTION_SCOPES.focus] === true;
  const protectBlocks = config.scopes[SETTINGS_PROTECTION_SCOPES.blocks] === true;
  if (!protectFocus && !protectBlocks) return new Set();

  return new Set(
    descriptors
      .filter((descriptor) => {
        if (protectFocus && descriptor.kind === "option") return true;
        return descriptor.kind === "system" && [
          getConst.extensionUiState,
          getConst.youtubePageState,
        ].includes(descriptor.path[0]);
      })
      .map((descriptor) => descriptor.id),
  );
}

export function createSettingsProtectionGate({
  repository,
  contract,
  clock = { now: () => Date.now() },
  cryptoApi = globalThis.crypto,
}) {
  const challenges = new Map();
  const grants = new Map();

  function prune() {
    const now = clock.now();
    for (const [id, challenge] of challenges) {
      if (challenge.expiresAt <= now) challenges.delete(id);
    }
    for (const [token, grant] of grants) {
      if (grant.expiresAt <= now) grants.delete(token);
    }
  }

  async function loadConfig(repositoryView = repository) {
    const store = await repositoryView.getAll();
    return {
      store,
      config: configFromStore(store),
    };
  }

  function hasGrant(token, scope, context) {
    if (!token || context.source !== "extension") return false;
    const grant = grants.get(token);
    if (!grant || grant.expiresAt <= clock.now()) {
      grants.delete(token);
      return false;
    }
    if (grant.scope !== "all" && grant.scope !== scope) return false;
    if (grant.remainingUses === 1) {
      grants.delete(token);
    } else if (Number.isFinite(grant.remainingUses)) {
      grant.remainingUses -= 1;
    }
    return true;
  }

  async function requireProtection(
    { scope, action, protectionGrant },
    context = {},
    loadedConfig = null,
  ) {
    prune();
    const config = loadedConfig ?? (await loadConfig()).config;
    if (!config.active) return;
    if (scope !== "settings" && config.scopes[scope] !== true) return;
    if (hasGrant(protectionGrant, scope, context)) return;
    if (context.source !== "extension") {
      throw new SettingsProtectionRequiredError({ scope, action });
    }

    const challengeId = randomToken(cryptoApi);
    challenges.set(challengeId, {
      scope,
      expiresAt: clock.now() + CHALLENGE_TTL_MS,
    });
    throw new SettingsProtectionRequiredError({
      challengeId,
      method: config.method,
      phrase: config.method === SETTINGS_PROTECTION_METHODS.phrase
        ? config.phrase
        : "",
      scope,
      action,
    });
  }

  return Object.freeze({
    async beforeMutation(command, context = {}, repositoryView = repository) {
      const { store, config } = await loadConfig(repositoryView);

      const protectedMutation = scopeForMutation(
        command,
        contract,
        store,
        context,
        clock.now(),
      );
      if (!protectedMutation) return;
      await requireProtection({
        ...protectedMutation,
        protectionGrant: command.protectionGrant,
      }, context, config);
    },

    async beforeAction(action, context = {}) {
      await requireProtection({
        scope: action.scope,
        action: action.action,
        protectionGrant: action.protectionGrant,
      }, context);
    },

    async verify({ challengeId, credential }, context = {}) {
      prune();
      if (context.source !== "extension") {
        throw new Error("settings_protection_untrusted_verifier");
      }
      const challenge = challenges.get(challengeId);
      if (!challenge || challenge.expiresAt <= clock.now()) {
        challenges.delete(challengeId);
        return { ok: false, error: "settings_protection_challenge_expired" };
      }

      const { config } = await loadConfig();
      if (!config.active) {
        challenges.delete(challengeId);
        return { ok: false, error: "settings_protection_inactive" };
      }
      const rawCredential = typeof credential === "string" ? credential : "";
      const valid = config.method === SETTINGS_PROTECTION_METHODS.phrase
        ? rawCredential.trim() === config.phrase
        : config.legacyPassword !== undefined
          ? rawCredential === config.legacyPassword
          : await verifySettingsProtectionCredential(
              rawCredential,
              config.verifier,
              cryptoApi,
            );
      if (!valid) {
        return { ok: false, error: "settings_protection_wrong_credential" };
      }

      challenges.delete(challengeId);
      const token = randomToken(cryptoApi);
      grants.set(token, {
        scope: config.unlockDuration === SETTINGS_PROTECTION_DURATIONS.fiveMinutes
          ? "all"
          : challenge.scope,
        remainingUses:
          config.unlockDuration === SETTINGS_PROTECTION_DURATIONS.fiveMinutes
            ? Number.POSITIVE_INFINITY
            : 1,
        expiresAt:
          clock.now() +
          (config.unlockDuration === SETTINGS_PROTECTION_DURATIONS.fiveMinutes
            ? FIVE_MINUTE_GRANT_TTL_MS
            : SINGLE_GRANT_TTL_MS),
      });
      return { ok: true, grant: token };
    },
  });
}
