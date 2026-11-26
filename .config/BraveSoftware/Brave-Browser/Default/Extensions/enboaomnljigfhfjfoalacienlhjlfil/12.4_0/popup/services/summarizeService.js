/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { messagingService } from "./messagingService.js";

export const summarizeService = {
  summarizeLimitsCheck: async function () {
    return await messagingService.userAuthSummaryLimits();
  },
};
