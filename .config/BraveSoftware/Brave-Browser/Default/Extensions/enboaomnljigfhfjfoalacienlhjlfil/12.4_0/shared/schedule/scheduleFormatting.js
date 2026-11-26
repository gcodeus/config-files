/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { normalizeScheduleGroups } from "./scheduleValidation.js";

export function formatScheduleGroups(configuration) {
  return normalizeScheduleGroups(configuration)
    .map((group) => {
      const days = Array.isArray(group?.days) ? group.days.join(", ") : "";
      const intervals = Array.isArray(group?.intervals)
        ? group.intervals.map((interval) => `${interval.from} - ${interval.to}`)
        : [];
      return [days, ...intervals].filter(Boolean).join("\n");
    })
    .filter(Boolean)
    .join("\n\n");
}
