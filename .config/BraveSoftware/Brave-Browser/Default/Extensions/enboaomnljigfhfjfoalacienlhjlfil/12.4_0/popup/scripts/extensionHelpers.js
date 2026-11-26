/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import {
  getConst,
  getConstNotSyncing,
} from "../../shared/constants/storageKeys.js";
import { MIN_LENGTH_LOCKED_PROMT } from "../constants/general-constants.js";

import { normalizePromt } from "./domainHelpers.js";

import { storageService } from "../services/storageService.js";
import {
  getLocalizedText,
  getNamesObjectFromScreenTraslation,
} from "./screenTranslation.js";
import { textAreaService } from "../services/textAreaService.js";

export function isValueValidForMigration(value) {
  if (Array.isArray(value)) {
    return value.length > 0;
  }
  return Boolean(value);
}

export function setBackButtonListener({ root, context, screenName, signal }) {
  root.querySelector(".backButton").addEventListener(
    "click",
    function () {
      context.navigate(screenName);
    },
    { signal },
  );
}

export function setQuestionMarkListener({ root, signal }) {
  const questionButtons = root.querySelectorAll(".infoButton, .ut-radio-row__meta");

  questionButtons.forEach((questionButton) => {
    const infoBlock = questionButton.parentNode.querySelector(".ut-screen-info");
    if (!infoBlock) return;

    questionButton.addEventListener(
      "click",
      function (e) {
        e.stopPropagation();
        const isActive = infoBlock.dataset.state === "open";
        questionButtons.forEach((btn) => {
          btn.parentNode
            .querySelector(".ut-screen-info")
            ?.setAttribute("data-state", "closed");
        });
        if (!isActive) {
          infoBlock.dataset.state = "open";
        }
      },
      { signal },
    );

    infoBlock.addEventListener(
      "click",
      function (e) {
        e.stopPropagation();
        infoBlock.dataset.state = "closed";
      },
      { signal },
    );
  });
}

export function clearAllErrors({ root, signal }) {
  root.querySelectorAll(".ut-button").forEach((button) => {
    button.addEventListener(
      "click",
      () => findAndClearAllErrorsElementText(root),
      { signal },
    );
  });
}

function buildActionCardContent({
  titleClass = "",
  subtitleClass = "",
  title = "",
  subtitle = "",
  storageKey,
  leftSideElement = "",
  chevronIcon = "fa-solid fa-chevron-right",
  belowTitleContent = "",
  plusBadge = false,
}) {
  const activeStatus = storageKey
    ? /*html*/ `<span class="ut-status-badge ut-badge active-text" data-variant="active" hidden></span>`
    : "";

  const titleContent = plusBadge
    ? /*html*/ `
          <div class="ut-action-card__title-row">
            <p class="ut-action-card__title ${titleClass}">${title}</p>${activeStatus}
            <span class="ut-action-card__badge ut-badge" data-variant="plus">Pro</span>
          </div>`
    : /*html*/ `<div class="ut-action-card__title-row"><p class="ut-action-card__title ${titleClass}">${title}</p>${activeStatus}</div>`;

  const titles = /*html*/ `
        <div class="ut-stack-xs">
          ${titleContent}
          ${belowTitleContent}
          <p class="ut-action-card__description ${subtitleClass}">${subtitle}</p>
        </div>`;

  const leading = leftSideElement
    ? /*html*/ `
        <div class="ut-action-card__leading">
          ${leftSideElement}
          ${titles}
        </div>`
    : titles;

  return /*html*/ `
      ${leading}
      <div class="ut-action-card__trailing">
        <i class="ut-action-card__chevron ${chevronIcon}"></i>
      </div>`;
}

function wrapActionCard({ sectionId, content }) {
  return /*html*/ `
    <button type="button" class="ut-action-card ut-navigation-card" id="${sectionId}">${content}
    </button>`;
}

export function buildActionCard(config) {
  const content = buildActionCardContent(config);
  const wrap = config.customWrapper ?? wrapActionCard;

  return wrap({ ...config, content });
}

export async function getToggleState(
  root,
  { sectionId, storageKey, storageBucket = "ui", stateSelector = Boolean },
) {
  if (storageBucket === "root") {
    const result = await storageService.get(storageKey);
    const toggleState = stateSelector(result[storageKey]);
    root
      .querySelector(`#${sectionId} .ut-status-badge`).hidden = !toggleState;
    return;
  }
  const rootKey = storageBucket === "local"
    ? getConstNotSyncing.notSyncingState
    : getConst.system;
  const result = await storageService.get(rootKey);
  const state = storageBucket === "local"
    ? result[rootKey] ?? {}
    : (result[rootKey] ?? {})[getConst.extensionUiState] ?? {};
  const toggleState = stateSelector(state[storageKey]);

  root
    .querySelector(`#${sectionId} .ut-status-badge`).hidden = !toggleState;
}

function findAndClearAllErrorsElementText(root) {
  const errorsElements = root.querySelectorAll(".ut-field__error:not([data-runtime-feedback])");

  if (errorsElements && errorsElements.length) {
    errorsElements.forEach((error) => {
      error.hidden = true;
    });
  }
}

export function checkPromtDecorator({
  textArea,
  button,
  errorElement,
  dynamicCount,
  callback,
}) {
  const textPromt = normalizePromt(textArea.value);

  if (textPromt.length >= MIN_LENGTH_LOCKED_PROMT) {
    callback?.();
  } else {
    textAreaService.showLockedExtensionPromtError({
      errorElement,
      text: textPromt,
      button: button ?? null,
      display: "flex",
      dynamicCount,
    });
  }
}

export function getEntryConfirmationFallback() {
  const fallbackTextObject = getNamesObjectFromScreenTraslation(
    ".session-duration-text-by-default",
  );

  return getLocalizedText(fallbackTextObject.text);
}

export function getYoutubeEntryAttentionFallback() {
  const fallbackTextObject = getNamesObjectFromScreenTraslation(
    ".entry-attention-text-by-default",
  );

  return getLocalizedText(fallbackTextObject.text);
}

export function getExtensionEntryAttentionFallback() {
  const fallbackTextObject = getNamesObjectFromScreenTraslation(
    ".extension-entry-attention-default-text",
  );

  return getLocalizedText(fallbackTextObject.text);
}
