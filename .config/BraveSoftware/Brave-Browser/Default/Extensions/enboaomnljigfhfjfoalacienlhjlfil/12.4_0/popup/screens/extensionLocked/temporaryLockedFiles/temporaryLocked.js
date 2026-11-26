/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst } from "../../../../shared/constants/storageKeys.js";
import { htmlTemplates } from "../../../constants/html-templates.js";

import { addSeconds, addZeroPrefix } from "../../../../shared/globalHelpers.js";

import { storageService } from "../../../services/storageService.js";

function temporaryBlockExtension(root) {
  storageService.get(getConst.system).then((result) => {
    const systemState = result[getConst.system] ?? {};
    const youtubePageState = systemState[getConst.youtubePageState] ?? {};

    const startDate = new Date(
      youtubePageState[getConst.youtubeBlockingTemporaryStartDateData],
    );
    const duration =
      youtubePageState[getConst.youtubeBlockingTemporaryDurationData];

    const finishDate = addSeconds(startDate, duration);

    const day = addZeroPrefix(finishDate.getDate());
    const month = addZeroPrefix(finishDate.getMonth() + 1);
    const year = finishDate.getFullYear();
    const hours = addZeroPrefix(finishDate.getHours());
    const minutes = addZeroPrefix(finishDate.getMinutes());

    var stringToDisplay =
      hours + ":" + minutes + " " + day + "." + month + "." + year;

    root.querySelector("#tempBlockingSpan").innerHTML = stringToDisplay;
  });
}

export function createTemporaryLockedScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen";

  root.id = "temporaryLockedScreen";
  root.innerHTML = htmlTemplates.temporaryLockedScreen;

  function mount() {
    temporaryBlockExtension(root);
  }

  function unmount() {}

  return {
    element: root,
    mount,
    unmount,
  };
}
