/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { subscribeSummaryContext, resolveRuntimeTargetTabs, isRuntimeTarget, watchRuntimeTarget, isMissingRuntimeTarget } from "../application/appContext.js";
import { browser } from "../../shared/globalHelpers.js";
import { getConst } from "../../shared/constants/storageKeys.js";
import { LIFECYCLE_MESSAGES } from "../../shared/lifecycle/lifecycleConstants.js";
import { PLUS_LAUNCH_CAMPAIGN_MESSAGES } from "../../shared/plus/plusLaunchCampaignContract.js";
import {
  USER_AUTH_MESSAGE_ACTION,
  USER_AUTH_MESSAGE_COMMANDS,
} from "../../shared/auth/userAuthMessages.js";
import "../../shared/auth/summaryAuthMessages.js";
import { appObject } from "../scripts/appVars.js";
import { sendTabMessageForResponse } from "../application/tabMessageResponse.js";
import { withStartupDeadline } from "../application/startupRequest.js";
import {
  isRuntimeAcknowledged,
  isTransientRuntimeTransportError,
} from "../application/runtimeAcknowledgement.js";

export const messagingService = {
  claimPlusLaunchCampaign: async function () {
    return await browser.runtime.sendMessage({
      action: PLUS_LAUNCH_CAMPAIGN_MESSAGES.action,
      command: PLUS_LAUNCH_CAMPAIGN_MESSAGES.commands.claim,
    });
  },

  presentPlusLaunchCampaign: async function (kind) {
    return await browser.runtime.sendMessage({
      action: PLUS_LAUNCH_CAMPAIGN_MESSAGES.action,
      command: PLUS_LAUNCH_CAMPAIGN_MESSAGES.commands.present,
      kind,
    });
  },

  deferPlusLaunchCampaign: async function (kind, presentedAt) {
    return await browser.runtime.sendMessage({
      action: PLUS_LAUNCH_CAMPAIGN_MESSAGES.action,
      command: PLUS_LAUNCH_CAMPAIGN_MESSAGES.commands.defer,
      kind,
      presentedAt,
    });
  },

  completePlusLaunchCampaign: async function (outcome, kind) {
    return await browser.runtime.sendMessage({
      action: PLUS_LAUNCH_CAMPAIGN_MESSAGES.action,
      command: PLUS_LAUNCH_CAMPAIGN_MESSAGES.commands.complete,
      outcome,
      kind,
    });
  },

  checkPlusAccess: async function (intent, details = {}) {
    const contract = globalThis.UnTrapShared.plusAccessContract;
    return await browser.runtime.sendMessage({
      action: contract.messages.action,
      command: contract.messages.commands.check,
      intent,
      details,
    });
  },

  consumePlusNavigationIntent: async function () {
    const contract = globalThis.UnTrapShared.plusAccessContract;
    return await withStartupDeadline(() => browser.runtime.sendMessage({
      action: contract.messages.action,
      command: contract.messages.commands.consumeNavigation,
    }), { timeoutMs: 3_000, errorCode: "startup_navigation_timeout" });
  },

  openPlusPromo: async function (details = {}) {
    const contract = globalThis.UnTrapShared.plusAccessContract;
    return await browser.runtime.sendMessage({
      action: contract.messages.action,
      command: contract.messages.commands.openPromo,
      details,
    });
  },

  consumeSummaryAuthNavigationIntent: async function () {
    const contract = globalThis.UnTrapShared.summaryAuthMessages;
    return await withStartupDeadline(() => browser.runtime.sendMessage({
      action: contract.action,
      command: contract.commands.consumeNavigationIntent,
    }), { timeoutMs: 3_000, errorCode: "startup_navigation_timeout" });
  },

  userAuthLogin: async function ({ email, password }) {
    return await browser.runtime.sendMessage({
      action: USER_AUTH_MESSAGE_ACTION,
      command: USER_AUTH_MESSAGE_COMMANDS.login,
      email,
      password,
    });
  },

  userAuthSignup: async function ({ email, password }) {
    return await browser.runtime.sendMessage({
      action: USER_AUTH_MESSAGE_ACTION,
      command: USER_AUTH_MESSAGE_COMMANDS.signup,
      email,
      password,
    });
  },

  userAuthRequestEmailVerification: async function ({ email, password }) {
    return await browser.runtime.sendMessage({
      action: USER_AUTH_MESSAGE_ACTION,
      command: USER_AUTH_MESSAGE_COMMANDS.requestEmailVerification,
      email,
      password,
    });
  },

  userAuthConfirmEmailVerification: async function ({ challengeId, code }) {
    return await browser.runtime.sendMessage({
      action: USER_AUTH_MESSAGE_ACTION,
      command: USER_AUTH_MESSAGE_COMMANDS.confirmEmailVerification,
      challengeId,
      code,
    });
  },

  userAuthRequestPasswordReset: async function ({ email }) {
    return await browser.runtime.sendMessage({
      action: USER_AUTH_MESSAGE_ACTION,
      command: USER_AUTH_MESSAGE_COMMANDS.requestPasswordReset,
      email,
    });
  },

  userAuthLogout: async function () {
    return await browser.runtime.sendMessage({
      action: USER_AUTH_MESSAGE_ACTION,
      command: USER_AUTH_MESSAGE_COMMANDS.logout,
    });
  },

  userAuthStatus: async function () {
    return await browser.runtime.sendMessage({
      action: USER_AUTH_MESSAGE_ACTION,
      command: USER_AUTH_MESSAGE_COMMANDS.status,
    });
  },

  userAuthUpdatePassword: async function ({ currentPassword, newPassword }) {
    return await browser.runtime.sendMessage({
      action: USER_AUTH_MESSAGE_ACTION,
      command: USER_AUTH_MESSAGE_COMMANDS.updatePassword,
      currentPassword,
      newPassword,
    });
  },

  userAuthDeleteAccount: async function () {
    return await browser.runtime.sendMessage({
      action: USER_AUTH_MESSAGE_ACTION,
      command: USER_AUTH_MESSAGE_COMMANDS.deleteAccount,
    });
  },

  userAuthPaddleCheckout: async function () {
    return await browser.runtime.sendMessage({
      action: USER_AUTH_MESSAGE_ACTION,
      command: USER_AUTH_MESSAGE_COMMANDS.paddleCheckout,
    });
  },

  userAuthSummaryLimits: async function () {
    return await browser.runtime.sendMessage({
      action: USER_AUTH_MESSAGE_ACTION,
      command: USER_AUTH_MESSAGE_COMMANDS.summaryLimits,
    });
  },

  ensureRuntimeReady: async function ({ forceSnapshot = false } = {}) {
    return await withStartupDeadline(() => browser.runtime.sendMessage({
      action: forceSnapshot
        ? LIFECYCLE_MESSAGES.rebuildRuntimeSnapshot
        : LIFECYCLE_MESSAGES.ensureRuntimeReady,
    }), { errorCode: "runtime_readiness_timeout" });
  },

  getCurrentTab: async function () {
    return resolveRuntimeTargetTabs(browser, document);
  },

  getActiveTabId: async function () {
    const tabs = await this.getCurrentTab();

    return tabs[0]?.id;
  },

  getUrl: async function () {
    const { app_device } = appObject;
    const tabs = await withStartupDeadline(() => this.getCurrentTab(), {
      timeoutMs: 3_000,
      errorCode: "startup_tab_query_timeout",
    });

    const currentUrl = tabs[0]?.url
      ? tabs[0]?.url
      : app_device === "phone"
        ? "https://m.youtube.com/"
        : "https://www.youtube.com/";

    return currentUrl;
  },

  getPopupSummaryContext: async function () {
    const tabs = await withStartupDeadline(() => this.getCurrentTab(), {
      timeoutMs: 3_000, errorCode: "startup_tab_query_timeout",
    });
    const tab = tabs[0];
    if (!tab) return null;

    let pageContext = null;
    if (tab.id !== undefined) {
      try {
        pageContext = await sendTabMessageForResponse(browser, tab.id, {
          action: "getPopupSummaryContext",
        }, { frameId: 0, timeoutMs: 3_000 });
      } catch (_error) {
        // The tab URL and title remain a useful fallback while YouTube reloads.
      }
    }

    return {
      url: pageContext?.url ?? tab.url ?? "",
      tabId: tab.id,
      title: pageContext?.title ?? tab.title ?? "",
      duration: Number.isFinite(pageContext?.duration)
        ? Math.max(0, Math.floor(pageContext.duration))
        : 0,
    };
  },

  subscribePopupSummaryContext: listener => subscribeSummaryContext(browser, listener),

  seekActiveVideo: async function (seconds, expectedContext) {
    if (!Number.isFinite(seconds) || seconds < 0) return false;
    const tabId = await this.getActiveTabId();
    if (tabId === undefined) return false;
    if (expectedContext && tabId !== expectedContext.tabId) return false;
    try {
      const response = await browser.tabs.sendMessage(tabId, {
        action: "seekPopupSummaryTimestamp",
        seconds: Math.floor(seconds),
        videoId: expectedContext?.videoId,
      });
      return response?.ok === true;
    } catch (_error) {
      return false;
    }
  },

  resetSettingsSignal: async function () {
    const tabsId = await this.getActiveTabId();

    await browser.tabs.sendMessage(tabsId, {
      action: "resetSettingsSignal",
    });
  },

  setVideoQuality: async function (videoQuality) {
    const tabsId = await this.getActiveTabId();

    await browser.tabs.sendMessage(tabsId, {
      id: getConst.videoQuality,
      action: "setYoutubeVideoQuality",
      videoQuality,
    });
  },

  setNativeVideoPlayer: async function (checkedValue) {
    const tabsId = await this.getActiveTabId();

    await browser.tabs.sendMessage(tabsId, {
      id: getConst.showNativePlayer,
      action: "setNativeVideoPlayer",
      isShowNativeVideoPlayer: checkedValue,
    });
  },

  setVideoAutoPlay: async function (checkedValue) {
    const tabsId = await this.getActiveTabId();

    await browser.tabs.sendMessage(tabsId, {
      id: getConst.disableAutoplay,
      action: "setVideoAutoPlay",
      isDisableAutoPlay: checkedValue,
    });
  },

  skipYoutubeVideoAds: async function (checkedValue) {
    const tabsId = await this.getActiveTabId();

    await browser.tabs.sendMessage(tabsId, {
      id: getConst.skipVideoAds,
      action: "skipYoutubeVideoAds",
      isSkipVideoAds: checkedValue,
    });
  },

  addSummarizeButton: async function (checkedValue) {
    const tabsId = await this.getActiveTabId();

    await browser.tabs.sendMessage(tabsId, {
      id: getConst.addSummarizeButtonState,
      action: "addSummarizeButton",
      isAddSummarizeButton: checkedValue,
    });
  },

  sendApplyRuntimeSignal: async function (
    isNeedReload,
    { expectedRevision = null, reloadPopup = true, target = null, isCurrent = () => true } = {},
  ) {
    const tab = target ?? (await withStartupDeadline(() => this.getCurrentTab(), {
      timeoutMs: 3_000, errorCode: "startup_tab_query_timeout",
    }))[0];
    const supported = isRuntimeTarget(tab);
    if (!supported || !Number.isInteger(tab?.id)) {
      return { supported: false, delivered: false };
    }

    if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) {
      return { supported: true, delivered: false, error: "runtime_snapshot_revision_invalid" };
    }

    // Memory-only identity for a later explicit recovery click; never exported.
    const pageTarget = { id: tab.id, url: tab.url,
      ...(Number.isInteger(tab.windowId) ? { windowId: tab.windowId } : {}) };
    const lease = watchRuntimeTarget(browser, pageTarget);
    try {
      const accessFailure = async () => {
        try {
          const granted = await withStartupDeadline(() => browser.permissions?.contains({
            origins: [`${new URL(tab.url).origin}/*`],
          }), { timeoutMs: 1_000, errorCode: "runtime_site_access_timeout" });
          return granted === false ? "runtime_site_access_denied" : null;
        } catch (error) { return error?.message ?? "runtime_site_access_unavailable"; }
      };
      const denied = error => ({ supported: true, delivered: false, pageTarget, error });
      // Safari redacts tab URLs when access is revoked. Check the known site's
      // grant before treating that redaction as a navigation or a dormant page.
      const accessError = await accessFailure();
      if (accessError) return denied(accessError);
      const sameDocument = current => !lease.invalidated() && current?.url === tab.url &&
        (!Number.isInteger(tab.windowId) || current.windowId === tab.windowId);
      const readTarget = () => withStartupDeadline(() => browser.tabs.get(tab.id), {
        timeoutMs: 1_000, errorCode: "active_tab_response_timeout",
      });
      if (target) {
        try {
          if (!sameDocument(await readTarget())) return { supported: true, delivered: false, pendingReason: "target_changed" };
        } catch (error) {
          return { supported: true, delivered: false,
            ...(lease.invalidated() || isMissingRuntimeTarget(error) ? { pendingReason: "target_changed" } : {}),
            error: error.message };
        }
      }
      let response;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          response = await sendTabMessageForResponse(browser, tab.id, {
            action: "applyRuntime", expectedRevision,
          }, { frameId: 0 });
          break;
        } catch (error) {
          if (attempt === 0 && isTransientRuntimeTransportError(error)) {
            // Application is idempotent. Retry only the original tab, and only
            // while it still has the same page, never whichever tab is now active.
            await new Promise(resolve => setTimeout(resolve, 250));
            try {
              const current = await withStartupDeadline(() => browser.tabs.get(tab.id), {
                timeoutMs: 1_000, errorCode: "active_tab_response_timeout",
              });
              if (sameDocument(current) && !current.discarded) continue;
            } catch (_tabError) { /* Closed/replaced tabs cannot be retried. */ }
          }
          // A silent restored document is an unconfirmed delivery, not an apply
          // failure. Missing site access and active-document failures stay errors.
          const accessError = await accessFailure();
          if (accessError) return denied(accessError);
          let pendingReason = null;
          if (isTransientRuntimeTransportError(error) || error?.message === "active_tab_response_timeout") {
            try {
              const current = await readTarget();
              if (!sameDocument(current)) pendingReason = "target_changed";
              else if (current.active === false || current.discarded === true) {
                const granted = await withStartupDeadline(() => browser.permissions?.contains({
                  origins: [`${new URL(tab.url).origin}/*`],
                }), { timeoutMs: 1_000, errorCode: "runtime_site_access_timeout" });
                if (granted === true) pendingReason = "unavailable";
              }
            } catch (targetError) {
              if (lease.invalidated() || isMissingRuntimeTarget(targetError)) pendingReason = "target_changed";
              // Unknown access/identity is not proof of a dormant page.
            }
          }
          return {
            supported: true, delivered: false, pageTarget,
            ...(pendingReason ? { pendingReason } : {}),
            error: error?.message ?? "active_tab_unreachable",
          };
        }
      }

      // A reply from a navigated, closed or replaced document cannot confirm the
      // current target. Never look for a different tab with the same URL.
      const finalAccessError = await accessFailure();
      if (finalAccessError) return denied(finalAccessError);
      try {
        const current = await readTarget();
        // YouTube can keep its tab in "loading" while its current document
        // already answers applyRuntime. The acknowledgement proves that
        // document; only an identity change observed during this request
        // invalidates it. A loading flag alone is not a new document.
        if (!sameDocument(current)) {
          return { supported: true, delivered: false, pendingReason: "target_changed" };
        }
      } catch (error) {
        return { supported: true, delivered: false,
          ...(lease.invalidated() || isMissingRuntimeTarget(error) ? { pendingReason: "target_changed" } : {}),
          error: error.message };
      }

      if (isCurrent() && isNeedReload && isRuntimeAcknowledged(response, expectedRevision)) {
        await withStartupDeadline(() => browser.tabs.sendMessage(tab.id, {
          action: "activateAdditionalOptions",
        }, { frameId: 0 }), { timeoutMs: 5_000, errorCode: "active_tab_response_timeout" });
        if (reloadPopup && isCurrent() && !lease.invalidated()) location.reload();
      }
      return { supported: true, delivered: true, response, pageTarget };
    } finally { lease.dispose(); }
  },

  autoTheatherModeSignal: async function () {
    const tabsId = await this.getActiveTabId();

    await browser.tabs.sendMessage(tabsId, {
      action: "autoTheatherMode",
    });
  },

  autoShowChaptersSignal: async function () {
    const tabsId = await this.getActiveTabId();

    await browser.tabs.sendMessage(tabsId, {
      action: "autoShowChapters",
    });
  },

  startBlockTimerSignal: async function () {
    await browser.runtime.sendMessage({
      id: "untrap_extension_blockTime",
      action: "startBlockingExtension",
    });
  },

  startEnableTimerSignal: async function () {
    await browser.runtime.sendMessage({
      id: "untrap_extension_enableTime",
      action: "startEnableExtension",
    });
  },

  stopEnableTimerSignal: async function () {
    await browser.runtime.sendMessage({
      id: "untrap_extension_enableTime",
      action: "stopEnableTimer",
    });
  },

  stopBlockTimerSignal: async function () {
    await browser.runtime.sendMessage({
      id: "untrap_extension_blockTime",
      action: "stopBlockingTimer",
    });
  },

  stopEntryConfirmationTimeoutSessionSignal: async function () {
    const payload = {
      id: "untrap_stop_entry_session",
      session_action: "stopTimeoutSession",
    };

    await browser.runtime.sendMessage({
      action: "delegateToBackground",
      payload,
    });
  },

  startEntryConfirmationTimeoutSessionSignal: async function () {
    const payload = {
      id: "untrap_start_entry_session",
      session_action: "startTimeoutSession",
    };

    await browser.runtime.sendMessage({
      action: "delegateToBackground",
      payload,
    });
  },

  stopActiveSessionSignal: async function () {
    const payload = {
      id: "untrap_stop_active_session",
      session_action: "stopActiveSession",
    };

    await browser.runtime.sendMessage({
      action: "delegateToBackground",
      payload,
    });
  },

  startActiveSessionSignal: async function () {
    const payload = {
      id: "untrap_start_active_session",
      session_action: "startActiveSession",
    };

    await browser.runtime.sendMessage({
      action: "delegateToBackground",
      payload,
    });
  },

  stopBreakSessionSignal: async function () {
    const payload = {
      id: "untrap_stop_active_session",
      session_action: "stopABreakSession",
    };

    await browser.runtime.sendMessage({
      action: "delegateToBackground",
      payload,
    });
  },

  startBreakSessionSignal: async function () {
    const payload = {
      id: "untrap_start_active_session",
      session_action: "startBreakSession",
    };

    await browser.runtime.sendMessage({
      action: "delegateToBackground",
      payload,
    });
  },

  updateBlockEngineSignal: async function () {
    const tabsId = await this.getActiveTabId();

    await browser.tabs.sendMessage(tabsId, {
      id: "untrap_update_block_engine",
      action: "updateBlockEngine",
    });
  },
};
