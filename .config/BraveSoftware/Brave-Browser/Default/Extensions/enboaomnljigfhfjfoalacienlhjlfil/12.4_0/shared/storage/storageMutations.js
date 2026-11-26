/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst, getConstNotSyncing } from "../constants/storageKeys.js";

export function createStorageMutations({ storageService }) {
  async function patchTimerState(payload, { sync = false } = {}) {
    await storageService.executeSemantic(
      storageService.semanticCommands.timerPatchState,
      payload,
      { sync },
    );
  }

  return {
    // ─── Auth / Session ───────────────────────────────────────────────

    async setIsUserPro(value) {
      await storageService.executeSemantic(
        storageService.semanticCommands.authSetProStatus,
        { isUserPro: Boolean(value) },
      );
    },

    async clearAuthSession() {
      await storageService.executeSemantic(
        storageService.semanticCommands.authClearSession,
      );
    },

    async setTokenIdentity({ email, uuid, isUserPro }) {
      await storageService.executeSemantic(
        storageService.semanticCommands.authSetTokenIdentity,
        { email, uuid, isUserPro: Boolean(isUserPro) },
      );
    },

    // ─── USERS ─────────────────────────────────────────────────────────

    async setUserName(email) {
      await storageService.executeSemantic(
        storageService.semanticCommands.authSetUserName,
        { email },
      );
    },

    // ─── UUID ─────────────────────────────────────────────────────────

    async setUserUuid(uuid, { sync = false } = {}) {
      await storageService.executeSemantic(
        storageService.semanticCommands.authSetUuid,
        { uuid },
        { sync },
      );
    },

    async clearUserUuid() {
      await this.setUserUuid("", { sync: false });
    },

    // ─── Verification ─────────────────────────────────────────────────

    async setVerificationState({ email, challengeId, expiresAt, type }) {
      await storageService.executeSemantic(
        storageService.semanticCommands.authSetVerificationState,
        { email, challengeId, expiresAt, type },
      );
    },

    async clearVerificationState() {
      await storageService.executeSemantic(
        storageService.semanticCommands.authClearVerificationState,
      );
    },

    // ─── Sync metadata ────────────────────────────────────────────────

    async setLastSyncingDate(lastSyncingDate) {
      await this.setLocalPreference(
        getConstNotSyncing.lastSyncingDateData,
        lastSyncingDate,
      );
    },

    async resetLastSyncingDate() {
      await this.setLastSyncingDate("0");
    },

    async setCloudSyncingState(value) {
      await this.setLocalPreference(
        getConstNotSyncing.isCloudSyncingData,
        value,
      );
    },

    // ─── Options payload ──────────────────────────────────────────────

    async applyOptionsPayload(
      payload,
      { sync = false, rebuildRuntime = false } = {},
    ) {
      return await storageService.executeSemantic(
        storageService.semanticCommands.optionApplyValues,
        { values: payload },
        { sync, rebuildRuntime },
      );
    },

    async replaceOptionsCatalog({ desktop, mobile }) {
      await storageService.executeSemantic(
        storageService.semanticCommands.catalogReplace,
        { desktop, mobile },
      );
    },

    async applyOptionsFromSerializedString(
      serializedOptions,
      { sync = false } = {},
    ) {
      const optionsArray = JSON.parse(serializedOptions);

      const payload = {};
      for (const object of optionsArray) {
        payload[object.id] = object.value;
      }

      await storageService.executeSemantic(
        storageService.semanticCommands.optionApplyValues,
        { values: payload },
        { sync },
      );
    },

    // ─── Presets ─────────────────────────────────────────────────────

    async switchEnvironment(id, activation = {}) {
      await storageService.executeSemantic(
        storageService.semanticCommands.environmentSwitch,
        { id, ...activation },
        { sync: true },
      );
    },

    async createEnvironment({ name, sourceEnvironmentId = null }) {
      await storageService.executeSemantic(
        storageService.semanticCommands.environmentCreate,
        { name, sourceEnvironmentId },
        { sync: true },
      );
    },

    async updateEnvironmentMetadata({ id, name }) {
      await storageService.executeSemantic(
        storageService.semanticCommands.environmentUpdateMetadata,
        { id, name },
        { sync: true },
      );
    },

    async updateEnvironmentSessionDefaults({ id, sessionDefaults }) {
      await storageService.executeSemantic(
        storageService.semanticCommands.environmentUpdateSessionDefaults,
        { id, sessionDefaults },
        { sync: true },
      );
    },

    async deleteEnvironment(id) {
      await storageService.executeSemantic(
        storageService.semanticCommands.environmentDelete,
        { id },
        { sync: true },
      );
    },

    async setEnvironmentOpenBehavior({ mode, environmentId = null }) {
      await storageService.executeSemantic(
        storageService.semanticCommands.environmentOptimizationSetOpen,
        { mode, environmentId },
        { sync: true },
      );
    },

    async createEnvironmentSchedule(rule) {
      await storageService.executeSemantic(
        storageService.semanticCommands.environmentScheduleCreate,
        rule,
        { sync: true },
      );
    },

    async updateEnvironmentSchedule(rule) {
      await storageService.executeSemantic(
        storageService.semanticCommands.environmentScheduleUpdate,
        rule,
        { sync: true },
      );
    },

    async deleteEnvironmentSchedule(id) {
      await storageService.executeSemantic(
        storageService.semanticCommands.environmentScheduleDelete,
        { id },
        { sync: true },
      );
    },

    // ─── Generic state patchers ───────────────────────────────────────

    async setShortcut(shortcut) {
      await storageService.executeSemantic(
        storageService.semanticCommands.shortcutSet,
        { shortcut },
        { sync: true },
      );
    },

    async setTemporaryBlocking(payload) {
      await storageService.executeSemantic(
        storageService.semanticCommands.blockingSetTemporary,
        payload,
        { sync: true },
      );
    },

    async setScheduleBlocking(payload) {
      await storageService.executeSemantic(
        storageService.semanticCommands.blockingSetSchedule,
        payload,
        { sync: true },
      );
    },

    async setPasswordLock(payload) {
      await storageService.executeSemantic(
        storageService.semanticCommands.blockingSetPasswordLock,
        payload,
        { sync: true },
      );
    },

    async setPasswordReset(payload) {
      await storageService.executeSemantic(
        storageService.semanticCommands.blockingSetPasswordReset,
        payload,
        { sync: true },
      );
    },

    async setDisableExtensionLock(payload) {
      await storageService.executeSemantic(
        storageService.semanticCommands.blockingSetDisableLock,
        payload,
        { sync: true },
      );
    },

    async configureSettingsProtection(payload) {
      await storageService.executeSemantic(
        storageService.semanticCommands.settingsProtectionConfigure,
        payload,
      );
    },

    async transitionSettingsProtectionRecovery(payload) {
      await storageService.executeSemantic(
        storageService.semanticCommands.settingsProtectionRecovery, payload,
      );
    },

    async migrateLegacySettingsProtection() {
      const result = await storageService.get(getConst.system);
      const system = result[getConst.system] ?? {};
      const ui = system[getConst.extensionUiState] ?? {};
      const page = system[getConst.youtubePageState] ?? {};
      const needsSync = [
        getConst.passwordLockingIsActiveData,
        getConst.passwordLockingPasswordData,
        getConst.passwordLockingPromptData,
        getConst.passwordLockingResetIsActiveData,
        getConst.passwordLockingResetPeriodData,
        getConst.passwordLockingResetFinalDateData,
        getConst.passwordLockToogleFeature,
        getConst.lockDisableExtensionToogleFeature,
        getConst.lockedDisableExtensionPromt,
      ].some((key) => key in ui) ||
        page[getConst.youtubeBlockingTemporaryBlockExtensionData] === true ||
        page[getConst.youtubeBlockingScheduleBlockExtensionData] === true;
      await storageService.executeSemantic(
        storageService.semanticCommands.settingsProtectionMigrateLegacy,
        {},
        { sync: needsSync },
      );
    },

    async configureEntryConfirmation({ settings, enabled }) {
      await storageService.executeSemantic(
        storageService.semanticCommands.featureConfigureEntryConfirmation,
        { settings, enabled },
        { sync: true },
      );
    },

    async configureSessionDuration({ settings, enabled }) {
      await storageService.executeSemantic(
        storageService.semanticCommands.featureConfigureSessionDuration,
        { settings, enabled },
        { sync: true },
      );
    },

    async patchEntryConfirmationSettings(settings, { sync = true } = {}) {
      await storageService.executeSemantic(
        storageService.semanticCommands.featurePatchEntryConfirmation,
        { settings },
        { sync },
      );
    },

    async patchSessionDurationSettings(settings, { sync = true } = {}) {
      await storageService.executeSemantic(
        storageService.semanticCommands.featurePatchSessionDuration,
        { settings },
        { sync },
      );
    },

    async setContentFilterConfig(config) {
      await storageService.executeSemantic(
        storageService.semanticCommands.contentFilterSetConfig,
        { config },
        { sync: true },
      );
    },

    async replaceContentFilterRules(key, rules, expectedRules) {
      await storageService.executeSemantic(
        storageService.semanticCommands.contentFilterReplaceRules,
        { key, rules, expectedRules },
        { sync: true },
      );
    },

    async addContentFilterRules(key, rules) {
      await storageService.executeSemantic(
        storageService.semanticCommands.contentFilterAddRules,
        { key, rules },
        { sync: true },
      );
    },

    async configureExtensionEntry({ settings, enabled }) {
      await storageService.executeSemantic(
        storageService.semanticCommands.featureConfigureExtensionEntry,
        { settings, enabled },
        { sync: true },
      );
    },

    async setLocalPreference(key, value) {
      await storageService.executeSemantic(
        storageService.semanticCommands.preferenceSetLocal,
        { key, value },
      );
    },

    async setUiPreference(key, value) {
      await storageService.executeSemantic(
        storageService.semanticCommands.preferenceSetUi,
        { key, value },
        { sync: true },
      );
    },

    // ─── Options ───────────────────────────────────────

    async setOptionValue({ id, newValue }) {
      return await storageService.executeSemantic(
        storageService.semanticCommands.optionSetValue,
        { id, value: newValue },
        { sync: true },
      );
    },

    // ─── Summary ───────────────────────────────────────

    async patchSummarizeWindowState(patch, { sync = false } = {}) {
      await storageService.executeSemantic(
        storageService.semanticCommands.summarizePatchState,
        { patch },
        { sync },
      );
    },

    async setSummarizePickedTab(tabId) {
      await this.patchSummarizeWindowState(
        { [getConst.pickedTab]: tabId },
        { sync: true },
      );
    },

    // ─── Timer ───────────────────────────────────────

    async applyTimerTransition(transition, payload = {}) {
      if (!storageService.executeSemantic) {
        throw new Error("storage_semantic_mutations_unavailable");
      }
      await storageService.executeSemantic(
        storageService.semanticCommands.timerApplyTransition,
        { transition, ...payload },
        { sync: true },
      );
    },

    async setExtensionLastedTime(value, { isBlock = true } = {}) {
      const key = isBlock
        ? getConstNotSyncing.extensionBlockLastedTime
        : getConstNotSyncing.extensionEnableLastedTime;

      const localPatch = { [key]: value };
      await patchTimerState({ localPatch });
    },

    async setEntryConfirmationSessionState(patch) {
      await this.patchEntryConfirmationSettings(
        patch[getConst.entryConfirmationData] ?? {},
      );
    },

    async setEntryConfirmationSessionStartedTime(value) {
      const localPatch = {
        [getConstNotSyncing.entryConfirmationSessionStartedTime]: value,
      };
      await patchTimerState({ localPatch });
    },

    async setSessionDurationLastedTime(value) {
      const localPatch = {
        [getConstNotSyncing.sessionDurationLastedTime]: value,
      };
      await patchTimerState({ localPatch });
    },

    async setBreakSessionLastedTime(value) {
      const localPatch = {
        [getConstNotSyncing.breakSessionLastedTime]: value,
      };
      await patchTimerState({ localPatch });
    },

    async setActiveSessionStartedTime(value) {
      const localPatch = {
        [getConstNotSyncing.activeSessionStartedTime]: value,
      };
      await patchTimerState({ localPatch });
    },

    async setBreakSessionStartedTime(value) {
      const localPatch = {
        [getConstNotSyncing.breakSessionStartedTime]: value,
      };
      await patchTimerState({ localPatch });
    },

    async setSessionDurationState(patch) {
      await this.patchSessionDurationSettings(
        patch[getConst.sessionDurationData] ?? {},
      );
    },

    // ─── Other ───────────────────────────────────────

    async setExtensionTheme(value) {
      await this.setLocalPreference(
        getConstNotSyncing.extensionThemeData,
        value,
      );
    },

    async setExtensionLanguage(value) {
      await this.setLocalPreference(
        getConstNotSyncing.extensionLanguage,
        value,
      );
    },

    async setMyOtherAppsData(value) {
      await storageService.executeSemantic(
        storageService.semanticCommands.sharedSetOtherApps,
        { value },
        { sync: true },
      );
    },

    async setProPlanRedirect() {
      await this.setLocalPreference(
        getConstNotSyncing.isGetUnlimitedProPlanNonAuth,
        true,
      );
    },

    async setCurrentSettingsReleaseVersion(version) {
      await storageService.executeSemantic(
        storageService.semanticCommands.metaSetSettingsRelease,
        { version },
      );
    },
  };
}
