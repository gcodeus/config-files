/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// Generated shared runtime (runtime/runtimeStyles.js); edit shared sources and run scripts/sync_shared_extension_runtime.py --write.

// Compile immutable legacy effect entries. Do not combine independent selector
// entries: one unsupported selector invalidates an entire ordinary selector list.
// Full CSS rules keep their original content and cascade order after hide rules.
export function compileRuntimeStyles(styles) {
  const selectors = [];
  const custom = [];
  const seen = new Set();
  for (const entry of styles) {
    if (typeof entry !== "string" || !entry.trim() || seen.has(entry)) continue;
    seen.add(entry);
    if (entry.includes("{") || entry.includes("!important")) custom.push(entry);
    else selectors.push(`${entry} {\n  display: none !important;\n}`);
  }
  return selectors.length
    ? `${selectors.join("\n")}\n${custom.join("\n")}`
    : custom.join("\n");
}
