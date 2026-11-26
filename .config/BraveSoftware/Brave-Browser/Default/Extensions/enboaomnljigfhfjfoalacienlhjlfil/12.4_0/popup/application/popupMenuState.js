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

export const popupMenuSections = Object.freeze({
  focus: "focus",
  summary: "summary",
});

const summaryRoutes = Object.freeze({
  keyInsights: "summaryKeyInsightsScreen",
  timeStampsSummary: "summaryTimestampsScreen",
  topComments: "summaryCommentsScreen",
  transcripts: "summaryTranscriptScreen",
});

const summaryTabsByRoute = Object.freeze(
  Object.fromEntries(
    Object.entries(summaryRoutes).map(([tabId, routeName]) => [
      routeName,
      tabId,
    ]),
  ),
);

export function resolveRememberedPopupRoute({ section, summaryTab }) {
  if (section !== popupMenuSections.summary) return "mainScreen";
  return summaryRoutes[summaryTab] ?? summaryRoutes.keyInsights;
}

export async function readRememberedPopupRoute(storageService) {
  const result = await storageService.get([
    getConst.system,
    getConstNotSyncing.notSyncingState,
  ]);
  const systemState = result[getConst.system] ?? {};
  const summaryState = systemState[getConst.summarizeWindowState] ?? {};
  const localState = result[getConstNotSyncing.notSyncingState] ?? {};

  return resolveRememberedPopupRoute({
    section:
      localState[getConstNotSyncing.popupMenuSection] ??
      popupMenuSections.focus,
    summaryTab: summaryState[getConst.pickedTab] ?? "keyInsights",
  });
}

export async function savePopupMenuSection(storageMutations, section) {
  if (!Object.values(popupMenuSections).includes(section)) return false;
  await storageMutations.setLocalPreference(
    getConstNotSyncing.popupMenuSection,
    section,
  );
  return true;
}

export async function savePopupSummaryTab(storageMutations, routeName) {
  const tabId = summaryTabsByRoute[routeName];
  if (!tabId) return false;
  await storageMutations.setSummarizePickedTab(tabId);
  return true;
}
