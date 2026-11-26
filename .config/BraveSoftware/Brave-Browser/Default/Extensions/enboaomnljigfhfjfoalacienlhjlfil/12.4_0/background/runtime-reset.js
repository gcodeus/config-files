/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function completeRuntimeReset(root) {
  function safeTarget() {
    try {
      const params = new URLSearchParams(root.location.search);
      const target = new URL(params.get("target") ?? "");
      if (
        target.protocol === "https:" &&
        (target.hostname === "www.youtube.com" ||
          target.hostname === "m.youtube.com") &&
        !target.username && !target.password && !target.port
      ) return target.href;
    } catch (_error) {}
    return null;
  }

  // Retained for reset documents opened by an older extension generation.
  // Invalid or absent targets must never turn an unrelated tab into YouTube.
  // New update flows only reload in place and do not open this document.
  const target = safeTarget();
  if (target) root.location.replace(target);
})(globalThis);
