/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { compileRuntimeStyles } from "../foundation/runtime/runtimeStyles.js";

import { flagsIdArray } from "../constants/flags.js";
import { CURRENT_RUNTIME_SNAPSHOT_SCHEMA_VERSION } from "../lifecycle/lifecycleConstants.js";

function isObject(value) {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

export const processRuntimeStyles = compileRuntimeStyles;

function appendStyleValues(target, values) {
  for (const value of values ?? []) {
    if (typeof value === "string" && value) {
      target.add(value);
    }
  }
}

function valueAtPath(value, path) {
  if (!Array.isArray(path)) return undefined;
  return path.reduce((current, segment) => current?.[segment], value);
}

function predicateMatches(predicate, value) {
  if (predicate?.operator === "truthy") return Boolean(value);
  if (predicate?.operator === "equals") return Object.is(value, predicate.value);
  return false;
}

function effectsEnabled(item, optionsState) {
  return (item.managed_relations ?? []).every((relation) =>
    predicateMatches(
      relation?.predicate,
      valueAtPath(optionsState, relation?.sourcePath),
    ));
}

function appendSelectedStyle({
  target,
  style,
  item,
  optionsState,
  settingsStylesArray,
  findOptionDefinition,
}) {
  if (style.id !== optionsState[item.settings_id]) return;

  if (!isObject(style.styles)) {
    appendStyleValues(target, style.styles);
    return;
  }

  const currentSelect = findOptionDefinition(item.settings_id);
  const dependsWithOption = currentSelect?.dependsWithOption;

  if (!dependsWithOption) {
    appendStyleValues(target, style.styles[style.id]);
    return;
  }

  const dependencyDefinition = findOptionDefinition(dependsWithOption);
  const dependencyValue = optionsState[dependsWithOption] ?? "default";
  const dependencyCatalogItem = settingsStylesArray.find(
    (candidate) => candidate.settings_id === dependsWithOption,
  );
  const dependencyStyle = dependencyCatalogItem?.styles?.find(
    (candidate) => candidate.id === dependencyValue,
  );

  appendStyleValues(target, dependencyStyle?.styles?.[style.id]);
  appendStyleValues(target, style.styles[dependencyValue]);

  // A missing dependency definition should not make the entire snapshot fail.
  if (!dependencyDefinition && dependencyValue === "default") {
    appendStyleValues(target, style.styles[style.id]);
  }
}

export function buildRuntimeSnapshot({
  optionsState = {},
  remoteOptionsData = {},
  findOptionDefinition = () => undefined,
  extensionVersion,
  optionsVersion,
  revision,
  createdAt,
}) {
  const settingsStylesArray = [
    ...(remoteOptionsData.desktop ?? []),
    ...(remoteOptionsData.mobile ?? []),
  ];
  const styles = new Set();
  const flags = {};

  for (const id of flagsIdArray) {
    if (id in optionsState) flags[id] = optionsState[id];
  }

  for (const item of settingsStylesArray) {
    if (!(item.settings_id in optionsState) || !optionsState[item.settings_id]) {
      continue;
    }
    if (!effectsEnabled(item, optionsState)) continue;

    for (const style of item.styles ?? []) {
      if (typeof style === "string") {
        if (
          item.settings_id !== "untrap_video_page_center_content" &&
          style
        ) {
          styles.add(style);
        }
      } else if (isObject(style)) {
        appendSelectedStyle({
          target: styles,
          style,
          item,
          optionsState,
          settingsStylesArray,
          findOptionDefinition,
        });
      }
    }
  }

  return {
    schemaVersion: CURRENT_RUNTIME_SNAPSHOT_SCHEMA_VERSION,
    extensionVersion,
    optionsVersion,
    revision,
    createdAt,
    css: processRuntimeStyles([...styles]),
    flags,
  };
}
