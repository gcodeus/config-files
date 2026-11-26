/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst } from "../../../shared/constants/storageKeys.js";
import { extensionEntryConfirmationDataEnum } from "../../../shared/constants/enums.js";
import { htmlTemplates } from "../../constants/html-templates.js";

import {
  buildSubtleLoader,
  buildDetailedLoader,
} from "../../scripts/countdownLoaders.js";

import { checkIfNeedToBlockExtension } from "../../application/blockingNavigationFlow.js";

import { getEntryInterventionCopy } from "../../iframes/sessionGateV2/entryInterventionCopy.js";

import { storageService } from "../../services/storageService.js";

let loaderTimerId = null;
let loaderTimerType = null;

function mountLoader(container, { preferLoaderType, countDownTime, onComplete }) {
  container.replaceChildren();
  container.style.setProperty("--focus-entry-duration", `${countDownTime}s`);

  switch (preferLoaderType) {
    case "subtle": {
      container.appendChild(buildSubtleLoader());
      loaderTimerId = setTimeout(onComplete, countDownTime * 1000);
      loaderTimerType = "timeout";
      break;
    }

    case "detailed": {
      const loaderEl = buildDetailedLoader({ countDownTime });
      container.appendChild(loaderEl);

      const countdownText = loaderEl.querySelector("#countdown-text");
      let remaining = countDownTime;
      const copy = getEntryInterventionCopy(document.documentElement.lang);
      if (countdownText) countdownText.textContent = copy.remaining(remaining);

      loaderTimerId = setInterval(() => {
        remaining--;
        if (countdownText) countdownText.textContent = remaining > 0 ? copy.remaining(remaining) : "";
        if (remaining <= 0) {
          clearInterval(loaderTimerId);
          onComplete();
        }
      }, 1000);
      loaderTimerType = "interval";
      break;
    }

    default: {
      loaderTimerId = setTimeout(onComplete, countDownTime * 1000);
      loaderTimerType = "timeout";
      break;
    }
  }
}

function unmountLoader() {
  if (loaderTimerType === "timeout") clearTimeout(loaderTimerId);
  if (loaderTimerType === "interval") clearInterval(loaderTimerId);
  loaderTimerId = null;
  loaderTimerType = null;
}

export function createOpeningTimerWaitScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen";
  root.id = "openingTimerWaitScreen";
  root.innerHTML = htmlTemplates.openingTimerWaitScreen;
  let mounted = false;

  function setFocusEntryPaused(paused) {
    root
      .closest(".layout--default")
      ?.querySelector(".header-container")
      ?.toggleAttribute("data-focus-entry-paused", paused);
  }

  function mount() {
    mounted = true;
    setFocusEntryPaused(true);
    storageService.get(getConst.system).then((result) => {
      if (!mounted) return;
      const systemState = result[getConst.system] ?? {};
      const extensionUiState = systemState[getConst.extensionUiState] ?? {};
      const data =
        extensionUiState[getConst.extensionEntryConfirmationData] ?? {};

      const countDownTime =
        data[extensionEntryConfirmationDataEnum.countDownTime] ?? 3;
      const attentionPromt =
        data[extensionEntryConfirmationDataEnum.attentionPromt] ?? "";
      const preferLoader =
        data[extensionEntryConfirmationDataEnum.preferLoader] ?? "hidden";

      const messageEl = root.querySelector("#openingTimerMessageDisplay");
      const questionSection = root.querySelector("#question-section");

      if (attentionPromt) {
        messageEl.textContent = attentionPromt;
        messageEl.dataset.messageSize = attentionPromt.length > 180
          ? "long" : attentionPromt.length > 80 ? "medium" : "short";
      } else {
        questionSection.hidden = true;
      }

      const loadContainer = root.querySelector("#loadContainer");

      mountLoader(loadContainer, {
        preferLoaderType: preferLoader,
        countDownTime,
        onComplete: () => {
          if (!mounted) return;
          return checkIfNeedToBlockExtension({
            navigate: context.navigate,
            skipOpeningTimerCheck: true,
            requestedRoute: context.props?.targetRoute ?? "mainScreen",
          });
        },
      });
    });
  }

  function unmount() {
    mounted = false;
    setFocusEntryPaused(false);
    unmountLoader();
  }

  return {
    element: root,
    mount,
    unmount,
  };
}
