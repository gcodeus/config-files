/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/** UnTrapGroup — Copyright © 2026 Yevhen Tretiakov. All rights reserved. */
import { createButton, runButtonAction } from "./button.js";
import { createDialogShell, createDialogController } from "./dialog.js";

// Shared confirmation composition. OverlayController owns focus, inertness and dismissal.
export function createConfirmationModal(root, signal) {
  let pending = false;
  return function confirm({ trigger, id, title, description, cancelLabel, confirmLabel, confirmVariant = "primary", onConfirm }) {
    if (signal.aborted || pending) return Promise.resolve(false);
    pending = true;
    const shell = createDialogShell({
      documentRef: root.ownerDocument, id, role: "alertdialog", showCloseButton: false,
      overlayClass: "ut-confirmation-modal",
    });
    shell.surface.dataset.appearance = "destructive-confirmation";
    shell.title.textContent = title;
    shell.description.textContent = description;
    shell.body.remove();
    shell.footer.classList.add("ut-dialog__actions", "ut-button-group");
    const cancel = createButton({ documentRef: root.ownerDocument, label: cancelLabel, variant: "secondary" });
    const accept = createButton({ documentRef: root.ownerDocument, label: confirmLabel, variant: confirmVariant });
    shell.footer.append(cancel, accept);
    root.append(shell.overlay);
    return new Promise((resolve, reject) => {
      let accepted = false, busy = false, failure;
      const controller = createDialogController({
        overlay: shell.overlay, surface: shell.surface, trigger, signal,
        initialFocus: cancel, removeOnClose: true,
        canDismiss: () => !busy,
        onClosed() {
          pending = false;
          if (failure) reject(failure);
          else resolve(accepted && !signal.aborted && root.contains(trigger));
        },
      });
      cancel.addEventListener("click", () => {
        if (!busy) controller.close({ reason: "cancel" });
      });
      accept.addEventListener("click", async () => {
        if (busy || signal.aborted) return;
        busy = true;
        cancel.disabled = true;
        shell.surface.setAttribute("aria-busy", "true");
        try {
          await runButtonAction(accept, () => onConfirm?.());
          accepted = true;
        } catch (error) { failure = error; }
        controller.close({ reason: failure ? "error" : "confirm" });
      });
      // Touch browsers need not focus a tapped button; restore to the actual trigger.
      trigger?.focus?.({ preventScroll: true });
      controller.open({ reason: "confirm-action" });
    });
  };
}
