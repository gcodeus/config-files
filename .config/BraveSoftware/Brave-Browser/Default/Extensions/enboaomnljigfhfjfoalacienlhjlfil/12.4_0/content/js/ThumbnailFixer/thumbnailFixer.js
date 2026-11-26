/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

let thumbType = "hqdefault";
let thumbnailFixerController = null;
const replacedThumbnailSources = new WeakMap();

function normalizeThumbnailType(value) {
  // Mobile catalogs also use "default" for the unmodified YouTube thumbnail.
  return typeof value === "string" && value !== "default" ? value : "hqdefault";
}

function replaceThumb(img, replacementType) {
  const source = img?.src;
  if (typeof source !== "string" || !source) return false;

  replacementType = normalizeThumbnailType(replacementType);
  const previous = replacedThumbnailSources.get(img);
  // hqdefault is the setting's Default sentinel, not a requested image size.
  // Restore only our own replacement, preserving newer YouTube/lazy-load URLs.
  if (replacementType === "hqdefault") {
    if (!previous) return false;
    const shouldRestore = source === previous.replacement;
    if (shouldRestore) img.src = previous.original;
    replacedThumbnailSources.delete(img);
    img.classList?.remove("thumbReplaced");
    if (img.dataset) delete img.dataset.untrapThumbnailType;
    return shouldRestore;
  }

  const thumbnailPattern =
    /https:\/\/i\.ytimg\.com\/(vi|vi_webp)\/.*\/(hq1|hq2|hq3|hqdefault|mqdefault|sddefault|hq720|default|oardefault)(_custom_[0-9]+)?\.(jpg|webp)(\?.*)?/i;
  if (!thumbnailPattern.test(source)) return false;

  if (
    previous?.replacement === source &&
    previous.type === replacementType
  ) return false;

  const imgExtensionMatch = source.match(/\.(jpg|webp)/i);
  const imgExtension = imgExtensionMatch ? imgExtensionMatch[1] : "jpg";
  let nextSource = source.replace(
    /(hq1|hq2|hq3|hqdefault|mqdefault|sddefault|hq720|default|oardefault)(_custom_[0-9]+)?\.(jpg|webp)/i,
    `${replacementType}.${imgExtension}`,
  );
  if (!nextSource.includes("cachestring")) {
    nextSource = `${nextSource.split("?")[0]}?cachestring`;
  }
  if (nextSource === source) return false;

  replacedThumbnailSources.set(img, {
    original: previous?.replacement === source ? previous.original : source,
    replacement: nextSource,
    type: replacementType,
  });
  img.classList?.add("thumbReplaced");
  if (img.dataset) img.dataset.untrapThumbnailType = replacementType;
  img.src = nextSource;
  return true;
}

function startThumbnailReplacing(attribute) {
  thumbType = normalizeThumbnailType(attribute);
  thumbnailFixerController?.applyType(thumbType);
}

function triggerThumbnailUpdate(replacementType = thumbType) {
  thumbnailFixerController?.scanDocument(replacementType);
}

(function installThumbnailFixer() {
  const diagnostics = globalThis.UnTrapContentDiagnostics;
  const createScope = globalThis.UnTrapContentRuntime.createLifecycleScope;
  const controllerScope = createScope({
    featureId: "thumbnailFixerController",
    diagnostics,
  });
  const thumbnailSelector =
    "#thumbnail img, yt-thumbnail-view-model img, img.video-thumbnail-img";
  const pendingImages = new Set();
  let featureScope = null;
  let disposed = false;
  let stateRevision = 0;

  diagnostics?.start("thumbnailFixer");

  function enqueueImage(image) {
    if (image?.tagName === "IMG") pendingImages.add(image);
  }

  function enqueueNode(node) {
    if (!node || node.nodeType !== Node.ELEMENT_NODE) return;
    if (node.matches?.(thumbnailSelector)) enqueueImage(node);
    for (const image of node.querySelectorAll?.(thumbnailSelector) ?? []) {
      enqueueImage(image);
    }
  }

  function flushPendingImages() {
    diagnostics?.count("thumbnailFixer", "actualChecks");
    for (const image of pendingImages) replaceThumb(image, thumbType);
    pendingImages.clear();
  }

  function scheduleFlush() {
    if (!featureScope || thumbType === "hqdefault") return;
    diagnostics?.count("thumbnailFixer", "scheduledChecks");
    const scheduled = featureScope.animationFrame(
      "thumbnail-flush",
      flushPendingImages,
    );
    if (!scheduled) {
      diagnostics?.count("thumbnailFixer", "scheduledChecks", -1);
      diagnostics?.count("thumbnailFixer", "coalescedCallbacks");
    }
  }

  const thumbnailObserver = new MutationObserver((mutations) => {
    const collectChanges = () => {
      for (const mutation of mutations) {
        if (mutation.type === "attributes") {
          enqueueImage(mutation.target);
          continue;
        }
        for (const node of mutation.addedNodes ?? []) enqueueNode(node);
      }
      scheduleFlush();
    };

    if (diagnostics) {
      diagnostics.measureMutations(
        "thumbnailFixer",
        mutations.length,
        collectChanges,
      );
    } else {
      collectChanges();
    }
  });

  function scanDocument(replacementType = thumbType) {
    for (const image of document.querySelectorAll(thumbnailSelector)) {
      replaceThumb(image, replacementType);
    }
  }

  function startWhenReady() {
    if (!featureScope || thumbType === "hqdefault") return;
    if (!document.body) {
      featureScope.animationFrame("body-wait", startWhenReady);
      return;
    }

    featureScope.observe(
      "thumbnails",
      thumbnailObserver,
      document.body,
      {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["src"],
      },
    );
    featureScope.listen("image-loaded", document, "image-loaded", (event) => {
      enqueueImage(event.target);
      scheduleFlush();
    });
    for (const image of document.querySelectorAll(thumbnailSelector)) {
      enqueueImage(image);
    }
    scheduleFlush();
  }

  function stopFeatureScope() {
    featureScope?.dispose();
    featureScope = null;
    pendingImages.clear();
  }

  function applyType(nextType) {
    if (disposed) return;
    thumbType = normalizeThumbnailType(nextType);
    stateRevision += 1;

    if (thumbType === "hqdefault") {
      stopFeatureScope();
      scanDocument("hqdefault");
      return;
    }

    if (!featureScope) {
      featureScope = createScope({ featureId: "thumbnailFixer", diagnostics });
    }
    startWhenReady();
    for (const image of document.querySelectorAll(thumbnailSelector)) {
      enqueueImage(image);
    }
    scheduleFlush();
  }

  thumbnailFixerController = { applyType, scanDocument };
  controllerScope.onDocumentExit("page-exit", () => {
    disposed = true;
    stateRevision += 1;
    stopFeatureScope();
    controllerScope.dispose();
    thumbnailFixerController = null;
    diagnostics?.stop("thumbnailFixer");
  });

  async function initialize() {
    const revisionBeforeRead = stateRevision;
    diagnostics?.count("thumbnailFixer", "storageReads");
    const result = await storageService.get(
      getConstNotSyncing.notSyncingState,
    );
    await runtimeSnapshotService.ready;
    if (disposed || stateRevision !== revisionBeforeRead) return;

    const notSyncingState = result[getConstNotSyncing.notSyncingState] ?? {};
    const { flags = {} } = runtimeSnapshotService.getCurrent() ?? {};
    const extensionIsEnabled =
      notSyncingState[getConstNotSyncing.extensionIsEnabledData] ?? true;
    const replacementType =
      flags["untrap_video_card_replace_thumbnail"] ?? "hqdefault";

    applyType(extensionIsEnabled ? replacementType : "hqdefault");
  }

  void initialize();
})();
