/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function installShortcutsListener() {
  let pressedKeys = [];
  let toggleQueue = Promise.resolve();

  function arraysAreEqualIgnoreCase(left, right) {
    if (!Array.isArray(left) || left.length !== right.length ||
        !left.every(key => typeof key === "string")) return false;
    const normalizedLeft = left.map(key => key.toLowerCase()).sort();
    const normalizedRight = right.map(key => key.toLowerCase()).sort();
    return normalizedLeft.every((key, index) => key === normalizedRight[index]);
  }

  document.addEventListener("keydown", event => {
    if (!pressedKeys.includes(event.key)) pressedKeys.push(event.key);
  });

  window.addEventListener("blur", () => { pressedKeys = []; });

  document.addEventListener("keyup", () => {
    if (pressedKeys.length === 0) return;
    // Consume the chord before any asynchronous storage access. Both key-up
    // events can arrive while a read is pending, and the next chord may start.
    const chord = pressedKeys;
    pressedKeys = [];
    toggleQueue = toggleQueue.then(async () => {
      const {
        [getConst.system]: systemState = {},
        [getConstNotSyncing.notSyncingState]: notSyncingState = {},
      } = await storageService.get([
        getConst.system,
        getConstNotSyncing.notSyncingState,
      ]);
      const shortcut = systemState[getConst.sharedState]?.[getConst.shortcuts[0]];
      const enabled = notSyncingState[getConstNotSyncing.extensionIsEnabledData] ?? true;
      if (typeof enabled === "boolean" && arraysAreEqualIgnoreCase(shortcut, chord)) {
        await storageMutations.shortCutHandler(enabled);
      }
    }).catch(error => {
      if (error?.message !== "settings_protection_required") {
        console.error("Unable to toggle UnTrap from the shortcut", error);
      }
    });
  });
})();
