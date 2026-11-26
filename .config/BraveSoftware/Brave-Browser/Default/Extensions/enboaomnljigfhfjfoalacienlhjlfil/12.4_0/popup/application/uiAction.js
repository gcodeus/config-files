/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

function reportUiActionError(error, label) {
  if (
    error?.message === "settings_protection_cancelled" ||
    error?.message === "plus_required" ||
    error?.message === "native_entitlement_unavailable"
  ) return;
  console.error(label, error);
}

function reportSafely(onError, error, label) {
  try {
    onError(error, label);
  } catch (reportingError) {
    console.error("Unable to report popup action failure", reportingError);
  }
}

export function createUiActionHandler(
  action,
  {
    label = "Popup action failed",
    onError = reportUiActionError,
  } = {},
) {
  if (typeof action !== "function") {
    throw new TypeError("UI action must be a function");
  }

  return function handleUiAction(...args) {
    let result;
    try {
      result = action.apply(this, args);
    } catch (error) {
      reportSafely(onError, error, label);
      return;
    }
    void Promise.resolve(result).catch((error) =>
      reportSafely(onError, error, label),
    );
  };
}
