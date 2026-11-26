/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

const SESSION_OVERLAY_STYLE_ATTR = "data-session-overlay-styles";

const SESSION_OVERLAY_STYLES = `
  body,
  ytd-app,
  ytm-app,
  .watch-main-col {
    overflow: hidden !important;
  }

  #untrap-session-gate-root {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100vh; ${/* Old browser support */ ""}
    height: 100dvh; 
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.2);
    background: white;
  }

  #untrap-session-gate-root {
    z-index: 2147483647;
  }

  #untrap-session-gate-root iframe {
    width: 100%;
    height: 100%;
    border: none;
    display: block;
  }

  #untrap-session-gate-root [data-session-recovery] {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    gap: 16px;
    padding: 24px;
    color-scheme: light dark;
    background: Canvas;
    color: CanvasText;
    font: 16px/1.5 system-ui, sans-serif;
    text-align: center;
  }

  #untrap-session-gate-root [data-session-recovery] button {
    padding: 12px 20px;
    border: 1px solid currentColor;
    border-radius: 12px;
    background: CanvasText;
    color: Canvas;
    font: inherit;
    cursor: pointer;
  }

  #untrap-session-gate-root [data-session-recovery] button:focus-visible {
    outline: 3px solid Highlight;
    outline-offset: 4px;
  }
`;

function applySessionStyles(featureKey) {
  const head = document.head || document.documentElement;
  if (!head) return;

  const selector = `style[${SESSION_OVERLAY_STYLE_ATTR}="${featureKey}"]`;
  if (document.querySelector(selector)) return;

  const style = document.createElement("style");
  style.setAttribute(SESSION_OVERLAY_STYLE_ATTR, featureKey);
  style.textContent = SESSION_OVERLAY_STYLES;
  head.appendChild(style);
}

function removeSessionStyles(featureKey) {
  const selector = `style[${SESSION_OVERLAY_STYLE_ATTR}="${featureKey}"]`;
  const style = document.querySelector(selector);
  if (style) style.remove();
}
