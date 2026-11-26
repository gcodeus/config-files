/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/**
 * Stable contract shared by the top-frame and minimal iframe runtimes.
 * Keep this file dependency-free and first in the content-script sequence.
 */
(function installRuntimeContract(root) {
  root.browser ??= root.chrome;
  if (root.UnTrapRuntimeContract) return;

  root.UnTrapRuntimeContract = Object.freeze({
    contractVersion: 1,
    snapshotKey: "untrap_runtime_snapshot",
    flags: Object.freeze({
      videoQuality: "untrap_global_video_quality",
      showNativePlayer: "untrap_global_show_native_video_player",
      skipVideoAds: "untrap_global_skip_video_ads",
      disableAutoplay: "untrap_global_disable_video_autoplay",
    }),
  });
})(globalThis);
