/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// Redirect Home To

function safe_redirectHomeTo(redirectValue, expectedUrl = location.href) {
  if (location.href !== expectedUrl) return;
  const url = new URL(expectedUrl);
  if (url.pathname !== "/") return;

  if (url.hostname === "www.youtube.com") {
    if (redirectValue == "subscriptions") {
      window.location.replace("https://www.youtube.com/feed/subscriptions");
    } else if (redirectValue == "trending") {
      window.location.replace("https://www.youtube.com/feed/trending");
    } else if (redirectValue == "history") {
      window.location.replace("https://www.youtube.com/feed/history");
    } else if (redirectValue == "watch_later") {
      window.location.replace("https://www.youtube.com/playlist?list=WL");
    } else if (redirectValue == "liked") {
      window.location.replace("https://www.youtube.com/playlist?list=LL");
    } else if (redirectValue == "library") {
      window.location.replace("https://www.youtube.com/feed/you");
    }
  } else if (url.hostname === "m.youtube.com") {
    if (redirectValue == "subscriptions") {
      window.location.replace("https://m.youtube.com/feed/subscriptions");
    } else if (redirectValue == "trending") {
      window.location.replace("https://m.youtube.com/feed/trending");
    } else if (redirectValue == "history") {
      window.location.replace("https://m.youtube.com/feed/history");
    } else if (redirectValue == "watch_later") {
      window.location.replace("https://m.youtube.com/playlist?list=WL");
    } else if (redirectValue == "liked") {
      window.location.replace("https://www.youtube.com/playlist?list=LL");
    } else if (redirectValue == "library") {
      window.location.replace("https://m.youtube.com/feed/you");
    }
  }
}

// MARK: - Entry Point

function homePageIsOpened() {
  const enteredUrl = location.href;
  runtimeSnapshotService.ready.then(() => {
    const { flags = {} } = runtimeSnapshotService.getCurrent() ?? {};
    // Redirect Home To
    const redirect_home_to = flags["untrap_redirect_home_to"] ?? "home";
    if (redirect_home_to != "home" && redirect_home_to != "search") {
      safe_redirectHomeTo(redirect_home_to, enteredUrl);
    }
  });
}
