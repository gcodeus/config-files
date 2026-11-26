/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function installManagedOptionsRenderer(root) {
  root.UnTrapGroupOptionsDomain ??= {};
  if (root.UnTrapGroupOptionsDomain.managedOptionsRenderer) return;

  // Categories and search results can coexist, including concurrent renders.
  // Allocate across render calls, not separately for each outlet.
  let inputSequence = 0;
  function allocateInputId() {
    let id;
    do {
      id = `managed-option-${++inputSequence}`;
    } while (document.getElementById(id));
    return id;
  }

  // Product adapters own control styling and copy; state and relations stay here.
  const defaultPresentation = Object.freeze({
    categoryAttribute: "categoryId",
    groupBodyClass: "settingsGroupBody",
    rowClass: "optionWrapper",
    labelClass: "label",
    titleClass: "labelSpan",
    switchClass: "switchLabel switch",
    switchInputClass: "formCheckbox",
    switchTrackClass: "slider round",
    selectContainerClass: "selectContainer",
    selectClass: "selectSelect",
    selectAttributes: {},
    selectIconClass: "fa-solid fa-caret-down",
  });

  function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function assertCatalog(catalog) {
    if (
      !isObject(catalog) ||
      catalog.schemaVersion !== 1 ||
      !Array.isArray(catalog.categories) ||
      !Array.isArray(catalog.bindings) ||
      !Array.isArray(catalog.relations)
    ) throw new TypeError("managed_options_catalog_invalid");
  }

  function predicateMatches(predicate, value) {
    if (predicate?.operator === "truthy") return Boolean(value);
    if (predicate?.operator === "equals") return Object.is(value, predicate.value);
    return false;
  }

  function setControlValue(control, value) {
    if (control.type === "checkbox") control.checked = Boolean(value);
    else if (control.type === "color") {
      if (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)) {
        control.value = value;
      }
    } else if (value !== undefined && value !== null) {
      control.value = String(value);
    }
  }

  function controlValue(control, type) {
    if (type === "boolean") return control.checked;
    return control.value;
  }

  function controlElement(descriptor, inputId, presentation) {
    const type = descriptor.control.type;
    if (type === "boolean") {
      const switchLabel = document.createElement("label");
      switchLabel.className = `${presentation.switchClass} managedOptionsSwitch`;
      const input = document.createElement("input");
      input.className = presentation.switchInputClass;
      input.id = inputId;
      input.type = "checkbox";
      const slider = document.createElement("span");
      slider.className = presentation.switchTrackClass;
      switchLabel.append(input, slider);
      return { container: switchLabel, input };
    }
    if (type === "enum") {
      const container = document.createElement("span");
      container.className = `${presentation.selectContainerClass} managedOptionsSelect`;
      const input = document.createElement("select");
      input.className = presentation.selectClass;
      for (const [name, value] of Object.entries(presentation.selectAttributes)) {
        input.setAttribute(name, value);
      }
      input.id = inputId;
      for (const choice of descriptor.control.choices ?? []) {
        const option = document.createElement("option");
        option.value = choice.id;
        option.textContent = choice.label;
        input.appendChild(option);
      }
      container.append(input);
      if (presentation.selectIconClass) {
        const icon = document.createElement("i");
        icon.className = presentation.selectIconClass;
        icon.setAttribute("aria-hidden", "true");
        container.append(icon);
      }
      return { container, input };
    }
    const input = document.createElement("input");
    input.id = inputId;
    input.className = type === "color"
      ? "managedOptionsColor"
      : "managedOptionsScalar";
    input.type = type === "color" ? "color" : "text";
    return { container: input, input };
  }

  async function render({
    root: outlet,
    catalog,
    readBinding,
    writeControl,
    signal,
    presentation: productPresentation = {},
    getUpdateFailureMessage = () => "Unable to update this option.",
    onCategory = () => {},
    onError = () => {},
  }) {
    assertCatalog(catalog);
    if (!(outlet instanceof Element) || typeof readBinding !== "function" || typeof writeControl !== "function") {
      throw new TypeError("managed_options_renderer_config_invalid");
    }
    if (signal?.aborted) return null;
    const presentation = { ...defaultPresentation, ...productPresentation };

    const bindings = new Map(catalog.bindings.map((binding) => [binding.id, binding]));
    const values = new Map();
    const renderedByBinding = new Map();
    const liveRegion = document.createElement("p");
    liveRegion.className = "managedOptionsRuntimeStatus";
    liveRegion.setAttribute("role", "status");
    liveRegion.setAttribute("aria-live", "polite");

    const neededBindingIds = new Set();
    for (const category of catalog.categories) {
      for (const group of category.groups ?? []) {
        for (const descriptor of group.controls ?? []) {
          neededBindingIds.add(descriptor.bindingId);
        }
      }
    }
    for (const relation of catalog.relations) neededBindingIds.add(relation.sourceBindingId);

    await Promise.all([...neededBindingIds].map(async (bindingId) => {
      const binding = bindings.get(bindingId);
      if (!binding) return;
      const fallback =
        binding.defaultsByPlatform?.[catalog.platform] ??
        binding.defaultsByPlatform?.all ??
        false;
      try {
        const value = await readBinding(binding);
        values.set(bindingId, value ?? fallback);
      } catch (error) {
        values.set(bindingId, fallback);
        onError(error);
      }
    }));
    if (signal?.aborted) return null;

    function refreshRelations() {
      const targetState = new Map();
      for (const relation of catalog.relations) {
        if (!["visible_when", "enabled_when", "effective_when"].includes(relation.kind)) continue;
        const state = targetState.get(relation.targetBindingId) ?? {
          visible: true,
          enabled: true,
        };
        const matches = predicateMatches(
          relation.predicate,
          values.get(relation.sourceBindingId),
        );
        if (relation.kind === "visible_when") state.visible &&= matches;
        else state.enabled &&= matches;
        targetState.set(relation.targetBindingId, state);
      }
      for (const [bindingId, rendered] of renderedByBinding) {
        const state = targetState.get(bindingId) ?? { visible: true, enabled: true };
        for (const { wrapper, input } of rendered) {
          wrapper.hidden = !state.visible;
          input.disabled = !state.enabled || wrapper.dataset.runtimePending === "true";
          wrapper.toggleAttribute("aria-disabled", !state.enabled);
        }
      }
    }

    const fragment = document.createDocumentFragment();
    for (const category of catalog.categories) {
      const section = document.createElement("section");
      section.className = "collapsibleSection managedOptionsV3Category";
      section.setAttribute(presentation.categoryAttribute, category.id);
      section.dataset.optionsDomainRelease = catalog.releaseId;
      const heading = document.createElement("h2");
      heading.className = "managedOptionsCategoryTitle";
      heading.textContent = category.label;
      section.appendChild(heading);

      for (const group of category.groups ?? []) {
        const groupRoot = document.createElement("div");
        groupRoot.className = "settingsGroup managedOptionsV3Group";
        const groupTitle = document.createElement("div");
        groupTitle.className = "optionsGroupTitle";
        groupTitle.textContent = group.label;
        const groupBody = document.createElement("div");
        groupBody.className = `${presentation.groupBodyClass} managedOptionsGroupBody`;
        groupRoot.append(groupTitle, groupBody);

        for (const descriptor of group.controls ?? []) {
          const wrapper = document.createElement("div");
          wrapper.className = `${presentation.rowClass} managedOptionsV3Control`;
          wrapper.dataset.optionsDomainBinding = descriptor.bindingId;
          wrapper.style.setProperty("--managed-option-depth", String(descriptor.depth ?? 0));
          const label = document.createElement("label");
          label.className = `${presentation.labelClass} managedOptionsControlLabel`;
          const title = document.createElement("span");
          title.className = presentation.titleClass;
          title.textContent = descriptor.label;
          const inputId = allocateInputId();
          label.htmlFor = inputId;
          const renderedControl = controlElement(descriptor, inputId, presentation);
          setControlValue(renderedControl.input, values.get(descriptor.bindingId) ?? descriptor.defaultValue);
          label.append(title, renderedControl.container);
          wrapper.appendChild(label);
          groupBody.appendChild(wrapper);
          const rendered = renderedByBinding.get(descriptor.bindingId) ?? [];
          rendered.push({ wrapper, input: renderedControl.input });
          renderedByBinding.set(descriptor.bindingId, rendered);

          renderedControl.input.addEventListener("change", async () => {
            if (wrapper.dataset.runtimePending === "true") return;
            wrapper.dataset.runtimePending = "true";
            renderedControl.input.disabled = true;
            liveRegion.textContent = "";
            const nextValue = controlValue(renderedControl.input, descriptor.control.type);
            try {
              const result = await writeControl(descriptor, nextValue);
              const operations = Array.isArray(result?.operations)
                ? result.operations
                : [{ bindingId: descriptor.bindingId, value: nextValue }];
              for (const operation of operations) {
                values.set(operation.bindingId, operation.value);
              }
              values.set(descriptor.bindingId, nextValue);
            } catch (error) {
              const previous = values.get(descriptor.bindingId) ?? descriptor.defaultValue;
              setControlValue(renderedControl.input, previous);
              liveRegion.textContent = getUpdateFailureMessage();
              onError(error);
            } finally {
              delete wrapper.dataset.runtimePending;
              refreshRelations();
            }
          }, { signal });
        }
        section.appendChild(groupRoot);
      }
      onCategory(section, category);
      fragment.appendChild(section);
    }
    fragment.appendChild(liveRegion);
    outlet.appendChild(fragment);
    refreshRelations();
    return Object.freeze({
      catalog,
      refreshRelations,
      values,
    });
  }

  root.UnTrapGroupOptionsDomain.managedOptionsRenderer = Object.freeze({
    render,
  });
})(globalThis);
