/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import {
  getLocalizedTextForLocale,
  getNamesObjectFromScreenTraslation,
} from "../../scripts/screenTranslation.js";
import { configureButton } from "../../../shared/ui/button.js";
import { getReviewPromptCopy } from "./reviewPromptCopy.js";

function translated(selector, locale) {
  const translation = getNamesObjectFromScreenTraslation(selector);
  const messages = translation?.text ?? translation?.attrVal;
  if (!messages) throw new TypeError(`Unknown review prompt translation: ${selector}`);
  return getLocalizedTextForLocale(messages, locale);
}

export function resolveReviewPromptCopy(locale) {
  const copy = getReviewPromptCopy(locale);
  const english = String(locale).trim().toLowerCase().startsWith("en");
  const reviewAction = translated(".leave-a-review", locale);
  const dismiss = translated(
    ".rate-app-modal-not-now-cancel-button-text",
    locale,
  );
  return Object.freeze({
    eyebrow: translated(".enjoy-untrap-title", locale),
    ...copy,
    action: `${english ? reviewAction.replace("Review", "review") : reviewAction} →`,
    dismiss: english ? dismiss.replace("Now", "now") : dismiss,
  });
}

export function mountReviewPromptCard({ root, locale }) {
  const placeholder = root.querySelector("#floatingReviewTrigger");
  const home = root.querySelector(".homeRecommended");
  if (!placeholder || !home) {
    throw new Error("review_prompt_mount_target_missing");
  }

  const documentRef = root.ownerDocument;
  const copy = resolveReviewPromptCopy(locale);
  const card = documentRef.createElement("section");
  card.className = "reviewPromptCard ut-panel";
  card.id = "reviewPromptCard";
  card.dataset.state = "hidden";
  card.setAttribute("aria-labelledby", "reviewPromptTitle");

  const content = documentRef.createElement("div");
  content.className = "reviewPromptContent";

  const eyebrow = documentRef.createElement("p");
  eyebrow.className = "reviewPromptEyebrow";
  const star = documentRef.createElement("span");
  star.className = "reviewPromptStar";
  star.setAttribute("aria-hidden", "true");
  star.textContent = "★";
  const eyebrowText = documentRef.createElement("span");
  eyebrowText.textContent = copy.eyebrow;
  eyebrow.append(star, eyebrowText);

  const title = documentRef.createElement("h2");
  title.className = "ut-card__title reviewPromptTitle";
  title.id = "reviewPromptTitle";
  title.textContent = copy.title;

  const description = documentRef.createElement("p");
  description.className = "ut-card__description reviewPromptDescription";
  description.id = "reviewPromptDescription";
  description.textContent = copy.message;
  card.setAttribute("aria-describedby", description.id);
  content.append(eyebrow, title, description);

  placeholder.id = "reviewPromptReviewButton";
  placeholder.className = "ut-button reviewPromptReviewButton";
  placeholder.removeAttribute("aria-label");
  placeholder.replaceChildren(copy.action);
  configureButton(placeholder, { variant: "primary" });

  const dismissButton = documentRef.createElement("button");
  dismissButton.type = "button";
  dismissButton.className = "ut-icon-button reviewPromptDismissButton";
  dismissButton.dataset.purpose = "close";
  dismissButton.setAttribute("aria-label", copy.dismiss);
  dismissButton.title = copy.dismiss;
  dismissButton.innerHTML =
    '<span class="ut-close-icon" aria-hidden="true"></span>';

  const actions = documentRef.createElement("div");
  actions.className = "reviewPromptActions";
  actions.appendChild(placeholder);
  card.append(content, actions, dismissButton);
  home.prepend(card);

  return Object.freeze({ card, dismissButton, reviewButton: placeholder });
}
