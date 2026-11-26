/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createOverlayController } from "./overlayController.js";

const USER_DISMISS_REASONS = new Set([
  "backdrop",
  "close-action",
  "escape",
  "pagehide",
  "visibility",
]);

function addClasses(element, value) {
  if (!value) return;
  const classes = (Array.isArray(value) ? value : [value]).flatMap((entry) =>
    String(entry ?? "").split(/\s+/),
  );
  element.classList.add(...classes.filter(Boolean));
}

function createElement(documentRef, tagName, className) {
  const element = documentRef.createElement(tagName);
  addClasses(element, className);
  return element;
}

/**
 * Creates the canonical UnTrap dialog DOM without owning its content or
 * business state. Callers append their feature-specific content to body/footer
 * and attach lifecycle through createDialogController.
 */
export function createDialogShell({
  documentRef = document,
  id,
  titleId = id ? `${id}Title` : undefined,
  descriptionId = id ? `${id}Description` : undefined,
  role = "dialog",
  overlayClass,
  surfaceClass,
  closeLabel = "Close",
  showCloseButton = true,
} = {}) {
  const overlay = createElement(documentRef, "div", [
    "ut-overlay",
    overlayClass,
  ]);
  overlay.dataset.presentation = "dialog";
  overlay.dataset.state = "closed";
  overlay.hidden = true;
  overlay.setAttribute("aria-hidden", "true");

  const backdrop = createElement(
    documentRef,
    "div",
    "ut-overlay__backdrop",
  );
  backdrop.dataset.utOverlayDismiss = "";
  backdrop.setAttribute("aria-hidden", "true");

  const surface = createElement(documentRef, "section", [
    "ut-surface",
    surfaceClass,
  ]);
  if (id) surface.id = id;
  surface.tabIndex = -1;
  surface.setAttribute("role", role);
  surface.setAttribute("aria-modal", "true");
  if (titleId) surface.setAttribute("aria-labelledby", titleId);
  if (descriptionId) surface.setAttribute("aria-describedby", descriptionId);

  const header = createElement(
    documentRef,
    "header",
    "ut-surface__header",
  );
  const heading = createElement(
    documentRef,
    "div",
    "ut-surface__heading",
  );
  const title = createElement(documentRef, "h2", "ut-surface__title");
  if (titleId) title.id = titleId;
  const description = createElement(
    documentRef,
    "p",
    "ut-surface__description",
  );
  if (descriptionId) description.id = descriptionId;
  heading.append(title, description);
  header.appendChild(heading);

  let closeButton = null;
  if (showCloseButton) {
    closeButton = createElement(
      documentRef,
      "button",
      "ut-icon-button",
    );
    closeButton.type = "button";
    closeButton.dataset.purpose = "close";
    closeButton.dataset.utOverlayClose = "";
    closeButton.setAttribute("aria-label", closeLabel);
    closeButton.innerHTML =
      '<span class="ut-close-icon" aria-hidden="true"></span>';
    header.appendChild(closeButton);
  }

  const body = createElement(documentRef, "div", "ut-surface__body");
  const footer = createElement(documentRef, "footer", "ut-surface__footer");
  overlay.append(backdrop, surface);
  surface.append(header, body, footer);

  return Object.freeze({
    backdrop,
    body,
    closeButton,
    description,
    footer,
    header,
    heading,
    overlay,
    surface,
    title,
  });
}

/**
 * Dialog-specific lifecycle adapter. OverlayController remains the only owner
 * of focus, Escape/backdrop dismissal, inert background and scroll locking.
 */
export function createDialogController({
  overlay,
  surface,
  trigger = null,
  signal,
  closeDuration = 260,
  initialFocus = "first",
  dismissOnBackdrop = true,
  dismissOnEscape = true,
  canDismiss = () => true,
  restoreFocus = true,
  removeOnClose = false,
  onDismiss = () => {},
  onClosed = () => {},
  onStateChange = () => {},
} = {}) {
  let controller;
  controller = createOverlayController({
    overlay,
    surface,
    trigger,
    signal,
    closeDuration,
    initialFocus,
    dismissOnBackdrop,
    dismissOnEscape,
    canDismiss,
    restoreFocus,
    onStateChange(event) {
      onStateChange(event);
      if (
        event.state === "closing" &&
        USER_DISMISS_REASONS.has(event.reason)
      ) {
        queueMicrotask(() => onDismiss(event));
      }
      if (event.state !== "closed") return;
      onClosed(event);
      if (removeOnClose) {
        overlay.remove();
        queueMicrotask(() => controller.destroy());
      }
    },
  });
  return controller;
}
