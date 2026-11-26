/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// COMPATIBILITY LAYER ONLY
// Source of truth lives in shared/storage/storageMutations.js*
// DO NOT ADD NEW LOGIC HERE MANUALLY
// Update shared/storage/storageMutations.js first, then sync this adapter if still needed

function createStorageMutations({ storageService }) {
  const patchTimerState = (payload, { sync = false } = {}) =>
    storageService.executeSemantic(
      storageService.semanticCommands.timerPatchState,
      payload,
      { sync },
    );

  return {
    // ─── Auth / Session ───────────────────────────────────────────────

    async clearAuthSession() {
      await storageService.executeSemantic(
        storageService.semanticCommands.authClearSession,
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

    // ─── Sync metadata ────────────────────────────────────────────────

    async setLastSyncingDate(lastSyncingDate) {
      await storageService.executeSemantic(
        storageService.semanticCommands.preferenceSetLocal,
        { key: getConstNotSyncing.lastSyncingDateData, value: lastSyncingDate },
      );
    },

    async resetLastSyncingDate() {
      await this.setLastSyncingDate("0");
    },

    async setCloudSyncingState(value) {
      await storageService.executeSemantic(
        storageService.semanticCommands.preferenceSetLocal,
        { key: getConstNotSyncing.isCloudSyncingData, value },
      );
    },

    // ─── Options payload ──────────────────────────────────────────────

    async applyOptionsPayload(payload, { sync = false } = {}) {
      await storageService.executeSemantic(
        storageService.semanticCommands.optionApplyValues,
        { values: payload },
        { sync },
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

    // ─── Popup Timer ───────────────────────────────────────────────

    async applyTimerTransition(transition, payload = {}) {
      await storageService.executeSemantic(
        storageService.semanticCommands.timerApplyTransition,
        { transition, ...payload },
        { sync: true },
      );
    },

    async setEntryConfirmationSessionState(patch) {
      await this.patchEntryConfirmationSettings(
        patch[getConst.entryConfirmationData] ?? {},
      );
    },

    async setEntryConfirmatLastedTime(value) {
      await patchTimerState({
        localPatch: {
          [getConstNotSyncing.entryConfiramationSessionLastedTime]: value,
        },
      });
    },

    async setEntryConfirmationSessionStartedTime(value) {
      await patchTimerState({
        localPatch: {
          [getConstNotSyncing.entryConfirmationSessionStartedTime]: value,
        },
      });
    },

    async setSessionDurationLastedTime(value) {
      await patchTimerState({
        localPatch: {
          [getConstNotSyncing.sessionDurationLastedTime]: value,
        },
      });
    },

    async setBreakSessionLastedTime(value) {
      await patchTimerState({
        localPatch: {
          [getConstNotSyncing.breakSessionLastedTime]: value,
        },
      });
    },

    async setSessionDurationState(patch) {
      await this.patchSessionDurationSettings(
        patch[getConst.sessionDurationData] ?? {},
      );
    },

    async setExtensionLastedTime(value, { isBlock = true } = {}) {
      const key = isBlock
        ? getConstNotSyncing.extensionBlockLastedTime
        : getConstNotSyncing.extensionEnableLastedTime;

      await patchTimerState({ localPatch: { [key]: value } });
    },

    async setExtensionEnabledState({ isBlock = true } = {}) {
      if (isBlock) {
        await patchTimerState({
          localPatch: {
            [getConstNotSyncing.extensionIsEnabledData]: true,
            [getConstNotSyncing.extensionBlockTime]: 0,
            [getConstNotSyncing.extensionBlockLastedTime]: 0,
          },
        });

        globalThis.stopBlockExtensionTimer?.();
      } else {
        await patchTimerState({
          localPatch: {
            [getConstNotSyncing.extensionIsEnabledData]: false,
            [getConstNotSyncing.extensionEnableTime]: 0,
            [getConstNotSyncing.extensionEnableLastedTime]: 0,
          },
        });
        globalThis.stopEnableExtensionTimer?.();
      }
    },

    async setActiveSessionStartedTime(value) {
      await patchTimerState({
        localPatch: {
          [getConstNotSyncing.activeSessionStartedTime]: value,
        },
      });
    },

    async setBreakSessionStartedTime(value) {
      await patchTimerState({
        localPatch: {
          [getConstNotSyncing.breakSessionStartedTime]: value,
        },
      });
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

    // ─── Generic state patchers ───────────────────────────────────────

    // ─── Summarize ───────────────────────────────────────────────

    async setSummarizePickedTab(tabId) {
      await storageService.executeSemantic(
        storageService.semanticCommands.summarizePatchState,
        {
          patch: {
          [getConst.pickedTab]: tabId,
          },
        },
        { sync: true },
      );
    },

    async patchSummarizeWindowState(patch, { sync = false } = {}) {
      await storageService.executeSemantic(
        storageService.semanticCommands.summarizePatchState,
        { patch },
        { sync },
      );
    },

    async setOptionValue({ id, newValue }) {
      await storageService.executeSemantic(
        storageService.semanticCommands.optionSetValue,
        { id, value: newValue },
        { sync: true },
      );
    },

    async setSummarizeWindowVisibility(value) {
      await storageService.executeSemantic(
        storageService.semanticCommands.summarizePatchState,
        {
          patch: {
          [getConst.isShowSummarizeWindow]: value,
          },
        },
        { sync: true },
      );
    },

    // ─── Other ───────────────────────────────────────────────

    async shortCutHandler(isEnableExtensionData) {
      await storageService.executeSemantic(
        storageService.semanticCommands.extensionSetEnabled,
        { enabled: !isEnableExtensionData },
      );
    },
  };
}
