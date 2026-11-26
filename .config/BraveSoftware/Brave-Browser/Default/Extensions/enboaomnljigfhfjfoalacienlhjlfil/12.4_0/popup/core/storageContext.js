/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createStorageMutations } from "../../shared/storage/storageMutations.js";
import { createStorageSelectors } from "../../shared/storage/storageSelectors.js";
import { storageService } from "../services/storageService.js";

/**
 * Popup-owned storage ports. This module deliberately has no bootstrap, router,
 * screen, or application-flow dependencies, so leaf modules can consume the
 * storage boundary without importing the popup entry point.
 */
export const storageMutations = createStorageMutations({ storageService });
export const storageSelectors = createStorageSelectors({ storageService });
