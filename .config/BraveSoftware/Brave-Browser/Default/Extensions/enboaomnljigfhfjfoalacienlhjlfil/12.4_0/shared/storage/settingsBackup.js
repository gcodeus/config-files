/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst, getConstNotSyncing } from '../constants/storageKeys.js';

export const SETTINGS_BACKUP_ROOTS = Object.freeze([
  getConst.optionsState, getConst.system, getConstNotSyncing.notSyncingState,
]);
const legacyBuckets = new Set(['untrap_shared_state', 'untrap_meta',
  'untrap_extension_ui_state', 'untrap_youtube_page_state', 'untrap_summarize_window_state']);
const ignoredLegacyRoots = new Set(['untrap_runtime_snapshot', 'untrap_remote_options_data']);
const unsafeKeys = new Set(['__proto__', 'constructor', 'prototype']);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
function invalid() { throw new Error('settings_backup_invalid'); }
function validateTree(value, depth = 0) {
  if (depth > 40) invalid();
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return;
  if (typeof value === 'number' && Number.isFinite(value)) return;
  if (!value || typeof value !== 'object') invalid();
  for (const [key, entry] of Object.entries(value)) {
    if (unsafeKeys.has(key)) invalid();
    validateTree(entry, depth + 1);
  }
}

export function validateSettingsBackupValues(values) {
  if (!object(values) || !Object.keys(values).length) invalid();
  validateTree(values);
  for (const [key, value] of Object.entries(values)) {
    if (!SETTINGS_BACKUP_ROOTS.includes(key) || !object(value)) invalid();
  }
  const options = values[getConst.optionsState];
  if (options && Object.values(options).some(value => !['boolean', 'string', 'number'].includes(typeof value))) invalid();
  const system = values[getConst.system];
  if (system) {
    for (const bucket of Object.values(system)) if (!object(bucket)) invalid();
    const page = system[getConst.youtubePageState];
    for (const key of [getConst.filterChannelsRulesData, getConst.filterVideosRulesData,
      getConst.filterCommentsRulesData, getConst.filterPostsRulesData]) {
      if (page && Object.hasOwn(page, key) && (!Array.isArray(page[key]) || page[key].some(rule => typeof rule !== 'string'))) invalid();
    }
  }
  return values;
}

export function parseSettingsBackup(decodedText) {
  let parsed;
  try { parsed = JSON.parse(decodedText); } catch (_) { invalid(); }
  let entries;
  if (Array.isArray(parsed)) entries = parsed;
  else {
    if (!object(parsed) || parsed.format !== 'untrap-settings') invalid();
    if (parsed.version !== 1) throw new Error('settings_backup_unsupported_version');
    entries = parsed.entries;
  }
  if (!Array.isArray(entries) || !entries.length) invalid();
  const values = {}, buckets = {}, ignored = [];
  const seen = new Set();
  for (const entry of entries) {
    if (!object(entry) || typeof entry.id !== 'string' || seen.has(entry.id) || !object(entry.value)) invalid();
    seen.add(entry.id);
    validateTree(entry.value);
    if (SETTINGS_BACKUP_ROOTS.includes(entry.id)) values[entry.id] = entry.value;
    else if (legacyBuckets.has(entry.id)) buckets[entry.id] = entry.value;
    else if (ignoredLegacyRoots.has(entry.id)) ignored.push(entry.id);
    else throw new Error('settings_backup_unsupported_section');
  }
  if (Object.keys(buckets).length) {
    values[getConst.system] ??= {};
    for (const [key, value] of Object.entries(buckets)) {
      if (Object.hasOwn(values[getConst.system], key) && JSON.stringify(values[getConst.system][key]) !== JSON.stringify(value)) invalid();
      values[getConst.system][key] = value;
    }
  }
  validateSettingsBackupValues(values);
  return { values, ignored };
}

export function serializeSettingsBackup(values) {
  validateSettingsBackupValues(values);
  // Keep the existing wire format so current older browser builds can read new
  // exports. The reader also accepts the explicitly versioned v1 envelope.
  return JSON.stringify(SETTINGS_BACKUP_ROOTS.filter(id => Object.hasOwn(values, id))
    .map(id => ({ id, value: values[id] })));
}
