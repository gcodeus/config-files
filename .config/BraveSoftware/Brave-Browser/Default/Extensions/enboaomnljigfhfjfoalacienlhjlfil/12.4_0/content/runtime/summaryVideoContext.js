/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function installSummaryVideoContext(root) {
  root.UnTrapContentRuntime ??= {};

  function videoId(rawUrl) {
    try {
      const url = new URL(rawUrl);
      return url.protocol === "https:" &&
        ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname) &&
        url.pathname === "/watch" ? url.searchParams.get("v") : null;
    } catch { return null; }
  }

  function durationSeconds(value) {
    const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/.exec(value ?? "");
    if (!match) return 0;
    const seconds = Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
    return Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  }

  root.UnTrapContentRuntime.readSummaryVideoContext = function (
    documentRef = document, locationRef = window.location,
  ) {
    const url = locationRef.href;
    const currentId = videoId(url);
    const canonical = documentRef.querySelector('link[rel="canonical"]')?.href;
    const openGraph = documentRef.querySelector('meta[property="og:url"]')?.content;
    const identities = [canonical, openGraph].filter(Boolean);
    const metadataMatches = currentId && identities.length > 0 &&
      identities.every(value => videoId(value) === currentId);
    const video = documentRef.querySelector(".html5-video-player video, video");
    let duration = 0;
    // During SPA navigation both the old player and old metadata may remain.
    // Do not associate either with the new URL while identity is inconsistent.
    if (currentId && (identities.length === 0 || metadataMatches)) {
      if (Number.isFinite(video?.duration) && video.duration > 0) {
        duration = Math.floor(video.duration);
      } else if (metadataMatches && video?.duration !== Infinity) {
        // iOS unloads the hidden media element (NaN/readyState=0) when app.html
        // becomes active. Page metadata survives and is bound to this video.
        duration = durationSeconds(documentRef.querySelector('meta[itemprop="duration"]')?.content);
      }
    }
    return {
      url,
      title: documentRef.querySelector(
        "#above-the-fold #title h1 yt-formatted-string, ytd-watch-metadata h1 yt-formatted-string, ytd-watch-metadata h1",
      )?.textContent?.trim() || documentRef.title.replace(/\s+-\s+YouTube$/, ""),
      duration,
    };
  };
})(globalThis);
