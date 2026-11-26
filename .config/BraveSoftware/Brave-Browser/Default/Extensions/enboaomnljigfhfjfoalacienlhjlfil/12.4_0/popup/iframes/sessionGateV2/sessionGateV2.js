import { configureButton } from "../../../shared/ui/button.js";
/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getBlockInterventionCopy } from "./blockInterventionCopy.js";

import { mountBreakIntervention } from "./breakIntervention.js";
import { getBreakInterventionCopy } from "./breakInterventionCopy.js";

import { mountSessionConfigurator } from "./sessionConfigurator.js";

import { mountEntryIntervention } from "./entryIntervention.js";

import { mountFormControls } from "../../application/formControls.js";

import { createDialogController } from "../../../shared/ui/dialog.js";
import {
  getLocalizedTextForLocale,
  getNamesObjectFromScreenTraslation,
} from "../../scripts/screenTranslation.js";
import { getSessionGateCopy } from "./sessionGateCopy.js";

(function initializeSessionGateIframe(root) {
  const CHANNEL = "untrap-session-gate-v2";
  const app = document.getElementById("sessionGate");
  let locale = "en";
  let gate = { type: "none" };
  let renderedPresentation = null;
  let renderedLocale = null;
  let selectedEnvironmentId = null;
  let temporaryValues = null;
  let busy = false;
  let countdownTimer = null;
  let entryView = null;
  let setupView = null;
  let breakView = null;
  let cooldownPromptOpen = false;
  let activeDialogController = null;
  const disabledBeforeRequest = new Map();
  const commandActions = new Set([
    "confirm_entry", "decline_entry", "update_preparation", "start_session",
    "skip_cooldown", "save_environment_defaults",
  ]);

  function setBusy(value) {
    busy = value;
    if (entryView) { entryView.setBusy(value); return; }
    if (setupView) { setupView.setBusy(value); return; }
    if (busy) {
      for (const button of app.querySelectorAll("button")) {
        if (!disabledBeforeRequest.has(button)) disabledBeforeRequest.set(button, button.disabled);
        button.disabled = true;
      }
    } else {
      for (const [button, disabled] of disabledBeforeRequest) button.disabled = disabled;
      disabledBeforeRequest.clear();
    }
    const confirm = app.querySelector("[data-prompt-confirm]");
    if (confirm) {
      confirm.setAttribute("aria-busy", String(value));
      if (value) confirm.dataset.loading = "true";
      else delete confirm.dataset.loading;
    }
    breakView?.setBusy(value);
  }

  function send(payload) {
    if (commandActions.has(payload.action)) {
      if (busy) return;
      for (const target of app.querySelectorAll("[data-error]")) target.hidden = true;
      setBusy(true);
    }
    root.parent.postMessage({ channel: CHANNEL, ...payload }, "*");
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[character]);
  }

  function translated(selector) {
    const translation = getNamesObjectFromScreenTraslation(selector);
    const messages = translation?.text ?? translation?.attrVal;
    if (!messages) {
      throw new TypeError(`Unknown Session Gate translation: ${selector}`);
    }
    return getLocalizedTextForLocale(messages, locale);
  }

  function copy() {
    return getSessionGateCopy(locale);
  }

  function environmentById(id) {
    return gate.plan?.environment?.environments?.find((environment) =>
      environment.id === id) ?? null;
  }

  function preparedEnvironmentId(value) {
    const plan = value?.plan?.environment ?? {};
    return value?.selectedEnvironmentId ?? plan.environmentId ??
      plan.currentEnvironmentId ?? plan.environments?.[0]?.id ?? null;
  }

  function effectiveValues() {
    const globals = gate.plan?.time?.globalDefaults ?? {};
    const environment = environmentById(selectedEnvironmentId);
    const defaults = environment?.sessionDefaults ?? {};
    const durationMinutes = defaults.durationInfinite === true
      ? null
      : defaults.durationMinutes ?? globals.durationMinutes ?? null;
    const inactivityTimeoutMinutes =
      defaults.inactivityTimeoutMinutes ?? defaults.timeoutMinutes ??
      globals.inactivityTimeoutMinutes ?? null;
    return {
      durationMinutes,
      durationInfinite: durationMinutes === null,
      inactivityTimeoutMinutes,
      ...(temporaryValues ?? {}),
    };
  }

  function clearCountdown() {
    if (countdownTimer) root.clearInterval(countdownTimer);
    countdownTimer = null;
  }

  let formControls;
  function replaceAppContent(markup) {
    breakView?.destroy();
    breakView = null;
    setupView?.destroy();
    setupView = null;
    entryView?.destroy();
    entryView = null;
    formControls?.destroy();
    activeDialogController?.destroy();
    activeDialogController = null;
    app.innerHTML = markup;
    formControls = mountFormControls(app);
  }

  function renderPromptCharacters(prompt) {
    return [...String(prompt ?? "")].map((character) =>
      `<span class="ut-dialog__prompt-character">${escapeHtml(character)}</span>`).join("");
  }

  function renderConfirmationModal({
    title,
    description,
    prompt,
    confirmLabel,
  }) {
    return `<div class="ut-overlay sessionGateConfirmationOverlay" data-presentation="dialog" data-state="closed" aria-hidden="true" hidden>
      <div class="ut-overlay__backdrop" data-ut-overlay-dismiss aria-hidden="true"></div>
      <section class="ut-surface iframeConfirmationDialog" id="confirmActionModal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-action-title" aria-describedby="confirm-action-description" tabindex="-1">
        <header class="ut-surface__header">
          <div class="ut-dialog__alert-heading">
            <div class="ut-dialog__alert-icon" aria-hidden="true"><i class="fa-solid fa-triangle-exclamation"></i></div>
            <div class="ut-surface__heading">
              <h2 class="ut-surface__title" id="confirm-action-title">${escapeHtml(title)}</h2>
              <p class="ut-surface__description" id="confirm-action-description">${escapeHtml(description)}</p>
            </div>
          </div>
          <button type="button" class="ut-icon-button" data-purpose="close" data-prompt-cancel aria-label="${escapeHtml(translated(".cancel-button-text"))}">
            <span class="ut-close-icon" aria-hidden="true"></span>
          </button>
        </header>
        <div class="ut-surface__body ut-dialog__body-stack">
          <div class="promtWrapper">
            <div class="ut-dialog__body-stack">
              <div class="ut-dialog__prompt">${renderPromptCharacters(prompt)}</div>
              <label class="ut-field">
                <span class="ut-field__control">
                  <input type="text" class="ut-input promtInput" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" maxlength="1000" aria-label="${escapeHtml(translated(".entry-confirmation-prompt-title"))}" />
                </span>
                <span class="ut-dialog__counter"><span class="promtDynamicCount">0</span><span>/${String(prompt ?? "").length}</span></span>
              </label>
            </div>
          </div>
          <p class="sessionGateError" data-error hidden></p>
        </div>
        <footer class="ut-surface__footer ut-dialog__actions ut-button-group">
          <button type="button" class="ut-button" data-variant="secondary" data-prompt-cancel>${escapeHtml(translated(".cancel-button-text"))}</button>
          <button type="button" class="ut-button" data-variant="text" data-prompt-confirm disabled>${escapeHtml(confirmLabel)}</button>
        </footer>
      </section>
    </div>`;
  }

  function bindConfirmationModal({ prompt, onCancel, onConfirm }) {
    const input = app.querySelector(".promtInput");
    const confirmButton = app.querySelector("[data-prompt-confirm]");
    if (!input || !confirmButton) return;
    configureButton(confirmButton, {variant: "text"});
    app.querySelectorAll("button.ut-button[data-prompt-cancel]").forEach(button => configureButton(button, {variant: "secondary"}));
    const updatePrompt = () => {
      const value = input.value;
      app.querySelector(".promtDynamicCount").textContent = value.length;
      app.querySelectorAll(".ut-dialog__prompt-character").forEach((span, index) => {
        if (index >= value.length) delete span.dataset.match;
        else span.dataset.match = String(value[index] === prompt[index]);
      });
      confirmButton.disabled = busy || value !== prompt;
    };
    input.addEventListener("input", updatePrompt);
    app.querySelectorAll("[data-prompt-cancel]").forEach((button) =>
      button.addEventListener("click", onCancel));
    confirmButton.addEventListener("click", () => onConfirm(input.value));
    const overlay = app.querySelector(".sessionGateConfirmationOverlay");
    activeDialogController = createDialogController({
      overlay,
      surface: overlay?.querySelector(".ut-surface"),
      initialFocus: input,
      onDismiss: onCancel,
    });
    activeDialogController.open({ reason: "session-gate-confirmation" });
  }

  function renderBlock() {
    const temporary = gate.type === "temporary_block";
    replaceAppContent(`<section class="block-intervention intervention-canvas" data-block-type="${temporary ? "temporary" : "schedule"}" aria-labelledby="block-title">
      <div class="block-intervention__group">
        <h1 id="block-title">${escapeHtml(copy().youtubeBlocked)}</h1>
        <p class="block-intervention__timer" data-deadline></p>
        <p class="block-intervention__label">${escapeHtml(getBlockInterventionCopy(locale).remainingTime)}</p>
      </div>
    </section>`);
    const deadline = gate.endsAt ?? gate.nextBoundaryAt;
    const target = app.querySelector("[data-deadline]");
    if (deadline && target) startDeadlineDisplay(deadline, target);
  }

  function startDeadlineDisplay(deadline, target) {
    // Display-only: SessionManager remains authoritative. The visible gate only
    // reports that its known boundary has arrived so the background can
    // reconcile promptly when browser alarms are delivered late.
    clearCountdown();
    let boundaryReported = false;
    const update = () => {
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1_000));
      const minutes = Math.floor(seconds / 60);
      target.textContent = `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
      if (seconds === 0 && !boundaryReported) {
        boundaryReported = true;
        clearCountdown();
        send({
          action: "deadline_reached",
          gateType: gate.type,
          sessionId: gate.sessionId ?? null,
          deadline,
        });
      }
    };
    update();
    if (!boundaryReported) {
      countdownTimer = root.setInterval(update, 1_000);
    }
  }

  function renderCooldown() {
    const breakCopy = getBreakInterventionCopy(locale);
    replaceAppContent(`<div data-break-root></div>
    ${cooldownPromptOpen ? renderConfirmationModal({
      title: breakCopy.skip,
      description: translated(".duration-cooldown-skip-session-modal-text"),
      prompt: gate.skipPrompt,
      confirmLabel: breakCopy.skip,
    }) : ""}`);
    breakView = mountBreakIntervention({
      container: app.querySelector('[data-break-root]'), deadline: gate.endsAt, locale,
      canSkip: gate.canSkip !== false,
      onDeadline() {
        cooldownPromptOpen = false;
        activeDialogController?.destroy();
        activeDialogController = null;
        app.querySelector('.sessionGateConfirmationOverlay')?.remove();
        send({ action: "deadline_reached", gateType: gate.type, sessionId: gate.sessionId ?? null, deadline: gate.endsAt });
      },
      onSkip() {
        if (gate.skipPrompt) {
          cooldownPromptOpen = true;
          renderCooldown();
          return;
        }
        send({
          action: "skip_cooldown",
          sessionId: gate.sessionId,
          confirmationPrompt: "",
        });
      },
    });
    if (cooldownPromptOpen) {
      bindConfirmationModal({
        prompt: gate.skipPrompt,
        onCancel: () => {
          cooldownPromptOpen = false;
          renderCooldown();
        },
        onConfirm: (confirmationPrompt) => send({
          action: "skip_cooldown",
          sessionId: gate.sessionId,
          confirmationPrompt,
        }),
      });
    }
  }

  function renderEntry() {
    replaceAppContent("");
    const entry = gate.entry ?? {};
    entryView = mountEntryIntervention({
      container: app,
      // The model stores the default attention message as an empty string.
      // Countdown visibility must not suppress that localized message.
      entry: { ...entry, message: entry.message?.trim() ? entry.message : translated(".entry-attention-text-by-default") },
      availableAt: gate.entryAvailableAt ?? Date.now(),
      locale,
      notNowLabel: translated(".entry-confirmation-no-button"),
      onDecline: () => send({ action: "decline_entry", preparationId: gate.preparationId }),
      onConfirm: (confirmationPrompt) => send({ action: "confirm_entry", preparationId: gate.preparationId, confirmationPrompt }),
    });
  }

  function renderSetup() {
    const plan = gate.plan?.environment ?? {};
    const environments = plan.environments ?? [];
    selectedEnvironmentId ??= preparedEnvironmentId(gate);
    replaceAppContent("");
    setupView = mountSessionConfigurator({
      container: app, locale, environments, selectedId: selectedEnvironmentId,
      showPreset: plan.mode === "ask" || plan.mode === "environment",
      canChoose: plan.mode === "ask", timeEnabled: gate.plan?.time?.explicitTimeControlsEnabled === true,
      values: effectiveValues(),
      onPreset(id) {
        selectedEnvironmentId = id;
        temporaryValues = null;
        send({ action: "update_preparation", preparationId: gate.preparationId,
          environmentId: id, temporaryValues: null });
        return effectiveValues();
      },
      onChange(values) { temporaryValues = values; },
      onStart(values) { send({ action: "start_session", preparationId: gate.preparationId,
        temporaryValues: gate.plan?.time?.explicitTimeControlsEnabled === true ? values : null,
        ...(plan.mode === "ask" ? { environmentId: selectedEnvironmentId } : {}),
      }); },
    });
  }

  function render() {
    clearCountdown();
    if (gate.type === "temporary_block" || gate.type === "scheduled_block") renderBlock();
    else if (gate.type === "cooldown") renderCooldown();
    else if (gate.type === "entry_confirmation") renderEntry();
    else if (gate.type === "session_setup") renderSetup();
    else replaceAppContent("");
    if (busy) setBusy(true);
    root.requestAnimationFrame(() => {
      const preferred = app.querySelector(
        '.ut-overlay[data-state="open"] input, .ut-overlay[data-state="open"] button:not(:disabled), [role="dialog"] button:not(:disabled):not([aria-disabled="true"]), [aria-checked="true"]:not([aria-disabled="true"]), input, button:not(:disabled)',
      );
      preferred?.focus();
    });
  }

  function trapGateFocus(event) {
    if (activeDialogController?.isOpen) return;
    if (event.key === "Escape" && cooldownPromptOpen) {
      cooldownPromptOpen = false;
      renderCooldown();
      return;
    }
    if (event.key !== "Tab" || gate.type === "none") return;
    const focusable = [...app.querySelectorAll(
      'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
    )].filter(element => element.getClientRects().length > 0 && element.getAttribute('aria-disabled') !== 'true');
    if (focusable.length === 0) {
      event.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  document.addEventListener("keydown", trapGateFocus);

  root.addEventListener("message", (event) => {
    if (event.source !== root.parent || event.data?.channel !== CHANNEL) return;
    if (typeof event.data.locale === "string" && event.data.locale) {
      locale = event.data.locale;
      document.documentElement.lang = locale;
      document.documentElement.dir = ["ar", "he"].includes(locale) ? "rtl" : "ltr";
    }
    if (event.data.action === "state") {
      const presentation = (value) => {
        const { revision, resolvedAt, reason, ...visible } = value ?? { type: "none" };
        return JSON.stringify(visible);
      };
      const nextPresentation = presentation(event.data.gate);
      const unchanged = nextPresentation === renderedPresentation;
      const gateTypeChanged = event.data.gate?.type !== gate.type;
      const preparationChanged = event.data.gate?.preparationId !== gate.preparationId;
      const sessionChanged = event.data.gate?.sessionId !== gate.sessionId;
      const selectionChanged = preparedEnvironmentId(event.data.gate) !== preparedEnvironmentId(gate) ||
        event.data.gate?.plan?.environment?.mode !== gate.plan?.environment?.mode;
      gate = event.data.gate ?? { type: "none" };
      const acknowledgeRender = () => {
        if (typeof event.data.renderRequestId === "string") {
          send({ action: "rendered", renderRequestId: event.data.renderRequestId });
        }
      };
      if (unchanged && renderedLocale === locale) {
        acknowledgeRender();
        return;
      }
      if (preparationChanged || gateTypeChanged || sessionChanged) {
        setBusy(false);
        selectedEnvironmentId = null;
        temporaryValues = null;
        cooldownPromptOpen = false;
      }
      if (gate.type === "session_setup") {
        // The preparation belongs to the background and is shared by every
        // tab. Adopt its changed choice, but retain local duration edits on
        // ordinary probes and after a failed, retryable command.
        if (preparationChanged || gateTypeChanged || selectionChanged) {
          selectedEnvironmentId = gate.selectedEnvironmentId ?? null;
          temporaryValues = gate.pendingValues ?? null;
        }
      }
      render();
      renderedPresentation = nextPresentation;
      renderedLocale = locale;
      acknowledgeRender();
    } else if (event.data.action === "busy") {
      setBusy(event.data.busy === true);
    } else if (event.data.action === "error") {
      const target = app.querySelector('.ut-overlay[data-state="open"] [data-error]') ??
        app.querySelector("[data-error]");
      if (target) {
        target.hidden = false;
        target.textContent = copy().unableContinue;
      }
    }
  });

  send({ action: "ready" });
})(globalThis);
