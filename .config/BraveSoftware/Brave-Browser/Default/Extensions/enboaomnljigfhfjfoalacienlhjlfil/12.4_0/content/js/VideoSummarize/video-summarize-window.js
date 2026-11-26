/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

const videoSummaryThemeService = (function () {
  const defaultThemeMode = "auto";
  const systemDarkThemeQuery = window.matchMedia(
    "(prefers-color-scheme: dark)",
  );

  let currentThemeMode = defaultThemeMode;
  const usesModernMediaListener =
    typeof systemDarkThemeQuery.addEventListener === "function";

  function normalizeThemeMode(value) {
    return value === "light" || value === "dark" ? value : defaultThemeMode;
  }

  function resolveTheme() {
    if (currentThemeMode !== defaultThemeMode) return currentThemeMode;
    return systemDarkThemeQuery.matches ? "dark" : "light";
  }

  function applyTheme(container) {
    if (!container) return resolveTheme();

    const resolvedTheme = resolveTheme();
    container.dataset.themeMode = currentThemeMode;
    container.dataset.theme = resolvedTheme;
    return resolvedTheme;
  }

  function setThemeMode(value, container) {
    currentThemeMode = normalizeThemeMode(value);
    return applyTheme(
      container ?? document.getElementById("videoSummarizeWindowContainer"),
    );
  }

  function handleSystemThemeChange() {
    if (currentThemeMode === defaultThemeMode) {
      applyTheme(document.getElementById("videoSummarizeWindowContainer"));
    }
  }

  if (usesModernMediaListener) {
    systemDarkThemeQuery.addEventListener("change", handleSystemThemeChange);
  } else {
    systemDarkThemeQuery.addListener(handleSystemThemeChange);
  }

  return {
    setThemeMode,
    dispose() {
      if (usesModernMediaListener) {
        systemDarkThemeQuery.removeEventListener(
          "change",
          handleSystemThemeChange,
        );
      } else {
        systemDarkThemeQuery.removeListener(handleSystemThemeChange);
      }
    },
  };
})();

summaryStorageSubscriptions.addCleanup(videoSummaryThemeService.dispose);

let summaryVisibilityRevision = 0;
let summaryWindowDismissed = false;
let mountedSummaryWindow = null;
let summaryReadingView = null;

function reconcileSummarySingleton() {
  if (!mountedSummaryWindow?.isConnected) {
    summaryReadingView?.destroy();
    summaryReadingView = null;
    mountedSummaryWindow = null;
  }
  // A cloned YouTube subtree copies our IDs but not event listeners. Keep the
  // owned live element, or rebuild when only orphaned markup remains.
  for (const candidate of document.querySelectorAll("#videoSummarizeWindowContainer")) {
    if (candidate !== mountedSummaryWindow) candidate.remove();
  }
  return mountedSummaryWindow;
}

function showVideoSummarizeWindow(contentToRender, callback) {
  const presentationGeneration = summaryPresentationGeneration;
  return storageService
    .get([getConst.system, getConstNotSyncing.notSyncingState])
    .then((result) => {
      if (presentationGeneration !== summaryPresentationGeneration ||
          reconcileSummarySingleton()) return;
      const systemState = result[getConst.system] ?? {};
      const notSyncingState = result[getConstNotSyncing.notSyncingState] ?? {};
      globalThis.UnTrapUiCopy.setLocale(
        notSyncingState[getConstNotSyncing.extensionLanguage] ?? "auto",
      );
      const summarizeWindowState =
        systemState[getConst.summarizeWindowState] ?? {};
      const themeMode =
        notSyncingState[getConstNotSyncing.extensionThemeData] ?? "auto";

      const { flags = {} } = runtimeSnapshotService.getCurrent() ?? {};

      const pageContentCenter =
        flags["untrap_video_page_center_content"] ?? false;
      const hideRelatedVideos =
        flags["untrap_video_page_hide_related_videos"] ?? false;
      const isShowSummarizeWindow =
        summarizeWindowState[getConst.isShowSummarizeWindow] ?? false;

      const currentHref = window.location.href;
      const isDesktopPage = isDesktop(currentHref);
      const videoSummarizeMountPoint = isDesktopPage
        ? document.querySelector(
            `ytd-watch-flexy div#columns ${
              pageContentCenter && hideRelatedVideos
                ? "div#primary div#below ytd-watch-metadata"
                : "div#secondary"
            }`,
          )
        : document.body;

      const videoSummarizeWindowInnerContainer = document.createElement("div");

      videoSummarizeWindowInnerContainer.id = "videoSummarizeWindowContainer";
      videoSummarizeWindowInnerContainer.dataset.utSurface = "summary";
      videoSummarizeWindowInnerContainer.dataset.state = "closed";
      if (!isDesktopPage) {
        videoSummarizeWindowInnerContainer.setAttribute("role", "dialog");
        videoSummarizeWindowInnerContainer.setAttribute("aria-modal", "true");
        videoSummarizeWindowInnerContainer.setAttribute(
          "aria-label",
          globalThis.UnTrapUiCopy.get("summary.videoSummary"),
        );
        videoSummarizeWindowInnerContainer.setAttribute("aria-hidden", "true");
        videoSummarizeWindowInnerContainer.addEventListener(
          "click",
          (event) => {
            if (event.target === videoSummarizeWindowInnerContainer) {
              dismissVideoSummarizeWindow();
            }
          },
        );
      }
      videoSummaryThemeService.setThemeMode(
        themeMode,
        videoSummarizeWindowInnerContainer,
      );

      videoSummarizeWindowInnerContainer.innerHTML = `<div id="videoSummarizeContainer">${contentToRender}</div>`;

      if (videoSummarizeMountPoint) {
        summaryDiagnostics?.count("videoSummaryRuntime", "renders");
        if (isDesktopPage) {
          videoSummarizeMountPoint.prepend(
            videoSummarizeWindowInnerContainer,
          );
        } else {
          videoSummarizeMountPoint.append(videoSummarizeWindowInnerContainer);
        }
        mountedSummaryWindow = videoSummarizeWindowInnerContainer;
        summaryReadingView?.destroy();
        summaryReadingView = globalThis.UnTrapSummaryReading?.mount(videoSummarizeWindowInnerContainer);

        if (
          videoSummarizeWindowInnerContainer.querySelector(
            ".tabs-content-container",
          )
        ) {
          videoSummarizeWindowInnerContainer.removeAttribute(
            SUMMARY_AUTH_PRESENTATION_ATTRIBUTE,
          );
          globalThis.UnTrapHeaderNavigationTooltips?.mount(
            videoSummarizeWindowContainer,
          );
          featuresSettingsHandler();
          tabsSwitchClickHandler();
          copySummarizeClick();
          setupSettingsMenuHandler();
          setupNativeSummarySelect(functionConfig.translateLanguageConfig);
          closeModalHandler();
        } else {
          videoSummarizeWindowInnerContainer.setAttribute(
            SUMMARY_AUTH_PRESENTATION_ATTRIBUTE,
            "required",
          );
          globalThis.UnTrapContentRuntime.summaryAuthController.mount({
            container: videoSummarizeWindowInnerContainer,
            authService:
              globalThis.UnTrapContentRuntime.summaryAuthService,
            isSafari: isBrowserSafari(),
            onAuthenticated: resumeVideoSummarizeAfterAuthentication,
          });
          closeModalHandler();
        }

        videoSummarizeDisplayHandle(isShowSummarizeWindow, { restoring: true });
      } else {
        summaryDiagnostics?.count("videoSummaryRuntime", "renderRejected");
      }

      if (callback && typeof callback === "function") {
        callback();
      }
    });
}

function resumeVideoSummarizeAfterAuthentication() {
  const existing = reconcileSummarySingleton();
  if (!existing) return;

  globalThis.UnTrapContentRuntime.summaryAuthController.dispose();
  summaryReadingView?.destroy();
  existing.remove();
  return showVideoSummarizeWindow(getVideoSummarizeContent(), () => {
    getVideoSummarizeContainer();
  });
}

function featuresSettingsHandler() {
  const presentationGeneration = summaryPresentationGeneration;
  storageService
    .get([getConst.system, getConst.optionsState])
    .then((result) => {
      if (presentationGeneration !== summaryPresentationGeneration) return;
      const systemState = result[getConst.system] ?? {};
      const optionsState = result[getConst.optionsState] ?? {};
      const summarizeWindowState =
        systemState[getConst.summarizeWindowState] ?? {};

      const videoSummarizeWindowContainer = document.getElementById(
        "videoSummarizeWindowContainer",
      );
      if (!videoSummarizeWindowContainer) return;

      const inputs = settingsConfig.map((config) => {
        const input = videoSummarizeWindowContainer.querySelector(
          `#${config.id}`,
        );
        input.addEventListener(
          "change",
          config.onChange || createDefaultChangeHandler(config.storageKey),
        );
        return { input, ...config };
      });

      const addSummaryButtonInput =
        videoSummarizeWindowContainer.querySelector(
          `#${getConst.addSummarizeButtonState}`,
        );
      if (addSummaryButtonInput) {
        addSummaryButtonInput.checked = Boolean(
          optionsState[getConst.addSummarizeButtonState] ?? false,
        );
        addSummaryButtonInput.addEventListener("change", async function () {
          const nextValue = this.checked;
          this.disabled = true;
          try {
            await storageMutations.setOptionValue({
              id: getConst.addSummarizeButtonState,
              newValue: nextValue,
            });
            const readiness = await browser.runtime.sendMessage({
              action: "rebuildRuntimeSnapshot",
            });
            if (readiness?.ready === false) {
              throw new Error(
                readiness.error ?? "summary_button_runtime_update_failed",
              );
            }
            window.postMessage(
              {
                action: "addSummarizeButton",
                isAddSummarizeButton: nextValue,
              },
              window.location.origin,
            );
          } catch (error) {
            this.checked = !nextValue;
            console.error("Unable to update Summary button setting", error);
          } finally {
            this.disabled = false;
          }
        });
      }

      loadSettings();

      function loadSettings() {
        settingsConfig.forEach(({ id, storageKey, defaultValue }) => {
          const value = summarizeWindowState[storageKey] ?? defaultValue;
          updateSummarizeSetting(id, storageKey, value);
        });
      }

      function updateSummarizeSetting(id, storageKey, value) {
        const input = inputs.find((input) => input.id === id);
        if (input) {
          input.input.checked = value;
          if (storageKey === getConst.isGenerateAutomatically) {
            videoSummarizeWindowContainer.dataset.generateAutomatically =
              String(Boolean(value));
          }
          storageMutations.patchSummarizeWindowState({ [storageKey]: value });
        }
      }

      function createDefaultChangeHandler(storageKey) {
        return function () {
          if (storageKey === getConst.isGenerateAutomatically) {
            videoSummarizeWindowContainer.dataset.generateAutomatically =
              String(this.checked);
          }
          storageMutations.patchSummarizeWindowState(
            { [storageKey]: this.checked },
            { sync: true },
          );
        };
      }
    });
}

function tabItemOnClick(item) {
  closeSummarySettingsForTab(item);

  const parent = item.parentElement;
  const siblings = Array.from(parent.children);

  siblings.forEach((sibling) => sibling.setAttribute("aria-selected", "false"));
  siblings.forEach((sibling) => (sibling.tabIndex = -1));

  item.setAttribute("aria-selected", "true");
  item.tabIndex = 0;

  storageMutations.setSummarizePickedTab(item.id);
}

function tabsSwitchClickHandler() {
  const presentationGeneration = summaryPresentationGeneration;
  storageService.get(getConst.system).then((result) => {
    if (presentationGeneration !== summaryPresentationGeneration) return;
    const systemState = result[getConst.system] ?? {};
    const summarizeWindowState =
      systemState[getConst.summarizeWindowState] ?? {};

    const videoSummarizeWindowContainer = document.getElementById(
      "videoSummarizeWindowContainer",
    );

    if (videoSummarizeWindowContainer) {
      const tabsElements =
        videoSummarizeWindowContainer.querySelectorAll(".tabs-element");

      const currentTab =
        summarizeWindowState[getConst.pickedTab] ?? "keyInsights";

      tabsElements.forEach((item) => {
        const isCurrent = item.id === currentTab;
        item.setAttribute("aria-selected", String(isCurrent));
        item.tabIndex = isCurrent ? 0 : -1;

        item.onclick = function () {
          tabItemOnClick(item);
        };
      });
    }
  });
}

function closeModalHandler() {
  const videoSummarizeWindowContainer = document.getElementById(
    "videoSummarizeWindowContainer",
  );

  if (videoSummarizeWindowContainer) {
    const closeContainer =
      videoSummarizeWindowContainer.querySelector(".close-container");

    if (closeContainer) closeContainer.onclick = dismissVideoSummarizeWindow;
    videoSummarizeWindowContainer.onkeydown = function (event) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      dismissVideoSummarizeWindow();
    };
  }
}

function dismissVideoSummarizeWindow() {
  videoSummarizeDisplayHandle(false);
  // Dismissal is local immediately, even when the background is waking or the
  // persistence request fails. A later explicit open can show the surface again.
  Promise.resolve().then(() => storageMutations.setSummarizeWindowVisibility(false))
    .catch(() => console.error("Unable to persist Summary dismissal"));
}

async function writeSummaryToClipboard(
  { plainText, htmlText },
  {
    navigatorRef = globalThis.navigator,
    ClipboardItemConstructor = globalThis.ClipboardItem,
  } = {},
) {
  const clipboard = navigatorRef?.clipboard;

  if (
    typeof ClipboardItemConstructor === "function" &&
    typeof clipboard?.write === "function"
  ) {
    try {
      const clipboardItem = new ClipboardItemConstructor({
        "text/plain": new Blob([plainText], { type: "text/plain" }),
        "text/html": new Blob([htmlText], { type: "text/html" }),
      });
      await clipboard.write([clipboardItem]);
      return "rich";
    } catch (error) {
      if (typeof clipboard?.writeText !== "function") throw error;
    }
  }

  if (typeof clipboard?.writeText !== "function") {
    throw new Error("clipboard_unavailable");
  }

  await clipboard.writeText(plainText);
  return "plain";
}

function copySummarizeClick() {
  const videoSummarizeWindowContainer = document.getElementById(
    "videoSummarizeWindowContainer",
  );

  videoSummarizeWindowContainer.addEventListener(
    "click",
    async function (event) {
      const copyButton = event.target.closest?.(".copy-summarize-button");
      if (!copyButton || copyButton.hasAttribute("disabled")) return;

      const currentTab = videoSummarizeWindowContainer.querySelector(
        ".tabs-element[aria-selected='true']",
      );
      if (!currentTab) return;

      const videoId = getSummaryVideoId();
      if (!videoId) return;

      const videoLink = `https://youtu.be/${videoId}`;
      let copiedSummary = copiedSummaryText[currentTab.id];
      const copiedSummaryFor = globalThis.UnTrapUiCopy.get(
        copiedForSummaryText[currentTab.id],
      );

      if (copiedSummary && copiedSummary !== "") {
        const linkText = "UnTrap for YouTube";
        const linkUrl = "https://untrap.app/";
        const creditPart = `${copiedSummaryFor} for ${videoLink} by ${linkText}`;

        copiedSummary += creditPart;

        const plainText = copiedSummary.replace(
          creditPart,
          `__${copiedSummaryFor} for ${videoLink} by ${linkText} - ${linkUrl}__`,
        );

        const htmlText = copiedSummary
          .replace(/\n/g, "<br>")
          .replace(
            creditPart,
            `<i>${copiedSummaryFor} for <a href="${videoLink}">${videoLink}</a> by <a href="${linkUrl}">${linkText}</a></i>`,
          );

        try {
          await writeSummaryToClipboard({ plainText, htmlText });
          copyButton.dataset.copyState = "copied";
          copyButton.innerHTML = summaryIcon("success");
          setTimeout(() => {
            delete copyButton.dataset.copyState;
            copyButton.innerHTML = summaryIcon("copy");
          }, 1500);
        } catch (_error) {
          delete copyButton.dataset.copyState;
          copyButton.innerHTML = summaryIcon("copy");
        }
      }
    },
  );
}

function applySummaryWindowVisibility(isVisible) {
  for (const wrapper of document.querySelectorAll("#videoSummarizeWindowContainer")) {
    const content = wrapper.querySelector("#videoSummarizeContainer");
    if (content) content.dataset.state = isVisible ? "visible" : "hidden";
    wrapper.dataset.state = isVisible ? "open" : "closed";
    wrapper.setAttribute("aria-hidden", String(!isVisible));
  }
  if (!isVisible) timestampsClickScriptHandler({ isAddScript: false });
}

function videoSummarizeDisplayHandle(isShow, { restoring = false } = {}) {
  if (!restoring) summaryWindowDismissed = !isShow;
  const visibilityRevision = ++summaryVisibilityRevision;
  if (!isShow || summaryWindowDismissed) {
    applySummaryWindowVisibility(false);
    return Promise.resolve();
  }
  const presentationGeneration = summaryPresentationGeneration;
  return storageService.get(getConstNotSyncing.notSyncingState).then((result) => {
    if (presentationGeneration !== summaryPresentationGeneration ||
        visibilityRevision !== summaryVisibilityRevision) return;
    const notSyncingState = result[getConstNotSyncing.notSyncingState] ?? {};

    const isExtensionEnable =
      notSyncingState[getConstNotSyncing.extensionIsEnabledData] ?? true;

    applySummaryWindowVisibility(isExtensionEnable && !summaryWindowDismissed);
  });
}

function showVideoSummarizeWindowListener(changes) {
  const values = getChangedValues(
    changes,
    getConst.system,
    getConst.summarizeWindowState,
    getConst.isShowSummarizeWindow,
  );

  if (!values) return;

  const { newValue, oldValue } = values;
  if (newValue === oldValue) return;

  videoSummarizeDisplayHandle(newValue);
}

window.addEventListener("message", (event) => {
  if (event.data.action === "showSummarizeWindow") {
    const isShowSummarizeWindow = event.data.isShowSummarizeWindow;

    videoSummarizeDisplayHandle(isShowSummarizeWindow);
  }
});

function showLoginScreenListener(changes, areaName) {
  if (areaName && areaName !== "local") return;
  if (!globalThis.UnTrapShared.sessionIdentityChanges.changed(changes, getConst)) return;

  // Invalidate immediately, including while the surface is absent. A delayed
  // read or fulfilled request from the old account must not repopulate caches.
  resetSummaryPresentation();
  const container = reconcileSummarySingleton();
  globalThis.UnTrapContentRuntime.summaryAuthController.dispose();
  summaryReadingView?.destroy();
  container?.remove();
  startSummarizeDomObserver();
  if (!container) return;
  return showVideoSummarizeWindow(getVideoSummarizeContent(), () => {
    getVideoSummarizeContainer();
  }).catch(error => console.error("Unable to reload Summary", error));
}

summaryStorageSubscriptions.subscribe(showVideoSummarizeWindowListener);

summaryStorageSubscriptions.subscribe(showLoginScreenListener);

function videoSummaryThemeChangeListener(changes) {
  const values = getChangedValues(
    changes,
    getConstNotSyncing.notSyncingState,
    getConstNotSyncing.extensionThemeData,
  );

  if (!values || values.newValue === values.oldValue) return;
  videoSummaryThemeService.setThemeMode(values.newValue);
}

summaryStorageSubscriptions.subscribe(videoSummaryThemeChangeListener);

function renderSummarizeWindow() {
  const presentationGeneration = summaryPresentationGeneration;
  summaryDiagnostics?.count("videoSummaryRuntime", "renderAttempts");
  return storageService
    .get([getConstNotSyncing.notSyncingState, getConst.system])
    .then((result) => {
      if (presentationGeneration !== summaryPresentationGeneration) return;
      const { flags = {} } = runtimeSnapshotService.getCurrent() ?? {};

      const notSyncingState = result[getConstNotSyncing.notSyncingState] ?? {};
      globalThis.UnTrapUiCopy.setLocale(
        notSyncingState[getConstNotSyncing.extensionLanguage] ?? "auto",
      );

      const pageContentCenter =
        flags["untrap_video_page_center_content"] ?? false;

      const hideRelatedVideos =
        flags["untrap_video_page_hide_related_videos"] ?? false;

      const isExtensionEnable =
        notSyncingState[getConstNotSyncing.extensionIsEnabledData] ?? true;

      const parentSummarizeSelector =
        pageContentCenter === "true" && hideRelatedVideos === "true"
          ? "div#primary div#below ytd-watch-metadata"
          : "div#secondary";

      const currentHref = window.location.href;
      const isDesktopPage = isDesktop(currentHref);
      const videoSummarizeMountPoint = isDesktopPage
        ? document.querySelector(
            `ytd-watch-flexy div#columns ${parentSummarizeSelector}`,
          )
        : document.body;
      if (videoSummarizeMountPoint) {
        {
          const isAddSummarizeButton =
            flags[getConst.addSummarizeButtonState] ?? false;

          // A browser-storage UUID is only a presentation cache. The Summary
          // request/native token boundary is the authentication authority.
          const contentToRender = getVideoSummarizeContent();

          if (
            isExtensionEnable &&
            isAddSummarizeButton &&
            !reconcileSummarySingleton()
          ) {
            return showVideoSummarizeWindow(contentToRender, () => {
              getVideoSummarizeContainer();
            });
          }
        }
      }

      summaryDiagnostics?.count("videoSummaryRuntime", "renderRejected");
    });
}
