/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

const contentIframeService = {
  _activeContainerIds: new Set(),
  _bodyWaits: new Map(),

  _retainOverlay: function (containerId) {
    if (this._activeContainerIds.has(containerId)) return;

    const shouldActivateMediaOverlay = this._activeContainerIds.size === 0;
    this._activeContainerIds.add(containerId);
    globalThis.UnTrapContentDiagnostics?.count(
      "iframeOverlayRuntime",
      "iframeMounts",
    );

    if (shouldActivateMediaOverlay) {
      contentMediaElementsService.activateOverlay();
    } else {
      contentMediaElementsService.pauseAllMedia();
    }
  },

  _releaseOverlay: function (containerId) {
    if (!this._activeContainerIds.delete(containerId)) return;
    globalThis.UnTrapContentDiagnostics?.count(
      "iframeOverlayRuntime",
      "iframeUnmounts",
    );
    if (this._activeContainerIds.size === 0) {
      contentMediaElementsService.deactivateOverlay();
    }
  },

  cancelWaitForBody: function (key) {
    const cancel = this._bodyWaits.get(key);
    if (cancel) cancel();
  },

  waitForBody: function (callback, key) {
    if (document.body) {
      callback();
      return () => {};
    }

    if (key) this.cancelWaitForBody(key);

    const observer = new MutationObserver(() => {
      if (document.body) {
        cancel();
        callback();
      }
    });

    const cancel = () => {
      observer.disconnect();
      if (key && this._bodyWaits.get(key) === cancel) {
        this._bodyWaits.delete(key);
      }
    };

    if (key) this._bodyWaits.set(key, cancel);
    observer.observe(document.documentElement, { childList: true });
    return cancel;
  },

  mountIframe: function ({ containerId, src, onActivate, forceReload = false, probeMaskedSource = false }) {
    const targetSrc = browser.runtime.getURL(src);

    const existing = document.getElementById(containerId);
    if (existing) {
      const existingIframe = existing.querySelector("iframe");
      // Safari can mask the URL of a healthy extension frame as well as a
      // restored, empty one. Callers opting in must verify it by handshake.
      const maskedSource = existingIframe?.src?.startsWith("webkit-masked-url:");
      if (!forceReload && existingIframe &&
          (existingIframe.src === targetSrc || (probeMaskedSource && maskedSource))) {
        globalThis.UnTrapContentDiagnostics?.count(
          "iframeOverlayRuntime",
          "iframeReuses",
        );
        this._retainOverlay(containerId);
        if (onActivate) onActivate();
        return existingIframe;
      }
      existing.remove();
    }

    this._retainOverlay(containerId);

    if (onActivate) onActivate();

    const container = document.createElement("div");
    container.id = containerId;

    const iframe = document.createElement("iframe");
    iframe.src = targetSrc;
    iframe.setAttribute("allowtransparency", "true");

    container.appendChild(iframe);
    document.body.appendChild(container);

    contentMediaElementsService.pauseAllMedia();
    return iframe;
  },

  unmountIframe: function ({ containerId, onAfterRemove }) {
    this.cancelWaitForBody(containerId);

    const existing = document.getElementById(containerId);
    if (existing) existing.remove();

    this._releaseOverlay(containerId);

    if (onAfterRemove) onAfterRemove();
  },
};

globalThis.UnTrapContentDiagnostics?.start("iframeOverlayRuntime");
