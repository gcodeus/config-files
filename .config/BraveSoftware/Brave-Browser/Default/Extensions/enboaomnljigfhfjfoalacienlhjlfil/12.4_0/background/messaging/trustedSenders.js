/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export function createTrustedSenders({ browserApi }) {
  function trustedExtensionSender(sender) {
    return (
      typeof sender?.url === "string" &&
      sender.url.startsWith(browserApi.runtime.getURL(""))
    );
  }

  function trustedSummarySender(sender) {
    if (trustedExtensionSender(sender)) return true;
    try {
      const senderUrl = new URL(sender?.url);
      return (
        senderUrl.protocol === "https:" &&
        (senderUrl.hostname === "www.youtube.com" ||
          senderUrl.hostname === "m.youtube.com")
      );
    } catch (_error) {
      return false;
    }
  }

  return Object.freeze({ trustedExtensionSender, trustedSummarySender });
}
