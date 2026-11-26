/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import "../../shared/options/optionsDomainV3Runtime.js";
import "../../shared/options/optionsBundleClient.js";

export const OPTIONS_DOMAIN_V3_GATE_CAPABILITY = "untrap.runtime.managed";
export const SHORTS_HIDE_EVERYWHERE_CAPABILITY =
  "youtube.shorts.hide_everywhere";

export function createOptionsDomainV3CapabilityService({
  browserApi = globalThis.browser ?? globalThis.chrome,
} = {}) {
  let loader;
  function getLoader() {
    loader ??= globalThis.OptionsBundleClient.createLoader({
      browserApi,
      runtime: globalThis.UnTrapShared.optionsDomainV3Runtime,
      productId: "untrap",
      gateCapabilityId: OPTIONS_DOMAIN_V3_GATE_CAPABILITY,
      storageNamespace: "untrap_options_state",
    });
    return loader;
  }
  return Object.freeze({
    resolveCapability: (capabilityId, value) =>
      getLoader().resolveCapability(capabilityId, value),
    resolveBinding: (bindingId, value) =>
      getLoader().resolveBinding(bindingId, value),
    loadCatalog: (options) => getLoader().loadCatalog(options),
    resolveBooleanPlan: (capabilityId, value) =>
      getLoader().resolveCapability(capabilityId, Boolean(value)),
    async resolveBooleanPatch(capabilityId, value) {
      const plan = await getLoader().resolveCapability(
        capabilityId,
        Boolean(value),
      );
      if (!plan) return null;
      return Object.fromEntries(
        plan.operations.map((operation) => [
          operation.path[operation.path.length - 1],
          operation.value,
        ]),
      );
    },
    resetCache() {
      loader?.resetCache();
      loader = undefined;
    },
  });
}

export const optionsDomainV3Service = createOptionsDomainV3CapabilityService();

export function sameOptionsCatalogValue(left, right) {
  if (left === right) return true;
  if (!left || !right || typeof left !== "object" || typeof right !== "object" ||
      Array.isArray(left) !== Array.isArray(right)) return false;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every(key =>
    Object.hasOwn(right, key) && sameOptionsCatalogValue(left[key], right[key]));
}

export function mergeOptionsDomainV3Catalog(
  current,
  entries,
  { releaseId = null, replaceManaged = false } = {},
) {
  const next = {
    desktop: structuredClone(current?.desktop ?? []),
    mobile: structuredClone(current?.mobile ?? []),
  };
  const desired = new Set();
  for (const entry of entries ?? []) {
    for (const platform of ["desktop", "mobile"]) {
      const styles = entry.stylesByPlatform?.[platform];
      const hasDefault = entry.defaultsByPlatform?.[platform] !== undefined ||
        entry.defaultsByPlatform?.all !== undefined;
      if (Array.isArray(styles) && (styles.length || hasDefault)) {
        desired.add(`${platform}\0${entry.localOptionId}`);
      }
    }
  }
  if (replaceManaged) {
    for (const platform of ["desktop", "mobile"]) {
      next[platform] = next[platform].flatMap((candidate) => {
        if (
          candidate.options_domain_v3_managed !== true ||
          desired.has(`${platform}\0${candidate.settings_id}`)
        ) return [candidate];
        return candidate.options_domain_v3_base === null
          ? []
          : [structuredClone(candidate.options_domain_v3_base)];
      });
    }
  }
  for (const entry of entries ?? []) {
    for (const platform of ["desktop", "mobile"]) {
      const styles = entry.stylesByPlatform?.[platform];
      if (!Array.isArray(styles)) continue;
      const hasDefault = entry.defaultsByPlatform?.[platform] !== undefined ||
        entry.defaultsByPlatform?.all !== undefined;
      if (!styles.length && !hasDefault) continue;
      const managedRelations = (entry.effectRelations ?? []).filter(
        (relation) => relation.platform === "all" || relation.platform === platform,
      );
      const target = next[platform];
      const index = target.findIndex(
        (candidate) => candidate.settings_id === entry.localOptionId,
      );
      const existing = index >= 0 ? target[index] : null;
      // Startup reconciles the runtime catalog, whose projection omits entries
      // without CSS. Defaults/flags are seeded separately by optionsFlow. Adding
      // empty placeholders here makes every readiness pass remove them again,
      // causing an unnecessary page apply on each restored App Mode startup.
      if (replaceManaged && !existing && !styles.length) continue;
      const base = existing?.options_domain_v3_managed === true
        ? existing.options_domain_v3_base
        : existing ? structuredClone(existing) : null;
      const sameAsExisting = existing &&
        sameOptionsCatalogValue(existing.styles, styles) &&
        sameOptionsCatalogValue(existing.managed_relations ?? [], managedRelations);
      if (sameAsExisting && existing.options_domain_v3_managed !== true) continue;
      if (
        base &&
        sameOptionsCatalogValue(base.styles, styles) &&
        sameOptionsCatalogValue(base.managed_relations ?? [], managedRelations)
      ) {
        target[index] = structuredClone(base);
        continue;
      }
      const overlay = {
        settings_id: entry.localOptionId,
        is_mobile: platform === "mobile" ? 1 : 0,
        styles: structuredClone(styles),
        managed_relations: structuredClone(managedRelations),
        options_domain_v3_managed: true,
        options_domain_v3_release_id: releaseId,
        options_domain_v3_binding_id: entry.bindingId,
        options_domain_v3_base: base,
      };
      if (index >= 0) target[index] = { ...target[index], ...overlay };
      else target.push(overlay);
    }
  }
  return next;
}
