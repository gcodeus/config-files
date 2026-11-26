/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function installSummaryAuthMessages(root) {
  root.UnTrapShared ??= {};
  if (root.UnTrapShared.summaryAuthMessages) return;

  root.UnTrapShared.summaryAuthMessages = Object.freeze({
    action: "untrapSummaryAuth",
    commands: Object.freeze({
      openPopup: "openPopup",
      getStatus: "getStatus",
      consumeNavigationIntent: "consumeNavigationIntent",
    }),
    navigationIntent: Object.freeze({
      route: "proLoginScreen",
      source: "video_summary",
      maxAgeMs: 30_000,
    }),
  });
})(globalThis);
