/** Pro metadata follows the same free-option policy as the background gate. */
import { isPlusRecommendedFreeOption, isPlusTweakFreeOption } from "../../shared/plus/plusAccessPolicy.js";

import { createOutlineIcon } from "../../shared/ui/outlineIcons.js";

export function appendPlusOptionMarker(title, optionId) {
  if (!optionId || isPlusRecommendedFreeOption(optionId) || isPlusTweakFreeOption(optionId)) return;
  const marker = document.createElement("span");
  marker.className = "optionPlusLock";
  marker.setAttribute("role", "img");
  marker.setAttribute("aria-label", "UnTrap Pro");
  marker.append(createOutlineIcon("lock"));
  title.append(marker);
}
