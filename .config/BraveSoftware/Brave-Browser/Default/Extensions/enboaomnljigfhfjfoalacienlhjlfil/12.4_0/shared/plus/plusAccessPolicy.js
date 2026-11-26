/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export const PLUS_SEARCH_OPTION_BASELINES = Object.freeze({
  untrap_search_hide_ads_promoted_videos: false,
  untrap_search_hide_ads_promoted_websites: false,
  untrap_search_hide_ads_suggested_products: false,
  untrap_search_hide_results_channels: false,
  untrap_search_hide_results_people_also_search: false,
  untrap_search_hide_watched_videos: false,
  untrap_search_page_disable_infinite_scrolling: false,
  untrap_search_page_hide_about_these_results: false,
  untrap_search_page_hide_filters: false,
  untrap_search_page_hide_right_sidebar: false,
  untrap_search_page_hide_search_categories: false,
  untrap_search_page_sort_by: "relevance",
});

export const PLUS_TWEAK_OPTION_BASELINES = Object.freeze({
  untrap_global_hide_pop_ups: false,
  untrap_global_hide_all_ads: false,
  untrap_global_skip_video_ads: false,
  untrap_global_video_quality: "auto",
  untrap_global_disable_video_autoplay: false,
  untrap_global_show_native_video_player: false,
});

export const PLUS_TWEAK_FREE_OPTION_IDS = Object.freeze([
  "untrap_global_add_summarize_button",
]);
const PLUS_TWEAK_FREE_OPTION_ID_SET = new Set(PLUS_TWEAK_FREE_OPTION_IDS);

export function isPlusTweakFreeOption(optionId) {
  return PLUS_TWEAK_FREE_OPTION_ID_SET.has(optionId);
}

export const PLUS_FRESH_INSTALL_OPTION_DEFAULTS = Object.freeze({
  untrap_search_hide_ads_promoted_videos: false,
  untrap_search_hide_ads_promoted_websites: false,
  untrap_search_hide_ads_suggested_products: false,
});

export const PLUS_RECOMMENDED_FREE_OPTION_IDS = Object.freeze([
  "untrap_home_hide_suggestions",
  "untrap_home_disable_infinity_scroll",
  "untrap_home_hide_watched_videos",
  "untrap_video_card_hide_thumbnail",
  "untrap_video_card_blur_thumbnail",
  "untrap_video_card_disable_play_on_hover",
  "untrap_home_hide_shorts_row",
  "untrap_home_hide_shorts_trending_etc",
  "untrap_global_hide_all_shorts",
  "untrap_redirect_shorts_to_exclude_player",
  "untrap_shorts_page_disable_exclude_scrolling",
  "untrap_video_page_hide_comments",
  "untrap_video_page_hide_related_videos",
  "untrap_video_page_hide_shorts_from_sidebar",
  "untrap_video_page_hide_live_chat",
  "untrap_video_page_hide_shorts_in_description",
  "untrap_video_page_hide_merch_shelf",
  "untrap_video_page_hide_fundraiser",
  "untrap_video_page_hide_related_categories",
  "untrap_video_page_hide_video_show_more_button",
  "untrap_video_player_hide_more_from_button",
  "untrap_video_player_hide_end_screen_suggestions",
  "untrap_video_player_hide_end_screen_infos",
  "untrap_video_player_hide_play_next_button",
  "untrap_video_player_hide_play_previous_button",
  "untrap_search_bar_hide_suggestions",
  "untrap_search_bar_hide_previous_searches",
  "untrap_header_hide_notifications_bell",
  "untrap_sidebar_hide_button_subscriptions",
  "untrap_sidebar_hide_button_shorts",
  "untrap_sidebar_hide_section_explore",
  "untrap_sidebar_hide_section_subscriptions",
  "untrap_sidebar_hide_section_more_from_youtube",
  "untrap_search_hide_results_for_you",
  "untrap_search_hide_results_shorts",
  "untrap_search_hide_results_mixes",
  "untrap_search_hide_results_playlists",
  "untrap_subscriptions_hide_shorts",
  "untrap_channel_hide_channel_menu_button_podcasts",
  "untrap_channel_hide_channel_menu_button_community",
  "untrap_channel_hide_channel_menu_button_live",
  "untrap_channel_hide_channel_menu_button_shorts",
  "untrap_channel_hide_channel_menu_button_store",
  "untrap_channel_hide_home_tab_section_featured_channels",
  "untrap_channel_hide_home_tab_section_live",
  "untrap_channel_hide_home_tab_section_shorts",
]);

const PLUS_RECOMMENDED_FREE_OPTION_ID_SET = new Set(
  PLUS_RECOMMENDED_FREE_OPTION_IDS,
);

export function isPlusRecommendedFreeOption(optionId) {
  return PLUS_RECOMMENDED_FREE_OPTION_ID_SET.has(optionId);
}

export const HIDE_ALL_ADS_OPTION_ID = "untrap_global_hide_all_ads";
export const HIDE_ALL_ADS_OPTION_IDS = Object.freeze([
  HIDE_ALL_ADS_OPTION_ID,
  "untrap_global_skip_video_ads",
  "untrap_home_hide_ads_first_slot",
  "untrap_home_hide_banners_ads_with_close",
  "untrap_search_hide_ads_promoted_videos",
  "untrap_search_hide_ads_promoted_websites",
  "untrap_search_hide_ads_suggested_products",
  "untrap_video_page_hide_suggestions_ads",
  "untrap_video_page_mobile_hide_ads_under_video_player",
]);
const HIDE_ALL_ADS_OPTION_ID_SET = new Set(HIDE_ALL_ADS_OPTION_IDS);

export function validateHideAllAdsFreeBundle(payload) {
  if (
    payload?.bundleId !== "hide_all_ads" ||
    typeof payload.active !== "boolean" ||
    !payload.values ||
    typeof payload.values !== "object" ||
    Array.isArray(payload.values) ||
    Object.keys(payload.values).length === 0
  ) {
    throw new Error("plus_free_bundle_invalid");
  }
  for (const [optionId, value] of Object.entries(payload.values)) {
    if (!HIDE_ALL_ADS_OPTION_ID_SET.has(optionId) || value !== payload.active) {
      throw new Error("plus_free_bundle_invalid");
    }
  }
  if (payload.values[HIDE_ALL_ADS_OPTION_ID] !== payload.active) {
    throw new Error("plus_free_bundle_invalid");
  }
  return payload.values;
}

export function isPlusSearchOptionActive(optionId, value) {
  if (!Object.hasOwn(PLUS_SEARCH_OPTION_BASELINES, optionId)) return false;
  return !Object.is(PLUS_SEARCH_OPTION_BASELINES[optionId], value);
}

export function isPlusTweakOptionActive(optionId, value) {
  if (!Object.hasOwn(PLUS_TWEAK_OPTION_BASELINES, optionId)) return false;
  return !Object.is(PLUS_TWEAK_OPTION_BASELINES[optionId], value);
}

export function normalizeUniqueStringRules(value) {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      value
        .filter((rule) => typeof rule === "string")
        .map((rule) => rule.trim())
        .filter(Boolean),
    ),
  ];
}

export function countUniqueStringRulesAcrossKeys(source, keys) {
  if (!source || typeof source !== "object" || !Array.isArray(keys)) return 0;
  return keys.reduce(
    (count, key) => count + normalizeUniqueStringRules(source[key]).length,
    0,
  );
}

export function canApplyCountTransition({
  currentCount,
  requestedCount,
  freeLimit,
}) {
  if (requestedCount <= currentCount) return true;
  return currentCount < freeLimit && requestedCount <= freeLimit;
}
