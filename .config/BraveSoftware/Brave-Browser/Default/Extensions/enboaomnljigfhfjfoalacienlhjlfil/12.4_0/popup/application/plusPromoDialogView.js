/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createButton } from "../../shared/ui/button.js";
import { createDialogShell } from "../../shared/ui/dialog.js";

export function createPlusPromoDialogView({
  documentRef = document,
  eyebrow = "UNTRAP PRO",
  title = "",
  message = "",
  cta = "",
  close = "",
  renderDescription,
  scrollDescription = false,
} = {}) {
  const shell = createDialogShell({
    documentRef,
    id: "plusAccessPromoDialog",
    overlayClass: "plusAccessPromoOverlay",
    surfaceClass: "plusAccessPromoDialog",
    showCloseButton: false,
  });

  const eyebrowElement = documentRef.createElement("p");
  eyebrowElement.className = "plusAccessPromoEyebrow";
  eyebrowElement.textContent = eyebrow;
  shell.heading.prepend(eyebrowElement);
  shell.title.textContent = title;

  if (typeof renderDescription === "function") {
    shell.description.textContent = "";
    renderDescription(shell.description);
  } else {
    shell.description.textContent = message;
  }

  if (scrollDescription) {
    shell.body.appendChild(shell.description);
    shell.surface.dataset.scrollDescription = "true";
  } else {
    shell.body.remove();
  }
  shell.footer.classList.add("ut-inline-actions");
  const ctaButton = createButton({documentRef, label: cta, variant: "primary"});
  ctaButton.classList.add("plusAccessPromoCta");
  const cancelButton = createButton({documentRef, label: close, variant: "text"});
  cancelButton.classList.add("plusAccessPromoClose");
  shell.footer.append(cancelButton, ctaButton);
  documentRef.body.appendChild(shell.overlay);

  return Object.freeze({ ...shell, cancelButton, ctaButton });
}
