/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { historicalFeatureNames } from "./featureSearchHistory.js";

// Search-only vocabulary. Match setting identities, not the user's query, so a
// synonym cannot broaden unrelated results or change a preference's identity.
export function getFeatureSearchAliases(localOptionId) {
  const tokens = new Set(String(localOptionId ?? "").toLowerCase().split("_"));
  const aliases = [...(historicalFeatureNames[localOptionId] ?? [])];
  if (tokens.has("grayscale")) aliases.push("greyscale", "black and white", "monochrome");
  if (tokens.has("avatar") || (tokens.has("profile") && tokens.has("pictures"))) {
    aliases.push("avatar", "profile picture", "profile pictures", "channel photo");
  }
  if (tokens.has("thumbnail")) aliases.push("thumbnails", "video preview image");
  if (tokens.has("font")) aliases.push("typeface", "font family", "font changer", "monospace");
  if (tokens.has("ads")) aliases.push("advertisements", "advertising");
  if (tokens.has("infinite") || tokens.has("infinity")) {
    aliases.push("infinite scrolling", "infinity scroll", "endless scrolling");
  }
  if (localOptionId === "untrap_redirect_home_to") {
    aliases.push("homepage routing", "home page destination", "start page");
  }
  return aliases;
}

export function getFeatureCategoryAliases(categoryId) {
  return categoryId === "homePage" ? ["homepage"] : [];
}
