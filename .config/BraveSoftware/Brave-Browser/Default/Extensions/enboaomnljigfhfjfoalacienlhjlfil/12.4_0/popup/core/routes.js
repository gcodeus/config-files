/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createMoreScreen } from "../screens/more/more.js";
import { createAccountScreen } from "../screens/account/accountManage/accountManage.js";
import { createLoginScreen } from "../screens/account/proLogin/proLogin.js";
import { createSignUpScreen } from "../screens/account/proSignUp/proSignUp.js";
import { createResetPasswordScreen } from "../screens/account/reset-password/reset-password.js";
import { createResetPasswordSuccessdfulScreen } from "../screens/account/reset-password-success/reset-password-success.js";
import { createContentFilterScreen } from "../screens/contentFilter/contentFilter.js";
import { createVerificationScreen } from "../screens/verification/verification.js";
import { createImportExportScreen } from "../screens/importExport/importExport.js";
import { createOptionsScreen } from "../screens/options/options.js";
import { createPlusPromoScreen } from "../screens/plusPromo/plusPromoScreen.js";
import { createShortcutsScreen } from "../screens/shortcuts/shortcuts.js";
import { createMainScreen } from "../screens/main/main.js";
import { createOpeningTimerWaitScreen } from "../screens/openingTimerWait/openingTimerWait.js";
import { createSessionFeaturesScreen } from "../screens/sessionFeatures/sessionFeaturesScreen.js";
import { createbypassPreventionScreen } from "../screens/bypassPrevention/bypassPreventionScreen.js";
import { createProfileScreen } from "../screens/account/profile/profileScreen.js";
import { createOpeningTimerScreen } from "../screens/extensionEntry/extensionEntryScreen.js";
import { createYoutubeBlockingScheduleScreen } from "../screens/youtubeBlockingSchedule/youtubeBlockingSchedule.js";
import { createYoutubeBlockTemporaryScreen } from "../screens/youtubeBlockTemporary/youtubeBlockTemporary.js";
import { createEntryConfirmationScreen } from "../screens/youtubeEntryConfirmation/youtubeEntryConfirmation.js";
import { createYouyubeSessionDurationScreen } from "../screens/youtubeSessionDuration/youtubeSessionDuration.js";
import { createEcosystemScreen } from "../screens/ecosystem/ecosystemScreen.js";
import { createMyAppsScreen } from "../screens/myApps/myAppsScreen.js";
import { createSummaryScreen } from "../screens/summary/summaryScreen.js";
import { createSettingsProtectionScreen } from "../screens/settingsProtection/settingsProtectionScreen.js";
import { createEnvironmentsScreen } from "../screens/environments/environmentsScreen.js";
import { createEnvironmentOptimizationScreen } from "../screens/environmentOptimization/environmentOptimizationScreen.js";

const createSummaryRoute = (tabId) => (context) =>
  createSummaryScreen(context, tabId);

/** Screen factories only. Route metadata lives in constants/routes-constants.js. */
export const routes = Object.freeze({
  moreScreen: createMoreScreen,
  accountManageScreen: createAccountScreen,
  // Saved legacy routes return to Profile; deletion always requires its modal.
  deleteAccountScreen: createAccountScreen,
  proLoginScreen: createLoginScreen,
  proSignUpScreen: createSignUpScreen,
  resetPasswordScreen: createResetPasswordScreen,
  emailVerification: createVerificationScreen,
  contentFilterScreen: createContentFilterScreen,
  importExportScreen: createImportExportScreen,
  optionsScreen: createOptionsScreen,
  plusPromoScreen: createPlusPromoScreen,
  shortcutsScreen: createShortcutsScreen,
  mainScreen: createMainScreen,
  openingTimerWaitScreen: createOpeningTimerWaitScreen,
  resetPasswordSuccessfulScreen: createResetPasswordSuccessdfulScreen,
  sessionFeaturesScreen: createSessionFeaturesScreen,
  bypassPreventionScreen: createbypassPreventionScreen,
  profileScreen: createProfileScreen,
  openingTimerScreen: createOpeningTimerScreen,
  settingsProtectionScreen: createSettingsProtectionScreen,
  environmentsScreen: createEnvironmentsScreen,
  environmentOptimizationScreen: createEnvironmentOptimizationScreen,
  youtubeBlockingScheduleScreen: createYoutubeBlockingScheduleScreen,
  youtubeBlockTemporaryScreen: createYoutubeBlockTemporaryScreen,
  youtubeEntryConfirmationScreen: createEntryConfirmationScreen,
  youtubeSessionDurationScreen: createYouyubeSessionDurationScreen,
  ecosystemScreen: createEcosystemScreen,
  myAppsScreen: createMyAppsScreen,
  summaryKeyInsightsScreen: createSummaryRoute("keyInsights"),
  summaryTimestampsScreen: createSummaryRoute("timeStampsSummary"),
  summaryCommentsScreen: createSummaryRoute("topComments"),
  summaryTranscriptScreen: createSummaryRoute("transcripts"),
});
