/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export const SESSION_FOOTER_MODES = Object.freeze({
  hidden: "hidden",
  activeFinite: "active_finite",
  activeInfinite: "active_infinite",
  cooldown: "cooldown",
});

const HIDDEN_PRESENTATION = Object.freeze({
  visible: false,
  mode: SESSION_FOOTER_MODES.hidden,
  deadline: null,
  elapsedFrom: null,
  action: null,
});

export function formatSessionElapsed(startedAt, now = Date.now()) {
  const seconds = Math.max(0, Math.floor((now - startedAt) / 1_000));
  const hours = Math.floor(seconds / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);
  const remainder = seconds % 60;
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`
    : `${minutes}:${String(remainder).padStart(2, "0")}`;
}

export function isSessionFooterRouteEligible(routeName) {
  return routeName === "mainScreen";
}

export function resolveSessionFooterPresentation(session) {
  if (!session || session.hasFeatureParticipation !== true) {
    return HIDDEN_PRESENTATION;
  }

  if (session.phase === "active") {
    const hasFiniteDuration =
      Number.isFinite(session.durationMinutes) &&
      Number.isFinite(session.durationEndsAt);

    return {
      visible: true,
      mode: hasFiniteDuration
        ? SESSION_FOOTER_MODES.activeFinite
        : SESSION_FOOTER_MODES.activeInfinite,
      deadline: hasFiniteDuration ? session.durationEndsAt : null,
      elapsedFrom: hasFiniteDuration || !Number.isFinite(session.startedAt)
        ? null
        : session.startedAt,
      action: "end",
    };
  }

  if (session.phase === "cooldown") {
    return {
      visible: true,
      mode: SESSION_FOOTER_MODES.cooldown,
      deadline: Number.isFinite(session.cooldownEndsAt)
        ? session.cooldownEndsAt
        : null,
      elapsedFrom: null,
      action: "skip",
    };
  }

  return HIDDEN_PRESENTATION;
}
