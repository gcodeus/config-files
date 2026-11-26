/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

const DELEGATE_ACTION = "delegateToBackground";

export function registerActiveTabMessageProxy({ browserApi }) {
  browserApi.runtime.onMessage.addListener(
    (message, _sender, sendResponse) => {
      if (message?.action !== DELEGATE_ACTION) return undefined;

      void browserApi.tabs
        .query({ currentWindow: true, active: true })
        .then((tabs) => {
          const tabId = tabs[0]?.id;
          if (tabId === undefined) return null;
          return browserApi.tabs.sendMessage(tabId, message.payload);
        })
        .then(sendResponse)
        .catch(() => sendResponse(null));

      return true;
    },
  );
}
