/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createUiActionHandler } from "./uiAction.js";
import { createOptionFeedbackState } from "./optionFeedbackState.js";

const handledErrors = new Set([
  "settings_protection_cancelled", "plus_required", "native_entitlement_unavailable",
]);

function createErrorFeedback(row, id, signal, failureMessage, readValue, state) {
  let region;
  const render = () => {
    if (signal?.aborted) return;
    const error = state.read(id, readValue(id));
    if (error && !region) {
      region = row.ownerDocument.createElement("span");
      region.className = "ut-field__error";
      region.dataset.runtimeFeedback = "true";
      region.setAttribute("role", "alert");
      row.appendChild(region);
    }
    if (region) {
      region.textContent = error ? failureMessage() : "";
      region.hidden = !error;
    }
  };
  state.subscribe(id, render, signal);
  render();
  return {
    begin: () => state.begin(id),
    finish: operation => state.finish(operation),
    report(operation, error, attemptedValue) {
      if (handledErrors.has(error?.code ?? error?.message)) {
        state.finish(operation);
        return;
      }
      // The operation may finish after a catalog remount. Record the result for
      // its successor row, but never mutate the detached row or a newer intent.
      state.report(operation, error, error?.runtimeActionContext?.settingsCommitted === true
        ? attemptedValue : readValue(id));
    },
  };
}

export function bindOptionChoiceControls({
  root, readValue, writeValue, signal, onValueRendered = () => {},
  failureMessage = () => globalThis.UnTrapUiCopy.get("options.updateFailed"),
  feedbackState = createOptionFeedbackState(),
}) {
  function bind(row, input, eventName, nextValue) {
    const feedback = createErrorFeedback(row, input.id, signal, failureMessage, readValue, feedbackState);
    const renderValue = value => {
      if (input.type === "checkbox") input.checked = Boolean(value);
      else input.value = value;
      onValueRendered(input.id, value);
    };
    row.addEventListener(eventName, createUiActionHandler(async event => {
      if (eventName === "click") event.preventDefault();
      if (row.dataset.runtimePending === "true") return;
      const next = nextValue();
      if (next == null) return;
      row.dataset.runtimePending = "true";
      const wasDisabled = input.disabled;
      input.disabled = true;
      const operation = feedback.begin();
      renderValue(next);
      // Cancelled label activation restores a checkbox after the listener returns.
      queueMicrotask(() => {
        if (row.dataset.runtimePending === "true") renderValue(next);
      });
      try {
        await writeValue(input.id, next);
        feedback.finish(operation);
      } catch (error) {
        feedback.report(operation, error, next);
        throw error;
      } finally {
        // A write may commit before runtime delivery fails. The state store knows
        // whether it committed or rolled back; the old DOM value does not.
        renderValue(readValue(input.id));
        input.disabled = wasDisabled;
        delete row.dataset.runtimePending;
      }
    }, { label: "Unable to update the UnTrap option" }), { signal });
  }

  for (const row of root.querySelectorAll(".ut-option-row:not(:has(.colorPickerWrapper))")) {
    const input = row.querySelector(".ut-switch__input");
    if (input) bind(row, input, "click", () => {
      const value = readValue(input.id);
      return value == null ? null : !value;
    });
  }
  for (const select of root.querySelectorAll('.ut-select[data-options-control="select"]')) {
    bind(select.closest(".ut-option-row"), select, "change", () => select.value);
  }
}

export function bindOptionColorControls({
  root, readValue, writeValue, signal,
  failureMessage = () => globalThis.UnTrapUiCopy.get("options.updateFailed"),
  feedbackState = createOptionFeedbackState(),
}) {
  for (const input of root.querySelectorAll(".ut-option-row input[type='color']")) {
    const row = input.closest(".ut-option-row");
    const reset = row.querySelector(".resetColorInput");
    const feedback = createErrorFeedback(row, input.id, signal, failureMessage, readValue, feedbackState);
    let timer = null, pending = null, running = false, generation = 0;
    const renderValue = value => {
      input.value = value === "default" || value == null ? "#000000" : value;
      if (value === "default" || value == null) input.removeAttribute("value");
      else input.setAttribute("value", value);
    };
    const drain = createUiActionHandler(async () => {
      if (running || !pending || signal?.aborted) return;
      const intent = pending;
      pending = null;
      running = true;
      row.dataset.runtimePending = "true";
      try {
        await writeValue(input.id, intent.value);
        feedback.finish(intent.operation);
      } catch (error) {
        if (intent.generation === generation) feedback.report(intent.operation, error, intent.value);
        throw error;
      } finally {
        running = false;
        delete row.dataset.runtimePending;
        if (!signal?.aborted && intent.generation === generation) {
          renderValue(readValue(input.id));
        }
        // Preserve newer input previews while the older write settles. A reset
        // cancels its debounce and follows any in-flight write in order.
        if (pending && timer === null) drain();
      }
    }, { label: "Unable to update the UnTrap color option" });
    const schedule = (value, immediate = false) => {
      pending = { value, generation: ++generation, operation: feedback.begin() };
      clearTimeout(timer);
      timer = null;
      renderValue(value);
      if (immediate) drain();
      else timer = setTimeout(() => { timer = null; drain(); }, 150);
    };
    input.addEventListener("input", () => schedule(input.value), { signal });
    reset?.addEventListener("click", () => schedule("default", true), { signal });
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      timer = null;
      if (pending) feedback.finish(pending.operation);
      pending = null;
    }, { once: true });
  }
}
