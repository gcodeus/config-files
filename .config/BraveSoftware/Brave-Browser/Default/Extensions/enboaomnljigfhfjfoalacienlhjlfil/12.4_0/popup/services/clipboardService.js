/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export async function copyTextToClipboard(
  text,
  { navigatorRef = globalThis.navigator } = {},
) {
  const clipboard = navigatorRef?.clipboard;
  if (typeof clipboard?.writeText !== "function") {
    throw new Error("clipboard_unavailable");
  }

  await clipboard.writeText(String(text ?? ""));
}
