/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst } from "../../shared/constants/storageKeys.js";

import { messagingService } from "../services/messagingService.js";
import {
  hideAllAdsAndRefresh,
  hideAllShortsAndRefresh,
} from "../application/optionsFlow.js";

export const globalMainOptionList = [
  {
    id: getConst.hideAllShorts,
    type: "checkbox",
    labelClass: "mainGlobalOptions-translate-hideAllShorts",
    defaultValue: false,
    callback: hideAllShortsAndRefresh,
  },
  {
    id: getConst.hidePopUps,
    type: "checkbox",
    labelClass: "mainGlobalOptions-translate-hide-pop-ups",
    defaultValue: false,
    callback: async () => {},
  },
  {
    id: getConst.hideAllAds,
    type: "checkbox",
    labelClass: "mainGlobalOptions-translate-hideAllBannerAds",
    defaultValue: false,
    callback: hideAllAdsAndRefresh,
  },
  {
    id: getConst.skipVideoAds,
    type: "checkbox",
    labelClass: "mainGlobalOptions-translate-skipVideoAds",
    badgeClass: "experimental-badge-text",
    badgeVariant: "experimental",
    defaultValue: false,
    noteClass: "note-text",
    callback: async (value) =>
      await messagingService.skipYoutubeVideoAds(value),
  },
  {
    id: getConst.addSummarizeButtonState,
    type: "checkbox",
    labelClass: "mainGlobalOptions-translate-addSumarizeButton",
    defaultValue: false,
    callback: async (value) => await messagingService.addSummarizeButton(value),
  },
  {
    id: getConst.disableAutoplay,
    type: "checkbox",
    labelClass: "mainGlobalOptions-translate-disableVideoAutoplay",
    defaultValue: false,
    callback: async (value) => await messagingService.setVideoAutoPlay(value),
  },
  {
    id: getConst.videoQuality,
    type: "select",
    labelClass: "mainGlobalOptions-translate-videoQuality",
    defaultValue: "auto",
    selects: [
      {
        value: "auto",
        labelClass: "mainGlobalOptions-translate-videoQuality-defaultValue",
      },
      {
        value: "lowest",
        labelClass: "mainGlobalOptions-translate-videoQuality-lowest",
      },
      { value: "tiny", text: "144p" },
      { value: "small", text: "240p" },
      { value: "medium", text: "360p" },
      { value: "large", text: "480p" },
      { value: "hd720", text: "720p" },
      { value: "hd1080", text: "1080p" },
      { value: "hd1440", text: "1440p" },
      { value: "hd2160", text: "2160p (4K)" },
      { value: "highres", text: "4320p (8K)" },
      {
        value: "highest",
        labelClass: "mainGlobalOptions-translate-videoQuality-highest",
      },
    ],
    callback: async (value) => await messagingService.setVideoQuality(value),
  },
  {
    id: getConst.showNativePlayer,
    type: "checkbox",
    labelClass: "mainGlobalOptions-translate-showNativeVideoPlayer",
    defaultValue: false,
    callback: async (value) => messagingService.setNativeVideoPlayer(value),
  },
];

export const optimizeOptionList = [
  {
    groupName: "shortsPage",
    className: ".short-main-page-section-title",
    options: {
      desktopOptionsIdList: [
        "untrap_global_hide_all_shorts",
        "untrap_redirect_shorts_to_exclude_player",
      ],
      mobileOptionsIdList: [
        "untrap_global_hide_all_shorts",
        "untrap_redirect_shorts_to_exclude_player",
      ],
    },
  },
  {
    groupName: "homePage",
    options: {
      desktopOptionsIdList: [
        "untrap_home_hide_suggestions",
        "untrap_home_disable_infinity_scroll",
        "untrap_home_hide_watched_videos",
      ],
      mobileOptionsIdList: [
        "untrap_home_hide_suggestions",
        "untrap_home_disable_infinity_scroll",
        "untrap_home_hide_watched_videos",
      ],
    },
  },
  {
    groupName: "videoPage",
    options: {
      desktopOptionsIdList: [
        "untrap_video_page_hide_comments",
        "untrap_video_page_hide_related_videos",
        "untrap_video_player_hide_end_screen_suggestions",
        "untrap_video_player_hide_end_screen_infos",
      ],
      mobileOptionsIdList: [
        "untrap_video_page_hide_comments",
        "untrap_video_page_hide_related_videos",
        "untrap_video_page_hide_video_show_more_button",
        "untrap_video_player_hide_play_previous_button",
      ],
    },
  },
  {
    groupName: "videoCard",
    options: {
      desktopOptionsIdList: [
        "untrap_video_card_hide_thumbnail",
        "untrap_video_card_blur_thumbnail",
        "untrap_video_card_disable_play_on_hover",
      ],
      mobileOptionsIdList: [
        "untrap_video_card_hide_thumbnail",
        "untrap_video_card_blur_thumbnail",
      ],
    },
  },
  {
    groupName: "searchPage",
    options: {
      desktopOptionsIdList: [
        "untrap_search_hide_results_for_you",
        "untrap_search_hide_results_mixes",
      ],
      mobileOptionsIdList: [
        "untrap_search_hide_results_for_you",
        "untrap_search_hide_results_mixes",
      ],
    },
  },
  {
    groupName: "header",
    options: {
      desktopOptionsIdList: [
        "untrap_search_bar_hide_suggestions",
        "untrap_search_bar_hide_previous_searches",
        "untrap_header_hide_notifications_bell",
      ],
      mobileOptionsIdList: [
        "untrap_search_bar_hide_suggestions",
        "untrap_search_bar_hide_previous_searches",
      ],
    },
  },
  {
    groupName: "navigationSidebar",
    options: {
      desktopOptionsIdList: [
        "untrap_sidebar_hide_section_explore",
        "untrap_sidebar_hide_section_more_from_youtube",
      ],
      mobileOptionsIdList: [],
    },
  },
  {
    groupName: "channelPage",
    options: {
      desktopOptionsIdList: [
        "untrap_channel_hide_home_tab_section_featured_channels",
        "untrap_channel_hide_channel_menu_button_community",
        "untrap_channel_hide_home_tab_section_live",
        "untrap_channel_hide_channel_menu_button_store",
      ],
      mobileOptionsIdList: [
        "untrap_channel_hide_home_tab_section_featured_channels",
        "untrap_channel_hide_channel_menu_button_community",
        "untrap_channel_hide_home_tab_section_live",
        "untrap_channel_hide_channel_menu_button_store",
      ],
    },
  },
  {
    groupName: "Tweaks",
    className: ".optimize-tweaks-section-title",
    options: {
      desktopOptionsIdList: [
        "untrap_global_hide_pop_ups",
        "untrap_global_hide_all_ads",
        "untrap_global_skip_video_ads",
        "untrap_global_add_summarize_button",
        "untrap_global_video_quality",
        "untrap_global_disable_video_autoplay",
        "untrap_global_show_native_video_player",
      ],
      mobileOptionsIdList: [
        "untrap_global_hide_pop_ups",
        "untrap_global_hide_all_ads",
        "untrap_global_skip_video_ads",
        "untrap_global_add_summarize_button",
        "untrap_global_video_quality",
        "untrap_global_disable_video_autoplay",
        "untrap_global_show_native_video_player",
      ],
    },
  },
];
