/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConstNotSyncing } from "../../shared/constants/storageKeys.js";
import {
  ACTION_SURFACE_MESSAGE,
  ACTION_SURFACE_MODES,
  applyActionSurfaceMode,
  isActionSurfaceMode,
  isActionSurfaceSupported,
  isSidePanelSurface,
  normalizeActionSurfaceMode,
  replaceSidePanelWithActionPopup,
} from "../../shared/ui/actionSurface.js";

export function createActionSurfaceController({
  browserApi,
  readMode,
  writeMode,
}) {
  let appliedMode = null;
  let applyQueue = Promise.resolve();

  function enqueueApply(requestedMode, { force = false } = {}) {
    const mode = normalizeActionSurfaceMode(requestedMode);
    const task = applyQueue.then(async () => {
      if (!force && appliedMode === mode) {
        return { ok: true, supported: true, mode };
      }
      const result = await applyActionSurfaceMode(browserApi, mode);
      appliedMode = result.mode;
      return { ok: true, ...result };
    });
    applyQueue = task.catch(() => undefined);
    return task;
  }

  async function restore() {
    const storedMode = normalizeActionSurfaceMode(await readMode());
    try {
      return await enqueueApply(storedMode, { force: true });
    } catch (error) {
      if (storedMode !== ACTION_SURFACE_MODES.popup) {
        await enqueueApply(ACTION_SURFACE_MODES.popup, { force: true }).catch(
          () => undefined,
        );
      }
      throw error;
    }
  }

  async function synchronize() {
    return await enqueueApply(await readMode());
  }

  async function setMode(requestedMode) {
    if (!isActionSurfaceMode(requestedMode)) {
      throw new Error("action_surface_invalid_mode");
    }
    const previousMode = normalizeActionSurfaceMode(await readMode());
    try {
      await enqueueApply(requestedMode);
    } catch (error) {
      await enqueueApply(previousMode, { force: true }).catch(() => undefined);
      throw error;
    }
    try {
      await writeMode(requestedMode);
    } catch (error) {
      await enqueueApply(previousMode, { force: true }).catch(() => undefined);
      throw error;
    }
    return { ok: true, supported: true, mode: requestedMode };
  }

  async function status() {
    await applyQueue;
    return {
      ok: true,
      supported: isActionSurfaceSupported(browserApi),
      mode: normalizeActionSurfaceMode(await readMode()),
    };
  }

  async function showPopup(windowId, { replaceSidePanel = false } = {}) {
    const previousMode = normalizeActionSurfaceMode(await readMode());
    const result = await setMode(ACTION_SURFACE_MODES.popup);
    try {
      const replaced = replaceSidePanel
        ? await replaceSidePanelWithActionPopup(browserApi, windowId)
        : false;
      return { ...result, replaced };
    } catch (error) {
      await setMode(previousMode).catch(() => undefined);
      throw error;
    }
  }

  return { restore, setMode, showPopup, status, synchronize };
}

export function registerActionSurfaceCoordinator({
  browserApi,
  backgroundStateCoordinator,
  storageMutationContract,
}) {
  if (!isActionSurfaceSupported(browserApi)) return null;

  async function readMode() {
    const stored = await browserApi.storage.local.get(
      getConstNotSyncing.notSyncingState,
    );
    return stored[getConstNotSyncing.notSyncingState]?.[
      getConstNotSyncing.extensionOpenMode
    ];
  }

  async function writeMode(mode) {
    await backgroundStateCoordinator.enqueue(
      storageMutationContract.createSemanticCommand(
        storageMutationContract.semanticCommands.preferenceSetLocal,
        { key: getConstNotSyncing.extensionOpenMode, value: mode },
      ),
      { source: "extension" },
    );
  }

  const controller = createActionSurfaceController({
    browserApi,
    readMode,
    writeMode,
  });
  const reportFailure = (label, error) =>
    console.error(`[UnTrap] Unable to ${label} action surface`, error);
  const restore = (label) =>
    void controller.restore().catch((error) => reportFailure(label, error));

  browserApi.runtime.onInstalled.addListener(() => restore("install"));
  browserApi.runtime.onStartup?.addListener(() => restore("startup"));
  browserApi.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    const stateChange = changes[getConstNotSyncing.notSyncingState];
    if (!stateChange) return;
    const oldMode = normalizeActionSurfaceMode(
      stateChange.oldValue?.[getConstNotSyncing.extensionOpenMode],
    );
    const newMode = normalizeActionSurfaceMode(
      stateChange.newValue?.[getConstNotSyncing.extensionOpenMode],
    );
    if (oldMode !== newMode) {
      void controller
        .synchronize()
        .catch((error) => reportFailure("synchronize", error));
    }
  });

  browserApi.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.action !== ACTION_SURFACE_MESSAGE.action) return undefined;
    if (!sender?.url?.startsWith(browserApi.runtime.getURL(""))) {
      sendResponse({ ok: false, error: "action_surface_sender_forbidden" });
      return false;
    }

    const operation =
      message.command === ACTION_SURFACE_MESSAGE.status
        ? controller.status()
        : message.command === ACTION_SURFACE_MESSAGE.setMode
          ? controller.setMode(message.mode)
          : message.command === ACTION_SURFACE_MESSAGE.showPopup
            ? controller.showPopup(message.windowId, {
                replaceSidePanel: isSidePanelSurface(new URL(sender.url)),
              })
            : Promise.reject(new Error("action_surface_unknown_command"));
    operation
      .then(sendResponse)
      .catch((error) =>
        sendResponse({
          ok: false,
          error: error?.message ?? "action_surface_failed",
        }),
      );
    return true;
  });

  restore("initialize");
  return controller;
}
