/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// MARK: - Thumbnail Filters Values

const blurValues = [
  "0",
  "1.25px",
  "2.25px",
  "3px",
  "4.125px",
  "5.625px",
  "7.6875px",
  "10.5px",
  "14.34375px",
  "19.59375px",
  "26.765625px",
  "40.1484375px",
];
const grayscaleValues = [
  "0",
  "0.1",
  "0.2",
  "0.3",
  "0.4",
  "0.5",
  "0.6",
  "0.7",
  "0.8",
  "0.9",
  "1",
];
const opacityValues = [
  "1",
  "0.9",
  "0.8",
  "0.7",
  "0.6",
  "0.5",
  "0.4",
  "0.3",
  "0.2",
  "0.1",
  "0",
];

// MARK: - Thumbnail Filters Ids

const blurFilterId = "untrap_video_card_blur_thumbnail";
const grayscaleFilterId = "untrap_video_card_grayscale_thumbnail";
const opacityFilterId = "untrap_video_card_opacity_thumbnail";

// MARK: - On Page Loading

function setThumbnailFilters() {
  // Generate new filter styles
  storageService
    .get(getConstNotSyncing.notSyncingState)
    .then(async (result) => {
      await runtimeSnapshotService.ready;
      // Rename old filter to delete
      if (queryById("thumbnailFilterStyles")) {
        queryById("thumbnailFilterStyles").id = "thumbnailFilterStyles_old";
      }

      const { flags = {} } = runtimeSnapshotService.getCurrent() ?? {};
      const notSyncingState = result[getConstNotSyncing.notSyncingState] ?? {};
      // Get Indexes

      const blurValueIndex = flags[blurFilterId] ?? 0;
      const grayscaleValueIndex = flags[grayscaleFilterId] ?? 0;
      const opacityValueIndex = flags[opacityFilterId] ?? 0;

      const isEnableExtensionData =
        notSyncingState[getConstNotSyncing.extensionIsEnabledData] ?? true;

      const currentHref = window.location.href;

      // Get Values by Indexes

      const blurValue = blurValues[blurValueIndex];
      const grayscaleValue = grayscaleValues[grayscaleValueIndex];
      const opacityValue = opacityValues[opacityValueIndex];

      // Create a style element

      const styleElement = document.createElement("style");
      styleElement.id = "thumbnailFilterStyles";

      if (isEnableExtensionData) {
        styleElement.textContent = isDesktop(currentHref)
          ? `yt-thumbnail-view-model img, #thumbnail img { filter: opacity(${opacityValue}) grayscale(${grayscaleValue}) blur(${blurValue}) !important; }`
          : `.video-thumbnail-img, .ytThumbnailViewModelImage img, ytm-shorts-lockup-view-model img { filter: opacity(${opacityValue}) grayscale(${grayscaleValue}) blur(${blurValue}) !important; }`;

        // Append the style element to the document's head

        document.head.appendChild(styleElement);

        // Remove old styles

        if (queryById("thumbnailFilterStyles_old")) {
          queryById("thumbnailFilterStyles_old").remove();
        }
      }
    });
}

setThumbnailFilters();
