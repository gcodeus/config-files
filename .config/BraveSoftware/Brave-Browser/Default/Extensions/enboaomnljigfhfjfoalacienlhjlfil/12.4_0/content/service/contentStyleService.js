/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

const STYLE_ATTR = "data-runtime-styles";
let pendingRuntimeStyles = null;
let runtimeStyleRetryRegistered = false;

function retryPendingRuntimeStyles() {
  runtimeStyleRetryRegistered = false;
  if (pendingRuntimeStyles !== null) applyStyles(pendingRuntimeStyles);
}

function applyStyles(styles) {
  pendingRuntimeStyles = typeof styles === "string" ? styles : "";
  const runtimeStyles = document.querySelector(`style[${STYLE_ATTR}]`);

  if (!runtimeStyles) {
    const mountTarget = document.head || document.documentElement;
    if (!mountTarget) {
      if (!runtimeStyleRetryRegistered) {
        runtimeStyleRetryRegistered = true;
        document.addEventListener(
          "readystatechange",
          retryPendingRuntimeStyles,
          { once: true },
        );
      }
      return false;
    }
    const style = document.createElement("style");
    style.setAttribute(STYLE_ATTR, "");
    style.textContent = pendingRuntimeStyles;
    mountTarget.appendChild(style);
  } else {
    runtimeStyles.textContent = pendingRuntimeStyles;
  }
  return true;
}

function removeStyles() {
  pendingRuntimeStyles = null;
  const runtimeStyles = document.querySelector(`style[${STYLE_ATTR}]`);
  const blurStyles = queryById("thumbnailFilterStyles");

  if (runtimeStyles) {
    runtimeStyles.remove();
  }

  if (blurStyles) {
    blurStyles.remove();
  }

  disabledAdditionalOptions();

  removeOlPrimaryAccentColor();
  removeOldAccentColor();
  removeOldFont();

  runContentChangesObserver.disconnect();
}
