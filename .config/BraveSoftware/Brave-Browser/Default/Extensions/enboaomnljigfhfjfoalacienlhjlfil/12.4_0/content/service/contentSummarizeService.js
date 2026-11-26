/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

const summarizeService = {
  summarizeRequest: async function ({
    body,
    controller,
    fetchUrl,
    timeoutMs = 900_000,
  }) {
    return await summarizeFetchFunction(body, controller, fetchUrl, timeoutMs);
  },
};
