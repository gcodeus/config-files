/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export function getChangedValues(changes, storageKey, ...path) {
  const change = changes[storageKey];
  if (!change) return null;

  const newValue = change.newValue ?? {};
  const oldValue = change.oldValue ?? {};

  const getNestedValue = (obj, pathArray) => {
    return pathArray.reduce((current, key) => current?.[key], obj);
  };

  return {
    newValue: getNestedValue(newValue, path),
    oldValue: getNestedValue(oldValue, path),
  };
}
