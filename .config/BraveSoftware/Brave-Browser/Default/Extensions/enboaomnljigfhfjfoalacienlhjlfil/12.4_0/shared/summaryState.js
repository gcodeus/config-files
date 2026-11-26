/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function installSummaryState(root) {
  if (root.UnTrapSummaryState) return;

  const managedCountdowns = new WeakMap();

  const errorDescriptionKeys = Object.freeze({
    "Transcript not found": "summary.error.transcriptUnavailable",
    transcript_not_found: "summary.error.transcriptUnavailable",
    "No comments found": "summary.error.noComments",
    "No valid comments found": "summary.error.noComments",
    "No comments found or API limit exceeded": "summary.error.noComments",
    summary_timeout: "summary.error.timeout",
    summary_network_error: "summary.error.unavailable",
    summary_invalid_response: "summary.error.invalidResponse",
    summary_unavailable: "summary.error.unavailable",
    summary_connection_lost: "summary.error.unavailable",
    summary_invalid_request: "summary.error.invalidRequest",
    "Invalid YouTube URL": "summary.error.invalidRequest",
    "Unsupported summary language": "summary.error.invalidRequest",
    "Invalid translation chunk number": "summary.error.invalidRequest",
    summary_credit_unavailable: "summary.credits.depletedDescription",
    "Transcript service temporarily unavailable":
      "summary.error.transcriptService",
    "Transcript service is temporarily unavailable. Please try again in a few minutes.":
      "summary.error.transcriptService",
    "Too many requests": "summary.error.tooManyRequests",
    "Too many requests. Please try again later":
      "summary.error.tooManyRequests",
    "Something went wrong.":
      "summary.error.generic",
  });
  const nonRetryableErrorCodes = new Set([
    "Transcript not found",
    "transcript_not_found",
    "summary_invalid_request",
    "Invalid YouTube URL",
    "Unsupported summary language",
    "Invalid translation chunk number",
    "summary_credit_unavailable",
    "You’ve reached the daily limit",
    "You have reached your free request limit. To continue using the summarize feature, please upgrade to Pro plan",
  ]);
  const creditUnavailableErrorCodes = new Set([
    "summary_credit_unavailable",
    "You’ve reached the daily limit",
    "You have reached your free request limit. To continue using the summarize feature, please upgrade to Pro plan",
  ]);

  function getErrorCode(error) {
    if (error instanceof TypeError) return "summary_invalid_response";
    if (typeof error === "string") return error;
    const code = error?.code ?? error?.message ?? "summary_unavailable";
    return typeof code === "string" ? code : "";
  }

  function describeError(error) {
    const code = getErrorCode(error);
    let key = Object.hasOwn(errorDescriptionKeys, code)
      ? errorDescriptionKeys[code] : null;
    if (!key) {
      const status = error?.status;
      if (status === 400 || status === 422) key = "summary.error.invalidRequest";
      else if (status === 408) key = "summary.error.timeout";
      else if (status === 429) key = "summary.error.tooManyRequests";
      else if (Number.isInteger(status) && status >= 500 && status <= 599) key = "summary.error.unavailable";
    }
    return root.UnTrapUiCopy.get(key ?? "summary.error.generic");
  }

  function isRetryableError(error) {
    return !nonRetryableErrorCodes.has(getErrorCode(error)) &&
      error?.status !== 400 && error?.status !== 422;
  }

  function isCreditUnavailableError(error) {
    return creditUnavailableErrorCodes.has(getErrorCode(error));
  }

  function normalizeCredits(value) {
    const source = value?.credits ?? value;
    if (!source || typeof source !== "object" || Array.isArray(source)) {
      return null;
    }

    const capacity = source.capacity;
    const remaining = source.remaining;
    if (
      !Number.isInteger(capacity) ||
      capacity < 1 ||
      capacity > 100 ||
      !Number.isInteger(remaining) ||
      remaining < 0 ||
      remaining > capacity
    ) {
      return null;
    }

    const refillValue = source.next_refill_at ?? source.nextRefillAt ?? null;
    const nextRefillAt =
      typeof refillValue === "string" &&
      refillValue.length <= 64 &&
      Number.isFinite(Date.parse(refillValue))
        ? refillValue
        : null;

    const intervalValue =
      source.refill_interval_seconds ?? source.refillIntervalSeconds ?? null;
    const refillIntervalSeconds =
      Number.isInteger(intervalValue) &&
      intervalValue > 0 &&
      intervalValue <= 604_800
        ? intervalValue
        : null;

    return Object.freeze({
      unlimited: source.unlimited === true,
      remaining,
      capacity,
      nextRefillAt,
      refillIntervalSeconds,
    });
  }

  function creditsFromError(error) {
    return normalizeCredits(error?.details ?? error?.creditDetails);
  }

  function formatCountdown(nextRefillAt, now = Date.now()) {
    const target = Date.parse(nextRefillAt);
    if (!Number.isFinite(target)) return null;
    const seconds = Math.max(0, Math.ceil((target - now) / 1_000));
    const hours = Math.floor(seconds / 3_600);
    const minutes = Math.floor((seconds % 3_600) / 60);
    const remainder = seconds % 60;
    return [hours, minutes, remainder]
      .map((part) => String(part).padStart(2, "0"))
      .join(":");
  }

  function stopManagedCountdown(container) {
    const timerId = managedCountdowns.get(container);
    if (timerId !== undefined) {
      root.clearInterval?.(timerId);
      managedCountdowns.delete(container);
    }
  }

  function startCountdown(container, element, nextRefillAt) {
    const update = () => {
      if (!container.contains(element)) {
        stopManagedCountdown(container);
        return;
      }
      const countdown = formatCountdown(nextRefillAt);
      if (countdown === null || countdown === "00:00:00") {
        element.textContent = root.UnTrapUiCopy.get(
          "summary.credits.refillReady",
        );
        element.setAttribute("aria-live", "polite");
        stopManagedCountdown(container);
        return;
      }
      element.textContent = root.UnTrapUiCopy.get(
        "summary.credits.nextRefill",
        { time: countdown },
      );
    };

    update();
    if (element.textContent === root.UnTrapUiCopy.get("summary.credits.refillReady")) {
      return;
    }
    const timerId = root.setInterval?.(update, 1_000);
    if (timerId !== undefined) managedCountdowns.set(container, timerId);
  }

  function renderCreditUnavailable(
    container,
    { error, credits = creditsFromError(error), onUpgrade } = {},
  ) {
    if (!container) return null;
    stopManagedCountdown(container);

    const normalized = normalizeCredits(credits);
    const state = document.createElement("section");
    state.className = "ut-card summary-state summary-credit-card";
    state.setAttribute("role", "region");

    const title = document.createElement("h3");
    title.className = "summary-state__title summary-credit-card__title";
    title.textContent = root.UnTrapUiCopy.get("summary.credits.depletedTitle");
    state.setAttribute("aria-label", title.textContent);

    const description = document.createElement("p");
    description.className =
      "summary-state__description summary-credit-card__description";
    description.textContent = root.UnTrapUiCopy.get(
      "summary.credits.depletedDescription",
    );

    const unlocked = document.createElement("p");
    unlocked.className = "summary-credit-card__unlocked";
    unlocked.textContent = root.UnTrapUiCopy.get(
      "summary.credits.unlockedVideos",
    );

    state.append(title, description, unlocked);

    let countdown = null;
    if (normalized?.nextRefillAt) {
      countdown = document.createElement("time");
      countdown.className = "summary-credit-card__refill";
      countdown.dateTime = normalized.nextRefillAt;
      countdown.setAttribute("aria-live", "off");
      state.append(countdown);
    }

    const action = document.createElement("button");
    action.className =
      "ut-button summary-state__action summary-credit-card__action";
    action.dataset.variant = "primary";
    action.dataset.size = "default";
    action.setAttribute("data-ut-button", "");
    action.type = "button";
    action.textContent = root.UnTrapUiCopy.get("summary.credits.upgrade");
    if (typeof onUpgrade === "function") {
      action.addEventListener("click", onUpgrade, { once: true });
    } else {
      action.setAttribute("data-open-plus-offer", "");
    }
    state.append(action);

    container.replaceChildren(state);
    if (countdown) startCountdown(container, countdown, normalized.nextRefillAt);
    return state;
  }

  function renderError(
    container,
    {
      error,
      title = root.UnTrapUiCopy.get("summary.error.title"),
      description = describeError(error),
      actionLabel = root.UnTrapUiCopy.get("common.tryAgain"),
      onRetry,
      allowNonRetryableAction = false,
    } = {},
  ) {
    if (!container) return null;
    stopManagedCountdown(container);

    const state = document.createElement("div");
    state.className = "summary-state summary-state--error";

    const titleElement = document.createElement("p");
    titleElement.className = "summary-state__title";
    titleElement.textContent = title;

    const descriptionElement = document.createElement("p");
    descriptionElement.className = "summary-state__description";
    descriptionElement.textContent = description;

    state.append(titleElement, descriptionElement);

    if (
      typeof onRetry === "function" &&
      (allowNonRetryableAction || isRetryableError(error))
    ) {
      const action = document.createElement("button");
      action.className = "ut-button summary-state__action";
      action.dataset.variant = "primary";
      action.dataset.size = "default";
      action.setAttribute("data-ut-button", "");
      action.type = "button";
      action.textContent = actionLabel;
      action.addEventListener("click", onRetry, { once: true });
      state.append(action);
    }

    container.replaceChildren(state);
    return state;
  }

  root.UnTrapSummaryState = Object.freeze({
    creditsFromError,
    describeError,
    formatCountdown,
    isCreditUnavailableError,
    isRetryableError,
    normalizeCredits,
    renderCreditUnavailable,
    renderError,
  });
})(globalThis);
