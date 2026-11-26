/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import {
  getConst,
  getConstNotSyncing,
} from "../../shared/constants/storageKeys.js";

import { linkActionCardWrapper } from "../scripts/actionCardWrappers.js";
import { reviewLinks } from "./review-links.js";

export const bypassPreventionToggleSections = [
  {
    sectionId: "openingTimerMenuItem",
    storageKey: getConst.extensionEntryConfirmationToggleFeature,
    titleClass: "openingTimerScreen-translate-2",
    subtitleClass: "openingTimerScreen-translate-3",
    targetScreen: "openingTimerScreen",
    plusBadge: true,
  },
  {
    sectionId: "settingsProtectionMenuItem",
    storageKey: getConstNotSyncing.settingsProtectionConfig,
    storageBucket: "local",
    stateSelector: (config) => config?.active === true,
    titleClass: "settingsProtectionScreen-card-title",
    subtitleClass: "settingsProtectionScreen-card-subtitle",
    targetScreen: "settingsProtectionScreen",
    plusBadge: true,
  },
];

export const sessionFeatureToggleSections = [
  {
    sectionId: "youtubeBlockTemporaryMenuItem",
    storageKey: getConst.temporaryBlockToggleFeature,
    titleClass: "youtubeBlockingTemporaryScreen-translate-2",
    subtitleClass: "youtubeBlockingTemporaryScreen-translate-3",
    targetScreen: "youtubeBlockTemporaryScreen",
  },
  {
    sectionId: "youtubeBlockingScheduleMenuItem",
    storageKey: getConst.scheduleBlockToggleFeature,
    titleClass: "youtubeBlockingScheduleScreen-translate-2",
    subtitleClass: "youtubeBlockingScheduleScreen-translate-3",
    targetScreen: "youtubeBlockingScheduleScreen",
    plusBadge: true,
  },
  {
    sectionId: "environmentOptimizationMenuItem",
    storageKey: getConst.environmentOptimizationSettings,
    storageBucket: "root",
    stateSelector: (settings) =>
      (settings?.onYouTubeOpen?.mode ?? "keep") !== "keep" ||
      (settings?.scheduleRules?.length ?? 0) > 0,
    targetScreen: "environmentOptimizationScreen",
    plusBadge: true,
  },
  {
    sectionId: "youtubeEntryConfirmationMenuItem",
    storageKey: getConst.entryConfirmationToggleFeature,
    titleClass: "entryConfiramtionScreen-translate-1",
    subtitleClass: "entryConfiramtionScreen-translate-2",
    targetScreen: "youtubeEntryConfirmationScreen",
    plusBadge: true,
  },
  {
    sectionId: "youtubeSessionDurationMenuItem",
    storageKey: getConst.sessionDurationToggleFeature,
    titleClass: "sessionDurationScreen-translate-1",
    subtitleClass: "sessionDurationScreen-translate-2",
    targetScreen: "youtubeSessionDurationScreen",
    plusBadge: true,
  },
];

export const moreScreenLinkCards = [
  {
    sectionId: "extraLinksButton",
    leftSideElement: `<i class="actionCardIcon fa-solid fa-star"></i>`,
    titleClass: "enjoy-untrap-title",
    subtitleClass: "leave-a-review",
    chevronIcon: "fa-regular fa-up-right-from-square",
    href: "https://apps.apple.com/app/untrap-for-youtube/id1637438059?action=write-review",
    customWrapper: linkActionCardWrapper,
  },
  {
    sectionId: "ideasBugsLink",
    leftSideElement: `<i class="actionCardIcon fa-solid fa-message"></i>`,
    titleClass: "bugs-or-ideas-title",
    subtitleClass: "open-feedback-form",
    chevronIcon: "fa-regular fa-up-right-from-square",
    href: "https://untrap.app/support",
    customWrapper: linkActionCardWrapper,
  },
];

export const myOtherAppsCards = [
  {
    sectionId: "socialFocusLink",
    leftSideElement: `<img class="actionCardImage" alt="" src="popup/images/socialFocusLogo.png" />`,
    title: "SocialFocus",
    subtitleClass: "moreScreen-translate-42",
    href: "",
    customWrapper: linkActionCardWrapper,
  },
  {
    sectionId: "dumbPhoneLink",
    leftSideElement: `<img class="actionCardImage" alt="" src="popup/images/dumbPhoneLogo.png" />`,
    title: "Dumb Phone",
    subtitleClass: "moreScreen-translate-45",
    href: "https://apps.apple.com/app/id6451376191",
    customWrapper: linkActionCardWrapper,
  },
];

export const ecosystemBrowserCards = [
  {
    sectionId: "safariMac",
    browserId: "safari",
    device: "desktop",
    leftSideElement: `<i class="fa-brands fa-safari"></i>`,
    title: "Safari for Mac",
    href: reviewLinks.safari,
  },
  {
    sectionId: "safariMobile",
    browserId: "safari",
    device: "phone",
    leftSideElement: `<i class="fa-brands fa-safari"></i>`,
    title: "Safari for iPhone & iPad",
    href: reviewLinks.safari,
  },
  {
    sectionId: "chrome",
    leftSideElement: `<i class="fa-brands fa-chrome"></i>`,
    title: "Chrome",
    href: reviewLinks.chrome,
  },
  {
    sectionId: "firefox",
    leftSideElement: `<i class="fa-brands fa-firefox-browser"></i>`,
    title: "Firefox",
    href: reviewLinks.firefox,
  },
  {
    sectionId: "edge",
    leftSideElement: `<i class="fa-brands fa-edge"></i>`,
    title: "Edge",
    href: reviewLinks.edge,
  },
];
