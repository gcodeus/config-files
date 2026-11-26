/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export const ACTION_SURFACE_MODES = Object.freeze({
  popup: "popup",
  sidePanel: "sidePanel",
});

export const ACTION_SURFACE_MESSAGE = Object.freeze({
  action: "untrapActionSurface",
  status: "status",
  setMode: "setMode",
  showPopup: "showPopup",
});

export function isActionSurfaceMode(value) {
  return Object.values(ACTION_SURFACE_MODES).includes(value);
}

export function normalizeActionSurfaceMode(value) {
  return value === ACTION_SURFACE_MODES.sidePanel
    ? ACTION_SURFACE_MODES.sidePanel
    : ACTION_SURFACE_MODES.popup;
}

function getActionSurfaceConfiguration(browserApi) {
  const manifest = browserApi?.runtime?.getManifest?.() ?? {};
  return {
    popupPath: manifest.action?.default_popup ?? "popup.html",
    sidePanelPath: manifest.side_panel?.default_path ?? "",
    hasPermission: manifest.permissions?.includes("sidePanel") === true,
  };
}

export function isActionSurfaceSupported(browserApi) {
  const configuration = getActionSurfaceConfiguration(browserApi);
  return Boolean(
    configuration.hasPermission &&
      configuration.sidePanelPath &&
      browserApi?.action?.setPopup &&
      browserApi?.sidePanel?.open &&
      browserApi?.sidePanel?.setOptions &&
      browserApi?.sidePanel?.setPanelBehavior,
  );
}

export function openActionSidePanel(browserApi, windowId) {
  if (!Number.isInteger(windowId)) {
    throw new Error("action_surface_window_unavailable");
  }
  return browserApi.sidePanel.open({ windowId });
}

export function isSidePanelSurface(locationRef = globalThis.location) {
  try {
    return new URLSearchParams(locationRef?.search ?? "").get("surface") ===
      "side-panel";
  } catch (_error) {
    return false;
  }
}

export function closeActionPopup(
  locationRef = globalThis.location,
  closeWindow = () => globalThis.close(),
) {
  if (isSidePanelSurface(locationRef) || locationRef?.pathname?.endsWith("/app.html")) return false;
  closeWindow();
  return true;
}

export function isActionPopupReplacementSupported(browserApi) {
  return Boolean(browserApi?.action?.openPopup && browserApi?.sidePanel?.close);
}

export async function replaceSidePanelWithActionPopup(
  browserApi,
  windowId,
) {
  if (!isActionPopupReplacementSupported(browserApi)) return false;
  if (!Number.isInteger(windowId)) {
    throw new Error("action_surface_window_unavailable");
  }
  await browserApi.sidePanel.close({ windowId });
  await browserApi.action.openPopup({ windowId });
  return true;
}

export async function applyActionSurfaceMode(browserApi, requestedMode) {
  const mode = normalizeActionSurfaceMode(requestedMode);
  if (!isActionSurfaceSupported(browserApi)) {
    return { supported: false, mode: ACTION_SURFACE_MODES.popup };
  }

  const { popupPath, sidePanelPath } =
    getActionSurfaceConfiguration(browserApi);
  if (mode === ACTION_SURFACE_MODES.sidePanel) {
    await browserApi.sidePanel.setOptions({
      path: sidePanelPath,
      enabled: true,
    });
    await browserApi.action.setPopup({ popup: "" });
    await browserApi.sidePanel.setPanelBehavior({
      openPanelOnActionClick: true,
    });
  } else {
    await browserApi.sidePanel.setPanelBehavior({
      openPanelOnActionClick: false,
    });
    await browserApi.action.setPopup({ popup: popupPath });
    await browserApi.sidePanel.setOptions({
      path: sidePanelPath,
      enabled: true,
    });
  }

  return { supported: true, mode };
}
