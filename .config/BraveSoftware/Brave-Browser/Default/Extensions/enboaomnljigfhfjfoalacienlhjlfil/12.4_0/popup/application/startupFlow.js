/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst } from "../../shared/constants/storageKeys.js";
import { tryToSyncFromServer } from "../scripts/syncMethods.js";
import { isBrowserSafari } from "./optionsCatalog.js";
import { loadBundledOptionsProjection } from "./optionsCatalog.js";
import {
  storageMutations,
  storageSelectors,
} from "../core/storageContext.js";
import { storageService } from "../services/storageService.js";
import { messagingService } from "../services/messagingService.js";

// Compatibility fallback for browsers/builds where background readiness failed.
export async function checkUpdates() {
  const {
    [getConst.remoteOptionsData]: remoteOptionsData = {
      desktop: [],
      mobile: [],
    },
  } = await storageService.get(getConst.remoteOptionsData);

  if (!remoteOptionsData.desktop.length || !remoteOptionsData.mobile.length) {
    await fillRemoteOptionsFromBundle();
  }
}

export async function handleUserAuthSession() {
  const safari = isBrowserSafari();

  if (!safari) {
    try {
      const tokenStatus = await messagingService.userAuthStatus();
      if (tokenStatus?.ok === true && tokenStatus.active === true) {
        tryToSyncFromServer();
        return;
      }
    } catch (error) {
      console.error("Token session restore unavailable:", error);
    }
  }
  if (safari && (await storageSelectors.getUserUuid())) {
    tryToSyncFromServer();
  }
}

async function fillRemoteOptionsFromBundle() {
  const { catalog, remoteOptionsData } = await loadBundledOptionsProjection();

  await storageService.executeSemantic(
    storageService.semanticCommands.catalogReplace,
    remoteOptionsData,
  );

  await storageMutations.setCurrentSettingsReleaseVersion(catalog.catalogVersion);
}
