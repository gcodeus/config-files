/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { normalizeEnvironmentSessionDefaults } from "../sessions/environmentSessionModel.js";

export const ENVIRONMENT_SCHEMA_VERSION = 3;

export const DEFAULT_ENVIRONMENT_NAME = "My Setup";

const environmentExcludedSettingIds = new Set([
  "untrap_global_enable",
  "untrap_global_get_testers_release",
]);

export function createEnvironmentIdToken(cryptoApi = globalThis.crypto) {
  if (typeof cryptoApi?.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }
  if (typeof cryptoApi?.getRandomValues === "function") {
    const words = new Uint32Array(4);
    cryptoApi.getRandomValues(words);
    return [...words].map((word) => word.toString(16).padStart(8, "0")).join("");
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function cloneValue(value) {
  return value && typeof value === "object" ? structuredClone(value) : value;
}

function normalizeName(value, fallback = "Preset") {
  const normalized = String(value ?? "").trim().replace(/\s+/g, " ");
  return (normalized || fallback).slice(0, 60);
}

function createUniqueId(idFactory, reservedIds) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = `environment-${idFactory()}`;
    if (!reservedIds.has(candidate)) return candidate;
  }
  throw new Error("environment_id_generation_failed");
}

export function getEnvironmentEligibleSettings(definitions) {
  const eligible = new Map();
  for (const [id, definition] of definitions ?? []) {
    if (!isEnvironmentSettingId(id)) continue;
    eligible.set(id, cloneValue(definition?.defaultValue ?? false));
  }
  return eligible;
}

function isEnvironmentSettingId(id) {
  return typeof id === "string" && id.startsWith("untrap_") && !environmentExcludedSettingIds.has(id);
}

function retiredSettingsFrom(values, eligibleSettings = new Map()) {
  return Object.fromEntries(Object.entries(isPlainObject(values) ? values : {})
    .filter(([id]) => isEnvironmentSettingId(id) && !eligibleSettings.has(id))
    .map(([id, value]) => [id, cloneValue(value)]));
}

// Schema 3 owns retired values per Environment. An Environment created or reset
// while an option was absent must use its default, not another preset's archive.
export function resolveRetiredEnvironmentSetting(state, id, defaultValue) {
  if (!(state?.environmentSchemaVersion >= 3) || !isEnvironmentSettingId(id) ||
      !Array.isArray(state.environments)) return { found: false };
  const active = state.environments.find(row => row?.id === state.activeEnvironmentId);
  if (!active) return { found: false };
  if (Object.hasOwn(active.retiredSettings ?? {}, id)) {
    return { found: true, value: cloneValue(active.retiredSettings[id]) };
  }
  if (isPlainObject(state.settingDefaults) && !Object.hasOwn(state.settingDefaults, id)) {
    return { found: true, value: cloneValue(defaultValue) };
  }
  return { found: false };
}

export function snapshotEnvironmentSettings(
  optionsState,
  eligibleSettings,
  fallbackSettings = {},
) {
  const source = isPlainObject(optionsState) ? optionsState : {};
  const fallback = isPlainObject(fallbackSettings) ? fallbackSettings : {};
  const snapshot = {};

  for (const [id, defaultValue] of eligibleSettings ?? []) {
    if (Object.hasOwn(source, id)) snapshot[id] = cloneValue(source[id]);
    else if (Object.hasOwn(fallback, id)) {
      snapshot[id] = cloneValue(fallback[id]);
    } else snapshot[id] = cloneValue(defaultValue);
  }
  return snapshot;
}

export function createEmptyEnvironmentSettings(settings) {
  const source = isPlainObject(settings) ? settings : {};
  return Object.fromEntries(
    Object.entries(source).map(([id, value]) => [
      id,
      typeof value === "boolean" ? false : cloneValue(value),
    ]),
  );
}

export function createInitialEnvironmentState({
  optionsState,
  definitions,
  now = Date.now(),
  idFactory = createEnvironmentIdToken,
}) {
  const eligibleSettings = getEnvironmentEligibleSettings(definitions);
  const retiredSettings = retiredSettingsFrom(optionsState, eligibleSettings);
  const currentId = createUniqueId(idFactory, new Set());
  const current = {
    id: currentId,
    name: DEFAULT_ENVIRONMENT_NAME,
    settings: snapshotEnvironmentSettings(optionsState, eligibleSettings),
    ...(Object.keys(retiredSettings).length ? { retiredSettings } : {}),
    createdAt: now,
    updatedAt: now,
  };

  return {
    environmentSchemaVersion: ENVIRONMENT_SCHEMA_VERSION,
    settingDefaults: Object.fromEntries(eligibleSettings),
    activeEnvironmentId: currentId,
    environments: [current],
  };
}

function normalizeEnvironment(
  environment,
  { eligibleSettings, currentSettings, now },
) {
  if (!isPlainObject(environment) || typeof environment.id !== "string") {
    return null;
  }
  const id = environment.id.trim();
  if (!id) return null;
  const createdAt = Number.isFinite(environment.createdAt)
    ? environment.createdAt
    : now;
  const updatedAt = Number.isFinite(environment.updatedAt)
    ? environment.updatedAt
    : createdAt;

  const sessionDefaults = normalizeEnvironmentSessionDefaults(
    environment.sessionDefaults,
  );
  const archived = {
    ...retiredSettingsFrom(environment.retiredSettings),
    ...retiredSettingsFrom(environment.settings, eligibleSettings),
  };
  const retiredSettings = retiredSettingsFrom(archived, eligibleSettings);
  return {
    id,
    name: normalizeName(environment.name),
    settings: snapshotEnvironmentSettings(
      { ...archived, ...(isPlainObject(environment.settings) ? environment.settings : {}) },
      eligibleSettings,
      currentSettings,
    ),
    ...(Object.keys(retiredSettings).length ? { retiredSettings } : {}),
    ...(sessionDefaults ? { sessionDefaults } : {}),
    createdAt,
    updatedAt,
  };
}

export function normalizeEnvironmentState({
  state,
  optionsState,
  definitions,
  now = Date.now(),
  idFactory = createEnvironmentIdToken,
}) {
  if (!isPlainObject(state) || !Array.isArray(state.environments)) {
    return createInitialEnvironmentState({
      optionsState,
      definitions,
      now,
      idFactory,
    });
  }

  const eligibleSettings = getEnvironmentEligibleSettings(definitions);
  const currentSettings = snapshotEnvironmentSettings(
    optionsState,
    eligibleSettings,
  );
  const seenIds = new Set();
  const environments = [];
  for (const candidate of state.environments) {
    // Live values remain authoritative for the active preset even when an old
    // client failed to save its snapshot before the catalog retired an option.
    const source = isPlainObject(candidate) && candidate.id === state.activeEnvironmentId ? {
      ...candidate, settings: { ...candidate.settings, ...(isPlainObject(optionsState) ? optionsState : {}) },
    } : candidate;
    const normalized = normalizeEnvironment(source, {
      eligibleSettings,
      currentSettings: state.environmentSchemaVersion >= 2 && candidate?.id !== state.activeEnvironmentId
        ? Object.fromEntries(eligibleSettings)
        : currentSettings,
      now,
    });
    if (!normalized || seenIds.has(normalized.id)) continue;
    seenIds.add(normalized.id);
    environments.push(normalized);
  }

  if (environments.length === 0) {
    return createInitialEnvironmentState({
      optionsState,
      definitions,
      now,
      idFactory,
    });
  }

  const activeEnvironmentId = seenIds.has(state.activeEnvironmentId)
    ? state.activeEnvironmentId
    : environments[0].id;

  return {
    environmentSchemaVersion: ENVIRONMENT_SCHEMA_VERSION,
    settingDefaults: Object.fromEntries(eligibleSettings),
    activeEnvironmentId,
    environments,
  };
}

export function updateActiveEnvironmentSettings(state, values, now = Date.now()) {
  if (!isPlainObject(state) || !Array.isArray(state.environments)) return state;
  if (!isPlainObject(values) || !state.activeEnvironmentId) return state;
  let changed = false;
  const environments = state.environments.map((environment) => {
    if (environment.id !== state.activeEnvironmentId) return environment;
    const settings = { ...environment.settings };
    let environmentChanged = false;
    for (const [id, value] of Object.entries(values)) {
      if (!Object.hasOwn(settings, id) || Object.is(settings[id], value)) continue;
      settings[id] = cloneValue(value);
      environmentChanged = true;
    }
    if (!environmentChanged) return environment;
    changed = true;
    return { ...environment, settings, updatedAt: now };
  });
  return changed ? { ...state, environments } : state;
}

export function replaceActiveEnvironmentSettings(state, values, now = Date.now(), { preserveRetired = false } = {}) {
  if (!isPlainObject(state) || !Array.isArray(state.environments)) return state;
  if (!isPlainObject(values) || !state.activeEnvironmentId) return state;
  let changed = false;
  const environments = state.environments.map((environment) => {
    if (environment.id !== state.activeEnvironmentId) return environment;
    // A replacing import/reset must reset omitted values to this catalog's
    // defaults, including enums. Never borrow them from another environment.
    const settings = isPlainObject(state.settingDefaults)
      ? snapshotEnvironmentSettings(values, new Map(Object.entries(state.settingDefaults)))
      : cloneValue(values);
    const retiredSettings = {
      ...(preserveRetired ? retiredSettingsFrom(environment.retiredSettings) : {}),
      ...(isPlainObject(state.settingDefaults)
        ? retiredSettingsFrom(values, new Map(Object.entries(state.settingDefaults)))
        : {}),
    };
    if (JSON.stringify(settings) === JSON.stringify(environment.settings) &&
        JSON.stringify(retiredSettings) === JSON.stringify(environment.retiredSettings ?? {})) return environment;
    changed = true;
    const { retiredSettings: _previousArchive, ...metadata } = environment;
    return { ...metadata, settings, updatedAt: now,
      ...(Object.keys(retiredSettings).length ? { retiredSettings } : {}),
    };
  });
  return changed ? { ...state, environments } : state;
}

export function createEnvironmentRecord({
  id,
  name,
  settings,
  retiredSettings,
  sessionDefaults,
  now = Date.now(),
}) {
  const normalizedSessionDefaults = normalizeEnvironmentSessionDefaults(
    sessionDefaults,
  );
  const archived = retiredSettingsFrom(retiredSettings);
  return {
    id,
    name: normalizeName(name),
    settings: structuredClone(settings ?? {}),
    ...(Object.keys(archived).length ? { retiredSettings: archived } : {}),
    ...(normalizedSessionDefaults
      ? { sessionDefaults: normalizedSessionDefaults }
      : {}),
    createdAt: now,
    updatedAt: now,
  };
}

export function normalizeEnvironmentMetadata({ name }) {
  return { name: normalizeName(name) };
}

export function generateEnvironmentId(idFactory, environments = []) {
  return createUniqueId(
    idFactory,
    new Set(environments.map((environment) => environment.id)),
  );
}
