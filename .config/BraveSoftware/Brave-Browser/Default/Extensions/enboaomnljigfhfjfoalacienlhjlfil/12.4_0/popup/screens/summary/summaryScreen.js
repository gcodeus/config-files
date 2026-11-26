/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { configureButton, runButtonAction } from "../../../shared/ui/button.js";

import "../../../shared/summaryReading.js";

import { storageService } from "../../services/storageService.js";
import "../../../shared/auth/sessionIdentityChanges.js";
import { storageMutations } from "../../core/storageContext.js";
import { getConst } from "../../../shared/constants/storageKeys.js";
import { messagingService } from "../../services/messagingService.js";
import {
  PopupSummaryError,
  popupSummaryService,
} from "../../services/popupSummaryService.js";
import { copyTextToClipboard } from "../../services/clipboardService.js";
import { createUiActionHandler } from "../../application/uiAction.js";
import {
  parseCommentsResponse,
  parseKeyInsightsResponse,
  parseTimestampResponse,
  parseTranscriptResponse,
} from "./summaryParsers.js";

const t = (key, replacements) =>
  globalThis.UnTrapUiCopy.get(key, replacements);
const summaryIcon = (name) => globalThis.UnTrapSummaryIcons.get(name);

const tabTitleKeys = Object.freeze({
  keyInsights: "summary.keyInsights",
  timeStampsSummary: "summary.timestamped",
  topComments: "summary.topComments",
  transcripts: "summary.transcript",
});

const tabRoutes = Object.freeze({
  keyInsights: "summaryKeyInsightsScreen",
  timeStampsSummary: "summaryTimestampsScreen",
  topComments: "summaryCommentsScreen",
  transcripts: "summaryTranscriptScreen",
});

const summaryLanguages = globalThis.UnTrapShared.summaryRequestIdentity.languages
  .map(({ id, name }) => [id, name]);

function element(tagName, className, text) {
  const result = document.createElement(tagName);
  if (className) result.className = className;
  if (text !== undefined) result.textContent = text;
  return result;
}

function renderLoading(container, mode = "keyInsights") {
  container.replaceChildren();
  const state = element("div", "summary-loading");
  state.append(
    element("div", "summary-loading__spinner"),
    element("p", "summary-loading__title", t(`summary.loading.${mode}`)),
  );
  state.setAttribute("role", "status");
  container.append(state);
}

function renderActionState(container, { icon, title, description, action }) {
  container.replaceChildren();
  const state = element("div", "summary-state");
  if (icon) {
    const iconElement = element("i", `summary-state__icon ${icon}`);
    iconElement.setAttribute("aria-hidden", "true");
    state.append(iconElement);
  }
  state.append(
    element("p", "summary-state__title", title),
    element("p", "summary-state__description", description),
  );
  if (action) {
    const button = element(
      "button",
      "summary-state__action ut-button",
      action.label,
    );
    configureButton(button, {variant: "primary"});
    button.type = "button";
    button.addEventListener("click", action.onClick, { once: true });
    state.append(button);
  }
  container.append(state);
}

function renderKeyInsights(container, payload) {
  const sections = parseKeyInsightsResponse(payload);
  const fragment = document.createDocumentFragment();
  const copyLines = [t("summary.keyInsights"), ""];

  sections.forEach((section) => {
    const sectionElement = element("section", "summary-section");
    sectionElement.append(element("h3", "summary-section__title", section.title));
    copyLines.push(section.title, "");

    const list = element("ul", "summary-insights");
    section.bullets.forEach((bullet) => {
      const item = element("li", "summary-insight");
      const marker = "•";
      item.append(element("span", "summary-insight__marker", marker));
      item.append(element("span", "summary-insight__text", bullet.text));
      list.append(item);
      copyLines.push(`${marker} ${bullet.text}`, "");
    });
    sectionElement.append(list);
    fragment.append(sectionElement);
  });

  container.replaceChildren(fragment);
  return copyLines.join("\n").trim();
}

function renderTimestamps(container, payload) {
  const data = parseTimestampResponse(payload);
  const fragment = document.createDocumentFragment();
  const introduction = element("p", "summary-timestamp-introduction", data.summary);
  const list = element("ol", "summary-timestamps");
  const copyLines = [t("summary.timestamped"), "", data.summary, ""];

  data.topics.forEach((topic) => {
    const item = element("li", "summary-timestamp");
    const heading = element("div", "summary-timestamp__heading");
    const timestamp = element(
      "button",
      "summary-timestamp__time ut-link-button",
      topic.formattedTime,
    );
    timestamp.type = "button";
    timestamp.dataset.time = String(topic.seconds);
    const goToTime = t("summary.goToTime", { time: topic.formattedTime });
    timestamp.title = goToTime;
    timestamp.setAttribute("aria-label", goToTime);
    heading.append(timestamp);
    heading.append(element("span", "summary-timestamp__title", topic.title));
    item.append(heading);

    if (topic.details.length) {
      const details = element("ul", "summary-timestamp__details");
      topic.details.forEach((detail) => {
        details.append(element("li", "", detail));
      });
      const detailsWrapper = element(
        "div",
        "summary-timestamp__details-wrapper",
      );
      detailsWrapper.append(details);
      item.append(detailsWrapper);
    }
    list.append(item);

    copyLines.push(
      [
        topic.formattedTime,
        topic.title,
      ]
        .filter(Boolean)
        .join(" "),
      ...topic.details.map((detail) => `• ${detail}`),
      "",
    );
  });

  fragment.append(introduction, list);
  container.replaceChildren(fragment);
  return copyLines.join("\n").trim();
}

function safeAvatarUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch (_error) {
    return null;
  }
}

function renderComments(container, payload) {
  const data = parseCommentsResponse(payload);
  const fragment = document.createDocumentFragment();
  fragment.append(
    element("h3", "summary-sentiment-title", t("summary.audienceSentiment")),
    element("p", "summary-comments-introduction", data.summary),
  );
  const list = element("ul", "summary-comments");
  const copyLines = [t("summary.topComments"), "", data.summary, ""];

  data.comments.forEach((comment) => {
    const item = element("li", "summary-comment");
    const avatarUrl = safeAvatarUrl(comment.avatar);
    if (avatarUrl) {
      const avatar = element("img", "summary-comment__avatar");
      avatar.src = avatarUrl;
      avatar.alt = "";
      avatar.loading = "lazy";
      item.append(avatar);
    } else {
      const placeholder = element("span", "summary-comment__avatar-placeholder");
      placeholder.setAttribute("aria-hidden", "true");
      placeholder.innerHTML = summaryIcon("tabComments");
      item.append(placeholder);
    }

    const body = element("div", "summary-comment__body");
    const meta = element("div", "summary-comment__meta");
    meta.append(element("span", "summary-comment__author", comment.username));
    if (comment.likes != null) {
      const likes = element("span", "summary-comment__likes");
      likes.innerHTML = summaryIcon("like");
      likes.append(document.createTextNode(String(comment.likes)));
      likes.setAttribute("aria-label", t("summary.likes", { count: comment.likes }));
      meta.append(likes);
    }
    body.append(meta, element("p", "summary-comment__text", comment.text));
    item.append(body);
    list.append(item);
    copyLines.push(
      `${comment.username}${comment.likes != null ? ` · ${t("summary.likes", { count: comment.likes })}` : ""}`,
      comment.text,
      "",
    );
  });

  fragment.append(list);
  container.replaceChildren(fragment);
  return copyLines.join("\n").trim();
}

function renderTranscript(container, payload, onLoadMore) {
  const data = parseTranscriptResponse(payload);
  const fragment = document.createDocumentFragment();
  const list = element("ul", "summary-transcript");

  data.chunks.forEach((chunk) => {
    list.append(element("li", "summary-transcript__chunk", chunk));
  });
  fragment.append(list);

  if (!data.isComplete) {
    const button = element(
      "button",
      "summary-load-more ut-button",
      t("summary.loadMore"),
    );
    button.type = "button";
    configureButton(button, {variant: "text"});
    button.addEventListener("click", () => onLoadMore(data, button), {
      once: true,
    });
    fragment.append(button);
  }

  container.replaceChildren(fragment);
  return {
    copyText: [t("summary.transcript"), "", ...data.chunks].join("\n\n"),
    data,
  };
}

export function createSummaryScreen(context, tabId) {
  const root = document.createElement("div");
  root.className = "ut-screen ut-options-screen summary-screen";
  root.id = tabRoutes[tabId] ?? "summaryKeyInsightsScreen";
  root.dataset.summaryTab = tabId;
  root.innerHTML = /*html*/ `
    <div class="summary-screen__header">
      <div class="summary-screen__heading">
        <div class="summary-screen__title-row">
          <h2 class="summary-screen__title"></h2>
          <button
            class="ut-header-copy-action summary-copy-action summary-copy-button"
            type="button"
            aria-label="${t("summary.copySummary")}"
            disabled
            hidden
          >
            ${summaryIcon("copy")}
          </button>
        </div>
        <p class="summary-screen__video-title"></p>
      </div>
    </div>
    <div class="summary-header-actions" aria-label="${t("nav.summaryActions")}">
      <button
        class="ut-icon-button summary-settings-button"
        data-size="sm"
        data-purpose="settings"
        aria-pressed="false"
        type="button"
        aria-label="${t("common.settings")}"
      >
        ${summaryIcon("settings")}
      </button>
    </div>
    <div class="summary-screen__content"></div>
    <div class="summary-settings summary-settings-surface" hidden>
      <div class="ut-stack-lg">
        <section class="settingsGroup summary-settings-section">
        <div class="ut-section-header settings-group-header">
          <div class="ut-section-title-group">
            <div class="ut-section-title-inner">
              <h3 class="ut-section-title settings-group-title ut-truncate">${t("summary.features")}</h3>
            </div>
          </div>
        </div>
        <div class="ut-option-group ut-settings-list summary-settings-list">
          <div class="optionParentWrapper">
            <div class="ut-option-row ut-interactive summary-settings-row">
              <label class="ut-control-label">
                <span class="ut-option-row__label">${t("summary.generateAutomatically")}</span>
                <span class="ut-switch summary-settings-toggle">
                  <input
                    class="ut-switch__input"
                    type="checkbox"
                    data-summary-setting="generateAutomatically"
                    aria-label="${t("summary.generateAutomatically")}"
                  />
                  <span class="ut-switch__track summary-settings-toggle-track"></span>
                </span>
              </label>
            </div>
          </div>
          <div class="optionParentWrapper">
            <div class="ut-option-row ut-interactive summary-settings-row">
              <label class="ut-control-label">
                <span class="ut-option-row__label">${t("summary.addButton")}</span>
                <span class="ut-switch summary-settings-toggle">
                  <input
                    class="ut-switch__input"
                    type="checkbox"
                    data-summary-setting="addSummaryButton"
                    aria-label="${t("summary.addButton")}"
                  />
                  <span class="ut-switch__track summary-settings-toggle-track"></span>
                </span>
              </label>
            </div>
          </div>
          <div class="optionParentWrapper">
            <div class="ut-option-row ut-interactive summary-settings-row">
              <label class="ut-control-label">
                <span class="ut-option-row__label">${t("summary.language")}</span>
                <span class="ut-select-wrap summary-settings-select-container">
                  <select
                    class="ut-select summary-settings-select" data-variant="compact"
                    data-summary-setting="language"
                    aria-label="${t("summary.language")}"
                  >
                    ${summaryLanguages
                      .map(
                        ([, name]) =>
                          `<option value="${name}">${name}</option>`,
                      )
                      .join("")}
                  </select>
                  <span
                    class="summary-settings-select-caret"
                    aria-hidden="true"
                  ></span>
                </span>
              </label>
            </div>
          </div>
        </div>
        </section>

      </div>
    </div>
  `;
    
  const controller = new AbortController();
  const { signal } = controller;
  const content = root.querySelector(".summary-screen__content");
  const headerActions = root.querySelector(".summary-header-actions");
  const settingsButton = root.querySelector(".summary-settings-button");
  const copyButton = root.querySelector(".summary-copy-button");
  const settingsPanel = root.querySelector(".summary-settings");
  const settingInputs = root.querySelectorAll("[data-summary-setting]");
  let requestController = null;
  let copyText = "";
  let activeContext = null;
  let activeSettings = null;
  let transcriptData = null;
  let isSettingsOpen = false;
  let contextProbeVersion = 0;
  let contextLoaded = false;
  let waitingForMetadata = false;
  let waitingUserInitiated = false;
  let unsubscribeContext;

  const sameContext = (left, right) =>
    left?.videoId === right?.videoId && left?.tabId === right?.tabId;

  async function refreshContext() {
    if (signal.aborted) return;
    const probe = ++contextProbeVersion;
    try {
      const next = await popupSummaryService.getContext();
      if (signal.aborted || probe !== contextProbeVersion) return;
      if (!contextLoaded || !sameContext(activeContext, next)) {
        await loadSummary({ resolvedContext: next });
      } else if (next) {
        activeContext = next;
        root.querySelector(".summary-screen__video-title").textContent = next.title;
        if (waitingForMetadata && Number.isFinite(next.duration) && next.duration > 0) {
          await loadSummary({ resolvedContext: next, userInitiated: waitingUserInitiated });
        }
      }
    } catch {
      if (!signal.aborted && probe === contextProbeVersion) {
        // Do not retain another video's actionable result while context cannot
        // be established. The regular load path owns the recoverable error UI.
        await loadSummary();
      }
    }
  }

  async function isCurrentContext(expected, requestSignal = signal) {
    const next = await popupSummaryService.getContext();
    if (signal.aborted || requestSignal.aborted) return false;
    if (sameContext(expected, next)) return true;
    void loadSummary({ resolvedContext: next }).catch(error =>
      console.error("Unable to reload Summary after a context change", error));
    return false;
  }

  root.querySelector(".summary-screen__title").textContent = t(
    tabTitleKeys[tabId] ?? "summary.name",
  );

  function setCopyText(value) {
    copyText = value;
    copyButton.disabled = !copyText || isSettingsOpen;
  }

  function reflectSettings() {
    if (!activeSettings) return;
    settingInputs.forEach((input) => {
      const key = input.dataset.summarySetting;
      if (input instanceof HTMLInputElement && input.type === "checkbox") {
        input.checked = Boolean(activeSettings[key]);
      } else {
        input.value = activeSettings[key] ?? "";
      }
    });
  }

  function setSettingsOpen(nextValue) {
    isSettingsOpen = nextValue;
    root.toggleAttribute("data-settings-open", isSettingsOpen);
    settingsPanel.hidden = !isSettingsOpen;
    content.hidden = isSettingsOpen;
    settingsButton.setAttribute("aria-pressed", String(isSettingsOpen));
    settingsButton.setAttribute(
      "aria-label",
      isSettingsOpen ? t("common.closeSettings") : t("common.settings"),
    );
    setCopyText(copyText);
  }

  async function loadTranscriptMore(currentData, button) {
    const requestSignal = requestController?.signal;
    if (!requestSignal || requestSignal.aborted) return;
    const requestContext = activeContext;
    return runButtonAction(button, async () => {
      try {
        if (!await isCurrentContext(requestContext, requestSignal)) return;
        const response = await popupSummaryService.getSummary({
          tabId,
          context: requestContext,
          settings: activeSettings,
          chunkNumber: currentData.chunks.length + 1,
          signal: requestSignal,
      });
      if (requestSignal.aborted || !await isCurrentContext(requestContext, requestSignal)) return;
      const nextData = parseTranscriptResponse(response.payload);
      const combinedChunks =
        nextData.chunks.length >= currentData.chunks.length
          ? nextData.chunks
          : [...currentData.chunks, ...nextData.chunks];
      transcriptData = {
        translated_chunk: combinedChunks.map((transcript) => ({ transcript })),
        chunk_limit_exceed: nextData.isComplete,
      };
      const rendered = renderTranscript(content, transcriptData, loadTranscriptMore);
      setCopyText(rendered.copyText);
      response.markRendered();
    } catch (error) {
      if (requestSignal.aborted) return;
      button.disabled = false;
      button.textContent = t("common.tryAgain");
        configureButton(button, {variant: "text"});
      button.addEventListener(
        "click",
        () => loadTranscriptMore(currentData, button),
        { once: true },
      );
    }
    });
  }

  function renderPayload(payload) {
    switch (tabId) {
      case "keyInsights":
        setCopyText(renderKeyInsights(content, payload));
        break;
      case "timeStampsSummary":
        setCopyText(renderTimestamps(content, payload));
        break;
      case "topComments":
        setCopyText(renderComments(content, payload));
        break;
      case "transcripts": {
        transcriptData = payload;
        const rendered = renderTranscript(content, payload, loadTranscriptMore);
        setCopyText(rendered.copyText);
        break;
      }
      default:
        throw new TypeError("Unknown Summary tab");
    }
  }

  async function loadSummary({ userInitiated = false, resolvedContext } = {}) {
    if (signal.aborted) return;
    ++contextProbeVersion;
    requestController?.abort();
    requestController = new AbortController();
    const requestSignal = requestController.signal;
    waitingForMetadata = false;
    waitingUserInitiated = userInitiated;
    transcriptData = null;
    setCopyText("");
    copyButton.hidden = true;
    root.querySelector(".summary-screen__video-title").textContent = "";
    renderLoading(content, tabId);

    try {
      const [nextContext, nextSettings] = await Promise.all([
        resolvedContext === undefined ? popupSummaryService.getContext() : resolvedContext,
        popupSummaryService.readSettings(),
      ]);
      if (requestSignal.aborted) return;

      activeContext = nextContext;
      contextLoaded = true;
      activeSettings = nextSettings;
      reflectSettings();

      copyButton.hidden = !activeContext;

      if (!activeContext) {
        root.querySelector(".summary-screen__video-title").textContent = "";
        renderActionState(content, {
          title: t("summary.openVideo"),
          description: t("summary.openVideoDescription"),
        });
        return;
      }

      root.querySelector(".summary-screen__video-title").textContent =
        activeContext.title;

      if (tabId === "timeStampsSummary" &&
          (!Number.isFinite(activeContext.duration) || activeContext.duration <= 0)) {
        waitingForMetadata = true;
        renderActionState(content, {
          title: t("summary.waitingForVideo"),
          description: t("summary.waitingForVideoDescription"),
          action: {
            label: t("common.tryAgain"),
            onClick: () => loadSummary({ userInitiated: true }),
          },
        });
        return;
      }

      if (!activeSettings.generateAutomatically && !userInitiated) {
        renderActionState(content, {
          icon: "fa-solid fa-wand-magic-sparkles",
          title: t("summary.ready"),
          description: t("summary.readyDescription"),
          action: {
            label: t("summary.summarizeVideo"),
            onClick: () => loadSummary({ userInitiated: true }),
          },
        });
        return;
      }

      renderLoading(content, tabId);
      const response = await popupSummaryService.getSummary({
        tabId,
        context: activeContext,
        settings: activeSettings,
        signal: requestSignal,
      });
      if (requestSignal.aborted || !await isCurrentContext(nextContext, requestSignal)) return;
      renderPayload(response.payload);
      void response.markRendered().catch((error) =>
        console.error("Unable to finalize Summary rendering", error),
      );
    } catch (error) {
      if (requestSignal.aborted) return;
      const requiresAuthentication =
        error instanceof PopupSummaryError && error.requiresAuthentication;
      if (requiresAuthentication) {
        renderActionState(content, {
          icon: "fa-regular fa-user",
          title: t("summary.signInTitle"),
          description: t("summary.signInDescription"),
          action: {
            label: t("common.signIn"),
            onClick: () => context.navigate("proLoginScreen"),
          },
        });
      } else if (
        globalThis.UnTrapSummaryState.isCreditUnavailableError(error)
      ) {
        globalThis.UnTrapSummaryState.renderCreditUnavailable(content, {
          error,
          onUpgrade: () => context.navigate("plusPromoScreen"),
        });
      } else {
        globalThis.UnTrapSummaryState.renderError(content, {
          error,
          onRetry: () =>
            loadSummary({ userInitiated: true }),
        });
      }
    }
  }

  function onSessionChange(changes, areaName) {
    if (areaName && areaName !== "local") return;
    if (!globalThis.UnTrapShared.sessionIdentityChanges.changed(changes, getConst)) return;
    requestController?.abort();
    transcriptData = null;
    activeContext = null;
    setCopyText("");
    content.replaceChildren();
    void loadSummary().catch(error => console.error("Unable to reload Summary", error));
  }

  let readingView;
  function mount() {
    readingView = globalThis.UnTrapSummaryReading.mount(root, { mode: () => tabId });
    storageService.subscribe(onSessionChange);
    unsubscribeContext = messagingService.subscribePopupSummaryContext(() => {
      void refreshContext().catch(error => console.error("Unable to refresh Summary context", error));
    });
    const actionsSlot = document.querySelector(".header-summary-actions-slot");
    const summaryTabs = document.querySelectorAll(".header-summary-tab");
    if (actionsSlot) actionsSlot.replaceChildren(headerActions);
    summaryTabs.forEach((tab) => {
      tab.addEventListener("click", () => setSettingsOpen(false), { signal });
    });
    content.addEventListener(
      "click",
      (event) => {
        const timestamp = event.target.closest?.(
          ".summary-timestamp__time[data-time]",
        );
        if (!timestamp || !content.contains(timestamp)) return;
        const seconds = Number(timestamp.dataset.time);
        if (!Number.isFinite(seconds) || seconds < 0) return;
        const expected = activeContext;
        void isCurrentContext(expected).then(current => current &&
          messagingService.seekActiveVideo(seconds, expected)).catch((error) =>
          console.error("Unable to seek the active video", error),
        );
      },
      { signal },
    );
    settingsButton.addEventListener(
      "click",
      () => setSettingsOpen(!isSettingsOpen),
      { signal },
    );
    settingInputs.forEach((input) => {
      input.addEventListener(
        "change",
        createUiActionHandler(async () => {
          const settingsMap = {
            generateAutomatically: getConst.isGenerateAutomatically,
            language: getConst.transcriptTranslateLanguage,
          };
          const key = input.dataset.summarySetting;
          const storageKey = settingsMap[key];
          const isAddSummaryButtonSetting = key === "addSummaryButton";
          if (!storageKey && !isAddSummaryButtonSetting) return;
          const value =
            input instanceof HTMLInputElement && input.type === "checkbox"
              ? input.checked
              : input.value;
          input.disabled = true;
          try {
            if (isAddSummaryButtonSetting) {
              await storageMutations.setOptionValue({
                id: getConst.addSummarizeButtonState,
                newValue: value,
              });
              const readiness = await messagingService.ensureRuntimeReady({
                forceSnapshot: true,
              });
              if (readiness?.ready === false) {
                throw new Error(
                  readiness.error ?? "summary_button_runtime_update_failed",
                );
              }
              try {
                await messagingService.addSummarizeButton(value);
              } catch (_error) {
                // The rebuilt snapshot remains the source of truth when no
                // compatible YouTube tab is currently available.
              }
            } else {
              await storageMutations.patchSummarizeWindowState(
                { [storageKey]: value },
                { sync: true },
              );
            }
            activeSettings = { ...activeSettings, [key]: value };
            if (
              ![
                "generateAutomatically",
                "addSummaryButton",
              ].includes(key)
            ) {
              await loadSummary({ userInitiated: true });
            }
          } finally {
            if (!signal.aborted) input.disabled = false;
          }
        }, { label: "Unable to update the UnTrap Summary setting" }),
        { signal },
      );
    });
    copyButton.addEventListener(
      "click",
      createUiActionHandler(async () => {
        if (!copyText) return;
        const text = copyText;
        try {
          if (!await isCurrentContext(activeContext) || text !== copyText) return;
          await copyTextToClipboard(text);
          copyButton.dataset.copyState = "copied";
          copyButton.innerHTML = summaryIcon("success");
          setTimeout(() => {
            if (!signal.aborted) {
              delete copyButton.dataset.copyState;
              copyButton.innerHTML = summaryIcon("copy");
            }
          }, 1500);
        } catch (_error) {
          delete copyButton.dataset.copyState;
          // The button remains available for a later clipboard attempt.
        }
      }, { label: "Unable to copy the UnTrap Summary" }),
      { signal },
    );
    void loadSummary().catch((error) =>
      console.error("Unable to load the popup summary", error),
    );
  }

  function unmount() {
    unsubscribeContext?.();
    readingView?.destroy();
    storageService.unsubscribe(onSessionChange);
    requestController?.abort();
    controller.abort();
    copyText = "";
    transcriptData = null;
    content.replaceChildren();
    if (!root.contains(headerActions)) headerActions.remove();
  }

  return { element: root, mount, unmount };
}
