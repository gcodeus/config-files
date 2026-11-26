/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// COMPATIBILITY LAYER ONLY
// Source of truth lives in shared/constants/*
// DO NOT ADD NEW CONSTANTS HERE MANUALLY
// Update shared/constants first, then sync this adapter if still needed

const sessionDurationSessionVariantsEnum = {
  setup: "setup",
  active: "active",
  break: "break",
};

const sessionDurationDataEnum = {
  skipCooldownPromt: "skipCooldownPromt",
  defaultSessionDuration: "defaultSessionDuration",
  defaultCooldownDuration: "defaultCooldownDuration",
  sessionDurationType: "sessionDurationType",
  defaultSessionTimeout: "defaultSessionTimeout",
  activeSessionDuration: "activeSessionDuration",
  activeSessionTimeout: "activeSessionTimeout",
  sessionLifecycleActive: "sessionLifecycleActive",
  sessionLifecycleSource: "sessionLifecycleSource",
};

const entryConfirmationDataEnum = {
  countDownTime: "countDownTime",
  sessionTimeoutTime: "sessionTimeoutTime",
  preferLoader: "preferLoader",
  sessionActive: "sessionActive",
};

const getConst = {
  // Extension UI state
  openingTimerIsActiveData: "untrap_openingTimerIsActiveData",
  openingTimerValueData: "untrap_openingTimerValueData",
  openingTimerMessageData: "untrap_openingTimerMessageData",

  passwordLockingIsActiveData: "untrap_passwordLockingIsActiveData02092023",
  passwordLockingPasswordData: "untrap_passwordLockingPasswordData02092023",
  passwordLockingPromptData: "untrap_passwordLockingPromptData02092023",
  passwordLockingResetIsActiveData:
    "untrap_passwordLockingResetIsActiveData02092023",
  passwordLockingResetPeriodData:
    "untrap_passwordLockingResetPeriodData02092023",
  passwordLockingResetFinalDateData:
    "untrap_passwordLockingResetFinalDateData02092023",

  openingTimerToogleFeature: "untrap_toggle_opening_timer_feature",
  passwordLockToogleFeature: "untrap_toggle_password_locking_feature",
  lockDisableExtensionToogleFeature: "untrap_toggle_disable_extension_feature",
  scheduleBlockToggleFeature: "untrap_toggle_schedule_block_feature",
  temporaryBlockToggleFeature: "untrap_toggle_temporary_block_feature",
  entryConfirmationToggleFeature: "untrap_toggle_confirmation_feature",
  sessionDurationToggleFeature: "untrap_toggle_session_duration_feature",

  lockedDisableExtensionPromt: "untrap_locked_disable_extension_promt",

  // Youtube page state

  filterIsEnabledData: "untrap_filterIsEnabledData",

  filterVideosRulesData: "untrap_videosFilterRulesData3",
  filterChannelsRulesData: "untrap_filterChannelsRulesData3",
  filterCommentsRulesData: "untrap_filterCommentsRulesData3",
  filterPostsRulesData: "untrap_filterPostsRulesData3",

  blocklistContextMenuButtonsData: "untrap_blocklistContextMenuButtonsData",

  youtubeBlockingScheduleIsActiveData:
    "untrap_youtubeBlockingScheduleIsActiveData",
  youtubeBlockingScheduleDaysData: "untrap_youtubeBlockingScheduleDaysData",
  youtubeBlockingScheduleBlockExtensionData:
    "untrap_youtubeBlockingScheduleBlockExtensionData",
  youtubeBlockingScheduleTimeIntervalsData:
    "untrap_youtubeBlockingScheduleTimeIntervalsData",
  youtubeBlockingScheduleGroupsData:
    "untrap_youtubeBlockingScheduleGroupsData",

  youtubeBlockingTemporaryIsActiveData:
    "untrap_youtubeBlockingTemporaryIsActiveData",
  youtubeBlockingTemporaryDurationData:
    "untrap_youtubeBlockingTemporaryDurationData",
  youtubeBlockingTemporaryBlockExtensionData:
    "untrap_youtubeBlockingTemporaryBlockExtensionData",
  youtubeBlockingTemporaryStartDateData:
    "untrap_youtubeBlockingTemporaryStartDateData",

  channelTabsIds: [
    "untrap_channel_hide_channel_menu_button_home",
    "untrap_channel_hide_channel_menu_button_videos",
    "untrap_channel_hide_channel_menu_button_releases",
    "untrap_channel_hide_channel_menu_button_podcasts",
    "untrap_channel_hide_channel_menu_button_shorts",
    "untrap_channel_hide_channel_menu_button_live",
    "untrap_channel_hide_channel_menu_button_playlists",
    "untrap_channel_hide_channel_menu_button_community",
    "untrap_channel_hide_channel_menu_button_channels",
    "untrap_channel_hide_channel_menu_button_store",
  ],

  thumbnailFilterIds: [
    "untrap_video_card_blur_thumbnail",
    "untrap_video_card_grayscale_thumbnail",
    "untrap_video_card_opacity_thumbnail",
  ],

  entryConfirmationData: "untrap_entry_confirmation_data",
  sessionDurationData: "untrap_session_duration_data",

  // Summarize Video State

  isShowSummarizeWindow: "untrap_isShowSummarizeWindow",
  isGenerateAutomatically: "untrap_generate_automatically",
  pickedTab: "untrap_picked_tab",

  transcriptTranslateLanguage: "untrap_transcriptTranslateLanguage",

  //Remote options state

  settingsStylesArray: "untrap_settings_styles_array",
  settingsStylesArrayMobile: "untrap_settings_styles_array_mobile",

  //Shared state

  myOtherAppsData: "untrap_myOtherAppsData",

  shortcuts: ["untrap_shortcuts_disable_enable"],

  userUniqueIdentifier: "userUniqueIdentifier",

  //Meta data

  nextDateForUpdate: "untrap_next_date_to_update",

  currentVersionOnSettingsRelease: "untrap_current_version_on_settings_release",

  init: "init",
  updateSchedule: "updateSchedule",

  date: "untrap_extension_init_date",
  time: "untrap_extension_init_time",

  hour: "untrap_schedule_update_hour",
  weekDay: "untrap_schedule_update_week_day",

  schema_version: "untrap_schema_version",

  //Store entity

  runtimeSnapshot: "untrap_runtime_snapshot",
  remoteOptionsData: "untrap_remote_options_data",
  optionsState: "untrap_options_state",
  environmentState: "untrap_environment_state",
  environmentOptimizationSettings:
    "untrap_environment_optimization_settings",
  environmentAutomationRuntime:
    "untrap_environment_automation_runtime",
  sharedState: "untrap_shared_state",
  system: "untrap_system_config",
  meta: "untrap_meta",
  extensionUiState: "untrap_extension_ui_state",
  youtubePageState: "untrap_youtube_page_state",
  summarizeWindowState: "untrap_summarize_window_state",

  //Global

  hideAllShorts: "untrap_global_hide_all_shorts",
  hideAllAds: "untrap_global_hide_all_ads",
  videoQuality: "untrap_global_video_quality",
  showNativePlayer: "untrap_global_show_native_video_player",
  skipVideoAds: "untrap_global_skip_video_ads",
  disableAutoplay: "untrap_global_disable_video_autoplay",
  addSummarizeButtonState: "untrap_global_add_summarize_button",
  hidePopUps: "untrap_global_hide_pop_ups",
  // rating: "untrap_rating",
  // isWriteReview: "untrap_is_write_review",
  // visited_days: "untrap_visited_days",

};

const getConstNotSyncing = {
  // Syncing

  isCloudSyncingData: "untrap_isCloudSyncingData",
  lastSyncingDateData: "untrap_cloudLastSyncingDateData",

  // App Language

  extensionLanguage: "untrap_extensionLanguageData",

  // Extension Is Enabled

  extensionIsEnabledData: "untrap_global_enable",

  // Extension block time

  extensionBlockTime: "untrap_extension_blockTime",
  extensionBlockLastedTime: "untrap_extension_block_lasted_time",
  extensionBlockDeadline: "untrap_extension_block_deadline",

  // Extension enable time

  extensionEnableTime: "untrap_extension_enableTime",
  extensionEnableLastedTime: "untrap_extension_enable_lasted_time",
  extensionEnableDeadline: "untrap_extension_enable_deadline",

  // PRO Identity

  pro_usernameData: "untrap_pro_username",
  isUserPro: "untrap_is_user_pro",

  isGetUnlimitedProPlanNonAuth: "untrap_is_unlimited_pro_plan_no_auth",

  extensionThemeData: "untra_extension_theme_data",

  entryConfiramationSessionLastedTime:
    "untrap_entry_confirmation_session_lasted_time",

  sessionDurationLastedTime: "untrap_session_duration_lasted_time",

  breakSessionLastedTime: "untrap_break_session_lasted_time",

  activeSessionStartedTime: "untrap_active_session_started_time",

  breakSessionStartedTime: "untrap_break_session_started_time",

  entryConfirmationSessionStartedTime:
    "untrap_entry_confirmation_session_started_time",

  sessionLifecycleDurationDeadline:
    "untrap_session_lifecycle_duration_deadline",

  sessionLifecycleTimeoutDeadline:
    "untrap_session_lifecycle_timeout_deadline",

  sessionLifecycleLastActivityAt:
    "untrap_session_lifecycle_last_activity_at",

  leaveReviewVisited: "untrap_leave_review_visited",

  popupOpened: "untrap_popup_opened",

  initExtensionDate: "untrap_init_extension_date",

  askAgainDate: "untrap_ask_again_date",

  reviewPromptDismissCount: "untrap_review_prompt_dismiss_count",

  notSyncingState: "untrap_not_syncing_state",
};

const flagsIdArray = [
  "untrap_sidebar_auto_expand_playlists",
  "untrap_sidebar_auto_expand_subscriptions",
  "untrap_sidebar_auto_collapse_sidebar",
  "untrap_video_page_disable_autoplay",
  "untrap_video_page_auto_theater_mode",
  "untrap_video_page_auto_expand_description",
  "untrap_video_card_replace_thumbnail",
  "untrap_video_card_blur_thumbnail",
  "untrap_video_card_grayscale_thumbnail",
  "untrap_video_card_opacity_thumbnail",
  "untrap_search_page_sort_by",
  "untrap_redirect_channel_to",
  "untrap_channel_hide_channel_menu_button_home",
  "untrap_channel_hide_channel_menu_button_videos",
  "untrap_channel_hide_channel_menu_button_shorts",
  "untrap_channel_hide_channel_menu_button_live",
  "untrap_channel_hide_channel_menu_button_releases",
  "untrap_channel_hide_channel_menu_button_podcasts",
  "untrap_channel_hide_channel_menu_button_playlists",
  "untrap_channel_hide_channel_menu_button_community",
  "untrap_channel_hide_channel_menu_button_store",
  "untrap_channel_hide_channel_menu_button_channels",
  "untrap_redirect_shorts_to_exclude_player",
  "untrap_appearance_font",
  "untrap_appearance_color",
  "untrap_appearance_primary_bg_color",
  "untrap_video_page_auto_shows_chapters_in_sidebar",
  "untrap_video_page_center_content",
  "untrap_video_page_hide_related_videos",
  "untrap_shorts_page_disable_exclude_scrolling",
  "untrap_global_video_quality",
  "untrap_global_skip_video_ads",
  "untrap_redirect_home_to",
  "untrap_global_disable_video_autoplay",
  "untrap_global_show_native_video_player",
  "untrap_global_add_summarize_button",
];

const storageEntityKeysList = [
  "untrap_runtime_snapshot",
  "untrap_remote_options_data",
  "untrap_options_state",
  "untrap_shared_state",
  "untrap_system_config",
  "untrap_meta",
  "untrap_extension_ui_state",
  "untrap_youtube_page_state",
  "untrap_summarize_window_state",
  "untrap_not_syncing_state",
];

const globalOptionsList = [
  "untrap_global_hide_all_shorts",
  "untrap_global_hide_all_ads",
  "untrap_global_video_quality",
  "untrap_global_show_native_video_player",
  "untrap_global_disable_video_autoplay",
  "untrap_global_skip_video_ads",
  "untrap_global_add_summarize_button",
];

const sharedStateSettingsList = [
  "userUniqueIdentifier",
  "untrap_myOtherAppsData",
  "untrap_shortcuts_disable_enable",
];

const metaStateSettingsList = [
  "untrap_current_version_on_settings_release",
  "untrap_next_date_to_update",
];

const initDateSettingsList = [
  "untrap_extension_init_date",
  "untrap_extension_init_time",
];

const scheduleDateSettingsList = [
  "untrap_schedule_update_hour",
  "untrap_schedule_update_week_day",
];

const extensionStateSettingsList = [
  "untrap_openingTimerIsActiveData",
  "untrap_openingTimerValueData",
  "untrap_openingTimerMessageData",
  "untrap_passwordLockingIsActiveData02092023",
  "untrap_passwordLockingPasswordData02092023",
  "untrap_passwordLockingPromptData02092023",
  "untrap_passwordLockingResetIsActiveData02092023",
  "untrap_passwordLockingResetPeriodData02092023",
  "untrap_passwordLockingResetFinalDateData02092023",
];

const youtubePageStateSettingsList = [
  "untrap_filterIsEnabledData",
  "untrap_videosFilterRulesData3",
  "untrap_filterChannelsRulesData3",
  "untrap_filterCommentsRulesData3",
  "untrap_filterPostsRulesData3",
  "untrap_blocklistContextMenuButtonsData",
  "untrap_youtubeBlockingScheduleIsActiveData",
  "untrap_youtubeBlockingScheduleDaysData",
  "untrap_youtubeBlockingScheduleBlockExtensionData",
  "untrap_youtubeBlockingScheduleTimeIntervalsData",
  "untrap_youtubeBlockingScheduleGroupsData",
  "untrap_youtubeBlockingTemporaryIsActiveData",
  "untrap_youtubeBlockingTemporaryDurationData",
  "untrap_youtubeBlockingTemporaryBlockExtensionData",
  "untrap_youtubeBlockingTemporaryStartDateData",
  "untrap_blocking_by_untrap",
  "untrap_channel_hide_channel_menu_button_home",
  "untrap_channel_hide_channel_menu_button_videos",
  "untrap_channel_hide_channel_menu_button_releases",
  "untrap_channel_hide_channel_menu_button_podcasts",
  "untrap_channel_hide_channel_menu_button_shorts",
  "untrap_channel_hide_channel_menu_button_live",
  "untrap_channel_hide_channel_menu_button_playlists",
  "untrap_channel_hide_channel_menu_button_community",
  "untrap_channel_hide_channel_menu_button_channels",
  "untrap_channel_hide_channel_menu_button_store",
  "untrap_video_card_blur_thumbnail",
  "untrap_video_card_grayscale_thumbnail",
  "untrap_video_card_opacity_thumbnail",
];

const summarizeStateSettingsList = [
  "untrap_isShowSummarizeWindow",
  "untrap_generate_automatically",
  "untrap_picked_tab",
  "untrap_transcriptTranslateLanguage",
];

const defaultValuesArray = [
  {
    id: "untrap_search_hide_ads_promoted_websites",
    styles: [
      "#container.ytd-search ytd-promoted-sparkles-web-renderer",
      "#container.ytd-search ytd-promoted-sparkles-text-search-renderer",
      "#container.ytd-search ytd-ad-slot-renderer:not(:has(ytd-carousel-ad-renderer))",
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
      `ytd-browse[page-subtype="home"] ytd-rich-grid-renderer > #contents > ytd-rich-item-renderer:has(ytd-ad-slot-renderer)`,
    ],
  },
  {
    id: "untrap_video_page_hide_suggestions_ads",
    styles: [`#related #player-ads`, `#related ytd-in-feed-ad-layout-renderer`],
  },
  {
    id: "untrap_video_page_center_content",
    styles: [],
  },
];

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const homePageUrlPartDesktop = "https://www.youtube.com/";
const homePageUrlPartMobile = "https://m.youtube.com/";

const searchPageUrlPart = "youtube.com/results";
const videoPageUrlPart = "youtube.com/watch";
const subscriptionsPageUrlPart = "youtube.com/feed/subscriptions";

const channelPageUrlPart1 = "youtube.com/@";
const channelPageUrlPart2 = "youtube.com/channel";

const shortsPageUrlPart = "youtube.com/shorts/";
const shortsPageRegex = /youtube\.com\/shorts\/.+/;

const youPageUrlPart1 = "youtube.com/feed/you";
const youPageUrlPart2 = "youtube.com/feed/you";
