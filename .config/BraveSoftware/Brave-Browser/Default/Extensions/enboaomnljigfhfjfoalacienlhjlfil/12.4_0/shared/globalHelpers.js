/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// MARK: - Specify Browser

globalThis.browser ??= globalThis.chrome;
export const browser = globalThis.browser;

// MARK: - System Design Methods

export function queryById(name) {
  return document.getElementById(name);
}

export function querySelector(selector) {
  return document.querySelector(selector);
}

// MARK: - Popup helpers

export function addZeroPrefix(number) {
  return ("0" + number).slice(-2);
}

export function addSeconds(date, seconds) {
  date.setTime(date.getTime() + seconds * 1000);

  return date;
}

// Extract content links

export function extractChannelId(url) {
  if (url.includes("@")) {
    // Case 1 @username
    const match = url.match(/@([^/?]+)/);
    return match ? match[1] : null;
  } else if (url.includes("/channel/")) {
    // Case 2 channel/UC6rwiIxv0w2fbmmr66wl1rA
    const match = url.match(/channel\/([^/?]+)/);
    return match ? match[1] : null;
  } else {
    // Not a valid YouTube channel link
    return null;
  }
}

export function extractVideoId(url) {
  if (url.includes("/watch?v=")) {
    // Case 1 watch?v=-CoIUNSsl04
    const match = url.match(/[?&]v=([^&]+)/);
    return match ? match[1] : null;
  } else if (url.includes("/shorts/")) {
    // Case 2 shorts/dol2GgVE5Vs
    const match = url.match(/shorts\/([^/?]+)/);
    return match ? match[1] : null;
  } else {
    // Not a valid YouTube video link
    return null;
  }
}

export function extractCommentID(link) {
  const match = link.match(/[?&]lc=([^&]+)/);
  return match ? match[1] : null;
}

export function extractPostID(link) {
  const match = link.match(/\/post\/([^\/]+)/);
  return match ? match[1] : null;
}

export function getSecondsFromMinutes(seconds) {
  const SECONDS_IN_MINUTE = 60;

  return Number(seconds * SECONDS_IN_MINUTE);
}

export function isSafari() {
  const ua = navigator.userAgent;
  const isSafariBrowser = ua.includes("Safari") && !ua.includes("Chrome");

  // Дополнительная проверка для WebKit
  const isWebKit = ua.includes("AppleWebKit");

  return isSafariBrowser && isWebKit;
}

// MARK: - Page Constants
