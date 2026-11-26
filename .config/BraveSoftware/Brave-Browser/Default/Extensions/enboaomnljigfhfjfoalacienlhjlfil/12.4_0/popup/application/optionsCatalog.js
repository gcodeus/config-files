/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { ACTUAL_CATEGORIES } from "../constants/general-constants.js";
import { appObject } from "../scripts/appVars.js";
import { getNamesObjectFromScreenTraslation } from "../scripts/screenTranslation.js";

import { optionsService } from "../services/optionsService.js";
import "../../shared/options/optionsDomainV3Runtime.js";
import "../../shared/options/optionsBundleClient.js";

let bundledLoader;
let actualCategoriesContext = "";
let actualCategoriesRequest = null;
let actualCategoriesRequestId = 0;
let bundledLocalOptionIds = [];

function collectLocalOptionIds(categories) {
  const ids = new Set();
  const collect = (options) => {
    for (const option of options ?? []) {
      if (typeof option?.id === "string") ids.add(option.id);
      collect(option?.childOnOptions);
      collect(option?.childOffOptions);
    }
  };
  for (const category of categories ?? []) {
    if (typeof category?.id === "string") ids.add(category.id);
    for (const group of category?.categoryGroups ?? []) {
      collect(group?.options);
    }
  }
  return [...ids];
}

export function getBundledLocalOptionIds() {
  return [...bundledLocalOptionIds];
}

function getBundledLoader() {
  bundledLoader ??= globalThis.OptionsBundleClient.createLoader({
    browserApi: globalThis.browser ?? globalThis.chrome,
    runtime: globalThis.UnTrapShared.optionsDomainV3Runtime,
    productId: "untrap",
    gateCapabilityId: "untrap.runtime.managed",
    storageNamespace: "untrap_options_state",
  });
  return bundledLoader;
}

export function getLocalizedOptionName(optionObjectName) {
  if (typeof optionObjectName === "string") return optionObjectName;
  const { app_language } = appObject;

  if (optionObjectName.hasOwnProperty(app_language)) {
    return optionObjectName[app_language];
  } else if (optionObjectName.hasOwnProperty("en")) {
    return optionObjectName.en;
  } else {
    return optionObjectName;
  }
}

export function getLocalizedGroupName(groupObjectName) {
  if (typeof groupObjectName === "string") return groupObjectName;
  const { app_language } = appObject;

  if (groupObjectName.hasOwnProperty(app_language)) {
    return groupObjectName[app_language];
  } else if (groupObjectName.hasOwnProperty("en")) {
    return groupObjectName.en;
  } else {
    return groupObjectName;
  }
}

export function getLocalizedCategoryName(categoryObjectName) {
  if (typeof categoryObjectName === "string") return categoryObjectName;
  const { app_language } = appObject;

  if (categoryObjectName.hasOwnProperty(app_language)) {
    return categoryObjectName[app_language];
  } else if (categoryObjectName.hasOwnProperty("en")) {
    return categoryObjectName.en;
  } else {
    return categoryObjectName;
  }
}

export function getLocalizedNameByClass(className) {
  const { app_language } = appObject;

  const translation = getNamesObjectFromScreenTraslation(className);
  const nameObject = translation?.text ?? translation?.attrVal ?? {};

  if (nameObject.hasOwnProperty(app_language)) {
    return nameObject[app_language];
  } else if (nameObject.hasOwnProperty("en")) {
    return nameObject.en;
  } else {
    return "";
  }
}

export function getAllOptions(categories) {
  const allOptions = [];

  const globalOptions = categories.filter((item) => item.hasOwnProperty("id"));

  const filterActualCategories = optionsService.getClearCategories(categories);

  // Helper function to recursively collect options
  function collectOptions(options) {
    for (const option of options) {
      allOptions.push(option);

      // Check if the option has childOnOptions
      if (option.childOnOptions) {
        collectOptions(option.childOnOptions);
      }

      // Check if the option has childOffOptions
      if (option.childOffOptions) {
        collectOptions(option.childOffOptions);
      }
    }
  }

  // Loop through the categories
  for (const category of filterActualCategories) {
    for (const group of category.categoryGroups) {
      // Check if the group has "options"
      if (group.options) {
        collectOptions(group.options);
      }
    }
  }

  allOptions.push(...globalOptions);

  return allOptions;
}

export function findOptionById(id) {
  // Helper function to recursively find an option by ID

  const filterActualCategories =
    optionsService.getClearCategories(ACTUAL_CATEGORIES);

  function findOption(options) {
    for (const option of options) {
      // Check if the current option has the given ID
      if (option.id === id) {
        return option;
      }

      // Check if the option has childOnOptions
      if (option.childOnOptions) {
        const foundOption = findOption(option.childOnOptions);
        if (foundOption) {
          return foundOption;
        }
      }

      // Check if the option has childOffOptions
      if (option.childOffOptions) {
        const foundOption = findOption(option.childOffOptions);
        if (foundOption) {
          return foundOption;
        }
      }
    }

    // Return null if no element with the given ID is found
    return null;
  }

  // Loop through the categories
  for (const category of filterActualCategories) {
    for (const group of category.categoryGroups) {
      // Check if the group has "options"

      if (group.options) {
        const foundOption = findOption(group.options);
        if (foundOption) {
          return foundOption;
        }
      }
    }
  }

  return null; // Return null if no element with the given ID is found
}

export function isDesktop(href) {
  try {
    const url = new URL(href);
    if (url.protocol === "https:" || url.protocol === "http:") {
      if (url.hostname === "m.youtube.com") return false;
      if (url.hostname === "www.youtube.com" || url.hostname === "youtube.com") return true;
    }
  } catch {
    // Missing tab access and extension pages have no YouTube surface to select.
  }
  return appObject.app_device !== "phone";
}

export function isBrowserSafari() {
  let userAgent = window.navigator.userAgent;

  if (userAgent.includes("Safari") && !userAgent.includes("Chrome")) {
    return true;
  } else {
    return false;
  }
}

// MARK: - Search Methods

export function searchOptions(options, query) {
  // Split the query into words and convert them to lowercase
  const searchWords = query.toLowerCase().split(" ");

  // Filter the options array based on the search query
  const results = options.filter((option) => {
    if (
      option.hasOwnProperty("name") &&
      !option.hasOwnProperty("childOnOptions") &&
      !option.hasOwnProperty("childOffOptions")
    ) {
      const name = getLocalizedOptionName(option.name).toLowerCase(); // Use optional chaining

      // Check if all search words are present in the name
      return searchWords.every((word) => name && name.includes(word)); // Check if name is defined
    }
  });

  return results;
}

export function recreateCascadeStructure(options) {
  const recreatedCategories = [];

  const filterActualCategories =
    optionsService.getClearCategories(ACTUAL_CATEGORIES);

  for (const category of filterActualCategories) {
    const recreatedCategory = {
      categoryName: category.categoryName,
      categoryId: category.categoryId,
      categoryGroups: [],
    };

    for (const group of category.categoryGroups) {
      if (!group?.hasOwnProperty("options")) continue;

      const recreatedGroup = {
        groupName: group.groupName,
        groupId: group.groupId,
        parentCategoryId: group.parentCategoryId,
        options: [],
      };

      for (const option of group.options) {
        if (options.some((selectedOption) => selectedOption.id === option.id)) {
          recreatedGroup.options.push(option);
        }

        // Check childOffOptions

        if (option.hasOwnProperty("childOffOptions")) {
          for (const childOption of option.childOffOptions) {
            if (
              options.some(
                (selectedOption) => selectedOption.id === childOption.id,
              )
            ) {
              recreatedGroup.options.push(childOption);
            }
          }
        }

        // Check childOnOptions

        if (option.hasOwnProperty("childOnOptions")) {
          for (const childOption of option.childOnOptions) {
            if (
              options.some(
                (selectedOption) => selectedOption.id === childOption.id,
              )
            ) {
              recreatedGroup.options.push(childOption);
            }
          }
        }
      }

      if (recreatedGroup.options.length > 0) {
        recreatedCategory.categoryGroups.push(recreatedGroup);
      }
    }

    if (recreatedCategory.categoryGroups.length > 0) {
      recreatedCategories.push(recreatedCategory);
    }
  }

  return recreatedCategories;
}

// MARK: - Prepare Options For Popup

export async function loadBundledOptionsProjection({
  locale = appObject.app_language,
  platform = "desktop",
} = {}) {
  const catalog = await getBundledLoader().loadCatalog({ locale, platform });
  return {
    catalog,
    categories: globalThis.OptionsBundleClient.projectPopupCategories(catalog),
    remoteOptionsData: globalThis.OptionsBundleClient.projectRuntimeData(catalog),
  };
}

export async function prepareActualSetting(href) {
  const platform = isDesktop(href) ? "desktop" : "mobile";
  const locale = appObject.app_language;
  const context = `${locale}:${platform}`;

  if (actualCategoriesRequest?.context === context) {
    return actualCategoriesRequest.promise;
  }

  if (ACTUAL_CATEGORIES.length > 0 && actualCategoriesContext === context) {
    // A screen for the previous locale may still be loading after it was
    // unmounted. Invalidate that request so it cannot replace this catalog.
    actualCategoriesRequestId += 1;
    actualCategoriesRequest = null;
    return false;
  }

  const requestId = ++actualCategoriesRequestId;
  const promise = loadBundledOptionsProjection({ locale, platform })
    .then(({ categories }) => {
      if (
        requestId !== actualCategoriesRequestId ||
        appObject.app_language !== locale
      ) {
        return false;
      }

      bundledLocalOptionIds = collectLocalOptionIds(categories);
      ACTUAL_CATEGORIES.length = 0;
      ACTUAL_CATEGORIES.push(...categories.filter(
        (category) => !(isBrowserSafari() && category.categoryId === "embed"),
      ));
      actualCategoriesContext = context;
      return true;
    })
    .finally(() => {
      if (actualCategoriesRequest?.id === requestId) {
        actualCategoriesRequest = null;
      }
    });

  actualCategoriesRequest = { id: requestId, context, promise };
  return promise;
}

export function findOptionInCategories(categories, targetId, is_mobile) {
  function searchInOptions(options, categoryId) {
    for (const option of options) {
      if ((option.id ?? option.settings_id) === targetId) {
        return { category_id: categoryId, type: option.type };
      }
      if (option.childOnOptions) {
        const found = searchInOptions(option.childOnOptions, categoryId);
        if (found) return found;
      }
      if (option.childOffOptions) {
        const found = searchInOptions(option.childOffOptions, categoryId);
        if (found) return found;
      }
    }
    return null;
  }

  const groupsKey = is_mobile
    ? "categoryMobileGroups"
    : "categoryDesktopGroups";

  for (const category of categories) {
    if (category[groupsKey]) {
      for (const group of category[groupsKey]) {
        if (group.options) {
          const found = searchInOptions(group.options, category.categoryId);
          if (found) return found;
        }
      }
    }
  }
  return null;
}
