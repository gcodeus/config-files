/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { normalizeSupportedLocale } from "./popup/constants/locales.js";
import { getConstNotSyncing } from "./shared/constants/storageKeys.js";
import { localizePrivacyPolicy } from "./iframes/privacyPolicyCopy.js";

function resolveBrowserLocale() {
  return normalizeSupportedLocale(
    window.navigator.language || window.navigator.userLanguage,
  ) ?? "en";
}

async function resolvePrivacyPolicyLocale() {
  try {
    const result = await browser.storage.local.get(
      getConstNotSyncing.notSyncingState,
    );
    const state = result[getConstNotSyncing.notSyncingState] ?? {};
    const selected = state[getConstNotSyncing.extensionLanguage] ?? "auto";

    if (selected === "auto") return resolveBrowserLocale();
    return normalizeSupportedLocale(selected) ?? resolveBrowserLocale();
  } catch (error) {
    console.warn("[UnTrap] Unable to read the privacy notice locale", error);
    return resolveBrowserLocale();
  }
}

const locale = await resolvePrivacyPolicyLocale();
document.documentElement.lang = locale;
if (locale === "ar" || locale === "he") {
  document.documentElement.dir = "rtl";
} else {
  document.documentElement.removeAttribute("dir");
}

localizePrivacyPolicy(document, locale);
document.documentElement.removeAttribute("data-privacy-localization");

await import("./popup/screens/privacyPolicy/privacyPolicyForTab.js");

// Decorative symbols share the extension's outline icon set.
const { createOutlineIcon } = await import("./shared/ui/outlineIcons.js");
for (const slot of document.querySelectorAll("[data-privacy-icon]")) {
  slot.replaceChildren(createOutlineIcon(slot.dataset.privacyIcon));
}

// Reserve the actual footer height, including wrapped translations and safe areas.
const footer = document.querySelector(".privacy-button-container");
const reserveFooterSpace = () => document.documentElement.style.setProperty(
  "--privacy-footer-height", `${footer.getBoundingClientRect().height}px`,
);
new ResizeObserver(reserveFooterSpace).observe(footer);
reserveFooterSpace();
