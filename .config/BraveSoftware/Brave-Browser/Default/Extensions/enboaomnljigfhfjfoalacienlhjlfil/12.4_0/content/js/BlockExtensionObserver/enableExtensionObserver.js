/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

let enableExtensionTimer;

function stopEnableExtensionTimer() {
  enableExtensionTimer?.stop();
}

(function () {
  const diagnostics = globalThis.UnTrapContentDiagnostics;
  const durationKey = getConstNotSyncing.extensionEnableTime;
  const elapsedKey = getConstNotSyncing.extensionEnableLastedTime;

  diagnostics?.start("extensionEnableTimer");

  enableExtensionTimer = contentTimerService.createElapsedTimer({
    diagnosticFeature: "extensionEnableTimer",
    async load() {
      diagnostics?.count("extensionEnableTimer", "storageReads");
      const result = await storageService.get(
        getConstNotSyncing.notSyncingState,
      );
      const state = result[getConstNotSyncing.notSyncingState] ?? {};

      return {
        durationSeconds: getSecondsFromMinutes(state[durationKey]),
        elapsedSeconds: state[elapsedKey],
      };
    },
    async persist(elapsedSeconds) {
      await storageMutations.setExtensionLastedTime(elapsedSeconds, {
        isBlock: false,
      });
    },
    async complete() {
      await storageMutations.setExtensionEnabledState({ isBlock: false });
    },
  });

  void enableExtensionTimer.start();

  browser.runtime.onMessage.addListener((message) => {
    if (message.action === "startEnableExtension") {
      void enableExtensionTimer.start();
    } else if (message.action === "stopEnableTimer") {
      void storageMutations.setExtensionEnabledState({ isBlock: false });
    }
  });
})();
