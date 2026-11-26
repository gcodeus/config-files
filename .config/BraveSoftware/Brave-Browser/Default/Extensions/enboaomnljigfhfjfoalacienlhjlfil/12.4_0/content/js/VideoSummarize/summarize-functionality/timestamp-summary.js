/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

function waitForVideoDuration(video, timeout = 2000) {
  return new Promise((resolve) => {
    if (!video) {
      resolve(0);
      return;
    }

    if (video.duration && video.duration > 0) {
      resolve(Math.floor(video.duration));
      return;
    }

    let timeoutId;

    const handleLoadedMetadata = () => {
      if (video.duration && video.duration > 0) {
        clearTimeout(timeoutId);
        video.removeEventListener("loadedmetadata", handleLoadedMetadata);
        resolve(Math.floor(video.duration));
      }
    };

    video.addEventListener("loadedmetadata", handleLoadedMetadata);

    timeoutId = setTimeout(() => {
      video.removeEventListener("loadedmetadata", handleLoadedMetadata);
      resolve(0);
    }, timeout);
  });
}

function convertTimeToSeconds(timeString) {
  if (typeof timeString !== "string") return null;
  const parts = timeString.split(":").map(Number);

  if (parts.length === 3) {
    const [hours, minutes, seconds] = parts;
    if (
      !Number.isInteger(hours) ||
      !Number.isInteger(minutes) ||
      !Number.isInteger(seconds) ||
      hours < 0 ||
      minutes < 0 ||
      minutes >= 60 ||
      seconds < 0 ||
      seconds >= 60
    ) return null;
    return hours * 3600 + minutes * 60 + seconds;
  } else if (parts.length === 2) {
    const [minutes, seconds] = parts;
    if (
      !Number.isInteger(minutes) ||
      !Number.isInteger(seconds) ||
      minutes < 0 ||
      minutes >= 60 ||
      seconds < 0 ||
      seconds >= 60
    ) return null;
    return minutes * 60 + seconds;
  }

  return null;
}

function parseTimestampTopicBlocks(topics) {
  if (typeof topics !== "string" || !topics.trim()) {
    throw new TypeError("Invalid timestamp topics payload");
  }

  let previousSeconds = -1;
  return topics
    .trim()
    .split(/\n\s*\n/)
    .map((topicBlock) => {
      const lines = topicBlock
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      const headerMatch = lines[0]?.replace(/^%\*%[^\n]*?%\*%\|(.+)\|$/, "$1").match(
        /^\[(\d{1,2}:\d{2}(?::\d{2})?)\]\s+(.+)$/,
      );
      const fullSeconds = convertTimeToSeconds(headerMatch?.[1]);
      if (
        !headerMatch ||
        !headerMatch[2].trim() ||
        fullSeconds === null ||
        fullSeconds < previousSeconds ||
        lines.slice(1).some((line) => !/^\*\s+\S/.test(line))
      ) {
        throw new TypeError("Invalid timestamp topic structure");
      }
      previousSeconds = fullSeconds;
      return {
        formattedTime: headerMatch[1],
        title: headerMatch[2].trim(),
        fullSeconds,
        details: lines.slice(1).map(line => line.replace(/^\*\s+/, "").trim()),
      };
    });
}

function validateTimestampResponsePayload(payload) {
  const timestamp = payload?.timestamp;
  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload) ||
    !timestamp ||
    typeof timestamp !== "object" ||
    Array.isArray(timestamp) ||
    typeof timestamp.summary !== "string" ||
    !timestamp.summary.trim() ||
    /[\r\n]/.test(timestamp.summary)
  ) {
    throw new TypeError("Invalid timestamp response payload");
  }
  if (!timestamp.summary
    .replace("### Summary of Topics Discussed in the Video:", "")
    .trim()) {
    throw new TypeError("Empty timestamp summary");
  }
  parseTimestampTopicBlocks(timestamp.topics);
  return payload;
}

function parseAndGenerateVideoTimestampsHTML(
  summary,
  topics,
  isNeedWriteCopyText = true,
) {
  validateTimestampResponsePayload({ timestamp: { summary, topics } });
  const summarySection = summary
    .replace("### Summary of Topics Discussed in the Video:", "")
    .trim();

  if (isNeedWriteCopyText) {
    copiedSummaryText.timeStampsSummary += `${summarySection}\n\n`;
  }

  const topicsArray = parseTimestampTopicBlocks(topics).map(
    ({ title, formattedTime, fullSeconds, details }) => {
        if (isNeedWriteCopyText) {
          copiedSummaryText.timeStampsSummary +=
            `${formattedTime} ${title.trim()}\n\n`;
        }

        let descriptionList = "";
        if (details.length) {
          const listItems = details
            .map((item) => item.trim())
            .filter(Boolean)
            .map((item) => {
              const cleanItem = item
                .replace(/^\*\s*/, "")
                .replace(/^\s+|\s+$/g, "")
                .trim();

              if (isNeedWriteCopyText) {
                copiedSummaryText.timeStampsSummary += `${
                  cleanItem ? `• ${cleanItem}\n` : ""
                }`;
              }

              if (cleanItem) {
                return `<li>${cleanItem}</li>`;
              }
            })
            .filter(Boolean)
            .join("");

          if (listItems) {
            if (isNeedWriteCopyText) {
              copiedSummaryText.timeStampsSummary += `\n`;
            }

            descriptionList = `<ul class="summary-timestamp__details">${listItems}</ul>`;
          }
        }

        return {
          title: title.trim(),
          fullSeconds,
          formattedTime,
          description: descriptionList,
        };
    });

  const htmlContent = `
    <div id="timestamp-summary-container">
        <div class="summary-content-title-row">
          <h2>${globalThis.UnTrapUiCopy.get("summary.timestamped")}</h2>
        </div>
        <p class="summary-timestamp-introduction">${summarySection}</p>
        <ol class="summary-timestamps">
            ${topicsArray
              .map((topic) => {
                if (!topic) return "";

                const {
                  fullSeconds,
                  formattedTime,
                  title,
                  description,
                } = topic;

                return `
                    <li class="summary-timestamp">
                        <div class="summary-timestamp__heading">
                            <button type="button" class="summary-timestamp__time ut-link-button" data-time="${fullSeconds}" title="${globalThis.UnTrapUiCopy.get("summary.goToTime", { time: formattedTime })}" aria-label="${globalThis.UnTrapUiCopy.get("summary.goToTime", { time: formattedTime })}">${formattedTime}</button>
                            <span class="summary-timestamp__title">${title}</span>
                        </div>
                        ${
                          description
                            ? `<div class="summary-timestamp__details-wrapper">${description}</div>`
                            : ""
                        }
                    </li>
                `;
              })
              .join("")}
        </ol>
    </div>
`;

  return htmlContent;
}

function generateTimestampVideoSummary(tabItem) {
  const requestContext = createSummaryRequestContext(
    summaryRequestChannels.timeStampsSummary,
  );
  return storageService
    .get([getConst.system, getConstNotSyncing.notSyncingState])
    .then(async (result) => {
      if (!isSummaryRequestCurrent(requestContext)) return;

      const systemState = result[getConst.system] ?? {};
      const sharedState = systemState[getConst.sharedState] ?? {};
      const summarizeWindowState =
        systemState[getConst.summarizeWindowState] ?? {};
      const notSyncingState = result[getConstNotSyncing.notSyncingState] ?? {};

      const languageToTranslate =
        summarizeWindowState[getConst.transcriptTranslateLanguage] ?? "English";
      const userEmail =
        notSyncingState[getConstNotSyncing.pro_usernameData] ?? "";

      const userIdentifier = sharedState[getConst.userUniqueIdentifier] ?? "";

      setState("firstTimestampsRequest", true);

      const currentHref = getCanonicalSummaryVideoUrl();
      const videoSummarizeWindowContainer = document.getElementById(
        "videoSummarizeWindowContainer",
      );

      if (videoSummarizeWindowContainer) {
        const videoSummarizeContainer =
          videoSummarizeWindowContainer.querySelector("#contentContainer");
        let failurePhase = "prepare";
        let summary = null;

        try {
          const video = document.querySelector(".html5-video-player video");

          const videoDuration = await waitForVideoDuration(video, 2000);
          if (!isSummaryRequestCurrent(requestContext)) return;
          failurePhase = "request";

          summary = await summarizeService.summarizeRequest({
            body: {
              url: currentHref,
              language: languageToTranslate,
              duration: videoDuration,
            },
            controller: requestContext.controller,
            fetchUrl: _ENDPOINTS.summarize.timestamp,
          });

          if (!isSummaryRequestCurrent(requestContext)) return;
          failurePhase = "render";

          validateTimestampResponsePayload(summary);

          if (videoSummarizeContainer) {
            setState("firstTimestampsRequest", false);
            resetState(summaryResponse.timeStampsSummary);

            copiedSummaryText.timeStampsSummary = "";

            copiedSummaryText.timeStampsSummary += `${getVideoName()}\n\n`;

            if (tabItem && tabItem.getAttribute("aria-selected") === "true") {
              videoSummarizeContainer.innerHTML = "";

              const parsedTimestampsHtml = parseAndGenerateVideoTimestampsHTML(
                summary.timestamp.summary,
                summary.timestamp.topics,
                false,
              );

              const purifyParsedTimestampsHtml =
                DOMPurify.sanitize(parsedTimestampsHtml);

              videoSummarizeContainer.innerHTML = purifyParsedTimestampsHtml;
            }

            htmlContentState.timeStampsSummary =
              parseAndGenerateVideoTimestampsHTML(
                summary.timestamp.summary,
                summary.timestamp.topics,
                true,
              );

            summaryResponse.timeStampsSummary.summary =
              summary.timestamp.summary;
            summaryResponse.timeStampsSummary.topics = summary.timestamp.topics;

            copyButtonDisabledHandler();
            void reportSummaryRendered(summary);
          }
        } catch (error) {
          if (!isSummaryRequestCurrent(requestContext)) return;
          console.error("Video summary failed", {
            feature: "timestamps",
            phase: failurePhase,
            message: error?.message ?? String(error),
            error,
          });
          if (failurePhase === "render" && summary) {
            void reportSummaryRenderFailed(summary, error);
          }

          setState("firstTimestampsRequest", false);

          if (videoSummarizeContainer) {
            if (showSummaryAuthRequired(videoSummarizeContainer, error)) return;
            if (tabItem && tabItem.getAttribute("aria-selected") === "true")
              if (isSummaryCreditUnavailable(error)) {
                renderFreeQuotaReached(videoSummarizeContainer, error);
              } else {
                getCustomErrorHtml(
                  videoSummarizeContainer,
                  failurePhase === "render" ? { code: "summary_invalid_response" } : error,
                  () => generateTimestampVideoSummary(tabItem),
                );
              }
          }
        }
      }
    })
    .catch((error) => reportSummaryRequestPipelineError(requestContext, error))
    .finally(() => completeSummaryRequest(requestContext));
}
