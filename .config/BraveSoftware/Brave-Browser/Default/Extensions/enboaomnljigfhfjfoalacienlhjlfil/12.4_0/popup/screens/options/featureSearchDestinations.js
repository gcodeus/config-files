/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

const DISABLE_DESTINATION = "destination.disableExtension";

export function createFeatureSearchDestinations(localize) {
  const title = localize('[data-copy-key="extension.disableAction"]');
  const section = localize(".moreScreen-main-title");
  if (!title || !section) return [];
  return [{
    id: DISABLE_DESTINATION,
    type: "destination",
    title,
    categoryTitle: section,
    keywords: ["temporarily disable", "temporary disable", "pause extension",
      "disable UnTrap", "turn off extension", "10 minutes", "30 minutes",
      localize(".turn-off-10minutes-text"), localize(".turn-off-30minutes-text")],
  }];
}

// An explicit allowlist: searching never invokes the power control. That control
// can immediately enable an already-disabled extension, so it must not be clicked
// as a navigation shortcut.
export function navigateToFeatureSearchDestination(feature, navigate) {
  if (feature?.type !== "destination" || feature.id !== DISABLE_DESTINATION ||
      typeof navigate !== "function") return false;
  navigate("moreScreen", { revealControl: "disableExtension" });
  return true;
}

export function revealFeatureSearchDestination(root, props, signal) {
  if (props?.revealControl !== "disableExtension" || signal?.aborted) return;
  const view = root.ownerDocument.defaultView;
  let focused = false;
  let frame;
  const reveal = () => {
    if (signal?.aborted || !root.isConnected) return;
    const target = root.querySelector("#disableExtension");
    target?.scrollIntoView({ block: "center", behavior: "auto" });
    if (!focused && target) {
      target.focus({ preventScroll: true });
      focused = true;
    }
  };
  const schedule = () => {
    if (frame !== undefined) view.cancelAnimationFrame(frame);
    frame = view.requestAnimationFrame(reveal);
  };
  // Safari resizes its popup again while dismissing the search keyboard. Reveal
  // against that final viewport too, without stealing focus or fighting input.
  const viewport = view.visualViewport;
  let timer;
  const stop = () => {
    viewport?.removeEventListener("resize", schedule);
    root.removeEventListener("pointerdown", stop);
    root.removeEventListener("keydown", stop);
    signal?.removeEventListener("abort", stop);
    if (frame !== undefined) view.cancelAnimationFrame(frame);
    if (timer !== undefined) view.clearTimeout(timer);
  };
  viewport?.addEventListener("resize", schedule);
  root.addEventListener("pointerdown", stop, { once: true });
  root.addEventListener("keydown", stop, { once: true });
  signal?.addEventListener("abort", stop, { once: true });
  timer = view.setTimeout(stop, 1000);
  schedule();
}

export function revealRecommendedSearchFeature(root, id, signal) {
  if (signal?.aborted || !root.isConnected) return false;
  const row = [...root.querySelectorAll("[data-recommended-feature-id]")]
    .find((element) => element.dataset.recommendedFeatureId === id);
  if (!row) return false;
  const header = row.closest(".optimizeOptionsSection")?.querySelector(".ut-section-header");
  if (header) {
    header.setAttribute("aria-expanded", "true");
    header.dataset.expandedAppearance = "plain";
    header.removeAttribute("data-interactive");
  }
  const target = row.querySelector("input, select") ?? row;
  target.scrollIntoView({ block: "center", behavior: "auto" });
  target.focus({ preventScroll: true });
  return true;
}
