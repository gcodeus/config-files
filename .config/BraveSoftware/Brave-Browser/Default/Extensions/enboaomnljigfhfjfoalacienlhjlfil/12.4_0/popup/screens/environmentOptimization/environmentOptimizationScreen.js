/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createButton, configureButton, runButtonAction } from "../../../shared/ui/button.js";
import {
  ENVIRONMENT_OPEN_MODES,
  findEnvironmentScheduleConflict,
  getEnvironmentScheduleValidationError,
  normalizeEnvironmentScheduleRule,
} from "../../../shared/environments/environmentOptimizationModel.js";
import { createUiActionHandler } from "../../application/uiAction.js";
import { appObject } from "../../scripts/appVars.js";
import { environmentOptimizationService } from "../../services/environmentOptimizationService.js";
import {
  isPlusRequiredError,
  plusAccessService,
} from "../../services/plusAccessService.js";
import { getEnvironmentOptimizationCopy } from "./environmentOptimizationCopy.js";

const DAYS = Object.freeze([
  { value: 1, date: new Date(Date.UTC(2001, 0, 1)) },
  { value: 2, date: new Date(Date.UTC(2001, 0, 2)) },
  { value: 3, date: new Date(Date.UTC(2001, 0, 3)) },
  { value: 4, date: new Date(Date.UTC(2001, 0, 4)) },
  { value: 5, date: new Date(Date.UTC(2001, 0, 5)) },
  { value: 6, date: new Date(Date.UTC(2001, 0, 6)) },
  { value: 0, date: new Date(Date.UTC(2001, 0, 7)) },
]);
const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function localizedCopy() {
  return getEnvironmentOptimizationCopy(appObject.app_language);
}

function weekdayName(day, width = "short") {
  return new Intl.DateTimeFormat(appObject.app_language, {
    weekday: width,
    timeZone: "UTC",
  }).format(day.date);
}

function createHeader({ title, onBack, backLabel }) {
  const header = document.createElement("header");
  header.className = "ut-screen__header";
  header.innerHTML = /* html */ `
    <div class="ut-screen__navigation">
      <button type="button" class="ut-icon-button backButton" data-variant="surface" data-purpose="back" aria-label="">
        <i class="fa-solid fa-chevron-left" aria-hidden="true"></i>
      </button>
      <h2 class="ut-screen-title"></h2>
    </div>
  `;
  header.querySelector(".ut-screen-title").textContent = title;
  const backButton = header.querySelector(".backButton");
  backButton.setAttribute("aria-label", backLabel);
  backButton.addEventListener("click", onBack);
  return header;
}

function createSectionHeader(title, subtitle = "") {
  const header = document.createElement("div");
  header.className = "ut-section-header";
  header.innerHTML = /* html */ `
    <div class="ut-section-title-group">
      <div class="ut-section-title-inner">
        <p class="ut-section-title" data-emphasis="strong"></p>
      </div>
    </div>
  `;
  header.querySelector(".ut-section-title").textContent = title;
  if (subtitle) {
    const description = document.createElement("p");
    description.className = "ut-section-description";
    description.textContent = subtitle;
    header.querySelector(".ut-section-title-group").appendChild(description);
  }
  return header;
}

function environmentById(state, id) {
  return state.environmentState.environments.find(
    (environment) => environment.id === id,
  );
}

function appendEnvironmentOptions(select, state, selectedId) {
  select.replaceChildren();
  for (const environment of state.environmentState.environments) {
    const option = document.createElement("option");
    option.value = environment.id;
    option.textContent = environment.name;
    option.selected = environment.id === selectedId;
    select.appendChild(option);
  }
}

function createEnvironmentSelect(state, selectedId, copy, { name = "" } = {}) {
  const wrapper = document.createElement("div");
  wrapper.className =
    "ut-form-surface ut-settings-list ut-settings-list--control ut-form-surface--flush";
  wrapper.innerHTML = /* html */ `
    <div class="ut-menu-list__wrapper">
      <label class="ut-menu-list__item ut-interactive">
        <div class="ut-row__leading"><span></span></div>
        <div class="ut-row__trailing">
          <span class="ut-select-wrap">
            <select class="ut-select" data-variant="compact" aria-label=""></select>
          </span>
        </div>
      </label>
    </div>
  `;
  const select = wrapper.querySelector("select");
  wrapper.querySelector(".ut-row__leading span").textContent = copy.preset;
  select.setAttribute("aria-label", copy.preset);
  if (name) select.name = name;
  appendEnvironmentOptions(select, state, selectedId);
  return { wrapper, select };
}

function createTimeSelect({ name, value, label }) {
  const select = document.createElement("select");
  select.className = "ut-select timeSelectField";
  select.dataset.variant = "compact";
  select.name = name;
  select.setAttribute("aria-label", label);
  const values = [];
  for (let minutes = 0; minutes < 24 * 60; minutes += 10) {
    const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
    const minutePart = String(minutes % 60).padStart(2, "0");
    values.push(`${hours}:${minutePart}`);
  }
  if (TIME_PATTERN.test(value) && !values.includes(value)) {
    values.push(value);
    values.sort();
  }
  for (const time of values) {
    const option = document.createElement("option");
    option.value = time;
    option.textContent = time;
    select.appendChild(option);
  }
  select.value = value;
  return select;
}

function createTimeItem({ label, name, value }) {
  const item = document.createElement("label");
  item.className = "intervalItem ut-time-range-field ut-interactive";
  const leading = document.createElement("span");
  leading.className = "ut-row__leading";
  const labelText = document.createElement("span");
  labelText.textContent = label;
  leading.appendChild(labelText);
  const trailing = document.createElement("span");
  trailing.className = "ut-row__trailing";
  const selectWrap = document.createElement("span");
  selectWrap.className = "ut-select-wrap";
  selectWrap.appendChild(createTimeSelect({ name, value, label }));
  trailing.appendChild(selectWrap);
  item.append(leading, trailing);
  return item;
}

function createToggle(name, label, checked) {
  const row = document.createElement("label");
  row.className =
    "ut-control-label ut-form-surface ut-settings-list ut-settings-list--control ut-form-surface--flush ut-interactive";
  row.innerHTML = /* html */ `
    <div class="ut-form-row">
      <div class="ut-option-row">
        <div class="ut-switch-row">
          <span class="ut-option-row__label"></span>
          <span class="ut-switch">
            <input class="ut-switch__input" type="checkbox" />
            <span class="ut-switch__track"></span>
          </span>
        </div>
      </div>
    </div>
  `;
  row.querySelector(".ut-option-row__label").textContent = label;
  const input = row.querySelector("input");
  input.name = name;
  input.checked = checked;
  return row;
}

function formatDays(days) {
  const values = new Set(days);
  return DAYS.filter((day) => values.has(day.value))
    .map((day) => weekdayName(day))
    .join(", ");
}

function formatSchedule(rule, copy) {
  const time = rule.allDay
    ? copy.allDay
    : `${rule.startTime}–${rule.endTime}`;
  return `${formatDays(rule.days)} · ${time}`;
}

function renderOpenBehavior(container, state, signal) {
  const copy = localizedCopy();
  const section = document.createElement("section");
  section.className = "ut-form-section environmentOptimizationSection";
  section.appendChild(createSectionHeader(
    copy.whenStarts,
    copy.whenStartsSubtitle,
  ));

  const fieldset = document.createElement("fieldset");
  fieldset.className = "ut-radio-group ut-form-control";
  fieldset.dataset.appearance = "settings";
  fieldset.innerHTML = /* html */ `
    <legend class="environmentOptimizationVisuallyHidden"></legend>
    <label class="ut-radio-row ut-form-state">
      <input type="radio" name="environmentOpenMode" value="keep" />
      <span class="ut-radio-row__indicator" aria-hidden="true"></span>
      <div class="ut-stack-xs">
        <p class="ut-radio-row__label" data-open-copy="keep"></p>
      </div>
    </label>
    <label class="ut-radio-row ut-form-state">
      <input type="radio" name="environmentOpenMode" value="ask" />
      <span class="ut-radio-row__indicator" aria-hidden="true"></span>
      <div class="ut-stack-xs">
        <p class="ut-radio-row__label" data-open-copy="ask"></p>
      </div>
    </label>
    <label class="ut-radio-row ut-form-state">
      <input type="radio" name="environmentOpenMode" value="environment" />
      <span class="ut-radio-row__indicator" aria-hidden="true"></span>
      <div class="ut-stack-xs">
        <p class="ut-radio-row__label" data-open-copy="startWith"></p>
      </div>
    </label>
  `;
  const selectedMode = state.settings.onYouTubeOpen.mode;
  const targetId =
    state.settings.onYouTubeOpen.environmentId ??
    state.environmentState.activeEnvironmentId ??
    state.environmentState.environments[0]?.id;
  fieldset.querySelector("legend").textContent = copy.whenStarts;
  fieldset.querySelectorAll("[data-open-copy]").forEach((element) => {
    element.textContent = copy[element.dataset.openCopy];
  });
  const environmentSelect = createEnvironmentSelect(state, targetId, copy);
  environmentSelect.wrapper.classList.add("environmentOpenSelector");
  fieldset.appendChild(environmentSelect.wrapper);
  const error = document.createElement("p");
  error.className = "ut-field__error environmentOptimizationInlineError";
  error.setAttribute("role", "alert");
  error.hidden = true;
  section.append(fieldset, error);

  const radios = [...fieldset.querySelectorAll('[name="environmentOpenMode"]')];
  radios.forEach((radio) => {
    radio.checked = radio.value === selectedMode;
  });

  function syncUseVisibility(mode) {
    environmentSelect.wrapper.hidden =
      mode !== ENVIRONMENT_OPEN_MODES.environment;
  }
  syncUseVisibility(selectedMode);

  async function save(mode, environmentId = null) {
    section.setAttribute("aria-busy", "true");
    error.hidden = true;
    try {
      const nextState = await environmentOptimizationService.setOpenBehavior({
        mode,
        environmentId,
      });
      state.settings = nextState.settings;
    } catch (_saveError) {
      if (isPlusRequiredError(_saveError)) return;
      error.textContent = copy.updateError;
      error.hidden = false;
    } finally {
      if (!signal.aborted) section.removeAttribute("aria-busy");
    }
  }

  radios.forEach((radio) => {
    radio.addEventListener(
      "change",
      createUiActionHandler(async () => {
        if (!radio.checked) return;
        syncUseVisibility(radio.value);
        await save(
          radio.value,
          radio.value === ENVIRONMENT_OPEN_MODES.environment
            ? environmentSelect.select.value
            : null,
        );
      }, { label: copy.updateError }),
      { signal },
    );
  });
  environmentSelect.select.addEventListener(
    "change",
    createUiActionHandler(async () => {
      const radio = fieldset.querySelector('[value="environment"]');
      radio.checked = true;
      syncUseVisibility(ENVIRONMENT_OPEN_MODES.environment);
      await save(
        ENVIRONMENT_OPEN_MODES.environment,
        environmentSelect.select.value,
      );
    }, { label: copy.updateError }),
    { signal },
  );
  container.appendChild(section);
}

function renderScheduleList(container, state, navigate, signal) {
  const copy = localizedCopy();
  const section = document.createElement("section");
  section.className = "ut-form-section";
  section.appendChild(createSectionHeader(
    copy.schedule,
    copy.scheduleSubtitle,
  ));
  const list = document.createElement("div");
  list.className = "ut-menu-list ut-settings-list environmentScheduleList";
  list.hidden = state.settings.scheduleRules.length === 0;

  for (const rule of state.settings.scheduleRules) {
    const environment = environmentById(state, rule.environmentId);
    if (!environment) continue;
    const row = document.createElement("article");
    row.className =
      "ut-menu-list__item environmentScheduleRow";
    row.innerHTML = /* html */ `
      <div class="ut-row__leading">
        <span class="environmentScheduleInfo ut-stack-xs">
          <span class="environmentScheduleName"></span>
          <span class="environmentScheduleSummary ut-section-description"></span>
        </span>
      </div>
      <span class="environmentScheduleActions">
        <button type="button" class="ut-icon-button environmentScheduleMenuButton" data-size="sm" aria-label="" aria-expanded="false">
          <i class="fa-solid fa-ellipsis" aria-hidden="true"></i>
        </button>
        <span class="environmentScheduleMenu" hidden>
          <button type="button" class="ut-button ut-menu-option" data-size="sm" data-variant="ghost" data-action="edit"></button>
          <button type="button" class="ut-button ut-menu-option" data-size="sm" data-variant="ghost" data-tone="danger" data-action="delete"></button>
        </span>
      </span>
    `;
    row.querySelector(".environmentScheduleName").textContent = environment.name;
    row.querySelector(".environmentScheduleSummary").textContent =
      formatSchedule(rule, copy);
    const menuButton = row.querySelector(".environmentScheduleMenuButton");
    const menu = row.querySelector(".environmentScheduleMenu");
    menuButton.setAttribute("aria-label", copy.schedule);
    menu.querySelector('[data-action="edit"]').textContent = copy.edit;
    menu.querySelector('[data-action="delete"]').textContent = copy.delete;
    const setMenuOpen = (open, restoreFocus = false) => {
      menu.hidden = !open;
      menuButton.setAttribute("aria-expanded", String(open));
      if (restoreFocus) menuButton.focus();
    };
    menuButton.addEventListener("click", () => {
      setMenuOpen(menu.hidden);
    }, { signal });
    const actions = row.querySelector(".environmentScheduleActions");
    actions.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !menu.hidden) {
        event.preventDefault();
        event.stopPropagation();
        setMenuOpen(false, true);
      } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
        event.preventDefault();
        setMenuOpen(true);
        const buttons = [...menu.querySelectorAll("button:not(:disabled)")];
        const index = buttons.indexOf(document.activeElement);
        const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1
          : event.key === "ArrowDown" ? (index + 1) % buttons.length
          : (index < 0 ? buttons.length - 1 : (index - 1 + buttons.length) % buttons.length);
        buttons[next]?.focus();
      }
    }, { signal });
    actions.addEventListener("focusout", (event) => {
      if (!actions.contains(event.relatedTarget)) setMenuOpen(false);
    }, { signal });
    document.addEventListener("click", (event) => {
      if (!actions.contains(event.target)) setMenuOpen(false);
    }, { signal });
    menu.querySelector('[data-action="edit"]').addEventListener("click", () =>
      navigate("environmentOptimizationScreen", {
        mode: "edit",
        ruleId: rule.id,
      }), { signal });
    menu.querySelector('[data-action="delete"]').addEventListener(
      "click",
      createUiActionHandler(async () => {
        menu.querySelectorAll("button").forEach((button) => {
          button.disabled = true;
        });
        try {
          await environmentOptimizationService.deleteSchedule(rule.id);
          navigate("environmentOptimizationScreen");
        } catch (_error) {
          menu.querySelectorAll("button").forEach((button) => {
            button.disabled = false;
          });
        }
      }, { label: copy.deleteError }),
      { signal },
    );
    list.appendChild(row);
  }

  const addIcon = document.createElement("i");
  addIcon.className = "fa-solid fa-plus";
  const add = createButton({label: copy.addSchedule, variant: "secondary", leadingIcon: addIcon});
  add.classList.add("environmentScheduleAdd");
  add.addEventListener(
    "click",
    createUiActionHandler(() => runButtonAction(add, async () => {
      if (
        await plusAccessService.requestIntent(
          plusAccessService.intents.addPresetOptimizationSchedule,
        )
      ) {
        navigate("environmentOptimizationScreen", { mode: "create" });
      }
    }), { label: copy.plusError }),
    { signal },
  );
  const addActions = document.createElement("div");
  addActions.className = "environmentScheduleAddActions";
  addActions.dataset.empty = String(list.childElementCount === 0);
  addActions.append(add);
  if (list.childElementCount === 0) section.append(list, addActions);
  else section.append(addActions, list);
  container.appendChild(section);
}

function errorMessage(code, copy) {
  return {
    environment_schedule_environment_required: copy.choosePresetError,
    environment_schedule_environment_missing: copy.missingPresetError,
    environment_schedule_days_required: copy.chooseDayError,
    environment_schedule_time_invalid: copy.invalidTimeError,
    environment_schedule_time_range_empty: copy.sameTimeError,
    environment_schedule_conflict: copy.overlapError,
  }[code] ?? copy.saveError;
}

function renderScheduleForm(root, state, rule, navigate, signal) {
  const copy = localizedCopy();
  const editing = Boolean(rule);
  root.appendChild(createHeader({
    title: editing ? `${copy.edit} ${copy.schedule}` : copy.addSchedule,
    onBack: () => navigate("environmentOptimizationScreen"),
    backLabel: copy.back,
  }));
  const form = document.createElement("form");
  form.className = "ut-stack-lg environmentScheduleForm";
  form.noValidate = true;

  const selectedEnvironmentId =
    rule?.environmentId ?? state.environmentState.activeEnvironmentId;
  const environmentSelect = createEnvironmentSelect(
    state,
    selectedEnvironmentId,
    copy,
    { name: "environmentId" },
  );
  form.appendChild(environmentSelect.wrapper);

  const selectedDays = new Set(rule?.days ?? [1, 2, 3, 4, 5]);
  const daysSection = document.createElement("section");
  daysSection.className = "scheduleGroupDays";
  const daysTitle = document.createElement("p");
  daysTitle.className = "ut-section-title";
  daysTitle.dataset.emphasis = "strong";
  daysTitle.textContent = copy.days;
  const daysPicker = document.createElement("div");
  daysPicker.className = "scheduleDaysWrapper ut-segmented-control";
  for (const day of DAYS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "scheduleDay ut-segmented-control__option";
    button.dataset.appearance = "schedule";
    button.dataset.day = String(day.value);
    button.textContent = weekdayName(day);
    button.setAttribute("aria-label", weekdayName(day, "long"));
    button.setAttribute("aria-pressed", String(selectedDays.has(day.value)));
    button.addEventListener("click", () => {
      if (button.disabled || button.getAttribute("aria-disabled") === "true") return;
      if (selectedDays.has(day.value)) selectedDays.delete(day.value);
      else selectedDays.add(day.value);
      const selected = selectedDays.has(day.value);
      button.setAttribute("aria-pressed", String(selected));
    }, { signal });
    daysPicker.appendChild(button);
  }
  daysSection.append(daysTitle, daysPicker);
  form.appendChild(daysSection);

  const timeSection = document.createElement("section");
  timeSection.className = "ut-form-section";
  timeSection.appendChild(createSectionHeader(copy.time));
  const timeRange = document.createElement("div");
  timeRange.className = "intervalRow singleRange environmentScheduleTimeRange";
  timeRange.append(
    createTimeItem({
      label: copy.from,
      name: "startTime",
      value: rule?.startTime ?? "09:00",
    }),
    createTimeItem({
      label: copy.until,
      name: "endTime",
      value: rule?.endTime ?? "17:00",
    }),
  );
  timeSection.append(
    createToggle("allDay", copy.allDay, rule?.allDay === true),
    timeRange,
  );
  form.appendChild(timeSection);

  const boundarySection = document.createElement("section");
  boundarySection.className = "ut-form-section";
  boundarySection.append(
    createSectionHeader(copy.whenEnds),
    createToggle(
      "returnToPreviousEnvironment",
      copy.returnPrevious,
      rule?.returnToPreviousEnvironment !== false,
    ),
  );
  form.appendChild(boundarySection);

  const error = document.createElement("p");
  error.className = "ut-field__error environmentOptimizationInlineError";
  error.setAttribute("role", "alert");
  error.hidden = true;
  form.appendChild(error);
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.className = "ut-button";
  submit.textContent = editing ? copy.saveSchedule : copy.addSchedule;
  configureButton(submit, {variant: "primary", size: "large", fullWidth: true});
  form.appendChild(submit);

  function syncAllDay() {
    const allDay = form.elements.allDay.checked;
    timeRange.hidden = allDay;
    form.elements.startTime.disabled = allDay;
    form.elements.endTime.disabled = allDay;
  }
  syncAllDay();
  form.elements.allDay.addEventListener("change", syncAllDay, { signal });

  form.addEventListener(
    "submit",
    createUiActionHandler(async (event) => {
      event.preventDefault();
      if (submit.disabled) return;
      error.hidden = true;
      const candidate = {
        ...(rule ?? {}),
        id: rule?.id ?? "environment-schedule-draft",
        environmentId: form.elements.environmentId.value,
        days: [...selectedDays],
        startTime: form.elements.startTime.value,
        endTime: form.elements.endTime.value,
        allDay: form.elements.allDay.checked,
        returnToPreviousEnvironment:
          form.elements.returnToPreviousEnvironment.checked,
        enabled: true,
      };
      const validation = getEnvironmentScheduleValidationError(candidate, {
        environmentIds: new Set(
          state.environmentState.environments.map((environment) => environment.id),
        ),
      });
      if (validation) {
        error.textContent = errorMessage(validation, copy);
        error.hidden = false;
        return;
      }
      const normalized = normalizeEnvironmentScheduleRule(candidate);
      const conflict = findEnvironmentScheduleConflict(
        normalized,
        state.settings.scheduleRules,
      );
      if (conflict) {
        const environment = environmentById(
          state,
          conflict.rule.environmentId,
        );
        const dayDefinition = DAYS.find((item) => item.value === conflict.day);
        const day = dayDefinition ? weekdayName(dayDefinition, "long") : copy.days;
        error.textContent = `${copy.overlapError} ${environment?.name ?? copy.preset} · ${day}`;
        error.hidden = false;
        return;
      }
      try {
        await runButtonAction(submit, async () => {
          if (editing) await environmentOptimizationService.updateSchedule(normalized);
          else await environmentOptimizationService.createSchedule(normalized);
          navigate("environmentOptimizationScreen");
        });
      } catch (saveError) {
        const code = saveError?.details?.error ?? saveError?.message;
        error.textContent = errorMessage(code, copy);
        error.hidden = false;
      }
    }, { label: copy.saveError }),
    { signal },
  );

  root.appendChild(form);
}

function renderMain(root, state, navigate, signal) {
  const copy = localizedCopy();
  root.appendChild(createHeader({
    title: copy.title,
    onBack: () => navigate("sessionFeaturesScreen"),
    backLabel: copy.back,
  }));
  const content = document.createElement("div");
  content.className = "ut-stack-lg environmentOptimizationContent";
  renderOpenBehavior(content, state, signal);
  renderScheduleList(content, state, navigate, signal);
  root.appendChild(content);
}

export function createEnvironmentOptimizationScreen({ navigate, props }) {
  const root = document.createElement("div");
  root.className = "ut-screen";
  root.id = "environmentOptimizationScreen";
  const controller = new AbortController();
  const { signal } = controller;

  async function mount() {
    const state = await environmentOptimizationService.getState();
    if (signal.aborted) return;
    if (props.mode === "create") {
      renderScheduleForm(root, state, null, navigate, signal);
      return;
    }
    if (props.mode === "edit") {
      const rule = state.settings.scheduleRules.find(
        (candidate) => candidate.id === props.ruleId,
      );
      if (rule) {
        renderScheduleForm(root, state, rule, navigate, signal);
        return;
      }
    }
    renderMain(root, state, navigate, signal);
  }

  return {
    element: root,
    mount,
    unmount() {
      controller.abort();
    },
  };
}
