/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { appObject } from "./appVars.js";

import { browser } from "../../shared/globalHelpers.js";
import { getConstNotSyncing } from "../../shared/constants/storageKeys.js";
import { normalizeSupportedLocale } from "../constants/locales.js";
import { detectClientPlatform } from "../../shared/runtime/devicePlatform.js";

import { uiStateService } from "../services/uiStateService.js";
import { withStartupDeadline } from "../application/startupRequest.js";

const userAgent = window.navigator.userAgent;

// MARK: - Set Device
const device = detectClientPlatform(window.navigator) === "mobile" ? "phone" : "laptop";

uiStateService.setAttribute({
  element: document.documentElement,
  key: "data-device",
  value: device,
});
appObject.app_device = device;

// MARK: - Set Browser

function setBrowserName() {
  var browserName = "";

  if (
    userAgent.includes("Safari") &&
    !userAgent.includes("Chrome") &&
    !userAgent.includes("Edge")
  ) {
    // Safari
    browserName = "safari";
  } else if (userAgent.includes("Edg") || userAgent.includes("Edge")) {
    // Edge
    browserName = "edge";
  } else if (userAgent.match(/firefox|fxios/i)) {
    // Firefox
    browserName = "firefox";
  } else if (userAgent.includes("Chrome") && !userAgent.includes("Edg")) {
    // Chrome (and not Edge)
    browserName = "chrome";
  } else if (userAgent.includes("Whale")) {
    // Whale
    browserName = "whale";
  } else {
    // Default or unrecognized browser
    browserName = "chrome";
  }

  uiStateService.setAttribute({
    element: document.documentElement,
    key: "data-browser",
    value: browserName,
  });

  appObject.app_browser = browserName;
}

setBrowserName();

// MARK: - Set Language

export function getLangCodeByBrowser() {
  const locale = window.navigator.language || window.navigator.userLanguage;
  return normalizeSupportedLocale(locale);
}

export function isValidLocale(locale) {
  return normalizeSupportedLocale(locale) !== null;
}

export async function setLanguage() {
  let notSyncingState = {};

  try {
    const result = await withStartupDeadline(
      () => browser.storage.local.get(getConstNotSyncing.notSyncingState),
      { timeoutMs: 1_800, errorCode: "startup_storage_read_timeout" },
    );
    notSyncingState = result[getConstNotSyncing.notSyncingState] ?? {};
  } catch (error) {
    // Language selection must never prevent an iframe or popup from mounting.
    // Fall back to the browser locale when storage is temporarily unavailable.
    console.warn("[UnTrap] Unable to read the saved language", error);
  }

  const language =
    notSyncingState[getConstNotSyncing.extensionLanguage] ?? "auto";

  if (language == "auto") {
    const userLocale = getLangCodeByBrowser();
    appObject.app_language = userLocale ?? "en";
  } else {
    appObject.app_language = normalizeSupportedLocale(language) ?? "en";
  }

  if (appObject.app_language == "ar" || appObject.app_language == "he") {
    uiStateService.setAttribute({
      element: document.documentElement,
      key: "dir",
      value: "rtl",
    });
  } else {
    document.documentElement.removeAttribute("dir");
  }

  globalThis.UnTrapUiCopy.setLocale(appObject.app_language);
  document.documentElement.lang = appObject.app_language;

  return appObject.app_language;
}
