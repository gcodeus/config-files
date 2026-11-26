/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// MARK: - Specify Browser

var browser = browser || chrome;

// MARK: - System Design Methods

function queryById(name) {
  return document.getElementById(name);
}

// MARK: - Parse helpers

function addZeroPrefix(number) {
  return ("0" + number).slice(-2);
}

function addSeconds(date, seconds) {
  date.setTime(date.getTime() + seconds * 1000);

  return date;
}

function getSecondsFromMinutes(seconds) {
  const SECONDS_IN_MINUTE = 60;

  return Number(seconds * SECONDS_IN_MINUTE);
}

// Extract content links

function extractChannelId(url) {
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

function extractVideoId(url) {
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

function extractCommentID(link) {
  const match = link.match(/[?&]lc=([^&]+)/);
  return match ? match[1] : null;
}

function extractPostID(link) {
  const match = link.match(/\/post\/([^\/]+)/);
  return match ? match[1] : null;
}

function inputBlocksClear(root) {
  const inputs = root.querySelectorAll(".verification-input");

  inputs.forEach((input) => {
    input.value = "";
  });
}

// DOM helpers

function checkCenteringConditions(flags) {
  if (!flags.untrap_video_page_hide_related_videos ||
      !flags.untrap_video_page_center_content) return false;
  const watch = document.querySelector("ytd-watch-flexy:not([hidden])");
  if (!watch) return false;

  const present = (selector) => watch.querySelector(selector);
  if (!flags.untrap_video_page_hide_live_chat && present("#chat:not([hidden])")) return false;
  if (!flags.untrap_video_page_hide_fundraiser &&
      present("ytd-donation-shelf-renderer:not([hidden])")) return false;
  // YouTube may insert playlist entries before it adds has-playlist-buttons.
  if (!flags.untrap_video_page_hide_playlist_panel && present(
    '#playlist:not([hidden])[has-playlist-buttons], #playlist:not([hidden])[playlist-type], ' +
    '#playlist:not([hidden]) ytd-playlist-panel-video-renderer',
  )) return false;

  const chapters = [
    "engagement-panel-macro-markers-auto-chapters",
    "engagement-panel-macro-markers-description-chapters",
  ];
  for (const panel of watch.querySelectorAll("ytd-engagement-panel-section-list-renderer")) {
    const id = panel.getAttribute("target-id");
    if (panel.hasAttribute("hidden") || id === "engagement-panel-ads") continue;
    if (id === "PAyouchat" && flags.untrap_video_page_hide_ask_button) continue;
    // Preserve every expanded tool, including modern transcript/Ask panels,
    // without depending on translated labels or a fixed list of tool IDs.
    if (panel.getAttribute("visibility") === "ENGAGEMENT_PANEL_VISIBILITY_EXPANDED") return false;
    if (flags.untrap_video_page_auto_shows_chapters_in_sidebar && chapters.includes(id)) return false;
  }
  return true;
}

let centeringRequest = 0;

function validateCenterPageOption(attribute, isCurrent = () => true) {
  const request = ++centeringRequest;
  return Promise.resolve(runtimeSnapshotService.ready).then(async () => {
    if (request !== centeringRequest || !isCurrent()) return;
    const current = runtimeSnapshotService.getCurrent() ?? {};
    // Revealing an allowed tool must not wait for (or depend on) another storage read.
    if (!attribute || !checkCenteringConditions(current.flags ?? {})) {
      applyStyles(current.css ?? "");
      return;
    }
    const result = await storageService.get(getConst.remoteOptionsData);
    if (request !== centeringRequest || !isCurrent()) return;
    const { css = "", flags = {} } = runtimeSnapshotService.getCurrent() ?? {};
    const settings = result[getConst.remoteOptionsData]?.desktop ?? [];
    const styles = settings.find(item => item.settings_id === "untrap_video_page_center_content")?.styles ?? [];
    // Re-read the DOM after the asynchronous storage read. A panel may have
    // opened, or a playlist may have arrived, while the request was pending.
    const shouldCenter = attribute && checkCenteringConditions(flags);
    applyStyles(shouldCenter ? `${css}\n${processStyles(styles)}` : css);
  }).catch(() => {
    // Keep the already-applied base snapshot when remote styles are unavailable.
    globalThis.UnTrapContentDiagnostics?.count("attributesRuntime", "errors");
  });
}

function inputsBlocksHandler(verifyEmailButton, verificationCode, root) {
  const inputs = root.querySelectorAll(".verification-input");

  function updateVerificationCode() {
    verificationCode.value = Array.from(inputs)
      .map((input) => input.value)
      .join("");

    if (verifyEmailButton) {
      if (verificationCode.value.length == 6) {
        verifyEmailButton.removeAttribute("disabled");
      } else {
        verifyEmailButton.setAttribute("disabled", "");
      }
    }
  }

  inputs.forEach((input, index) => {
    input.addEventListener("input", (e) => {
      const value = e.target.value;

      // Allow only single digit
      if (value.length > 1) {
        e.target.value = value.slice(0, 1);
      }

      // Move to next input if current is filled, or blur if last input
      if (value.length === 1) {
        if (index < inputs.length - 1) {
          inputs[index + 1].focus();
        } else {
          input.blur(); // Remove focus from last input
        }
      }

      // Validate input
      if (value && !/^[0-9]$/.test(value)) {
        e.target.value = "";
      }

      updateVerificationCode();
    });

    input.addEventListener("keydown", (e) => {
      // Move to previous input on backspace if empty
      if (e.key === "Backspace" && !input.value && index > 0) {
        inputs[index - 1].focus();
      }

      // If the input has a value and a digit key is pressed, clear the input first
      if (input.value && /^[0-9]$/.test(e.key)) {
        input.value = ""; // Clear the existing value before new input
      }

      if (e.key === "Backspace") {
        setTimeout(updateVerificationCode, 0);
      }
    });

    // Handle paste event
    input.addEventListener("paste", (e) => {
      e.preventDefault();
      const pastedData = e.clipboardData.getData("text").replace(/\D/g, "");
      if (pastedData.length) {
        for (let i = 0; i < inputs.length && i < pastedData.length; i++) {
          inputs[i].value = pastedData[i];
          if (i < inputs.length - 1 && i < pastedData.length - 1) {
            inputs[i + 1].focus();
          } else {
            inputs[i].blur();
          }
        }
      }

      updateVerificationCode();
    });
  });
}

// Runtime helpers

function processStyles(styles) {
  const displayNoneSelectors = [];
  const customStyles = [];

  styles.forEach((style) => {
    if (style.includes("!important")) {
      customStyles.push(style);
    } else {
      displayNoneSelectors.push(style);
    }
  });

  let finalCss = "";

  if (displayNoneSelectors.length > 0) {
    finalCss += displayNoneSelectors
      .map((selector) => `${selector} {\n  display: none !important;\n}`)
      .join("\n");
    finalCss += "\n";
  }

  if (customStyles.length > 0) {
    finalCss += customStyles.join("\n");
  }

  return finalCss;
}

// Sync helpers

function notEqualDefaultValue(value) {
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

function filterObjectRecursively(obj, key) {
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

// Other helpers

function isSafari() {
  const ua = navigator.userAgent;
  const isSafariBrowser = ua.includes("Safari") && !ua.includes("Chrome");

  // Дополнительная проверка для WebKit
  const isWebKit = ua.includes("AppleWebKit");

  return isSafariBrowser && isWebKit;
}

function isBrowserSafari() {
  let userAgent = window.navigator.userAgent;

  if (userAgent.includes("Safari") && !userAgent.includes("Chrome")) {
    return true;
  } else {
    return false;
  }
}

function isFirefox() {
  let userAgent = window.navigator.userAgent;

  if (userAgent.match(/firefox|fxios/i)) {
    return true;
  } else {
    return false;
  }
}

function isDesktop(href) {
  const desktopUrlParts = ["www.youtube.com"];
  const mobileUrlParts = ["m.youtube.com"];

  if (href.includes(desktopUrlParts) && !href.includes(mobileUrlParts)) {
    return true;
  } else if (!href.includes(desktopUrlParts) && href.includes(mobileUrlParts)) {
    return false;
  } else {
    return true;
  }
}

function getChangedValues(changes, storageKey, ...path) {
  const change = changes[storageKey];
  if (!change) return null;

  const newValue = change.newValue ?? {};
  const oldValue = change.oldValue ?? {};

  const getNestedValue = (obj, pathArray) => {
    return pathArray.reduce((current, key) => current?.[key], obj);
  };

  return {
    newValue: getNestedValue(newValue, path),
    oldValue: getNestedValue(oldValue, path),
  };
}
