/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { isAppSurface, writeAppRoute } from "../application/appMode.js";
import {
  routeLayouts,
  topLevelScreens,
} from "../constants/routes-constants.js";
import { routes } from "./routes.js";

import { translateScreens } from "../scripts/screenTranslation.js";
import { getLayout } from "../layouts/layoutsFactory.js";
import { mountSelectHitAreas } from "../../shared/utils/domUtils.js";

import { mountFormControls } from "../application/formControls.js";

let currentFormControls = null;
let currentScreen = null;
let currentLayout = null;
let currentSelectHitAreas = null;
let routeAnimations = [];

export function navigate(routeName, props = {}) {
  const app = document.getElementById("app");

  if (!app) {
    console.error("#app container not found");
    return;
  }

  const factory = routes[routeName];

  if (!factory) {
    console.error(`Route not found: ${routeName}`);
    return;
  }

  currentFormControls?.destroy();
  currentFormControls = null;

  const layoutName = routeLayouts[routeName] ?? "default";
  const isNewLayout = currentLayout?.name !== layoutName;
  const animateRoute = isAppSurface() && currentScreen && !isNewLayout &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches;
  routeAnimations.forEach(animation => animation.cancel());
  routeAnimations = [];

  if (isNewLayout) {
    currentSelectHitAreas?.destroy();
    currentSelectHitAreas = null;
    currentScreen?.unmount?.();
    if (currentScreen) {
      currentLayout.outlet.removeChild(currentScreen.element);
      currentScreen = null;
    }

    currentLayout?.unmount?.();
    if (currentLayout) {
      app.removeChild(currentLayout.element);
    }

    currentLayout = getLayout(layoutName, { navigate })();
    currentLayout.name = layoutName;
    app.appendChild(currentLayout.element);
  }

  currentSelectHitAreas?.destroy();
  currentSelectHitAreas = null;
  currentScreen?.unmount?.();
  if (currentScreen) {
    currentLayout.outlet.removeChild(currentScreen.element);
  }

  const screen = factory({ navigate, props });
  currentLayout.outlet.appendChild(screen.element);
  currentSelectHitAreas = mountSelectHitAreas(screen.element);
  currentLayout.outlet.dataset.routeLevel = topLevelScreens.includes(routeName)
    ? "top-level"
    : "nested";

  try {
    const mountResult = screen.mount?.();
    mountResult
      ?.then?.(() => {
        if (currentScreen !== screen) return;
        currentLayout.syncRoute?.(routeName);
        translateScreens();
        currentSelectHitAreas?.refresh();
        currentFormControls?.refresh();
      })
      .catch((error) => {
        console.error(`Screen mount failed: ${routeName}`, error);
      });
  } catch (error) {
    console.error(`Screen mount failed: ${routeName}`, error);
  }
  currentScreen = screen;

  if (isNewLayout) {
    currentLayout.mount?.();
  }
  currentLayout.syncRoute?.(routeName);

  translateScreens();
  currentSelectHitAreas.refresh();
  currentFormControls = mountFormControls(screen.element);

  if (isAppSurface()) writeAppRoute(routeName);
  document.body.scrollTo({ top: 0 });

  if (animateRoute) {
    // Keep the sidebar and canvas stable; never fade the new screen to blank
    // or delay mounting, focus, or input while its content appears.
    routeAnimations = [screen.element, currentLayout.element.querySelector(".app-page-header")]
      .filter(element => typeof element?.animate === "function")
      .map(element => element.animate(
        [{ opacity: 0.5 }, { opacity: 1 }],
        { duration: 160, easing: "ease-out" },
      ));
  }
}
