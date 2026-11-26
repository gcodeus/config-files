/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

const RETRYABLE_ACCESS_CODES = new Set([
  "access_token_expired",
  "invalid_access_token",
]);

export function createAuthorizedAccess({
  browserApi,
  tokenSessionCoordinator,
  isSafariRuntime,
  getSafariAccessToken,
}) {
  async function safariRequest(operation) {
    let accessToken = await getSafariAccessToken({ browserApi });
    try {
      return await operation(accessToken);
    } catch (error) {
      if (!RETRYABLE_ACCESS_CODES.has(error?.code)) throw error;
      accessToken = await getSafariAccessToken({
        browserApi,
        forceRefresh: true,
      });
      return await operation(accessToken);
    }
  }

  async function authorizedCloudRequest(operation) {
    if (isSafariRuntime()) return await safariRequest(operation);
    if (!(await tokenSessionCoordinator.hasSession())) {
      throw new Error("cloud_sync_auth_required");
    }
    return await tokenSessionCoordinator.authorizedRequest(operation);
  }

  async function withSummaryAccess(operation) {
    if (isSafariRuntime()) return await safariRequest(operation);
    return await tokenSessionCoordinator.authorizedRequest(operation);
  }

  return Object.freeze({
    authorizedCloudRequest,
    withSummaryAccess,
  });
}
