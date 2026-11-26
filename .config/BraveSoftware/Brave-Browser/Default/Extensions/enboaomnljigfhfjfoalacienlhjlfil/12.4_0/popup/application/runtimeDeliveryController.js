/** UnTrap for YouTube — Copyright © 2026 Yevhen Tretiakov. All rights reserved. */
import { runtimeDeliveryOutcome } from "./runtimeDeliveryState.js";

// All asynchronous actions belong to a state generation. Neither a late reply
// nor a completed recovery may confirm a newer setting or another chosen page.
export function createRuntimeDeliveryController({ state, ensureReady, deliver,
  getContext, selectTarget, reload, confirmationError, getReportedError = () => null,
  onError = () => {}, onConfirmed = () => {} }) {
  let disposed = false;
  let checking = false;
  let selecting = false;
  let refreshRequested = false;
  let ownedToken = null;
  const current = token => !disposed && state.isCurrent(token);
  const confirmed = (token, error, result) => {
    if (!current(token) || !error) return;
    try { onConfirmed(error, result); }
    catch { console.warn("Unable to retire previous runtime feedback"); }
  };
  const errorFor = (revision, delivery) => {
    const error = confirmationError(delivery?.error ?? delivery?.response?.error ?? "runtime_apply_unconfirmed", {
    settingsCommitted: true, expectedRevision: revision, delivery, pageTarget: delivery?.pageTarget,
    });
    error.runtimeActionContext ??= {};
    error.runtimeActionContext.pageTarget = delivery?.pageTarget;
    return error;
  };
  async function check({ target, userAction = false } = {}) {
    if (disposed || selecting) return;
    if (checking) { refreshRequested = true; return; }
    const previous = state.read();
    if (!userAction && ["saving", "checking"].includes(previous?.phase)) return;
    if (!target && previous?.reason === "target_changed") return;
    target ??= previous?.pageTarget ?? undefined;
    // Automatic diagnostics can change while a previously reported failure is
    // still visible. Capture its identity before yielding, never after the ACK.
    const feedbackErrors = new Set([previous?.error, getReportedError()]);
    checking = true;
    const token = state.begin();
    ownedToken = token;
    try {
      const ready = await ensureReady();
      if (!current(token)) return;
      if (!ready?.ready) throw new Error(ready?.error ?? "runtime_snapshot_unavailable");
      const revision = ready.snapshot?.revision;
      state.saved(token, revision);
      const delivery = await deliver({ expectedRevision: revision, target });
      if (!current(token)) return;
      let error = runtimeDeliveryOutcome(delivery, revision).phase === "error" ? errorFor(revision, delivery) : null;
      const previousContext = previous?.error?.runtimeActionContext;
      // An automatic retry must not replace the identity used by the visible
      // feedback/recovery subscriptions for this exact failed operation.
      if (!userAction && error && previous?.error?.message === error.message &&
          previousContext?.settingsCommitted === true && previousContext.expectedRevision === revision &&
          Number.isInteger(previousContext.pageTarget?.id) &&
          previousContext.pageTarget.id === delivery.pageTarget?.id &&
          previousContext.pageTarget.url === delivery.pageTarget?.url &&
          previousContext.pageTarget.windowId === delivery.pageTarget?.windowId) {
        error = previous.error;
      }
      state.finish(token, delivery, { error, navigationOnly: previous?.navigationOnly === true });
      if (!error && runtimeDeliveryOutcome(delivery, revision).phase === "applied") {
        for (const feedbackError of feedbackErrors) {
          confirmed(token, feedbackError, { ...delivery.response, pageTarget: delivery.pageTarget });
        }
      }
      if (error && userAction) onError(error);
      return delivery;
    } catch (error) {
      if (current(token)) { state.fail(token, error); if (userAction) onError(error); }
    } finally {
      checking = false;
      if (refreshRequested) { refreshRequested = false; void check(); }
    }
  }
  return {
    check,
    async choose(target, context) {
      if (disposed || checking || selecting) return;
      // Invalidate proof before selection yields. The background validates the
      // window and URL again; a stale menu cannot redirect a later operation.
      state.invalidate("target_changed");
      const token = state.read()?.token;
      selecting = true;
      try {
        const selected = await selectTarget(context, target);
        selecting = false;
        if (current(token)) await check({ target: selected, userAction: true });
      } catch (error) {
        if (current(token)) { state.fail(token, error); onError(error); }
      } finally { selecting = false; }
    },
    getContext,
    async recover() {
      const previous = state.read();
      if (disposed || checking || !previous?.pageTarget) return;
      const feedbackErrors = new Set([previous.error, getReportedError()]);
      checking = true;
      const token = state.begin();
      ownedToken = token;
      state.saved(token, previous.revision);
      const error = errorFor(previous.revision, { pageTarget: previous.pageTarget });
      try {
        const result = await reload(error);
        if (!current(token)) return;
        const delivery = { supported: true, delivered: true, response: result,
          pageTarget: result.confirmedPageTarget ?? result.pageTarget };
        if (runtimeDeliveryOutcome(delivery, previous.revision).phase !== "applied") throw new Error("runtime_page_recovery_unconfirmed");
        state.finish(token, delivery, { navigationOnly: previous.navigationOnly === true });
        for (const feedbackError of feedbackErrors) confirmed(token, feedbackError, result);
      } catch (failure) {
        failure.runtimeActionContext ??= { settingsCommitted: true,
          expectedRevision: previous.revision, pageTarget: previous.pageTarget };
        if (current(token)) { state.fail(token, failure); onError(failure); }
      } finally {
        checking = false;
        if (refreshRequested) { refreshRequested = false; void check(); }
      }
    },
    dispose() {
      disposed = true;
      // A route change can unmount this controller while its request is alive.
      // Do not leave its replacement view stuck in an abandoned checking state.
      if (state.isCurrent(ownedToken) && ["saving", "checking"].includes(state.read()?.phase)) state.clear();
    },
  };
}
