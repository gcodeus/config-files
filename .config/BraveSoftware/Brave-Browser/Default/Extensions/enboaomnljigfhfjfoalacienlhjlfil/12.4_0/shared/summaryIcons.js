/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// Shared outline geometry; all Summary surfaces inherit currentColor.
(function installSummaryIcons(root) {
  // Keep tabInsights and settings geometry identical to the drawer document/gear
  // in shared/extension/ui/outlineIcons.js (also used by the injected window).
  const paths = {
    "tabInsights": "M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM8 7h8M8 12h8M8 17h4",
    "tabTimestamps": "M9 6h11M9 12h11M9 18h11M5 6a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM5 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM5 18a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z",
    "tabComments": "M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z",
    "tabTranscript": "M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM10 10a2.5 2.5 0 1 0 0 4M18 10a2.5 2.5 0 1 0 0 4",
    "copy": "M8 8H5a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h10a2 2 0 0 0 2-2v-3M10 3h7l4 4v9H9V4a1 1 0 0 1 1-1Z",
    "success": "m5 12 4 4L19 6",
    "settings": "M19.96 12.78 L21.57 14.90 L20.82 16.71 L18.18 17.08 L17.08 18.18 L16.71 20.82 L14.90 21.57 L12.78 19.96 L11.22 19.96 L9.10 21.57 L7.29 20.82 L6.92 18.18 L5.82 17.08 L3.18 16.71 L2.43 14.90 L4.04 12.78 L4.04 11.22 L2.43 9.10 L3.18 7.29 L5.82 6.92 L6.92 5.82 L7.29 3.18 L9.10 2.43 L11.22 4.04 L12.78 4.04 L14.90 2.43 L16.71 3.18 L17.08 5.82 L18.18 6.92 L20.82 7.29 L21.57 9.10 L19.96 11.22ZM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
    "close": "m6 6 12 12M18 6 6 18",
    "like": "M7 10v11H3V10h4Zm0 0 5-7a2 2 0 0 1 2 2v4h5a2 2 0 0 1 2 2l-2 8a2 2 0 0 1-2 2H7"
  };
  root.UnTrapSummaryIcons = Object.freeze({
    get(name) {
      if (!paths[name]) throw new TypeError(`Unknown Summary icon: ${name}`);
      return `<svg class="summary-icon summary-icon--${name}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" focusable="false" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="${paths[name]}"></path></svg>`;
    },
  });
})(globalThis);
