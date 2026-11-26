/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createStatusIndicator } from "./statusIndicator.js";

/** A native button for in-app navigation; the caller owns routing and state. */
export function createNavigationRow({ id, title, description, statusLabel, icon, statusPlacement = "trailing", statusAppearance = "plain", plusBadge = false }) {
  const element = document.createElement("li");
  element.className = "ut-navigation-list__item";
  const button = document.createElement("button");
  button.type = "button";
  button.id = id;
  button.className = "ut-navigation-row";
  const content = document.createElement("span");
  content.className = "ut-navigation-row__content";
  const heading = document.createElement("span");
  heading.id = `${id}-title`;
  heading.className = "ut-navigation-row__title";
  heading.textContent = title;
  const supporting = document.createElement("span");
  supporting.id = `${id}-description`;
  supporting.className = "ut-navigation-row__description";
  supporting.textContent = description;
  const titleRow = document.createElement("span");
  titleRow.className = "ut-navigation-row__heading";
  titleRow.append(heading);
  if (plusBadge) {
    const badge = document.createElement("span");
    badge.className = "ut-action-card__badge ut-badge";
    badge.id = `${id}-plus`;
    badge.dataset.variant = "plus";
    badge.textContent = "Pro";
    titleRow.append(badge);
  }
  content.append(titleRow, supporting);
  const trailing = document.createElement("span");
  trailing.className = "ut-navigation-row__trailing";
  const status = statusLabel
    ? createStatusIndicator({ label: statusLabel, id: `${id}-status`, appearance: statusAppearance })
    : null;
  if (status) (statusPlacement === "title" ? titleRow : trailing).append(status);
  const chevron = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  chevron.classList.add("ut-navigation-row__chevron");
  chevron.setAttribute("viewBox", "0 0 16 16");
  chevron.setAttribute("aria-hidden", "true");
  chevron.setAttribute("focusable", "false");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "m6 3 5 5-5 5");
  chevron.append(path);
  trailing.append(chevron);
  if (icon) {
    const leading = document.createElement("span");
    leading.className = "ut-navigation-row__icon";
    leading.setAttribute("aria-hidden", "true");
    const glyph = typeof icon === "string" ? document.createElement("i") : icon;
    if (typeof icon === "string") glyph.classList.add("fa-solid", icon);
    leading.append(glyph);
    button.append(leading);
  }
  button.append(content, trailing);
  button.setAttribute("aria-labelledby", heading.id);
  element.append(button);

  function setActive(active) {
    if (status) status.hidden = !active;
    button.setAttribute("aria-describedby", [supporting.id, plusBadge && `${id}-plus`, active && status?.id].filter(Boolean).join(" "));
  }
  setActive(false);
  return { element, button, setActive };
}
