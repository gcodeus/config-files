/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

function invalidPayload(message) {
  throw new TypeError(message);
}

export function parseKeyInsightsResponse(payload) {
  if (typeof payload?.insight !== "string" || !payload.insight.trim()) {
    invalidPayload("Invalid key insight response payload");
  }

  const sectionRegex = /###\s*([^\n]+)\n([\s\S]*?)(?=###|$)/g;
  const matches = Array.from(payload.insight.matchAll(sectionRegex));
  const unmatchedText = payload.insight.replace(sectionRegex, "").trim();

  if (matches.length < 3 || matches.length > 5 || unmatchedText) {
    invalidPayload("Invalid key insight response structure");
  }

  return matches.map((match) => {
    const title = match[1].trim();
    const bulletLines = match[2]
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    if (!title || bulletLines.length < 2 || bulletLines.length > 5) {
      invalidPayload("Invalid key insight section");
    }

    return {
      title,
      bullets: bulletLines.map((line) => {
        const bulletMatch = line.replace(/^-\s+%\*%[^\n]*?%\*%\|(.+)\|$/, "- $1").match(/^-\s+(.+)$/);
        const text = bulletMatch?.[1]?.trim() ?? "";
        if (!text) invalidPayload("Invalid key insight bullet");
        return { text };
      }),
    };
  });
}

function timeToSeconds(value) {
  if (typeof value !== "string") return null;
  const parts = value.split(":").map(Number);
  if (parts.length !== 2 && parts.length !== 3) return null;
  if (parts.some((part) => !Number.isInteger(part) || part < 0)) return null;

  const [hours, minutes, seconds] =
    parts.length === 3 ? parts : [0, parts[0], parts[1]];
  if (minutes >= 60 || seconds >= 60) return null;
  return hours * 3600 + minutes * 60 + seconds;
}

export function parseTimestampResponse(payload) {
  const timestamp = payload?.timestamp;
  if (
    !timestamp ||
    typeof timestamp.summary !== "string" ||
    !timestamp.summary.trim() ||
    /[\r\n]/.test(timestamp.summary) ||
    typeof timestamp.topics !== "string" ||
    !timestamp.topics.trim()
  ) {
    invalidPayload("Invalid timestamp response payload");
  }

  const summary = timestamp.summary
    .replace("### Summary of Topics Discussed in the Video:", "")
    .trim();
  if (!summary) invalidPayload("Empty timestamp summary");

  let previousSeconds = -1;
  const topics = timestamp.topics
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
      const seconds = timeToSeconds(headerMatch?.[1]);
      const details = lines.slice(1);

      if (
        !headerMatch ||
        !headerMatch[2].trim() ||
        seconds === null ||
        seconds < previousSeconds ||
        details.some((line) => !/^\*\s+\S/.test(line))
      ) {
        invalidPayload("Invalid timestamp topic structure");
      }
      previousSeconds = seconds;

      return {
        formattedTime: headerMatch[1],
        seconds,
        title: headerMatch[2].trim(),
        details: details.map((line) => line.replace(/^\*\s+/, "").trim()),
      };
    });

  return {
    summary,
    topics,
  };
}

export function parseCommentsResponse(payload) {
  if (
    typeof payload?.summary !== "string" ||
    !payload.summary.trim() ||
    /[\r\n]/.test(payload.summary) ||
    !Array.isArray(payload.comments) ||
    payload.comments.length === 0 ||
    payload.comments.length > 100
  ) {
    invalidPayload("Invalid comments response payload");
  }

  return {
    summary: payload.summary.trim(),
    comments: payload.comments.map((comment) => {
      if (
        !comment ||
        typeof comment.text !== "string" ||
        !comment.text.trim() ||
        typeof comment.username !== "string" ||
        !comment.username.trim() ||
        (comment.likes != null && (!Number.isFinite(comment.likes) || comment.likes < 0))
      ) {
        invalidPayload("Invalid comment payload");
      }
      return {
        text: comment.text.trim(),
        username: comment.username.trim(),
        avatar: typeof comment.avatar === "string" ? comment.avatar : "",
        likes: comment.likes,
      };
    }),
  };
}

export function parseTranscriptResponse(payload) {
  if (
    typeof payload?.chunk_limit_exceed !== "boolean" ||
    !Array.isArray(payload.translated_chunk) ||
    payload.translated_chunk.length === 0
  ) {
    invalidPayload("Invalid transcript response payload");
  }

  return {
    isComplete: payload.chunk_limit_exceed,
    chunks: payload.translated_chunk.map((chunk) => {
      if (typeof chunk?.transcript !== "string" || !chunk.transcript.trim()) {
        invalidPayload("Invalid transcript chunk");
      }
      return chunk.transcript.trim();
    }),
  };
}
