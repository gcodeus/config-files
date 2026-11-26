/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function installSummaryRequestIdentity(root) {
  root.UnTrapShared ??= {};
  if (root.UnTrapShared.summaryRequestIdentity) return;
  const languages = [
    ["en", "English"], ["ar", "العربية"], ["ca", "Català"],
    ["zh-CN", "简体中文"], ["zh-TW", "繁體中文"], ["hr", "Hrvatski"],
    ["cs", "Čeština"], ["da", "Dansk"], ["nl", "Nederlands"], ["fi", "Suomi"],
    ["fr", "Français"], ["de", "Deutsch"], ["el", "Ελληνικά"], ["he", "עִברִית"],
    ["hi", "हिंदी"], ["hu", "Magyar"], ["id", "Bahasa Indonesia"], ["it", "Italiano"],
    ["ja", "日本語"], ["ko", "한국어"], ["ms", "Melayu"], ["nb", "Norsk"],
    ["pl", "Polski"], ["pt", "Português"], ["ro", "Română"], ["ru", "Русский"],
    ["sk", "Slovenčina"], ["es", "Español"], ["sv", "Svenska"], ["th", "ไทย"],
    ["tr", "Türkçe"], ["uk", "Українська"], ["vi", "Tiếng Việt"],
  ].map(([id, name]) => Object.freeze({ id, name }));
  const languageLookup = new Map(languages.flatMap(({ id, name }) => [[id.toLowerCase(), name], [name.toLowerCase(), name]]));
  const operations = new Set(["insight", "timestamp", "comments", "translate"]);
  const fail = code => { const error = new Error(code); error.code = code; error.status = 400; throw error; };

  function videoId(value) {
    if (typeof value !== "string" || value.trim().length > 2048 ||
        !/^https?:\/\//i.test(value.trim()) || value.includes("\\") || /^https?:\/\/[^/?#]*@/i.test(value.trim())) return null;
    try {
      const url = new URL(value.trim());
      if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return null;
      const host = url.hostname.toLowerCase().replace(/\.+$/, "");
      const parts = url.pathname.split("/").filter(Boolean);
      let id = null;
      if (["youtu.be", "www.youtu.be"].includes(host) && parts.length === 1) id = parts[0];
      if (["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"].includes(host)) {
        if (url.pathname.replace(/\/+$/, "") === "/watch") {
          const ids = url.searchParams.getAll("v");
          if (ids.length === 1) id = ids[0];
        } else if (parts.length === 2 && ["embed", "live", "shorts"].includes(parts[0].toLowerCase())) id = parts[1];
      }
      if (["youtube-nocookie.com", "www.youtube-nocookie.com"].includes(host) && parts.length === 2 && parts[0].toLowerCase() === "embed") id = parts[1];
      return typeof id === "string" && /^[A-Za-z0-9_-]{11}$/.test(id.trim()) ? id.trim() : null;
    } catch { return null; }
  }

  function normalize(operation, input) {
    if (!operations.has(operation) || !input || typeof input !== "object" || Array.isArray(input)) fail("summary_invalid_request");
    const id = videoId(input.url);
    const rawLanguage = Object.hasOwn(input, "language") ? input.language : "English";
    if (!id || typeof rawLanguage !== "string" || rawLanguage.length > 64) fail("summary_invalid_request");
    const language = languageLookup.get(rawLanguage.trim().toLowerCase());
    if (!language) fail("summary_invalid_language");
    const body = { url: `https://www.youtube.com/watch?v=${id}`, language };
    const boolean = key => {
      const value = Object.hasOwn(input, key) ? input[key] : false;
      if (typeof value !== "boolean") fail("summary_invalid_request");
      return value;
    };
    if (operation === "timestamp") {
      if (!Number.isFinite(input.duration) || input.duration <= 0 || input.duration > 604800) fail("summary_invalid_duration");
      body.duration = input.duration;
    }
    if (operation === "translate") {
      const chunk = Object.hasOwn(input, "chunk_number") ? input.chunk_number : 0;
      if (!Number.isInteger(chunk) || chunk < 0 || chunk > 10000) fail("summary_invalid_chunk");
      body.chunk_number = chunk;
      body.is_initial = boolean("is_initial");
    }
    return Object.freeze(body);
  }

  root.UnTrapShared.summaryRequestIdentity = Object.freeze({ normalize, videoId, languages: Object.freeze(languages) });
})(globalThis);
