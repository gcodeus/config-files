/** UnTrap for YouTube — Copyright © 2026 Yevhen Tretiakov. All rights reserved. */
import { normalizePromt } from "../scripts/domainHelpers.js";

// Flat, behavioral configuration only: drafts remain stored separately from equality.
export function effectiveEntryConfirmationConfig(data = {}, defaults = {}) {
  const promtActive = Boolean(data.promtActive ?? false);
  return {
    attentionPromt: normalizePromt(data.attentionPromt ?? defaults.attentionPromt ?? ""),
    countDownTime: Number(data.countDownTime ?? 3),
    preferLoader: ["hidden", "subtle", "detailed"].includes(data.preferLoader) ? data.preferLoader : "hidden",
    promtActive,
    confirmActionPromt: promtActive
      ? normalizePromt(data.confirmActionPromt ?? defaults.confirmActionPromt ?? "") : null,
  };
}

export function isEntryConfirmationDirty(current, persisted, defaults) {
  const a = effectiveEntryConfirmationConfig(current, defaults);
  const b = effectiveEntryConfirmationConfig(persisted, defaults);
  return Object.keys(a).some(key => !Object.is(a[key], b[key]));
}
