import { isolateLegacyProtection } from '../settingsProtection/legacyProtectionTransfer.js';
/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

const SYSTEM_CONFIG_KEY = "untrap_system_config";

const SYNCABLE_STORAGE_KEYS = ["untrap_options_state", SYSTEM_CONFIG_KEY];

const SYNCABLE_SYSTEM_CONFIG_KEYS = [
  "untrap_extension_ui_state",
  "untrap_youtube_page_state",
  "untrap_summarize_window_state",
];

function pickSyncableSystemConfig(systemConfig) {
  if (systemConfig == null || typeof systemConfig !== "object") {
    return undefined;
  }

  const picked = {};
  for (const nestedKey of SYNCABLE_SYSTEM_CONFIG_KEYS) {
    if (systemConfig[nestedKey] !== undefined) {
      picked[nestedKey] = systemConfig[nestedKey];
    }
  }

  return Object.keys(picked).length > 0 ? isolateLegacyProtection(picked) : undefined;
}

export function deserializeFeaturesSettings(serializedString) {
  const optionsObjectsArray = JSON.parse(serializedString ?? "[]");
  const payload = {};
  for (const object of optionsObjectsArray) {
    if (!object || object.id == null) continue;
    if (!SYNCABLE_STORAGE_KEYS.includes(object.id)) continue;

    if (object.id === SYSTEM_CONFIG_KEY) {
      const picked = pickSyncableSystemConfig(object.value);
      if (picked === undefined) continue;
      payload[object.id] = picked;
    } else {
      payload[object.id] = object.value;
    }
  }
  return payload;
}

export function mergeApplyPayloadWithLocal({ payload, localSystemConfig }) {
  const merged = { ...payload };

  if (SYSTEM_CONFIG_KEY in merged) {
    merged[SYSTEM_CONFIG_KEY] = isolateLegacyProtection({
      ...(localSystemConfig ?? {}),
      ...merged[SYSTEM_CONFIG_KEY],
    }, localSystemConfig);
  }

  return merged;
}

export function getSyncableStorageKeys(storageEntityKeysList) {
  return storageEntityKeysList.filter((key) =>
    SYNCABLE_STORAGE_KEYS.includes(key),
  );
}

export function buildSyncObjectsArray({
  store,
  keys,
  filterObjectRecursively,
}) {
  const featuresArrayOfObjects = [];

  for (const key of keys) {
    let value = store[key];

    if (value === undefined) continue;

    if (key === SYSTEM_CONFIG_KEY) {
      value = pickSyncableSystemConfig(value);
      if (value === undefined) continue;
    }

    const filteredValue = filterObjectRecursively(value);

    if (filteredValue !== undefined) {
      featuresArrayOfObjects.push({ id: key, value: filteredValue });
    }
  }

  return featuresArrayOfObjects;
}

export function serializeFeaturesSettings({
  store,
  storageEntityKeysList,
  filterObjectRecursively,
}) {
  const syncableKeys = getSyncableStorageKeys(storageEntityKeysList);

  const featuresArrayOfObjects = buildSyncObjectsArray({
    store,
    keys: syncableKeys,
    filterObjectRecursively,
  });

  return JSON.stringify(featuresArrayOfObjects);
}
