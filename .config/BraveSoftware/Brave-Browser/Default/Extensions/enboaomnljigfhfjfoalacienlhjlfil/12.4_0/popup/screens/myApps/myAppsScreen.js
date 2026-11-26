/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { htmlTemplates } from "../../constants/html-templates.js";
import { myOtherAppsCards } from "../../constants/toggles-contants.js";
import { socialFocusLinks } from "../../constants/review-links.js";
import { appObject } from "../../scripts/appVars.js";
import { buildActionCard } from "../../scripts/extensionHelpers.js";

function setBrowserBasedLinks(root) {
  const socialFocusLink = root.querySelector("#socialFocusLink");
  const socialFocusUrl =
    socialFocusLinks[appObject.app_browser] ?? socialFocusLinks.chrome;

  socialFocusLink?.setAttribute("href", socialFocusUrl);
}

export function createMyAppsScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen";
  root.id = "myAppsScreen";
  root.innerHTML = htmlTemplates.myAppsScreen;

  root.querySelector("#myAppsList").innerHTML = myOtherAppsCards
    .map(config => buildActionCard({
      ...config,
      customWrapper: ({ sectionId, href, content }) =>
        `<a class="ut-menu-list__item ut-interactive" id="${sectionId}" href="${href}" target="_blank" rel="noopener noreferrer">${content}</a>`,
    }))
    .join("");
  setBrowserBasedLinks(root);

  const myAppsScreenController = new AbortController();
  const { signal } = myAppsScreenController;

  function mount() {
    root.querySelector(".backButton").addEventListener(
      "click",
      () => context.navigate("moreScreen"),
      { signal },
    );
  }

  function unmount() {
    myAppsScreenController.abort();
  }

  return {
    element: root,
    mount,
    unmount,
  };
}
