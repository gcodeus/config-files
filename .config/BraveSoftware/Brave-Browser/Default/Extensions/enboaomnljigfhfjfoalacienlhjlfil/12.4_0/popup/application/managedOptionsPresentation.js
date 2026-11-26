/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import "../../shared/options/managedOptionsRenderer.js";
import { appendPlusOptionMarker } from "./plusOptionMarker.js";

const presentation = Object.freeze({
  categoryAttribute: "data-category-id",
  groupBodyClass: "ut-option-group ut-settings-list",
  rowClass: "ut-option-row",
  labelClass: "ut-control-label",
  titleClass: "ut-option-row__label",
  switchClass: "ut-switch",
  switchInputClass: "ut-switch__input",
  switchTrackClass: "ut-switch__track",
  selectContainerClass: "ut-select-wrap",
  selectClass: "ut-select",
  selectAttributes: Object.freeze({
    "data-variant": "compact",
    "data-options-control": "select",
  }),
  selectIconClass: "",
});

export function renderManagedOptions(options) {
  return globalThis.UnTrapGroupOptionsDomain.managedOptionsRenderer.render({
    ...options,
    presentation,
    onCategory(section, category) {
      const bindings = new Map(options.catalog.bindings.map(binding => [binding.id, binding]));
      for (const row of section.querySelectorAll("[data-options-domain-binding]")) {
        const binding = bindings.get(row.dataset.optionsDomainBinding);
        appendPlusOptionMarker(row.querySelector(".ut-option-row__label"), binding?.storage?.path?.[0]);
      }
      options.onCategory?.(section, category);
    },
    getUpdateFailureMessage: () => globalThis.UnTrapUiCopy.get("options.updateFailed"),
  });
}
