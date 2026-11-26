/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/**
 * Owns request generations for Video Summary and rejects responses that belong
 * to an older request, navigation, or explicit invalidation.
 */
(function installSummaryRequestCoordinator(root) {
  root.UnTrapContentRuntime ??= {};
  if (root.UnTrapContentRuntime.summaryRequestCoordinator) return;

  let generation = 0;
  const channelVersions = new Map();
  const activeRequests = new Map();
  const channels = Object.freeze({
    keyInsights: "keyInsights",
    timeStampsSummary: "timeStampsSummary",
    topComments: "topComments",
    transcripts: "transcripts",
  });

  function createContext(channel, requestKey = root.location.href) {
    const activeContext = activeRequests.get(channel);
    if (
      activeContext &&
      !activeContext.controller.signal.aborted &&
      activeContext.generation === generation &&
      activeContext.requestKey === requestKey
    ) {
      root.UnTrapContentDiagnostics?.count(
        "videoSummaryRuntime",
        "requestsCoalesced",
      );
      return null;
    }

    abortChannels([channel]);
    const channelVersion = (channelVersions.get(channel) ?? 0) + 1;
    channelVersions.set(channel, channelVersion);
    const controller = new AbortController();
    const context = {
      channel,
      channelVersion,
      controller,
      generation,
      href: root.location.href,
      requestKey,
    };
    activeRequests.set(channel, context);
    root.UnTrapContentDiagnostics?.count(
      "videoSummaryRuntime",
      "requestsStarted",
    );
    return context;
  }

  function isCurrent(context, requestKey = root.location.href) {
    if (!context) return false;
    const current =
      context.generation === generation &&
      context.requestKey === requestKey &&
      channelVersions.get(context.channel) === context.channelVersion;

    if (!current && !context.staleReported) {
      context.staleReported = true;
      root.UnTrapContentDiagnostics?.count(
        "videoSummaryRuntime",
        "staleResponses",
      );
    }
    return current;
  }

  function complete(context) {
    if (activeRequests.get(context?.channel) === context) {
      activeRequests.delete(context.channel);
    }
  }

  function isActive(channel) {
    return activeRequests.has(channel);
  }

  function abortChannels(channels) {
    for (const channel of [...channels]) {
      const context = activeRequests.get(channel);
      if (!context) continue;
      context.controller.abort();
      activeRequests.delete(channel);
      channelVersions.set(channel, (channelVersions.get(channel) ?? 0) + 1);
      root.UnTrapContentDiagnostics?.count(
        "videoSummaryRuntime",
        "requestsAborted",
      );
    }
  }

  function invalidate() {
    abortChannels(activeRequests.keys());
    generation += 1;
    channelVersions.clear();
  }

  root.UnTrapContentRuntime.summaryRequestCoordinator = Object.freeze({
    abortChannels,
    channels,
    complete,
    createContext,
    isActive,
    isCurrent,
    invalidate,
  });
})(globalThis);
