/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createOutlineIcon } from "./outlineIcons.js";
import { configureButton, runButtonAction } from "./button.js";
import { createInformationalToast } from "./informationalToast.js";
import { createDialogController, createDialogShell } from "./dialog.js";

export function createDiagnosticFeedback({ product, report, copy: textCopy, reloadPage, onRecovered, shouldReport = () => true }) {
const unifiedButtons = product === "UnTrap";
const boundaryKey = `__${product}RuntimeActionBoundaryInstalled`;
const { build: buildRuntimeDiagnosticReport, buildStartup: buildStartupDiagnosticReport,
  copy: copyRuntimeDiagnosticReport, describe: describeRuntimeActionError } = report;
const ALERT_ID = "runtimeActionError";
const TITLE_ID = "runtimeActionErrorTitle";
const MESSAGE_ID = "runtimeActionErrorMessage";
const feedbackByDocument = new WeakMap();

async function reloadActivePage(error, documentRef, sourceError) {
  if (reloadPage) {
    const active = feedbackByDocument.get(documentRef);
    const result = await reloadPage(error);
    // Activating the target tab dismisses this dialog on visibilitychange.
    // Recovery belongs to the original operation, not the dialog's lifetime.
    // Subscribers must use error identity to ignore superseded operations.
    onRecovered?.(sourceError, result);
    if (feedbackByDocument.get(documentRef) === active) {
      clearRuntimeActionError(documentRef);
    }
    return;
  }
  const api = globalThis.browser ?? globalThis.chrome;
  const tabs = await api.tabs.query({ currentWindow: true, active: true });
  if (Number.isInteger(tabs[0]?.id)) await api.tabs.reload(tabs[0].id);
  window.close();
}

function clearRuntimeActionError(documentRef = document) {
  const active = feedbackByDocument.get(documentRef);
  active?.controller?.destroy();
  active?.toast?.destroy();
  active?.root?.remove();
  feedbackByDocument.delete(documentRef);
  documentRef.getElementById(ALERT_ID)?.remove();
}

function element(documentRef, tagName, className) {
  const node = documentRef.createElement(tagName);
  node.className = className;
  return node;
}

function reportRuntimeActionNotice(message, documentRef = document) {
  const active = feedbackByDocument.get(documentRef);
  if (active?.toast?.update(message)) return active.root;
  clearRuntimeActionError(documentRef);
  const toast = createInformationalToast({ documentRef, message, closeLabel: textCopy("dismissNotification") });
  toast.root.id = ALERT_ID;
  if (product === "Shorts Blocker") {
    toast.root.dataset.utSurface = "";
    toast.root.dataset.theme = documentRef.documentElement?.getAttribute?.("data-theme") ?? "dark";
  }
  feedbackByDocument.set(documentRef, { root: toast.root, toast });
  return toast.root;
}

function reportRuntimeActionError(error, documentRef = document) {
  if (!shouldReport(error)) return;
  clearRuntimeActionError(documentRef);
  const capturedError = Object.assign(new Error(error?.message ?? String(error)), {
    name: error?.name ?? "Error", stack: error?.stack, details: error?.details,
    runtimeActionContext: { ...error?.runtimeActionContext, capturedAt: error?.runtimeActionContext?.capturedAt ?? Date.now() },
  });
  const description = describeRuntimeActionError(capturedError);
  const shell = createDialogShell({
    documentRef,
    id: "runtimeActionFeedbackDialog",
    titleId: TITLE_ID,
    descriptionId: MESSAGE_ID,
    role: "alertdialog",
    closeLabel: textCopy("close"),
  });
  shell.overlay.id = ALERT_ID;
  if (product === "Shorts Blocker") {
    shell.overlay.dataset.utSurface = "";
    shell.overlay.dataset.theme = documentRef.documentElement?.getAttribute?.("data-theme") ?? "dark";
  }
  shell.title.textContent = description.title;
  shell.description.textContent = description.message;

  const alertHeading = element(
    documentRef,
    "div",
    "ut-dialog__alert-heading",
  );
  const icon = element(documentRef, "div", "ut-dialog__alert-icon");
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i>';
  shell.heading.remove();
  alertHeading.append(icon, shell.heading);
  shell.header.prepend(alertHeading);

  shell.body.classList.add("ut-dialog__body-stack");
  const details = element(documentRef, "div", "ut-dialog__diagnostic");
  const detailsLabel = element(
    documentRef,
    "span",
    "ut-dialog__diagnostic-label",
  );
  detailsLabel.textContent = textCopy("details");
  const code = element(documentRef, "code", "ut-dialog__diagnostic-code");
  code.textContent = description.code;
  details.append(detailsLabel, code);

  const copy = createErrorDiagnosticCopyButton({
    documentRef,
    reportFactory: () => buildRuntimeDiagnosticReport(capturedError),
  });
  shell.body.append(details, copy);

  shell.footer.classList.add("ut-dialog__actions");
  if (unifiedButtons) shell.footer.classList.add("ut-button-group");
  else shell.footer.dataset.responsive = "stack";
  const reload = element(documentRef, "button", "ut-button");
  reload.type = "button";
  reload.dataset.variant = "primary";
  reload.textContent = description.recovery === "reopen_extension" ? textCopy("reopen") : textCopy("reloadPage");
  reload.hidden = description.recovery === "retry_setting";
  if (unifiedButtons) configureButton(reload, {variant: "primary"});
  reload.addEventListener("click", () => {
    if (unifiedButtons) {
      void runButtonAction(reload, () => description.recovery === "reopen_extension"
        ? globalThis.location.reload() : reloadActivePage(capturedError, documentRef, error)).catch(() => {});
      return;
    }
    if (description.recovery === "reopen_extension") globalThis.location.reload();
    else void reloadActivePage(capturedError, documentRef, error).catch(() => { reload.disabled = false; });
  });
  if (!reload.hidden) shell.footer.append(reload);
  else shell.footer.remove();

  (documentRef.body ?? documentRef.documentElement)?.prepend(shell.overlay);
  let active;
  const controller = createDialogController({
    overlay: shell.overlay,
    surface: shell.surface,
    initialFocus: reload.hidden ? shell.closeButton : reload,
    removeOnClose: true,
    onClosed() {
      if (feedbackByDocument.get(documentRef) === active) {
        feedbackByDocument.delete(documentRef);
      }
    },
  });
  active = { controller, root: shell.overlay };
  feedbackByDocument.set(documentRef, active);
  controller.open({ reason: "runtime-action-error" });
  return shell.overlay;
}

function isRuntimeActionError(error) {
  return Boolean(
    error &&
      typeof error === "object" &&
      error.runtimeActionContext &&
      typeof error.runtimeActionContext === "object",
  );
}

function installRuntimeActionErrorBoundary(
  windowRef = window,
  documentRef = document,
) {
  if (windowRef[boundaryKey]) return;
  windowRef[boundaryKey] = true;
  windowRef.addEventListener("unhandledrejection", (event) => {
    if (!isRuntimeActionError(event.reason)) return;
    reportRuntimeActionError(event.reason, documentRef);
    event.preventDefault();
  });
}
function createErrorDiagnosticCopyButton({
  documentRef = document,
  reportFactory,
  copyReport = copyRuntimeDiagnosticReport,
  className = "ut-button",
  block = true,
  onCopyState,
} = {}) {
  if (typeof reportFactory !== "function") {
    throw new TypeError("Diagnostic report factory must be a function");
  }

  const button = documentRef.createElement("button");
  button.type = "button";
  button.className = className;
  button.dataset.variant = "secondary";
  if (block) button.dataset.block = "";
  button.textContent = textCopy("copy");
  button.setAttribute("aria-live", "polite");
  if (unifiedButtons) configureButton(button, {variant: "secondary", fullWidth: block});

  let reportPromise = null;
  let collectedReport = null;
  button.addEventListener("click", () => {
    if (button.disabled) return;
    if (!unifiedButtons) {
      button.disabled = true;
      button.setAttribute("aria-busy", "true");
      button.textContent = textCopy("copying");
    }
    reportPromise ??= Promise.resolve().then(reportFactory).then(value => {
      collectedReport = value;
      return value;
    }).catch(error => {
      reportPromise = null;
      throw error;
    });

    if (unifiedButtons) {
      // Start clipboard access in the trusted click, before awaiting report generation.
      let operation;
      try { operation = copyReport(collectedReport ?? reportPromise); }
      catch (error) { operation = Promise.reject(error); }
      void runButtonAction(button, () => operation).then(() => {
        button.dataset.state = "success";
        button.textContent = textCopy("copied");
        onCopyState?.("success", button);
      }, () => {
        button.dataset.state = "error";
        button.textContent = textCopy("copyFailed");
        onCopyState?.("error", button);
      }).finally(() => configureButton(button, {variant: "secondary", fullWidth: block}));
      return;
    }
    void copyReport(collectedReport ?? reportPromise)
      .then(() => {
        button.dataset.state = "success";
        button.textContent = textCopy("copied");
      })
      .catch(() => {
        button.dataset.state = "error";
        button.textContent = textCopy("copyFailed");
      })
      .finally(() => {
        button.disabled = false;
        button.removeAttribute("aria-busy");
      });
  });

  return button;
}
function getErrorCode(error) {
  const message = error?.message;
  return typeof message === "string" && message.trim()
    ? message.trim().slice(0, 160)
    : "popup_startup_failed";
}

function renderStartupError(
  error,
  {
    documentRef = globalThis.document,
    reload = () => globalThis.location.reload(),
    retry,
    buildDiagnosticReport = buildStartupDiagnosticReport,
    copyDiagnosticReport,
  } = {},
) {
  const app = documentRef?.getElementById("app") ?? documentRef?.body;
  if (!app) return false;
  documentRef.documentElement?.removeAttribute?.("disabled");

  if (documentRef.documentElement?.dataset) {
    documentRef.documentElement.dataset.extensionState = "enabled";
  }

  const container = documentRef.createElement("section");
  container.className = "ut-status startupError";
  if (product === "Shorts Blocker") {
    container.dataset.utSurface = "";
    container.dataset.theme = documentRef.documentElement?.getAttribute?.("data-theme") ?? "dark";
  }
  container.setAttribute("role", "alert");

  const icon = documentRef.createElement("div");
  icon.className = "ut-status__icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = "!";

  const title = documentRef.createElement("h1");
  title.className = "ut-status__title";
  title.textContent = textCopy("startupTitle");

  const message = documentRef.createElement("p");
  message.className = "ut-status__description";
  message.textContent = textCopy(typeof retry === "function" ? "startupRetryMessage" : "startupMessage");

  const details = documentRef.createElement("code");
  details.className = "ut-status__code";
  details.textContent = /^[A-Za-z0-9_.:-]+$/.test(getErrorCode(error)) ? getErrorCode(error) : "popup_startup_failed";

  let copyState;
  const errorCapturedAt = Date.now();
  const copyButton = createErrorDiagnosticCopyButton({
    documentRef,
    reportFactory: () =>
      buildDiagnosticReport(error, { capturedAt: errorCapturedAt }),
    ...(copyDiagnosticReport ? { copyReport: copyDiagnosticReport } : {}),
    className: "ut-button startupErrorDiagnostic",
    block: false,
    onCopyState: (state, button) => copyState?.(state, button),
  });

  const retryButton = documentRef.createElement("button");
  retryButton.type = "button";
  retryButton.className = "ut-button startupErrorRetry";
  retryButton.dataset.variant = "primary";
  if (typeof retry === "function") {
    retryButton.textContent = textCopy("retryStartup");
    retryButton.addEventListener("click", () => {
      if (retryButton.disabled) return;
      if (unifiedButtons) {
        void runButtonAction(retryButton, retry).catch(() => {});
        return;
      }
      retryButton.disabled = true;
      retryButton.setAttribute("aria-busy", "true");
      retryButton.textContent = textCopy("retryingStartup");
      // The startup owner replaces this error view on success or a new failure.
      // If the callback itself rejects, leave the existing recovery usable.
      void Promise.resolve().then(retry).catch(() => {}).finally(() => {
        retryButton.disabled = false;
        retryButton.removeAttribute("aria-busy");
        retryButton.textContent = textCopy("retryStartup");
      });
    });
  } else {
    retryButton.textContent = textCopy("reopen");
    retryButton.addEventListener("click", reload, { once: true });
  }

  if (unifiedButtons) configureButton(retryButton, {variant: "primary"});
  if (unifiedButtons) {
    container.dataset.recovery = "timeline";
    message.textContent = textCopy("recoveryIntro");
    retryButton.textContent = textCopy("reopen");
    configureButton(retryButton, {variant: "primary"});
    const timeline = element(documentRef, "ol", "ut-startup-recovery");
    const step = (number, heading, description, action) => {
      const item = element(documentRef, "li", "ut-startup-recovery__step");
      const marker = element(documentRef, "span", "ut-startup-recovery__marker");
      marker.setAttribute("aria-hidden", "true");
      marker.textContent = String(number);
      const body = element(documentRef, "div", "ut-startup-recovery__body");
      const headingNode = element(documentRef, "h2", "ut-startup-recovery__heading");
      headingNode.textContent = textCopy(heading);
      const descriptionNode = element(documentRef, "p", "ut-startup-recovery__description");
      descriptionNode.textContent = textCopy(description);
      body.append(headingNode, descriptionNode, action);
      item.append(marker, body);
      timeline.append(item);
      return {marker, body};
    };
    const decorateCopy = (button, name) => {
      const symbol = createOutlineIcon(name, documentRef);
      symbol.classList.add("ut-button__icon");
      button.prepend(symbol);
    };
    decorateCopy(copyButton, "copy");
    step(1, "recoveryReopenTitle", "recoveryReopenDescription", retryButton);
    const copyStep = step(2, "copy", "recoveryCopyDescription", copyButton);
    const feedback = element(documentRef, "p", "ut-startup-recovery__feedback");
    feedback.setAttribute("role", "status");
    feedback.setAttribute("aria-live", "polite");
    copyStep.body.append(feedback);
    copyState = (state, button) => {
      feedback.className = "ut-startup-recovery__feedback" + (state === "success" ? " ut-visually-hidden" : "");
      if (state === "success") {
        copyStep.marker.replaceChildren(createOutlineIcon("check", documentRef));
        feedback.textContent = textCopy("copied");
        decorateCopy(button, "check");
      } else {
        feedback.textContent = textCopy("recoveryCopyFailed");
        decorateCopy(button, "copy");
      }
      feedback.dataset.state = state;
    };
    const support = element(documentRef, "a", "ut-link-button ut-startup-recovery__support");
    support.href = "https://untrap.app/support";
    support.target = "_blank";
    support.rel = "noopener noreferrer";
    support.textContent = textCopy("recoverySupportLink");
    support.append(createOutlineIcon("external", documentRef));
    step(3, "recoverySupportTitle", "recoverySupportDescription", support);
    const metadata = element(documentRef, "p", "ut-startup-recovery__metadata");
    const label = element(documentRef, "span", "");
    label.textContent = textCopy("recoveryErrorCode") + " ";
    metadata.append(label, details);
    container.append(icon, title, message, timeline, metadata);
  } else {
    container.append(icon, title, message, details, copyButton, retryButton);
  }
  app.replaceChildren(container);
  return true;
}

return { clear: clearRuntimeActionError, report: reportRuntimeActionError, notice: reportRuntimeActionNotice,
  isRuntimeActionError, installBoundary: installRuntimeActionErrorBoundary,
  renderStartup: renderStartupError, createCopyButton: createErrorDiagnosticCopyButton };
}
