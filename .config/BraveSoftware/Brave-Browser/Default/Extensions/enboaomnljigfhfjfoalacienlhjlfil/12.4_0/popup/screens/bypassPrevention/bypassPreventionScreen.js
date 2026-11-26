/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { htmlTemplates } from "../../constants/html-templates.js";
import { bypassPreventionToggleSections } from "../../constants/toggles-contants.js";
import { createNavigationRow } from "../../../shared/ui/navigationList.js";
import { createOutlineIcon } from "../../../shared/ui/outlineIcons.js";
import { getConst, getConstNotSyncing } from "../../../shared/constants/storageKeys.js";
import { storageService } from "../../services/storageService.js";
import { getLocalizedText, getNamesObjectFromScreenTraslation } from "../../scripts/screenTranslation.js";

export function createbypassPreventionScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen";
  root.id = "bypassPreventionScreen";
  root.innerHTML = htmlTemplates.bypassPreventionScreen;
  const controller = new AbortController();
  const localize = name => getLocalizedText(getNamesObjectFromScreenTraslation(`.${name}`).text);
  const rows = bypassPreventionToggleSections.map(section => {
    const row = createNavigationRow({
      id: section.sectionId,
      plusBadge: section.plusBadge,
      title: localize(section.titleClass),
      description: localize(section.subtitleClass),
      icon: createOutlineIcon(section.sectionId === "openingTimerMenuItem" ? "hourglass" : "shieldCheck"),
      statusLabel: localize("active-text"),
      statusPlacement: "title",
      statusAppearance: "badge",
    });
    row.button.addEventListener("click", () => context.navigate(section.targetScreen), { signal: controller.signal });
    root.querySelector("#bypassPreventionList").append(row.element);
    return { section, row };
  });

  async function mount() {
    // Keep the existing UI/local storage sources and activation predicates.
    await Promise.all(rows.map(async ({ section, row }) => {
      const key = section.storageBucket === "local" ? getConstNotSyncing.notSyncingState : getConst.system;
      const result = await storageService.get(key);
      if (controller.signal.aborted) return;
      const state = section.storageBucket === "local" ? result[key] ?? {} : result[key]?.[getConst.extensionUiState] ?? {};
      row.setActive(Boolean((section.stateSelector ?? Boolean)(state[section.storageKey])));
    }));
  }

  return { element: root, mount, unmount: () => controller.abort() };
}
