/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// Redirect Shorts

function safe_redirectShorts(expectedUrl = location.href) {
  // Settings can arrive after the user has already left this Shorts route.
  if (location.href !== expectedUrl) return;

  const url = new URL(expectedUrl);
  const videoId = url.pathname.match(/^\/shorts\/([A-Za-z0-9_-]{11})\/?$/)?.[1];
  if (
    !videoId ||
    !["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname) ||
    !["https:", "http:"].includes(url.protocol)
  ) return;

  url.pathname = "/watch";
  url.searchParams.set("v", videoId);
  window.location.replace(url.toString());
}

// MARK: - Entry Point

function shortsPageIsOpened() {
  const enteredUrl = location.href;
  runtimeSnapshotService.ready.then(() => {
    const { flags = {} } = runtimeSnapshotService.getCurrent() ?? {};
    const isShortNeedRedirect =
      flags["untrap_redirect_shorts_to_exclude_player"] ?? false;
    // Redirect Shorts
    if (isShortNeedRedirect) {
      safe_redirectShorts(enteredUrl);
    }
  });
}
