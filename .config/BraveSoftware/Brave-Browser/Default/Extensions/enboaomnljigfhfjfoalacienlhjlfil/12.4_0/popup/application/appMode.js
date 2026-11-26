import { browser } from "../../shared/globalHelpers.js";
import { routeLayouts, headerUrlMatches } from "../constants/routes-constants.js";

export const isAppSurface = () => document.documentElement.dataset.surface === "app";
export function readAppRoute(locationRef = globalThis.location) {
  const route = locationRef.hash.slice(1);
  return Object.hasOwn(routeLayouts, route) ? route : "mainScreen";
}
export function writeAppRoute(route) {
  if (globalThis.location.hash !== `#${route}`) {
    globalThis.history.pushState(null, "", `#${route}`);
  }
}
async function findAppTab(base) {
  const tabs = await browser.tabs.query({});
  const visible = tabs.find(tab => tab.url?.split("#")[0] === base);
  if (visible || typeof browser.runtime.getContexts !== "function") return visible;
  // Chrome can omit our own tab URLs without the broad "tabs" permission.
  const contexts = await browser.runtime.getContexts({ contextTypes: ["TAB"] });
  const app = contexts.find(context => context.contextType === "TAB"
    && context.frameId === 0 && context.documentUrl?.split("#")[0] === base
    && tabs.some(tab => tab.id === context.tabId));
  return app && { ...tabs.find(tab => tab.id === app.tabId), url: app.documentUrl };
}

async function launchAppMode(route) {
  const base = browser.runtime.getURL("app.html");
  const url = `${base}#${Object.hasOwn(routeLayouts, route) ? route : "mainScreen"}`;
  const existing = await findAppTab(base);
  if (existing) {
    try {
      await browser.tabs.update(existing.id, existing.url === url ? { active: true } : { active: true, url });
    } catch (error) {
      // Only recreate a tab that closed during lookup; other failures stay visible.
      if ((await browser.tabs.query({})).some(tab => tab.id === existing.id)) throw error;
      return browser.tabs.create({ url });
    }
    if (browser.windows?.update && existing.windowId != null) await browser.windows.update(existing.windowId, { focused: true });
  } else {
    await browser.tabs.create({ url });
  }
}

let openingApp;
export function openAppMode(route = "mainScreen") {
  // Coalesce repeated clicks while this surface is already opening the app.
  openingApp ??= launchAppMode(route).finally(() => { openingApp = undefined; });
  return openingApp;
}

// Reparent the same navigation nodes: desktop and drawer share handlers and state.
export function configureAppShell({ root, header, signal }) {
  root.classList.add("layout--app");
  const sidebar = document.createElement("aside");
  sidebar.className = "app-sidebar";
  const brand = document.createElement("div");
  brand.className = "app-brand";
  const icon = document.createElement("img");
  icon.src = "images/icon-48.png";
  icon.alt = "";
  const brandName = document.createElement("span");
  brandName.textContent = "UnTrap";
  brand.append(icon, brandName);
  sidebar.append(brand);
  const pageHeader = document.createElement("div");
  pageHeader.className = "app-page-header";
  const title = document.createElement("h1");
  title.className = "ut-screen-title";
  const subtitle = document.createElement("p");
  pageHeader.append(title, subtitle);
  root.prepend(sidebar, pageHeader);
  // App Mode already is open; its narrow drawer brand is static as well.
  const drawerLauncher = header.querySelector(".header-drawer-brand");
  const drawerBrand = document.createElement("div");
  drawerBrand.className = "header-drawer-brand";
  drawerBrand.append(...drawerLauncher.childNodes);
  drawerLauncher.replaceWith(drawerBrand);
  const drawer = header.querySelector(".header-drawer");
  const navigation = drawer.querySelector(".header-drawer-body");
  const wide = matchMedia("(min-width: 900px)");
  function resize() {
    if (wide.matches) drawer.querySelector(".header-drawer-close")?.click();
    (wide.matches ? sidebar : drawer).append(navigation);
  }
  const plusDescription = navigation.querySelector(".header-drawer-plus-description");
  plusDescription.removeAttribute("data-untrap-copy-text");
  function syncPlus() {
    plusDescription.textContent = globalThis.UnTrapUiCopy.get(document.documentElement.dataset.plusState === "active" ? "app.plusActive" : "app.plusUnlock");
  }
  const plusObserver = new MutationObserver(syncPlus);
  plusObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-plus-state", "lang"] });
  signal.addEventListener("abort", () => plusObserver.disconnect(), { once: true });
  syncPlus();
  resize();
  wide.addEventListener("change", resize, { signal });
  return {
    syncRoute(route) {
      const major = route.startsWith("summary") ? "summaryKeyInsightsScreen" : route === "optionsScreen" ? "mainScreen" : headerUrlMatches[route] ?? route;
      const item = root.querySelector(`.header-drawer-item[data-route="${major}"]`);
      title.textContent = header.querySelector(".header-screen-title-slot")?.textContent.trim() || item?.textContent.trim() || "UnTrap";
      const subtitleKey = { mainScreen: "app.focusSubtitle", sessionFeaturesScreen: "app.sessionSubtitle", contentFilterScreen: "app.filterSubtitle" }[route];
      subtitle.hidden = !subtitleKey;
      subtitle.textContent = subtitleKey ? globalThis.UnTrapUiCopy.get(subtitleKey) : "";
      root.dataset.contentWidth = route.startsWith("summary") ? "reading" : route === "contentFilterScreen" ? "wide" : "standard";
      navigation.querySelectorAll(".header-drawer-item").forEach(button => {
        if (button === item) button.setAttribute("aria-current", "page");
        else button.removeAttribute("aria-current");
      });
    },
  };
}
