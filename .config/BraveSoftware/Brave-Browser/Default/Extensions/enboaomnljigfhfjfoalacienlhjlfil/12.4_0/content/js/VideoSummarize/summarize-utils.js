/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

const videoSummarizeWindowConfig = {
  childList: true,
  subtree: true,
};

const summaryIcon = (name) => globalThis.UnTrapSummaryIcons.get(name);

const buttonSvgInnerHtml = summaryIcon("tabInsights");

const topCommentsLikeSvg = summaryIcon("like");

const translateLanguageArray = globalThis.UnTrapShared.summaryRequestIdentity.languages;

let htmlContentState = {
  keyInsights: "",
  timeStampsSummary: "",
  topComments: "",
  transcripts: "",
};

let copiedSummaryText = {
  topComments: "",
  keyInsights: "",
  timeStampsSummary: "",
  transcripts: "",
};

let copiedForSummaryText = {
  topComments: "summary.topComments",
  keyInsights: "summary.keyInsights",
  timeStampsSummary: "summary.timestamped",
  transcripts: "summary.transcript",
};

let summaryResponse = {
  keyInsights: "",
  timeStampsSummary: {
    summary: "",
    topics: "",
  },
};

let summaryPresentationGeneration = 0;

function resetSummaryPresentation() {
  summaryPresentationGeneration += 1;
  invalidateSummaryRequests();
  resetState(htmlContentState);
  resetState(copiedSummaryText);
  resetState(summaryResponse);
  setState("firstKeyInsightRequest", false);
  setState("firstTimestampsRequest", false);
  copyButtonDisabledHandler(true);
}

function getSummaryVideoId(rawUrl = window.location.href) {
  return globalThis.UnTrapShared.summaryRequestIdentity.videoId(rawUrl);
}

function getCanonicalSummaryVideoUrl(rawUrl = window.location.href) {
  const videoId = getSummaryVideoId(rawUrl);
  return videoId
    ? `https://www.youtube.com/watch?v=${videoId}`
    : null;
}

const summaryDiagnostics = globalThis.UnTrapContentDiagnostics;
summaryDiagnostics?.start("videoSummaryRuntime");
const summaryRequestChannels =
  globalThis.UnTrapContentRuntime.summaryRequestCoordinator.channels;

function createSummaryRequestContext(channel) {
  return globalThis.UnTrapContentRuntime.summaryRequestCoordinator.createContext(
    channel,
    getCanonicalSummaryVideoUrl() ?? window.location.href,
  );
}

function isSummaryRequestCurrent(context) {
  return globalThis.UnTrapContentRuntime.summaryRequestCoordinator.isCurrent(
    context,
    getCanonicalSummaryVideoUrl() ?? window.location.href,
  );
}

function invalidateSummaryRequests() {
  globalThis.UnTrapContentRuntime.summaryRequestCoordinator.invalidate();
}

function abortSummaryRequestChannels(channels) {
  globalThis.UnTrapContentRuntime.summaryRequestCoordinator.abortChannels(
    channels,
  );
}

function completeSummaryRequest(context) {
  globalThis.UnTrapContentRuntime.summaryRequestCoordinator.complete(context);
}

function isSummaryRequestActive(channel) {
  return globalThis.UnTrapContentRuntime.summaryRequestCoordinator.isActive(
    channel,
  );
}

function reportSummaryRequestPipelineError(context, error) {
  if (context.controller.signal.aborted) return;
  if (!isSummaryRequestCurrent(context)) return;
  console.error("Summary request pipeline failed:", error);
  summaryDiagnostics?.count("videoSummaryRuntime", "errors");
}

const summaryStorageSubscriptions = (function () {
  const listeners = new Set();
  const cleanups = new Set();
  let disposed = false;
  let active = false;
  let storageSubscribed = false;

  function dispatch(changes, areaName) {
    for (const listener of [...listeners]) {
      try {
        listener(changes, areaName);
      } catch (_error) {
        summaryDiagnostics?.count("videoSummaryRuntime", "errors");
      }
    }
  }

  function startStorageSubscription() {
    if (!active || storageSubscribed || listeners.size === 0) return;
    storageService.subscribe(dispatch);
    storageSubscribed = true;
    summaryDiagnostics?.subscription(
      "videoSummaryRuntime",
      "storage-dispatch",
      true,
    );
  }

  function stopStorageSubscription() {
    if (!storageSubscribed || (active && listeners.size !== 0)) return;
    storageService.unsubscribe(dispatch);
    storageSubscribed = false;
    summaryDiagnostics?.subscription(
      "videoSummaryRuntime",
      "storage-dispatch",
      false,
    );
  }

  function subscribe(listener) {
    if (disposed || listeners.has(listener)) return;
    listeners.add(listener);
    startStorageSubscription();
  }

  function unsubscribe(listener) {
    if (!listeners.delete(listener)) return;
    stopStorageSubscription();
  }

  function setActive(nextValue) {
    if (disposed) return;
    active = Boolean(nextValue);
    if (active) startStorageSubscription();
    else stopStorageSubscription();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    active = false;
    listeners.clear();
    stopStorageSubscription();
    for (const cleanup of cleanups) cleanup();
    cleanups.clear();
    summaryDiagnostics?.stop("videoSummaryRuntime");
  }

  window.addEventListener("pagehide", (event) => {
    if (!event.persisted) dispose();
  });

  return {
    subscribe,
    unsubscribe,
    setActive,
    addCleanup(cleanup) {
      if (!disposed && typeof cleanup === "function") cleanups.add(cleanup);
    },
    dispose,
  };
})();

const state = {
  isSummarizeWindowRender: false,
  firstKeyInsightRequest: false,
  firstTimestampsRequest: false,
};

function setState(key, value) {
  if (key in state) {
    state[key] = value;
  } else {
    console.warn(`Unknown state key: ${key}`);
  }
}

function getState(key) {
  return state[key];
}

const settingsConfig = [
  {
    id: "untrap_generate_automatically",
    storageKey: getConst.isGenerateAutomatically,
    defaultValue: true,
  },
];

const functionConfig = {
  translateLanguageConfig: {
    storageKey: getConst.transcriptTranslateLanguage,
    defaultValue: "English",
    selectorClass: ".language-selector",
    regenerateOnChange: true,
  },
};

function getFetchData(currentTabElement) {
  const generateFunctions = {
    timeStampsSummary: () => generateTimestampVideoSummary(currentTabElement),
    keyInsights: () => generateKeyInsightSummary(currentTabElement),
    transcripts: () => generateTranslateVideoSummary(currentTabElement),
    topComments: () => generateTopCommentsSummary(currentTabElement),
  };

  const generateFunctionsDoubleRequest = {
    timeStampsSummary: () => {},
    keyInsights: () => {},
    transcripts: () => generateTranslateVideoSummary(currentTabElement),
    topComments: () => generateTopCommentsSummary(currentTabElement),
  };

  const channelsToAbort = {
    timeStampsSummary: [
      summaryRequestChannels.keyInsights,
      summaryRequestChannels.transcripts,
      summaryRequestChannels.topComments,
    ],
    keyInsights: [
      summaryRequestChannels.timeStampsSummary,
      summaryRequestChannels.transcripts,
      summaryRequestChannels.topComments,
    ],
    transcripts: [
      summaryRequestChannels.timeStampsSummary,
      summaryRequestChannels.keyInsights,
      summaryRequestChannels.topComments,
    ],
    topComments: [
      summaryRequestChannels.timeStampsSummary,
      summaryRequestChannels.keyInsights,
      summaryRequestChannels.transcripts,
    ],
  };

  const channelsToAbortForDoubleRequest = {
    timeStampsSummary: [
      summaryRequestChannels.transcripts,
      summaryRequestChannels.topComments,
    ],
    keyInsights: [
      summaryRequestChannels.transcripts,
      summaryRequestChannels.topComments,
    ],
    transcripts: [summaryRequestChannels.topComments],
    topComments: [summaryRequestChannels.transcripts],
  };

  const selectedChannelsToAbort =
    getState("firstKeyInsightRequest") && getState("firstTimestampsRequest")
      ? channelsToAbortForDoubleRequest[currentTabElement.id]
      : channelsToAbort[currentTabElement.id];
  const generateFunction =
    getState("firstKeyInsightRequest") && getState("firstTimestampsRequest")
      ? generateFunctionsDoubleRequest[currentTabElement.id]
      : generateFunctions[currentTabElement.id];

  return { channelsToAbort: selectedChannelsToAbort, generateFunction };
}

function renderFreeQuotaReached(container, error) {
  const credits = globalThis.UnTrapSummaryState.creditsFromError(error);
  return globalThis.UnTrapSummaryState.renderCreditUnavailable(container, {
    error,
    credits,
  });
}

function isSummaryCreditUnavailable(error) {
  const code = error?.code ?? error?.message ?? error;
  return new Set([
    "summary_credit_unavailable",
    "You’ve reached the daily limit",
    "You have reached your free request limit. To continue using the summarize feature, please upgrade to Pro plan",
  ]).has(code);
}

if (!globalThis.__untrapSummaryPlusOfferHandlerInstalled) {
  globalThis.__untrapSummaryPlusOfferHandlerInstalled = true;
  document.addEventListener("click", (event) => {
    const trigger = event.target?.closest?.("[data-open-plus-offer]");
    if (!trigger) return;
    event.preventDefault();
    if (isBrowserSafari()) {
      window.location.href = "untrapforyt://";
      return;
    }
    const contract = globalThis.UnTrapShared?.plusAccessContract;
    const browserApi = globalThis.browser ?? globalThis.chrome;
    if (!contract || !browserApi?.runtime?.sendMessage) return;
    void browserApi.runtime.sendMessage({
      action: contract.messages.action,
      command: contract.messages.commands.openPromo,
      details: { plusFeature: contract.features.videoSummary },
    });
  });
}

const SUMMARY_AUTH_PRESENTATION_ATTRIBUTE = "data-summary-auth-presentation";

function isSummaryAuthPresentationLocked(container) {
  const summaryWindow =
    container?.closest?.("#videoSummarizeWindowContainer") ??
    document.getElementById("videoSummarizeWindowContainer");
  return summaryWindow?.getAttribute(SUMMARY_AUTH_PRESENTATION_ATTRIBUTE) ===
    "required";
}

function startLoader() {
  const videoSummarizeWindowContainer = document.getElementById(
    "videoSummarizeWindowContainer",
  );

  if (
    videoSummarizeWindowContainer &&
    !isSummaryAuthPresentationLocked(videoSummarizeWindowContainer)
  ) {
    const videoSummarizeContainer =
      videoSummarizeWindowContainer.querySelector("#contentContainer");

    if (videoSummarizeContainer) {
      videoSummarizeContainer.innerHTML = "";

      const loadingState = document.createElement("div");
      loadingState.className = "summary-loading";

      const spinner = document.createElement("div");
      spinner.className = "summary-loading__spinner";

      const title = document.createElement("p");
      title.className = "summary-loading__title";
      title.textContent = globalThis.UnTrapUiCopy.get("summary.loading");

      loadingState.append(spinner, title);
      videoSummarizeContainer.appendChild(loadingState);
    }
  }
}

function getCustomErrorHtml(
  videoSummarizeContainer,
  error,
  retryClickHandler,
) {
  if (isSummaryAuthPresentationLocked(videoSummarizeContainer)) return false;

  globalThis.UnTrapSummaryState.renderError(videoSummarizeContainer, {
    error,
    onRetry:
      typeof retryClickHandler === "function"
        ? () => {
            startLoader();
            retryClickHandler();
          }
        : undefined,
  });

  return true;
}

const SUMMARY_AUTH_REQUIRED_CODES = new Set([
  "no_user_session",
  "missing_access_token",
  "invalid_access_token",
  "access_token_expired",
  "session_revoked",
  "session_credentials_changed",
  "token_product_mismatch",
]);

function showSummaryAuthRequired(videoSummarizeContainer, error) {
  const code = error?.code || error?.message;
  if (!SUMMARY_AUTH_REQUIRED_CODES.has(code)) return false;

  const summaryWindow = document.getElementById("videoSummarizeWindowContainer");
  const summaryRoot = summaryWindow?.querySelector("#videoSummarizeContainer");
  if (!summaryWindow || !summaryRoot) return false;

  summaryWindow.setAttribute(SUMMARY_AUTH_PRESENTATION_ATTRIBUTE, "required");
  summaryRoot.innerHTML = getLoginFormContent();
  globalThis.UnTrapContentRuntime.summaryAuthController.mount({
    container: summaryWindow,
    authService: globalThis.UnTrapContentRuntime.summaryAuthService,
    isSafari: isBrowserSafari(),
    onAuthenticated: resumeVideoSummarizeAfterAuthentication,
  });
  closeModalHandler();
  return true;
}

function onLoadGenerateSummarizeData(
  videoSummarizeContainer,
  onLoadGenerateDataFunction,
) {
  const currentHref = window.location.href;

  if (!isDesktop(currentHref)) {
    startLoader();
  }

  storageService.get(getConst.system).then((result) => {
    const systemState = result[getConst.system] ?? {};
    const summarizeWindowState =
      systemState[getConst.summarizeWindowState] ?? {};

    const isGenerateAutomatically =
      summarizeWindowState[getConst.isGenerateAutomatically] ?? true;

    if (isGenerateAutomatically) {
      onLoadGenerateDataFunction();
    } else {
      videoSummarizeContainer.innerHTML = `
          <div class="summarize-on-click-button-container">
            <button type="button" class="ut-button summarize-centered-action-button" data-ut-button data-size="default" data-variant="primary">${globalThis.UnTrapUiCopy.get("summary.summarizeVideo")}</button>
          </div>
        `;

      videoSummarizeContainer
        .querySelector(".summarize-on-click-button-container .summarize-centered-action-button")
        .addEventListener("click", function () {
          if (this.disabled) return;
          this.disabled = true;
          videoSummarizeContainer.innerHTML = "";
          startLoader();
          onLoadGenerateDataFunction();
        });
    }
  });
}

function onClickGenerateSummarizeData(
  channelsToAbort,
  onClickGenerateDataFunction,
) {
  abortSummaryRequestChannels(channelsToAbort);

  const videoSummarizeWindowContainer = document.getElementById(
    "videoSummarizeWindowContainer",
  );
  const videoSummarizeContainer =
    videoSummarizeWindowContainer.querySelector("#contentContainer");

  storageService.get(getConst.system).then((result) => {
    const systemState = result[getConst.system] ?? {};
    const summarizeWindowState =
      systemState[getConst.summarizeWindowState] ?? {};

    const isGenerateAutomatically =
      summarizeWindowState[getConst.isGenerateAutomatically] ?? true;

    if (isGenerateAutomatically) {
      onClickGenerateDataFunction();
    } else {
      videoSummarizeContainer.innerHTML = `
            <div class="summarize-on-click-button-container">
              <button type="button" class="ut-button summarize-centered-action-button" data-ut-button data-size="default" data-variant="primary">${globalThis.UnTrapUiCopy.get("summary.summarizeVideo")}</button>
            </div>
          `;

      videoSummarizeContainer
        .querySelector(
          ".summarize-on-click-button-container .summarize-centered-action-button",
        )
        .addEventListener("click", function () {
          if (this.disabled) return;
          this.disabled = true;
          videoSummarizeContainer.innerHTML = "";
          startLoader();
          onClickGenerateDataFunction();
        });
    }
  });
}

async function summarizeFetchFunction(
  body,
  controller,
  fetchUrl,
  timeoutMs = 900_000,
) {
  const requestStartedAt = performance.now();
  const operation = Object.entries(_ENDPOINTS.summarize).find(
    ([, endpoint]) => endpoint === fetchUrl,
  )?.[0];
  const result = await globalThis.UnTrapShared.summaryExecutionClient.request({
    operation, body, signal: controller.signal, timeoutMs,
  });
  if (controller.signal.aborted) {
    const error = new Error("summary_observation_aborted");
    error.name = "AbortError";
    throw error;
  }
  const data = result.payload;
  const delivery = result.delivery;
  if (data && typeof data === "object" && delivery) {
    Object.defineProperty(data, "__untrapSummaryClientEvent", {
      configurable: false,
      enumerable: false,
      writable: false,
      value: {
        eventToken: delivery.eventToken,
        eventUrl: delivery.eventUrl,
        requestStartedAt,
        responseReceivedAt: performance.now(),
      },
    });
    void reportSummaryClientEvent(data, "response_received");
  }
  return data;
}

function createSummaryClientEventId() {
  try {
    if (typeof globalThis.crypto?.randomUUID === "function") {
      return globalThis.crypto.randomUUID();
    }
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join(
      "",
    );
  } catch (_error) {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  }
}

function getSummaryRenderErrorCode(error) {
  if (error instanceof TypeError) return "invalid_response_payload";
  return "client_render_failed";
}

async function reportSummaryClientEvent(payload, eventType, error = null) {
  const metadata = payload?.__untrapSummaryClientEvent;
  if (!metadata?.eventUrl || !metadata?.eventToken) return false;

  const now = performance.now();
  const isRenderEvent = eventType === "rendered" || eventType === "render_failed";
  const event = {
    event_id: createSummaryClientEventId(),
    event_type: eventType,
    render_duration_ms: isRenderEvent
      ? Math.max(0, Math.round(now - metadata.responseReceivedAt))
      : null,
    total_duration_ms: Math.max(0, Math.round(now - metadata.requestStartedAt)),
  };
  if (eventType === "render_failed") {
    event.error_code = getSummaryRenderErrorCode(error);
  }

  try {
    const response = await fetch(metadata.eventUrl, {
      method: "POST",
      keepalive: true,
      headers: {
        "Content-Type": "application/json",
        "X-Summary-Event-Token": metadata.eventToken,
      },
      body: JSON.stringify(event),
    });
    return response.ok;
  } catch (_error) {
    return false;
  }
}

async function reportSummaryRendered(payload) {
  return reportSummaryClientEvent(payload, "rendered");
}

function reportSummaryRenderFailed(payload, error) {
  return reportSummaryClientEvent(payload, "render_failed", error);
}

function resetState(state, callback) {
  Object.keys(state).forEach((key) => {
    if (typeof state[key] === "object" && state[key] !== null) {
      resetState(state[key]);
    } else {
      state[key] = "";
    }
  });

  if (typeof callback === "function") {
    callback();
  }
}

function copyButtonDisabledHandler(isSetDisabled = false) {
  const videoSummarizeWindowContainer = document.getElementById(
    "videoSummarizeWindowContainer",
  );

  if (videoSummarizeWindowContainer) {
    let copyButton = videoSummarizeWindowContainer.querySelector(
      ".copy-summarize-button",
    );

    if (!copyButton && !isSetDisabled) {
      const titleRow = videoSummarizeWindowContainer.querySelector(
        ".summary-content-title-row",
      );

      if (titleRow) {
        copyButton = document.createElement("button");
        copyButton.type = "button";
        copyButton.className =
          "ut-header-copy-action summary-copy-action copy-summarize-button";
        copyButton.setAttribute(
          "aria-label",
          globalThis.UnTrapUiCopy.get("summary.copySummary"),
        );
        copyButton.innerHTML = summaryIcon("copy");
        titleRow.appendChild(copyButton);
      }
    }

    if (isSetDisabled) {
      if (copyButton && !copyButton.hasAttribute("disabled")) {
        copyButton.setAttribute("disabled", "");
      }
    } else {
      if (copyButton && copyButton.hasAttribute("disabled")) {
        copyButton.removeAttribute("disabled");
      }
    }
  }
}

function getVideoName() {
  const currentHref = window.location.href;
  const desktopSelectors = [
    "#above-the-fold #title h1 yt-formatted-string",
    "ytd-watch-metadata h1 yt-formatted-string",
    "ytd-watch-metadata h1",
  ];
  const mobileSelectors = [
    'h2.slim-video-information-title span.yt-core-attributed-string[role="text"]',
    "h2.slim-video-information-title",
  ];
  const selectors = isDesktop(currentHref)
    ? desktopSelectors
    : mobileSelectors;

  for (const selector of selectors) {
    const titleContainer = document.querySelector(selector);
    const title = titleContainer?.textContent?.trim();
    if (title) return title;
  }

  const metaTitle = document
    .querySelector('meta[name="title"]')
    ?.getAttribute("content")
    ?.trim();
  if (metaTitle) return metaTitle;

  const documentTitle = document.title
    ?.replace(/\s*-\s*YouTube\s*$/i, "")
    .trim();
  return documentTitle || globalThis.UnTrapUiCopy.get("summary.titleNotFound");
}

function summarizeWindowCenteringContentHandler() {
  storageService
    .get(getConst.system)
    .then((result) => {
      const systemState = result[getConst.system] ?? {};
      const summarizeWindowState =
        systemState[getConst.summarizeWindowState] ?? {};

      const { flags = {} } = runtimeSnapshotService.getCurrent() ?? {};

      const videoPageCentered =
        flags["untrap_video_page_center_content"] ?? false;
      const hideRelatedVideos =
        flags["untrap_video_page_hide_related_videos"] ?? false;

      const isShowSummarizeWindow =
        summarizeWindowState[getConst.isShowSummarizeWindow] ?? false;

      const summarizeParentSelector =
        videoPageCentered && hideRelatedVideos
          ? "ytd-watch-flexy div#columns div#secondary #videoSummarizeWindowContainer"
          : "ytd-watch-flexy div#columns div#primary div#below ytd-watch-metadata #videoSummarizeWindowContainer";

      if (document.querySelector(summarizeParentSelector)) {
        if (isShowSummarizeWindow) {
          document.querySelector(summarizeParentSelector).remove();
          setTimeout(() => {
            renderSummarizeWindow();
          }, 100);
        }
      }
    });
}

function timestampsClickScriptHandler({ isAddScript }) {
  const timeStampClickScript = document.querySelector(`#timeStampClick`);

  if (isAddScript) {
    if (timeStampClickScript) {
      timeStampClickScript.remove();
    }

    const script = document.createElement("script");
    script.id = "timeStampClick";
    const scriptSrc = "content/js/web-accessible-resources/timeStampClick.js";

    if (isSafari()) {
      fetch(browser.runtime.getURL(scriptSrc))
        .then((response) => response.text())
        .then((scriptText) => {
          const script = document.createElement("script");
          script.textContent = `(function(){\n${scriptText}\n})();`;
          (
            document.documentElement ||
            document.head ||
            document.body
          ).appendChild(script);
        });
    } else {
      script.src = browser.runtime.getURL(scriptSrc);

      document.body.appendChild(script);
    }
  } else {
    if (timeStampClickScript) {
      timeStampClickScript.remove();
    }
  }
}
