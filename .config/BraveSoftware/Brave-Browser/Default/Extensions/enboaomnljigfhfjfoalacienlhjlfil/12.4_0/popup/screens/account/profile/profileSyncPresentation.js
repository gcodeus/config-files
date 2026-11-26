/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import "../../../../shared/uiLocalization.js";

const t = (key) => globalThis.UnTrapUiCopy.get(key);

export function getCrossPlatformSyncPresentation({
  syncEnabled,
  syncStatus = {},
} = {}) {
  if (!syncEnabled) {
    return {
      hidden: true,
      checked: false,
      disabled: true,
      statusText: "",
    };
  }

  const checked = syncStatus.crossPlatformEnabled === true;
  const recoveryRequired = syncStatus.recovery?.required === true;
  const statusText = recoveryRequired
    ? t("sync.recoveryTitle")
    : syncStatus.lastError
      ? t("sync.attention")
      : syncStatus.pendingOperation
        ? t("sync.syncing")
        : checked
        ? t("sync.enabled")
        : t("sync.disabled");

  return {
    hidden: false,
    checked,
    disabled: recoveryRequired,
    statusText,
  };
}
