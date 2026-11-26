/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { UserAuthApiError } from "../../shared/auth/userAuthApi.js";

export async function verifyNativeIdentity({ withAccess, api }) {
  const payload = await withAccess((accessToken) => api.getMe({ accessToken }));
  const user = payload?.user;
  if (user?.product !== "untrap" ||
      typeof user?.uuid !== "string" || !user.uuid ||
      typeof user?.email !== "string" || !user.email.trim()) {
    throw new UserAuthApiError("user_auth_invalid_response", 502);
  }
  return { verified: true, uuid: user.uuid, source: "native" };
}
