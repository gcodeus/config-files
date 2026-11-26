/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export const productConfig = Object.freeze({
  id: "untrap",
  name: "UnTrap for YouTube",
  storagePrefix: "untrap",
  supportedHosts: Object.freeze(["youtube.com"]),
  capabilities: Object.freeze({
    authentication: true,
    cloudSync: true,
    entitlement: true,
    timers: true,
  }),
});
