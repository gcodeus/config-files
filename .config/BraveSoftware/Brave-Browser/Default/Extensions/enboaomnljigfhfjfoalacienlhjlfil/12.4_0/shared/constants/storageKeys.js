/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export const getConst = {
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
  extensionEntryConfirmationToggleFeature:
    "untrap_toggle_extension_entry_confirmation_feature",
  sessionDurationToggleFeature: "untrap_toggle_session_duration_feature",

  lockedDisableExtensionPromt: "untrap_locked_disable_extension_promt",

  optimizeSectionsExpand: "untrap_optimize_section_expand",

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
  extensionEntryConfirmationData: "untrap_extension_entry_confirmation_data",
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
  lifecycleMeta: "untrap_lifecycle_meta",
  serverUpdateMeta: "untrap_server_update_meta",
  cloudSyncMeta: "untrap_cloud_sync_meta",
  remoteOptionsData: "untrap_remote_options_data",
  optionsState: "untrap_options_state",
  environmentState: "untrap_environment_state",
  environmentOptimizationSettings:
    "untrap_environment_optimization_settings",
  environmentAutomationRuntime:
    "untrap_environment_automation_runtime",
  sessionArchitectureConfig: "untrap_session_architecture_config_v2",
  sessionRuntime: "untrap_session_runtime_v2",
  sessionGateState: "untrap_session_gate_state_v2",
  sessionArchitectureMeta: "untrap_session_architecture_meta_v2",
  accessPolicyConfig: "untrap_access_policy_config_v2",
  accessPolicyRuntime: "untrap_access_policy_runtime_v2",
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

export const getConstNotSyncing = {
  settingsProtectionConfig: "untrap_settings_protection_config",

  // Syncing

  isCloudSyncingData: "untrap_isCloudSyncingData",
  lastSyncingDateData: "untrap_cloudLastSyncingDateData",

  // Popup UI

  popupMenuSection: "untrap_popup_menu_section",
  popupHomeMode: "untrap_popup_home_mode",
  extensionOpenMode: "untrap_extension_open_mode",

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

  // PRO Credentials

  pro_usernameData: "untrap_pro_username",
  pro_passwordData: "untrap_pro_password",

  temporary_username: "untrap_temporary_username",
  temporary_password: "untrap_temporary_password",
  temporary_uuid: "untrap_temporary_uuid",
  verificationChallengeId: "untrap_verification_challenge_id",
  verificationExpiresAt: "untrap_verification_expires_at",

  isShowVerificationScreen: "untrap_is_show_verification_screen",

  emailVerificationType: "untrap_email_verification_type",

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
