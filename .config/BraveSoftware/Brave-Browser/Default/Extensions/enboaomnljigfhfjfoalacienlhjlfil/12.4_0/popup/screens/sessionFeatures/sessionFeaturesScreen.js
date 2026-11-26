/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { htmlTemplates } from "../../constants/html-templates.js";
import { sessionFeatureToggleSections } from "../../constants/toggles-contants.js";
import { appObject } from "../../scripts/appVars.js";
import {
  getEnvironmentOptimizationCopy,
} from "../environmentOptimization/environmentOptimizationCopy.js";

import { createOutlineIcon } from "../../../shared/ui/outlineIcons.js";
import { createNavigationRow } from "../../../shared/ui/navigationList.js";
import { storageService } from "../../services/storageService.js";
import { getLocalizedText, getNamesObjectFromScreenTraslation } from "../../scripts/screenTranslation.js";
import { observeSessionFeatureStatus } from "./sessionFeatureStatus.js";

// Compact overview copy; destination screens keep their existing translations.
const overviewEnglishDescriptions = {
  youtubeBlockTemporaryMenuItem: "Block YouTube for a limited time",
  youtubeBlockingScheduleMenuItem: "Block YouTube automatically on a schedule",
  environmentOptimizationMenuItem: "Switch presets automatically at set times",
};

const featureIcons = {
  youtubeBlockTemporaryMenuItem: "stopwatch",
  youtubeBlockingScheduleMenuItem: "calendar",
  environmentOptimizationMenuItem: "layers",
  youtubeEntryConfirmationMenuItem: "circleCheck",
  youtubeSessionDurationMenuItem: "hourglass",
};

export function createSessionFeaturesScreen(context) {
  const optimizationCopy = getEnvironmentOptimizationCopy(
    appObject.app_language,
  );
  const sections = sessionFeatureToggleSections.map((config) =>
    config.sectionId === "environmentOptimizationMenuItem"
      ? {
          ...config,
          title: optimizationCopy.title,
          subtitle: optimizationCopy.scheduleSubtitle,
        }
      : config,
  );
  const root = document.createElement("div");
  root.className = "ut-screen";
  root.id = "sessionFeaturesScreen";
  root.innerHTML = htmlTemplates.sessionFeaturesScreen;
  const sessionFeatureController = new AbortController();
  const { signal } = sessionFeatureController;
  const localize = className => getLocalizedText(getNamesObjectFromScreenTraslation(`.${className}`).text);
  const statusLabel = localize("active-text");
  const rows = new Map();
  for (const section of sections) {
    const compactDescription = appObject.app_language === "en"
      ? overviewEnglishDescriptions[section.sectionId]
      : undefined;
    const row = createNavigationRow({
      id: section.sectionId,
      plusBadge: section.plusBadge,
      title: section.title ?? "",
      description: compactDescription ?? section.subtitle ?? "",
      statusLabel,
      icon: createOutlineIcon(featureIcons[section.sectionId]),
      statusPlacement: "title",
      statusAppearance: "badge",
    });
    // Preserve the popup's translation pass, including shared compound selectors.
    if (section.titleClass) row.element.querySelector(".ut-navigation-row__title").classList.add(section.titleClass);
    if (section.subtitleClass && !compactDescription) row.element.querySelector(".ut-navigation-row__description").classList.add(section.subtitleClass);
    row.button.addEventListener("click", () => context.navigate(section.targetScreen), { signal });
    root.querySelector("#sessionFeaturesList").append(row.element);
    rows.set(section.sectionId, row);
  }
  let statusObserver;

  function mount() {
    statusObserver?.dispose();
    statusObserver = observeSessionFeatureStatus({
      sections,
      storage: storageService,
      onChange: (id, active) => rows.get(id).setActive(active),
    });
    statusObserver.ready.catch(error => console.error("session_features_status_load_failed", error));
  }

  function unmount() {
    statusObserver?.dispose();
    sessionFeatureController.abort();
  }

  return {
    element: root,
    mount,
    unmount,
  };
}
