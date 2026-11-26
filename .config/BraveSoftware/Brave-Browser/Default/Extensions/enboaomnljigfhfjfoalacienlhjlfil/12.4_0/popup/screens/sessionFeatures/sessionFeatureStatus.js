/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst } from "../../../shared/constants/storageKeys.js";

export function selectSessionFeatureStatus(section, snapshot, now = Date.now()) {
  const system = snapshot[getConst.system] ?? {};
  if (section.storageKey === getConst.temporaryBlockToggleFeature) {
    const page = system[getConst.youtubePageState] ?? {};
    const start = new Date(page[getConst.youtubeBlockingTemporaryStartDateData]).getTime();
    const duration = page[getConst.youtubeBlockingTemporaryDurationData];
    const expiresAt = Number.isFinite(duration) ? start + duration * 1000 : NaN;
    const active = page[getConst.youtubeBlockingTemporaryIsActiveData] === true &&
      Number.isFinite(expiresAt) && now < expiresAt;
    return { active, expiresAt: active ? expiresAt : null };
  }
  const state = section.storageBucket === "root"
    ? snapshot
    : system[getConst.extensionUiState] ?? {};
  return { active: Boolean((section.stateSelector ?? Boolean)(state[section.storageKey])), expiresAt: null };
}

/** Read-only observation, including expiry while the overview stays open. */
export function observeSessionFeatureStatus({ sections, storage, onChange }) {
  const keys = [...new Set([getConst.system, ...sections.filter(section => section.storageBucket === "root").map(section => section.storageKey)])];
  const snapshot = {};
  const changedDuringRead = new Set();
  let disposed = false;
  let loading = true;
  let expiryTimer;

  function render() {
    if (disposed) return;
    clearTimeout(expiryTimer);
    const now = Date.now();
    let nextExpiry = Infinity;
    for (const section of sections) {
      const status = selectSessionFeatureStatus(section, snapshot, now);
      onChange(section.sectionId, status.active);
      if (status.expiresAt !== null) nextExpiry = Math.min(nextExpiry, status.expiresAt);
    }
    if (Number.isFinite(nextExpiry)) {
      // Avoid the platform's 32-bit timeout overflow for long persisted durations.
      expiryTimer = setTimeout(render, Math.min(nextExpiry - now, 2_147_483_647));
    }
  }

  function handleChange(changes, area) {
    if (area !== "local" || disposed) return;
    let relevant = false;
    for (const key of keys) {
      if (!Object.hasOwn(changes, key)) continue;
      snapshot[key] = changes[key].newValue;
      if (loading) changedDuringRead.add(key);
      relevant = true;
    }
    if (relevant) render();
  }

  storage.subscribe(handleChange);
  const ready = storage.get(keys).then(result => {
    if (disposed) return;
    for (const key of keys) {
      if (!changedDuringRead.has(key)) snapshot[key] = result[key];
    }
    loading = false;
    changedDuringRead.clear();
    render();
  });
  return {
    ready,
    dispose() {
      disposed = true;
      clearTimeout(expiryTimer);
      storage.unsubscribe(handleChange);
    },
  };
}
