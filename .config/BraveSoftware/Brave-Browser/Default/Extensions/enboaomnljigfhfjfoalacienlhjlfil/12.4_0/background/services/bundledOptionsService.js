/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import "../../shared/options/optionsDomainV3Runtime.js";
import "../../shared/options/optionsBundleClient.js";
import { detectClientPlatform } from "../../shared/runtime/devicePlatform.js";

let loader;

function bundledLoader(browserApi) {
  loader ??= globalThis.OptionsBundleClient.createLoader({
    browserApi,
    runtime: globalThis.UnTrapShared.optionsDomainV3Runtime,
    productId: "untrap",
    gateCapabilityId: "untrap.runtime.managed",
    storageNamespace: "untrap_options_state",
  });
  return loader;
}

export async function loadBundledOptions(browserApi, { platform = detectClientPlatform() } = {}) {
  const catalog = await bundledLoader(browserApi).loadCatalog({
    locale: "en",
    platform,
  });

  return projectOptionsCatalog(catalog);
}

export function projectOptionsCatalog(catalog) {
  if (!catalog) throw new Error("options_runtime_catalog_missing");
  return {
    catalog,
    definitions: globalThis.OptionsBundleClient.createDefinitions(catalog),
    optionsVersion: catalog.catalogVersion,
    remoteOptionsData: globalThis.OptionsBundleClient.projectRuntimeData(catalog),
  };
}

export function resetBundledOptionsLoader() {
  loader?.resetCache();
  loader = undefined;
}
