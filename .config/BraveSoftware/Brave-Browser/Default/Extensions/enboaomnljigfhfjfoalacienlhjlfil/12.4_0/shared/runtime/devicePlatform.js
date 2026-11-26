/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export function detectClientPlatform(environment = globalThis.navigator) {
  const agent = String(environment?.userAgent ?? "");
  const touchPoints = Number(environment?.maxTouchPoints ?? 0);
  const iPadDesktopMode = environment?.platform === "MacIntel" && touchPoints > 1;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(agent) || iPadDesktopMode
    ? "mobile"
    : "desktop";
}
