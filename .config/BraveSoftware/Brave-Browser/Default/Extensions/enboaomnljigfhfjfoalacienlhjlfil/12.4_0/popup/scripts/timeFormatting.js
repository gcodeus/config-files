/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

const TIMER_FORMATS = {
  seconds: (totalSeconds) => String(totalSeconds).padStart(2, "0"),

  minutes: (totalSeconds) => {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  },

  hours: (totalSeconds) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  },
};

export function formatSessionTimeRemaining({
  sessionTimeoutTime,
  lastedTime,
  format = "minutes",
}) {
  const totalSeconds = sessionTimeoutTime * 60;
  const remainingSeconds = Math.max(0, totalSeconds - lastedTime);
  const formatter = TIMER_FORMATS[format] ?? TIMER_FORMATS.minutes;

  return formatter(remainingSeconds);
}
