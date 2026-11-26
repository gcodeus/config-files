/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/** UnTrapGroup — Copyright © 2026 Yevhen Tretiakov. All rights reserved. */

export const BUTTON_VARIANTS = Object.freeze(["primary", "secondary", "protective", "text", "destructive"]);
export const BUTTON_SIZES = Object.freeze(["default", "large"]);
const pending = new WeakMap();

function wrapButtonText(button) {
  for (const node of [...(button.childNodes ?? [])]) {
    if (node.nodeType !== 3 || !node.textContent.trim()) continue;
    const label = button.ownerDocument.createElement("span");
    label.className = "ut-button__label";
    node.replaceWith(label);
    label.append(node);
  }
}

/** Configure a native text button without replacing its existing handlers. */
export function configureButton(button, { variant = "secondary", size = "default", fullWidth = false } = {}) {
  if (button.tagName !== "BUTTON") throw new TypeError("Text actions require a native button");
  if (!BUTTON_VARIANTS.includes(variant) || !BUTTON_SIZES.includes(size)) throw new TypeError("Unknown button variant or size");
  button.classList.add("ut-button");
  button.setAttribute("data-ut-button", "");
  wrapButtonText(button);
  button.dataset.variant = variant;
  button.dataset.size = size;
  button.toggleAttribute("data-block", fullWidth);
  return button;
}

/** Icons are DOM nodes, never HTML strings; the text supplies the accessible name. */
export function createButton({ documentRef = document, label, leadingIcon, trailingIcon, disabled = false, ...options }) {
  const button = documentRef.createElement("button");
  button.type = "button";
  configureButton(button, options);
  const appendIcon = (source) => {
    if (!source) return;
    const icon = documentRef.createElement("span");
    icon.className = "ut-button__icon";
    icon.setAttribute("aria-hidden", "true");
    icon.append(source);
    button.append(icon);
  };
  appendIcon(leadingIcon);
  const text = documentRef.createElement("span");
  text.className = "ut-button__label";
  text.textContent = label;
  button.append(text);
  appendIcon(trailingIcon);
  button.disabled = disabled;
  return button;
}

/** One operation per button, with restoration on both success and rejection.
 * Keep the existing label and geometry: an overlaid spinner needs no extra width.
 * Callers retain responsibility for validation, reporting errors and navigation.
 */
export function runButtonAction(button, action) {
  if (pending.has(button)) return pending.get(button);
  if (button.disabled || button.getAttribute("aria-disabled") === "true") return Promise.resolve();
  wrapButtonText(button);
  const previous = {
    busy: button.getAttribute("aria-busy"), loading: button.getAttribute("data-loading"),
    disabled: button.disabled,
  };
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  button.setAttribute("data-loading", "true");
  const operation = Promise.resolve().then(action).finally(() => {
    button.disabled = previous.disabled;
    for (const [name, value] of [["aria-busy", previous.busy], ["data-loading", previous.loading]]) {
      if (value === null) button.removeAttribute(name);
      else button.setAttribute(name, value);
    }
    pending.delete(button);
  });
  pending.set(button, operation);
  return operation;
}
