/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function installWatchedVideoCards(root) {
  const marker = "data-untrap-watched-card-hidden";
  const surfaces = [
    {
      route: "/", flag: "untrap_home_hide_watched_videos",
      cards: ['ytd-browse[page-subtype="home"] ytd-rich-item-renderer',
        'ytm-browse [tab-identifier="FEwhat_to_watch"] ytm-rich-item-renderer'],
    },
    {
      route: "/results", flag: "untrap_search_hide_watched_videos",
      cards: ["ytd-search ytd-video-renderer", "ytm-search ytm-video-with-context-renderer"],
    },
    {
      route: "/feed/subscriptions", flag: "untrap_subscriptions_hide_watched_videos",
      cards: ['ytd-browse[page-subtype="subscriptions"] ytd-rich-item-renderer',
        'ytm-browse [tab-identifier="FEsubscriptions"] ytm-rich-item-renderer'],
    },
    {
      route: "/watch", flag: "untrap_video_page_hide_related_watched_videos",
      cards: ["ytd-watch-next-secondary-results-renderer yt-lockup-view-model",
        "ytd-watch-next-secondary-results-renderer ytd-compact-video-renderer",
        'ytm-watch ytm-item-section-renderer[section-identifier="related-items"] ytm-video-with-context-renderer'],
    },
    {
      route: /^\/(?:@[^/]+|(?:channel|c|user)\/[^/]+)(?:\/(?:featured|videos|streams))?\/?$/,
      flag: "untrap_channel_hide_watched_videos",
      cards: ['ytd-browse[page-subtype="channels"] ytd-rich-item-renderer',
        'ytd-browse[page-subtype="channels"] ytd-grid-video-renderer',
        'ytm-browse:has(yt-decorated-avatar-view-model) ytm-rich-item-renderer',
        'ytm-browse:has(yt-decorated-avatar-view-model) ytm-video-with-context-renderer'],
    },
  ];
  const cardSelector = surfaces.flatMap(surface => surface.cards).join(",");
  const cardTags = "ytd-rich-item-renderer,ytd-video-renderer,yt-lockup-view-model," +
    "ytd-compact-video-renderer,ytd-grid-video-renderer,ytm-rich-item-renderer,ytm-video-with-context-renderer";
  const progressSelector = [
    "ytd-thumbnail-overlay-resume-playback-renderer #progress",
    "ytm-thumbnail-overlay-resume-playback-renderer #progress",
    ".ytThumbnailOverlayProgressBarHostWatchedProgressBarSegment",
    ".thumbnail-overlay-resume-playback-progress",
    ".YtmThumbnailOverlayResumePlaybackRendererThumbnailOverlayResumePlaybackProgress",
    ".ytwThumbnailOverlayResumePlaybackRendererThumbnailOverlayResumePlaybackProgress",
  ].join(",");
  const scope = root.UnTrapContentRuntime.createLifecycleScope({ featureId: "watchedVideoCards" });
  let owned = new Set();
  let snapshot = null;
  let observing = false;
  let paused = document.visibilityState === "hidden";

  function removeMarker(element) {
    if (element.getAttribute(marker) === "true") element.removeAttribute(marker);
  }

  function markedCards() {
    // Renderer cloning may copy our reserved marker into a new node. Include
    // those copies so unknown/recycled cards cannot retain a stale decision.
    return [...document.querySelectorAll(`[${marker}="true"]`)]
      .filter(element => element.matches(cardSelector));
  }

  function clear() {
    scope.cancel("animationFrame", "watched");
    scope.cancel("observer", "cards");
    observing = false;
    for (const element of new Set([...owned, ...markedCards()])) removeMarker(element);
    owned.clear();
  }

  function schedule() {
    if (!paused && !scope.isDisposed) scope.animationFrame("watched", reconcile);
  }

  function relevant(change) {
    const target = change.target?.nodeType === 1 ? change.target : change.target?.parentElement;
    if (change.type === "attributes" && change.attributeName === "style" &&
        !target?.matches(progressSelector)) return false;
    if (target?.closest(cardSelector)) return true;
    return [...(change.addedNodes ?? []), ...(change.removedNodes ?? [])].some(node =>
      node.nodeType === 1 && (node.matches(cardTags) || node.querySelector(cardTags)),
    );
  }

  function reconcile() {
    // Marker effects and this runtime must be delivered together. Older
    // immutable CSS retains its existing behavior until that contract changes.
    const compatible = snapshot?.css?.includes(`[${marker}`);
    const active = surfaces.filter(surface => (typeof surface.route === "string"
      ? surface.route === location.pathname : surface.route.test(location.pathname)) &&
      snapshot?.flags?.[surface.flag] === true);
    if (paused || !compatible || !active.length) {
      clear();
      return;
    }
    if (!observing) {
      observing = true;
      scope.observe("cards", new MutationObserver(changes => {
        if (changes.some(relevant)) schedule();
      }), document, {
        subtree: true, childList: true, attributes: true,
        attributeFilter: ["style", "class", "href", "aria-valuenow", "aria-valuemin", "aria-valuemax"],
      });
    }
    const next = new Set();
    const selectors = active.flatMap(surface => surface.cards).join(",");
    for (const card of document.querySelectorAll(selectors)) {
      const signals = [...card.querySelectorAll(progressSelector)].map(node => ({
        width: node.style?.getPropertyValue("width"),
        value: node.getAttribute("aria-valuenow"),
        min: node.getAttribute("aria-valuemin"),
        max: node.getAttribute("aria-valuemax"),
      }));
      if (root.UnTrapGroupWatchedProgress.classify(signals,
        snapshot.flags.untrap_watched_video_threshold).state !== "watched") continue;
      if (card.hasAttribute(marker) && card.getAttribute(marker) !== "true") continue;
      card.setAttribute(marker, "true");
      next.add(card);
    }
    for (const card of new Set([...owned, ...markedCards()])) {
      if (!next.has(card)) removeMarker(card);
    }
    owned = next;
  }

  const unsubscribe = root.runtimeSnapshotService.subscribe(next => {
    snapshot = next;
    schedule();
  });
  for (const name of ["yt-navigate-finish", "yt-page-data-updated"]) {
    scope.listen(name, document, name, schedule);
  }
  for (const name of ["popstate", "pageshow"]) scope.listen(name, window, name, schedule);
  scope.visibility("visibility", {
    pause() { paused = true; clear(); },
    resume() { paused = false; schedule(); },
  });
  scope.onDocumentExit("exit", () => {
    unsubscribe();
    clear();
    scope.dispose();
  });
})(globalThis);
