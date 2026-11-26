/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createGuardedTabReloadCoordinator } from "../../shared/foundation/runtime/guardedTabReload.js";
export { shouldReloadTabsForInstallReason } from "../../shared/foundation/runtime/guardedTabReload.js";
export { reloadMatchingDocument as reloadMatchingYouTubeDocument } from "../../shared/foundation/runtime/guardedTabReload.js";
export const PREPARE_RUNTIME_RELOAD = "untrapPrepareRuntimeReload";

// Exact document hosts, not the broader manifest permission inventory.
export const RUNTIME_UPDATE_POLICY = Object.freeze({
  hosts: Object.freeze(["www.youtube.com", "m.youtube.com"]),
  excludedPathPrefixes: Object.freeze(["/signin", "/oops"]),
  preservePinnedTabs: true,
});

export function createTabRuntimeUpdateCoordinator({ browserApi }) {
  return createGuardedTabReloadCoordinator({ browserApi, policy: RUNTIME_UPDATE_POLICY });
}
