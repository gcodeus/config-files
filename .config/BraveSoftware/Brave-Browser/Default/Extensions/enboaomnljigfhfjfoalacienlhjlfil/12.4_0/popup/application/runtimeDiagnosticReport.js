/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import "../../shared/foundation/diagnostics/report.js";
import "../../shared/foundation/diagnostics/copy.js";
import "../../shared/foundation/diagnostics/timeline.js";
import "../../shared/runtime/storageMutationContract.js";
import { sendTabMessageForResponse } from "./tabMessageResponse.js";
import { resolveRuntimeTargetTabs } from "./appContext.js";
const PRODUCT = "UnTrap";
const storageKeyNames = Object.freeze({
  optionsState: "untrap_options_state",
  runtimeSnapshot: "untrap_runtime_snapshot",
  lifecycleMeta: "untrap_lifecycle_meta",
  remoteOptionsData: "untrap_remote_options_data",
});

const { cleanMessage, finiteOrNull, identifierOrNull, countLeafValues } = globalThis.ExtensionDiagnostics;

async function activeTabSummary(browserApi) {
  if (!browserApi?.tabs?.query) {
    return { summary: { status: "unavailable" }, tabId: null };
  }
  try {
    const tab = (
      await resolveRuntimeTargetTabs(browserApi)
    )[0];
    let hostname = null;
    try {
      hostname = new URL(tab?.url ?? "").hostname || null;
    } catch {
      hostname = null;
    }

    let siteAccess = "unknown";
    if (hostname && browserApi.permissions?.contains) {
      try {
        siteAccess = (await browserApi.permissions.contains({
          origins: [`*://${hostname}/*`],
        }))
          ? "granted"
          : "not_granted";
      } catch {
        siteAccess = "unknown";
      }
    }

    return {
      summary: {
        status: Number.isInteger(tab?.id) ? "available" : "missing",
        hostname,
        loadingState: tab?.status ?? "unknown",
        discarded: tab?.discarded === true,
        incognito: tab?.incognito === true,
        siteAccess,
      },
      tabId: Number.isInteger(tab?.id) ? tab.id : null,
    };
  } catch (error) {
    return {
      summary: { status: "error", error: cleanMessage(error?.message) },
      tabId: null,
    };
  }
}

const sanitizeBackgroundDiagnostics = globalThis.ExtensionDiagnostics.sanitizeLifecycleEvidence;

function sanitizeContentDiagnostics(value) {
  return globalThis.ExtensionDiagnostics.sanitizeContentEvidence(value);
}

async function backgroundSummary(browserApi) {
  if (!browserApi?.runtime?.sendMessage) return { status: "unavailable" };
  try {
    const value = await browserApi.runtime.sendMessage({
      action: "getRuntimeUpdateDiagnostics",
    });
    return {
      status: value == null ? "no_response" : "available",
      data: sanitizeBackgroundDiagnostics(value),
    };
  } catch (error) {
    return { status: "error", error: cleanMessage(error?.message) };
  }
}

async function contentSummary(browserApi, tabId) {
  if (!Number.isInteger(tabId) || !browserApi?.tabs?.sendMessage) {
    return { status: "unavailable" };
  }
  try {
    const value = await sendTabMessageForResponse(browserApi, tabId, {
      action: "getContentHealthReport",
    });
    return {
      status: value == null ? "no_response" : "available",
      data: sanitizeContentDiagnostics(value),
    };
  } catch (error) {
    return { status: "unreachable", error: cleanMessage(error?.message) };
  }
}

function lifecycleSummary(value) {
  if (!value || typeof value !== "object") return null;
  return {
    storageSchemaVersion: value.storageSchemaVersion ?? null,
    extensionVersion: value.extensionVersion ?? null,
    optionsVersion: value.optionsVersion ?? null,
    snapshotRevision: value.snapshotRevision ?? null,
    lastReadyAt: value.lastReadyAt ?? null,
    lastError: value.lastError ? cleanMessage(value.lastError) : null,
    migration: value.migrationJournal
      ? {
          fromVersion: value.migrationJournal.fromVersion ?? null,
          toVersion: value.migrationJournal.toVersion ?? null,
          phase: value.migrationJournal.phase ?? null,
        }
      : null,
  };
}

async function storageSummary(browserApi) {
  if (!browserApi?.storage?.local?.get) return { status: "unavailable" };
  try {
    const stored = await browserApi.storage.local.get(
      Object.values(storageKeyNames),
    );
    const optionsState = stored?.[storageKeyNames.optionsState];
    const snapshot = stored?.[storageKeyNames.runtimeSnapshot];
    return {
      status: "available",
      selectedDiagnosticKeyCount: Object.keys(stored ?? {}).length,
      diagnosticKeyCount: Object.keys(stored ?? {}).length,
      optionsState: {
        present: optionsState != null,
        categoryCount:
          optionsState && typeof optionsState === "object"
            ? Object.keys(optionsState).length
            : 0,
        entryCount: countLeafValues(optionsState),
      },
      runtimeSnapshot: {
        present: snapshot != null,
        schemaVersion: snapshot?.schemaVersion ?? null,
        contractVersion: snapshot?.contractVersion ?? null,
        revision: snapshot?.revision ?? null,
        extensionVersion: snapshot?.extensionVersion ?? null,
        optionsVersion: snapshot?.optionsVersion ?? null,
      },
      lifecycle: lifecycleSummary(stored?.[storageKeyNames.lifecycleMeta]),
      optionsCatalogPresent:
        stored?.[storageKeyNames.remoteOptionsData] != null,
    };
  } catch (error) {
    return { status: "error", error: cleanMessage(error?.message) };
  }
}

const service = globalThis.ExtensionDiagnostics.createReportService({
  product: PRODUCT, productId: "untrap", activeTabSummary, backgroundSummary, contentSummary, storageSummary,
  getStorageMutationContract: () => globalThis.UnTrapShared?.storageMutationContract,
  getPopupStartupTimelineSnapshot: () => globalThis.ExtensionDiagnosticTimeline.getPopupStartupTimelineSnapshot(),
  copy: globalThis.ExtensionDiagnosticCopy.forProduct(PRODUCT),
});
export const { build: buildRuntimeDiagnosticReport, buildManual: buildManualDiagnosticReport,
  buildError: buildErrorDiagnosticReport, buildStartup: buildStartupDiagnosticReport,
  copy: copyRuntimeDiagnosticReport, describe: describeRuntimeActionError,
  createConfirmationError: createRuntimeConfirmationError } = service;
