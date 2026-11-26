/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createLifecycleCoordinator } from "../core/lifecycleCoordinator.js";
import { projectOptionsCatalog } from "../services/bundledOptionsService.js";
import { detectClientPlatform } from "../../shared/runtime/devicePlatform.js";

export async function assertOptionsUpdateClaim(view, claim, { includeRelease = true } = {}) {
  const meta = (await view.get(claim.metaStorageKey))[claim.metaStorageKey];
  if (meta?.installationId !== claim.installationId ||
      view.version([claim.metaStorageKey, "installationId"]) !== claim.installationVersion) {
    throw new Error("options_update_superseded");
  }
  if (includeRelease && claim.remoteStorageKey) {
    const current = (await view.get(claim.remoteStorageKey))[claim.remoteStorageKey];
    if (view.version([claim.remoteStorageKey]) !== claim.remoteVersion ||
        JSON.stringify(current) !== JSON.stringify(claim.remoteRecord)) {
      throw new Error("options_update_superseded");
    }
  }
}

export function createOptionsReleaseCommitter({
  repository, remoteStore, runtime, productId, gateCapabilityId, storageNamespace,
  clientVersion, resetOptionsLoader, defaultOptionOverrides = {},
  platform = detectClientPlatform(), clock = { now: () => Date.now() },
}) {
  if (!repository.transaction) throw new Error("options_update_transaction_required");

  return async function commitRelease({ staged, claim, meta }) {
    // Download/verify/materialize before taking the writer queue. Readiness below
    // only reads this immutable projection and the private buffered repository.
    const active = staged ? await remoteStore.prepareActivation(staged) : null;
    const source = remoteStore.sourceFor(active, { allowHydration: false });
    const manifest = await source.fetchManifest();
    const core = JSON.parse(await source.fetchArtifact({
      releaseId: manifest.releaseId, artifactPath: "core.json",
    }));
    let validationError;
    const client = runtime.createRuntime({
      productId, gateCapabilityId, storageNamespace,
      resolveEligibility: async () => ({ eligible: true, forced: true }),
      ...source,
      onError(error) { validationError = error; },
    });
    const catalog = await client.loadCatalog({ locale: core.localeFallback, platform });
    if (!catalog) throw validationError ?? new Error("options_runtime_catalog_invalid");
    const bundled = projectOptionsCatalog(catalog);

    return repository.transaction(async view => {
      await assertOptionsUpdateClaim(view, claim);
      if (active) await view.set({ [remoteStore.storageKey]: active });
      else await view.remove([remoteStore.storageKey]);
      const lifecycle = createLifecycleCoordinator({
        repository: view, loadOptions: async () => bundled,
        extensionVersion: clientVersion, defaultOptionOverrides, clock,
      });
      const ready = await lifecycle.ensureRuntimeReady({ forceSnapshot: true });
      await view.set({ [claim.metaStorageKey]: meta });
      // Fence old in-flight catalogs before journal admission. Readers queued
      // behind us see either the old state or the complete recovered new state.
      // Extra invalidation after an unadmitted write failure is harmless.
      resetOptionsLoader();
      return { active, ...ready };
    });
  };
}
