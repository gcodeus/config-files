/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst } from "../../shared/constants/storageKeys.js";
import {
  listOfFilteringKeyWords,
  previousTerms,
} from "../constants/general-constants.js";

import { storageService } from "./storageService.js";

export const optionsService = {
  getClearCategories: function (categories) {
    return categories.filter(
      (item) => item.hasOwnProperty("categoryGroups") && item.categoryGroups,
    );
  },

  getMergedKeywords: async function (providedOptionsState = null) {
    const optionsState =
      providedOptionsState ??
      (await storageService.get(getConst.optionsState))[
        getConst.optionsState
      ] ??
      {};

    let mergedKeywords = [];

    for (let key in listOfFilteringKeyWords) {
      if (optionsState[key] === true) {
        mergedKeywords = mergedKeywords.concat(listOfFilteringKeyWords[key]);
      }
    }

    return mergedKeywords;
  },

  filterCategories: function (providedCategories, searchTerms, optionsState) {
    function getUniqueTerms(previousTerms, currentTerms) {
      return previousTerms.filter((term) => !currentTerms.includes(term));
    }

    function shouldExclude(obj, excludeTerm = null) {
      const isCheckbox =
        obj.type === "checkbox" &&
        (typeof obj.name === "object" || typeof obj.name === "string") &&
        obj.id !== undefined &&
        !obj.id.includes("exclude") &&
        typeof obj.defaultValue === "boolean";

      const isSelect =
        obj.type === "select" &&
        (typeof obj.name === "object" || typeof obj.name === "string") &&
        obj.id !== undefined &&
        !obj.id.includes("exclude") &&
        obj.defaultValue === "home" &&
        Array.isArray(obj.selects);

      const localizedName = typeof obj.name === "string" ? obj.name : obj.name?.en;
      const hasAnyTermInNameEn =
        localizedName &&
        typeof obj.id === "string" &&
        (excludeTerm
          ? obj.id.toLowerCase().includes(excludeTerm.toLowerCase())
          : searchTerms?.some((term) =>
              obj.id.toLowerCase().includes(term.toLowerCase()),
            ));

      return (isCheckbox || isSelect) && hasAnyTermInNameEn;
    }

    function filterRecursively(obj) {
      if (Array.isArray(obj)) {
        return obj
          .map((item) => filterRecursively(item))
          .filter((item) => item !== undefined);
      } else if (typeof obj === "object" && obj !== null) {
        const filteredObject = {};

        for (const key in obj) {
          if (obj.hasOwnProperty(key)) {
            const filteredValue = filterRecursively(obj[key]);
            if (filteredValue !== undefined) {
              filteredObject[key] = filteredValue;
            }
          }
        }

        if (shouldExclude(filteredObject)) {
          optionsState[filteredObject.id] = true;
          return undefined;
        }

        for (const excludeTerm in noLongerExcludedTerms) {
          if (
            shouldExclude(filteredObject, noLongerExcludedTerms[excludeTerm])
          ) {
            optionsState[filteredObject.id] = false;
          }
        }

        return Object.keys(filteredObject).length > 0
          ? filteredObject
          : undefined;
      }

      return obj;
    }

    const noLongerExcludedTerms = getUniqueTerms(
      previousTerms.value,
      searchTerms,
    );

    previousTerms.value = searchTerms;

    return filterRecursively(providedCategories);
  },
};
