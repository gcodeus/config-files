/** UnTrap — shared Activate / Update / confirmed Deactivate lifecycle. */
import { configureButton, runButtonAction } from "../../shared/ui/button.js";
import { createConfirmationModal } from "../../shared/ui/confirmationModal.js";
import { subscribeToPopupState } from "../state/popupStateSelectors.js";
import { appObject } from "../scripts/appVars.js";
import { getFeatureDeactivationCopy } from "./featureDeactivationCopy.js";
import { createUiActionHandler } from "./uiAction.js";

export function mountFeatureActions({ root, signal, area, activate, update, deactivate,
  isActive, isDirty, canSave = () => true, isReady = () => true,
  validate = () => true, save, disable }) {
  configureButton(activate, { variant: "primary", size: "large", fullWidth: true });
  configureButton(update, { variant: "primary", size: "large", fullWidth: true });
  configureButton(deactivate, { variant: "text" });
  deactivate.classList.add("ut-inline-action");
  deactivate.removeAttribute("data-appearance");
  deactivate.removeAttribute("data-tone");
  const confirmation = createConfirmationModal(root, signal);
  // The default layout moves this node into its shared header after mounting.
  const featureTitle = root.querySelector(".ut-screen-title");
  let pending = false;

  function refresh() {
    if (signal.aborted) return;
    // Optimistic storage notifications must not switch slots during a save.
    if (!pending) area.dataset.state = isActive() ? "active" : "inactive";
    activate.disabled = pending || !isReady() || !canSave();
    update.disabled = pending || !isReady() || !canSave() || !isDirty();
    deactivate.disabled = pending || !isReady();
  }

  async function run(button, action) {
    if (pending || signal.aborted) return;
    pending = true;
    const operation = runButtonAction(button, action);
    refresh();
    try { await operation; }
    finally {
      pending = false;
      refresh();
    }
  }

  for (const button of [activate, update]) {
    button.addEventListener("click", createUiActionHandler(async () => {
      if (pending || button.disabled || signal.aborted || !validate()) return;
      await run(button, save);
    }, { label: "Unable to save feature settings" }), { signal });
  }
  deactivate.addEventListener("click", createUiActionHandler(async () => {
    if (pending || deactivate.disabled || signal.aborted || !isActive()) return;
    const copy = getFeatureDeactivationCopy(appObject.app_language,
      featureTitle.textContent.trim());
    const accepted = await confirmation({
      trigger: deactivate, id: `${root.id}-deactivation`, ...copy,
      confirmLabel: deactivate.textContent.trim(),
      // The existing mutation/gate remains authoritative. Never save form drafts here.
      onConfirm: () => run(deactivate, disable),
    });
    if (accepted && !signal.aborted) {
      refresh();
      if (!isActive()) activate.focus({ preventScroll: true });
    }
  }, { label: "Unable to deactivate feature" }), { signal });

  for (const event of ["input", "change"]) root.addEventListener(event, refresh, { signal });
  subscribeToPopupState(refresh, { signal });
  refresh();
  return { refresh };
}
