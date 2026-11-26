/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import {
  getConstNotSyncing,
  getConst,
} from "../../../shared/constants/storageKeys.js";
import { appendPlusOptionMarker } from "../../application/plusOptionMarker.js";
import { htmlTemplates } from "../../constants/html-templates.js";
import {
  ACTUAL_CATEGORIES,
  listOfFilteringKeyWords,
} from "../../constants/general-constants.js";
import {
  globalMainOptionList,
  optimizeOptionList,
} from "../../constants/main-options-list.js";
import { reviewLinks } from "../../constants/review-links.js";
import { defaultValuesArray } from "../../../shared/constants/styles.js";

import {
  clearAllErrors,
} from "../../scripts/extensionHelpers.js";
import { appObject } from "../../scripts/appVars.js";
import {
  getDaysDifference,
  leaveReviewHandler,
} from "../../scripts/domainHelpers.js";
import {
  isBrowserSafari,
  isDesktop,
  findOptionById,
  getAllOptions,
  getLocalizedOptionName,
  prepareActualSetting,
  getLocalizedCategoryName,
  getLocalizedNameByClass,
} from "../../application/optionsCatalog.js";
import { showDropdownFromRow } from "../../../shared/utils/domUtils.js";
import { translateScreens } from "../../scripts/screenTranslation.js";
import {
  createReviewDismissalPlan,
  isReviewCooldownActive,
  isReviewPromptPermanentlyDismissed,
  isReviewReminderDue,
  shouldDisplayReviewPrompt,
} from "./reviewPromptState.js";
import { mountReviewPromptCard } from "./reviewPromptView.js";

import { storageMutations } from "../../core/storageContext.js";

import { initStateService } from "../../services/initStateService.js";

import {
  initKeywordsFlow,
  updateFilteringOptionAndRefreshFlow,
  updateOptionAndRefreshFlow,
} from "../../application/optionsFlow.js";
import { createUiActionHandler } from "../../application/uiAction.js";
import { optionsService } from "../../services/optionsService.js";
import { messagingService } from "../../services/messagingService.js";
import { isAppSurface } from "../../application/appMode.js";
import { watchOptionsCatalogContext } from "../../application/optionsCatalogContext.js";
import { mountOptionsExperience } from "../options/options.js";
import {
  selectExtensionUiState,
  selectNotSyncingState,
  selectOptionsState,
  subscribeToPopupState,
} from "../../state/popupStateSelectors.js";
import { mountEnvironmentSwitcher } from "./environmentSwitcher.js";
import { getRecommendedSectionLinkCopy } from "./recommendedSectionLinkCopy.js";
import { describeRecommendedFeature } from "../options/featureNavigator.js";

let reviewPromptDismissedForPopupSession = false;
const REVIEW_PROMPT_DESIGN_PREVIEW_ENABLED = false;

function syncCategoryVisibility(header) {
  const collapsed = header.getAttribute("aria-expanded") !== "true";
  header.nextElementSibling.hidden = collapsed;
}

// Forces Safari to rebuild its click hit-test, keeping the view at the top.
// Problem: after the popup height changes, Safari keeps a stale hit-test, so
// clicks land on the wrong row until the user scrolls.
function nudgeSafariScroll() {
  requestAnimationFrame(() => {
    document.body.scrollTop = 1;
    document.body.scrollTop = 0;
  });
}

function recommendedOptionsForGroup(groupItem, platform) {
  const optionIds =
    platform === "mobile"
      ? groupItem.options.mobileOptionsIdList
      : groupItem.options.desktopOptionsIdList;
  return optionIds
    .map(
      (id) =>
        findOptionById(id) ??
        globalMainOptionList.find((option) => option.id === id) ??
        null,
    )
    .filter(
      (option) =>
        option !== null &&
        (option.type === "checkbox" || option.type === "select"),
    );
}

function recommendedFeaturesForPlatform(platform) {
  return optimizeOptionList.flatMap((groupItem) =>
    recommendedOptionsForGroup(groupItem, platform).map((option) => describeRecommendedFeature(option, {
      localizeClass: getLocalizedNameByClass,
      localizeOption: getLocalizedOptionName,
    })),
  );
}

async function generateOptimizeOptionsController(
  root,
  signal,
  { onOpenCategory = () => {}, platform } = {},
) {
  const optionsState = selectOptionsState();

  const filterActualCategories =
    optionsService.getClearCategories(ACTUAL_CATEGORIES);

  const extensionUiState = selectExtensionUiState();
  const sectionsExpand =
    extensionUiState[getConst.optimizeSectionsExpand] ?? {};

  const container = root.querySelector(".optimizeOptionsContainer");
  container.innerHTML = "";
  const controlDefaults = new Map();

  for (const groupItem of optimizeOptionList) {
    let groupName = "";
    let category = null;

    if (groupItem.className) {
      groupName = getLocalizedNameByClass(groupItem.className);
    } else {
      category = filterActualCategories.find(
        (item) => item.categoryId === groupItem.groupName,
      );
      const currentGroupName = category?.categoryName ?? "";
      groupName = getLocalizedCategoryName(currentGroupName);
    }

    const optionObjects = recommendedOptionsForGroup(groupItem, platform);

    if (optionObjects.length === 0) continue;

    const section = document.createElement("div");
    section.classList.add("optimizeOptionsSection");
    section.dataset.groupId = groupItem.groupName;

    const header = document.createElement("button");
    header.type = "button";
    header.className = "ut-category-header";
    header.setAttribute("aria-expanded", "false");

    const titleGroup = document.createElement("span");
    titleGroup.className = "ut-category-header__title";

    const titleInner = document.createElement("span");
    titleInner.className = "ut-category-header__title";

    const titleEl = document.createElement("span");
    titleEl.className = "ut-category-header__label";
    titleEl.textContent = groupName;

    const arrowEl = document.createElement("i");
    arrowEl.className = "fa-solid fa-chevron-down ut-category-header__chevron";

    titleInner.appendChild(titleEl);
    if (groupItem.groupName === "Tweaks") {
      const plusBadge = document.createElement("span");
      plusBadge.className = "ut-action-card__badge ut-badge tweaksPlusBadge";
      plusBadge.textContent = "Pro";
      plusBadge.dataset.variant = "plus";
      titleInner.appendChild(plusBadge);
    }
    titleGroup.appendChild(titleInner);
    header.append(titleGroup, arrowEl);

    const body = document.createElement("div");
    body.className = "optimizeOptionsSectionBody ut-feature-group";
    body.dataset.state = "active";
    body.id = `recommended-options-${container.children.length}`;
    header.setAttribute("aria-controls", body.id);

    for (const optObj of optionObjects) {
      controlDefaults.set(optObj.id, optObj.defaultValue);
      const optionRow = document.createElement("div");
      optionRow.className = "ut-option-row ut-feature-group__item";
      optionRow.dataset.recommendedFeatureId = optObj.id;

      const labelEl = document.createElement("label");
      labelEl.className = "ut-quick-toggle-row";
      labelEl.setAttribute("for", optObj.id);

      const optionLabel = document.createElement("span");
      if ("labelClass" in optObj) {
        optionLabel.className = `optionLabel ${optObj.labelClass}`;
      } else {
        optionLabel.className = "ut-quick-toggle-row__text";
        optionLabel.textContent = getLocalizedOptionName(optObj.name);
      }

      const labelContent = document.createElement("span");
      labelContent.className = "ut-quick-toggle-row__label";
      labelContent.appendChild(optionLabel);
      if (groupItem.groupName === "Tweaks") appendPlusOptionMarker(labelContent, optObj.id);

      if (optObj.badgeClass) {
        const optionBadge = document.createElement("span");
        optionBadge.className = `ut-badge optionBadge ${optObj.badgeClass}`;
        optionBadge.dataset.variant = optObj.badgeVariant;
        labelContent.appendChild(optionBadge);
      }

      if (optObj.type === "checkbox") {
        const switchRow = document.createElement("div");
        switchRow.className = "ut-switch-row";

        const switchControl = document.createElement("span");
        switchControl.className = "ut-switch";
        switchControl.dataset.appearance = "settings";

        const checkboxInput = document.createElement("input");
        checkboxInput.className = "ut-switch__input";
        checkboxInput.setAttribute("type", "checkbox");
        checkboxInput.id = optObj.id;
        checkboxInput.checked = optionsState[optObj.id] ?? optObj.defaultValue;

        const switchTrack = document.createElement("span");
        switchTrack.className = "ut-switch__track";

        switchControl.append(checkboxInput, switchTrack);
        labelEl.appendChild(labelContent);
        labelEl.appendChild(switchControl);
        switchRow.appendChild(labelEl);
        optionRow.appendChild(switchRow);
      } else if (optObj.type === "select") {
        const selectContainer = document.createElement("div");
        selectContainer.className = "ut-select-wrap";

        const selectEl = document.createElement("select");
        selectEl.className = "ut-select";
        selectEl.dataset.variant = "compact";
        selectEl.dataset.optionsControl = "select";
        selectEl.id = optObj.id;
        selectEl.dataset.defaultValue = optObj.defaultValue;

        const currentValue = optionsState[optObj.id] ?? optObj.defaultValue;
        for (const selectOption of optObj.selects) {
          const optionEl = document.createElement("option");
          optionEl.value = selectOption.value ?? selectOption.id;
          if (optionEl.value === String(currentValue)) {
            optionEl.setAttribute("selected", "");
          }
          if (selectOption.labelClass) {
            optionEl.className = selectOption.labelClass;
          } else {
            optionEl.textContent =
              selectOption.text ?? getLocalizedOptionName(selectOption.name);
          }
          selectEl.appendChild(optionEl);
        }

        selectContainer.appendChild(selectEl);
        labelEl.appendChild(labelContent);
        labelEl.appendChild(selectContainer);
        optionRow.appendChild(labelEl);
      }

      body.appendChild(optionRow);
    }

    section.appendChild(header);
    section.appendChild(body);
    const previewIds = new Set(optionObjects.map(option => option.id));
    const totalOptions = category ? new Set([
      ...getAllOptions([category]).map(option => option.id).filter(Boolean),
      ...previewIds,
    ]).size : previewIds.size;
    if (category && totalOptions > previewIds.size) {
      const moreButton = document.createElement("a");
      moreButton.href = "#optionsScreen";
      moreButton.className = "ut-link-button ut-see-all-action recommendedSectionMore";
      moreButton.textContent = getRecommendedSectionLinkCopy(
        appObject.app_language,
        {
          count: totalOptions,
          category: groupName,
        },
      );

      const arrow = document.createElement("span");
      arrow.className = "recommendedSectionMoreArrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "→";
      moreButton.appendChild(arrow);
      moreButton.addEventListener(
        "click",
        (event) => { event.preventDefault(); onOpenCategory(groupItem.groupName); },
        { signal },
      );
      titleEl.id = `${body.id}-title`;
      moreButton.setAttribute("aria-describedby", titleEl.id);
      body.appendChild(moreButton);
    }
    container.appendChild(section);
  }

  let previousOptions = optionsState;
  subscribeToPopupState((state) => {
    if (state.options === previousOptions) return;
    const previous = previousOptions;
    previousOptions = state.options;
    for (const [id, defaultValue] of controlDefaults) {
      if ((state.options[id] ?? defaultValue) === (previous[id] ?? defaultValue)) continue;
      const control = container.querySelector(`[id="${id}"]`);
      if (!control) continue;
      const value = state.options[id] ?? defaultValue;
      if (control.type === "checkbox") control.checked = Boolean(value);
      else control.value = String(value);
    }
  }, { signal });

  translateScreens();

  container
    .querySelectorAll(".optimizeOptionsSection")
    .forEach((section) => {
      const groupId = section.dataset.groupId;
      const stored = sectionsExpand[groupId];
      const shouldExpand = stored !== false;
      const header = section.querySelector(".ut-category-header");
      header.setAttribute("aria-expanded", String(shouldExpand));
      syncCategoryVisibility(header);
    });

  container.querySelectorAll(".ut-category-header").forEach((header) => {
    header.addEventListener(
      "click",
      createUiActionHandler(async () => {
        const isExpanded = header.getAttribute("aria-expanded") !== "true";
        header.setAttribute("aria-expanded", String(isExpanded));
        syncCategoryVisibility(header);

        const expandState = {};
        container.querySelectorAll(".optimizeOptionsSection").forEach((sec) => {
          const isExpanded = sec
            .querySelector(".ut-category-header")
            .getAttribute("aria-expanded") === "true";
          expandState[sec.dataset.groupId] = isExpanded;
        });

        await storageMutations.setUiPreference(
          getConst.optimizeSectionsExpand,
          expandState,
        );
      }, { label: "Unable to save the UnTrap section state" }),
      { signal },
    );
  });

  container
    .querySelectorAll(".ut-option-row:has(.ut-switch__input)")
    .forEach((optionRow) => {
      optionRow.addEventListener(
        "click",
        createUiActionHandler(async (event) => {
          event.preventDefault();
          if (optionRow.dataset.runtimePending === "true") return;
          optionRow.dataset.runtimePending = "true";
          try {
          const checkbox = optionRow.querySelector(".ut-switch__input");
          if (!checkbox) return;

          const currentOption =
            findOptionById(checkbox.id) ??
            globalMainOptionList.find((g) => g.id === checkbox.id);
          if (!currentOption || currentOption.defaultValue == null) return;

          const status =
            selectOptionsState()[checkbox.id] ?? currentOption.defaultValue;
          const nextValue = !status;
          checkbox.checked = nextValue;
          // preventDefault() makes Safari restore the checkbox's native value
          // after this listener returns. Reassert the optimistic value after
          // dispatch so the switch does not appear stuck in one direction.
          queueMicrotask(() => {
            if (optionRow.dataset.runtimePending === "true") {
              checkbox.checked = nextValue;
            }
          });

          try {
            await updateOptionAndRefreshFlow({
              id: checkbox.id,
              newValue: nextValue,
            });

            if (currentOption && currentOption.id.includes("_global_")) {
              if (currentOption.callback) {
                await currentOption.callback(nextValue);
              }
            }

            checkbox.checked = nextValue;
          } catch (error) {
            // Saving may succeed before page acknowledgement fails. Render the
            // store's committed (or rolled back) value, not the pre-click DOM.
            checkbox.checked = Boolean(
              selectOptionsState()[checkbox.id] ?? currentOption.defaultValue,
            );
            throw error;
          }
          } finally {
            delete optionRow.dataset.runtimePending;
          }
        }, { label: "Unable to update the UnTrap option" }),
        { signal },
      );
    });

  container
    .querySelectorAll('.ut-select[data-options-control="select"]')
    .forEach((selectEl) => {
    selectEl.addEventListener(
      "change",
      createUiActionHandler(async () => {
        if (selectEl.dataset.runtimePending === "true") return;
        selectEl.dataset.runtimePending = "true";
        selectEl.disabled = true;
        try {
        const optObj =
          findOptionById(selectEl.id) ??
          globalMainOptionList.find((option) => option.id === selectEl.id);
        if (!optObj) return;

        await updateOptionAndRefreshFlow({
          id: selectEl.id,
          newValue: selectEl.value,
        });

        if (optObj.id.includes("_global_") && optObj.callback) {
          await optObj.callback(selectEl.value);
        }

        } finally {
          delete selectEl.dataset.runtimePending;
          selectEl.disabled = false;
        }
      }, { label: "Unable to update the selected UnTrap option" }),
      { signal },
    );
  });

  container
    .querySelectorAll(
      '.ut-option-row:has(.ut-select[data-options-control="select"])',
    )
    .forEach((optionRow) => {
      optionRow.addEventListener(
        "click",
        (event) => showDropdownFromRow(event, optionRow),
        { signal },
      );
    });

  if (isBrowserSafari()) {
    nudgeSafariScroll();
  }
}

function setupReviewPrompt({ root, signal }) {
  const { app_browser } = appObject;
  const { card, dismissButton, reviewButton } = mountReviewPromptCard({
    root,
    locale: appObject.app_language,
  });

  const state = {
    eligible: false,
    promptVisible: false,
    dismissedForSession: reviewPromptDismissedForPopupSession,
    reviewCompleted: false,
    cooldownActive: false,
    permanentlyDismissed: false,
  };

  reviewButton.dataset.reviewUrl =
    reviewLinks[app_browser] ?? reviewLinks.chrome;

  function hasCompetingOverlayOpen() {
    return document.querySelector(
      '.ut-overlay[data-state="opening"], .ut-overlay[data-state="open"]',
    ) !== null;
  }
    
  function renderPrompt() {
    const competingOverlayOpen = hasCompetingOverlayOpen();
    const eligiblePromptVisible = shouldDisplayReviewPrompt({
      ...state,
      competingOverlayOpen,
    });
    state.promptVisible = REVIEW_PROMPT_DESIGN_PREVIEW_ENABLED
      ? !state.dismissedForSession && !competingOverlayOpen
      : eligiblePromptVisible;

    const nextState = state.promptVisible ? "visible" : "hidden";
    // Avoid writing identical attributes: the overlay observer watches
    // `data-state`, so unconditional writes create a MutationObserver hot
    // loop whenever the drawer or a select opens (100% CPU / frozen popup).
    if (card.dataset.state !== nextState) {
      card.dataset.state = nextState;
    }
    const hasVisibleAttribute = root.hasAttribute("data-review-prompt-visible");
    if (hasVisibleAttribute !== state.promptVisible) {
      root.toggleAttribute("data-review-prompt-visible", state.promptVisible);
    }
  }

  function dismissPromptForSession() {
    state.dismissedForSession = true;
    reviewPromptDismissedForPopupSession = true;
  }

  async function dismissReviewPrompt() {
    if (!state.promptVisible) return;

    dismissPromptForSession();
    renderPrompt();

    const notSyncingState = selectNotSyncingState();
    const plan = createReviewDismissalPlan(
      notSyncingState[getConstNotSyncing.reviewPromptDismissCount],
    );

    await storageMutations.setLocalPreference(
      getConstNotSyncing.askAgainDate,
      plan.remindAfter,
    );
    await storageMutations.setLocalPreference(
      getConstNotSyncing.reviewPromptDismissCount,
      plan.dismissCount,
    );
  }

  async function rateUnTrap(event) {
    if (!state.promptVisible) return;

    dismissPromptForSession();
    state.reviewCompleted = true;
    renderPrompt();
    await leaveReviewHandler(event);
  }

  reviewButton.addEventListener(
    "click",
    (event) => {
      void rateUnTrap(event).catch((error) => {
        console.error("Opening review page failed", error);
      });
    },
    { signal },
  );

  dismissButton.addEventListener(
    "click",
    () => {
      void dismissReviewPrompt().catch((error) => {
        console.error("Saving review reminder failed", error);
      });
    },
    { signal },
  );

  const overlayObserver = new MutationObserver(() => {
    renderPrompt();
  });

  const app = document.querySelector("#app");
  if (app) {
    overlayObserver.observe(app, {
      attributes: true,
      attributeFilter: ["data-state"],
      subtree: true,
    });
  }

  if (REVIEW_PROMPT_DESIGN_PREVIEW_ENABLED) {
    renderPrompt();
  }

  async function refreshEligibility() {
    const notSyncingState = selectNotSyncingState();

    if (signal.aborted) return;

    const reviewReminder =
      notSyncingState[getConstNotSyncing.askAgainDate];
    state.permanentlyDismissed = isReviewPromptPermanentlyDismissed(
      notSyncingState[getConstNotSyncing.reviewPromptDismissCount],
    );
    const reminderDue =
      !state.permanentlyDismissed && isReviewReminderDue(reviewReminder);
    state.reviewCompleted = reminderDue
      ? false
      : Boolean(notSyncingState[getConstNotSyncing.leaveReviewVisited]);
    state.cooldownActive =
      !state.permanentlyDismissed && isReviewCooldownActive(reviewReminder);
    state.eligible =
      !state.permanentlyDismissed &&
      (reminderDue || (await checkReviewActivityEligibility(notSyncingState)));

    if (signal.aborted) return;

    renderPrompt();
  }

  return {
    refreshEligibility,
    cleanup() {
      overlayObserver.disconnect();
    },
  };
}

async function checkReviewActivityEligibility(notSyncingState) {
  const leaveReviewVisited =
    notSyncingState[getConstNotSyncing.leaveReviewVisited];

  if (leaveReviewVisited) return false;

  const initExtensionDateValue =
    notSyncingState[getConstNotSyncing.initExtensionDate] ?? "";
  const popupOpened = notSyncingState[getConstNotSyncing.popupOpened] ?? 0;

  const today = new Date().toLocaleDateString("uk-UA");
  const daysSinceInstall = initExtensionDateValue
    ? getDaysDifference(initExtensionDateValue, today)
    : 0;

  const optionsState = selectOptionsState();

  const defaultIds = defaultValuesArray.map((item) => item.id);
  const enabledOptions = Object.keys(optionsState).filter(
    (key) => !defaultIds.includes(key),
  ).length;

  return daysSinceInstall >= 5 && popupOpened >= 5 && enabledOptions >= 8;
}

export function createMainScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen ut-options-screen";
  root.id = "mainScreen";
  root.innerHTML = htmlTemplates.mainScreen;
  const homeModeSelector = root.querySelector(".homeModeSelector");
  const mainScreenController = new AbortController();
  const { signal } = mainScreenController;
  let reviewPromptController = null;
  let homeControlsRoot = root;
  let openOptionsCategory = null;
  let pendingOptionsCategoryId = null;

  function openRecommendedCategory(categoryId) {
    if (openOptionsCategory) {
      openOptionsCategory(categoryId);
      return;
    }
    pendingOptionsCategoryId = categoryId;
  }

  function mountHomeControls() {
    const slot = document.querySelector(".header-home-controls-slot");
    if (!slot || !homeModeSelector) return;
    slot.replaceChildren(homeModeSelector);
    homeControlsRoot = slot;
  }

  function restoreHomeControls() {
    if (homeModeSelector && !root.contains(homeModeSelector)) {
      root.prepend(homeModeSelector);
    }
    homeControlsRoot = root;
  }

  async function mount() {
    mountHomeControls();
    const environmentSwitcherReady = mountEnvironmentSwitcher({
      root: homeControlsRoot,
      signal,
      navigate: context.navigate,
    }).catch((error) => {
      console.error("Unable to mount Preset switcher", error);
    });
    const optionsHref = await messagingService.getUrl();
    if (signal.aborted) return;
    await prepareActualSetting(optionsHref);
    if (signal.aborted) return;
    const platform = isDesktop(optionsHref) ? "desktop" : "mobile";

    initKeywordsFlow();
    generateOptimizeOptionsController(root, signal, {
      onOpenCategory: openRecommendedCategory,
      platform,
    });
    mountOptionsExperience(root, signal, {
      navigate: context.navigate,
      homeControlsRoot,
      includeHomeModes: true,
      recommendedFeatures: recommendedFeaturesForPlatform(platform),
      onCategoryNavigationReady(navigateToCategory) {
        openOptionsCategory = navigateToCategory;
        if (pendingOptionsCategoryId) {
          openOptionsCategory(pendingOptionsCategoryId);
          pendingOptionsCategoryId = null;
        }
      },
    });
    await environmentSwitcherReady;
    if (signal.aborted) return;
    if (isAppSurface()) {
      watchOptionsCatalogContext({
        href: optionsHref,
        signal,
        onChange: () => context.navigate("mainScreen"),
      });
    }
    reviewPromptController = setupReviewPrompt({ root, signal });
    reviewPromptController.refreshEligibility().catch((error) => {
      console.error("Review prompt eligibility failed", error);
    });

    clearAllErrors({ root, signal });

    if (!isBrowserSafari()) {
      initStateService.setProStatusToHtml();
    }

    root.querySelectorAll(".ut-option-row:has(select)").forEach((item) => {
      item.addEventListener(
        "click",
        (event) => showDropdownFromRow(event, item),
        { signal },
      );
    });
  }

  function unmount() {
    restoreHomeControls();
    mainScreenController.abort();
    reviewPromptController?.cleanup();
  }

  return {
    element: root,
    mount,
    unmount,
  };
}
