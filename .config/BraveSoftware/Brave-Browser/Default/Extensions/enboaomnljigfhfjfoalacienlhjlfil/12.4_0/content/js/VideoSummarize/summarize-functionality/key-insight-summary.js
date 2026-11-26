/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

function parseKeyInsightSections(inputText) {
  if (typeof inputText !== "string" || !inputText.trim()) {
    throw new TypeError("Invalid key insight response payload");
  }

  const sectionRegex = /###\s*([^\n]+)\n([\s\S]*?)(?=###|$)/g;
  const matches = Array.from(inputText.matchAll(sectionRegex));
  const unmatchedText = inputText.replace(sectionRegex, "").trim();

  if (matches.length < 3 || matches.length > 5 || unmatchedText) {
    throw new TypeError("Invalid key insight response structure");
  }

  return matches.map((match) => {
    const title = match[1].trim();
    const bulletLines = match[2]
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    if (!title || bulletLines.length < 2 || bulletLines.length > 5) {
      throw new TypeError("Invalid key insight section");
    }

    const bullets = bulletLines.map((line) => {
      const bulletMatch = line.replace(/^-\s+%\*%[^\n]*?%\*%\|(.+)\|$/, "- $1").match(/^-\s+(.+)$/);
      const sentence = bulletMatch?.[1]?.trim() ?? "";
      if (!sentence) {
        throw new TypeError("Invalid key insight bullet");
      }
      return { sentence };
    });

    return { title, bullets };
  });
}

function validateKeyInsightResponsePayload(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new TypeError("Invalid key insight response payload");
  }
  parseKeyInsightSections(payload.insight);
  return payload;
}

function parseAndGenerateKeyInsightsHTML(
  inputText,
  isNeedWriteCopyText = true,
) {
  const insightsArray = parseKeyInsightSections(inputText).map(({ title, bullets }) => {
    if (isNeedWriteCopyText) copiedSummaryText.keyInsights += `${title}\n\n`;
    const lines = bullets.map(({ sentence }) => {
      if (isNeedWriteCopyText) copiedSummaryText.keyInsights += `• ${sentence}\n\n`;
      return `<span class="summary-insight-row">
        <div><span class="key-insight-bullet-point" data-marker="disc">•</span></div>
        <div>${sentence}</div>
      </span>`;
    });
    return { title, description: lines.join("\n") };
  });

  const htmlContent = `
   <div id="key-insight-summary-container">
     <div class="summary-content-title-row">
       <h2>${globalThis.UnTrapUiCopy.get("summary.keyInsights")}</h2>
     </div>
     <ul>
       ${insightsArray
         .map(
           ({ title, description }) => `
             <li>
               ${title ? `<h3 class="summary-insight-heading">${title}</h3>` : ""}
               ${description}
             </li>
           `,
         )
         .join("")}
     </ul>
   </div>
 `;

  return htmlContent;
}

function generateKeyInsightSummary(tabItem) {
  const requestContext = createSummaryRequestContext(
    summaryRequestChannels.keyInsights,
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

      setState("firstKeyInsightRequest", true);

      const currentHref = getCanonicalSummaryVideoUrl();
      const videoSummarizeWindowContainer = document.getElementById(
        "videoSummarizeWindowContainer",
      );

      if (videoSummarizeWindowContainer) {
        const videoSummarizeContainer =
          videoSummarizeWindowContainer.querySelector("#contentContainer");
        let failurePhase = "request";
        let keyInsight = null;

        try {
          keyInsight = await summarizeService.summarizeRequest({
            body: {
              url: currentHref,
              language: languageToTranslate,
            },
            controller: requestContext.controller,
            fetchUrl: _ENDPOINTS.summarize.insight,
          });

          if (!isSummaryRequestCurrent(requestContext)) return;
          failurePhase = "render";

          validateKeyInsightResponsePayload(keyInsight);

          if (videoSummarizeContainer) {
            copiedSummaryText.keyInsights = "";

            setState("firstKeyInsightRequest", false);

            summaryResponse.keyInsights = "";

            copiedSummaryText.keyInsights += `${getVideoName()}\n\n`;

            if (tabItem && tabItem.getAttribute("aria-selected") === "true") {
              videoSummarizeContainer.innerHTML = "";

              const parsedKeyInsightHtml = parseAndGenerateKeyInsightsHTML(
                keyInsight.insight,
                false,
              );

              const purifyParsedKeyInsightHtml =
                DOMPurify.sanitize(parsedKeyInsightHtml);

              videoSummarizeContainer.innerHTML = purifyParsedKeyInsightHtml;
            }

            htmlContentState.keyInsights = parseAndGenerateKeyInsightsHTML(
              keyInsight.insight,
              true,
            );

            summaryResponse.keyInsights = keyInsight.insight;

            copyButtonDisabledHandler();
            void reportSummaryRendered(keyInsight);
          }
        } catch (error) {
          if (!isSummaryRequestCurrent(requestContext)) return;
          console.error("Video summary failed", {
            feature: "keyInsights",
            phase: failurePhase,
            message: error?.message ?? String(error),
            error,
          });
          if (failurePhase === "render" && keyInsight) {
            void reportSummaryRenderFailed(keyInsight, error);
          }
          setState("firstKeyInsightRequest", false);

          if (videoSummarizeContainer) {
            if (showSummaryAuthRequired(videoSummarizeContainer, error)) return;
            if (tabItem && tabItem.getAttribute("aria-selected") === "true")
              if (isSummaryCreditUnavailable(error)) {
                renderFreeQuotaReached(videoSummarizeContainer, error);
              } else {
                getCustomErrorHtml(
                  videoSummarizeContainer,
                  failurePhase === "render" ? { code: "summary_invalid_response" } : error,
                  () => generateKeyInsightSummary(tabItem),
                );
              }
          }
        }
      }
    })
    .catch((error) => reportSummaryRequestPipelineError(requestContext, error))
    .finally(() => completeSummaryRequest(requestContext));
}
