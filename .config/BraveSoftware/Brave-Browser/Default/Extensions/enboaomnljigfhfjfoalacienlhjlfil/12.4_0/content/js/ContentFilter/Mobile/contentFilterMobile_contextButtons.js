/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// This script determine when context menu is opened and add block buttons depends on content type

(function () {
  const diagnostics = globalThis.UnTrapContentDiagnostics;
  const createScope = globalThis.UnTrapContentRuntime.createLifecycleScope;
  const controllerScope = createScope({
    featureId: "contextMenuMobileController",
    diagnostics,
  });
  let menuScope = null;
  let currentContextMenu = null;
  let dropdownObserver = null;
  let showContextButtons = false;
  let extensionIsEnabled = true;

  diagnostics?.start("contextMenuMobile");

  // MARK: - Add Buttons to context menu

  function handleFilterMutationError(error) {
    if (["plus_required", "native_entitlement_unavailable"].includes(error?.message)) return;
    diagnostics?.count("contextMenuMobile", "errors");
    console.error("Unable to update the UnTrap Content Filter", error);
  }

  async function setToBlock(type, rules, targetElement) {
    const typeStorageConstant = BLOCK_STORAGE_CONSTANTS[type];
    const values = [...new Set([rules.id, rules.name])].filter(
      (value) => typeof value === "string" && value.trim().length > 0,
    );
    if (!typeStorageConstant || values.length === 0) return;

    filterYouTubeContent(targetElement);
    try {
      await storageService.executeSemantic(
        storageService.semanticCommands.contentFilterAddRules,
        { key: typeStorageConstant, rules: values, enableFilter: true },
        { sync: true },
      );
      filterYouTubeContent();
    } catch (error) {
      restoreYouTubeContent(targetElement);
      handleFilterMutationError(error);
    }
  }

  function createContextButton(type, rules, targetElement) {
    const items = document.querySelector(
      "bottom-sheet-layout .bottom-sheet-media-menu-item, bottom-sheet-layout yt-list-view-model, #menu > .menu-content",
    );
    let buttonAppended = items.querySelector("[type='" + type + "']");

    // Add button if not exist yet
    if (!buttonAppended) {
      // Create Button Wrapper
      var menuServiceItemRenderer = document.createElement("div");
      menuServiceItemRenderer.setAttribute(
        "class",
        "untrapContextMenuButtonWrapper",
      );
      menuServiceItemRenderer.setAttribute("type", type);

      // Create Button Text
      var formattedString = document.createElement("div");
      formattedString.setAttribute("class", "formattedString");
      formattedString.textContent = globalThis.UnTrapUiCopy.get(
        BUTTON_TITLES[type],
      );

      // Create SVG element
      var svg =
        '<svg xmlns="http://www.w3.org/2000/svg" height="24" viewBox="0 0 24 24" width="24" focusable="false" style="pointer-events: none; display: block;" class="formattedIcon"><path d="M12 2C17.52 2 22 6.48 22 12C22 17.52 17.52 22 12 22C6.48 22 2 17.52 2 12C2 6.48 6.48 2 12 2ZM3 12C3 14.31 3.87 16.41 5.29 18L18 5.29C16.41 3.87 14.31 3 12 3C7.03 3 3 7.03 3 12ZM18.71 6L6 18.71C7.59 20.13 9.69 21 12 21C16.97 21 21 16.97 21 12C21 9.69 20.13 7.59 18.71 6Z"/> <path d="M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM21 12C21 14.31 20.13 16.41 18.71 18L6 5.29C7.59 3.87 9.69 3 12 3C16.97 3 21 7.03 21 12ZM5.29 6L18 18.71C16.41 20.13 14.31 21 12 21C7.03 21 3 16.97 3 12C3 9.69 3.87 7.59 5.29 6Z"/></svg>';

      menuServiceItemRenderer.innerHTML = svg;

      // Append text to wrapper
      menuServiceItemRenderer.appendChild(formattedString);

      if (items.classList.contains("menu-content")) {
        items.insertAdjacentElement("afterbegin", menuServiceItemRenderer);
      } else {
        items.insertAdjacentElement("beforeend", menuServiceItemRenderer);
      }

      buttonAppended = menuServiceItemRenderer;
    }

    if (rules.id != null) buttonAppended.setAttribute("ruleID", rules.id);
    else buttonAppended.removeAttribute("ruleID");
    if (rules.name != null) buttonAppended.setAttribute("ruleName", rules.name);
    else buttonAppended.removeAttribute("ruleName");

    buttonAppended.onclick = async function () {
      await setToBlock(type, rules, targetElement);
      document.activeElement?.blur();
      document.body.click();
    };
  }

  function blockChannelButton(element) {
    const channelID = getChannelID(element);
    const channelName = getChannelName(element);

    if (channelID != null || channelName != null) {
      const rules = {
        id: channelID,
        name: channelName,
      };

      createContextButton("channel", rules, element);
    }
  }

  function blockVideoButton(element) {
    const videoID = getVideoID(element);

    if (videoID != null) {
      const rules = {
        id: videoID,
      };

      createContextButton("video", rules, element);
    }
  }

  function blockCommentButton(element) {
    const commentID = getCommentID(element);
    if (commentID != null) {
      createContextButton("comment", { id: commentID }, element);
    }
  }

  function blockPostButton(element) {
    const postID = getPostID(element);
    if (postID != null) {
      createContextButton("post", { id: postID }, element);
    }
  }

  function addButtonsToContextMenu(contextMenu) {
    const element = selectedElement;
    if (element) {
      const tagName = element.tagName.toLowerCase();
      if (tagName.includes("comment")) {
        blockCommentButton(element);
        blockChannelButton(element);
      } else if (tagName.includes("post") || element.querySelector("a[href*='post/']")) {
        blockPostButton(element);
        blockChannelButton(element);
      } else if (
        element.querySelector("a[href*='watch?v']") &&
        element.querySelector(
          ".video-thumbnail-img, .ytThumbnailViewModelImage",
        )
      ) {
        blockVideoButton(element);
        blockChannelButton(element);
      }
    }
  }

  function contextMenuIsClosed(contextMenu) {
    // Add attribute
    contextMenu.setAttribute("contextMenuIsHidden", "");
    if (contextMenu === currentContextMenu) {
      menuScope?.dispose();
      menuScope = null;
      currentContextMenu = null;
    }

    // Remove Buttons
    const buttons = document.querySelectorAll(
      ".untrapContextMenuButtonWrapper",
    );

    if (!buttons) return;

    for (const button of buttons) {
      button.remove();
    }
  }

  function contextMenuIsOpened(contextMenu) {
    // Remove attribute
    contextMenu.removeAttribute("contextMenuIsHidden");

    if (currentContextMenu !== contextMenu || !menuScope) {
      menuScope?.dispose();
      currentContextMenu = contextMenu;
      menuScope = createScope({ featureId: "contextMenuMobile", diagnostics });
      const menuObserver = new MutationObserver((mutations) => {
        const handleMutations = () => scheduleAddButtons(contextMenu);
        if (diagnostics) {
          diagnostics.measureMutations(
            "contextMenuMobile",
            mutations.length,
            handleMutations,
          );
        } else {
          handleMutations();
        }
      });
      menuScope.observe(
        "menu-items",
        menuObserver,
        contextMenu,
        { subtree: true, childList: true },
      );
    }

    scheduleAddButtons(contextMenu);
  }

  function scheduleAddButtons(contextMenu) {
    if (
      document.visibilityState === "hidden" ||
      !menuScope ||
      contextMenu.hasAttribute("contextMenuIsHidden")
    ) return;
    diagnostics?.count("contextMenuMobile", "scheduledChecks");
    const scheduled = menuScope.animationFrame("add-buttons", () => {
      diagnostics?.count("contextMenuMobile", "actualChecks");
      addButtonsToContextMenu(contextMenu);
    });
    if (!scheduled) {
      diagnostics?.count("contextMenuMobile", "scheduledChecks", -1);
      diagnostics?.count("contextMenuMobile", "coalescedCallbacks");
    }
  }

  function reactOnChanges() {
    const contextMenu = document.querySelector(
      "bottom-sheet-layout .bottom-sheet-media-menu-item, bottom-sheet-layout yt-list-view-model, #menu > .menu-content",
    );

    if (!contextMenu) return;

    const bodyWithAttr =
      document.querySelector("body[modal-open-body]") ||
      document.querySelector("body[bottom-sheet-open]");

    if (bodyWithAttr) {
      contextMenuIsOpened(contextMenu);
    } else {
      contextMenuIsClosed(contextMenu);
    }
  }

  function contextMenuChangedState(summaries = []) {
    const handleChange = () => {
      if (!showContextButtons || !extensionIsEnabled) return;
      diagnostics?.count("contextMenuMobile", "scheduledChecks");
      const scheduled = controllerScope.animationFrame(
        "dropdown-change",
        reactOnChanges,
      );
      if (!scheduled) {
        diagnostics?.count("contextMenuMobile", "scheduledChecks", -1);
        diagnostics?.count("contextMenuMobile", "coalescedCallbacks");
      }
    };
    if (diagnostics) {
      diagnostics.measureMutations(
        "contextMenuMobile",
        Math.max(summaries.length, 1),
        handleChange,
      );
    } else {
      handleChange();
    }
  }

  function stopDropdownObserver() {
    if (!dropdownObserver) return;
    dropdownObserver.disconnect();
    dropdownObserver = null;
    diagnostics?.observer("contextMenuMobile", "dropdown-summary", false);
  }

  function syncDropdownObserver() {
    if (
      document.visibilityState === "hidden" ||
      !showContextButtons ||
      !extensionIsEnabled
    ) {
      if (currentContextMenu) contextMenuIsClosed(currentContextMenu);
      stopDropdownObserver();
      return;
    }
    if (dropdownObserver) return;

    dropdownObserver = new MutationSummary({
      callback: contextMenuChangedState,
      queries: [
        {
          element: "body",
          elementAttributes: "modal-open-body bottom-sheet-open",
        },
      ],
    });
    diagnostics?.observer("contextMenuMobile", "dropdown-summary", true);
  }

  var selectedElement;

  function handleStorageChange(changes) {
    const buttonsValues = getChangedValues(
      changes,
      getConst.system,
      getConst.youtubePageState,
      getConst.blocklistContextMenuButtonsData,
    );
    if (buttonsValues && buttonsValues.newValue !== buttonsValues.oldValue) {
      showContextButtons = buttonsValues.newValue ?? false;
    }

    const enabledValues = getChangedValues(
      changes,
      getConstNotSyncing.notSyncingState,
      getConstNotSyncing.extensionIsEnabledData,
    );
    if (enabledValues && enabledValues.newValue !== enabledValues.oldValue) {
      extensionIsEnabled = enabledValues.newValue ?? true;
    }

    syncDropdownObserver();
  }

  async function initialize() {
    diagnostics?.count("contextMenuMobile", "storageReads");
    const result = await storageService.get([
      getConst.system,
      getConstNotSyncing.notSyncingState,
    ]);
    const systemState = result[getConst.system] ?? {};
    const youtubePageState = systemState[getConst.youtubePageState] ?? {};
    const notSyncingState = result[getConstNotSyncing.notSyncingState] ?? {};
    showContextButtons =
      youtubePageState[getConst.blocklistContextMenuButtonsData] ?? false;
    extensionIsEnabled =
      notSyncingState[getConstNotSyncing.extensionIsEnabledData] ?? true;

    syncDropdownObserver();

    // MARK: - Add Actions to More Buttons
    // Main task is to catch selected element so can show needed buttons in context menu

    controllerScope.listen("document-click", document, "click", function (event) {
      selectedElement = null;

      const element = event.target.closest(contentTags.join(", "));

      if (element) {
        selectedElement = element;
      }
    });
    controllerScope.subscribe(
      "storage-change",
      browser.storage.onChanged,
      handleStorageChange,
    );
    controllerScope.visibility("context-menu-dom", {
      pause() {
        controllerScope.cancel("animationFrame", "dropdown-change");
        menuScope?.dispose();
        menuScope = null;
        currentContextMenu = null;
        stopDropdownObserver();
      },
      resume() {
        syncDropdownObserver();
      },
    });
    controllerScope.onDocumentExit("page-exit", () => {
      menuScope?.dispose();
      menuScope = null;
      stopDropdownObserver();
      controllerScope.dispose();
      diagnostics?.stop("contextMenuMobile");
    });
  }

  void initialize();
})();
