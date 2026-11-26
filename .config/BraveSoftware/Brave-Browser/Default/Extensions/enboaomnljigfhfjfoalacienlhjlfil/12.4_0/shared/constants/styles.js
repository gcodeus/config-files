/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export const defaultValuesArray = [
  {
    id: "untrap_search_hide_ads_promoted_websites",
    styles: [
      "#container.ytd-search ytd-promoted-sparkles-web-renderer",
      "#container.ytd-search ytd-promoted-sparkles-text-search-renderer",
      "#container.ytd-search ytd-ad-slot-renderer:not(:has(ytd-carousel-ad-renderer))",
      "ytm-search ad-slot-renderer",
    ],
  },
  {
    id: "untrap_search_hide_ads_promoted_videos",
    styles: ["#container.ytd-search ytd-search-pyv-renderer"],
  },
  {
    id: "untrap_search_hide_ads_suggested_products",
    styles: ["#container.ytd-search ytd-carousel-ad-renderer"],
  },
  {
    id: "untrap_home_hide_ads_first_slot",
    styles: [
      'ytd-browse[page-subtype="home"] ytd-rich-grid-renderer > #contents > ytd-rich-item-renderer:has(ytd-ad-slot-renderer)',
    ],
  },
  {
    id: "untrap_video_page_hide_suggestions_ads",
    styles: [
      "#related #player-ads",
      "#related ytd-in-feed-ad-layout-renderer",
      'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-ads"]',
    ],
  },
  {
    id: "untrap_video_page_mobile_hide_ads_under_video_player",
    styles: [
      "html:has(ytm-watch) ytm-promoted-sparkles-web-renderer",
      "html:has(ytm-watch) ytm-companion-slot",
    ],
  },
  {
    id: "untrap_video_page_center_content",
    styles: [],
  },
];
