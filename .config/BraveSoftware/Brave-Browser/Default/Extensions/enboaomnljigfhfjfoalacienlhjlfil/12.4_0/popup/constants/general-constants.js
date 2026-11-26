/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export const listOfFilteringKeyWords = {
  untrap_global_hide_all_shorts: ["short"],
  untrap_global_hide_all_ads: ["_ads"],
};
export var ACTUAL_CATEGORIES = [];
export const previousTerms = {
  value: [],
};
// Locked Prompt
export const MIN_LENGTH_LOCKED_PROMT = 30;
export const MAX_LENGTH_LOCKED_PROMT = 1000;

// Entry Confirmation
export const MAX_ENTRY_CONFIRMATION_COUNTDOWN = 300;
export const MAX_ENTRY_CONFIRMATION_SESSION_TIMEOUT = 120;

// Session Duration
export const MAX_SESSION_DURATION = 1440;
export const MAX_SESSION_TIMEOUT_DURATION = 120;
