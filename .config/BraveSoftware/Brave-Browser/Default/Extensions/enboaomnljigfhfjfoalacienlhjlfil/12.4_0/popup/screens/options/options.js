/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createDependentOptionGroup, refreshDependentOptionGroups, splitDependentSettingsSurfaces } from "../../application/dependentOptionGroups.js";
import { createOptionFeedbackState } from "../../application/optionFeedbackState.js";
import { storageService } from "../../services/storageService.js";
import { getConst } from "../../../shared/constants/storageKeys.js";
import { isAppSurface } from "../../application/appMode.js";
import { watchOptionsCatalogContext } from "../../application/optionsCatalogContext.js";
import { appendPlusOptionMarker } from "../../application/plusOptionMarker.js";
import { ACTUAL_CATEGORIES } from "../../constants/general-constants.js";
import { htmlTemplates } from "../../constants/html-templates.js";
import { appObject } from "../../scripts/appVars.js";
import {
  channelPageUrlPart1,
  channelPageUrlPart2,
  searchPageUrlPart,
  shortsPageUrlPart,
  subscriptionsPageUrlPart,
  videoPageUrlPart,
  youPageUrlPart1,
  youPageUrlPart2,
} from "../../../shared/constants/urls.js";

import {
  findOptionById,
  getAllOptions,
  getBundledLocalOptionIds,
  getLocalizedCategoryName,
  getLocalizedGroupName,
  getLocalizedNameByClass,
  getLocalizedOptionName,
  isDesktop,
  prepareActualSetting,
  searchOptions,
  recreateCascadeStructure,
} from "../../application/optionsCatalog.js";
import { clearAllErrors } from "../../scripts/extensionHelpers.js";
import { showDropdownFromRow } from "../../../shared/utils/domUtils.js";
import { bindOptionChoiceControls, bindOptionColorControls } from "../../application/optionChoiceControls.js";
import { getAccessibilityCopy } from "../../application/accessibilityCopy.js";
import {
  bootstrapManagedOptionsCatalog,
  updateManagedOptionAndRefreshFlow,
  updateOptionAndRefreshFlow,
} from "../../application/optionsFlow.js";
import {
  resolveRememberedHomeMode,
  saveRememberedHomeMode,
} from "../../application/homeModeState.js";
import { renderManagedOptions } from "../../application/managedOptionsPresentation.js";

import { storageMutations } from "../../core/storageContext.js";
import { messagingService } from "../../services/messagingService.js";
import { optionsService } from "../../services/optionsService.js";
import { optionsDomainV3Service } from "../../services/optionsDomainV3Service.js";
import {
  selectNotSyncingState,
  selectOptionsState,
  subscribeToPopupState,
} from "../../state/popupStateSelectors.js";
import {
  createFeatureGroups,
  createFeatureNavigator,
  createManagedFeatureGroups,
  createRecommendedSearchFeatures,
  featureNavigatorModes,
  getFeatureNavigatorCopy,
  mergeFeatureGroups,
} from "./featureNavigator.js";
import {
  createFeatureSearchDestinations,
  navigateToFeatureSearchDestination,
  revealRecommendedSearchFeature,
} from "./featureSearchDestinations.js";
import { createUnavailableSearchFeatures } from "./featureSearchAvailability.js";
import { filterManagedCatalog } from "./managedOptionsSearch.js";

const homeModes = Object.freeze({
  recommended: featureNavigatorModes.recommended,
  active: featureNavigatorModes.active,
  search: "search",
  category: "category",
});
let rememberedHomeCategoryId = null;
const managedCatalogByRoot = new WeakMap();
const searchControllerByRoot = new WeakMap();
const optionFeedbackState = createOptionFeedbackState();
let feedbackContextRevision = 0;
// Keep preset identity current even while the catalog is between mounts.
// This listener and the transient store live only as long as the document.
storageService.subscribe((changes, area) => {
  if (area !== "local" || !changes[getConst.environmentState]) return;
  feedbackContextRevision++;
  optionFeedbackState.setContext(changes[getConst.environmentState].newValue?.activeEnvironmentId);
});
subscribeToPopupState(() => optionFeedbackState.refresh());

async function prepareOptionFeedbackContext() {
  const revision = feedbackContextRevision;
  const stored = await storageService.get(getConst.environmentState);
  if (revision === feedbackContextRevision) {
    optionFeedbackState.setContext(stored[getConst.environmentState]?.activeEnvironmentId);
  }
}


function resetSearchUi(root) {
  searchControllerByRoot.get(root)?.abort();
  searchControllerByRoot.delete(root);
  delete root.dataset.searchMode;
  const searchField = root.querySelector("#searchField");
  if (searchField) searchField.value = "";
  const searchResults = root.querySelector("#settingsContainerSearch");
  if (searchResults) searchResults.innerHTML = "";
  const searchMessage = root.querySelector("#searchMessage");
  if (searchMessage) searchMessage.hidden = true;
}

function setHomeMode(root, mode) {
  root.dataset.homeMode = mode;
  resetSearchUi(root);
  root.querySelector("#settingsContainer")?.scrollTo?.({ top: 0 });
}

async function expandNecessarySection(root) {
  const { app_device } = appObject;

  const tabs = await messagingService.getCurrentTab();

  const currentUrl = tabs[0]?.url
    ? tabs[0]?.url
    : app_device === "phone"
      ? "https://m.youtube.com/"
      : "https://www.youtube.com/";

  if (currentUrl.includes(shortsPageUrlPart)) {
    root.dataset.displayingCategoryId = "shortsPage";
  } else if (currentUrl.includes(searchPageUrlPart)) {
    root.dataset.displayingCategoryId = "searchPage";
  } else if (currentUrl.includes(videoPageUrlPart)) {
    root.dataset.displayingCategoryId = "videoPage";
  } else if (currentUrl.includes(subscriptionsPageUrlPart)) {
    root.dataset.displayingCategoryId = "subscriptionsPage";
  } else if (
    currentUrl.includes(channelPageUrlPart1) ||
    currentUrl.includes(channelPageUrlPart2)
  ) {
    root.dataset.displayingCategoryId = "channelPage";
  } else if (
    currentUrl.includes(youPageUrlPart1) ||
    currentUrl.includes(youPageUrlPart2)
  ) {
    root.dataset.displayingCategoryId = "youPage";
  } else {
    root.dataset.displayingCategoryId = "homePage";
  }
}

function createOption(optionObject, optionsState = {}) {
  const optionName = getLocalizedOptionName(optionObject.name);
  const optionId = optionObject.id;
  const optionDefaultValue = optionObject.defaultValue;

  const optionParentWrapper = document.createElement("div");
  optionParentWrapper.classList.add("optionParentWrapper");

  const optionRow = document.createElement("div");
  optionRow.classList.add("ut-option-row", "ut-interactive");
  optionRow.dataset.featureId = optionId;

  // Wrap with label so can activate by click on name

  var label;

  if (optionObject.type === "color") {
    label = document.createElement("div");
  } else {
    label = document.createElement("label");
  }

  label.className = "ut-control-label";
  label.setAttribute("for", optionId);

  // Create option name

  const optionLabel = document.createElement("span");
  optionLabel.className = "ut-option-row__label";
  optionLabel.innerHTML = optionName;
  appendPlusOptionMarker(optionLabel, optionId);

  // Control Element

  let controlElement;

  if (optionObject.type === "checkbox") {
    const switchControl = document.createElement("span");
    switchControl.className = "ut-switch";

    const checkboxInput = document.createElement("input");
    checkboxInput.className = "ut-switch__input";
    checkboxInput.id = optionId;
    checkboxInput.setAttribute("type", "checkbox");

    const switchTrack = document.createElement("span");
    switchTrack.className = "ut-switch__track";

    switchControl.append(checkboxInput, switchTrack);

    controlElement = switchControl;

    checkboxInput.checked = optionsState[optionId] ?? optionDefaultValue;
  } else if (optionObject.type === "select") {
    const selectContainer = document.createElement("div");
    selectContainer.classList.add("ut-select-wrap");

    const select = document.createElement("select");
    select.classList.add("ut-select");
    select.dataset.variant = "compact";
    select.dataset.optionsControl = "select";
    select.id = optionObject.id;

    selectContainer.appendChild(select);

    controlElement = selectContainer;

    const buildSelectOptions = (selectValue) => {
      for (const selectOption of optionObject.selects) {
        var opt = document.createElement("option");
        opt.value = selectOption.id;
        opt.innerHTML = getLocalizedOptionName(selectOption.name);
        if (selectOption.id == selectValue) {
          opt.setAttribute("selected", "");
        }
        select.appendChild(opt);
      }
    };

    buildSelectOptions(optionsState[optionId] ?? optionDefaultValue);
  } else if (optionObject.type === "color") {
    const colorPickerWrapper = document.createElement("div");
    colorPickerWrapper.className = "colorPickerWrapper";

    const colorPickerInput = document.createElement("input");
    colorPickerInput.setAttribute("type", "color");
    colorPickerInput.id = optionId;

    const clearButton = document.createElement("button");
    clearButton.type = "button";
    clearButton.className = "ut-icon-button resetColorInput";
    clearButton.dataset.size = "sm";
    clearButton.setAttribute(
      "aria-label",
      getAccessibilityCopy(appObject.app_language).resetColor,
    );
    const clearIcon = document.createElement("i");
    clearIcon.className = "ut-close-icon";
    clearIcon.setAttribute("aria-hidden", "true");
    clearButton.append(clearIcon);

    colorPickerWrapper.appendChild(colorPickerInput);
    colorPickerWrapper.appendChild(clearButton);

    controlElement = colorPickerWrapper;

    const applyColorValue = (value) => {
      if (value != "default") {
        colorPickerInput.setAttribute("value", value);
      }
    };

    applyColorValue(optionsState[optionId] ?? "default");
  } else {
    controlElement = document.createElement("div");
  }

  label.appendChild(optionLabel);
  label.appendChild(controlElement);

  optionRow.appendChild(label);

  optionParentWrapper.appendChild(optionRow);

  const dependentGroup = createDependentOptionGroup({
    option: optionObject,
    master: optionRow,
    optionsState,
    renderOption: child => createOption(child, optionsState).optionEntity,
  });
  if (dependentGroup) return { optionEntity: dependentGroup };

  return { optionEntity: optionParentWrapper };
}

function setActiveCategory(root, categoryId) {
  root
    .querySelectorAll(".collapsibleSection")
    .forEach((section) => {
      section.classList.remove("ut-stack-lg");
      section.dataset.state = "inactive";
    });

  root
    .querySelectorAll(`.collapsibleSection[data-category-id="${categoryId}"]`)
    .forEach((section) => {
      section.classList.add("ut-stack-lg");
      section.dataset.state = "active";
    });
}

function readManagedBinding(binding, optionsState) {
  return binding.storage.path.reduce(
    (value, segment) => value?.[segment],
    optionsState,
  );
}

async function generateSettingsController(
  inputCategories,
  isSearch,
  root,
  signal,
  {
    includeHomeModes = false,
    homeControlsRoot = root,
    recommendedFeatures = [],
    onCategoryNavigationReady = null,
    navigate = null,
  } = {},
) {
  const { app_device } = appObject;
  const isControllerInactive = () => signal.aborted || !root.isConnected;

  await prepareOptionFeedbackContext();
  if (isControllerInactive()) return;
  let optionsState = { ...selectOptionsState() };
  const keywords = await optionsService.getMergedKeywords(optionsState);
  if (isControllerInactive()) return;

  const tabs = await messagingService.getCurrentTab();
  if (isControllerInactive()) return;

  const currentUrl = tabs[0]?.url
    ? tabs[0]?.url
    : app_device === "phone"
      ? "https://m.youtube.com/"
      : "https://www.youtube.com/";

  if (!isSearch) {
    await prepareActualSetting(currentUrl);
    if (isControllerInactive()) return;

    await expandNecessarySection(root);
    if (isControllerInactive()) return;
  }

  root.querySelector("#settingsContainerSearch").innerHTML = "";
  if (!isSearch) {
    root.querySelector("#settingsContainerDefault").innerHTML = "";
  }

  let categorySelect;
  let homeCategoryTrigger;
  let featureNavigatorOverlay;
  let featureNavigatorController;
  let featureGroups = [];
  if (includeHomeModes && rememberedHomeCategoryId === null) {
    rememberedHomeCategoryId = resolveRememberedHomeMode(
      selectNotSyncingState(),
    );
  }
  let selectedHomeCategoryId =
    rememberedHomeCategoryId ?? homeModes.recommended;
  let homeModeCopy = null;

  if (!isSearch) {
    const categorySelector = homeControlsRoot.querySelector(
      ".optionCategorySelector",
    );
    let selectContainer;

    if (includeHomeModes) {
      selectContainer = categorySelector.querySelector(
        "#homeCategorySelectContainer",
      );
      homeCategoryTrigger = categorySelector.querySelector(
        "#categorySelectTrigger",
      );
      featureNavigatorOverlay = root.querySelector(
        "#featureNavigatorOverlay",
      );

      if (
        !selectContainer ||
        !homeCategoryTrigger ||
        !featureNavigatorOverlay
      ) {
        throw new Error("Home category selector skeleton is missing");
      }
    } else {
      categorySelector.innerHTML = "";
      selectContainer = document.createElement("div");
      selectContainer.classList.add("categorySelectContainer", "ut-select-wrap");
      categorySelect = document.createElement("select");
      categorySelect.id = "categorySelect";
      categorySelect.classList.add(
        "categorySelect",
        "ut-select",
        "ut-form-control",
        "ut-form-state",
      );
      categorySelect.setAttribute(
        "aria-label",
        getFeatureNavigatorCopy(appObject.app_language).title,
      );

      selectContainer.append(categorySelect);
      categorySelector.appendChild(selectContainer);
    }

    if (includeHomeModes) {
      const navigatorCopy = getFeatureNavigatorCopy(appObject.app_language, {
        close: globalThis.UnTrapUiCopy.get("common.close"),
      });
      homeModeCopy = {
        recommended: getLocalizedNameByClass(
          ".homeMode-translate-recommended",
        ),
        recommendedSubtitle: getLocalizedNameByClass(
          ".homeMode-translate-recommended-subtitle",
        ),
        active: navigatorCopy.active,
        activeSubtitle: navigatorCopy.activeSubtitle,
        categorySubtitle: getLocalizedNameByClass(
          ".homeMode-translate-category-subtitle",
        ),
        noActive: navigatorCopy.noActive,
        navigator: navigatorCopy,
      };
      root.querySelector(".activeFeaturesEmpty").textContent =
        homeModeCopy.noActive;
      homeCategoryTrigger.querySelector(
        ".browserFeaturesButtonLabel",
      ).textContent = navigatorCopy.triggerLabel;
      homeCategoryTrigger.setAttribute("aria-label", navigatorCopy.title);
      homeCategoryTrigger.setAttribute("aria-expanded", "false");
    }
  }

  const filteredCategories = optionsService.filterCategories(
    inputCategories,
    keywords,
    optionsState,
  );

  const categoriesWithoutEmptySection = filteredCategories
    .map((category) => {
      const filteredCategoryGroups = category.categoryGroups.filter(
        (group) => Array.isArray(group.options) && group.options.length > 0,
      );

      return {
        ...category,
        categoryGroups: filteredCategoryGroups,
      };
    })
    .filter((category) => category.categoryGroups.length > 0);

  const interactionsContainer = root.querySelector(
    isSearch ? "#settingsContainerSearch" : "#settingsContainerDefault",
  );

  for (const category of categoriesWithoutEmptySection) {
    const categoryName = getLocalizedCategoryName(category.categoryName);

    if (!isSearch) {
      if (!includeHomeModes) {
        const categoryOption = document.createElement("option");
        categoryOption.value = category.categoryId;
        categoryOption.innerHTML = categoryName;
        categorySelect.appendChild(categoryOption);
      }
    }

    const categoryGroups = category.categoryGroups;
    const categoryId = category.categoryId;

    if (categoryGroups.length == 0) {
      continue;
    }

    const collapsibleSection = document.createElement("div");
    collapsibleSection.className = `collapsibleSection`;
    collapsibleSection.dataset.categoryId = categoryId;

    if (!isSearch && includeHomeModes) {
      const activeCategoryTitle = document.createElement("h2");
      activeCategoryTitle.className = "activeFeatureCategoryTitle";
      activeCategoryTitle.textContent = categoryName;
      collapsibleSection.appendChild(activeCategoryTitle);
    }

    if (isSearch) {
      collapsibleSection.classList.add("ut-stack-md");
      const collapsibleSectionTitle = document.createElement("div");
      collapsibleSectionTitle.className =
        "collapsibleSectionTitle";
      collapsibleSectionTitle.innerHTML = categoryName;
      collapsibleSection.appendChild(collapsibleSectionTitle);
    }

    for (const group of categoryGroups) {
      const groupObject = group;
      const groupOptions = groupObject.options;
      if (groupOptions.length == 0) {
        continue;
      }

      const collapsibleSectionBody = document.createElement("div");
      collapsibleSectionBody.className = "settingsGroup";

      if (isSearch || categoryGroups.length > 1) {
        const groupTitleWrapper = document.createElement("div");
        groupTitleWrapper.className = "ut-section-header settings-group-header";

        const titleGroup = document.createElement("div");
        titleGroup.className = "ut-section-title-group";

        const titleInner = document.createElement("div");
        titleInner.className = "ut-section-title-inner";

        const titleEl = document.createElement("p");
        titleEl.className = "ut-section-title settings-group-title ut-truncate";
        titleEl.innerHTML = getLocalizedGroupName(groupObject.groupName);

        titleInner.appendChild(titleEl);
        titleGroup.appendChild(titleInner);
        groupTitleWrapper.appendChild(titleGroup);

        collapsibleSectionBody.appendChild(groupTitleWrapper);
      }

      const settingsGroupBody = document.createElement("div");
      settingsGroupBody.className = "ut-option-group ut-settings-list";

      collapsibleSectionBody.appendChild(settingsGroupBody);

      for (const option in groupOptions) {
        const { optionEntity: optionRow } = createOption(
          groupOptions[option],
          optionsState,
        );

        settingsGroupBody.appendChild(optionRow);
      }

      splitDependentSettingsSurfaces(settingsGroupBody);

      collapsibleSection.appendChild(collapsibleSectionBody);
    }

    if (isSearch) {
      root
        .querySelector("#settingsContainerSearch")
        .appendChild(collapsibleSection);
    } else {
      root
        .querySelector("#settingsContainerDefault")
        .appendChild(collapsibleSection);
    }
  }

  if (!isSearch && includeHomeModes) {
    featureGroups = createFeatureGroups(categoriesWithoutEmptySection, {
      localizeCategory: getLocalizedCategoryName,
      localizeGroup: getLocalizedGroupName,
      localizeOption: getLocalizedOptionName,
    });
  }

  if (!isSearch) {
    const displayingCategoryId = includeHomeModes
      ? rememberedHomeCategoryId
      : root.dataset.displayingCategoryId;

    const clearFeatureReveal = () => {
      root
        .querySelectorAll("[data-feature-reveal]")
        .forEach((element) => delete element.dataset.featureReveal);
      root
        .querySelectorAll("[data-feature-highlight]")
        .forEach((element) => delete element.dataset.featureHighlight);
    };

    const revealFeature = (featureId) => {
      clearFeatureReveal();

      let target = [
        ...root.querySelectorAll(
          "#settingsContainerDefault [data-feature-id]",
        ),
      ].find((element) => element.dataset.featureId === featureId);
      if (!target) return;

      const hiddenDependent = target.closest('.ut-dependent-settings-group__region[inert], .ut-dependent-settings-group__item[hidden]');
      if (hiddenDependent) target = hiddenDependent.closest('.ut-dependent-settings-group').querySelector('.ut-option-row');

      target.dataset.featureHighlight = "true";
      target.tabIndex = -1;
      requestAnimationFrame(() => {
        target.scrollIntoView({
          block: "center",
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? "auto"
            : "smooth",
        });
        target.focus({ preventScroll: true });
      });
      setTimeout(
        () => delete target.dataset.featureHighlight,
        1800,
      );
    };

    const activateCategory = (
      categoryId,
      { featureId = null, rememberHomeMode = false } = {},
    ) => {
      clearFeatureReveal();
      if (includeHomeModes) {
        selectedHomeCategoryId = categoryId;
        rememberedHomeCategoryId = categoryId;
        const selectedCategoryName =
          categoryId === homeModes.recommended
            ? homeModeCopy.recommended
            : categoryId === homeModes.active
              ? homeModeCopy.active
              : featureGroups.find((group) => group.id === categoryId)?.title;
        const browserFeaturesButtonName = homeCategoryTrigger.querySelector(
          ".browserFeaturesButtonName",
        );
        const browserFeaturesPlusBadge = homeCategoryTrigger.querySelector(
          ".browserFeaturesPlusBadge",
        );
        if (browserFeaturesButtonName && selectedCategoryName) {
          browserFeaturesButtonName.textContent = selectedCategoryName;
        }
        const isPlusCatalog =
          categoryId !== homeModes.recommended &&
          categoryId !== homeModes.active;
        if (browserFeaturesPlusBadge) {
          browserFeaturesPlusBadge.hidden = !isPlusCatalog;
        }
        homeCategoryTrigger.toggleAttribute(
          "data-plus-context",
          isPlusCatalog,
        );
        if (rememberHomeMode) {
          saveRememberedHomeMode(storageMutations, categoryId).catch(
            (error) =>
              console.error("Unable to remember the UnTrap Home mode", error),
          );
        }
      } else {
        categorySelect.value = categoryId;
      }

      if (includeHomeModes && featureNavigatorController) {
        if (categoryId === homeModes.active) {
          featureNavigatorController.enterActiveMode();
        } else {
          featureNavigatorController.leaveActiveMode();
        }
      }

      if (includeHomeModes && categoryId === homeModes.recommended) {
        setHomeMode(root, homeModes.recommended);
        if (featureId) requestAnimationFrame(() =>
          revealRecommendedSearchFeature(root, featureId, signal));
        return;
      }

      if (includeHomeModes && categoryId === homeModes.active) {
        setHomeMode(root, homeModes.active);
        root.querySelector("#settingsContainer").scrollTop = 0;
        return;
      }

      root.dataset.displayingCategoryId = categoryId;

      if (includeHomeModes) {
        setHomeMode(root, homeModes.category);
      }

      setActiveCategory(root, categoryId);

      const scrollableDiv = root.querySelector("#settingsContainer");
      scrollableDiv.scrollTop = 0;
      if (featureId) {
        requestAnimationFrame(() => revealFeature(featureId));
      }
    };

    if (includeHomeModes) {
      featureNavigatorController = createFeatureNavigator({
        root,
        trigger: homeCategoryTrigger,
        overlay: featureNavigatorOverlay,
        groups: featureGroups,
        searchFeatures: [
          ...createRecommendedSearchFeatures(recommendedFeatures, featureGroups, homeModeCopy.recommended),
          ...(typeof navigate === "function" ? createFeatureSearchDestinations(getLocalizedNameByClass) : []),
        ],
        settingsState: optionsState,
        copy: homeModeCopy.navigator,
        getSelectedGroupId: () => selectedHomeCategoryId,
        onSelectGroup: (categoryId) =>
          activateCategory(categoryId, { rememberHomeMode: true }),
        onSelectFeature: (feature) => {
          if (navigateToFeatureSearchDestination(feature, navigate)) return;
          activateCategory(feature.categoryId, { featureId: feature.id });
        },
        recommendedFeatures,
        favoritesEnabled: false,
        signal,
      });

      subscribeToPopupState((state) => {
        const nextState = state.options;
        optionsState = nextState;
        featureNavigatorController.setSettingsState(nextState);
      }, { signal });
    } else {
      categorySelect.addEventListener(
        "change",
        () => {
          activateCategory(categorySelect.value);
          categorySelect.blur();
        },
        { signal },
      );
    }

    activateCategory(displayingCategoryId);
    onCategoryNavigationReady?.((categoryId) =>
      activateCategory(categoryId, { rememberHomeMode: true }),
    );
  }

  bindOptionChoiceControls({
    feedbackState: optionFeedbackState,
    root: interactionsContainer,
    onValueRendered: (id, value) => refreshDependentOptionGroups(interactionsContainer,
      key => key === id ? value : (selectOptionsState()[key] ?? findOptionById(key)?.defaultValue)),
    readValue: id => selectOptionsState()[id] ?? findOptionById(id)?.defaultValue,
    writeValue: (id, newValue) => updateOptionAndRefreshFlow({ id, newValue }),
    signal,
  });

  subscribeToPopupState(state => refreshDependentOptionGroups(interactionsContainer,
    id => state.options[id] ?? findOptionById(id)?.defaultValue), { signal });

  // Click on row with select
  const itemsWithSelect = interactionsContainer.querySelectorAll(
    ".ut-option-row:has(select)",
  );

  for (const index in itemsWithSelect) {
    const item = itemsWithSelect[index];

    if (!(item instanceof Element)) continue;

    item.addEventListener(
      "click",
      function (event) {
        showDropdownFromRow(event, item);
      },
      { signal },
    );
  }

  bindOptionColorControls({
    feedbackState: optionFeedbackState,
    root: interactionsContainer,
    readValue: id => selectOptionsState()[id] ?? "default",
    writeValue: (id, newValue) => updateOptionAndRefreshFlow({ id, newValue }),
    signal,
  });

  if (!isSearch && !signal.aborted) {
    const knownLocalOptionIds = getBundledLocalOptionIds();
    const managedCatalog = await optionsDomainV3Service.loadCatalog({
      locale: appObject.app_language,
      platform: isDesktop(currentUrl) ? "desktop" : "mobile",
      knownLocalOptionIds,
    });
    if (managedCatalog && !signal.aborted) {
      managedCatalogByRoot.set(root, managedCatalog);
      await bootstrapManagedOptionsCatalog(managedCatalog);
    }
    if (managedCatalog?.categories?.length && !signal.aborted) {
      const existingCategoryIds = new Set(
        categoriesWithoutEmptySection.map(category => category.categoryId),
      );
      await renderManagedOptions({
        root: root.querySelector("#settingsContainerDefault"),
        catalog: managedCatalog,
        readBinding: (binding) => readManagedBinding(binding, optionsState),
        writeControl: updateManagedOptionAndRefreshFlow,
        signal,
        onCategory(section, category) {
          section.dataset.source = "managed";
          if (includeHomeModes) {
            const activeCategoryTitle = document.createElement("h2");
            activeCategoryTitle.className = "activeFeatureCategoryTitle";
            activeCategoryTitle.textContent = category.label;
            section.prepend(activeCategoryTitle);
          }
          if (existingCategoryIds.has(category.id)) return;
          if (!includeHomeModes) {
            const option = document.createElement("option");
            option.value = category.id;
            option.textContent = category.label;
            categorySelect.appendChild(option);
          }
          existingCategoryIds.add(category.id);
        },
        onError: error => console.error("Managed options UI failed", error),
      });
      if (includeHomeModes && featureNavigatorController) {
        root
          .querySelectorAll("[data-options-domain-binding]")
          .forEach((element) => {
            element.dataset.featureId =
              element.dataset.optionsDomainBinding;
          });
        featureGroups = mergeFeatureGroups(
          featureGroups,
          createManagedFeatureGroups(managedCatalog),
        );
        featureNavigatorController.setGroups(featureGroups);
        featureNavigatorController.setSearchFeatures([
          ...createRecommendedSearchFeatures(recommendedFeatures, featureGroups, homeModeCopy.recommended),
          ...(typeof navigate === "function" ? createFeatureSearchDestinations(getLocalizedNameByClass) : []),
        ]);
      }
      setActiveCategory(root, root.dataset.displayingCategoryId);
    }
    if (includeHomeModes && featureNavigatorController && !isControllerInactive()) {
      try {
        const platform = isDesktop(currentUrl) ? "desktop" : "mobile";
        const [current, other] = await Promise.all([platform, platform === "mobile" ? "desktop" : "mobile"]
          .map((surface) => optionsDomainV3Service.loadCatalog({ locale: appObject.app_language, platform: surface })));
        if (current.releaseId !== managedCatalog?.releaseId) throw Error("Search catalog changed during render");
        const visibleOptionIds = [
          ...featureGroups.flatMap((category) => category.groups.flatMap((group) =>
            group.features.map((feature) => feature.storagePath?.[0] ?? feature.id))),
          ...recommendedFeatures.map((feature) => feature.id),
        ];
        const notices = createUnavailableSearchFeatures(current, other, { visibleOptionIds });
        if (!isControllerInactive()) featureNavigatorController.setSearchFeatures([
          ...createRecommendedSearchFeatures(recommendedFeatures, featureGroups, homeModeCopy.recommended),
          ...(typeof navigate === "function" ? createFeatureSearchDestinations(getLocalizedNameByClass) : []),
          ...notices,
        ]);
      } catch (error) {
        console.error("Unable to load settings search availability", error);
      }
    }
  }
}

async function findOptionsByQuery(searchQuery, root, signal) {
  const results = root.querySelector("#settingsContainerSearch");
  results.replaceChildren();
  const allOptions = getAllOptions(ACTUAL_CATEGORIES);
  const filteredOptions = searchOptions(allOptions, searchQuery);
  if (filteredOptions.length) {
    await generateSettingsController(
      recreateCascadeStructure(filteredOptions), true, root, signal);
  }
  if (signal.aborted || root.dataset.searchMode !== "active" ||
      root.querySelector("#searchField").value !== searchQuery) return;

  let catalog = managedCatalogByRoot.get(root);
  if (!catalog) {
    const currentUrl = await messagingService.getUrl();
    if (signal.aborted) return;
    catalog = await optionsDomainV3Service.loadCatalog({
      locale: appObject.app_language,
      platform: isDesktop(currentUrl) ? "desktop" : "mobile",
      knownLocalOptionIds: getBundledLocalOptionIds(),
    });
    if (catalog) managedCatalogByRoot.set(root, catalog);
  }
  if (signal.aborted || root.dataset.searchMode !== "active" ||
      root.querySelector("#searchField").value !== searchQuery) return;

  const matches = filterManagedCatalog(catalog, searchQuery);
  if (matches) {
    await renderManagedOptions({
      root: results,
      catalog: matches,
      readBinding: (binding) => readManagedBinding(binding, selectOptionsState()),
      writeControl: updateManagedOptionAndRefreshFlow,
      signal,
      onError: (error) => console.error("Managed options search failed", error),
    });
  }
  if (signal.aborted || root.dataset.searchMode !== "active" ||
      root.querySelector("#searchField").value !== searchQuery) return;
  root.querySelector("#searchMessage").hidden = Boolean(results.querySelector(
    ".ut-option-row"));
}

function activateSearchMode(searchQuery, root, signal) {
  searchControllerByRoot.get(root)?.abort();
  const request = new AbortController();
  signal.addEventListener("abort", () => request.abort(), { once: true });
  searchControllerByRoot.set(root, request);
  root.dataset.searchMode = "active";
  void findOptionsByQuery(searchQuery, root, request.signal).catch((error) =>
    console.error("Unable to search popup settings", error));
}

function disableSearchMode(
  root,
  signal,
  { includeHomeModes = false } = {},
) {
  searchControllerByRoot.get(root)?.abort();
  searchControllerByRoot.delete(root);
  if (includeHomeModes) {
    resetSearchUi(root);
    root.querySelector("#settingsContainer")?.scrollTo?.({ top: 0 });
    return;
  }

  generateSettingsController(ACTUAL_CATEGORIES, false, root, signal).then(
    () => {
      resetSearchUi(root);
      root.querySelector("#settingsContainer").scrollTop = 0;
    },
  );
}

export function mountOptionsExperience(
  root,
  signal,
  {
    includeHomeModes = false,
    homeControlsRoot = root,
    recommendedFeatures = [],
    onCategoryNavigationReady = null,
    navigate = null,
  } = {},
) {
  root.querySelector("#clearSearch").setAttribute("aria-label",
    getFeatureNavigatorCopy(appObject.app_language).clearSearch);
  let typingTimer;
  const doneTypingInterval = 500;

  void generateSettingsController(ACTUAL_CATEGORIES, false, root, signal, {
    includeHomeModes,
    homeControlsRoot,
    recommendedFeatures,
    onCategoryNavigationReady,
    navigate,
  }).catch((error) =>
    console.error("Unable to render popup settings", error),
  );

  clearAllErrors({ root, signal });

  root.querySelector("#searchField").addEventListener(
    "keyup",
    () => {
      clearTimeout(typingTimer);

      typingTimer = setTimeout(() => {
        root.querySelector("#searchMessage").hidden = true;
        const searchQuery = root.querySelector("#searchField").value;

        if (searchQuery.length == 0) {
          disableSearchMode(root, signal, { includeHomeModes });
        } else {
          activateSearchMode(searchQuery, root, signal);
        }
      }, doneTypingInterval);
    },
    { signal },
  );

  root.querySelector("#clearSearch").addEventListener(
    "click",
    () => {
      clearTimeout(typingTimer);
      disableSearchMode(root, signal, { includeHomeModes });
    },
    { signal },
  );

  signal.addEventListener("abort", () => clearTimeout(typingTimer), {
    once: true,
  });
}

export function createOptionsScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen ut-options-screen ut-stack-lg";

  root.id = "optionsScreen";
  root.innerHTML = htmlTemplates.optionsScreen;

  const optionsScreenController = new AbortController();
  const { signal } = optionsScreenController;

  async function mount() {
    const href = await messagingService.getUrl();
    if (signal.aborted) return;
    await prepareActualSetting(href);
    if (signal.aborted) return;
    mountOptionsExperience(root, signal);
    if (isAppSurface()) {
      watchOptionsCatalogContext({ href, signal,
        onChange: () => context.navigate("optionsScreen") });
    }
  }

  function unmount() {
    optionsScreenController.abort();
  }

  return {
    element: root,
    mount,
    unmount,
  };
}
