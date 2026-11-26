/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// Generated shared runtime (runtime/behaviorHost.js); edit shared sources and run scripts/sync_shared_extension_runtime.py --write.

(function installBehaviorHost(root) {
  function observed({ createLifecycleScope, id, optionIDs, scan, shadowHosts = [] }) {
    const scope = createLifecycleScope({ featureId: id });
    const owned = new Map(), roots = new Map();
    const pendingElements = new Set();
    let flags = {}, active = false, rootID = 0;
    function restore(element, entries) {
      for (const [property, entry] of entries) {
        if (element.style.getPropertyValue(property) !== entry.value || element.style.getPropertyPriority(property) !== 'important') continue;
        if (entry.original) element.style.setProperty(property, entry.original, entry.priority);
        else element.style.removeProperty(property);
      }
    }
    function clear() {
      scope.cancel('animationFrame', 'scan');
      for (const key of roots.values()) scope.cancel('observer', key);
      roots.clear();
      for (const [element, entries] of owned) restore(element, entries);
      owned.clear();
    }
    function observe(target) {
      if (roots.has(target)) return;
      const key = `root-${++rootID}`;
      roots.set(target, key);
      scope.observe(key, new MutationObserver(schedule), target, { childList: true, subtree: true, characterData: true });
    }
    function reconcile() {
      if (!active || scope.isDisposed) return;
      const desired = new Map();
      const affect = (element, property = 'display', value = 'none') => {
        if (!element?.style) return;
        if (!desired.has(element)) desired.set(element, new Map());
        desired.get(element).set(property, value);
      };
      for (const selector of shadowHosts) for (const host of document.querySelectorAll(selector)) {
        if (host.shadowRoot) observe(host.shadowRoot);
        else if (host.localName.includes('-') && root.customElements && !root.customElements.get(host.localName) && !pendingElements.has(host.localName)) {
          pendingElements.add(host.localName);
          void root.customElements.whenDefined(host.localName).then(schedule);
        }
      }
      for (const [target, key] of roots) if (target.host && !target.host.isConnected) {
        scope.cancel('observer', key); roots.delete(target);
      }
      scan(flags, affect);
      for (const [element, entries] of owned) {
        const unused = new Map([...entries].filter(([property]) => !desired.get(element)?.has(property)));
        restore(element, unused);
        for (const property of unused.keys()) entries.delete(property);
        if (!entries.size) owned.delete(element);
      }
      for (const [element, entries] of desired) for (const [property, value] of entries) {
        if (!owned.has(element)) owned.set(element, new Map());
        if (!owned.get(element).has(property)) owned.get(element).set(property, {
          original: element.style.getPropertyValue(property), priority: element.style.getPropertyPriority(property), value });
        owned.get(element).get(property).value = value;
        if (element.style.getPropertyValue(property) !== value || element.style.getPropertyPriority(property) !== 'important')
          element.style.setProperty(property, value, 'important');
      }
    }
    function schedule() { if (active) scope.animationFrame('scan', reconcile); }
    return {
      update(next) {
        flags = next;
        active = optionIDs.some(id => flags[id] === true);
        if (!active) { clear(); return; }
        observe(document);
        reconcile();
      },
      dispose() { active = false; clear(); scope.dispose(); }
    };
  }
  function install(definition) {
    let instance, unsubscribe, hidden = false;
    const scope = root.SocialFocusContentRuntime.createLifecycleScope({ featureId: `${definition.id}Entry` });
    function apply(snapshot = root.runtimeSnapshotService.getCurrent()) {
      if (hidden) return;
      const flags = snapshot?.flags ?? {};
      const enabled = document.documentElement?.getAttribute('socialFocus_global_enable') !== 'false' &&
        flags[`socialFocus_${definition.siteID}_master_toggle`] !== true;
      instance ??= definition.create(root.SocialFocusContentRuntime);
      instance.update(enabled ? flags : {});
    }
    function start() {
      hidden = false;
      unsubscribe ??= root.runtimeSnapshotService.subscribe(apply);
      void root.runtimeSnapshotService.ready.then(() => { if (!hidden) apply(); });
    }
    for (const name of definition.legacyEntryPoints ?? []) root[name] = () => apply();
    scope.observe('enabled', new MutationObserver(() => apply()), document,
      { attributes: true, subtree: true, attributeFilter: ['socialfocus_global_enable'] });
    scope.listen('pagehide', window, 'pagehide', () => {
      hidden = true; unsubscribe?.(); unsubscribe = null; instance?.dispose(); instance = null;
    });
    scope.listen('pageshow', window, 'pageshow', start);
    start();
  }
  root.UnTrapGroupBehaviorHost = Object.freeze({ observed, install });
})(globalThis);
