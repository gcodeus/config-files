/** UnTrap — Copyright © 2026 Yevhen Tretiakov. All rights reserved. */
import { createUiActionHandler } from "../../application/uiAction.js";
import { configureButton, runButtonAction } from "../../../shared/ui/button.js";
import { getConst } from "../../../shared/constants/storageKeys.js";
import { htmlTemplates } from "../../constants/html-templates.js";
import { setBackButtonListener } from "../../scripts/extensionHelpers.js";
import { createOverlayController } from "../../../shared/ui/overlayController.js";
import { createOutlineIcon } from "../../../shared/ui/outlineIcons.js";
import { appObject } from "../../scripts/appVars.js";
import { getAccessibilityCopy } from "../../application/accessibilityCopy.js";
import { storageService } from "../../services/storageService.js";
import { storageMutations } from "../../core/storageContext.js";
import { getShortcutCopy, formatShortcut } from "./shortcutPresentation.js";

// The content-script listener consumes this exact persisted key. There is no
// browser.commands registration for this action; storage is its authority.
export function createShortcutsScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen";
  root.id = "shortcutsScreen";
  root.innerHTML = htmlTemplates.shortcutsScreen;
  const controller = new AbortController();
  const { signal } = controller;
  const copy = getShortcutCopy(appObject.app_language);
  const trigger = root.querySelector("#setHotkeyButton");
  const value = root.querySelector("#shortcutValue");
  const clear = root.querySelector("#clearHotKey");
  const cancel = root.querySelector("#cancelShortcut");
  const error = root.querySelector("#shortcutSaveError");
  let listening = false, saving = false, readRevision = 0;
  let pressedKeys = [];
  let overlay;

  function render(keys) {
    const tokens = formatShortcut(keys, navigator.userAgentData?.platform || navigator.platform);
    value.replaceChildren();
    value.removeAttribute("aria-label");
    if (!tokens.length) value.textContent = copy.set;
    else {
      value.setAttribute("aria-label", keys.map(key => key === " " ? "Space" : key).join(" + "));
      for (const text of tokens) {
        const keycap = document.createElement("kbd");
        keycap.className = "shortcutKey";
        keycap.setAttribute("aria-hidden", "true");
        keycap.textContent = text;
        value.append(keycap);
      }
    }
    clear.hidden = !tokens.length;
  }
  async function refresh() {
    const revision = ++readRevision;
    try {
      const stored = await storageService.get(getConst.system);
      if (signal.aborted || revision !== readRevision) return;
      render(stored[getConst.system]?.[getConst.sharedState]?.[getConst.shortcuts[0]]);
      root.querySelector("#shortcutLoadError").hidden = true;
    } catch {
      if (signal.aborted || revision !== readRevision) return;
      render(null);
      const status = root.querySelector("#shortcutLoadError");
      status.textContent = copy.loadFailed;
      status.hidden = false;
    }
  }
  async function save(keys, actionButton = null) {
    if (saving || signal.aborted) return;
    saving = true;
    listening = false;
    cancel.disabled = true;
    if (!actionButton) clear.disabled = true;
    error.hidden = true;
    try {
      if (actionButton) await runButtonAction(actionButton, () => storageMutations.setShortcut(keys));
      else await storageMutations.setShortcut(keys);
      if (signal.aborted) return;
      await refresh();
      overlay.close({ reason: "shortcut-saved" });
    } catch {
      if (!signal.aborted) {
        error.textContent = copy.failed;
        error.hidden = false;
        pressedKeys = [];
        listening = true;
      }
    } finally {
      saving = false;
      cancel.disabled = clear.disabled = false;
    }
  }
  const refreshAction = createUiActionHandler(refresh, { label: "Unable to refresh shortcuts" });
  const saveAction = createUiActionHandler(save, { label: "Unable to save shortcut" });
  const onStorage = changes => {
    if (Object.hasOwn(changes ?? {}, getConst.system)) refreshAction();
  };
  function mount() {
    root.querySelectorAll("[data-shortcut-copy]").forEach(node => node.textContent = copy[node.dataset.shortcutCopy]);
    configureButton(cancel, { variant: "secondary" });
    configureButton(clear, { variant: "text" });
    cancel.parentElement.classList.add("ut-button-group");
    trigger.setAttribute("aria-label", copy.label);
    root.querySelector(".shortcutIcon").append(createOutlineIcon("keyboard"));
    clear.setAttribute("aria-label", getAccessibilityCopy(appObject.app_language).clearShortcut);
    render(null);
    refreshAction();
    storageService.subscribe(onStorage);
    window.addEventListener("focus", refresh, { signal });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshAction(); }, { signal });
    setBackButtonListener({root, context, signal, screenName:"moreScreen"});
    overlay = createOverlayController({
      overlay:root.querySelector("#shortcutsModal"), surface:root.querySelector(".shortcutsCaptureDialog"),
      trigger, signal, initialFocus:cancel, canDismiss:()=>!saving,
      onStateChange: ({state}) => { if (state === "closing" || state === "closed") { listening = false; pressedKeys = []; } },
    });
    trigger.addEventListener("click", () => {
      pressedKeys = [];
      error.hidden = true;
      listening = true;
      overlay.open({reason:"shortcut-capture"});
    }, { signal });
    cancel.addEventListener("click", () => overlay.close({reason:"cancel"}), { signal });
    clear.addEventListener("click", () => saveAction(null, clear), { signal });
    document.addEventListener("keydown", event => {
      if (!listening || saving || event.key === "Escape" || event.key === "Tab") return;
      // Enter/Space on dialog actions activate those native buttons, not capture.
      if ((event.key === "Enter" || event.key === " ") && [cancel, clear].includes(document.activeElement)) return;
      event.preventDefault();
      if (!pressedKeys.includes(event.key)) pressedKeys.push(event.key);
    }, { signal });
    document.addEventListener("keyup", () => {
      if (!listening || saving || !pressedKeys.length) return;
      const chord = pressedKeys;
      pressedKeys = [];
      saveAction(chord);
    }, { signal });
  }
  function unmount() {
    listening = false;
    pressedKeys = [];
    readRevision++;
    storageService.unsubscribe(onStorage);
    controller.abort();
  }
  return { element:root, mount, unmount };
}
