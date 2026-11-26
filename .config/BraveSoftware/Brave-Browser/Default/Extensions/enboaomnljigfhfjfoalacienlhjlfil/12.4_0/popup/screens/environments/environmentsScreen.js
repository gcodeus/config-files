/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createButton, configureButton, runButtonAction } from "../../../shared/ui/button.js";
import { createOutlineIcon } from "../../../shared/ui/outlineIcons.js";
import { createUiActionHandler } from "../../application/uiAction.js";
import {
  createDialogController,
  createDialogShell,
} from "../../../shared/ui/dialog.js";
import { environmentService } from "../../services/environmentService.js";
import { plusAccessService } from "../../services/plusAccessService.js";
import { appObject } from "../../scripts/appVars.js";
import { getEnvironmentsCopy } from "./environmentsCopy.js";

function localizedCopy() {
  return getEnvironmentsCopy(appObject.app_language);
}

function screenTitle(mode, copy) {
  if (mode === "create") return copy.newPreset;
  if (mode === "edit") return copy.editPreset;
  return copy.managePresets;
}

function createHeader(root, navigate, title, backRoute, copy) {
  const header = document.createElement("header");
  header.className = "environmentsHeader";
  header.innerHTML = /* html */ `
    <button type="button" class="ut-icon-button environmentsBack" data-variant="surface" data-purpose="back" aria-label="">
      <i class="fa-solid fa-chevron-left" aria-hidden="true"></i>
    </button>
    <div>
      <h1></h1>
    </div>
  `;
  header.querySelector("h1").textContent = title;
  header.querySelector(".environmentsBack").setAttribute("aria-label", copy.back);
  header.querySelector(".environmentsBack").addEventListener("click", () =>
    navigate(backRoute),
  );
  root.appendChild(header);
}

function createNameField(copy, value = "") {
  const label = document.createElement("label");
  label.className = "ut-form-section ut-stack-md";
  label.innerHTML = /* html */ `
    <span class="ut-section-header">
      <span class="ut-section-title-group">
        <span class="ut-section-title-inner">
          <span class="ut-section-title ut-section-title--strong"></span>
        </span>
      </span>
    </span>
    <input
      type="text"
      name="environmentName"
      class="ut-text-input ut-form-control ut-form-state" data-appearance="settings"
      maxlength="60"
      autocomplete="off"
      required
      placeholder=""
    />
  `;
  label.querySelector(".ut-section-title").textContent = copy.name;
  const input = label.querySelector("input");
  input.placeholder = copy.nameExample;
  input.value = value;
  return label;
}

function createStartingConfiguration(state, copy) {
  const section = document.createElement("section");
  section.className = "ut-form-section radioGroup ut-stack-md";
  section.innerHTML = /* html */ `
    <div class="ut-section-header">
      <div class="ut-section-title-group">
        <div class="ut-section-title-inner">
          <p class="ut-section-title ut-section-title--strong"></p>
        </div>
      </div>
    </div>
  `;
  const fieldset = document.createElement("fieldset");
  fieldset.className = "ut-radio-group ut-form-control";
  fieldset.dataset.appearance = "settings";
  section.querySelector(".ut-section-title").textContent = copy.startFrom;
  fieldset.innerHTML = '<legend class="sr-only"></legend>';
  fieldset.querySelector("legend").textContent = copy.startFrom;
  const options = document.createElement("div");

  const sources = [
    {
      id: "",
      name: copy.empty,
    },
    ...state.environments.map((environment) => ({
      id: environment.id,
      name: environment.name,
    })),
  ];
  sources.forEach((source, index) => {
    const label = document.createElement("label");
    label.className = "ut-radio-row ut-form-state";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "environmentSource";
    input.value = source.id;
    input.checked = index === 0;
    const dot = document.createElement("span");
    dot.className = "ut-radio-row__indicator";
    dot.setAttribute("aria-hidden", "true");
    const content = document.createElement("div");
    content.className = "ut-stack-xs";
    const text = document.createElement("span");
    text.className = "ut-radio-row__label";
    text.textContent = source.name;
    content.appendChild(text);
    label.append(input, dot, content);
    options.appendChild(label);
  });
  fieldset.appendChild(options);
  section.appendChild(fieldset);
  return section;
}

function readForm(form) {
  return {
    name: form.elements.environmentName.value.trim(),
  };
}

function countActiveOptions(settings) {
  return Object.values(settings ?? {}).filter((value) => value === true).length;
}

function formatActiveOptionsCount(count, copy) {
  return count === 1
    ? copy.activeOptionOne
    : copy.activeOptionsMany.replace("{count}", count);
}

function renderCreate(root, state, navigate, signal) {
  const copy = localizedCopy();
  const form = document.createElement("form");
  form.className = "environmentForm environmentCreateForm";
  form.append(
    createNameField(copy),
    createStartingConfiguration(state, copy),
  );
  const actions = document.createElement("div");
  actions.className = "ut-screen__actions ut-sticky-actions";
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.className = "ut-button environmentPrimaryAction";
  submit.textContent = copy.createPreset;
  configureButton(submit, {variant: "primary", size: "large", fullWidth: true});
  actions.appendChild(submit);
  form.appendChild(actions);
  root.appendChild(form);
  form.querySelector('[name="environmentName"]').focus();

  form.addEventListener(
    "submit",
    createUiActionHandler(async (event) => {
      event.preventDefault();
      if (submit.disabled || !form.reportValidity()) return;
      const input = readForm(form);
      await runButtonAction(submit, async () => {
        await environmentService.createEnvironment({
          ...input,
          sourceEnvironmentId:
            form.elements.environmentSource.value || null,
        });
        navigate("mainScreen");
      });
    }, { label: copy.createError }),
    { signal },
  );
}

function renderEdit(root, state, environment, navigate, signal) {
  const copy = localizedCopy();
  const section = document.createElement("section");
  section.className = "environmentEditor";
  const form = document.createElement("form");
  form.className = "environmentForm";
  form.append(
    createNameField(copy, environment.name),
  );
  const actions = document.createElement("div");
  actions.className =
    "ut-screen__actions ut-sticky-actions environmentEditorActions";
  const save = document.createElement("button");
  save.type = "submit";
  save.className = "ut-button environmentPrimaryAction";
  save.textContent = copy.saveChanges;
  configureButton(save, {variant: "primary", size: "large", fullWidth: true});
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "ut-button environmentDeleteButton";
  remove.textContent = copy.deletePreset;
  configureButton(remove, {variant: "text", size: "default", fullWidth: false});
  remove.disabled = state.environments.length <= 1;
  actions.append(save, remove);
  form.appendChild(actions);
  section.appendChild(form);
  const confirmation = createDialogShell({
    id: "environmentDeleteDialog",
    role: "alertdialog",
    overlayClass: "environmentDeleteOverlay",
    surfaceClass: "environmentDeleteDialog",
    closeLabel: copy.cancel,
  });
  const icon = document.createElement("div");
  icon.className = "ut-dialog__alert-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.append(createOutlineIcon("trash", root.ownerDocument));
  const alertHeading = document.createElement("div");
  alertHeading.className = "ut-dialog__alert-heading";
  alertHeading.append(icon, confirmation.heading);
  confirmation.header.insertBefore(alertHeading, confirmation.closeButton);
  confirmation.title.textContent = copy.deleteQuestion;
  confirmation.description.textContent =
    copy.deleteDescription.replace("{name}", environment.name);
  confirmation.body.remove();
  confirmation.footer.classList.add("ut-dialog__actions", "ut-button-group");
  const cancelDelete = document.createElement("button");
  cancelDelete.type = "button";
  cancelDelete.className = "ut-button environmentDeleteCancel";
  cancelDelete.textContent = copy.cancel;
  configureButton(cancelDelete, {variant: "secondary", size: "default", fullWidth: false});
  const confirmDelete = document.createElement("button");
  confirmDelete.type = "button";
  confirmDelete.className = "ut-button environmentDeleteConfirm";
  confirmDelete.textContent = copy.delete;
  configureButton(confirmDelete, {variant: "destructive", size: "default", fullWidth: false});
  confirmation.footer.append(cancelDelete, confirmDelete);
  root.append(section, confirmation.overlay);

  const confirmationController = createDialogController({
    overlay: confirmation.overlay,
    surface: confirmation.surface,
    trigger: remove,
    signal,
    initialFocus: confirmDelete,
  });

  function closeConfirmation() {
    confirmationController.close({ reason: "cancel" });
  }

  function openConfirmation() {
    confirmationController.open({ reason: "delete-preset" });
  }

  form.addEventListener(
    "submit",
    createUiActionHandler(async (event) => {
      event.preventDefault();
      if (save.disabled || !form.reportValidity()) return;
      await runButtonAction(save, async () => {
        await environmentService.updateEnvironmentMetadata({
          id: environment.id,
          ...readForm(form),
        });
        navigate("environmentsScreen");
      });
    }, { label: copy.updateError }),
    { signal },
  );
  remove.addEventListener(
    "click",
    openConfirmation,
    { signal },
  );
  cancelDelete.addEventListener("click", closeConfirmation, { signal });
  confirmDelete.addEventListener(
    "click",
    createUiActionHandler(async () => {
      await runButtonAction(confirmDelete, async () => {
        await environmentService.deleteEnvironment(environment.id);
        navigate("environmentsScreen");
      });
    }, { label: copy.deleteError }),
    { signal },
  );
}

function renderList(root, state, navigate, signal) {
  const copy = localizedCopy();
  const list = document.createElement("div");
  list.className = "environmentManagementList";
  for (const environment of state.environments) {
    const active = environment.id === state.activeEnvironmentId;
    const activeOptionsCount = countActiveOptions(environment.settings);
    const row = document.createElement("article");
    row.className =
      "environmentManagementRow ut-panel";
    row.dataset.state = active ? "active" : "inactive";
    row.innerHTML = /* html */ `
      <span class="environmentManagementInfo">
        <span class="environmentManagementName"></span>
        <span class="environmentManagementMeta">
          ${active ? '<span class="environmentManagementStatus"></span>' : ""}
          <span class="environmentManagementOptionCount"></span>
        </span>
      </span>
      <button type="button" class="ut-button environmentEditButton" data-variant="secondary"></button>
    `;
    row.querySelector(".environmentManagementName").textContent =
      environment.name;
    const status = row.querySelector(".environmentManagementStatus");
    if (status) status.textContent = copy.active;
    row.querySelector(".environmentManagementOptionCount").textContent =
      formatActiveOptionsCount(activeOptionsCount, copy);
    row.querySelector(".environmentEditButton").textContent = copy.edit;
    configureButton(row.querySelector(".environmentEditButton"), {variant: "text"});
    row.querySelector(".environmentEditButton").addEventListener(
      "click",
      () =>
        navigate("environmentsScreen", {
          mode: "edit",
          environmentId: environment.id,
        }),
      { signal },
    );
    list.appendChild(row);
  }
  const addIcon = document.createElement("i");
  addIcon.className = "fa-solid fa-plus";
  const create = createButton({label: copy.newPreset, variant: "secondary", leadingIcon: addIcon});
  create.classList.add("environmentCreateButton");
  create.addEventListener(
    "click",
    createUiActionHandler(() => runButtonAction(create, async () => {
      if (
        await plusAccessService.requestIntent(
          plusAccessService.intents.createPreset,
        )
      ) {
        navigate("environmentsScreen", { mode: "create" });
      }
    }), { label: copy.plusError }),
    { signal },
  );
  const actions = document.createElement("div");
  actions.className = "environmentCreateActions";
  actions.appendChild(create);
  root.append(actions, list);
}

export function createEnvironmentsScreen({ navigate, props }) {
  const root = document.createElement("div");
  root.className = "ut-screen";
  root.id = "environmentsScreen";
  const controller = new AbortController();
  const { signal } = controller;

  async function mount() {
    const copy = localizedCopy();
    createHeader(
      root,
      navigate,
      screenTitle(props.mode, copy),
      props.mode === "edit" ? "environmentsScreen" : "mainScreen",
      copy,
    );
    const content = document.createElement("div");
    content.className = "environmentsContent ut-screen-shell__content";
    root.appendChild(content);
    const state = await environmentService.getState();
    if (signal.aborted) return;
    if (props.mode === "create") {
      renderCreate(content, state, navigate, signal);
      return;
    }
    if (props.mode === "edit") {
      const environment = state.environments.find(
        (candidate) => candidate.id === props.environmentId,
      );
      if (environment) {
        renderEdit(content, state, environment, navigate, signal);
        return;
      }
    }
    renderList(content, state, navigate, signal);
  }

  return {
    element: root,
    mount,
    unmount() {
      controller.abort();
    },
  };
}
