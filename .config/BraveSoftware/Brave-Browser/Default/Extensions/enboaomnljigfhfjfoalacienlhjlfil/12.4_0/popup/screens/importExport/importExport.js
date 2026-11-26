import { isolateLegacyProtection } from '../../../shared/settingsProtection/legacyProtectionTransfer.js';
/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createButton, configureButton, runButtonAction } from "../../../shared/ui/button.js";
import { mountTextarea } from "../../../shared/ui/textarea.js";
import { createConfirmationModal } from "../../../shared/ui/confirmationModal.js";
import { getBackupCopy } from "./backupCopy.js";
import { htmlTemplates } from "../../constants/html-templates.js";
import { SETTINGS_BACKUP_ROOTS, parseSettingsBackup, serializeSettingsBackup } from "../../../shared/storage/settingsBackup.js";
import {
  getConst,
  getConstNotSyncing,
} from "../../../shared/constants/storageKeys.js";

import {
  clearAllErrors,
  setBackButtonListener,
} from "../../scripts/extensionHelpers.js";
import { createUiActionHandler } from "../../application/uiAction.js";

import { runtimeService } from "../../services/runtimeService.js";
import { storageService } from "../../services/storageService.js";
import { nativeAppService } from "../../services/nativeAppService.js";
import { plusPromoModalService } from "../../services/plusPromoModalService.js";
import { isBrowserSafari } from "../../application/optionsCatalog.js";
import { messagingService } from "../../services/messagingService.js";
import { copyTextToClipboard } from "../../services/clipboardService.js";
import { appObject } from "../../scripts/appVars.js";
import { browser } from "../../../shared/globalHelpers.js";
import {
  createDialogController,
  createDialogShell,
} from "../../../shared/ui/dialog.js";
import "../../../shared/uiLocalization.js";

const t = (key) => globalThis.UnTrapUiCopy.get(key);
const PENDING_PLUS_IMPORT_KEY = "untrap_pending_plus_settings_import";
const PENDING_PLUS_IMPORT_TTL_MS = 2 * 60 * 60 * 1000;
let activeImportChoice = null;
const exportRequests = new WeakMap();
const exportFeedbackTimers = new WeakMap();

function closeImportChoice({ immediate = false, reason = "programmatic" } = {}) {
  if (!activeImportChoice) return;
  const dialog = activeImportChoice;
  activeImportChoice = null;
  dialog.controller.close({ immediate, reason, restoreFocus: !immediate });
}

function showImportChoice({ trigger, importFree, getPlus, onError }) {
  closeImportChoice({ immediate: true, reason: "replace" });
  const shell = createDialogShell({
    id: "settingsImportPlusDialog",
    overlayClass: "settingsImportPlusOverlay",
    surfaceClass: "settingsImportPlusDialog",
    closeLabel: t("importExport.closeImportOptions"),
  });
  shell.title.textContent = t(
    "importExport.plusImportTitle",
  );
  shell.description.textContent = t(
    "importExport.plusImportMessage",
  );
  shell.body.remove();
  shell.footer.classList.add("ut-dialog__actions", "ut-button-group");
  const plusButton = createButton({label: t("importExport.getPlusImportAll"), variant: "primary"});
  plusButton.classList.add("settingsImportPlusCta");
  const freeButton = createButton({label: t("importExport.importFree"), variant: "secondary"});
  freeButton.classList.add("settingsImportFreeCta");
  shell.footer.append(freeButton, plusButton);
  document.body.appendChild(shell.overlay);

  const controller = createDialogController({
    overlay: shell.overlay,
    surface: shell.surface,
    trigger,
    initialFocus: plusButton,
    removeOnClose: true,
    onClosed() {
      if (activeImportChoice?.overlay === shell.overlay) {
        activeImportChoice = null;
      }
    },
  });
  activeImportChoice = { controller, overlay: shell.overlay };

  const close = () => {
    if (activeImportChoice?.overlay === shell.overlay) {
      closeImportChoice({ reason: "choice-complete" });
    }
  };
  let choosing = false;
  const runChoice = (button, callback, { closeFirst = false } = {}) => {
    if (choosing) return;
    choosing = true;
    const otherButton = button === plusButton ? freeButton : plusButton;
    otherButton.disabled = true;
    return runButtonAction(button, async () => {
      if (closeFirst) close();
      try {
        await callback();
        if (!closeFirst) close();
      } catch (error) {
        onError?.(error);
      } finally {
        choosing = false;
        otherButton.disabled = false;
      }
    });
  };
  freeButton.addEventListener("click", () => runChoice(freeButton, importFree));
  plusButton.addEventListener("click", () =>
    runChoice(plusButton, getPlus, { closeFirst: true }),
  );
  controller.open({ reason: "settings-import-choice" });
}

function encodeString(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

function decodeString(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

function removeAccountIdentityFromExport(rootKey, value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  if (rootKey === getConstNotSyncing.notSyncingState) {
    const sanitized = { ...value };
    for (const key of [
      getConstNotSyncing.settingsProtectionConfig,
      getConstNotSyncing.isUserPro,
      getConstNotSyncing.pro_usernameData,
      getConstNotSyncing.pro_passwordData,
      getConstNotSyncing.temporary_username,
      getConstNotSyncing.temporary_password,
      getConstNotSyncing.temporary_uuid,
      getConstNotSyncing.verificationChallengeId,
      getConstNotSyncing.verificationExpiresAt,
      getConstNotSyncing.isShowVerificationScreen,
      getConstNotSyncing.emailVerificationType,
    ]) {
      delete sanitized[key];
    }
    return sanitized;
  }
  if (rootKey === getConst.system) {
    value = isolateLegacyProtection(value);
    const shared = value[getConst.sharedState];
    if (!shared || typeof shared !== "object" || Array.isArray(shared)) {
      return value;
    }
    const sanitizedShared = { ...shared };
    delete sanitizedShared[getConst.userUniqueIdentifier];
    return { ...value, [getConst.sharedState]: sanitizedShared };
  }
  return value;
}

async function createStringWithSettings(root) {
  const request = (exportRequests.get(root) ?? 0) + 1;
  exportRequests.set(root, request);
  const button = root.querySelector("#exportSettingsButton");
  button.disabled = true;
  try {
    const stored = await storageService.get([...SETTINGS_BACKUP_ROOTS]);
    if (exportRequests.get(root) !== request) return;
    const values = {};
    for (const key of SETTINGS_BACKUP_ROOTS) {
      if (Object.hasOwn(stored, key)) values[key] = removeAccountIdentityFromExport(key, stored[key]);
    }
    const encodedString = encodeString(serializeSettingsBackup(values));
    let output = root.querySelector("#exportedSettings");
    if (!output) {
      output = document.createElement("div");
      output.id = "exportedSettings";
      output.hidden = true;
      root.appendChild(output);
    }
    output.textContent = encodedString;
    button.disabled = false;
  } catch (_) {
    if (exportRequests.get(root) === request) {
      const status = root.querySelector("#backupExportStatus");
      status.textContent = getBackupCopy(appObject.app_language).failed;
      status.hidden = false;
      button.disabled = false;
      root.querySelector("#exportedSettings")?.remove();
    }
  }
}

function showImportStatus(root, key) {
  renderImportStatus(root, t(key));
}

function renderImportStatus(root, text) {
  let status = root.querySelector(".settingsBackupStatus");
  if (!status) {
    status = document.createElement("p");
    status.className = "settingsBackupStatus";
    status.setAttribute("role", "status");
    root.querySelector("#importSettingsTextField").after(status);
  }
  status.hidden = false;
  status.textContent = text;
}

function clearImportFeedback(root) {
  for (const selector of [".settingsBackupStatus", "#backupApplyStatus"]) {
    const status = root.querySelector(selector);
    if (status) status.hidden = true;
  }
  root.querySelector("#importSettingsTextField").removeAttribute("aria-invalid");
}

function showImportCompletion(root, { partial = false, free = false, refreshError = null } = {}) {
  const copy = getBackupCopy(appObject.app_language);
  renderImportStatus(root, free ? copy.importedFree : partial ? t("backup.partial") : copy.imported);
  let status = root.querySelector("#backupApplyStatus");
  if (!status && refreshError) {
    status = document.createElement("p");
    status.id = "backupApplyStatus";
    status.className = "ut-field__description";
    status.setAttribute("role", "status");
    root.querySelector(".settingsBackupStatus").after(status);
    const field = root.querySelector("#importSettingsTextField");
    field.setAttribute("aria-describedby", `${field.getAttribute("aria-describedby") ?? ""} backupApplyStatus`.trim());
  }
  if (status) {
    status.hidden = !refreshError;
    status.textContent = refreshError ? copy.applyUnconfirmed : "";
  }
}

async function completeSettingsImport(root, values, command, options) {
  const outcome = await applyImportedSettings(values, command);
  showImportCompletion(root, { ...options, ...outcome });
  await createStringWithSettings(root);
}

async function exportSettings(root, signal) {
  const button = root.querySelector("#exportSettingsButton");
  const status = root.querySelector("#backupExportStatus");
  const copy = getBackupCopy(appObject.app_language);
  if (button.disabled) return;
  return runButtonAction(button, async () => {
    status.hidden = true;
    try {
      if (!root.querySelector("#exportedSettings")) await createStringWithSettings(root);
      button.disabled = true;
      const output = root.querySelector("#exportedSettings");
      if (!output) throw new Error("settings_export_unavailable");
      await copyTextToClipboard(output.textContent);
      if (signal.aborted) return;
      clearTimeout(exportFeedbackTimers.get(root));
      button.style.minWidth = `${button.getBoundingClientRect().width}px`;
      button.textContent = copy.copied;
      configureButton(button, {variant: "secondary"});
      button.setAttribute("aria-live", "polite");
      const timer = setTimeout(() => { button.textContent = copy.exportButton; configureButton(button, {variant: "secondary"}); button.style.minWidth = ""; }, 1800);
      exportFeedbackTimers.set(root, timer);
    } catch {
      status.textContent = copy.failed;
      status.hidden = false;
    }
  });
}

async function applyImportedSettings(values, command) {
  await storageService.executeSemantic(
    command,
    { values },
    { handlePlus: false },
  );
  try {
    await messagingService.resetSettingsSignal();
    // Keep the import receipt visible, including any skipped Pro settings.
    await runtimeService.reSnapshotRuntimeConfig({ isNeedReload: true, reloadPopup: false });
    return { refreshError: null };
  } catch (error) {
    // The import is already committed. Page delivery cannot undo it or turn
    // a Free import into an unsuccessful choice that can be submitted again.
    return { refreshError: error ?? new Error("settings_import_refresh_failed") };
  }
}

async function stagePendingPlusImport(values) {
  if (!browser.storage.session) return;
  await browser.storage.session.set({
    [PENDING_PLUS_IMPORT_KEY]: {
      version: 1,
      expiresAt: Date.now() + PENDING_PLUS_IMPORT_TTL_MS,
      values,
    },
  });
}

async function resumePendingPlusImport() {
  if (!browser.storage.session) return;
  const [sessionStore, localStore] = await Promise.all([
    browser.storage.session.get(PENDING_PLUS_IMPORT_KEY),
    storageService.get(getConstNotSyncing.notSyncingState),
  ]);
  const pending = sessionStore[PENDING_PLUS_IMPORT_KEY];
  if (!pending) return;
  if (
    pending.version !== 1 ||
    !Number.isFinite(pending.expiresAt) ||
    pending.expiresAt <= Date.now() ||
    !pending.values ||
    typeof pending.values !== "object" ||
    Array.isArray(pending.values)
  ) {
    await browser.storage.session.remove(PENDING_PLUS_IMPORT_KEY);
    return;
  }
  const local =
    localStore[getConstNotSyncing.notSyncingState] ?? {};
  if (local[getConstNotSyncing.isUserPro] !== true) return;
  const outcome = await applyImportedSettings(
    pending.values,
    storageService.semanticCommands.settingsImport,
  );
  await browser.storage.session.remove(PENDING_PLUS_IMPORT_KEY);
  return outcome;
}

async function importSettings(root) {
  clearImportFeedback(root);
  const importTextfieldValue = root
    .querySelector("#importSettingsTextField")
    .value.trim();

  if (importTextfieldValue == "") {
    root.querySelector("#importSettingsTextField").setAttribute("aria-invalid", "true");
    showImportStatus(root, "backup.failed");
  } else {
    let payload;
    let ignored = [];
    try {
      ({ values: payload, ignored } = parseSettingsBackup(decodeString(importTextfieldValue)));

      await completeSettingsImport(
        root,
        payload,
        storageService.semanticCommands.settingsImport,
        { partial: ignored.length > 0 },
      );
    } catch (e) {
      if (e?.message === "settings_protection_cancelled") return;
      if (e?.code === "native_entitlement_unavailable") {
        plusPromoModalService.show({ ...e.details, error: e.code });
        return; // Preserve the import text for retry after purchase recovery.
      }
      if (e?.code === "plus_required") {
        showImportChoice({
          trigger: root.querySelector("#importSettingsButton"),
          importFree: async () => {
            clearImportFeedback(root);
            await completeSettingsImport(root, payload, storageService.semanticCommands.settingsImportFree, { free: true });
          },
          getPlus: async () => {
            if (isBrowserSafari()) return nativeAppService.open("plus");
            await stagePendingPlusImport(payload);
            await messagingService.openPlusPromo({
              plusFeature: "general",
              locale: appObject.app_language,
            });
          },
          onError: (error) => {
            if (error?.message === "settings_protection_cancelled") return;
            root.querySelector("#importSettingsTextField").setAttribute("aria-invalid", "true");
            showImportStatus(root, "backup.failed");
          },
        });
        return;
      }
      root.querySelector("#importSettingsTextField").setAttribute("aria-invalid", "true");
      showImportStatus(root, e?.message?.startsWith("settings_backup_unsupported") ? "backup.unsupported" : "backup.failed");
    }
  }
}

export function createImportExportScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen";

  root.id = "importExportScreen";
  root.innerHTML = htmlTemplates.importExportScreen;

  const importExportScreenController = new AbortController();
  const { signal } = importExportScreenController;
  const confirm = createConfirmationModal(root, signal);
  const copy = getBackupCopy(appObject.app_language);
  let importing = false;
  const field = root.querySelector("#importSettingsTextField");
  let textarea;
  function validateImport(showError = false) {
    let valid = false;
    try { parseSettingsBackup(decodeString(field.value.trim())); valid = true; } catch {}
    root.querySelector("#importSettingsButton").disabled = importing || !valid;

    if (showError) {
      clearImportFeedback(root);
      textarea?.setError(!valid && field.value.trim() ? copy.invalid : "");
    }
    textarea?.refresh();
    return valid;
  }
  const refreshExport = changes => {
    if (SETTINGS_BACKUP_ROOTS.some(key => Object.hasOwn(changes ?? {}, key))) {
      void createStringWithSettings(root).catch(() => showImportStatus(root, "backup.failed"));
    }
  };

  function mount() {
    root.querySelectorAll('[data-backup-copy]').forEach(node => node.textContent = copy[node.dataset.backupCopy]);

    for (const [id, variant] of [["exportSettingsButton", "secondary"], ["importSettingsButton", "primary"], ["resetSettingsButton", "text"]]) {
      const button = root.querySelector(`#${id}`);
      configureButton(button, {variant});
      button.removeAttribute("data-appearance");
    }
    textarea = mountTextarea(field.parentElement, {placeholder:copy.placeholder, showCounter:false, signal, validate: value => { try { if(value.trim()) parseSettingsBackup(decodeString(value.trim())); return ""; } catch { return copy.invalid; } }});
    field.addEventListener("input", () => queueMicrotask(() => { if (!signal.aborted) validateImport(true); }), {signal});
    validateImport();
    storageService.subscribe(refreshExport);
    root.querySelector("#exportSettingsButton").disabled = true;
    resumePendingPlusImport().then(outcome => {
      if (outcome && !signal.aborted) showImportCompletion(root, outcome);
    }).catch(() => showImportStatus(root, "backup.failed"))
      .finally(() => createStringWithSettings(root))
      .catch(() => showImportStatus(root, "backup.failed"));
    clearAllErrors({ root, signal });
    setBackButtonListener({
      root,
      context,
      signal,
      screenName: "moreScreen",
    });

    root
      .querySelector("#exportSettingsButton")
      .addEventListener(
        "click",
        createUiActionHandler(() => exportSettings(root, signal), {
          label: "Unable to export UnTrap settings",
        }),
        { signal },
      );

    root
      .querySelector("#importSettingsButton")
      .addEventListener(
        "click",
        createUiActionHandler(async () => {
          if (importing || !validateImport(true)) return;
          importing = true;
          field.readOnly = true;
          const operation = runButtonAction(root.querySelector("#importSettingsButton"), () => importSettings(root));
          validateImport();
          try { await operation; } finally { importing = false; field.readOnly = false; validateImport(); }
        }, {
          label: "Unable to import UnTrap settings",
        }),
        { signal },
      );

    root.querySelector("#resetSettingsButton").addEventListener(
      "click",
      createUiActionHandler(async () => {
        const status = root.querySelector("#backupResetStatus");
        status.hidden = true;
        try {
          const accepted = await confirm({
            trigger: root.querySelector("#resetSettingsButton"), id: "backupResetConfirmation",
            title: copy.resetTitle, description: copy.resetConfirm,
            cancelLabel: copy.cancel, confirmLabel: copy.resetButton, confirmVariant: "destructive",
            onConfirm: async () => {
              // Protection may wait or cancel; the current page must retain its
              // settings until the background has committed the reset.
              await storageService.executeSemantic(storageService.semanticCommands.factoryReset);
              await messagingService.resetSettingsSignal();
              await runtimeService.reSnapshotRuntimeConfig();
            },
          });
          if (accepted) location.reload();
        } catch (error) {
          if (error?.message === "settings_protection_cancelled") return;
          status.textContent = copy.failed;
          status.hidden = false;
        }
      }, { label: "Unable to reset UnTrap settings" }),
      { signal },
    );
  }

  function unmount() {
    clearTimeout(exportFeedbackTimers.get(root));
    storageService.unsubscribe(refreshExport);
    exportRequests.set(root, (exportRequests.get(root) ?? 0) + 1);
    closeImportChoice();
    importExportScreenController.abort();
  }

  return {
    element: root,
    mount,
    unmount,
  };
}
