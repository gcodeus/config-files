/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createOutlineIcon } from "../../../shared/ui/outlineIcons.js";
import { rememberedHomeModes } from "../../application/homeModeState.js";
import { createOverlayController } from "../../../shared/ui/overlayController.js";
import { getFeatureNavigatorCopyForLocale } from "./featureNavigatorCopy.js";
import { getFeatureCategoryAliases, getFeatureSearchAliases } from "./featureSearchAliases.js";

import { setupEnabledView, createEnabledStateRenderer } from "./enabledView.js";

const NAVIGATOR_SWIPE_CLOSE_DISTANCE = 72;

export const featureNavigatorModes = rememberedHomeModes;

export function getFeatureNavigatorCopy(locale, overrides = {}) {
  return Object.freeze({
    ...getFeatureNavigatorCopyForLocale(locale),
    ...overrides,
  });
}

export function normalizeFeatureSearch(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[\p{P}\p{S}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function searchableFeatureId(feature) {
  const path = Array.isArray(feature.storagePath)
    ? feature.storagePath
    : [feature.id];
  return path.map((segment) => String(segment)).join("\u001f");
}

function prepareFeatureSearch(feature) {
  const title = normalizeFeatureSearch(feature.title);
  const keywords = normalizeFeatureSearch([
    ...(feature.keywords ?? []),
    ...getFeatureSearchAliases(feature.localOptionId ?? feature.id),
  ].filter((value) => typeof value === "string").join(" "));
  const metadata = normalizeFeatureSearch(
    [feature.categoryTitle, feature.groupTitle,
      ...getFeatureCategoryAliases(feature.categoryId)].filter(Boolean).join(" "),
  );
  const id = normalizeFeatureSearch(feature.id);

  feature.searchId = searchableFeatureId(feature);
  feature.searchIndex = Object.freeze({
    title,
    keywords,
    metadata,
    id,
    all: [title, keywords, metadata, id].filter(Boolean).join(" "),
  });
  feature.searchText = feature.searchIndex.all;
  return feature;
}

function readPath(source, path) {
  return path.reduce((value, segment) => value?.[segment], source);
}

export function getFeatureValue(feature, settingsState = {}) {
  const path = Array.isArray(feature.storagePath)
    ? feature.storagePath
    : [feature.id];
  return readPath(settingsState, path) ?? feature.defaultValue;
}

export function renderActiveFeatureState(root, activeIds, enabledIds = activeIds) {
  root.dataset.activeFeatureCount = String(activeIds.size);
  root
    .querySelectorAll("[data-active-position]")
    .forEach((element) => delete element.dataset.activePosition);
  root.querySelectorAll("[data-feature-id]").forEach((element) => {
    element.dataset.featureState = activeIds.has(element.dataset.featureId)
      ? "active"
      : "inactive";
  });

  root.querySelectorAll(".settingsGroup").forEach((group) => {
    const activeOptions = group.querySelectorAll(
      '.ut-option-row[data-feature-state="active"]',
    );
    const count = activeOptions.length;
    group.dataset.activeFeatureCount = String(count);
    if (count > 0) activeOptions[count - 1].dataset.activePosition = "last";
  });

  root.querySelectorAll(".collapsibleSection").forEach((section) => {
    const count = section.querySelectorAll(
      '.ut-option-row[data-feature-state="active"]',
    ).length;
    section.dataset.activeFeatureCount = String(count);
    section.dataset.enabledFeatureCount = String([...section.querySelectorAll('.ut-option-row')]
      .filter(row => enabledIds.has(row.dataset.featureId)).length);
  });
}

export function isFeatureEffective(feature, settingsState = {}) {
  return (feature.dependencies ?? []).every(({ id, value, defaultValue }) =>
    Boolean(settingsState[id] ?? defaultValue) === value);
}

export function isFeatureActive(feature, settingsState = {}) {
  const value = getFeatureValue(feature, settingsState);

  if (feature.type === "checkbox" || feature.type === "boolean") {
    return Boolean(value);
  }

  if (feature.type === "color") {
    return value !== "default" && value !== feature.defaultValue;
  }

  return !Object.is(value, feature.defaultValue);
}

export function countFeatureActivation(features, settingsState = {}) {
  const available = (features ?? []).filter(
    (feature) => feature && typeof feature.id === "string",
  );
  return Object.freeze({
    active: available.filter((feature) =>
      isFeatureActive(feature, settingsState),
    ).length,
    total: available.length,
  });
}

function localizedName(localize, value) {
  const name = localize(value);
  return typeof name === "string" ? name : String(name ?? "");
}

function collectOptionFeatures(
  options,
  context,
  localizeOption,
  output = [],
) {
  for (const option of options ?? []) {
    const id = option?.id ?? option?.settings_id;
    const title = localizedName(localizeOption, option?.name);
    if (typeof id === "string" && title) {
      const keywords = [
        ...(Array.isArray(option.keywords) ? option.keywords : []),
        ...(Array.isArray(option.aliases) ? option.aliases : []),
        ...(option.selects ?? []).map((choice) => localizedName(localizeOption, choice.name)),
      ];
      const feature = prepareFeatureSearch({
        id,
        title,
        type: option.type,
        defaultValue: option.defaultValue,
        storagePath: [id],
        keywords,
        ...context,
      });
      output.push(feature);
    }

    collectOptionFeatures(
      option?.childOffOptions,
      { ...context, dependencies: [...(context.dependencies ?? []), { id, value: false, defaultValue: option.defaultValue }] },
      localizeOption,
      output,
    );
    collectOptionFeatures(
      option?.childOnOptions,
      { ...context, dependencies: [...(context.dependencies ?? []), { id, value: true, defaultValue: option.defaultValue }] },
      localizeOption,
      output,
    );
  }
  return output;
}

export function createFeatureGroups(
  categories,
  {
    localizeCategory = (value) => value,
    localizeGroup = (value) => value,
    localizeOption = (value) => value,
  } = {},
) {
  return (categories ?? []).map((category) => {
    const categoryId = category.categoryId;
    const categoryTitle = localizedName(
      localizeCategory,
      category.categoryName,
    );
    const groups = (category.categoryGroups ?? []).map((group) => {
      const groupId = group.groupId ?? `${categoryId}-group`;
      const groupTitle = localizedName(localizeGroup, group.groupName);
      return {
        id: groupId,
        title: groupTitle,
        features: collectOptionFeatures(
          group.options,
          { categoryId, categoryTitle, groupId, groupTitle },
          localizeOption,
        ),
      };
    });
    return { id: categoryId, title: categoryTitle, groups };
  });
}

export function createManagedFeatureGroups(catalog) {
  const bindings = new Map(
    (catalog?.bindings ?? []).map((binding) => [binding.id, binding]),
  );
  return (catalog?.categories ?? []).map((category) => ({
    id: category.id,
    title: category.label,
    groups: (category.groups ?? []).map((group) => ({
      id: group.id,
      title: group.label,
      features: (group.controls ?? []).map((control) => {
        const binding = bindings.get(control.bindingId);
        return prepareFeatureSearch({
          id: control.bindingId,
          localOptionId: control.localOptionId ?? binding?.localOptionId,
          title: control.label,
          type: control.control?.type,
          defaultValue: control.defaultValue,
          storagePath: binding?.storage?.path ?? [control.bindingId],
          keywords: [
            ...(Array.isArray(control.keywords) ? control.keywords : []),
            ...(Array.isArray(control.aliases) ? control.aliases : []),
            ...(Array.isArray(binding?.keywords) ? binding.keywords : []),
            ...(Array.isArray(binding?.aliases) ? binding.aliases : []),
            ...(control.control?.choices ?? []).map((choice) => choice.label),
          ],
          categoryId: category.id,
          categoryTitle: category.label,
          groupId: group.id,
          groupTitle: group.label,
        });
      }),
    })),
  }));
}

export function createRecommendedSearchFeatures(recommended, groups, title) {
  const existing = new Set((groups ?? []).flatMap((category) =>
    category.groups.flatMap((group) => group.features.map(searchableFeatureId))));
  const seen = new Set(existing);
  return (recommended ?? []).flatMap((feature) => {
    const storagePath = feature.storagePath ?? [feature.id];
    const identity = searchableFeatureId({ ...feature, storagePath });
    if (!feature.title || seen.has(identity)) return [];
    seen.add(identity);
    return [prepareFeatureSearch({ ...feature, storagePath,
      categoryId: featureNavigatorModes.recommended, categoryTitle: title })];
  });
}

export function describeRecommendedFeature(option, { localizeClass, localizeOption }) {
  return {
    id: option.id,
    title: option.labelClass ? localizeClass(`.${option.labelClass}`) : localizeOption(option.name),
    keywords: (option.selects ?? []).map((choice) => choice.labelClass
      ? localizeClass(`.${choice.labelClass}`) : choice.text ?? localizeOption(choice.name)),
    type: option.type,
    defaultValue: option.defaultValue,
  };
}

export function mergeFeatureGroups(...groupSets) {
  const categories = new Map();
  for (const groupSet of groupSets) {
    for (const category of groupSet ?? []) {
      const currentCategory = categories.get(category.id) ?? {
        id: category.id,
        title: category.title,
        groups: [],
      };
      const groups = new Map(
        currentCategory.groups.map((group) => [group.id, group]),
      );
      for (const group of category.groups ?? []) {
        const currentGroup = groups.get(group.id) ?? {
          id: group.id,
          title: group.title,
          features: [],
        };
        const featureIds = new Set(
          currentGroup.features.map((feature) => feature.id),
        );
        for (const feature of group.features ?? []) {
          if (featureIds.has(feature.id)) continue;
          featureIds.add(feature.id);
          currentGroup.features.push(feature);
        }
        groups.set(group.id, currentGroup);
      }
      currentCategory.groups = [...groups.values()];
      categories.set(category.id, currentCategory);
    }
  }
  return [...categories.values()];
}

export function searchFeatureGroups(groups, query) {
  const normalizedQuery = normalizeFeatureSearch(query);
  const terms = normalizedQuery.split(" ").filter(Boolean);
  if (terms.length === 0) return [];

  const matchesById = new Map();
  let sourceOrder = 0;
  for (const category of groups ?? []) {
    for (const group of category.groups ?? []) {
      for (const feature of group.features ?? []) {
        const index = feature.searchIndex ?? prepareFeatureSearch(feature).searchIndex;
        const order = sourceOrder++;
        if (!terms.every((term) => index.all.includes(term))) continue;

        const titleTerms = terms.filter((term) => index.title.includes(term));
        const keywordTerms = terms.filter((term) => index.keywords.includes(term));
        const metadataTerms = terms.filter((term) =>
          index.metadata.includes(term),
        );
        const titlePenalty = Math.min(index.title.length, 500);
        let score;

        if (index.title === normalizedQuery) {
          score = 50_000;
        } else if (
          index.title.startsWith(normalizedQuery) ||
          index.title.endsWith(normalizedQuery)
        ) {
          score = 45_000 - titlePenalty;
        } else if (index.title.includes(normalizedQuery)) {
          score = 40_000 - titlePenalty;
        } else if (titleTerms.length === terms.length) {
          score = 35_000 - titlePenalty;
        } else if (keywordTerms.length === terms.length) {
          score = 25_000;
        } else if (titleTerms.length > 0) {
          score = 20_000 + titleTerms.length * 100 - titlePenalty;
        } else if (metadataTerms.length === terms.length) {
          score = 10_000;
        } else if (terms.every((term) => index.id.includes(term))) {
          score = 5_000;
        } else {
          score = 1_000;
        }

        const searchId = feature.searchId ?? searchableFeatureId(feature);
        const current = matchesById.get(searchId);
        if (!current || score > current.score) {
          matchesById.set(searchId, { feature, score, order });
        }
      }
    }
  }
  return [...matchesById.values()]
    .sort(
      (left, right) =>
        right.score - left.score ||
        left.feature.searchIndex.title.length -
          right.feature.searchIndex.title.length ||
        left.order - right.order,
    )
    .map(({ feature }) => feature);
}

export function getFeatureSearchMetadata(feature) {
  const parts = [feature.categoryTitle];
  if (feature.groupTitle && feature.groupTitle !== feature.categoryTitle) {
    parts.push(feature.groupTitle);
  }
  if (feature.availabilityText) parts.push(feature.availabilityText);
  return parts.filter(Boolean).join(" · ");
}

function categoryFeatures(category) {
  const seen = new Set();
  return (category.groups ?? []).flatMap((group) =>
    (group.features ?? []).filter((feature) => {
      if (seen.has(feature.id)) return false;
      seen.add(feature.id);
      return true;
    }),
  );
}

function allFeatures(groups) {
  const seen = new Set();
  return (groups ?? []).flatMap((category) =>
    categoryFeatures(category).filter((feature) => {
      if (seen.has(feature.id)) return false;
      seen.add(feature.id);
      return true;
    }),
  );
}

function focusableElements(container) {
  return [...container.querySelectorAll(
    'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
  )].filter((element) => !element.hidden && element.offsetParent !== null);
}

function createIcon(className) {
  const icon = document.createElement("i");
  icon.className = className;
  icon.setAttribute("aria-hidden", "true");
  return icon;
}

function createNavigationRow({
  id,
  title,
  count,
  icon,
  selected,
  mutedCount = false,
  onSelect,
}) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "ut-list-row ut-menu-option featureNavigatorRow";
  button.dataset.featureGroupId = id;
  if (selected) button.setAttribute("aria-current", "page");

  const leading = document.createElement("span");
  leading.className = "featureNavigatorRowLeading";
  if (icon) leading.appendChild(createOutlineIcon(icon));
  const label = document.createElement("span");
  label.className = "featureNavigatorRowTitle";
  label.textContent = title;
  leading.appendChild(label);

  const trailing = document.createElement("span");
  trailing.className = "featureNavigatorRowTrailing";
  if (count !== undefined) {
    const counter = document.createElement("span");
    counter.className = "featureNavigatorCount";
    counter.textContent = count;
    counter.toggleAttribute("data-zero", mutedCount);
    trailing.appendChild(counter);
  }

  button.append(leading, trailing);
  button.addEventListener("click", onSelect);
  return button;
}

function createSection(title, { plusContext = false } = {}) {
  const section = document.createElement("section");
  section.className = "featureNavigatorSection";
  const heading = document.createElement("h3");
  heading.className = "featureNavigatorSectionTitle";
  heading.textContent = title;
  if (plusContext) {
    heading.dataset.plusContext = "true";
    heading.setAttribute("aria-label", `${title} · UnTrap Pro`);
    const badge = document.createElement("span");
    badge.className = "ut-action-card__badge ut-badge featureNavigatorPlusBadge";
    badge.textContent = "Pro";
    badge.dataset.variant = "plus";
    heading.appendChild(badge);
  }
  const list = document.createElement("div");
  list.className = "featureNavigatorList";
  section.append(heading, list);
  return { section, list };
}

export function createFeatureNavigator({
  root,
  trigger,
  overlay,
  groups: initialGroups,
  searchFeatures: initialSearchFeatures = [],
  settingsState: initialSettingsState = {},
  copy = getFeatureNavigatorCopy("en"),
  getSelectedGroupId,
  onSelectGroup,
  onSelectFeature,
  recommendedFeatures = [],
  favoritesEnabled = false,
  favoriteFeatureIds = new Set(),
  signal,
}) {
  const panel = overlay.querySelector(".featureNavigator");
  const closeButton = overlay.querySelector(".featureNavigatorClose");
  const searchInput = overlay.querySelector("#featureNavigatorSearch");
  const clearSearchButton = overlay.querySelector(
    ".featureNavigatorSearchClear",
  );
  const scrollArea = overlay.querySelector(".featureNavigatorScroll");
  const liveRegion = overlay.querySelector(".featureNavigatorStatus");
  const title = overlay.querySelector("#featureNavigatorTitle");
  const dragTarget = overlay.querySelector(".featureNavigatorDragTarget");

  let groups = mergeFeatureGroups(initialGroups);
  let searchFeatures = initialSearchFeatures.map(prepareFeatureSearch);
  let settingsState = initialSettingsState;
  const renderEnabledState = createEnabledStateRenderer(root, trigger, renderActiveFeatureState, signal);
  let swipeStartY = null;
  let swipeOffset = 0;

  title.textContent = copy.title;
  closeButton.replaceChildren(createOutlineIcon("close"));
  overlay.querySelector(".featureNavigatorSearchLeading").replaceChildren(createOutlineIcon("search"));
  closeButton.setAttribute("aria-label", copy.close);
  searchInput.placeholder = copy.search;
  searchInput.setAttribute("aria-label", copy.searchLabel);
  clearSearchButton.setAttribute("aria-label", copy.clearSearch);

  const overlayController = createOverlayController({
    overlay,
    surface: panel,
    trigger,
    signal,
    initialFocus: "surface",
  });

  function updateSearchClearButton() {
    clearSearchButton.hidden = searchInput.value.length === 0;
  }

  function activeFeatureIds() {
    return new Set(
      allFeatures(groups)
        .filter((feature) => isFeatureEffective(feature, settingsState) && isFeatureActive(feature, settingsState))
        .map((feature) => feature.id),
    );
  }

  function updateContentFeatureState() {
    renderEnabledState(activeFeatureIds(), new Set(allFeatures(groups)
      .filter(feature => isFeatureEffective(feature, settingsState)).map(feature => feature.id)));
  }

  function finishSelection(callback, { restoreFocus = true } = {}) {
    // Release the modal's inert/focus lock before a result tries to focus a
    // control on this screen or navigates to another screen.
    close({ restoreFocus, immediate: true });
    callback();
  }

  function renderSearchResults(query) {
    const results = searchFeatureGroups([
      ...groups, { groups: [{ features: searchFeatures }] },
    ], query);
    const section = document.createElement("section");
    section.className = "featureNavigatorSearchResults";

    if (results.length === 0) {
      const empty = document.createElement("div");
      empty.className = "featureNavigatorEmpty";
      const emptyTitle = document.createElement("p");
      emptyTitle.className = "featureNavigatorEmptyTitle";
      emptyTitle.textContent = copy.noResultsTitle;
      const emptyHint = document.createElement("p");
      emptyHint.className = "featureNavigatorEmptyHint";
      emptyHint.textContent = copy.noResultsHint;
      empty.append(emptyTitle, emptyHint);
      section.appendChild(empty);
    } else {
      for (const feature of results) {
        const isNotice = feature.type === "notice";
        const button = document.createElement(isNotice ? "div" : "button");
        if (!isNotice) button.type = "button";
        button.className = isNotice
          ? "featureNavigatorSearchResult"
          : "ut-list-row ut-menu-option featureNavigatorSearchResult";
        if (isNotice) button.dataset.availabilityNotice = "true";
        button.dataset.navigatorFeatureId = feature.id;

        const resultTitle = document.createElement("span");
        resultTitle.className = "featureNavigatorSearchResultTitle";
        resultTitle.textContent = feature.title;

        const subtitle = document.createElement("span");
        subtitle.className = "featureNavigatorSearchResultSubtitle";
        subtitle.textContent = getFeatureSearchMetadata(feature);

        const text = document.createElement("span");
        text.className = "featureNavigatorSearchResultText";
        text.append(resultTitle, subtitle);
        button.append(text);
        if (!isNotice) {
          button.append(createIcon("fa-solid fa-chevron-right featureNavigatorResultChevron"));
          button.addEventListener("click", () =>
            finishSelection(() => onSelectFeature(feature), { restoreFocus: false }));
        }
        section.appendChild(button);
      }
    }

    scrollArea.replaceChildren(section);
    liveRegion.textContent = copy.resultCount.replace(
      "{count}",
      String(results.length),
    );
  }

  function renderNavigation() {
    const selectedId = getSelectedGroupId();
    const activeIds = activeFeatureIds();
    const recommendedCount = countFeatureActivation(
      recommendedFeatures,
      settingsState,
    );
    const fragment = document.createDocumentFragment();
    const quickAccess = createSection(copy.quickAccess);

    quickAccess.list.appendChild(
      createNavigationRow({
        id: featureNavigatorModes.recommended,
        title: copy.recommended,
        icon: "sparkles",
        count: `${recommendedCount.active} / ${recommendedCount.total}`,
        mutedCount: recommendedCount.active === 0,
        selected: selectedId === featureNavigatorModes.recommended,
        onSelect: () =>
          finishSelection(() =>
            onSelectGroup(featureNavigatorModes.recommended),
          ),
      }),
    );
    quickAccess.list.appendChild(
      createNavigationRow({
        id: featureNavigatorModes.active,
        title: copy.active,
        icon: "sliders",
        count: String(activeIds.size),
        mutedCount: activeIds.size === 0,
        selected: selectedId === featureNavigatorModes.active,
        onSelect: () =>
          finishSelection(() => onSelectGroup(featureNavigatorModes.active)),
      }),
    );

    if (favoritesEnabled) {
      quickAccess.list.appendChild(
        createNavigationRow({
          id: "favorites",
          title: copy.favorites,
          icon: "star",
          count: String(favoriteFeatureIds.size),
          selected: selectedId === "favorites",
          onSelect: () => finishSelection(() => onSelectGroup("favorites")),
        }),
      );
    }
    fragment.appendChild(quickAccess.section);

    const allFeaturesSection = createSection(copy.allFeatures, {
      plusContext: true,
    });
    for (const category of groups) {
      const features = categoryFeatures(category);
      const activeCount = features.filter((feature) =>
        activeIds.has(feature.id),
      ).length;
      allFeaturesSection.list.appendChild(
        createNavigationRow({
          id: category.id,
          title: category.title,
          count: `${activeCount} / ${features.length}`,
          mutedCount: activeCount === 0,
          selected: selectedId === category.id,
          onSelect: () => finishSelection(() => onSelectGroup(category.id)),
        }),
      );
    }
    fragment.appendChild(allFeaturesSection.section);
    scrollArea.replaceChildren(fragment);
    liveRegion.textContent = "";
  }

  function renderCurrentQuery({ resetScroll = false } = {}) {
    updateSearchClearButton();
    if (searchInput.value.trim()) {
      renderSearchResults(searchInput.value);
    } else {
      renderNavigation();
    }
    if (resetScroll) scrollArea.scrollTop = 0;
  }

  function open() {
    searchInput.value = "";
    updateSearchClearButton();
    renderNavigation();
    scrollArea.scrollTop = 0;
    overlayController.open({ reason: "feature-navigation" });
  }

  function close({ restoreFocus = true, immediate = false } = {}) {
    panel.style.removeProperty("--ut-overlay-drag-y");
    overlayController.close({
      reason: "feature-navigation",
      restoreFocus,
      immediate,
    });
  }

  function moveRowFocus(event) {
    if (![
      "ArrowDown",
      "ArrowUp",
      "Home",
      "End",
    ].includes(event.key)) return;
    const rows = focusableElements(scrollArea);
    if (rows.length === 0) return;
    event.preventDefault();
    const current = rows.indexOf(document.activeElement);
    let next = 0;
    if (event.key === "End") next = rows.length - 1;
    else if (event.key === "ArrowUp") {
      next = current <= 0 ? rows.length - 1 : current - 1;
    } else if (event.key === "ArrowDown") {
      next = current < 0 || current === rows.length - 1 ? 0 : current + 1;
    }
    rows[next].focus();
  }

  function startSwipe(event) {
    if (document.documentElement.dataset.device !== "phone") return;
    swipeStartY = event.clientY;
    swipeOffset = 0;
    dragTarget.setPointerCapture?.(event.pointerId);
  }

  function moveSwipe(event) {
    if (swipeStartY === null) return;
    swipeOffset = Math.max(0, event.clientY - swipeStartY);
    panel.style.setProperty("--ut-overlay-drag-y", `${swipeOffset}px`);
  }

  function finishSwipe() {
    if (swipeStartY === null) return;
    swipeStartY = null;
    if (swipeOffset >= NAVIGATOR_SWIPE_CLOSE_DISTANCE) {
      close();
    } else {
      panel.style.removeProperty("--ut-overlay-drag-y");
    }
    swipeOffset = 0;
  }

  trigger.addEventListener("click", open, { signal });
  trigger.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      open();
    },
    { signal },
  );
  scrollArea.addEventListener("keydown", moveRowFocus, { signal });
  searchInput.addEventListener(
    "input",
    () => renderCurrentQuery({ resetScroll: true }),
    { signal },
  );
  clearSearchButton.addEventListener(
    "click",
    () => {
      searchInput.value = "";
      renderCurrentQuery({ resetScroll: true });
      searchInput.focus({ preventScroll: true });
    },
    { signal },
  );
  searchInput.addEventListener(
    "search",
    () => {
      if (searchInput.value) return;
      renderCurrentQuery({ resetScroll: true });
      searchInput.focus({ preventScroll: true });
    },
    { signal },
  );
  searchInput.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "ArrowDown") return;
      const firstRow = focusableElements(scrollArea)[0];
      if (!firstRow) return;
      event.preventDefault();
      firstRow.focus();
    },
    { signal },
  );
  dragTarget.addEventListener("pointerdown", startSwipe, { signal });
  dragTarget.addEventListener("pointermove", moveSwipe, { signal });
  dragTarget.addEventListener("pointerup", finishSwipe, { signal });
  dragTarget.addEventListener("pointercancel", finishSwipe, { signal });
  setupEnabledView(root, copy);
  updateContentFeatureState();

  return Object.freeze({
    close,
    open,
    refresh() {
      updateContentFeatureState();
      if (!overlay.hidden) renderCurrentQuery();
    },
    setGroups(nextGroups) {
      groups = mergeFeatureGroups(nextGroups);
      this.refresh();
    },
    setSearchFeatures(nextFeatures) {
      searchFeatures = nextFeatures.map(prepareFeatureSearch);
      this.refresh();
    },
    setSettingsState(nextSettingsState) {
      settingsState = nextSettingsState ?? {};
      this.refresh();
    },
    enterActiveMode() { renderEnabledState.enter(); updateContentFeatureState(); },
    leaveActiveMode() { renderEnabledState.leave(); updateContentFeatureState(); },
    getActiveCount() {
      return activeFeatureIds().size;
    },
  });
}
