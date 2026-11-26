import { createButton } from "../../shared/ui/button.js";
/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst } from "../../shared/constants/storageKeys.js";
import { DAYS } from "../../shared/constants/time.js";
import {
  assertValidScheduleConfiguration,
  normalizeScheduleGroups,
} from "../../shared/schedule/scheduleValidation.js";
import { appObject } from "../scripts/appVars.js";
import { storageMutations } from "../core/storageContext.js";
import { selectYoutubePageState } from "../state/popupStateSelectors.js";
import { POPUP_STATE_DOMAINS } from "../state/popupStateStoreCore.js";
import { runPopupStateMutation } from "../state/popupStateActions.js";
import { getScheduleValidationCopy } from "./scheduleBlockValidationCopy.js";
import { getScheduleDeleteCopy } from "./scheduleDeleteCopy.js";
import { getExtensionActionCopy } from "./extensionActionCopy.js";
import { getEnvironmentOptimizationCopy } from "../screens/environmentOptimization/environmentOptimizationCopy.js";

const WEEKDAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];
const SCHEDULE_DAYS = [...DAYS.slice(1), DAYS[0]];

const defaultScheduleGroup = () => ({
  days: DAYS.slice(1, 6),
  intervals: [{ from: "00:00", to: "00:00" }],
});

function translateWeekday(weekdayString) {
  const weekdayIndex = WEEKDAYS.indexOf(weekdayString.toLowerCase());
  if (weekdayIndex < 0) throw new Error(`Unknown weekday "${weekdayString}"`);
  const dummyDate = new Date(2001, 0, weekdayIndex + 1);
  return dummyDate.toLocaleDateString(appObject.app_language, {
    weekday: "short",
  });
}

function createTimeSelect(documentObject, value) {
  const select = documentObject.createElement("select");
  select.className = "ut-select timeSelectField";
  select.dataset.variant = "compact";

  for (let minutes = 0; minutes < 24 * 60; minutes += 10) {
    const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
    const minutePart = String(minutes % 60).padStart(2, "0");
    const time = `${hours}:${minutePart}`;
    const option = documentObject.createElement("option");
    option.textContent = time;
    option.value = time;
    select.appendChild(option);
  }

  select.value = value;
  return select;
}

function createIntervalItem(documentObject, role, value, translationClass) {
  const item = documentObject.createElement("label");
  item.className = "intervalItem ut-time-range-field ut-interactive";

  const leadingPart = documentObject.createElement("div");
  leadingPart.className = "ut-row__leading";
  const label = documentObject.createElement("span");
  label.className = translationClass;
  leadingPart.appendChild(label);

  const trailingPart = documentObject.createElement("div");
  trailingPart.className = "ut-row__trailing";
  const select = createTimeSelect(documentObject, value);
  select.dataset.scheduleTime = role;
  const selectWrap = documentObject.createElement("span");
  selectWrap.className = "ut-select-wrap";
  selectWrap.appendChild(select);
  trailingPart.appendChild(selectWrap);

  item.append(leadingPart, trailingPart);
  return item;
}

function createActionButton(documentObject, action, icon, label) {
  const wrapper = documentObject.createElement("div");
  wrapper.className = "intervalAction";
  const button = documentObject.createElement("button");
  button.type = "button";
  button.className = "ut-icon-button action";
  button.dataset.size = "sm";
  button.dataset.variant = "surface";
  if (action.startsWith("remove")) button.dataset.tone = "danger";
  button.dataset.scheduleAction = action;
  button.setAttribute("aria-label", label);
  const iconElement = documentObject.createElement("i");
  iconElement.className = `fa-solid ${icon}`;
  iconElement.setAttribute("aria-hidden", "true");
  button.appendChild(iconElement);
  wrapper.appendChild(button);
  return wrapper;
}

function createTimeRow(documentObject, interval, isFirst) {
  const row = documentObject.createElement("div");
  row.className = "intervalRow scheduleTimeRow";
  row.append(
    createIntervalItem(
      documentObject,
      "from",
      interval?.from ?? "00:00",
      "youtubeBlockingScheduleScreen-translate-5",
    ),
    createIntervalItem(
      documentObject,
      "to",
      interval?.to ?? "00:00",
      "youtubeBlockingScheduleScreen-translate-6",
    ),
  );

  if (isFirst) {
    row.classList.add("singleRange");
  } else {
    const removeAction = createActionButton(
      documentObject,
      "remove-range",
      "fa-trash-can",
      globalThis.UnTrapUiCopy.get("schedule.removeRange"),
    );
    removeAction.classList.add("scheduleRangeDelete");
    row.appendChild(removeAction);
  }

  return row;
}

function createAddTimeRangeAction(documentObject) {
  const icon = documentObject.createElement("i");
  icon.className = "fa-solid fa-plus";
  const button = createButton({documentRef: documentObject, variant: "text",
    label: globalThis.UnTrapUiCopy.get("schedule.addRange"), leadingIcon: icon});
  button.classList.add("scheduleAddRange", "ut-inline-action");
  button.dataset.scheduleAction = "add-range";
  button.querySelector(".ut-button__label").classList.add("youtubeBlockingScheduleScreen-translate-add-range");
  return button;
}

function createDays(documentObject, selectedDays) {
  const wrapper = documentObject.createElement("div");
  wrapper.className = "scheduleDaysWrapper ut-segmented-control";

  WEEKDAYS.forEach((weekday, index) => {
    const day = SCHEDULE_DAYS[index];
    const dayButton = documentObject.createElement("button");
    dayButton.type = "button";
    dayButton.className = "scheduleDay ut-segmented-control__option";
    dayButton.dataset.appearance = "schedule";
    dayButton.dataset.scheduleDay = day;
    dayButton.textContent = translateWeekday(weekday);
    dayButton.setAttribute(
      "aria-pressed",
      String(selectedDays.includes(day)),
    );
    wrapper.appendChild(dayButton);
  });

  return wrapper;
}

function createScheduleTab(documentObject, groupIndex) {
  const tab = documentObject.createElement("button");
  tab.type = "button";
  tab.className = "scheduleGroupTab ut-segmented-control__option";
  tab.dataset.appearance = "schedule";
  tab.dataset.scheduleGroupTab = String(groupIndex);
  tab.id = `scheduleGroupTab-${groupIndex}`;
  tab.setAttribute("role", "tab");
  tab.setAttribute("aria-controls", `scheduleGroupPanel-${groupIndex}`);

  const icon = documentObject.createElement("i");
  icon.className = "fa-solid fa-clock scheduleGroupTabIcon";
  const label = documentObject.createElement("span");
  label.className = "youtubeBlockingScheduleScreen-translate-interval-label";
  const number = documentObject.createElement("span");
  number.dataset.scheduleGroupNumber = "";
  number.textContent = String(groupIndex + 1);
  tab.append(icon, label, " ", number);
  return tab;
}

function createScheduleGroup(documentObject, group, groupIndex) {
  const groupIntervals =
    Array.isArray(group?.intervals) && group.intervals.length > 0
      ? group.intervals
      : defaultScheduleGroup().intervals;
  const groupDays = Array.isArray(group?.days) ? group.days : [];
  const section = documentObject.createElement("section");
  section.className = "scheduleGroup";
  section.id = `scheduleGroupPanel-${groupIndex}`;
  section.setAttribute("role", "tabpanel");
  section.setAttribute("aria-labelledby", `scheduleGroupTab-${groupIndex}`);

  const timeSection = documentObject.createElement("div");
  timeSection.className = "scheduleGroupTime";
  const timeTitle = documentObject.createElement("p");
  timeTitle.className =
    "ut-section-title";
  timeTitle.dataset.emphasis = "strong";
  timeTitle.textContent = getEnvironmentOptimizationCopy(appObject.app_language).time;

  const intervals = documentObject.createElement("div");
  intervals.className = "intervalWrapper ut-stack-md";
  groupIntervals.forEach((interval, index) => {
    intervals.appendChild(createTimeRow(documentObject, interval, index === 0));
  });
  intervals.appendChild(createAddTimeRangeAction(documentObject));

  const daysSection = documentObject.createElement("div");
  daysSection.className = "scheduleGroupDays";
  const daysTitle = documentObject.createElement("p");
  daysTitle.className =
    "ut-section-title youtubeBlockingScheduleScreen-translate-9";
  daysTitle.dataset.emphasis = "strong";
  daysSection.append(daysTitle, createDays(documentObject, groupDays));

  timeSection.append(timeTitle, intervals);
  const deleteIcon = documentObject.createElement("i");
  deleteIcon.className = "fa-solid fa-trash-can";
  const deleteSchedule = createButton({
    documentRef: documentObject,
    variant: "text",
    label: getScheduleDeleteCopy(appObject.app_language, "remove-group").label,
    leadingIcon: deleteIcon,
  });
  deleteSchedule.classList.add("scheduleDeleteAction");
  deleteSchedule.dataset.scheduleAction = "remove-group";
  section.append(timeSection, daysSection, deleteSchedule);
  return section;
}

export function getStoredScheduleGroups() {
  const youtubePageState = selectYoutubePageState();
  const groups = normalizeScheduleGroups({
    groups: youtubePageState[getConst.youtubeBlockingScheduleGroupsData],
    days: youtubePageState[getConst.youtubeBlockingScheduleDaysData],
    intervals:
      youtubePageState[getConst.youtubeBlockingScheduleTimeIntervalsData],
  });
  return groups.length > 0 ? groups : [defaultScheduleGroup()];
}

export function renderScheduleGroups(root) {
  const wrapper = root.querySelector("#scheduleGroupsWrapper");
  wrapper.innerHTML = "";
  const documentObject = root.ownerDocument;

  const tabsRow = documentObject.createElement("div");
  tabsRow.className = "scheduleTabsRow";
  const tabs = documentObject.createElement("div");
  tabs.className = "scheduleTabsScroller";
  tabs.setAttribute("role", "tablist");
  const viewport = documentObject.createElement("div");
  viewport.className = "scheduleTabsViewport";
  viewport.appendChild(tabs);
  const copy = getExtensionActionCopy(appObject.app_language);
  const addGroupAction = createActionButton(
    documentObject,
    "add-group",
    "fa-plus",
    copy.addSchedule,
  );
  addGroupAction.classList.add("scheduleTabsAdd");
  addGroupAction.querySelector("button").dataset.appearance = "compact-utility";
  tabsRow.append(addGroupAction, viewport);

  const panels = documentObject.createElement("div");
  panels.className = "scheduleGroupPanels";
  wrapper.append(tabsRow, panels);

  getStoredScheduleGroups().forEach((group, index) => {
    tabs.appendChild(createScheduleTab(documentObject, index));
    panels.appendChild(createScheduleGroup(documentObject, group, index));
  });
  activateScheduleGroup(root, 0);
}

export function activateScheduleGroup(root, requestedIndex) {
  const wrapper = root.querySelector("#scheduleGroupsWrapper");
  const tabs = [...wrapper.querySelectorAll(".scheduleGroupTab")];
  const panels = [...wrapper.querySelectorAll(".scheduleGroup")];
  if (tabs.length === 0 || panels.length === 0) return;

  const normalizedIndex = Number.isInteger(requestedIndex) ? requestedIndex : 0;
  const index = Math.max(0, Math.min(normalizedIndex, tabs.length - 1));
  tabs.forEach((tab, tabIndex) => {
    const isActive = tabIndex === index;
    tab.setAttribute("aria-selected", String(isActive));
    tab.tabIndex = isActive ? 0 : -1;
  });
  panels.forEach((panel, panelIndex) => {
    panel.hidden = panelIndex !== index;
  });

  panels.forEach((panel, panelIndex) => {
    const deleteAction = panel.querySelector(".scheduleDeleteAction");
    if (deleteAction) deleteAction.hidden = panelIndex === 0 || panels.length === 1;
  });
  revealSelectedScheduleTab(root);
}

export function revealSelectedScheduleTab(root) {
  const viewport = root.querySelector(".scheduleTabsViewport");
  const selected = viewport?.querySelector('.scheduleGroupTab[aria-selected="true"]');
  if (!selected || !viewport.clientWidth) return;
  const bounds = viewport.getBoundingClientRect();
  const tabBounds = selected.getBoundingClientRect();
  const delta = tabBounds.left < bounds.left
    ? tabBounds.left - bounds.left
    : Math.max(0, tabBounds.right - bounds.right);
  if (delta) viewport.scrollBy({ left: delta, behavior: "instant" });
}

export function handleScheduleAction(root, actionElement) {
  const wrapper = root.querySelector("#scheduleGroupsWrapper");
  const tabs = wrapper.querySelector(".scheduleTabsScroller");
  const panels = wrapper.querySelector(".scheduleGroupPanels");
  const group =
    actionElement.closest(".scheduleGroup") ??
    panels.querySelector(".scheduleGroup:not([hidden])");
  const action = actionElement.dataset.scheduleAction;
  const documentObject = root.ownerDocument;

  if (action === "add-group") {
    const groupIndex = panels.querySelectorAll(".scheduleGroup").length;
    tabs.appendChild(createScheduleTab(documentObject, groupIndex));
    panels.appendChild(
      createScheduleGroup(documentObject, defaultScheduleGroup(), groupIndex),
    );
    activateScheduleGroup(root, groupIndex);
  } else if (action === "remove-group") {
    const activeTab = tabs.querySelector(
      '.scheduleGroupTab[aria-selected="true"]',
    );
    const groupIndex = [...panels.querySelectorAll(".scheduleGroup")].indexOf(
      group,
    );
    if (groupIndex > 0) {
      activeTab?.remove();
      group?.remove();
      activateScheduleGroup(root, groupIndex - 1);
    }
  } else if (action === "add-range") {
    const intervalWrapper = group?.querySelector(".intervalWrapper");
    intervalWrapper?.insertBefore(
      createTimeRow(documentObject, { from: "00:00", to: "00:00" }, false),
      intervalWrapper.querySelector(".scheduleAddRange"),
    );
  } else if (action === "remove-range") {
    actionElement.closest(".scheduleTimeRow")?.remove();
  }

  wrapper.querySelectorAll(".scheduleGroupTab").forEach((tab, index) => {
    tab.dataset.scheduleGroupTab = String(index);
    tab.id = `scheduleGroupTab-${index}`;
    tab.setAttribute("aria-controls", `scheduleGroupPanel-${index}`);
    const number = tab.querySelector("[data-schedule-group-number]");
    number.textContent = String(index + 1);
    const panel = wrapper.querySelectorAll(".scheduleGroup")[index];
    panel.id = `scheduleGroupPanel-${index}`;
    panel.setAttribute("aria-labelledby", `scheduleGroupTab-${index}`);
  });
}

export function toggleScheduleDay(dayElement) {
  if (dayElement.disabled || dayElement.getAttribute("aria-disabled") === "true") return;
  dayElement.setAttribute(
    "aria-pressed",
    String(dayElement.getAttribute("aria-pressed") !== "true"),
  );
}

export async function setScheduleBlockingState(payload) {
  const pageValues = {
    [getConst.youtubeBlockingScheduleIsActiveData]: payload.active,
  };
  if (payload.active) {
    const groups = normalizeScheduleGroups(payload);
    const firstGroup = groups[0];
    pageValues[getConst.youtubeBlockingScheduleGroupsData] = groups;
    pageValues[getConst.youtubeBlockingScheduleDaysData] = firstGroup.days;
    pageValues[getConst.youtubeBlockingScheduleTimeIntervalsData] =
      firstGroup.intervals;
    pageValues[getConst.youtubeBlockingScheduleBlockExtensionData] = Boolean(
      payload.blockExtension,
    );
  }

  await runPopupStateMutation({
    patches: [
      ...Object.entries(pageValues).map(([key, value]) => ({
        domain: POPUP_STATE_DOMAINS.youtubePage,
        key,
        value,
      })),
      {
        domain: POPUP_STATE_DOMAINS.extensionUi,
        key: getConst.scheduleBlockToggleFeature,
        value: payload.active,
      },
    ],
    mutation: () => storageMutations.setScheduleBlocking(payload),
  });
}

export function readScheduleGroups(root) {
  return [...root.querySelectorAll(".scheduleGroup")].map((group) => ({
    days: [...group.querySelectorAll('.scheduleDay[aria-pressed="true"]')].map(
      (day) => day.dataset.scheduleDay,
    ),
    intervals: [...group.querySelectorAll(".scheduleTimeRow")].map((row) => ({
      from: row.querySelector('[data-schedule-time="from"]').value,
      to: row.querySelector('[data-schedule-time="to"]').value,
    })),
  }));
}

export async function collectScheduleDataToStorage(root) {
  const groups = readScheduleGroups(root);
  assertValidScheduleConfiguration({
    groups,
    blockExtension: false,
  });

  await setScheduleBlockingState({
    active: true,
    groups,
    blockExtension: false,
  });
}

export function getScheduleValidationMessage(error) {
  const copy = getScheduleValidationCopy(appObject.app_language);
  return copy[error?.code] ?? copy.unknown;
}
