/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// COMPATIBILITY LAYER ONLY
// Source of truth lives in popup/services/storageService.js*
// DO NOT ADD NEW LOGIC HERE MANUALLY
// Update popup/services/storageService.js first, then sync this adapter if still needed

let _syncHook = null;
const _storageListeners = new Set();
let _storageChangeSubscribed = false;
const _storageChangeBroker =
  globalThis.UnTrapContentRuntime?.storageChangeBroker ?? null;
const _storageMutationContract =
  globalThis.UnTrapShared.storageMutationContract;

function _readLocalStorage(keys) {
  if (_storageChangeBroker?.get) return _storageChangeBroker.get(keys);

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (handler, value) => {
      if (settled) return;
      settled = true;
      handler(value);
    };
    const callback = (result) => {
      const message = browser.runtime?.lastError?.message;
      if (message) finish(reject, new Error(message));
      else finish(resolve, result ?? {});
    };

    try {
      const pending = browser.storage.local.get(keys, callback);
      if (pending && typeof pending.then === "function") {
        pending.then(
          (result) => finish(resolve, result ?? {}),
          (error) => finish(reject, error),
        );
      }
    } catch (_callbackError) {
      try {
        Promise.resolve(browser.storage.local.get(keys)).then(
          (result) => finish(resolve, result ?? {}),
          (error) => finish(reject, error),
        );
      } catch (error) {
        finish(reject, error);
      }
    }
  });
}

async function _sendStorageMutation(command) {
  const response = await browser.runtime.sendMessage(command);
  if (response?.ok !== true) {
    if (["plus_required", "native_entitlement_unavailable"].includes(response?.error)) {
      globalThis.UnTrapPlusPromo?.show(response);
    }
    const error = new Error(response?.error ?? "storage_mutation_failed");
    error.code = response?.error ?? "storage_mutation_failed";
    error.details = response;
    throw error;
  }
}

function _dispatchStorageChange(changes, areaName) {
  for (const listener of [..._storageListeners]) {
    try {
      listener(changes, areaName);
    } catch (_error) {
      globalThis.UnTrapContentDiagnostics?.count(
        "contentStorageService",
        "errors",
      );
    }
  }
}

function _startStorageDispatcher() {
  if (_storageChangeSubscribed || _storageListeners.size === 0) return;
  if (_storageChangeBroker) {
    _storageChangeBroker.subscribe(_dispatchStorageChange);
  } else {
    browser.storage.onChanged.addListener(_dispatchStorageChange);
  }
  _storageChangeSubscribed = true;
  globalThis.UnTrapContentDiagnostics?.subscription(
    "contentStorageService",
    "browser-storage",
    true,
  );
}

function _stopStorageDispatcher() {
  if (!_storageChangeSubscribed || _storageListeners.size !== 0) return;
  if (_storageChangeBroker) {
    _storageChangeBroker.unsubscribe(_dispatchStorageChange);
  } else {
    browser.storage.onChanged.removeListener(_dispatchStorageChange);
  }
  _storageChangeSubscribed = false;
  globalThis.UnTrapContentDiagnostics?.subscription(
    "contentStorageService",
    "browser-storage",
    false,
  );
}

const storageService = {
  semanticCommands: _storageMutationContract.semanticCommands,

  executeSemantic: async function (command, payload = {}, { sync = false } = {}) {
    await _sendStorageMutation(
      _storageMutationContract.createSemanticCommand(command, payload),
    );
    if (sync && _syncHook) {
      _syncHook();
    }
  },

  setSyncHook: function (fn) {
    _syncHook = fn;
  },

  get: async function (keys) {
    return await _readLocalStorage(keys);
  },

  subscribe: function (listener) {
    if (typeof listener !== "function" || _storageListeners.has(listener)) {
      return;
    }
    _storageListeners.add(listener);
    _startStorageDispatcher();
  },

  unsubscribe: function (listener) {
    if (!_storageListeners.delete(listener)) return;
    _stopStorageDispatcher();
  },

  get subscriberCount() {
    return _storageListeners.size;
  },

  get physicalSubscriptionActive() {
    return _storageChangeSubscribed;
  },

  getAll: async function () {
    return await _readLocalStorage(null);
  },
};
