/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createDiagnosticFeedback } from "../../shared/ui/diagnosticFeedback.js";
import * as diagnostics from "./runtimeDiagnosticReport.js";
import { reloadRuntimeTargetPage } from "./runtimePageRecovery.js";
import { confirmRuntimeRecovery } from "./runtimeRecoveryState.js";
const feedback = createDiagnosticFeedback({
  reloadPage: reloadRuntimeTargetPage,
  onRecovered: confirmRuntimeRecovery,
  shouldReport: error => error?.runtimeActionContext?.feedbackSuperseded !== true,
  product: "UnTrap", copy: globalThis.ExtensionDiagnosticCopy.forProduct("UnTrap"),
  report: { build: diagnostics.buildRuntimeDiagnosticReport, buildStartup: diagnostics.buildStartupDiagnosticReport,
    copy: diagnostics.copyRuntimeDiagnosticReport, describe: diagnostics.describeRuntimeActionError },
});
const reportedRoots = new WeakMap();
const reportedErrors = new WeakMap();
export function reportRuntimeActionError(error, options) {
  const root = feedback.report(error, options);
  if (error && typeof error === "object" && root) {
    reportedRoots.set(error, root);
    reportedErrors.set(root.ownerDocument, error);
  }
  return root;
}
export function getReportedRuntimeActionError(documentRef = document) {
  const error = reportedErrors.get(documentRef);
  const root = error && reportedRoots.get(error);
  return root && documentRef.getElementById("runtimeActionError") === root ? error : null;
}
export function confirmRuntimeActionDelivery(error, result) {
  if (!confirmRuntimeRecovery(error, result)) return false;
  const root = reportedRoots.get(error);
  if (root && root.ownerDocument?.getElementById("runtimeActionError") === root) {
    feedback.clear(root.ownerDocument);
    reportedErrors.delete(root.ownerDocument);
  }
  reportedRoots.delete(error);
  return true;
}
export const { clear: clearRuntimeActionError,
  notice: reportRuntimeActionNotice, isRuntimeActionError, installBoundary: installRuntimeActionErrorBoundary,
  renderStartup: renderStartupError, createCopyButton: createErrorDiagnosticCopyButton } = feedback;
