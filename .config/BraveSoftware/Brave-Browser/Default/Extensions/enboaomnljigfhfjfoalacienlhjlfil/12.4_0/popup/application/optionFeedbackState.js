// Copyright © 2026 Yevhen Tretiakov. All rights reserved.
// Proprietary and confidential. Unauthorized use is strictly prohibited.
import { subscribeRuntimeRecovery } from "./runtimeRecoveryState.js";

// One open options document owns this state, independently of catalog rows.
// It is never persisted. A preset change retires both errors and pending writes.
export function createOptionFeedbackState() {
  let context;
  const entries = new Map();
  const listeners = new Map();
  const notify = id => { for (const listener of listeners.get(id) ?? []) listener(); };
  const retire = id => {
    entries.get(id)?.unsubscribe?.();
    entries.delete(id);
    notify(id);
  };
  return {
    setContext(next) {
      if (Object.is(context, next)) return;
      context = next;
      for (const id of [...entries.keys()]) retire(id);
    },
    begin(id) {
      retire(id);
      const operation = { id };
      entries.set(id, operation);
      return operation;
    },
    report(operation, error, value) {
      if (entries.get(operation.id) !== operation) return;
      operation.error = error;
      operation.value = value;
      operation.unsubscribe = subscribeRuntimeRecovery(error, () => {
        if (entries.get(operation.id) === operation) retire(operation.id);
      });
      notify(operation.id);
    },
    finish(operation) {
      if (entries.get(operation.id) === operation) retire(operation.id);
    },
    read(id, value) {
      const entry = entries.get(id);
      if (entry?.error && !Object.is(entry.value, value)) {
        retire(id);
        return null;
      }
      return entry?.error ?? null;
    },
    refresh() {
      for (const id of [...listeners.keys()]) notify(id);
    },
    subscribe(id, listener, signal) {
      if (signal?.aborted) return;
      const callbacks = listeners.get(id) ?? new Set();
      listeners.set(id, callbacks);
      callbacks.add(listener);
      signal?.addEventListener("abort", () => {
        callbacks.delete(listener);
        if (!callbacks.size) listeners.delete(id);
      }, { once: true });
    },
  };
}
