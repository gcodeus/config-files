/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { configureAppShell, openAppMode, isAppSurface } from "../../application/appMode.js";
import { mountRuntimeDeliveryView } from "../../application/runtimeDeliveryView.js";
import { withStartupDeadline } from "../../application/startupRequest.js";
import "../../../shared/ui/segmentedControl.js";
import { configureButton, runButtonAction } from "../../../shared/ui/button.js";
import { getConst } from "../../../shared/constants/storageKeys.js";
import "../../../shared/sessions/sessionV2Messages.js";
import { createOverlayController } from "../../../shared/ui/overlayController.js";
import { layoutTemplates } from "../../constants/layout-templates.js";
import { headerUrlMatches } from "../../constants/routes-constants.js";
import { storageMutations } from "../../core/storageContext.js";
import { savePopupMenuSection, savePopupSummaryTab } from "../../application/popupMenuState.js";
import { createUiActionHandler } from "../../application/uiAction.js";
import { checkIfNeedToBlockExtension } from "../../application/blockingNavigationFlow.js";
import { isBrowserSafari } from "../../application/optionsCatalog.js";
import { createPlusPromoFlow } from "../../application/plusPromoFlow.js";
import { browser } from "../../../shared/globalHelpers.js";
import { cooldownSkipConfirmationService } from "../../services/cooldownSkipConfirmationService.js";
import { messagingService } from "../../services/messagingService.js";
import { nativeAppService } from "../../services/nativeAppService.js";
import { storageService } from "../../services/storageService.js";
import {
  getLocalizedText,
  getNamesObjectFromScreenTraslation,
} from "../../scripts/screenTranslation.js";
import {
  formatSessionElapsed,
  isSessionFooterRouteEligible,
  SESSION_FOOTER_MODES,
  resolveSessionFooterPresentation,
} from "./sessionFooterModel.js";

const sessionMessages = globalThis.UnTrapShared.sessionV2Messages;

const setActiveNavigation = (items, routeName) => {
  const matches = [...items].filter(
    (element) => element.dataset.route === headerUrlMatches[routeName],
  );
  const fallback = [...items].find(
    (element) => element.dataset.route === "mainScreen",
  );
  items.forEach((element) => {
    if (element.classList.contains("header-drawer-item")) {
      element.removeAttribute("aria-current");
    } else {
      element.setAttribute("aria-selected", "false");
      element.tabIndex = -1;
    }
  });
  const activeItems = matches.length > 0 ? matches : [fallback].filter(Boolean);
  activeItems.forEach((element) => {
    if (element.classList.contains("header-drawer-item")) {
      element.setAttribute("aria-current", "page");
    } else {
      element.setAttribute("aria-selected", "true");
      element.tabIndex = 0;
    }
  });
};

const getHeaderSection = (routeName) =>
  headerUrlMatches[routeName]?.startsWith("summary") ? "summary" : "focus";

function createStartPlusPromoFlow() {
  return createPlusPromoFlow({
    isSafari: isBrowserSafari,
    openNativePlus: () => nativeAppService.open("plus"),
    requestPurchaseFlow: (plusFeature) =>
      messagingService.openPlusPromo({
        plusFeature,
        locale: globalThis.UnTrapUiCopy.getLocale(),
      }),
  });
}

async function openPlusAccount(context) {
  if (isBrowserSafari()) {
    await nativeAppService.open("account");
    return;
  }
  const { [getConst.system]: systemState = {} } = await storageService.get(
    getConst.system,
  );
  const sharedState = systemState[getConst.sharedState] ?? {};
  const uuid = sharedState[getConst.userUniqueIdentifier] ?? "";
  context.navigate(uuid ? "accountManageScreen" : "profileScreen");
}

const footerDisplays = new WeakMap();

function getFooterDisplay(footer) {
  if (!footerDisplays.has(footer)) {
    footerDisplays.set(footer, {
      timer: null, revision: 0, disposed: false,
      expiryPending: false, nextExpiryRequestAt: 0,
    });
  }
  return footerDisplays.get(footer);
}

function formatRemaining(deadline) {
  const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1_000));
  const hours = Math.floor(seconds / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);
  const remainder = seconds % 60;
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`
    : `${minutes}:${String(remainder).padStart(2, "0")}`;
}

async function readSessionRuntime() {
  const result = await storageService.get(getConst.sessionRuntime);
  return result[getConst.sessionRuntime] ?? { session: null };
}

function stopDisplayTimer(footer) {
  const display = footerDisplays.get(footer);
  if (!display) return;
  if (display.timer !== null) clearInterval(display.timer);
  display.timer = null;
}

function disposeFooter(footer) {
  const display = getFooterDisplay(footer);
  display.disposed = true;
  display.revision++;
  stopDisplayTimer(footer);
}

function hideFooter({ footer, outlet }) {
  delete footer.dataset.sessionId;
  delete footer.dataset.action;
  footer.dataset.state = "hidden";
  outlet.dataset.footerState = "hidden";
  footer.querySelector(".layout-footer__time").textContent = "";
}

function footerRoute(footer) {
  return footer.parentElement
    ?.querySelector(".header-container")
    ?.dataset.route ?? "";
}

async function orchestrateFooter({ footer, outlet }) {
  const display = getFooterDisplay(footer);
  if (display.disposed) return;
  const revision = ++display.revision;
  const isCurrent = () => !display.disposed && display.revision === revision;
  stopDisplayTimer(footer);
  if (!isSessionFooterRouteEligible(footerRoute(footer))) {
    hideFooter({ footer, outlet });
    return;
  }
  let runtime;
  try {
    runtime = await readSessionRuntime();
  } catch (error) {
    if (isCurrent()) hideFooter({ footer, outlet });
    throw error;
  }
  // Mount, route, storage and button updates can overlap. Only the newest
  // request may install a display timer after its asynchronous read completes.
  if (!isCurrent()) return;
  if (!isSessionFooterRouteEligible(footerRoute(footer))) {
    hideFooter({ footer, outlet });
    return;
  }
  const session = runtime.session;
  const presentation = resolveSessionFooterPresentation(session);
  if (!presentation.visible) {
    hideFooter({ footer, outlet });
    return;
  }

  footer.dataset.sessionId = session.id;
  footer.dataset.action = presentation.action;
  footer.querySelectorAll("[data-footer-icon]").forEach((icon) => {
    icon.toggleAttribute("hidden", icon.dataset.footerIcon !== presentation.action);
  });
  footer.querySelectorAll("[data-footer-mode]").forEach((label) => {
    label.hidden = label.dataset.footerMode !== presentation.mode;
  });
  footer.querySelectorAll("[data-footer-action]").forEach((label) => {
    label.hidden = label.dataset.footerAction !== presentation.action;
  });
  const actionButton = footer.querySelector(".layout-footer__btn");
  configureButton(actionButton, { variant: "text" });

  const time = footer.querySelector(".layout-footer__time");
  const render = () => {
    // clearInterval cannot retract a callback already queued for execution.
    if (!isCurrent()) return;
    if (!isSessionFooterRouteEligible(footerRoute(footer))) {
      stopDisplayTimer(footer);
      hideFooter({ footer, outlet });
      return;
    }
    if (Number.isFinite(presentation.deadline)) {
      time.textContent = formatRemaining(presentation.deadline);
      // Safari may defer background alarms while App Mode is foregrounded.
      // Wake the authoritative manager; the footer never ends a session itself.
      const now = Date.now();
      if (now >= presentation.deadline && !display.expiryPending &&
          now >= display.nextExpiryRequestAt) {
        display.expiryPending = true;
        display.nextExpiryRequestAt = now + 5_000;
        void withStartupDeadline(
          () => browser.runtime.sendMessage({ action: sessionMessages.getState }),
          { timeoutMs: 3_000, errorCode: "session_footer_refresh_timeout" },
        ).then(async (response) => {
          if (response?.ok !== true) throw new Error(response?.error ?? "session_footer_refresh_failed");
          if (isCurrent()) await orchestrateFooter({ footer, outlet });
        }).catch((error) => {
          if (isCurrent()) console.error("Unable to refresh expired Session footer", error);
        }).finally(() => { display.expiryPending = false; });
      }
    } else if (Number.isFinite(presentation.elapsedFrom)) {
      time.textContent = formatSessionElapsed(presentation.elapsedFrom);
    } else {
      time.textContent = "";
    }
  };
  footer.dataset.state = "visible";
  outlet.dataset.footerState = "visible";
  render();
  // SessionManager owns every expiry transition, including deadline wake-ups.
  if (
    Number.isFinite(presentation.deadline) ||
    Number.isFinite(presentation.elapsedFrom)
  ) {
    display.timer = setInterval(render, 1_000);
  }
}

function mountFooter({ root, signal, outlet }) {
  const footer = document.createElement("div");
  footer.className = "layout-footer";
  footer.innerHTML = `
    <span class="layout-footer__icon" aria-hidden="true">
      <svg data-footer-icon="end" hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
      <svg data-footer-icon="skip" hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="3" height="16" rx="1"/><rect x="15" y="4" width="3" height="16" rx="1"/></svg>
    </span>
    <div class="layout-footer__left">
      <p class="layout-footer__label session-ends-label" data-footer-mode="${SESSION_FOOTER_MODES.activeFinite}" hidden></p>
      <p class="layout-footer__label session-active-label" data-footer-mode="${SESSION_FOOTER_MODES.activeInfinite}" hidden></p>
      <p class="layout-footer__label cooldown-ends-label" data-footer-mode="${SESSION_FOOTER_MODES.cooldown}" hidden></p>
      <p class="layout-footer__time"></p>
    </div>
    <div>
      <button class="layout-footer__btn ut-button" data-variant="primary">
        <span class="end-now-text" data-footer-action="end" hidden></span>
        <span class="skip-text" data-footer-action="skip" hidden></span>
      </button>
    </div>`;
  const actionButton = configureButton(footer.querySelector(".layout-footer__btn"), { variant: "text" });
  actionButton.addEventListener(
    "click",
    createUiActionHandler(() => runButtonAction(actionButton, async () => {
      const action = footer.dataset.action;
      const sessionId = footer.dataset.sessionId ?? null;
      let confirmationPrompt = "";
      if (action === "skip") {
        const runtime = await readSessionRuntime();
        const currentSession = runtime.session;
        if (
          currentSession?.phase !== "cooldown" ||
          currentSession.id !== sessionId
        ) {
          await orchestrateFooter({ footer, outlet });
          return;
        }
        confirmationPrompt =
          await cooldownSkipConfirmationService.requestPrompt({
            prompt: currentSession.cooldownSkipPrompt ?? "",
            signal,
          });
        if (confirmationPrompt === null) return;
      }
      const message = action === "skip"
        ? {
            action: sessionMessages.skipCooldown,
            sessionId,
            confirmationPrompt,
          }
        : {
            action: sessionMessages.endSession,
            sessionId,
            reason: "popup-explicit-end",
          };
      const response = await browser.runtime.sendMessage(message);
      if (response?.ok === false) throw new Error(response.error);
      await orchestrateFooter({ footer, outlet });
    }), { label: "Unable to update the active UnTrap Session" }),
    { signal },
  );
  root.appendChild(footer);
  void orchestrateFooter({ footer, outlet }).catch((error) => {
    console.error("Unable to render Session footer", error);
  });
  return footer;
}

function popupSessionListener(changes, areaName) {
  if (areaName !== "local" || !changes[getConst.sessionRuntime]) return;
  const app = document.getElementById("app");
  const footer = app?.querySelector(".layout-footer");
  const outlet = app?.querySelector(".outlet");
  if (footer && outlet) {
    void orchestrateFooter({ footer, outlet }).catch((error) => {
      console.error("Unable to update Session footer", error);
    });
  }
}

export function createDefaultLayout(context) {
  const root = document.createElement("div");
  root.className = "layout layout--default";
  const header = document.createElement("header");
  header.className = "header";
  header.innerHTML = layoutTemplates.getDefaultHeader();
  const outlet = document.createElement("div");
  outlet.className = "outlet";
  const controller = new AbortController();
  const { signal } = controller;
  const startPlusPromoFlow = createStartPlusPromoFlow();
  let footer = null;
  let closeNavigationDrawer = () => {};
  let activeBackButton = null;
  let activeTitleOwner = null;
  const deliveryStatus = document.createElement("section");
  deliveryStatus.hidden = true;
  root.append(header, deliveryStatus, outlet);
  const appShell = isAppSurface() ? configureAppShell({ root, header, signal }) : null;

  function syncHeaderContent(headerContainer) {
    const screen = outlet.querySelector(":scope > .ut-screen");
    const titleSlot = headerContainer.querySelector(".header-screen-title-slot");
    const menuButton = headerContainer.querySelector(".header-menu-button");
    const menuIcon = menuButton?.querySelector(".ut-header-nav__icon");
    const backButton =
      screen?.querySelector(".backButton, .environmentsBack") ?? null;
    const nestedTitle = backButton
      ?.closest(".ut-screen__navigation")
      ?.querySelector(".ut-screen-title");
    const screenTitle =
      nestedTitle ??
      screen?.querySelector(".ut-screen-title") ??
      screen?.querySelector(":scope > .environmentsHeader h1") ??
      null;
    const sourceHeader = backButton?.closest(".ut-screen__header") ?? null;
    const environmentsHeader = backButton?.closest(".environmentsHeader") ?? null;

    if (screenTitle) {
      titleSlot.replaceChildren();
      titleSlot.append(screenTitle);
      activeTitleOwner = screen;
    } else if (activeTitleOwner !== screen) {
      titleSlot.replaceChildren();
      activeTitleOwner = null;
    }
    sourceHeader?.classList.add("header-content-source-hidden");
    environmentsHeader?.classList.add("header-content-secondary-source");

    activeBackButton = backButton;
    headerContainer.toggleAttribute("data-back-navigation", Boolean(backButton));
    menuIcon?.classList.toggle("fa-bars", !backButton);
    menuIcon?.classList.toggle("fa-chevron-left", Boolean(backButton));

    if (backButton) {
      closeNavigationDrawer();
      menuButton?.removeAttribute("aria-haspopup");
      menuButton?.removeAttribute("aria-controls");
      menuButton?.removeAttribute("aria-expanded");
      const backTranslation = getNamesObjectFromScreenTraslation(
        ".back-button-text",
      );
      menuButton?.setAttribute(
        "aria-label",
        getLocalizedText(backTranslation.attrVal),
      );
      return;
    }

    menuButton?.setAttribute(
      "aria-label",
      globalThis.UnTrapUiCopy.get("nav.focusNavigation"),
    );
    menuButton?.setAttribute("aria-haspopup", "dialog");
    menuButton?.setAttribute("aria-controls", "headerNavigationDrawer");
    menuButton?.setAttribute("aria-expanded", "false");
  }

  function syncRoute(routeName) {
    const headerContainer = root.querySelector(".header-container");
    if (!headerContainer) return;
    const navItems = root.querySelectorAll(
      ".header-drawer-item, .header-summary-tab",
    );
    const menuButton = headerContainer.querySelector(".header-menu-button");
    setActiveNavigation(navItems, routeName);
    headerContainer.dataset.section = getHeaderSection(routeName);
    headerContainer.dataset.route = routeName;
    menuButton?.classList.add("ut-menu-button");
    menuButton?.classList.remove("ut-header-nav__item");
    menuButton?.parentElement?.classList.remove("ut-glass-surface");
    syncHeaderContent(headerContainer);
    appShell?.syncRoute(routeName);
    if (footer) {
      void orchestrateFooter({ footer, outlet }).catch((error) => {
        console.error("Unable to update Session footer", error);
      });
    }
  }

  function mount() {
    mountRuntimeDeliveryView(deliveryStatus, { signal });
    const headerContainer = root.querySelector(".header-container");
    const navItems = root.querySelectorAll(
      ".header-drawer-item, .header-summary-tab",
    );
    const summaryTabs = [
      ...headerContainer.querySelectorAll(".header-summary-tab"),
    ];
    const menuButton = headerContainer.querySelector(".header-menu-button");
    const drawerLayer = headerContainer.querySelector(".header-drawer-layer");
    const drawer = headerContainer.querySelector(".header-drawer");
    const plusCard = root.querySelector("#headerDrawerPlus");
    const screenId = root.querySelector(".ut-screen")?.id;
    const drawerController = createOverlayController({
      overlay: drawerLayer,
      surface: drawer,
      trigger: menuButton,
      signal,
      initialFocus: "surface",
      isolateBackground: false,
      lockScroll: false,
    });

    closeNavigationDrawer = ({ restoreFocus = false } = {}) =>
      drawerController.close({ restoreFocus, reason: "navigation" });
    menuButton.addEventListener(
      "click",
      () => {
        if (activeBackButton?.isConnected) {
          activeBackButton.click();
          return;
        }
        if (drawerController.isOpen) {
          drawerController.close({ reason: "trigger" });
        } else {
          drawerController.open({ reason: "trigger" });
        }
      },
      { signal },
    );
    menuButton.addEventListener(
      "keydown",
      (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        menuButton.click();
      },
      { signal },
    );
    plusCard.addEventListener(
      "click",
      createUiActionHandler(async () => {
        closeNavigationDrawer();
        const isPlusActive =
          document.documentElement.dataset.plusState === "active";
        if (!isPlusActive) {
          await startPlusPromoFlow("general");
          return;
        }
        await openPlusAccount(context);
      }, { label: "Unable to open UnTrap Pro" }),
      { signal },
    );

    root.querySelectorAll(".untrap-app-launcher").forEach(button => {
      button.addEventListener("click", createUiActionHandler(() => openAppMode(headerContainer.dataset.route), { label: "Unable to open UnTrap" }), { signal });
    });
    syncRoute(screenId);
    globalThis.UnTrapHeaderNavigationTooltips?.mount(headerContainer, { signal });
    footer = mountFooter({ root, signal, outlet });
    storageService.subscribe(popupSessionListener);
    navItems.forEach((navigateElement) => {
      navigateElement.addEventListener("click", createUiActionHandler(async () => {
        closeNavigationDrawer();
        const targetRoute = navigateElement.dataset.route;
        // A selected section can contain a nested screen. Clicking its label
        // must still return to the section root when desktop hides Back.
        if (headerContainer.dataset.route === targetRoute) return;
        await Promise.all([
          savePopupMenuSection(
            storageMutations,
            navigateElement.dataset.section ?? "focus",
          ),
          savePopupSummaryTab(storageMutations, targetRoute),
        ]);
        await checkIfNeedToBlockExtension({
          navigate: context.navigate,
          requestedRoute: targetRoute,
        });
      }, { label: "Unable to navigate the UnTrap popup" }), { signal });
    });
    globalThis.UnTrapSegmentedControl.mount(summaryTabs[0]?.parentElement, { signal });
  }

  function unmount() {
    closeNavigationDrawer();
    activeBackButton = null;
    controller.abort();
    storageService.unsubscribe(popupSessionListener);
    if (footer) disposeFooter(footer);
  }

  return { element: root, outlet, mount, syncRoute, unmount };
}
