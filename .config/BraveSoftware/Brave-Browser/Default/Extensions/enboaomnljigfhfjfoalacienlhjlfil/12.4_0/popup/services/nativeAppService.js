/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { browser } from "../../shared/globalHelpers.js";

const NATIVE_APPLICATION_ID = "application.id";
const DESTINATIONS = Object.freeze({
  account: Object.freeze({
    command: "openAccount",
    url: "untrapforyt://account",
  }),
  plus: Object.freeze({
    command: "openPlus",
    url: "untrapforyt://plus",
  }),
});

export const nativeAppService = Object.freeze({
  open: async function (destination) {
    const target = DESTINATIONS[destination];
    if (!target) {
      throw new Error("Unsupported native app destination");
    }

    const platformInfo = await browser.runtime.getPlatformInfo();

    if (platformInfo?.os !== "mac") {
      window.open(target.url);
      return { ok: true, opened: true };
    }

    const response = await browser.runtime.sendNativeMessage(
      NATIVE_APPLICATION_ID,
      { message: target.command },
    );

    if (response?.opened !== true) {
      throw new Error("Unable to open the UnTrap app");
    }

    return response;
  },
});
