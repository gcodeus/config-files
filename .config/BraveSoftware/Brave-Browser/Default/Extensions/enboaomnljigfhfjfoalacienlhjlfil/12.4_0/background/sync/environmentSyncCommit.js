/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst } from "../../shared/constants/storageKeys.js";
import { updateActiveEnvironmentSettings } from "../../shared/environments/environmentModel.js";

// Called inside the settings transaction, before its acknowledgement is saved.
// A tombstone removes the live value but its environment snapshot stores the
// platform default, so switching environments cannot resurrect a removed value.
export function prepareEnvironmentSyncCommit({ store, patch, descriptors, platform, now }) {
  if (!Object.hasOwn(patch, getConst.optionsState)) return {};
  const values = { ...patch[getConst.optionsState] };
  for (const descriptor of descriptors) {
    if (descriptor.kind !== "option" || !descriptor.platforms.has(platform) || descriptor.path.length !== 1) continue;
    const id = descriptor.path[0];
    if (Object.hasOwn(values, id)) continue;
    const fallback = descriptor.defaults?.[platform] ?? descriptor.defaults?.all;
    if (fallback !== undefined) values[id] = structuredClone(fallback);
  }
  const previous = store[getConst.environmentState];
  const next = updateActiveEnvironmentSettings(previous, values, now);
  return next === previous ? {} : { [getConst.environmentState]: next };
}
