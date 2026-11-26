/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/** Structural only: the caller owns the visibility predicate and all writes. */
export function createDependentSettingsGroup({ master, dependents, showDependents }) {
  const document = master.ownerDocument;
  const element = document.createElement('div');
  element.className = 'ut-settings-list ut-dependent-settings-group';
  const masterSurface = document.createElement('div');
  masterSurface.className = 'ut-dependent-settings-group__master';
  masterSurface.append(master);
  const region = document.createElement('div');
  region.className = 'ut-dependent-settings-group__region';
  const clip = document.createElement('div');
  clip.className = 'ut-dependent-settings-group__clip';
  const surface = document.createElement('div');
  surface.className = 'ut-settings-list ut-dependent-settings-group__children';
  surface.append(...dependents);
  clip.append(surface);
  region.append(clip);
  element.append(masterSurface, region);
  const masterControl = master.querySelector('input, select, button, textarea');
  function focusMaster() {
    if (masterControl && !masterControl.disabled) masterControl.focus({ preventScroll: true });
    else {
      masterSurface.tabIndex = -1;
      masterSurface.focus({ preventScroll: true });
    }
  }
  function setShowDependents(visible) {
    visible = Boolean(visible);
    if (!visible && region.contains(document.activeElement)) focusMaster();
    region.inert = !visible;
    region.setAttribute('aria-hidden', String(!visible));
    element.dataset.expanded = String(visible);
  }
  setShowDependents(showDependents);
  return { element, region, masterControl, focusMaster, setShowDependents };
}
