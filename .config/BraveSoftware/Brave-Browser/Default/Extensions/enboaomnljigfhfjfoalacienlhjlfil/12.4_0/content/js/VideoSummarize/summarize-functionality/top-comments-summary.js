/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

function validateTopCommentsResponsePayload(payload) {
  const summary = payload?.summary;
  const comments = payload?.comments;
  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload) ||
    typeof summary !== "string" ||
    !summary.trim() ||
    /[\r\n]/.test(summary) ||
    !Array.isArray(comments) ||
    comments.length === 0 ||
    comments.length > 100
  ) {
    throw new TypeError("Invalid comments response payload");
  }

  comments.forEach((comment) => {
    if (
      !comment ||
      typeof comment !== "object" ||
      Array.isArray(comment) ||
      typeof comment.text !== "string" ||
      !comment.text.trim() ||
      typeof comment.username !== "string" ||
      !comment.username.trim() ||
      (comment.avatar != null && typeof comment.avatar !== "string") ||
      (comment.likes != null && (!Number.isFinite(comment.likes) || comment.likes < 0))
    ) {
      throw new TypeError("Invalid comment payload");
    }
  });
  return payload;
}

function generateTopCommentsHTML(summary, comments) {
  validateTopCommentsResponsePayload({ summary, comments });
  copiedSummaryText.topComments = [
    summary,
    ...comments.map(comment =>
      `${comment.username}${comment.likes != null ? ` · ${comment.likes}` : ""}\n${comment.text}`,
    ),
  ].join("\n\n") + "\n\n";
  return `
      <div id="top-comments-summary-container">
         <div class="summary-content-title-row"><h2>${globalThis.UnTrapUiCopy.get("summary.topComments")}</h2></div>
         <h3 class="summary-sentiment-title">${globalThis.UnTrapUiCopy.get("summary.audienceSentiment")}</h3><p class="summary-comments-heading">${summary}</p>
         <ul class="top-comments-list">
            ${comments
              .map((comment) => {
                if (!comment) return "";
                const { likes, username, avatar, text } = comment;
                return `
                <li class="top-comments-item-container">
                  <a target="_parent" href="https://www.youtube.com/${username}" aria-label="${username}">
                     ${typeof avatar === "string" && /^https?:\/\//.test(avatar) ? `<img loading="lazy" src="${avatar}" alt="${username}" class="top-comments-item-author-image" />` : `<span class="summary-comment__avatar-placeholder" aria-hidden="true">${summaryIcon("tabComments")}</span>`}
                  </a>
                  <div class="top-comments-item-content">
                     <div class="top-comments-item-content-header">
                        <a target="_parent" href="https://www.youtube.com/${username}" class="top-comments-item-author-link">${username}</a>
                        <div class="top-comments-item-likes" ${likes == null ? "hidden" : ""}>
                           <div>${topCommentsLikeSvg}</div>
                           <div>
                              <span class="top-comments-item-likes-count">${likes ?? ""}</span>
                           </div>
                        </div>
                     </div>
                     <div class="top-comments-item-content-text">
                        <span>${text}</span>
                     </div>
                  </div>
                </li>
                `;
              })
              .join("")}
         </ul>
      </div>
  `;
}

function generateTopCommentsSummary(tabItem) {
  const requestContext = createSummaryRequestContext(
    summaryRequestChannels.topComments,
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
        let commentsResponse = null;

        try {
          commentsResponse = await summarizeService.summarizeRequest({
            body: {
              url: currentHref,
              language: languageToTranslate,
            },
            controller: requestContext.controller,
            fetchUrl: _ENDPOINTS.summarize.comments,
          });

          if (!isSummaryRequestCurrent(requestContext)) return;
          failurePhase = "render";
          const { summary, comments } = commentsResponse || {};
          validateTopCommentsResponsePayload(commentsResponse);

          if (videoSummarizeContainer) {
            if (tabItem && tabItem.getAttribute("aria-selected") === "true") {
              videoSummarizeContainer.innerHTML = "";

              const parseTopCommentsHtml = generateTopCommentsHTML(
                summary,
                comments,
              );

              const purifyParseTopCommentsHtml =
                DOMPurify.sanitize(parseTopCommentsHtml);

              videoSummarizeContainer.innerHTML = purifyParseTopCommentsHtml;
            }

            htmlContentState.topComments = generateTopCommentsHTML(
              summary,
              comments,
            );
            copyButtonDisabledHandler();
            void reportSummaryRendered(commentsResponse);
          }
        } catch (error) {
          if (!isSummaryRequestCurrent(requestContext)) return;
          console.error("Error:", error);
          if (failurePhase === "render" && commentsResponse) {
            void reportSummaryRenderFailed(commentsResponse, error);
          }

          if (videoSummarizeContainer) {
            if (showSummaryAuthRequired(videoSummarizeContainer, error)) return;
            if (tabItem && tabItem.getAttribute("aria-selected") === "true") {
              if (isSummaryCreditUnavailable(error)) {
                renderFreeQuotaReached(videoSummarizeContainer, error);
              } else {
                getCustomErrorHtml(
                  videoSummarizeContainer,
                  failurePhase === "render" ? { code: "summary_invalid_response" } : error,
                  () => generateTopCommentsSummary(tabItem),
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
