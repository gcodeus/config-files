/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export function canUseCloudSync({
  appIsPro,
  uuid,
  isCloudSyncing,
  isEnableExtension,
}) {
  return (
    Boolean(appIsPro) &&
    Boolean(uuid) &&
    isCloudSyncing &&
    Boolean(isEnableExtension)
  );
}

export function shouldApplyRemoteSettings({
  remoteLastModified,
  localLastSync,
}) {
  return Number(remoteLastModified) > Number(localLastSync ?? "0");
}

export function getSyncFields() {
  return ["untrap_LastSettingsModified", "untrap_FeaturesSettings"];
}
