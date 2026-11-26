/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function installEnvironmentOptimizationMessages(root) {
  root.UnTrapShared ??= {};
  if (root.UnTrapShared.environmentOptimizationMessages) return;

  root.UnTrapShared.environmentOptimizationMessages = Object.freeze({
    sessionStart: "untrapEnvironmentSessionStart",
    selectEnvironment: "untrapEnvironmentSessionChoice",
    startSession: "untrapStartEnvironmentSession",
    saveSessionDefaults: "untrapSaveEnvironmentSessionDefaults",
    sessionActivity: "untrapEnvironmentSessionActivity",
  });
})(globalThis);
