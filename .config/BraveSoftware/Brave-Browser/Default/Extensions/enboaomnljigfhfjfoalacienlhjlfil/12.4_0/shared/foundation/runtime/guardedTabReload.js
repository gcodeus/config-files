/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// Generated shared runtime (runtime/guardedTabReload.js); edit shared sources and run scripts/sync_shared_extension_runtime.py --write.

export function shouldReloadTabsForInstallReason(reason) {
  return reason === "install" || reason === "update";
}

export function isReloadEligibleUrl(value, policy) {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") &&
      policy.hosts.includes(url.hostname) && !url.username && !url.password && !url.port &&
      !policy.excludedPathPrefixes.some(prefix => url.pathname.startsWith(prefix));
  } catch (_) { return false; }
}

// Serialized by scripting.executeScript: no imported helpers or closure state.
// Validate and reload synchronously in the actual main document. A tabs.get
// snapshot alone cannot authorize a later tab-ID navigation after a race.
export function reloadMatchingDocument(expectedUrl, policy) {
  const frame = globalThis.window ?? globalThis;
  if (frame !== frame.top) return { reloaded: false, skipped: true, reason: "not_top_frame" };
  try {
    const url = new URL(location.href);
    if (url.href !== expectedUrl || !["https:", "http:"].includes(url.protocol) ||
        !policy.hosts.includes(url.hostname) || url.username || url.password || url.port ||
        policy.excludedPathPrefixes.some(prefix => url.pathname.startsWith(prefix))) {
      return { reloaded: false, skipped: true, reason: "document_changed" };
    }
    const active = globalThis.document?.activeElement;
    if (active?.isContentEditable || active?.matches?.("input, textarea, [role='textbox']")) {
      // An update must not discard a draft or a sign-in being entered. Natural
      // navigation will load the new runtime; do not install a reload loop.
      return { reloaded: false, skipped: true, reason: "editing" };
    }
    location.reload();
    return { reloaded: true };
  } catch (_) { return { reloaded: false, reason: "document_reload_failed" }; }
}

export function createGuardedTabReloadCoordinator({ browserApi, policy }) {
  // Capture immutable, JSON-serializable policy before any asynchronous work.
  const rules = Object.freeze({
    hosts: Object.freeze([...policy.hosts]),
    excludedPathPrefixes: Object.freeze([...(policy.excludedPathPrefixes ?? [])]),
    preservePinnedTabs: policy.preservePinnedTabs === true,
  });
  const queryUrls = rules.hosts.map(host => `*://${host}/*`);
  const skipped = (tab, reason, attempts = 0) => ({
    tabId: Number.isInteger(tab?.id) ? tab.id : null,
    reloaded: false, skipped: true, reason, attempts,
  });

  async function reloadTab(tab) {
    try {
      const current = await browserApi.tabs.get(tab.id);
      if (current?.id !== tab.id || !isReloadEligibleUrl(current.url, rules) ||
          current.url !== tab.url || (current.pendingUrl && current.pendingUrl !== current.url)) {
        return skipped(tab, "tab_changed_or_unavailable");
      }
      if (rules.preservePinnedTabs && current.pinned === true) return skipped(tab, "pinned_tab");
    } catch (_) { return skipped(tab, "tab_changed_or_unavailable"); }
    try {
      const results = await browserApi.scripting.executeScript({
        target: { tabId: tab.id, frameIds: [0] },
        func: reloadMatchingDocument,
        args: [tab.url, rules],
      });
      const result = results?.find(entry => entry.frameId === 0)?.result;
      if (result?.reloaded === true) return { tabId: tab.id, reloaded: true, attempts: 1 };
      if (result?.skipped === true) {
        return skipped(tab, result.reason === "editing" ? "editing" : "document_changed", 1);
      }
    } catch (_) {
      // Navigation may have completed before its response arrived. Never retry,
      // delegate to stale content or fall back to tabs.reload/tabs.update.
    }
    return { tabId: tab.id, reloaded: false, attempts: 1, reason: "document_reload_unconfirmed" };
  }

  async function reloadUpdatedTabs() {
    if (!browserApi?.tabs?.query || !browserApi.tabs.get || !browserApi.scripting?.executeScript) {
      return { supported: false, querySucceeded: false, results: [] };
    }
    let tabs;
    try { tabs = await browserApi.tabs.query({ url: queryUrls }); }
    catch (_) { return { supported: true, querySucceeded: false, results: [] }; }
    if (!Array.isArray(tabs)) return { supported: true, querySucceeded: false, results: [] };
    const seen = new Set();
    const results = await Promise.all(tabs.map(async tab => {
      if (!Number.isInteger(tab?.id) || tab.id < 0 || !isReloadEligibleUrl(tab.url, rules) ||
          (tab.pendingUrl && tab.pendingUrl !== tab.url)) return skipped(tab, "ineligible_tab");
      if (rules.preservePinnedTabs && tab.pinned === true) return skipped(tab, "pinned_tab");
      if (seen.has(tab.id)) return skipped(tab, "duplicate_tab");
      seen.add(tab.id);
      return reloadTab(tab);
    }));
    return { supported: true, querySucceeded: true, results };
  }
  return Object.freeze({ reloadUpdatedTabs });
}
