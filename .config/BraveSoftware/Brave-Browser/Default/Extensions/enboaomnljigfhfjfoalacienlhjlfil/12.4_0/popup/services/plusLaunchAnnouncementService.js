/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createPlusPromoFlow } from "../application/plusPromoFlow.js";
import { createPlusPromoDialogView } from "../application/plusPromoDialogView.js";
import { isBrowserSafari } from "../application/optionsCatalog.js";
import { appObject } from "../scripts/appVars.js";
import { browser } from "../../shared/globalHelpers.js";
import { PLUS_LAUNCH_CAMPAIGN_OUTCOMES, PLUS_COMMUNICATION } from "../../shared/plus/plusLaunchCampaignContract.js";
import { createDialogController } from "../../shared/ui/dialog.js";
import { messagingService } from "./messagingService.js";
import { nativeAppService } from "./nativeAppService.js";
import { getPlusLaunchAnnouncementCopy, getPlusExplanationCopy } from "./plusLaunchAnnouncementCopy.js";
import { PLUS_ANNOUNCEMENT_DESIGN_PREVIEW } from "./plusLaunchAnnouncementConfig.js";

export function resolvePlusLaunchAnnouncementCopy(locale) {
  return getPlusLaunchAnnouncementCopy(locale);
}
const startPlusPromoFlow = createPlusPromoFlow({
  isSafari: isBrowserSafari,
  openNativePlus: () => nativeAppService.open("plus"),
  requestPurchaseFlow: (context) => messagingService.openPlusPromo({
    ...(typeof context === "string" ? { plusFeature: context } : context),
    locale: appObject.app_language,
  }),
});

let activeDialog = null;
let claimedKind = null;
let presenting = false;
const previewKinds = [PLUS_COMMUNICATION.kinds.launch, PLUS_COMMUNICATION.kinds.explanation];
// Module lifetime is one popup opening. Never persist preview progress or reset
// the real campaign: reopening the popup starts the two-modal review again.
let previewIndex = 0;
async function claim() {
  claimedKind = null;
  if (PLUS_ANNOUNCEMENT_DESIGN_PREVIEW) {
    if (!activeDialog && !presenting) claimedKind = previewKinds[previewIndex] ?? null;
    return Boolean(claimedKind);
  }
  if (isBrowserSafari()) return false;
  try {
    const response = await messagingService.claimPlusLaunchCampaign();
    if (response?.show === true) claimedKind = response.kind;
  } catch (error) {
    console.error("Pro announcement claim failed:", error);
  }
  return Boolean(claimedKind);
}
function close({ immediate = false, reason = "programmatic" } = {}) {
  activeDialog?.close({ immediate, reason, restoreFocus: !immediate });
}
function canPresent() {
  // Only normal browsing/settings entry points; auth, blocking, checkout and
  // error surfaces retain priority. Retry on the next normal popup opening.
  return (PLUS_ANNOUNCEMENT_DESIGN_PREVIEW || document.documentElement.dataset.plusState !== "active") &&
    Boolean(document.querySelector("#mainScreen, #optionsScreen, #moreScreen, #contentFilterScreen, #sessionFeaturesScreen, #bypassPreventionScreen")) &&
    !Array.from(document.querySelectorAll('.ut-overlay, [role="alertdialog"]'))
      .some(element => !element.hidden && element.getClientRects().length > 0);
}
function track(event) {
  if (PLUS_ANNOUNCEMENT_DESIGN_PREVIEW) return;
  // Reuse the site's anonymous, bounded request counters. No identity, URL,
  // credentials or purchase-flow token is included; delivery never blocks UI.
  try {
    void fetch("https://untrap.app/api/analytics/plus-communication", {
      method: "POST", credentials: "omit", keepalive: true,
      referrerPolicy: "no-referrer", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, source: "extension" }),
    }).catch(() => {});
  } catch { /* Analytics is best effort, including when offline. */ }
}
async function show(kind = claimedKind) {
  if (!kind || presenting || activeDialog || !canPresent()) return null;
  if (PLUS_ANNOUNCEMENT_DESIGN_PREVIEW ? kind !== previewKinds[previewIndex] : isBrowserSafari()) return null;
  presenting = true;
  let shell;
  try {
    const explanation = kind === PLUS_COMMUNICATION.kinds.explanation;
    const copy = explanation ? getPlusExplanationCopy(appObject.app_language) : resolvePlusLaunchAnnouncementCopy(appObject.app_language);
    let whyLink;
    shell = createPlusPromoDialogView({
      eyebrow: copy.eyebrow, title: copy.title, cta: copy.cta, close: copy.close,
      scrollDescription: true,
      renderDescription(description) {
        description.classList.add("plusAnnouncementContent");
        const block = (text) => {
          const element = document.createElement("span");
          element.className = "plusAnnouncementBlock";
          element.textContent = text;
          return element;
        };
        if (explanation) {
          copy.paragraphs.forEach(paragraph => description.append(block(paragraph)));
        } else {
          const continuityTitle = document.createElement("strong");
          continuityTitle.textContent = copy.continuityTitle;
          whyLink = document.createElement("a");
          whyLink.className = "ut-link-button";
          whyLink.dataset.appearance = "inline";
          whyLink.href = PLUS_COMMUNICATION.articleUrl;
          whyLink.textContent = copy.why;
          const continuity = block("");
          continuity.append(continuityTitle, block(copy.continuityMessage));
          description.append(block(copy.message), continuity, whyLink);
        }
      },
    });
    // Recheck after composition and reserve atomically across popup windows.
    // This is immediately before display, never during startup classification.
    if (!canPresent()) { shell.overlay.remove(); return null; }
    if (!PLUS_ANNOUNCEMENT_DESIGN_PREVIEW) {
      const response = await messagingService.presentPlusLaunchCampaign(kind);
      if (response?.show !== true) { shell.overlay.remove(); return null; }
      // A higher-priority surface may have opened during the storage round trip.
      // Release the unused reservation so the next normal opening can show it.
      if (!canPresent()) {
        await messagingService.deferPlusLaunchCampaign(kind, response.presentedAt);
        shell.overlay.remove();
        return null;
      }
    }
    shell.overlay.dataset.plusPromoContext = explanation ? "launch_explanation" : "launch_announcement";
    if (!explanation) shell.overlay.dataset.plusPaywallType = "group_paywall";
    let completed = false;
    let viewed = false;
    const finish = (outcome, event, reason, action) => {
      if (completed) return;
      completed = true;
      shell.ctaButton.disabled = true;
      shell.cancelButton.disabled = true;
      whyLink?.setAttribute("aria-disabled", "true");
      track(event);
      // `present` already guarantees one-time delivery even if the popup closes
      // while these details are being saved (e.g. opening the article tab).
      if (!PLUS_ANNOUNCEMENT_DESIGN_PREVIEW) {
        void messagingService.completePlusLaunchCampaign(outcome, kind).catch(error => {
          console.error("Pro announcement completion failed:", error);
        });
      }
      controller.close({ reason });
      if (action) void Promise.resolve().then(action).catch(error => console.error("Pro announcement navigation failed:", error));
    };
    const dismiss = () => finish(PLUS_LAUNCH_CAMPAIGN_OUTCOMES.notNow,
      explanation ? "plus_explanation_dismiss" : "plus_launch_dismiss", "cancel");
    const controller = createDialogController({
      overlay: shell.overlay, surface: shell.surface, initialFocus: shell.ctaButton,
      removeOnClose: true,
      onStateChange({ state }) {
        if (state === "open" && !viewed) {
          viewed = true;
          track(explanation ? "plus_explanation_modal_view" : "plus_launch_modal_view");
        }
      },
      onDismiss: dismiss,
      onClosed({ reason }) {
        if (activeDialog === controller) activeDialog = null;
        const next = previewKinds[previewIndex];
        if (PLUS_ANNOUNCEMENT_DESIGN_PREVIEW && next &&
            !["pagehide", "visibility", "destroy"].includes(reason)) {
          // Wait until the previous overlay releases inert/focus/scroll locks.
          queueMicrotask(() => {
            if (document.visibilityState === "visible") {
              void show(next).catch(error =>
                console.error("Unable to show the next Pro announcement preview", error));
            }
          });
        }
      },
    });
    activeDialog = controller;
    shell.cancelButton.addEventListener("click", dismiss);
    const readArticle = () => finish(PLUS_LAUNCH_CAMPAIGN_OUTCOMES.readExplanation,
      explanation ? "plus_explanation_read_click" : "plus_launch_why_click", "article",
      () => browser.tabs.create({ url: PLUS_COMMUNICATION.articleUrl }));
    whyLink?.addEventListener("click", event => { event.preventDefault(); readArticle(); });
    shell.ctaButton.addEventListener("click", explanation ? readArticle : () => finish(
      PLUS_LAUNCH_CAMPAIGN_OUTCOMES.explorePlus, "plus_launch_explore_click", "cta",
      () => startPlusPromoFlow({ promoSource: "plus_launch_announcement", paywallType: "group_paywall", source: "plus_launch_announcement" }),
    ));
    if (PLUS_ANNOUNCEMENT_DESIGN_PREVIEW) previewIndex += 1;
    controller.open({ reason: "plus-communication" });
    return shell.overlay;
  } catch (error) {
    shell?.overlay.remove();
    console.error("Pro announcement presentation failed:", error);
    return null;
  } finally {
    presenting = false;
  }
}
async function showClaimed() {
  const kind = claimedKind;
  claimedKind = null;
  return await show(kind);
}
export const plusLaunchAnnouncementService = Object.freeze({ claim, close, show, showClaimed });
