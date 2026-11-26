/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { htmlTemplates } from "../../constants/html-templates.js";
import { ecosystemBrowserCards } from "../../constants/toggles-contants.js";
import { appObject } from "../../scripts/appVars.js";

function isCardInstalled(card) {
  const browserId = card.browserId ?? card.sectionId;
  if (browserId !== appObject.app_browser) return false;
  if (!card.device) return true;

  return card.device === "phone"
    ? appObject.app_device === "phone"
    : appObject.app_device !== "phone";
}

function buildBrowserRow(card) {
  const isInstalled = isCardInstalled(card);
  const action = isInstalled
    ? `<span class="ecosystemInstalled">
        <span class="ecosystemScreen-translate-installed-label"></span>
        <i class="fa-solid fa-check ecosystemInstalledCheck" aria-hidden="true"></i>
      </span>`
    : `<span class="ecosystemScreen-translate-get ecosystemGet"></span>`;

  return /*html*/ `
    <a
      class="ut-list-row ecosystemBrowserRow"
      id="${card.sectionId}"
      href="${card.href}"
      target="_blank"
    >
      <span class="ecosystemBrowserIcon" aria-hidden="true">${card.leftSideElement}</span>
      <span class="ecosystemBrowserCopy">
        <span class="ecosystemBrowserTitle">${card.title}</span>
      </span>
      <span class="ecosystemBrowserAction">${action}</span>
    </a>`;
}

export function createEcosystemScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen";
  root.id = "ecosystemScreen";
  root.innerHTML = htmlTemplates.ecosystemScreen;

  root.querySelector("#ecosystemBrowserList").innerHTML = ecosystemBrowserCards
    .map(buildBrowserRow)
    .join("");

  const ecosystemScreenController = new AbortController();
  const { signal } = ecosystemScreenController;

  function mount() {
    root.querySelector(".backButton").addEventListener(
      "click",
      () => {
        context.navigate("moreScreen");
      },
      { signal },
    );
  }

  function unmount() {
    ecosystemScreenController.abort();
  }

  return {
    element: root,
    mount,
    unmount,
  };
}
