/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { UserAuthApiError } from "../../shared/auth/userAuthApi.js";
import { getConst } from "../../shared/constants/storageKeys.js";
import { TOKEN_SESSION_STORAGE_KEY } from "./tokenSessionCoordinator.js";

const PATHS = [
  [TOKEN_SESSION_STORAGE_KEY, "sessionId"],
  [TOKEN_SESSION_STORAGE_KEY, "user", "uuid"],
  [getConst.system, getConst.sharedState, getConst.userUniqueIdentifier],
];
const changed = () => { throw new UserAuthApiError("summary_session_changed", 409); };

function identityFromToken(token) {
  // This compares account/session identity; the server still authenticates the
  // signed JWT. No bearer, full payload or event token enters persisted state.
  try {
    const part = token.split(".")[1].replaceAll("-", "+").replaceAll("_", "/");
    const claims = JSON.parse(atob(part));
    if (claims.product !== "untrap" || !/^[a-f0-9]{32}$/.test(claims.sub) || !/^[a-f0-9]{32}$/.test(claims.sid)) throw new Error();
    return Object.freeze({ owner: claims.sub, sessionId: claims.sid });
  } catch { throw new UserAuthApiError("summary_token_identity_invalid", 401); }
}

export function createSummaryExecutionSession({ repository, withSummaryAccess, isSafari = () => false, getFreshNativeToken }) {
  async function run(operation) {
    const versions = await repository.transaction(view => PATHS.map(path => view.version(path)));
    let identity;
    return withSummaryAccess(async accessToken => {
      const actual = identityFromToken(accessToken);
      if (identity && (actual.owner !== identity.owner || actual.sessionId !== identity.sessionId)) changed();
      identity ??= actual;
      async function assertInView(view) {
        if (PATHS.some((path, index) => view.version(path) !== versions[index])) changed();
        if (!isSafari()) {
          const store = await view.get(TOKEN_SESSION_STORAGE_KEY);
          const session = store[TOKEN_SESSION_STORAGE_KEY];
          if (session?.user?.uuid !== identity.owner || session?.sessionId !== identity.sessionId) changed();
        }
      }
      async function assertCurrent() {
        if (isSafari()) {
          const latest = identityFromToken(await getFreshNativeToken());
          if (latest.owner !== identity.owner || latest.sessionId !== identity.sessionId) changed();
        }
        await repository.transaction(assertInView);
      }
      await repository.transaction(assertInView);
      let result, failure, failed = false;
      try { result = await operation({ accessToken, identity, versions, assertInView }); }
      catch (error) { failure = error; failed = true; }
      // Reject stale errors before the shared token coordinator can interpret
      // them as a reason to clear a newer account's credentials. Native identity
      // is reread once after work; local path versions also reject account ABA.
      await assertCurrent();
      if (failed) throw failure;
      return result;
    });
  }
  return Object.freeze({ run });
}
