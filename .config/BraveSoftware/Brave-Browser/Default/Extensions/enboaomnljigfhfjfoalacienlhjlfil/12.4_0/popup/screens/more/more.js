/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConstNotSyncing } from "../../../shared/constants/storageKeys.js";
import { htmlTemplates } from "../../constants/html-templates.js";
import { appObject } from "../../scripts/appVars.js";

import { browser } from "../../../shared/globalHelpers.js";
import { setLanguage } from "../../scripts/setBasicAttr.js";
import { translateScreens } from "../../scripts/screenTranslation.js";
import {
  showDropdownFromRow,
  restrictToIntegerInput,
} from "../../../shared/utils/domUtils.js";
import { reviewLinks } from "../../constants/review-links.js";
import {
  leaveReviewHandler,
  setVersionToIdeasBugsLink,
} from "../../scripts/domainHelpers.js";

import { themeService } from "../../services/themeService.js";
import { initStateService } from "../../services/initStateService.js";
import { disableExtensionService } from "../../services/disableExtensionService.js";
import { storageMutations } from "../../core/storageContext.js";
import {
  buildManualDiagnosticReport,
  copyRuntimeDiagnosticReport,
} from "../../application/runtimeDiagnosticReport.js";
import { createUiActionHandler } from "../../application/uiAction.js";
import { actionSurfaceService } from "../../services/actionSurfaceService.js";
import { ACTION_SURFACE_MODES } from "../../../shared/ui/actionSurface.js";
import {
  selectNotSyncingState,
  subscribeToPopupState,
} from "../../state/popupStateSelectors.js";
import { POPUP_STATE_DOMAINS } from "../../state/popupStateStoreCore.js";
import { runPopupStateMutation } from "../../state/popupStateActions.js";
import { revealFeatureSearchDestination } from "../options/featureSearchDestinations.js";

import { openAppMode } from "../../application/appMode.js";
import { createOutlineIcon } from "../../../shared/ui/outlineIcons.js";

const t = (key) => globalThis.UnTrapUiCopy.get(key);

function installDiagnosticSupport(root, signal) {
  const button = root.querySelector("#copyDiagnosticData");
  const status = button.querySelector(".supportDiagnosticStatus");
  const check = document.createElement("span");
  check.className = "ut-row__trailing ut-outline-icon";
  check.setAttribute("aria-hidden", "true");
  check.append(createOutlineIcon("check"));
  const setStatus = (key) => {
    status.dataset.untrapCopyText = key;
    status.textContent = t(key);
  };
  setStatus("support.copyDiagnostic");
  let timer;
  signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
  button?.addEventListener(
    "click",
    createUiActionHandler(async () => {
      if (button.disabled) return;
      clearTimeout(timer);
      check.remove();
      button.disabled = true;
      button.setAttribute("aria-busy", "true");
      button.dataset.loading = "true";
      button.dataset.state = "working";
      setStatus("support.preparing");
      try {
        await copyRuntimeDiagnosticReport(buildManualDiagnosticReport());
        if (signal.aborted) return;
        button.dataset.state = "success";
        setStatus("runtime.copied");
        button.append(check);
        timer = setTimeout(() => {
          if (signal.aborted) return;
          setStatus("support.copyDiagnostic");
          check.remove();
          delete button.dataset.state;
        }, 1800);
      } catch {
        if (signal.aborted) return;
        button.dataset.state = "error";
        setStatus("support.copyFailed");
      } finally {
        button.disabled = false;
        button.removeAttribute("aria-busy");
        delete button.dataset.loading;
      }
    }, { label: "Unable to copy UnTrap diagnostic data" }),
    { signal },
  );
}

function installAppLauncher(root, signal) {
  const shortcutsRow = root.querySelector("#fromMoreToShortcutsScreen");
  if (!shortcutsRow) return;
  const button = document.createElement("button");
  button.type = "button";
  button.id = "fromMoreToApp";
  button.className = "ut-menu-list__item ut-interactive";
  button.innerHTML = `
    <span class="ut-row__leading">
      <span class="ut-icon-tile ut-outline-icon" aria-hidden="true"></span>
      <span data-untrap-copy-text="app.openInTab"></span>
    </span>
    <span class="ut-row__trailing" aria-hidden="true"><i class="fa-solid fa-chevron-right"></i></span>`;
  button.querySelector(".ut-icon-tile").append(createOutlineIcon("browserWindow"));
  button.querySelector('[data-untrap-copy-text="app.openInTab"]').textContent = t("app.openInTab");
  shortcutsRow.after(button);
  button.addEventListener("click", createUiActionHandler(() => openAppMode("mainScreen"), {
    label: "Unable to open UnTrap in a new tab",
  }), { signal });
}

function installActionSurfacePreference(root, signal) {
  if (!actionSurfaceService.isSupported()) return;

  const shortcutsRow = root.querySelector("#fromMoreToShortcutsScreen");
  if (!shortcutsRow) return;

  const row = document.createElement("label");
  row.className =
    "ut-menu-list__item ut-interactive moreTogglePreference actionSurfacePreference";
  row.toggleAttribute("data-initializing", true);
  row.innerHTML = /* html */ `
    <span class="ut-row__leading">
      <span class="ut-icon-tile" aria-hidden="true">
        <i class="fa-solid fa-table-columns"></i>
      </span>
      <span class="moreTogglePreferenceTitle actionSurfacePreferenceTitle"></span>
    </span>
    <span class="ut-row__trailing">
      <span class="ut-switch">
        <input type="checkbox" class="actionSurfaceToggle ut-switch__input" disabled />
        <span class="ut-switch__track"></span>
      </span>
    </span>
  `;

  const toggle = row.querySelector(".actionSurfaceToggle");
  const cachedMode =
    selectNotSyncingState()[getConstNotSyncing.extensionOpenMode];
  let committedMode =
    cachedMode === ACTION_SURFACE_MODES.sidePanel
      ? ACTION_SURFACE_MODES.sidePanel
      : ACTION_SURFACE_MODES.popup;
  let currentWindowId = null;
  toggle.checked = committedMode === ACTION_SURFACE_MODES.sidePanel;
  shortcutsRow.after(row);

  void Promise.all([
    actionSurfaceService.getStatus(),
    actionSurfaceService.getCurrentWindowId(),
  ])
    .then(([status, windowId]) => {
      if (signal.aborted || status.supported !== true) {
        row.remove();
        return;
      }
      committedMode = status.mode;
      currentWindowId = windowId;
      toggle.checked = committedMode === ACTION_SURFACE_MODES.sidePanel;
      toggle.disabled = false;
      row.removeAttribute("data-initializing");
    })
    .catch((error) => {
      row.remove();
      console.error("Unable to load the UnTrap action surface", error);
    });

  toggle.addEventListener(
    "change",
    createUiActionHandler(async () => {
      const requestedMode = toggle.checked
        ? ACTION_SURFACE_MODES.sidePanel
        : ACTION_SURFACE_MODES.popup;
      toggle.disabled = true;
      if (
        requestedMode === ACTION_SURFACE_MODES.popup &&
        actionSurfaceService.canReplaceSidePanelWithPopup()
      ) {
        void runPopupStateMutation({
          patches: [
            {
              domain: POPUP_STATE_DOMAINS.notSyncing,
              key: getConstNotSyncing.extensionOpenMode,
              value: requestedMode,
            },
          ],
          mutation: () =>
            actionSurfaceService.replaceSidePanelWithPopup(currentWindowId),
        })
          .catch((error) => {
            if (signal.aborted || !row.isConnected) return;
            toggle.checked = committedMode === ACTION_SURFACE_MODES.sidePanel;
            toggle.disabled = false;
            console.error("Unable to replace the UnTrap side panel", error);
          });
        return;
      }
      try {
        const result = await runPopupStateMutation({
          patches: [
            {
              domain: POPUP_STATE_DOMAINS.notSyncing,
              key: getConstNotSyncing.extensionOpenMode,
              value: requestedMode,
            },
          ],
          mutation: async () => {
            const opening =
              requestedMode === ACTION_SURFACE_MODES.sidePanel
                ? actionSurfaceService.openSidePanel(currentWindowId)
                : Promise.resolve();
            const [transitionResult] = await Promise.all([
              actionSurfaceService.setMode(requestedMode),
              opening,
            ]);
            return transitionResult;
          },
        });
        committedMode = result.mode;
        toggle.checked = committedMode === ACTION_SURFACE_MODES.sidePanel;
        if (requestedMode === ACTION_SURFACE_MODES.sidePanel) {
          actionSurfaceService.closePopup();
        }
      } catch (error) {
        await actionSurfaceService.setMode(committedMode).catch(() => undefined);
        toggle.checked = committedMode === ACTION_SURFACE_MODES.sidePanel;
        throw error;
      } finally {
        toggle.disabled = false;
      }
    }, { label: "Unable to change the UnTrap action surface" }),
    { signal },
  );
}

function syncMorePreferences(root) {
  const notSyncingState = selectNotSyncingState();

  root.querySelector("#extensionThemeSelect").value =
    notSyncingState[getConstNotSyncing.extensionThemeData] ?? "auto";
  root.querySelector("#extensionLanguageSelect").value =
    notSyncingState[getConstNotSyncing.extensionLanguage] ?? "auto";
}

function setBrowserBasedLinks(root) {
  const { app_browser } = appObject;

  const rateLinks = root.querySelectorAll("#extraLinksButton");

  if (rateLinks.length) {
    const reviewUrl = reviewLinks[app_browser] ?? reviewLinks.chrome;

    rateLinks.forEach((link) => link.setAttribute("href", reviewUrl));
  }
}

export function createMoreScreen(context) {
  const root = document.createElement("div");
  root.className = "ut-screen ut-stack-lg";

  root.id = "moreScreen";
  root.innerHTML = htmlTemplates.moreScreen;

  syncMorePreferences(root);

  const moreScreenController = new AbortController();
  const { signal } = moreScreenController;
  installAppLauncher(root, signal);
  installActionSurfacePreference(root, signal);
  installDiagnosticSupport(root, signal);

  function mount() {
    revealFeatureSearchDestination(root, context.props, signal);
    subscribeToPopupState(() => syncMorePreferences(root), { signal });
    root.querySelector(".moreVersion").textContent = `UnTrap ${browser.runtime.getManifest().version}`;
    setBrowserBasedLinks(root);
    setVersionToIdeasBugsLink(root);

    disableExtensionService.setBlockExtensionButtonText(root);
    disableExtensionService.mountDialog({ root, signal });

    void initStateService.setProStatusToHtml().catch((error) =>
      console.error("Unable to load the UnTrap Pro status", error),
    );

    root
      .querySelector("#moreScreen #extraLinksButton")
      .addEventListener("click", (e) => leaveReviewHandler(e), {
        signal,
      });

    root.querySelector("#fromMoreToShortcutsScreen").addEventListener(
      "click",
      () => {
        context.navigate("shortcutsScreen");
      },
      { signal },
    );

    root.querySelector("#fromMoreToEcosystemScreen").addEventListener(
      "click",
      () => {
        context.navigate("ecosystemScreen");
      },
      { signal },
    );

    root.querySelector("#fromMoreToMyAppsScreen").addEventListener(
      "click",
      () => {
        context.navigate("myAppsScreen");
      },
      { signal },
    );

    root.querySelector("#fromMoreToImportExport").addEventListener(
      "click",
      function (event) {
        event.preventDefault();
        context.navigate("importExportScreen");
      },
      { signal },
    );

    root.querySelectorAll(".ut-menu-list__item:has(select)").forEach((item) => {
      item.addEventListener(
        "click",
        (event) => showDropdownFromRow(event, item),
        { signal },
      );
    });

    root.querySelector("#extensionThemeSelect").addEventListener(
      "change",
      createUiActionHandler(async () => {
        const newSelectValue = root.querySelector(
          "#extensionThemeSelect",
        ).value;

        const previousValue =
          selectNotSyncingState()[getConstNotSyncing.extensionThemeData] ??
          "auto";
        themeService.setThemeMode(newSelectValue);
        try {
          await runPopupStateMutation({
            patches: [
              {
                domain: POPUP_STATE_DOMAINS.notSyncing,
                key: getConstNotSyncing.extensionThemeData,
                value: newSelectValue,
              },
            ],
            mutation: () => storageMutations.setExtensionTheme(newSelectValue),
          });
        } catch (error) {
          themeService.setThemeMode(previousValue);
          throw error;
        }
      }, { label: "Unable to save the UnTrap theme" }),
      { signal },
    );

    root.querySelector("#extensionLanguageSelect").addEventListener(
      "change",
      createUiActionHandler(async () => {
        const newSelectValue = root.querySelector(
          "#extensionLanguageSelect",
        ).value;
        const previousValue =
          selectNotSyncingState()[getConstNotSyncing.extensionLanguage] ??
          "auto";

        appObject.app_language = newSelectValue;

        try {
          await runPopupStateMutation({
            patches: [
              {
                domain: POPUP_STATE_DOMAINS.notSyncing,
                key: getConstNotSyncing.extensionLanguage,
                value: newSelectValue,
              },
            ],
            mutation: () =>
              storageMutations.setExtensionLanguage(newSelectValue),
          });
        } catch (error) {
          appObject.app_language = previousValue;
          throw error;
        }
        await setLanguage();

        translateScreens();
      }, { label: "Unable to save the UnTrap language" }),
      { signal },
    );

    root.querySelector(".disableExtensionSelect select").addEventListener(
      "change",
      () => {
        disableExtensionService.setCustomDurationInput({ root });
      },
      { signal },
    );

    restrictToIntegerInput(
      root.querySelector(".disableExtensionDurationInput"),
      signal,
    );

    root
      .querySelector(".disableExtensionDialog #disableExtensionButton")
      .addEventListener(
        "click",
        createUiActionHandler(
          () => disableExtensionService.offExtensionListener(root),
          { label: "Unable to disable UnTrap" },
        ),
        { signal },
      );

    root
      .querySelector("#disableExtension")
      .addEventListener(
        "click",
        createUiActionHandler(
          () => disableExtensionService.callDisableExtensionModal({
            root,
            signal,
            navigate: context.navigate,
          }),
          { label: "Unable to open the UnTrap disable dialog" },
        ),
        {
          signal,
        },
      );
  }

  function unmount() {
    moreScreenController.abort();
  }

  return {
    element: root,
    mount,
    unmount,
  };
}
