/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// Long-lived Summary views follow tab activity, SPA navigation and Safari
// foreground restoration. The background owns activation history across views.
export function subscribeSummaryContext(browser, listener, {
  documentRef = globalThis.document, windowRef = globalThis,
} = {}) {
  const cleanups = [];
  const listen = (event, handler) => {
    if (!event?.addListener) return;
    event.addListener(handler);
    cleanups.push(() => event.removeListener(handler));
  };
  listen(browser.tabs.onActivated, listener);
  listen(browser.tabs.onRemoved, listener);
  listen(browser.tabs.onReplaced, listener);
  listen(browser.tabs.onUpdated, (_id, change) => {
    if (change.url || change.title || change.status === "complete") listener();
  });
  listen(browser.runtime.onMessage, message => {
    if (["appContextChanged", "summaryVideoMetadataChanged"].includes(message?.action)) listener();
  });
  const onVisible = () => { if (!documentRef.hidden) listener(); };
  documentRef.addEventListener("visibilitychange", onVisible);
  windowRef.addEventListener("focus", onVisible);
  return () => {
    cleanups.forEach(cleanup => cleanup());
    documentRef.removeEventListener("visibilitychange", onVisible);
    windowRef.removeEventListener("focus", onVisible);
  };
}

export function isRuntimeTarget(tab) {
  try {
    const url = new URL(tab?.url);
    return Number.isInteger(tab.id) && ["http:", "https:"].includes(url.protocol) &&
      ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname);
  } catch { return false; }
}

export function watchRuntimeTarget(browserApi, target) {
  let invalidated = false;
  const listeners = [];
  const listen = (event, handler) => {
    if (!event?.addListener) return;
    event.addListener(handler);
    listeners.push(() => event.removeListener(handler));
  };
  listen(browserApi.tabs.onUpdated, (id, change) => {
    if (id === target.id && (change.status === "loading" || change.url)) invalidated = true;
  });
  listen(browserApi.tabs.onRemoved, id => { if (id === target.id) invalidated = true; });
  listen(browserApi.tabs.onReplaced, (_newId, oldId) => { if (oldId === target.id) invalidated = true; });
  return { invalidated: () => invalidated, dispose: () => listeners.forEach(stop => stop()) };
}

export function isMissingRuntimeTarget(error) {
  return /(?:no tab with id|invalid tab id|tab (?:not found|does not exist))/i.test(error?.message ?? "");
}

// Candidates stay in memory. Titles and full URLs are never diagnostic payloads.
export async function getRuntimeTargetContext(browserApi, documentRef = globalThis.document) {
  const isApp = documentRef?.documentElement?.dataset?.surface === "app";
  const current = isApp ? await browserApi.tabs.getCurrent()
    : (await browserApi.tabs.query({ currentWindow: true, active: true }))[0];
  const appUrl = browserApi.runtime?.getURL?.("app.html");
  if (isApp || (appUrl && current?.url?.split(/[?#]/, 1)[0] === appUrl)) {
    const response = await browserApi.runtime.sendMessage({ action: "getAppContext", windowId: current?.windowId });
    if (!response?.ok) throw new Error(response?.error ?? "app_context_unavailable");
    return { ...response.result, canChoose: true };
  }
  return { tabs: isRuntimeTarget(current) ? [current] : [], candidates: [], canChoose: false };
}

export async function selectRuntimeTarget(browserApi, context, target) {
  if (!context.canChoose || !context.candidates.some(tab => tab.id === target?.id && tab.url === target.url)) {
    throw new Error("app_context_target_invalid");
  }
  const response = await browserApi.runtime.sendMessage({
    action: "selectAppContextTab", windowId: context.windowId,
    target: { id: target.id, url: target.url },
  });
  if (!response?.ok) throw new Error(response?.error ?? "app_context_unavailable");
  return response.result;
}

// App Mode controls a YouTube tab in its own window, not its extension tab.
// Messaging, diagnostics and recovery must share this selection contract.
export async function resolveRuntimeTargetTabs(browserApi, documentRef = globalThis.document) {
  const isApp = documentRef?.documentElement?.dataset?.surface === "app";
  const tabs = isApp ? [await browserApi.tabs.getCurrent()] : await browserApi.tabs.query({
    currentWindow: true, active: true,
  });
  const ownAppUrl = browserApi.runtime?.getURL?.("app.html");
  if (isApp || (ownAppUrl && tabs[0]?.url?.split(/[?#]/, 1)[0] === ownAppUrl)) {
    const result = await browserApi.runtime.sendMessage({
      action: "getAppContextTabs", windowId: tabs[0]?.windowId,
    });
    if (!result?.ok) throw new Error(result?.error ?? "app_context_unavailable");
    return result.tabs;
  }
  return tabs;
}
