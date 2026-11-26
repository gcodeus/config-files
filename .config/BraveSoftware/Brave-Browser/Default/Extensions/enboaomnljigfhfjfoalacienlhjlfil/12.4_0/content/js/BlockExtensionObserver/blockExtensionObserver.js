/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

let blockExtensionTimer;

function stopBlockExtensionTimer() {
  blockExtensionTimer?.stop();
}

(function () {
  const diagnostics = globalThis.UnTrapContentDiagnostics;
  const durationKey = getConstNotSyncing.extensionBlockTime;
  const elapsedKey = getConstNotSyncing.extensionBlockLastedTime;

  diagnostics?.start("extensionBlockTimer");

  blockExtensionTimer = contentTimerService.createElapsedTimer({
    diagnosticFeature: "extensionBlockTimer",
    async load() {
      diagnostics?.count("extensionBlockTimer", "storageReads");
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
        isBlock: true,
      });
    },
    async complete() {
      await storageMutations.setExtensionEnabledState({ isBlock: true });
    },
  });

  void blockExtensionTimer.start();

  browser.runtime.onMessage.addListener((message) => {
    if (message.action === "startBlockingExtension") {
      void blockExtensionTimer.start();
    } else if (message.action === "stopBlockingTimer") {
      void storageMutations.setExtensionEnabledState({ isBlock: true });
    }
  });
})();
