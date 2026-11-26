/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { configMapRoutes } from "../scripts/domainHelpers.js";

const defaultRoutes = [
  "mainScreen",
  "moreScreen",
  "optionsScreen",
  "contentFilterScreen",
  "importExportScreen",
  "shortcutsScreen",
  "sessionFeaturesScreen",
  "accountManageScreen",
  "deleteAccountScreen",
  "plusPromoScreen",
  "bypassPreventionScreen",
  "profileScreen",
  "proLoginScreen",
  "proSignUpScreen",
  "resetPasswordScreen",
  "resetPasswordSuccessfulScreen",
  "openingTimerWaitScreen",
  "openingTimerScreen",
  "settingsProtectionScreen",
  "environmentsScreen",
  "environmentOptimizationScreen",
  "youtubeBlockingScheduleScreen",
  "youtubeEntryConfirmationScreen",
  "youtubeBlockTemporaryScreen",
  "youtubeSessionDurationScreen",
  "ecosystemScreen",
  "myAppsScreen",
  "summaryKeyInsightsScreen",
  "summaryTimestampsScreen",
  "summaryCommentsScreen",
  "summaryTranscriptScreen",
];

export const routeLayouts = {
  ...configMapRoutes(defaultRoutes, "default"),
  ...configMapRoutes(["emailVerification"], "blank"),
};

export const topLevelScreens = [
  "mainScreen",
  "moreScreen",
  "optionsScreen",
  "contentFilterScreen",
  "sessionFeaturesScreen",
  "bypassPreventionScreen",
  "profileScreen",
  "summaryKeyInsightsScreen",
  "summaryTimestampsScreen",
  "summaryCommentsScreen",
  "summaryTranscriptScreen",
];

export const headerUrlMatches = {
  ...configMapRoutes(["mainScreen"], "mainScreen"),
  ...configMapRoutes(["moreScreen"], "moreScreen"),
  ...configMapRoutes(["optionsScreen"], "optionsScreen"),
  ...configMapRoutes(["contentFilterScreen"], "contentFilterScreen"),
  ...configMapRoutes(
    ["summaryKeyInsightsScreen"],
    "summaryKeyInsightsScreen",
  ),
  ...configMapRoutes(
    ["summaryTimestampsScreen"],
    "summaryTimestampsScreen",
  ),
  ...configMapRoutes(
    ["summaryCommentsScreen"],
    "summaryCommentsScreen",
  ),
  ...configMapRoutes(
    ["summaryTranscriptScreen"],
    "summaryTranscriptScreen",
  ),
  ...configMapRoutes(
    [
      "importExportScreen",
      "shortcutsScreen",
      "plusPromoScreen",
      "ecosystemScreen",
      "myAppsScreen",
    ],
    "moreScreen",
  ),
  ...configMapRoutes(
    [
      "sessionFeaturesScreen",
      "youtubeBlockingScheduleScreen",
      "youtubeEntryConfirmationScreen",
      "youtubeBlockTemporaryScreen",
      "youtubeSessionDurationScreen",
      "environmentOptimizationScreen",
    ],
    "sessionFeaturesScreen",
  ),
  ...configMapRoutes(
    [
      "bypassPreventionScreen",
      "openingTimerScreen",
      "settingsProtectionScreen",
    ],
    "bypassPreventionScreen",
  ),
  ...configMapRoutes(
    [
      "profileScreen",
      "accountManageScreen",
      "deleteAccountScreen",
      "proLoginScreen",
      "proSignUpScreen",
      "resetPasswordScreen",
      "resetPasswordSuccessfulScreen",
      "emailVerification",
    ],
    "profileScreen",
  ),
  ...configMapRoutes(
    [
      "openingTimerWaitScreen",
    ],
    "mainScreen",
  ),
  ...configMapRoutes(["environmentsScreen"], "mainScreen"),
};
