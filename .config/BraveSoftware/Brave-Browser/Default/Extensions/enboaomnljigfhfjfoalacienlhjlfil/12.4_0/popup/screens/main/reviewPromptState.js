/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

function parseLegacyReviewDate(value) {
  if (typeof value !== "string") return null;

  const match = value.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (!match) return null;

  const [, day, month, year] = match.map(Number);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date.getTime();
}

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

export const REVIEW_DISMISSAL_COOLDOWN_DAYS = Object.freeze([14, 30, 90]);
export const MAX_AUTOMATIC_REVIEW_PROMPT_DISMISSALS =
  REVIEW_DISMISSAL_COOLDOWN_DAYS.length;

export function normalizeReviewDismissalCount(value) {
  const count = Number(value);
  if (!Number.isInteger(count) || count <= 0) return 0;
  return Math.min(count, MAX_AUTOMATIC_REVIEW_PROMPT_DISMISSALS);
}

export function createReviewDismissalPlan(value, now = Date.now()) {
  const previousCount = normalizeReviewDismissalCount(value);
  const dismissCount = Math.min(
    previousCount + 1,
    MAX_AUTOMATIC_REVIEW_PROMPT_DISMISSALS,
  );
  const cooldownDays = REVIEW_DISMISSAL_COOLDOWN_DAYS[dismissCount - 1];

  return Object.freeze({
    dismissCount,
    cooldownDays,
    remindAfter: now + cooldownDays * DAY_IN_MILLISECONDS,
    permanentlyDismissed:
      dismissCount >= MAX_AUTOMATIC_REVIEW_PROMPT_DISMISSALS,
  });
}

export function isReviewPromptPermanentlyDismissed(value) {
  return (
    normalizeReviewDismissalCount(value) >=
    MAX_AUTOMATIC_REVIEW_PROMPT_DISMISSALS
  );
}

export function getReviewReminderTimestamp(value) {
  if (Number.isFinite(value)) return value;

  if (typeof value === "string" && value.trim() !== "") {
    const numericValue = Number(value);
    if (Number.isFinite(numericValue)) return numericValue;
  }

  return parseLegacyReviewDate(value);
}

export function isReviewCooldownActive(value, now = Date.now()) {
  const remindAfterTimestamp = getReviewReminderTimestamp(value);
  return remindAfterTimestamp !== null && remindAfterTimestamp > now;
}

export function isReviewReminderDue(value, now = Date.now()) {
  const remindAfterTimestamp = getReviewReminderTimestamp(value);
  return remindAfterTimestamp !== null && remindAfterTimestamp <= now;
}

export function shouldDisplayReviewPrompt({
  eligible,
  reviewCompleted,
  cooldownActive,
  dismissedForSession,
  permanentlyDismissed = false,
  competingOverlayOpen = false,
}) {
  return (
    eligible &&
    !reviewCompleted &&
    !cooldownActive &&
    !dismissedForSession &&
    !permanentlyDismissed &&
    !competingOverlayOpen
  );
}
