/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

function validateTranslatedChunks(translatedChunks) {
  if (!Array.isArray(translatedChunks) || translatedChunks.length === 0) {
    throw new TypeError("Invalid translation chunks payload");
  }
  translatedChunks.forEach((chunk) => {
    if (
      !chunk ||
      typeof chunk !== "object" ||
      Array.isArray(chunk) ||
      typeof chunk.transcript !== "string" ||
      !chunk.transcript.trim()
    ) {
      throw new TypeError("Invalid translation chunk");
    }
  });
  return translatedChunks;
}

function validateTranslationResponsePayload(payload) {
  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload) ||
    typeof payload.chunk_limit_exceed !== "boolean"
  ) {
    throw new TypeError("Invalid translation response payload");
  }
  validateTranslatedChunks(payload.translated_chunk);
  if (
    payload.chunk_number !== undefined &&
    (!Number.isInteger(payload.chunk_number) ||
      payload.chunk_number !== payload.translated_chunk.length)
  ) {
    throw new TypeError("Invalid translation chunk sequence");
  }
  return payload;
}

function parseAndGenerateTranscriptionHTML(
  translatedChunks,
  chunkLimitExceed,
  isNeedWriteCopyText = true,
) {
  validateTranslatedChunks(translatedChunks);
  if (typeof chunkLimitExceed !== "boolean") {
    throw new TypeError("Invalid translation completion state");
  }
  const translateTextToPresent = translatedChunks
    .map((chunk) => chunk.transcript.trim())
    .join("\n\n");

  if (isNeedWriteCopyText) {
    copiedSummaryText.transcripts = `${getVideoName()}\n\n${translateTextToPresent}\n\n`;
  }

  return `
    <div id="transcription-summary-container">
      <div class="summary-content-title-row">
        <h2>${globalThis.UnTrapUiCopy.get("summary.transcript")}</h2>
      </div>

      <ul
        class="translate-text-container"
        data-next-chunk-number="${translatedChunks.length + 1}"
      >
        ${translatedChunks
          .map((chunk) => `<li><span>${chunk.transcript}</span></li>`)
          .join("")}
      </ul>

      <div class="load-more-translate-container">
        ${
          chunkLimitExceed
            ? ""
            : `
            <button type="button" class="ut-button summary-load-more-action" data-ut-button data-size="default" data-variant="text" data-block><span class="ut-button__label">${globalThis.UnTrapUiCopy.get("summary.loadMore")}</span></button>`
        }
      </div>
    </div>`;
}

const pendingTranslationButtons = new WeakMap();

function generateTranslateWithNewChunk(button, container, currentHref) {
  if (pendingTranslationButtons.has(button)) return pendingTranslationButtons.get(button);
  if (button.disabled) return Promise.resolve();
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  button.setAttribute("data-loading", "true");
  const operation = Promise.resolve()
    .then(() => requestTranslationChunk(button, container, currentHref))
    .finally(() => {
      button.disabled = false;
      button.removeAttribute("aria-busy");
      button.removeAttribute("data-loading");
      pendingTranslationButtons.delete(button);
    });
  pendingTranslationButtons.set(button, operation);
  return operation;
}

function requestTranslationChunk(
  loadMoreButtonElement,
  translateTextContainer,
  currentHref,
) {
  const requestContext = createSummaryRequestContext(
    summaryRequestChannels.transcripts,
  );
  return storageService
    .get(getConst.system)
    .then(async (result) => {
      if (!isSummaryRequestCurrent(requestContext)) return;

      const systemState = result[getConst.system] ?? {};
      const summarizeWindowState =
        systemState[getConst.summarizeWindowState] ?? {};

      const languageToTranslate =
        summarizeWindowState[getConst.transcriptTranslateLanguage] ?? "English";


      const translateListItem = document.createElement("li");
      const requestedChunkNumber = Math.max(
        1,
        Number.parseInt(
          translateTextContainer.dataset.nextChunkNumber ??
            `${translateTextContainer.children.length + 1}`,
          10,
        ) || 1,
      );
      let failurePhase = "request";
      let translate = null;

      try {
        translate = await summarizeService.summarizeRequest({
          body: {
            url: currentHref,
            language: languageToTranslate,
            is_initial: false,
            chunk_number: requestedChunkNumber,
          },
          controller: requestContext.controller,
          fetchUrl: _ENDPOINTS.summarize.translate,
        });

        if (!isSummaryRequestCurrent(requestContext)) return;
        failurePhase = "render";

        validateTranslationResponsePayload(translate);


        const parsedTranslatedChunks = translate.translated_chunk
          .map((chunk) => `<li><span>${chunk.transcript}</span></li>`)
          .join("");

        const purifyParsedTranslatedChunks = DOMPurify.sanitize(
          parsedTranslatedChunks,
        );

        translateTextContainer.innerHTML = purifyParsedTranslatedChunks;
        const translatedChunkCount = translate.translated_chunk.length;
        translateTextContainer.dataset.nextChunkNumber = `${
          translatedChunkCount + 1
        }`;

        parseAndGenerateTranscriptionHTML(
          translate.translated_chunk,
          translate.chunk_limit_exceed,
          true,
        );

        if (translate.chunk_limit_exceed) {
          translateListItem.textContent = globalThis.UnTrapUiCopy.get(
            "summary.thatsAll",
          );
          translateTextContainer.append(translateListItem);
          loadMoreButtonElement.remove();
        }

        htmlContentState.transcripts = parseAndGenerateTranscriptionHTML(
          translate.translated_chunk,
          translate.chunk_limit_exceed,
          false,
        );
        void reportSummaryRendered(translate);
      } catch (error) {
        if (!isSummaryRequestCurrent(requestContext)) return;
        console.error("error: ", error.message);
        if (failurePhase === "render" && translate) {
          void reportSummaryRenderFailed(translate, error);
        }

        if (!requestContext.controller.signal.aborted) {
          translateListItem.innerHTML = `<span class="translate-error-message">${globalThis.UnTrapUiCopy.get("summary.translationPartError")}</span>`;
          translateTextContainer.append(translateListItem);
        }
      }
    })
    .catch((error) => reportSummaryRequestPipelineError(requestContext, error))
    .finally(() => completeSummaryRequest(requestContext));
}

function loadMoreTranslate(videoSummarizeContainer, currentHref) {
  const loadMoreButtonElement = videoSummarizeContainer.querySelector(
    ".summary-load-more-action",
  );

  const translateTextContainer = videoSummarizeContainer.querySelector(
    "ul.translate-text-container",
  );

  if (loadMoreButtonElement && translateTextContainer) {
    loadMoreButtonElement.onclick = function () {
      generateTranslateWithNewChunk(
        loadMoreButtonElement,
        translateTextContainer,
        currentHref,
      );
    };
  }
}

function generateTranslateVideoSummary(tabItem) {
  const requestContext = createSummaryRequestContext(
    summaryRequestChannels.transcripts,
  );
  return storageService
    .get([getConstNotSyncing.notSyncingState, getConst.system])
    .then(async (result) => {
      if (!isSummaryRequestCurrent(requestContext)) return;

      const notSyncingState = result[getConstNotSyncing.notSyncingState] ?? {};
      const systemState = result[getConst.system] ?? {};
      const sharedState = systemState[getConst.sharedState] ?? {};
      const summarizeWindowState =
        systemState[getConst.summarizeWindowState] ?? {};

      const languageToTranslate =
        summarizeWindowState[getConst.transcriptTranslateLanguage] ?? "English";
      const userEmail =
        notSyncingState[getConstNotSyncing.pro_usernameData] ?? "";

      const userIdentifier = sharedState[getConst.userUniqueIdentifier] ?? "";

      const currentHref = getCanonicalSummaryVideoUrl();
      const videoSummarizeWindowContainer = document.getElementById(
        "videoSummarizeWindowContainer",
      );

      if (videoSummarizeWindowContainer) {
        const videoSummarizeContainer =
          videoSummarizeWindowContainer.querySelector("#contentContainer");
        let failurePhase = "request";
        let translate = null;

        try {
          translate = await summarizeService.summarizeRequest({
            body: {
              url: currentHref,
              language: languageToTranslate,
              is_initial: true,
            },
            controller: requestContext.controller,
            fetchUrl: _ENDPOINTS.summarize.translate,
          });

          if (!isSummaryRequestCurrent(requestContext)) return;
          failurePhase = "render";

          validateTranslationResponsePayload(translate);

          if (videoSummarizeContainer) {
            copiedSummaryText.transcripts = "";

            if (tabItem && tabItem.getAttribute("aria-selected") === "true") {
              videoSummarizeContainer.innerHTML = "";

              const parsedTranscriptionHtml = parseAndGenerateTranscriptionHTML(
                translate.translated_chunk,
                translate.chunk_limit_exceed,
                false,
              );

              const purifyParsedTranscriptionHtml = DOMPurify.sanitize(
                parsedTranscriptionHtml,
              );

              videoSummarizeContainer.innerHTML = purifyParsedTranscriptionHtml;
            }

            htmlContentState.transcripts = parseAndGenerateTranscriptionHTML(
              translate.translated_chunk,
              translate.chunk_limit_exceed,
              true,
            );

            copyButtonDisabledHandler();

            loadMoreTranslate(videoSummarizeContainer, currentHref);
            void reportSummaryRendered(translate);
          }
        } catch (error) {
          if (!isSummaryRequestCurrent(requestContext)) return;
          if (failurePhase === "render" && translate) {
            void reportSummaryRenderFailed(translate, error);
          }
          if (!requestContext.controller.signal.aborted) {
            if (videoSummarizeContainer) {
              if (showSummaryAuthRequired(videoSummarizeContainer, error)) return;
              if (tabItem && tabItem.getAttribute("aria-selected") === "true")
                if (isSummaryCreditUnavailable(error)) {
                  renderFreeQuotaReached(videoSummarizeContainer, error);
                } else {
                  getCustomErrorHtml(
                    videoSummarizeContainer,
                    failurePhase === "render" ? { code: "summary_invalid_response" } : error,
                    () => generateTranslateVideoSummary(tabItem),
                  );
                }
            }
          }
        }
      }
    })
    .catch((error) => reportSummaryRequestPipelineError(requestContext, error))
    .finally(() => completeSummaryRequest(requestContext));
}

summaryStorageSubscriptions.subscribe(changeLanguageObserve);

function changeLanguageObserve(changes) {
  const values = getChangedValues(
    changes,
    getConst.system,
    getConst.summarizeWindowState,
    getConst.transcriptTranslateLanguage,
  );

  if (!values) return;

  const { newValue, oldValue } = values;
  if (newValue === oldValue) return;

  const videoSummarizeWindowContainer = document.getElementById(
    "videoSummarizeWindowContainer",
  );
  if (!videoSummarizeWindowContainer) return;

  const videoSummarizeContainer =
    videoSummarizeWindowContainer.querySelector("#contentContainer");
  if (!videoSummarizeContainer) return;

  const selectedTab = videoSummarizeWindowContainer.querySelector(
    ".tabs-element[aria-selected='true']",
  );
  if (!selectedTab) return;

  const generateSelectedSummary = {
    keyInsights: generateKeyInsightSummary,
    timeStampsSummary: generateTimestampVideoSummary,
    topComments: generateTopCommentsSummary,
    transcripts: generateTranslateVideoSummary,
  }[selectedTab.id];
  if (!generateSelectedSummary) return;

  abortSummaryRequestChannels(Object.values(summaryRequestChannels));
  resetState(htmlContentState);
  resetState(copiedSummaryText);
  resetState(summaryResponse);
  setState("firstKeyInsightRequest", false);
  setState("firstTimestampsRequest", false);
  copyButtonDisabledHandler(true);

  videoSummarizeContainer.innerHTML = "";
  startLoader();
  generateSelectedSummary(selectedTab);
}
