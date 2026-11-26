/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { summarizeStateSettingsList } from "../../shared/constants/stateBuckets.js";
import { browser } from "../../shared/globalHelpers.js";
import {
  getConst,
  getConstNotSyncing,
} from "../../shared/constants/storageKeys.js";

import { storageMutations } from "../core/storageContext.js";
import { storageService } from "../services/storageService.js";

let checkedStates = {};

export function notEqualDefaultValue(value) {
  return (
    value !== false &&
    value !== "" &&
    value !== "0" &&
    value !== "default" &&
    value !== "hqdefault" &&
    value !== null &&
    value !== undefined &&
    value !== "auto" &&
    value !== "off" &&
    (!Array.isArray(value) || value.length > 0) &&
    (typeof value !== "object" ||
      value === null ||
      Object.keys(value).length > 0)
  );
}

export function filterObjectRecursively(obj, key) {
  if (obj === null || obj === undefined) {
    return undefined;
  }

  if (typeof obj !== "object") {
    return key === "untrap_is_user_pro" ||
      summarizeStateSettingsList.includes(key) ||
      notEqualDefaultValue(obj)
      ? obj
      : undefined;
  }

  if (Array.isArray(obj)) {
    const filtered = obj
      .map((item) => filterObjectRecursively(item))
      .filter((item) => item !== undefined);
    return filtered.length > 0 ? filtered : undefined;
  }

  const result = {};
  for (const objKey of Object.keys(obj)) {
    const filteredValue = filterObjectRecursively(obj[objKey], objKey);
    if (filteredValue !== undefined) {
      result[objKey] = filteredValue;
    }
  }

  return Object.keys(result).length > 0 ? result : undefined;
}

export function isEmptyObject(obj) {
  return (
    obj !== null &&
    typeof obj === "object" &&
    !Array.isArray(obj) &&
    Object.keys(obj).length === 0
  );
}

export function configMapRoutes(routes, value) {
  return Object.fromEntries(routes.map((route) => [route, value]));
}

export function normalizePromt(promt) {
  return (promt ?? "").replace(/\s+/g, " ").trim();
}

export async function setVersionToIdeasBugsLink(root) {
  const result = await storageService.get(getConst.lifecycleMeta);
  const lifecycleMeta = result[getConst.lifecycleMeta] ?? {};
  const releaseVersion = lifecycleMeta.optionsVersion ?? "";

  const app_version = browser.runtime.getManifest().version;

  if (releaseVersion) {
    root.querySelectorAll("#ideasBugsLink").forEach((el) => {
      el.href = `https://untrap.app/support?version=${releaseVersion}&app_version=${app_version}`;
    });
  }
}

export async function leaveReviewHandler(e) {
  e.preventDefault();
  const linkToWebsite =
    e.currentTarget.getAttribute("href") ??
    e.currentTarget.dataset.reviewUrl ??
    "";

  const { [getConstNotSyncing.notSyncingState]: notSyncingState = {} } =
    await storageService.get(getConstNotSyncing.notSyncingState);

  const leaveReviewVisited =
    notSyncingState[getConstNotSyncing.leaveReviewVisited] ?? false;

  if (!leaveReviewVisited) {
    await storageMutations.setLocalPreference(
      getConstNotSyncing.leaveReviewVisited,
      true,
    );
  }

  if (notSyncingState[getConstNotSyncing.askAgainDate] != null) {
    await storageMutations.setLocalPreference(
      getConstNotSyncing.askAgainDate,
      null,
    );
  }

  const [activeTab] = await browser.tabs.query({
    active: true,
    currentWindow: true,
  });
  const createProperties = {
    url: linkToWebsite,
    active: true,
  };

  if (Number.isInteger(activeTab?.windowId)) {
    createProperties.windowId = activeTab.windowId;
  }

  await browser.tabs.create(createProperties);
}

export function parseDateFromUKFormat(dateString) {
  const [day, month, year] = dateString.split(".").map(Number);
  return new Date(year, month - 1, day);
}

export function getDaysDifference(fromDateString, toDateString) {
  const fromDate = parseDateFromUKFormat(fromDateString);
  const toDate = parseDateFromUKFormat(toDateString);

  return Math.floor((toDate - fromDate) / (1000 * 60 * 60 * 24));
}
