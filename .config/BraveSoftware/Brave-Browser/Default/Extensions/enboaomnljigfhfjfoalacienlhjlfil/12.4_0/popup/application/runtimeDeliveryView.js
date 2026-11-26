/** UnTrap for YouTube — Copyright © 2026 Yevhen Tretiakov. All rights reserved. */
import { browser } from "../../shared/globalHelpers.js";
import { createButton, runButtonAction } from "../../shared/ui/button.js";
import { getConst } from "../../shared/constants/storageKeys.js";
import { messagingService } from "../services/messagingService.js";
import { storageService } from "../services/storageService.js";
import { appObject } from "../scripts/appVars.js";
import { getRuntimeTargetContext, selectRuntimeTarget, subscribeSummaryContext } from "./appContext.js";
import { withStartupDeadline } from "./startupRequest.js";
import { createRuntimeConfirmationError } from "./runtimeDiagnosticReport.js";
import { reportRuntimeActionError, confirmRuntimeActionDelivery, getReportedRuntimeActionError } from "./runtimeActionFeedback.js";
import { reloadRuntimeTargetPage } from "./runtimePageRecovery.js";
import { runtimeDeliveryState as state, shouldShowRuntimeDelivery } from "./runtimeDeliveryState.js";
import { createRuntimeDeliveryController } from "./runtimeDeliveryController.js";
import { getRuntimeDeliveryCopy } from "./runtimeDeliveryCopy.js";

export function mountRuntimeDeliveryView(root, { signal } = {}) {
  const documentRef = root.ownerDocument;
  const copy = getRuntimeDeliveryCopy(appObject.app_language);
  const common = key => globalThis.UnTrapUiCopy.get(key);
  const request = action => withStartupDeadline(action, { timeoutMs: 3_000, errorCode: "app_context_timeout" });
  const controller = createRuntimeDeliveryController({ state,
    ensureReady: () => messagingService.ensureRuntimeReady(),
    deliver: options => messagingService.sendApplyRuntimeSignal(false, { ...options, reloadPopup: false }),
    getContext: () => request(() => getRuntimeTargetContext(browser, documentRef)),
    selectTarget: (context, target) => request(() => selectRuntimeTarget(browser, context, target)),
    reload: error => reloadRuntimeTargetPage(error),
    confirmationError: createRuntimeConfirmationError, onError: reportRuntimeActionError,
    getReportedError: () => getReportedRuntimeActionError(documentRef),
    onConfirmed: confirmRuntimeActionDelivery,
  });
  root.className = "runtime-delivery";
  const status = documentRef.createElement("p");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.setAttribute("aria-atomic", "true");
  const actions = documentRef.createElement("div");
  actions.className = "runtime-delivery__actions";
  const action = (label, run) => {
    const button = createButton({ documentRef, label, variant: "secondary" });
    button.addEventListener("click", () => {
      void runButtonAction(button, run).catch(reportRuntimeActionError);
    }, { signal });
    actions.append(button);
    return button;
  };
  const reload = action(common("runtime.reloadPage"), () => controller.recover());
  const chooser = documentRef.createElement("details");
  const summary = documentRef.createElement("summary");
  summary.textContent = copy.choose;
  const label = documentRef.createElement("label");
  const labelText = documentRef.createElement("span");
  labelText.textContent = copy.choose;
  const select = documentRef.createElement("select");
  label.append(labelText, select);
  const use = createButton({ documentRef, label: copy.use, variant: "secondary" });
  chooser.append(summary, label, use);
  root.append(status, actions, chooser);
  let context = null, contextSequence = 0, disposed = false;
  const updateVisibility = value => {
    root.hidden = !shouldShowRuntimeDelivery(value, { canChoose: !chooser.hidden });
  };
  async function refreshContext() {
    const sequence = ++contextSequence;
    try {
      const next = await controller.getContext();
      if (disposed || sequence !== contextSequence) return;
      const selectedId = context?.candidates[Number(select.value)]?.id;
      context = next;
      select.replaceChildren();
      for (const [index, tab] of next.candidates.entries()) {
        const option = documentRef.createElement("option");
        option.value = String(index);
        option.textContent = tab.title ? `${tab.title} — ${tab.url}` : tab.url;
        option.selected = tab.id === selectedId;
        select.append(option);
      }
      chooser.hidden = !next.canChoose || !next.candidates.length ||
        (next.candidates.length === 1 && next.candidates[0].id === state.read()?.pageTarget?.id);
      updateVisibility(state.read());
      use.disabled = !next.candidates.length || ["saving", "checking"].includes(state.read()?.phase);
    } catch (error) {
      if (!disposed && sequence === contextSequence) {
        chooser.hidden = true;
        // A failed lookup must not leave a stale chooser available.
        context = null;
        if (chooser.open) reportRuntimeActionError(error);
      }
    }
  }
  chooser.addEventListener("toggle", () => { if (chooser.open) void refreshContext(); }, { signal });
  use.addEventListener("click", () => {
    const selected = context?.candidates[Number(select.value)];
    if (!selected) return;
    void runButtonAction(use, async () => {
      await controller.choose(selected, context);
      chooser.open = false;
    }).catch(reportRuntimeActionError);
  }, { signal });
  const unsubscribe = state.subscribe(value => {
    updateVisibility(value);
    if (!value) return;
    root.dataset.state = value.phase;
    const busy = ["saving", "checking"].includes(value.phase);
    const message = value.phase === "error" ? copy.error
      : value.reason === "target_changed" ? copy.changed : "";
    status.textContent = message;
    status.hidden = value.phase !== "error";
    reload.hidden = !value.pageTarget || busy || value.phase === "applied";
    select.disabled = busy;
    use.disabled = busy || !context?.candidates.length;
    if (!busy) void refreshContext();
  });
  let refreshTimer;
  const refresh = event => {
    if (event?.action === "summaryVideoMetadataChanged") return;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      void refreshContext();
      if (state.read()) void controller.check();
    }, 100);
  };
  const stopContext = subscribeSummaryContext(browser, refresh, { documentRef, windowRef: globalThis });
  const targetRemoved = id => {
    if (state.read()?.pageTarget?.id === id) state.invalidate("target_changed");
  };
  const targetReplaced = (_newId, oldId) => targetRemoved(oldId);
  const targetUpdated = (id, change) => {
    const target = state.read()?.pageTarget;
    if (id !== target?.id) return;
    if (change.url && change.url !== target.url) state.invalidate("target_changed");
    else if (change.status === "loading") state.invalidate("page_loading");
  };
  const accessChanged = () => { if (state.read()) { state.invalidate("access_changed"); refresh(); } };
  browser.tabs.onRemoved?.addListener(targetRemoved);
  browser.tabs.onReplaced?.addListener(targetReplaced);
  browser.tabs.onUpdated?.addListener(targetUpdated);
  browser.permissions?.onRemoved?.addListener(accessChanged);
  browser.permissions?.onAdded?.addListener(accessChanged);
  const changed = (changes, area) => {
    if (area !== "local") return;
    const revision = changes[getConst.runtimeSnapshot]?.newValue?.revision;
    const value = state.read();
    if (Number.isSafeInteger(revision) && Number.isSafeInteger(value?.revision) && revision > value.revision) {
      state.invalidate("settings_changed", revision);
      refresh();
    }
  };
  storageService.subscribe(changed);
  if (documentRef.documentElement.dataset.surface === "app" || state.read()) void controller.check();
  else void refreshContext();
  const dispose = () => {
    disposed = true;
    clearTimeout(refreshTimer);
    controller.dispose(); unsubscribe(); stopContext(); storageService.unsubscribe(changed);
    browser.tabs.onRemoved?.removeListener(targetRemoved);
    browser.tabs.onReplaced?.removeListener(targetReplaced);
    browser.tabs.onUpdated?.removeListener(targetUpdated);
    browser.permissions?.onRemoved?.removeListener(accessChanged);
    browser.permissions?.onAdded?.removeListener(accessChanged);
  };
  signal?.addEventListener("abort", dispose, { once: true });
  return dispose;
}
