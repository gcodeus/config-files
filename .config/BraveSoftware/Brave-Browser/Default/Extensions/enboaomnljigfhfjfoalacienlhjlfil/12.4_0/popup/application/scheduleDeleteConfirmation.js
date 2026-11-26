/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createButton } from "../../shared/ui/button.js";
import { createOutlineIcon } from "../../shared/ui/outlineIcons.js";
import { createDialogShell, createDialogController } from "../../shared/ui/dialog.js";
import { createConfirmationModal } from "../../shared/ui/confirmationModal.js";
import { appObject } from "../scripts/appVars.js";
import { getScheduleDeleteCopy } from "./scheduleDeleteCopy.js";

export function createScheduleDeleteConfirmation(root, signal) {
  let pending = null;
  const confirmSchedule = createConfirmationModal(root, signal);
  return function confirmDeletion(trigger) {
    if (signal.aborted || pending) return Promise.resolve(false);
    const copy = getScheduleDeleteCopy(appObject.app_language, trigger.dataset.scheduleAction);
    if (trigger.dataset.scheduleAction === "remove-group") {
      pending = true;
      return confirmSchedule({ trigger, id: "scheduleDeleteDialog", title: copy.title,
        description: copy.description, cancelLabel: copy.cancel, confirmLabel: copy.delete, confirmVariant: "destructive" })
        .finally(() => { pending = null; });
    }
    const shell = createDialogShell({
      documentRef: root.ownerDocument,
      id: "scheduleDeleteDialog",
      role: "alertdialog",
      showCloseButton: false,
    });
    shell.surface.dataset.appearance = "destructive-confirmation";
    shell.title.textContent = copy.title;
    shell.description.textContent = copy.description;
    if (trigger.dataset.scheduleAction !== "remove-group") {
      const icon = root.ownerDocument.createElement("div");
      icon.className = "ut-dialog__alert-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.append(createOutlineIcon("trash", root.ownerDocument));
      shell.header.prepend(icon);
    }
    shell.body.remove();
    shell.footer.classList.add("ut-dialog__actions", "ut-button-group");
    const cancel = createButton({documentRef: root.ownerDocument, label: copy.cancel, variant: "secondary"});
    const remove = createButton({documentRef: root.ownerDocument, label: copy.delete, variant: "destructive"});
    shell.footer.append(cancel, remove);
    root.append(shell.overlay);

    return new Promise((resolve) => {
      pending = shell;
      let accepted = false;
      const controller = createDialogController({
        overlay: shell.overlay,
        surface: shell.surface,
        trigger,
        signal,
        initialFocus: cancel,
        removeOnClose: true,
        onClosed() {
          pending = null;
          resolve(accepted && !signal.aborted && root.contains(trigger));
        },
      });
      cancel.addEventListener("click", () => controller.close({ reason: "cancel" }), { once: true });
      remove.addEventListener("click", () => {
        if (accepted) return;
        accepted = true;
        remove.disabled = true;
        controller.close({ reason: "confirm" });
      }, { once: true });
      controller.open({ reason: "delete-schedule-item" });
    });
  };
}
