/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { isDesktop } from "./optionsCatalog.js";
import { messagingService } from "../services/messagingService.js";

// App Mode outlives the YouTube tab's desktop/mobile selection. Rebuild only
// when that surface changes, not on ordinary video navigation or tab activity.
export function watchOptionsCatalogContext({ href, signal, onChange }) {
  const initialDesktop = isDesktop(href);
  let request = 0;
  let changed = false;
  const refresh = async () => {
    const revision = ++request;
    try {
      const currentHref = await messagingService.getUrl();
      if (signal.aborted || changed || revision !== request) return;
      if (isDesktop(currentHref) === initialDesktop) return;
      changed = true;
      onChange();
    } catch (error) {
      if (!signal.aborted) console.error("Unable to refresh settings catalog context", error);
    }
  };
  const unsubscribe = messagingService.subscribePopupSummaryContext(() => void refresh());
  signal.addEventListener("abort", unsubscribe, { once: true });
  // Close the gap between the original catalog lookup and subscribing.
  void refresh();
}
