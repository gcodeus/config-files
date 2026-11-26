/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createOutlineIcon } from "../../shared/ui/outlineIcons.js";

const t = (key) => globalThis.UnTrapUiCopy.get(key);
const summaryIcon = (name) => globalThis.UnTrapSummaryIcons.get(name);

const drawerItem = ({
  icon,
  label,
  route,
  section,
}) => /*html*/ `
  <button
    type="button"
    class="ut-list-row header-drawer-item"
    data-appearance="navigation"
    data-section="${section}"
    data-route="${route}"
  >
    <span class="ut-list-row__icon header-drawer-item-icon" aria-hidden="true">
      ${createOutlineIcon(icon).outerHTML}
    </span>
    <span class="ut-list-row__title header-drawer-item-label">${label}</span>
  </button>
`;

export const layoutTemplates = {
  getDefaultHeader: () => /*html*/ `
  <div class="header-container" data-section="focus">
    <div
      class="ut-header-nav ut-header-nav--compact ut-header-nav--menu ut-glass-surface"
      data-untrap-copy-aria="nav.focusNavigation"
      aria-label="${t("nav.focusNavigation")}"
    >
      <button
        type="button"
        class="ut-header-nav__item ut-header-nav__item--group-toggle header-menu-button"
        aria-label="${t("nav.focusNavigation")}"
        aria-haspopup="dialog"
        aria-controls="headerNavigationDrawer"
        aria-expanded="false"
      >
        <div class="ut-header-nav__item-inner">
          <i class="fa-solid fa-bars ut-header-nav__icon" aria-hidden="true"></i>
        </div>
      </button>
    </div>

    <div class="header-summary-cluster">
      <div
      class="ut-header-nav ut-segmented-control" data-content="icon" data-embedded="true"
      role="tablist"
        data-untrap-copy-aria="nav.summaryNavigation"
        aria-label="${t("nav.summaryNavigation")}"
      >
        <button
          type="button"
          class="ut-header-nav__item ut-header-nav__item--group-toggle header-summary-tab"
          data-section="summary"
          data-untrap-copy-tooltip="summary.keyInsights"
          data-untrap-copy-aria="summary.keyInsights"
          data-tooltip="${t("summary.keyInsights")}"
          data-route="summaryKeyInsightsScreen"
          role="tab"
          tabindex="0"
          aria-selected="false"
          aria-label="${t("summary.keyInsights")}"
        >
          <div class="ut-header-nav__item-inner">
            <div class="ut-header-nav__icon" data-summary-tab-icon="insights">
              ${summaryIcon("tabInsights")}
            </div>
          </div>
        </button>

        <button
          type="button"
          class="ut-header-nav__item header-summary-tab"
          data-section="summary"
          data-untrap-copy-tooltip="summary.timestamped"
          data-untrap-copy-aria="summary.timestamped"
          data-tooltip="${t("summary.timestamped")}"
          data-route="summaryTimestampsScreen"
          role="tab"
          tabindex="0"
          aria-selected="false"
          aria-label="${t("summary.timestamped")}"
        >
          <div class="ut-header-nav__item-inner">
            <div class="ut-header-nav__icon" data-summary-tab-icon="timestamps">
              ${summaryIcon("tabTimestamps")}
            </div>
          </div>
        </button>

        <button
          type="button"
          class="ut-header-nav__item header-summary-tab"
          data-section="summary"
          data-untrap-copy-tooltip="summary.topComments"
          data-untrap-copy-aria="summary.topComments"
          data-tooltip="${t("summary.topComments")}"
          data-route="summaryCommentsScreen"
          role="tab"
          tabindex="0"
          aria-selected="false"
          aria-label="${t("summary.topComments")}"
        >
          <div class="ut-header-nav__item-inner">
            <div class="ut-header-nav__icon" data-summary-tab-icon="comments">
              ${summaryIcon("tabComments")}
            </div>
          </div>
        </button>

        <button
          type="button"
          class="ut-header-nav__item header-summary-tab"
          data-section="summary"
          data-untrap-copy-tooltip="summary.transcript"
          data-untrap-copy-aria="summary.transcript"
          data-tooltip="${t("summary.transcript")}"
          data-route="summaryTranscriptScreen"
          role="tab"
          tabindex="0"
          aria-selected="false"
          aria-label="${t("summary.transcript")}"
        >
          <div class="ut-header-nav__item-inner">
            <div class="ut-header-nav__icon" data-summary-tab-icon="transcript">
              ${summaryIcon("tabTranscript")}
            </div>
          </div>
        </button>
      </div>

      <div
        class="header-summary-actions-slot"
        data-untrap-copy-aria="nav.summaryActions"
        aria-label="${t("nav.summaryActions")}"
      ></div>
    </div>

    <div class="header-home-controls-slot"></div>
    <div class="header-screen-title-slot"></div>

    <div
      class="ut-overlay header-drawer-layer"
      data-presentation="drawer"
      data-state="closed"
      aria-hidden="true"
      hidden
    >
      <button
        type="button"
        class="ut-overlay__backdrop header-drawer-backdrop"
        data-ut-overlay-dismiss
        tabindex="-1"
        aria-label="${t("common.close")}"
      ></button>
      <aside
        class="ut-surface header-drawer"
        id="headerNavigationDrawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="headerNavigationTitle"
        tabindex="-1"
      >
        <div class="ut-surface__header header-drawer-heading">
          <button type="button" class="header-drawer-brand untrap-app-launcher ut-focus-visible">
            <span class="ut-surface__title header-drawer-title" id="headerNavigationTitle">UnTrap</span>
          </button>
          <button
            type="button"
            class="ut-icon-button header-drawer-close"
            data-purpose="close"
            data-appearance="quiet"
            data-ut-overlay-close
            aria-label="${t("common.close")}"
          >
            ${createOutlineIcon("close").outerHTML}
          </button>
        </div>

        <div class="ut-surface__body header-drawer-body">
          <nav class="header-drawer-navigation" aria-label="${t("nav.focusNavigation")}">
            <section class="header-drawer-section">
              ${drawerItem({
                icon: "document",
                label: t("summary.name"),
                route: "summaryKeyInsightsScreen",
                section: "summary",
              })}
              ${drawerItem({
                icon: "focus",
                label: t("nav.focus"),
                route: "mainScreen",
                section: "focus",
              })}
              ${drawerItem({
                icon: "clock",
                label: t("nav.sessionFeatures"),
                route: "sessionFeaturesScreen",
                section: "focus",
              })}
              ${drawerItem({
                icon: "filter",
                label: t("nav.contentFilter"),
                route: "contentFilterScreen",
                section: "focus",
              })}
              ${drawerItem({
                icon: "shield",
                label: t("nav.bypassPrevention"),
                route: "bypassPreventionScreen",
                section: "focus",
              })}
              ${drawerItem({
                icon: "user",
                label: t("nav.profile"),
                route: "profileScreen",
                section: "focus",
              })}
              ${drawerItem({
                icon: "gear",
                label: t("nav.more"),
                route: "moreScreen",
                section: "focus",
              })}
            </section>
          </nav>

          <div class="header-drawer-plus">
            <button type="button" id="headerDrawerPlus" class="header-drawer-plus-action">
              <svg class="header-drawer-plus-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path fill="currentColor" d="m9 5 2.5 5.5L17 13l-5.5 2.5L9 21l-2.5-5.5L1 13l5.5-2.5L9 5Zm10-4 1.5 3.5L24 6l-3.5 1.5L19 11l-1.5-3.5L14 6l3.5-1.5L19 1Z"/>
              </svg>
              <span class="header-drawer-plus-copy">
                <span class="header-drawer-plus-title">UnTrap Pro</span>
                <span class="header-drawer-plus-description" data-untrap-copy-text="plus.sidebarDescription">${t("plus.sidebarDescription")}</span>
              </span>
              <svg class="header-drawer-plus-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m9 5 7 7-7 7"/></svg>
            </button>
          </div>
        </div>
      </aside>
    </div>
  </div>
  `,
};
