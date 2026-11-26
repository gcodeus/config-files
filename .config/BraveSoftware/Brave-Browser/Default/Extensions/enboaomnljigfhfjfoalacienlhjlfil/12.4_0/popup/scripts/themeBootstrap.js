/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function applyInitialSystemTheme() {
  const root = document.documentElement;
  const prefersDarkTheme = window.matchMedia(
    "(prefers-color-scheme: dark)",
  ).matches;

  root.dataset.themeMode = "auto";
  root.dataset.theme = prefersDarkTheme ? "dark" : "light";
  root.dataset.surface = root.dataset.surface === "app" ? "app" :
    new URLSearchParams(window.location.search).get("surface") === "side-panel"
      ? "side-panel"
      : "popup";
})();
