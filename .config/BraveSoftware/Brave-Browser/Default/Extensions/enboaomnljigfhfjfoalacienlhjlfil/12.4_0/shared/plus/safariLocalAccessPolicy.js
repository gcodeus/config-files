/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// Production default. The local Safari test-copy tool changes only its copied
// resource, never the acquisition cutoff, receipt, account or subscription.
export const safariLocalAccessExceptionEnabled = true;

export function effectiveSafariLocalAccess(access, enabled) {
  return enabled === false && ["paidDistribution", "legacy"].includes(access)
    ? "free"
    : access;
}
