/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/**
 * Zero-build runtime for blocklist content filters.
 */
(function installContentFilterRuntime(root) {
  root.UnTrapContentRuntime ??= {};
  if (root.UnTrapContentRuntime.createContentFilterRuntime) return;

  const REGEX_MAX_PATTERN_LENGTH = 128;
  const REGEX_MAX_INPUT_LENGTH = 8192;

  function isUnescaped(value, index) {
    let slashCount = 0;
    for (let cursor = index - 1; cursor >= 0 && value[cursor] === "\\"; cursor--) {
      slashCount += 1;
    }
    return slashCount % 2 === 0;
  }

  function isSafeRegexPattern(pattern) {
    if (!pattern || pattern.length > REGEX_MAX_PATTERN_LENGTH) return false;
    if (/\\(?:[1-9]|k<)/.test(pattern) || /\(\?/.test(pattern)) return false;
    if (/(^|[^\\])\{/.test(pattern) || /\)[*+?]/.test(pattern)) return false;

    let escaped = false;
    let inCharacterClass = false;
    let quantifiers = 0;
    let unboundedQuantifiers = 0;
    for (const character of pattern) {
      if (escaped) {
        escaped = false;
        continue;
      }
      if (character === "\\") {
        escaped = true;
        continue;
      }
      if (character === "[") inCharacterClass = true;
      if (character === "]") inCharacterClass = false;
      if (!inCharacterClass && ["*", "+", "?"].includes(character)) {
        quantifiers += 1;
        if (character !== "?") unboundedQuantifiers += 1;
      }
    }
    return unboundedQuantifiers <= 1 && quantifiers <= 8;
  }

  function compileRule(value) {
    if (typeof value !== "string") return null;
    const raw = value.trim();
    if (!raw) return null;
    if (!raw.startsWith("/")) {
      return { kind: "literal", value: raw.toLocaleLowerCase() };
    }

    let delimiter = -1;
    for (let index = raw.length - 1; index > 0; index--) {
      if (raw[index] === "/" && isUnescaped(raw, index)) {
        delimiter = index;
        break;
      }
    }
    if (delimiter < 1) {
      return { kind: "literal", value: raw.toLocaleLowerCase() };
    }

    const pattern = raw.slice(1, delimiter);
    const flags = raw.slice(delimiter + 1);
    if (!/^[imsu]*$/.test(flags) || new Set(flags).size !== flags.length) {
      return null;
    }
    if (!isSafeRegexPattern(pattern)) return null;
    try {
      return { kind: "regex", value: new RegExp(pattern, flags) };
    } catch (_error) {
      return null;
    }
  }

  const normalizeName = (value) => value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();

  function channelIdentity(value) {
    try {
      const url = new URL(value, "https://www.youtube.com");
      if (!["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname) ||
          !["http:", "https:"].includes(url.protocol)) return null;
      const parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
      if (parts[0]?.startsWith("@") && parts[0].length > 1) {
        return { kind: "handle", value: normalizeName(parts[0].slice(1)) };
      }
      if (parts[0] === "channel" && parts[1]) return { kind: "id", value: parts[1] };
      return null;
    } catch (_error) { return null; }
  }

  function compileChannelRule(value) {
    if (typeof value !== "string") return null;
    const raw = value.trim();
    const rule = compileRule(value);
    // Preserve explicit /pattern/flags when it resembles a relative channel URL.
    if (rule?.kind === "regex") return rule;
    if (/^(?:https?:\/\/|\/\/|\/(?:@|channel\/))/i.test(raw)) {
      return channelIdentity(raw);
    }
    if (!rule) return null;
    if (raw.startsWith("@")) return { kind: "handle", value: normalizeName(raw.slice(1)) };
    if (/^UC[A-Za-z0-9_-]+$/.test(raw)) return { kind: "id", value: raw };
    // Older popup versions saved handles without @. Match those exactly too.
    return { kind: "name", value: normalizeName(raw) };
  }

  const AUTHOR_SELECTORS = {
    card: [
      "ytd-channel-name a[href]", ".ytd-channel-name[title]", "#channel-thumbnail[href]",
      "yt-content-metadata-view-model a[href]", "yt-lockup-metadata-view-model a[href]",
      ".ytm-badge-and-byline-item-byline", ".compact-media-item-byline",
      "yt-lockup-metadata-view-model .ytContentMetadataViewModelMetadataRow > span:first-child",
      "ytd-channel-renderer #main-link", "ytm-compact-channel-renderer a[href]",
      ".reel-player-header-channel a[href]", "#channel-name a[href]",
    ],
    comment: ["#author-text", ".comment-header .comment-title", ".comment-header .comment-title a[href]"],
    post: ["#author-text", ".post-author", ".post-author a[href]", "#author a[href]"],
  };

  function channelValues(element, category) {
    let nodes = [...element.querySelectorAll((AUTHOR_SELECTORS[category] ?? []).join(", "))];
    // A thread may contain replies or embedded posts with different authors.
    // Only its primary author owns the enclosing comment/post filter decision.
    if (category === "comment" || category === "post") nodes = nodes.slice(0, 1);
    const values = [];
    for (const node of nodes) {
      const nodeHref = node.getAttribute("href");
      if (nodeHref && !channelIdentity(nodeHref)) continue;
      const name = node.getAttribute("title") || node.textContent || "";
      if (name.trim()) values.push({ kind: "name", value: normalizeName(name), raw: name });
      const links = [node, ...(node.querySelectorAll?.("a[href]") ?? [])];
      for (const link of links) {
        const href = link.getAttribute("href");
        const identity = href ? channelIdentity(href) : null;
        if (identity) values.push({ ...identity, raw: identity.kind === "handle" ? `@${identity.value}` : identity.value });
      }
    }
    return values;
  }

  function channelMatches(element, category, channelRules) {
    if (!channelRules.length) return false;
    const values = channelValues(element, category);
    return channelRules.some(rule => values.some(candidate => {
      if (rule.kind === "regex") return rule.value.test(candidate.raw.slice(0, REGEX_MAX_INPUT_LENGTH));
      if (rule.kind === "name") return candidate.kind !== "id" && rule.value === candidate.value;
      return rule.kind === candidate.kind && rule.value === candidate.value;
    }));
  }

  const VIDEO_TITLE_SELECTOR = [
    "#video-title", "#video-title-link", "yt-lockup-metadata-view-model h3",
    ".media-item-headline", ".compact-media-item-headline", ".reel-item-headline",
    ".shortsLockupViewModelHostMetadataTitle", "yt-shorts-video-title-view-model",
  ].join(", ");

  function videoValues(element) {
    // A renderer also contains channel names, badges, menus and notification
    // messages. None of those are video titles. Missing titles stay unknown.
    const values = [];
    for (const title of element.querySelectorAll(VIDEO_TITLE_SELECTOR)) {
      values.push(title.textContent ?? "", title.getAttribute("title") ?? "");
    }
    for (const link of element.querySelectorAll("a[href]")) {
      try {
        const url = new URL(link.getAttribute("href"), "https://www.youtube.com");
        if (!["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname) ||
            !["http:", "https:"].includes(url.protocol)) continue;
        const id = url.pathname === "/watch" ? url.searchParams.get("v")
          : url.pathname.match(/^\/shorts\/([A-Za-z0-9_-]+)\/?$/)?.[1];
        if (!id || !/^[A-Za-z0-9_-]+$/.test(id)) continue;
        const path = url.pathname === "/watch" ? `/watch?v=${id}` : `/shorts/${id}`;
        // Keep persisted video-ID and URL rules without searching tracking or
        // notification query parameters and accessibility descriptions.
        values.push(id, path, `${url.origin}${path}`);
      } catch (_error) { /* A malformed link supplies no video identity. */ }
    }
    return values;
  }

  root.UnTrapContentRuntime.createContentFilterRuntime = function ({
    featureId,
    classifyElement,
  }) {
    const diagnostics = root.UnTrapContentDiagnostics;
    const scope = root.UnTrapContentRuntime.createLifecycleScope({
      featureId,
      diagnostics,
    });
    let filterObserver = null;
    let systemBucket = {};
    let notSyncingBucket = {};
    const knownBuckets = new Set();
    let configurationRead = null;
    let rules = { card: [], comment: [], post: [], channel: [] };
    let configurationSignature = "";
    let enabled = false;
    let fullScanRequested = false;
    const pendingElements = new Set();
    const contentSelector = contentTags.join(", ");

    diagnostics?.start(featureId);

    function restoreElement(element) {
      if (!element.hasAttribute("data-untrap-filter-hidden")) return;
      const previousDisplay = element.getAttribute(
        "data-untrap-filter-previous-display",
      );
      if (previousDisplay) element.style.setProperty("display", previousDisplay);
      else element.style.removeProperty("display");
      element.removeAttribute("data-untrap-filter-hidden");
      element.removeAttribute("data-untrap-filter-previous-display");
    }

    function restoreFilteredElements() {
      for (const element of document.querySelectorAll("[data-untrap-filter-hidden]")) {
        restoreElement(element);
      }
      for (const element of document.querySelectorAll("[filterChecked]")) {
        element.removeAttribute("filterChecked");
      }
    }

    function hideElement(element) {
      if (!element?.style || !element?.setAttribute) return;
      if (!element.hasAttribute("data-untrap-filter-hidden")) {
        element.setAttribute(
          "data-untrap-filter-previous-display",
          element.style.getPropertyValue("display"),
        );
      }
      element.style.setProperty("display", "none");
      element.setAttribute("data-untrap-filter-hidden", "");
      element.setAttribute("filterChecked", "");
    }

    function hideWhenMatched(element, elementRules, category) {
      if (elementRules.length === 0) return;
      const searchableValues = category === "card" ? videoValues(element) : [
        element.textContent ?? "",
        ...element.querySelectorAll("a[href], [aria-label]"),
      ].map((candidate) => {
        if (typeof candidate === "string") return candidate;
        return `${candidate.getAttribute("href") ?? ""} ${
          candidate.getAttribute("aria-label") ?? ""
        }`;
      });
      for (const rule of elementRules) {
        const matched = searchableValues.some((value) =>
          rule.kind === "literal"
            ? value.toLocaleLowerCase().includes(rule.value)
            : rule.value.test(value.slice(0, REGEX_MAX_INPUT_LENGTH)),
        );
        if (matched) {
          hideElement(element);
          return;
        }
      }
    }

    function evaluateElement(element) {
      // Feed renderers can be emptied and reused before their new links arrive.
      // Release our old decision even when the replacement is not yet classifiable.
      restoreElement(element);
      const category = classifyElement(element);
      if (!category) return;
      if (channelMatches(element, category, rules.channel)) hideElement(element);
      else hideWhenMatched(element, rules[category] ?? [], category);
      element.setAttribute("filterChecked", "");
    }

    function runFilter() {
      if (!enabled || scope.isDisposed) return;
      diagnostics?.count(featureId, "actualChecks");
      const elements = fullScanRequested
        ? [...document.querySelectorAll(contentSelector)]
        : [...pendingElements];
      fullScanRequested = false;
      pendingElements.clear();
      const execute = () => elements.forEach(evaluateElement);
      if (diagnostics) diagnostics.measureExecution(featureId, execute);
      else execute();
    }

    function queueNode(node) {
      const element = node?.nodeType === 1 ? node : node?.parentElement;
      if (!element) return;
      const container = element.matches?.(contentSelector)
        ? element
        : element.closest?.(contentSelector);
      if (container) pendingElements.add(container);
    }

    function queueSummaries(summaries) {
      for (const summary of summaries) {
        for (const key of ["added", "reparented", "valueChanged", "characterDataChanged"]) {
          for (const node of summary?.[key] ?? []) queueNode(node);
        }
        for (const node of summary?.removed ?? []) {
          try {
            queueNode(summary.getOldParentNode?.(node));
          } catch (_error) {
            // The removed node may have left the observed tree entirely.
          }
        }
        for (const [attribute, nodes] of Object.entries(summary?.attributeChanged ?? {})) {
          for (const node of nodes) {
            // Renderer layout can be reset after navigation events. Only
            // recover our own lost hiding; our display:none writes and style
            // changes on allowed cards must not create reconciliation loops.
            if (attribute === "style" &&
                (!node.hasAttribute?.("data-untrap-filter-hidden") ||
                  node.style?.getPropertyValue("display") === "none")) continue;
            queueNode(node);
          }
        }
      }
    }

    function scheduleFilter(summaries = []) {
      if (!enabled || document.visibilityState === "hidden") return;
      if (summaries.length > 0) queueSummaries(summaries);
      else fullScanRequested = true;
      if (!fullScanRequested && pendingElements.size === 0) return;
      const schedule = () => {
        diagnostics?.count(featureId, "scheduledChecks");
        if (!scope.animationFrame("filter", runFilter)) {
          diagnostics?.count(featureId, "scheduledChecks", -1);
          diagnostics?.count(featureId, "coalescedCallbacks");
        }
      };
      if (diagnostics && summaries.length > 0) {
        diagnostics.measureMutations(featureId, summaries.length, schedule);
      } else {
        schedule();
      }
    }

    function startObserver() {
      if (filterObserver || document.visibilityState === "hidden") return;
      filterObserver = new MutationSummary({
        callback: scheduleFilter,
        queries: [
          ...contentTags.map((tag) => ({ element: tag, elementAttributes: "style" })),
          { characterData: true },
          { attribute: "href" },
          { attribute: "aria-label" },
          { attribute: "title" },
        ],
      });
      diagnostics?.observer(featureId, "content-summary", true);
    }

    function stopObserver() {
      if (!filterObserver) return;
      filterObserver.disconnect();
      filterObserver = null;
      diagnostics?.observer(featureId, "content-summary", false);
    }

    function applyConfiguration() {
      if (scope.isDisposed || knownBuckets.size < 2) return;
      const youtubeState = systemBucket[getConst.youtubePageState] ?? {};
      const wasEnabled = enabled;
      const list = (key) => {
        const value = youtubeState[key];
        return Array.isArray(value)
          ? value.filter((item) => typeof item === "string")
          : [];
      };
      const channels = list(getConst.filterChannelsRulesData);
      const videos = list(getConst.filterVideosRulesData);
      const comments = list(getConst.filterCommentsRulesData);
      const posts = list(getConst.filterPostsRulesData);
      const nextEnabled =
        (notSyncingBucket[getConstNotSyncing.extensionIsEnabledData] ?? true) &&
        (youtubeState[getConst.filterIsEnabledData] ?? false);
      const nextRules = {
        card: videos,
        comment: comments,
        post: posts,
        channel: channels,
      };
      const nextSignature = JSON.stringify(nextRules);
      const rulesChanged = nextSignature !== configurationSignature;
      configurationSignature = nextSignature;
      rules = Object.fromEntries(
        Object.entries(nextRules).map(([category, values]) => [
          category,
          values.map(category === "channel" ? compileChannelRule : compileRule).filter(Boolean),
        ]),
      );

      if (!nextEnabled) {
        enabled = false;
        stopObserver();
        pendingElements.clear();
        fullScanRequested = false;
        restoreFilteredElements();
        return;
      }

      enabled = true;
      startObserver();
      if (rulesChanged || !wasEnabled) scheduleFilter();
    }

    function handleStorageChange(changes, areaName) {
      if (scope.isDisposed || (areaName && areaName !== "local")) return;
      if (changes[getConst.system]) {
        knownBuckets.add(getConst.system);
        systemBucket = changes[getConst.system].newValue ?? {};
      }
      if (changes[getConstNotSyncing.notSyncingState]) {
        knownBuckets.add(getConstNotSyncing.notSyncingState);
        notSyncingBucket =
          changes[getConstNotSyncing.notSyncingState].newValue ?? {};
      }
      if (
        changes[getConst.system] ||
        changes[getConstNotSyncing.notSyncingState]
      ) {
        applyConfiguration();
      }
    }

    function readConfiguration() {
      if (scope.isDisposed || knownBuckets.size === 2) return;
      if (configurationRead) return configurationRead;
      diagnostics?.count(featureId, "storageReads");
      configurationRead = Promise.resolve().then(() => storageService.get([
        getConst.system,
        getConstNotSyncing.notSyncingState,
      ])).then((result) => {
        if (scope.isDisposed) return;
        // Events are subscribed before reading. They carry newer bucket values
        // and must win over a pending startup snapshot, independently per bucket.
        if (!knownBuckets.has(getConst.system)) {
          systemBucket = result[getConst.system] ?? {};
          knownBuckets.add(getConst.system);
        }
        if (!knownBuckets.has(getConstNotSyncing.notSyncingState)) {
          notSyncingBucket = result[getConstNotSyncing.notSyncingState] ?? {};
          knownBuckets.add(getConstNotSyncing.notSyncingState);
        }
        applyConfiguration();
      }).catch(() => {
        // Keep unknown buckets unknown. A later resume can retry, and complete
        // local storage events can still recover without hiding on defaults.
        diagnostics?.count(featureId, "storageReadErrors");
      }).finally(() => { configurationRead = null; });
      return configurationRead;
    }

    function initialize() {
      // A SPA navigation may retain identical card content while YouTube
      // resets its inline layout. Text/link mutation summaries cannot observe
      // that transition, so reconcile once when the route data is ready.
      for (const event of ["yt-navigate-finish", "yt-page-data-updated"]) {
        scope.listen(event, document, event, () => scheduleFilter());
      }
      scope.subscribe(
        "storage-change",
        browser.storage.onChanged,
        handleStorageChange,
      );
      scope.visibility("filter-dom", {
        pause() {
          scope.cancel("animationFrame", "filter");
          stopObserver();
        },
        resume() {
          void readConfiguration();
          if (!enabled) return;
          startObserver();
          scheduleFilter();
        },
      });
      scope.onDocumentExit("page-exit", () => {
        stopObserver();
        scope.dispose();
        diagnostics?.stop(featureId);
      });
      void readConfiguration();
    }

    initialize();
    return { scheduleFilter, hideElement, restoreElement };
  };
})(globalThis);
