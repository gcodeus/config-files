/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export function isRuntimeAcknowledged(response, expectedRevision) {
  return Number.isSafeInteger(expectedRevision) && expectedRevision >= 0 &&
    response?.applied === true &&
    !response.error && (response.errors === undefined || response.errors === 0) &&
    Number.isSafeInteger(response.revision) &&
    response.revision >= expectedRevision;
}

export function isTransientRuntimeTransportError(error) {
  return /message (?:port|channel) closed|receiving end does not exist|could not establish connection/i.test(
    error?.message ?? "",
  );
}
