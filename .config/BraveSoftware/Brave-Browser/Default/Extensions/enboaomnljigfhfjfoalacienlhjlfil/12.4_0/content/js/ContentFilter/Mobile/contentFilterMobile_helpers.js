/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

function getVideoID(element) {
  const link = element?.querySelector("a[href*='watch?v='], a[href*='shorts']");

  if (link) {
    return link ? extractVideoId(link.getAttribute("href")) : null;
  } else {
    // Special for video page
    return element?.getAttribute("video-id") ?? null;
  }
}

function getCommentID(element) {
  const link = element?.querySelector("a[href*='lc=']");
  return link ? extractCommentID(link.getAttribute("href")) : null;
}

function getPostID(element) {
  const link = element?.querySelector("a[href*='post/']");
  return link ? extractPostID(link.getAttribute("href")) : null;
}

function getChannelID(element) {
  const link = element?.querySelector("a[href*='/@'], a[href*='/channel']");

  return link ? extractChannelId(link.getAttribute("href")) : null;
}

function getChannelName(element) {
  const nameContainer = element?.querySelector(
    ".ytm-badge-and-byline-item-byline > span, .compact-media-item-byline > .yt-core-attributed-string, yt-lockup-metadata-view-model .ytContentMetadataViewModelMetadataRow > span:first-child",
  );

  if (nameContainer) {
    const title = nameContainer.innerHTML;

    return title == "" ? null : title;
  } else {
    return null;
  }
}

const BUTTON_TITLES = {
  video: "contentFilter.blockVideo",
  channel: "contentFilter.blockChannel",
  comment: "contentFilter.blockComment",
  post: "contentFilter.blockPost",
};

const BLOCK_STORAGE_CONSTANTS = {
  video: getConst.filterVideosRulesData,
  channel: getConst.filterChannelsRulesData,
  comment: getConst.filterCommentsRulesData,
  post: getConst.filterPostsRulesData,
};

const contentTags = [
  "ytm-rich-item-renderer",
  "ytm-reel-item-renderer",
  "ytm-video-with-context-renderer", // search, related
  "ytm-video-card-renderer", // channel page for you
  "ytm-compact-video-renderer",
  "ytm-comment-thread-renderer",
  "ytm-comment-renderer",
  "ytm-backstage-post-renderer",
  "ytm-backstage-post-thread-renderer",
  "ytm-post-renderer",
  "ytm-universal-watch-card-renderer",
  "ytm-compact-channel-renderer",
  "ytm-compact-radio-renderer",
  "ytm-compact-playlist-renderer", // Playlist
]; // Playlist / Mixes
