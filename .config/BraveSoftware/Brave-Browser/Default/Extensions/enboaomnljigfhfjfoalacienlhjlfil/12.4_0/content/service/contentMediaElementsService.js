/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

const contentMediaElementsService = {
  _pausedByUs: [],
  _watcherScope: null,
  _isOverlayActive: false,

  pauseAllMedia: function () {
    document.querySelectorAll("video, audio").forEach((element) => {
      if (!element.paused) {
        element.pause();
        if (!this._pausedByUs.includes(element)) {
          this._pausedByUs.push(element);
        }
      }
    });
  },

  resumePausedMedia: function () {
    this._pausedByUs.forEach((element) => element.play().catch(() => {}));
    this._pausedByUs = [];
  },

  _onPlayAttempt: function (event) {
    if (
      contentMediaElementsService._isOverlayActive &&
      event.target instanceof HTMLMediaElement
    ) {
      event.target.pause();
      if (!contentMediaElementsService._pausedByUs.includes(event.target)) {
        contentMediaElementsService._pausedByUs.push(event.target);
      }
    }
  },

  startMediaWatcher: function () {
    if (this._watcherScope) return;

    const diagnostics = globalThis.UnTrapContentDiagnostics;
    const createScope = globalThis.UnTrapContentRuntime.createLifecycleScope;
    const scope = createScope({ featureId: "mediaOverlay", diagnostics });
    this._watcherScope = scope;
    diagnostics?.start("mediaOverlay");
    scope.listen(
      "play-attempt",
      document,
      "play",
      contentMediaElementsService._onPlayAttempt,
      true,
    );
  },

  stopMediaWatcher: function () {
    if (!this._watcherScope) return;
    const diagnostics = globalThis.UnTrapContentDiagnostics;
    this._watcherScope.dispose();
    this._watcherScope = null;
    diagnostics?.stop("mediaOverlay");
  },

  activateOverlay: function () {
    this._isOverlayActive = true;
    this.startMediaWatcher();
    this.pauseAllMedia();
  },

  deactivateOverlay: function () {
    this._isOverlayActive = false;
    this.stopMediaWatcher();
    this.resumePausedMedia();
  },
};
