/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst } from "../../../shared/constants/storageKeys.js";
import { createUiActionHandler } from "../../application/uiAction.js";
import { appObject } from "../../scripts/appVars.js";
import { environmentService } from "../../services/environmentService.js";
import { storageService } from "../../services/storageService.js";
import { getEnvironmentsCopy } from "../environments/environmentsCopy.js";

function activeEnvironment(state) {
  return state.environments.find(
    (environment) => environment.id === state.activeEnvironmentId,
  ) ?? state.environments[0];
}

function createEnvironmentRow(environment, state, onSelect) {
  const selected = environment.id === state.activeEnvironmentId;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "ut-list-row ut-menu-option environmentPopoverRow";
  button.setAttribute("role", "menuitemradio");
  button.setAttribute("aria-checked", String(selected));
  button.dataset.environmentId = environment.id;

  const leading = document.createElement("span");
  leading.className = "environmentPopoverRowLeading";
  const name = document.createElement("span");
  name.className = "environmentPopoverRowName";
  name.textContent = environment.name;
  leading.append(name);

  const check = document.createElement("i");
  check.className = "fa-solid fa-check environmentPopoverRowCheck";
  check.setAttribute("aria-hidden", "true");
  check.toggleAttribute("hidden", !selected);
  button.append(leading, check);
  button.addEventListener("click", () => onSelect(environment));
  return button;
}

export async function mountEnvironmentSwitcher({ root, signal, navigate }) {
  const copy = getEnvironmentsCopy(appObject.app_language);
  const control = root.querySelector(".environmentControl");
  const trigger = control?.querySelector(".environmentButton");
  const popover = control?.querySelector(".environmentPopover");
  const list = popover?.querySelector(".environmentPopoverList");
  if (!control || !trigger || !popover || !list) {
    throw new Error("Preset switcher skeleton is missing");
  }

  trigger.querySelector(".environmentButtonLabel").textContent = copy.preset;
  popover.querySelector(".environmentPopoverHeader").textContent =
    copy.managePresets;
  popover.querySelector(".environmentManageButton span").textContent =
    copy.managePresets;

  let state = await environmentService.getState();
  let pending = false;

  function close({ restoreFocus = false } = {}) {
    popover.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }

  function renderTrigger() {
    const environment = activeEnvironment(state);
    if (!environment) return;
    trigger.querySelector(".environmentButtonName").textContent =
      environment.name;
    trigger.title = environment.name;
    trigger.setAttribute(
      "aria-label",
      `${copy.preset}: ${environment.name}`,
    );
  }

  async function select(environment) {
    if (pending || environment.id === state.activeEnvironmentId) {
      close({ restoreFocus: true });
      return;
    }
    pending = true;
    control.setAttribute("aria-busy", "true");
    try {
      state = await environmentService.switchEnvironment(environment.id);
      close();
      navigate("mainScreen");
    } finally {
      pending = false;
      control.removeAttribute("aria-busy");
    }
  }

  function renderList() {
    list.replaceChildren(
      ...state.environments.map((environment) =>
        createEnvironmentRow(
          environment,
          state,
          createUiActionHandler(select, {
            label: "Unable to switch the UnTrap Preset",
          }),
        ),
      ),
    );
  }

  function open({ focusSelection = false } = {}) {
    if (pending) return;
    renderList();
    popover.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    if (!focusSelection) return;
    requestAnimationFrame(() =>
      list.querySelector('[aria-checked="true"]')?.focus({
        preventScroll: true,
      }),
    );
  }

  renderTrigger();
  trigger.addEventListener("click", (event) => {
    if (popover.hidden) open({ focusSelection: event.detail === 0 });
    else close({ restoreFocus: true });
  }, { signal });
  trigger.addEventListener("keydown", (event) => {
    if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
    event.preventDefault();
    open({ focusSelection: true });
  }, { signal });

  popover.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close({ restoreFocus: true });
      return;
    }
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const items = [...popover.querySelectorAll('[role="menuitemradio"], [role="menuitem"]')];
      const current = items.indexOf(document.activeElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1
        : (current + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    }
  }, { signal });
  document.addEventListener("pointerdown", (event) => {
    if (!control.contains(event.target)) close();
  }, { signal });

  popover.querySelector(".environmentManageButton").addEventListener(
    "click",
    () => navigate("environmentsScreen"),
    { signal },
  );

  const onStorageChange = (changes, areaName) => {
    if (areaName !== "local" || !changes[getConst.environmentState]) return;
    const nextState = changes[getConst.environmentState].newValue;
    if (!nextState || !Array.isArray(nextState.environments)) return;
    state = nextState;
    renderTrigger();
    if (!popover.hidden) renderList();
  };
  storageService.subscribe(onStorageChange);
  signal.addEventListener(
    "abort",
    () => storageService.unsubscribe(onStorageChange),
    { once: true },
  );
}
