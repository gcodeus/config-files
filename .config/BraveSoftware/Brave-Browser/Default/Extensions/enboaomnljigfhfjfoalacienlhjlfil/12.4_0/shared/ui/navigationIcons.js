/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createOutlineIcon } from './outlineIcons.js';

// Adapt known navigation meanings; branded logos and action glyphs are not replaced.
const meanings = Object.freeze({
  'fa-user': 'user', 'fa-cloud': 'cloud', 'fa-file-import': 'import',
  'fa-palette': 'palette', 'fa-globe': 'globe', 'fa-keyboard': 'keyboard',
  'fa-shapes': 'apps', 'fa-star': 'star', 'fa-message': 'message',
  'fa-table-columns': 'sidePanel', 'fa-clock-rotate-left': 'backup', 'fa-file-lines': 'document', 'fa-power-off': 'power',
  'fa-sliders': 'sliders', 'fa-up-right-from-square': 'external',
});
export function mountNavigationIcons(root) {
  root.querySelectorAll('.ut-icon-tile > i, .ut-navigation-card i, .featureNavigatorRowLeading > i, .ut-row__trailing > i.fa-up-right-from-square').forEach(icon => {
    if (icon.dataset.outlineMounted) return;
    const meaning = Object.entries(meanings).find(([name]) => icon.classList.contains(name))?.[1];
    if (!meaning) return;
    icon.classList.add('ut-outline-icon');
    icon.dataset.outlineMounted = 'true';
    icon.setAttribute('aria-hidden', 'true');
    icon.replaceChildren(createOutlineIcon(meaning, icon.ownerDocument));
  });
}
