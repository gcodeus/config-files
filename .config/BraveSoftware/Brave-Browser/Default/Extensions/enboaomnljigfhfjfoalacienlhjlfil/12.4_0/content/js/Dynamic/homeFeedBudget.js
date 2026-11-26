/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function installHomeFeedBudget(root) {
  const marker = "data-untrap-feed-budget-hidden";
  const expandedMarker = "data-untrap-feed-budget-v2-hidden";
  const gridSelector = 'ytd-browse[page-subtype="home"] ytd-rich-grid-renderer';
  const mobileGridSelector = 'ytm-browse:has([tab-identifier="FEwhat_to_watch"]) ytm-rich-grid-renderer, ' +
    'ytm-browse[tab-identifier="FEwhat_to_watch"] ytm-rich-grid-renderer';
  const itemSelector = ":scope > #contents > ytd-rich-item-renderer";
  const continuationSelector = ":scope > #contents > ytd-continuation-item-renderer";
  const scope = root.UnTrapContentRuntime.createLifecycleScope({ featureId: "homeFeedBudget" });
  const owned = new Map();
  const initialAllowances = new Map();
  let policyKey = null;
  let snapshot = null;
  let observing = false;
  let sizeObserver = null;
  const observedGrids = new Map();
  let paused = document.visibilityState === "hidden";

  function restore() {
    for (const [element, attribute] of owned) {
      if (element.getAttribute(attribute) === "true") element.removeAttribute(attribute);
    }
    owned.clear();
    // Provider reconciliation can clone/recycle a renderer with our attribute.
    // Those copies were never entered in the ownership map, but must not keep
    // an obsolete decision after navigation, disable or a changed allowance.
    for (const attribute of [marker, expandedMarker]) {
      const tags = ["ytd-rich-item-renderer", "ytm-rich-item-renderer",
        "ytd-continuation-item-renderer", "ytm-continuation-item-renderer"];
      for (const element of document.querySelectorAll(tags.map(tag => `${tag}[${attribute}="true"]`).join(","))) {
        if (element.getAttribute(attribute) === "true") element.removeAttribute(attribute);
      }
    }
  }

  function clear(resetAllowance = true) {
    scope.cancel("animationFrame", "budget");
    scope.cancel("observer", "feed");
    scope.cancel("observer", "feed-size");
    sizeObserver = null;
    observedGrids.clear();
    observing = false;
    restore();
    if (resetAllowance) {
      initialAllowances.clear();
      policyKey = null;
    }
  }

  function isVisible(element) {
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return rect.width > 0 && rect.height > 0 &&
      style.display !== "none" && style.visibility !== "hidden";
  }

  function columnCount(grid, visibleItems) {
    const authored = Number(getComputedStyle(grid).getPropertyValue("--ytd-rich-grid-items-per-row"));
    if (Number.isSafeInteger(authored) && authored > 0 && authored <= 100) return authored;
    const first = visibleItems[0];
    if (!first) return null;
    const container = grid.querySelector(":scope > #contents") ?? grid;
    const style = getComputedStyle(first);
    const gap = parseFloat(getComputedStyle(container).columnGap) || 0;
    const width = first.getBoundingClientRect().width +
      (parseFloat(style.marginLeft) || 0) + (parseFloat(style.marginRight) || 0);
    if (width <= 0) return null;
    return Math.max(1, Math.floor((container.getBoundingClientRect().width + gap + 1) / (width + gap)));
  }

  function limit(element, attribute) {
    if (element.hasAttribute(attribute)) return;
    element.setAttribute(attribute, "true");
    owned.set(element, attribute);
  }

  function isOrdinaryVideo(element) {
    // Shelves, Shorts and ads are not video-card slots. A title/thumbnail hidden
    // by another option must not change a real card's identity or allowance.
    if (element.closest("ytd-rich-section-renderer, ytm-rich-section-renderer, ytm-reel-shelf-renderer") ||
        element.querySelector("ytd-ad-slot-renderer, ytm-ad-slot-renderer, ytd-display-ad-renderer")) return false;
    return [...element.querySelectorAll('a[href]')].some(anchor => {
      try {
        const url = new URL(anchor.getAttribute("href"), location.href);
        return ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname) &&
          url.pathname === "/watch" && Boolean(url.searchParams.get("v"));
      } catch { return false; }
    });
  }

  function schedule() {
    if (!paused && !scope.isDisposed) scope.animationFrame("budget", reconcile);
  }

  function watchGridWidths(grids) {
    if (typeof root.ResizeObserver !== "function") return;
    const current = new Set(grids);
    for (const grid of observedGrids.keys()) {
      if (!current.has(grid)) {
        sizeObserver?.unobserve(grid);
        observedGrids.delete(grid);
      }
    }
    for (const grid of grids) {
      if (observedGrids.has(grid)) continue;
      observedGrids.set(grid, null);
      if (!sizeObserver) {
        sizeObserver = new root.ResizeObserver(entries => {
          for (const { target, contentRect } of entries) {
            if (!observedGrids.has(target)) continue;
            const previousWidth = observedGrids.get(target);
            observedGrids.set(target, contentRect.width);
            // Hiding cards changes height. Only width changes require another
            // measurement, otherwise our own row limit could keep scheduling.
            if (previousWidth !== contentRect.width) schedule();
          }
        });
        scope.observe("feed-size", sizeObserver, grid);
      } else {
        sizeObserver.observe(grid);
      }
    }
  }

  function reconcile() {
    const expanded = snapshot?.css?.includes(`[${expandedMarker}`);
    const mobile = location.hostname === "m.youtube.com" || Boolean(document.querySelector?.("ytm-app"));
    const selectedRows = snapshot?.flags?.untrap_home_suggestions_rows_count;
    const rows = mobile ? 0 : selectedRows === "row_1" ? 1 : selectedRows === "row_2" ? 2 : 0;
    const configuredItems = expanded ? Number(snapshot?.flags?.untrap_home_visible_video_limit) : 0;
    const itemLimit = Number.isSafeInteger(configuredItems) && configuredItems > 0 && configuredItems <= 1000
      ? configuredItems : null;
    const stopLoading = expanded && snapshot?.flags?.untrap_home_disable_infinity_scroll === true;
    // Old immutable bundles contain positional CSS. Never layer a second
    // controller over that contract or manufacture replacement CSS locally.
    const supported = expanded || snapshot?.css?.includes(`[${marker}`);
    if (paused) { clear(false); return; }
    if ((!rows && !itemLimit && !stopLoading) || !supported || location.pathname !== "/") {
      clear();
      return;
    }
    const nextPolicyKey = `${expanded}:${mobile}:${stopLoading}`;
    if (policyKey !== nextPolicyKey) initialAllowances.clear();
    policyKey = nextPolicyKey;
    if (!observing) {
      observing = true;
      scope.observe("feed", new MutationObserver((changes) => {
        if (changes.some(change => change.type !== "attributes" ||
          change.attributeName !== "style" ||
          change.target.matches?.("ytd-rich-item-renderer, ytd-rich-grid-renderer, #contents, ytd-browse, ytm-rich-item-renderer, ytm-rich-grid-renderer, ytm-browse"))) {
          schedule();
        }
      }), document, {
        subtree: true, childList: true, attributes: true,
        // Watched progress can change eligibility without a snapshot update.
        // Observe its marker, but not our own measurement/write markers.
        attributeFilter: ["class", "style", "hidden", "href", "data-untrap-watched-card-hidden"],
      });
    }
    // Remove only this controller's markers while measuring other filters.
    // The measure/write phase is synchronous, before the browser paints.
    restore();
    const grids = [...document.querySelectorAll(mobile && expanded ? mobileGridSelector : gridSelector)];
    for (const grid of initialAllowances.keys()) if (!grids.includes(grid)) initialAllowances.delete(grid);
    watchGridWidths(grids);
    for (const grid of grids) {
      if (!isVisible(grid)) continue;
      const candidates = [...grid.querySelectorAll(mobile ? "ytm-rich-item-renderer" : itemSelector)]
        .filter(element => !expanded || isOrdinaryVideo(element));
      const items = candidates.filter(isVisible);
      const continuations = [...grid.querySelectorAll(mobile ? "ytm-continuation-item-renderer" : continuationSelector)];
      // A continuation marks a completed initial response. Do not freeze a
      // one-card allowance while the provider is still constructing the grid.
      // Count real cards before visibility filtering, so filtered cards can be
      // replenished without shrinking the initial allowance.
      if (stopLoading && !initialAllowances.has(grid) && candidates.length && continuations.length) {
        initialAllowances.set(grid, Math.min(candidates.length, 1000));
      }
      const initial = stopLoading ? initialAllowances.get(grid) : null;
      const effectiveItems = initial && itemLimit ? Math.min(initial, itemLimit) : initial || itemLimit;
      const plan = root.UnTrapGroupFeedBudget.plan({ items, rows,
        columns: mobile ? 1 : columnCount(grid, items), itemLimit: effectiveItems });
      const attribute = expanded ? expandedMarker : marker;
      for (const item of plan.hidden) limit(item, attribute);
      if (plan.atLimit) {
        for (const continuation of continuations) limit(continuation, attribute);
      }
    }
  }

  const unsubscribe = root.runtimeSnapshotService.subscribe(next => {
    snapshot = next;
    schedule();
  });
  for (const name of ["yt-navigate-finish", "yt-page-data-updated"]) {
    scope.listen(name, document, name, schedule);
  }
  for (const name of ["popstate", "pageshow", "resize"]) {
    scope.listen(name, window, name, schedule);
  }
  if (window.navigation?.addEventListener) {
    scope.listen("navigation", window.navigation, "currententrychange", schedule);
  }
  scope.visibility("visibility", {
    pause() { paused = true; clear(false); },
    resume() { paused = false; schedule(); },
  });
  scope.onDocumentExit("exit", () => {
    unsubscribe();
    clear();
    scope.dispose();
  });
})(globalThis);
