/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// Each screen owns its selection and baseline. Late reads may never repaint a
// different selection, and replacements compare against the displayed snapshot.
export function createFilterEditor({ read, replace, add, render, setBusy }) {
  let generation = 0;
  let selectedKey = null;
  let baseline = null;
  let busy = false;
  let closed = false;

  async function load(key) {
    if (closed) return;
    const request = ++generation;
    selectedKey = key;
    baseline = null;
    busy = true;
    setBusy(true);
    try {
      const rules = await read(key);
      if (closed || request !== generation) return;
      if (!Array.isArray(rules) || rules.some(rule => typeof rule !== "string")) {
        throw new Error("storage_mutation_invalid_content_filter_rules");
      }
      baseline = [...rules];
      render([...rules]);
    } catch (error) {
      if (!closed && request === generation) throw error;
    } finally {
      if (!closed && request === generation) {
        busy = false;
        setBusy(baseline === null);
      }
    }
  }

  async function mutate(rules, adding) {
    if (closed || busy || baseline === null) throw new Error("content_filter_editor_not_ready");
    const request = generation;
    const key = selectedKey;
    busy = true;
    setBusy(true);
    try {
      if (adding) await add(key, rules);
      else await replace(key, rules, [...baseline]);
      if (!closed && request === generation) await load(key);
      return true;
    } catch (error) {
      if (!closed && selectedKey === key) throw error;
      return false;
    } finally {
      if (!closed && request === generation) {
        busy = false;
        setBusy(baseline === null);
      }
    }
  }

  return {
    load,
    save: rules => mutate(rules, false),
    add: rules => mutate(rules, true),
    close() { closed = true; generation++; baseline = null; },
  };
}
