/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// This is an outbound account fence, not token authentication. The API still
// verifies the JWT signature and claims. Never persist or log its payload.
function tokenIdentity(accessToken) {
  try {
    const encoded = accessToken.split(".")[1].replaceAll("-", "+").replaceAll("_", "/");
    const claims = JSON.parse(atob(encoded));
    if (!claims.sub || !claims.sid || !claims.product) throw new Error();
    return { uuid: claims.sub, sessionId: claims.sid, product: claims.product };
  } catch { throw new Error("cloud_sync_token_identity_invalid"); }
}

export function createCloudSettingsAdapter({ api, authorizedRequest }) {
  async function fetchSettings() {
    const response = await authorizedRequest((accessToken) =>
      api.getSettings({ accessToken }),
    );
    const settings = response?.settings;
    if (!settings || typeof settings !== "object") {
      throw new Error("cloud_sync_invalid_payload");
    }
    return {
      untrap_FeaturesSettings: settings.features,
      untrap_DesktopSettings: settings.desktop,
      untrap_MobileSettings: settings.mobile,
      untrap_LastSettingsModified: settings.last_modified,
    };
  }

  async function updateSettings(request) {
    const response = await authorizedRequest((accessToken) =>
      api.updateSettings({
        accessToken,
        settings: {
          features: request.featuresSettings,
          last_modified: request.lastModified,
        },
      }),
    );
    if (response?.updated !== true) {
      throw new Error("cloud_sync_update_rejected");
    }
    return "Updated";
  }

  async function fetchSync({ platform }, guard) {
    const response = await authorizedRequest(async accessToken => {
      await guard?.assertCurrent();
      guard?.assertIdentity(tokenIdentity(accessToken));
      return api.getSettingsSync({ accessToken, platform });
    });
    if (!response?.sync || typeof response.sync !== "object") {
      throw new Error("cloud_sync_invalid_payload");
    }
    return response.sync;
  }

  async function mergeSync(request, guard) {
    const response = await authorizedRequest(async accessToken => {
      await guard?.assertCurrent();
      guard?.assertIdentity(tokenIdentity(accessToken));
      return api.mergeSettingsSync({ accessToken, request });
    });
    if (!response?.sync || typeof response.sync !== "object") {
      throw new Error("cloud_sync_invalid_payload");
    }
    return response.sync;
  }

  return Object.freeze({ fetchSettings, updateSettings, fetchSync, mergeSync });
}
