/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

const SESSION_KEY = "untrap_app_context_tabs_v1";

function isYouTube(tab) {
  try {
    const url = new URL(tab.url);
    return url.protocol === "https:" &&
      ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname);
  } catch { return false; }
}

export function selectAppContextTabs(tabs, recentIds = []) {
  const candidates = tabs.filter(isYouTube);
  const active = candidates.find(tab => tab.active);
  if (active) return [active];
  for (const id of recentIds) {
    const remembered = candidates.find(tab => tab.id === id);
    if (remembered) return [remembered];
  }
  const recent = candidates.filter(tab => Number.isFinite(tab.lastAccessed) && tab.lastAccessed > 0)
    .sort((a, b) => b.lastAccessed - a.lastAccessed);
  if (recent.length && recent[0].lastAccessed !== recent[1]?.lastAccessed) return [recent[0]];
  const openerId = tabs.find(tab => tab.active)?.openerTabId;
  const opener = candidates.find(tab => tab.id === openerId);
  if (opener) return [opener];
  // Position is not evidence of use. An ambiguous cold start must not select
  // another video's content merely because its tab is farther to the right.
  return candidates.length === 1 ? candidates : [];
}

export function createAppContextTracker({ browserApi }) {
  const recent = new Map();
  const session = browserApi.storage?.session;
  let pending = Promise.resolve().then(async () => {
    try {
      const saved = (await session?.get(SESSION_KEY))?.[SESSION_KEY];
      for (const [windowId, ids] of Object.entries(saved ?? {})) {
        if (Array.isArray(ids)) recent.set(Number(windowId), ids.filter(Number.isInteger));
      }
    } catch { /* A memory-only fallback never persists tab IDs across sessions. */ }
  });
  const enqueue = operation => {
    const result = pending.then(operation);
    pending = result.catch(() => undefined);
    return result;
  };
  async function publish(windowId) {
    try { await session?.set({ [SESSION_KEY]: Object.fromEntries(recent) }); } catch { /* Keep the in-memory observation. */ }
    try { await browserApi.runtime.sendMessage({ action: "appContextChanged", windowId }); } catch { /* No open App view. */ }
  }
  async function remember(tab) {
    if (!isYouTube(tab) || !Number.isInteger(tab.id) || !Number.isInteger(tab.windowId)) return;
    const ids = recent.get(tab.windowId) ?? [];
    recent.set(tab.windowId, [tab.id, ...ids.filter(id => id !== tab.id)].slice(0, 100));
    await publish(tab.windowId);
  }
  browserApi.tabs.onActivated?.addListener(({ tabId }) => {
    void enqueue(async () => remember(await browserApi.tabs.get(tabId))).catch(() => undefined);
  });
  browserApi.tabs.onUpdated?.addListener((_id, change, tab) => {
    if (tab.active && (change.url || change.status === "complete")) {
      void enqueue(() => remember(tab)).catch(() => undefined);
    }
  });
  browserApi.tabs.onRemoved?.addListener((tabId, { windowId }) => {
    void enqueue(async () => {
      recent.set(windowId, (recent.get(windowId) ?? []).filter(id => id !== tabId));
      await publish(windowId);
    });
  });
  browserApi.windows?.onRemoved?.addListener(windowId => {
    void enqueue(async () => { recent.delete(windowId); await publish(windowId); });
  });
  // Register listeners before async initialization so no activation is lost.
  void enqueue(async () => {
    for (const tab of await browserApi.tabs.query({ active: true })) await remember(tab);
  }).catch(() => undefined);

  return {
    getContext(windowId) {
      return enqueue(async () => {
        const tabs = await browserApi.tabs.query(Number.isInteger(windowId)
          ? { windowId } : { currentWindow: true });
        const id = windowId ?? tabs[0]?.windowId;
        return { tabs: selectAppContextTabs(tabs, recent.get(id)),
          candidates: tabs.filter(isYouTube), windowId: id };
      });
    },
    selectTab(windowId, target) {
      return enqueue(async () => {
        if (!Number.isInteger(windowId) || !Number.isInteger(target?.id)) {
          throw new Error("app_context_target_invalid");
        }
        const tab = await browserApi.tabs.get(target.id);
        if (!isYouTube(tab) || tab.windowId !== windowId || tab.url !== target.url) {
          throw new Error("app_context_target_changed");
        }
        // Explicit selection is an observation, not permission to activate a tab.
        await remember(tab);
        return tab;
      });
    },
    getTabs(windowId) {
      return enqueue(async () => {
        const tabs = await browserApi.tabs.query(Number.isInteger(windowId)
          ? { windowId } : { currentWindow: true });
        const id = windowId ?? tabs[0]?.windowId;
        return selectAppContextTabs(tabs, recent.get(id));
      });
    },
  };
}
