/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst, getConstNotSyncing } from "../../shared/constants/storageKeys.js";

export const OPTIONAL_CONTENT_FEATURE_ACTION = "untrapLoadOptionalContentFeature";
const files = Object.freeze([
  "content/js/ScriptInjection/skipAdsScriptInjection.js",
  "content/js/SkipVideoAds/skipVideoAds.js",
]);

export function createOptionalContentFeatureLoader({ browserApi, repository, ensureRuntimeReady }) {
  return async function load(message, sender) {
    let url;
    try { url = new URL(sender?.url); } catch (_) { /* fail closed below */ }
    if (sender?.id !== browserApi.runtime.id ||
        !Number.isSafeInteger(sender?.tab?.id) || sender.tab.id < 0 ||
        !Number.isSafeInteger(sender?.frameId) || sender.frameId < 0 ||
        url?.protocol !== "https:" || !["www.youtube.com", "m.youtube.com"].includes(url?.hostname)) {
      return { ok: false, error: "optional_feature_sender_invalid" };
    }
    if (message.feature !== "skipVideoAds" || !Number.isSafeInteger(message.revision) || message.revision < 0) {
      return { ok: false, error: "optional_feature_request_invalid" };
    }
    try {
      await ensureRuntimeReady();
      const values = await repository.get([getConst.runtimeSnapshot, getConstNotSyncing.notSyncingState]);
      const snapshot = values[getConst.runtimeSnapshot];
      if (values[getConstNotSyncing.notSyncingState]?.[getConstNotSyncing.extensionIsEnabledData] === false ||
          !Number.isSafeInteger(snapshot?.revision) || snapshot.revision < message.revision ||
          snapshot.flags?.[getConst.skipVideoAds] !== true) {
        return { ok: false, error: "optional_feature_not_enabled" };
      }
      // Only the requesting frame is targeted. The modules recheck that frame's
      // current snapshot before initializing, including delayed delivery.
      const results = await browserApi.scripting.executeScript({
        target: { tabId: sender.tab.id, frameIds: [sender.frameId] },
        files: [...files],
      });
      const result = results?.find(item => item.frameId === sender.frameId);
      return result?.result === true && !result.error
        ? { ok: true, feature: "skipVideoAds" }
        : { ok: false, error: "optional_feature_not_applied" };
    } catch (_) {
      // Never expose provider URLs, settings or raw browser exception text.
      return { ok: false, error: "optional_feature_load_failed" };
    }
  };
}
