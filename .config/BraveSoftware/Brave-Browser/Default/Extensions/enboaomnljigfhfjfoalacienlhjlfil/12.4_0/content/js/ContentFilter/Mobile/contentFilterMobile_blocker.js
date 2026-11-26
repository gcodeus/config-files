/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 */

const mobileContentFilterRuntime =
  globalThis.UnTrapContentRuntime.createContentFilterRuntime({
    featureId: "contentFilterMobile",
    classifyElement(element) {
      const tagName = element.tagName.toLowerCase();
      if (tagName.includes("comment") || element.querySelector(".comment-content")) {
        return "comment";
      }
      if (tagName.includes("post") || element.querySelector("a[href*='post/']")) {
        return "post";
      }
      if (
        element.querySelector("a[href*='watch?v']") ||
        element.querySelector("a[href*='shorts/']") ||
        element.querySelector("a[href*='playlist?list']") ||
        element.tagName.toLowerCase() === "ytm-compact-channel-renderer" ||
        element.querySelector(
          "yt-lockup-metadata-view-model .ytContentMetadataViewModelMetadataRow > span:first-child",
        )
      ) {
        return "card";
      }
      return null;
    },
  });

function filterYouTubeContent(element) {
  if (element) mobileContentFilterRuntime.hideElement(element);
  else mobileContentFilterRuntime.scheduleFilter();
}

function restoreYouTubeContent(element) {
  mobileContentFilterRuntime.restoreElement(element);
}
