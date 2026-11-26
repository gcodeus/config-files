/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export { detectClientPlatform as detectSettingsSyncPlatform } from "../runtime/devicePlatform.js";

export const SETTINGS_SYNC_SCHEMA_VERSION = 2;

function isObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function clone(value) {
  return value === undefined ? undefined : structuredClone(value);
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (!isObject(value)) return value;
  return Object.fromEntries(
    Object.keys(value).sort().map((key) => [key, canonical(value[key])]),
  );
}

function sameValue(left, right) {
  return JSON.stringify(canonical(left)) === JSON.stringify(canonical(right));
}

function readPath(root, path) {
  let current = root;
  for (const part of path) {
    if (!isObject(current) || !Object.hasOwn(current, part)) {
      return { present: false, value: undefined };
    }
    current = current[part];
  }
  return { present: true, value: current };
}

function writePath(root, path, value) {
  let current = root;
  for (const part of path.slice(0, -1)) {
    if (!isObject(current[part])) current[part] = {};
    current = current[part];
  }
  current[path.at(-1)] = clone(value);
}

function deletePath(root, path) {
  let current = root;
  for (const part of path.slice(0, -1)) {
    if (!isObject(current?.[part])) return;
    current = current[part];
  }
  delete current[path.at(-1)];
}

export function createSettingsSyncDescriptors({ catalog, systemBuckets = [] }) {
  if (!catalog || !Array.isArray(catalog.bindings)) {
    throw new Error("cloud_sync_catalog_invalid");
  }
  const entryByBinding = new Map(
    (catalog.catalogEntries ?? []).map((entry) => [entry.bindingId, entry]),
  );
  const descriptors = [];
  for (const binding of catalog.bindings) {
    const defaults = binding.defaultsByPlatform ?? {};
    const platforms = new Set();
    if (Object.hasOwn(defaults, "all")) {
      platforms.add("desktop");
      platforms.add("mobile");
    }
    for (const platform of ["desktop", "mobile"]) {
      if (Object.hasOwn(defaults, platform)) platforms.add(platform);
    }
    if (!platforms.size || !Array.isArray(binding.storage?.path)) continue;
    descriptors.push({
      id: binding.id,
      kind: "option",
      path: [...binding.storage.path],
      platforms,
      defaults: clone(defaults),
      controlType: entryByBinding.get(binding.id)?.controlType ?? "unknown",
    });
  }
  for (const bucket of systemBuckets) {
    descriptors.push({
      id: `system:${bucket}`,
      kind: "system",
      path: [bucket],
      platforms: new Set(["desktop", "mobile"]),
    });
  }
  return descriptors;
}

function defaultValue(descriptor, platform) {
  if (Object.hasOwn(descriptor.defaults ?? {}, platform)) {
    return clone(descriptor.defaults[platform]);
  }
  return clone(descriptor.defaults?.all);
}

export function collectSettingsSyncValues({
  store,
  descriptors,
  platform,
  optionsStorageKey,
  systemStorageKey,
  filterValue = (value) => value,
}) {
  const values = {};
  for (const descriptor of descriptors) {
    if (!descriptor.platforms.has(platform)) continue;
    const root = descriptor.kind === "option"
      ? store[optionsStorageKey]
      : store[systemStorageKey];
    const resolved = readPath(root, descriptor.path);
    const raw = resolved.present
      ? resolved.value
      : descriptor.kind === "option"
        ? defaultValue(descriptor, platform)
        : undefined;
    if (raw === undefined) continue;
    const filtered = descriptor.kind === "option"
      ? clone(raw)
      : filterValue(clone(raw));
    if (filtered !== undefined) values[descriptor.id] = filtered;
  }
  return values;
}

export function diffSettingsSyncValues(current, baseline, { forceFull = false } = {}) {
  const operations = [];
  for (const [bindingId, value] of Object.entries(current)) {
    if (forceFull || !Object.hasOwn(baseline, bindingId) || !sameValue(value, baseline[bindingId])) {
      operations.push({ action: "set", binding_id: bindingId, value: clone(value) });
    }
  }
  for (const bindingId of Object.keys(baseline)) {
    if (!Object.hasOwn(current, bindingId)) {
      operations.push({ action: "remove", binding_id: bindingId });
    }
  }
  return operations;
}

export function validateSettingsSyncSnapshot(value, platform) {
  if (
    !isObject(value) ||
    value.schema_version !== SETTINGS_SYNC_SCHEMA_VERSION ||
    value.platform !== platform ||
    !Number.isSafeInteger(value.revision) ||
    value.revision < 0 ||
    typeof value.cross_platform_enabled !== "boolean" ||
    !isObject(value.entries)
  ) {
    throw new Error("cloud_sync_invalid_payload");
  }
  for (const [bindingId, entry] of Object.entries(value.entries)) {
    if (
      !bindingId ||
      !isObject(entry) ||
      !Number.isSafeInteger(entry.revision) ||
      entry.revision < 0 ||
      (entry.deleted !== true && !Object.hasOwn(entry, "value"))
    ) {
      throw new Error("cloud_sync_invalid_payload");
    }
  }
  return clone(value);
}

export function applySettingsSyncSnapshot({
  store,
  snapshot,
  descriptors,
  platform,
  optionsStorageKey,
  systemStorageKey,
  ignoreBindingIds = new Set(),
}) {
  const byId = new Map(descriptors.map((descriptor) => [descriptor.id, descriptor]));
  const options = clone(store[optionsStorageKey] ?? {});
  const system = clone(store[systemStorageKey] ?? {});
  let optionsChanged = false;
  let systemChanged = false;
  for (const [bindingId, entry] of Object.entries(snapshot.entries)) {
    if (ignoreBindingIds.has(bindingId)) continue;
    const descriptor = byId.get(bindingId);
    if (!descriptor || !descriptor.platforms.has(platform)) continue;
    const root = descriptor.kind === "option" ? options : system;
    const previous = readPath(root, descriptor.path);
    if (entry.deleted === true) {
      if (previous.present) {
        deletePath(root, descriptor.path);
        if (descriptor.kind === "option") optionsChanged = true;
        else systemChanged = true;
      }
      continue;
    }
    if (!previous.present || !sameValue(previous.value, entry.value)) {
      writePath(root, descriptor.path, entry.value);
      if (descriptor.kind === "option") optionsChanged = true;
      else systemChanged = true;
    }
  }
  return {
    patch: {
      ...(optionsChanged ? { [optionsStorageKey]: options } : {}),
      ...(systemChanged ? { [systemStorageKey]: system } : {}),
    },
    changed: optionsChanged || systemChanged,
  };
}

export function baselineFromSettingsSyncSnapshot(snapshot, descriptors = null) {
  const known = Array.isArray(descriptors)
    ? new Set(descriptors.map((descriptor) => descriptor.id))
    : null;
  return Object.fromEntries(
    Object.entries(snapshot.entries)
      .filter(([bindingId, entry]) =>
        entry.deleted !== true && (!known || known.has(bindingId)),
      )
      .map(([bindingId, entry]) => [bindingId, clone(entry.value)]),
  );
}

function safeErrorCode(error) {
  return typeof error?.message === "string" && error.message
    ? error.message.slice(0, 120)
    : "cloud_sync_failed";
}

function createRecoveryReviewToken() {
  if (typeof globalThis.crypto?.getRandomValues !== "function") throw new Error("cloud_sync_crypto_unavailable");
  return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, "0")).join("");
}

export function createSettingsSyncV2Coordinator({
  repository, fetchSnapshot, mergeSnapshot, loadCatalog, getContext, createMeta,
  scheduleRetry, retryDelay, rebuildRuntimeSnapshot, platform,
  optionsStorageKey, systemStorageKey, systemBuckets, localStorageKey,
  lastSyncKey, metaStorageKey, filterValue,
  sessionPaths, getCatalogGeneration = () => 0,
  getIgnoredRemoteBindingIds = () => new Set(),
  prepareRelatedSettings = () => ({}),
  clock = { now: () => Date.now() },
}) {
  if (typeof repository.transaction !== "function" || !sessionPaths?.length) {
    throw new Error("cloud_sync_transaction_boundary_required");
  }
  let queue = Promise.resolve();
  let recoveryReview = null;
  const metaFrom = store => createMeta(store[metaStorageKey]);
  const requiresRecovery = (meta, uuid) => meta.userUuid !== uuid &&
    (Boolean(meta.userUuid) || ["push", "cross-platform"].includes(meta.pendingOperation));
  const pathFor = descriptor => [
    descriptor.kind === "option" ? optionsStorageKey : systemStorageKey,
    ...descriptor.path,
  ];
  const collect = (store, descriptors) => collectSettingsSyncValues({
    store, descriptors, platform, optionsStorageKey, systemStorageKey, filterValue,
  });
  const ownsBaseline = (meta, uuid) => meta.syncSchemaVersion === SETTINGS_SYNC_SCHEMA_VERSION &&
    meta.platform === platform && meta.userUuid === uuid && isObject(meta.baseline);
  function activeBaseline(meta, uuid, descriptors) {
    if (!ownsBaseline(meta, uuid)) return {};
    const active = new Set(descriptors.filter(d => d.platforms.has(platform)).map(d => d.id));
    return Object.fromEntries(Object.entries(meta.baseline).filter(([id]) => active.has(id)));
  }
  function rejection(claim, store, view) {
    const context = getContext(store);
    if (!context.eligible || context.uuid !== claim.uuid ||
      sessionPaths.some((path, index) => view.version(path) !== claim.sessionVersions[index])) {
      return "session_changed";
    }
    if (getCatalogGeneration() !== claim.catalogGeneration) return "catalog_changed";
    return null;
  }
  function sessionClaim(store, view) {
    return {
      uuid: getContext(store).uuid,
      sessionId: getContext(store).sessionId,
      catalogGeneration: getCatalogGeneration(),
      sessionVersions: sessionPaths.map(path => view.version(path)),
    };
  }
  function captureSession() {
    return repository.transaction(async view => {
      const store = await view.getAll();
      return sessionClaim(store, view);
    });
  }
  function requestGuard(claim) {
    let observedSessionId = claim.sessionId;
    return Object.freeze({
      assertIdentity(identity) {
        if (identity.uuid !== claim.uuid || identity.product !== "untrap" ||
          (observedSessionId && identity.sessionId !== observedSessionId)) {
          throw new Error("cloud_sync_session_changed");
        }
        observedSessionId = identity.sessionId;
      },
      async assertCurrent() {
        await repository.transaction(async view => {
          const reason = rejection(claim, await view.getAll(), view);
          if (reason) throw new Error(`cloud_sync_${reason}`);
        });
      },
    });
  }
  async function capture(expected) {
    const initial = await repository.transaction(async view => {
      const store = await view.getAll();
      if (!getContext(store).eligible) return { skipped: { synced: false, reason: "not_eligible" } };
      const reason = rejection(expected, store, view);
      if (reason) return { skipped: { synced: false, reason } };
      // Unsent values may lack an owner or belong to a previous account.
      // Preserve them until the current account explicitly chooses a destination.
      if (requiresRecovery(metaFrom(store), expected.uuid)) return { skipped: { synced: false, reason: "recovery_required" } };
      return expected;
    });
    if (initial.skipped) return initial;
    // The Options loader owns its cache. Re-read on each operation, outside the
    // commit boundary, and fence against a release replacement while it awaits.
    const descriptors = createSettingsSyncDescriptors({ catalog: await loadCatalog(), systemBuckets });
    return repository.transaction(async view => {
      const store = await view.getAll();
      const reason = rejection(initial, store, view);
      if (reason) return { skipped: { synced: false, reason } };
      if (requiresRecovery(metaFrom(store), initial.uuid)) return { skipped: { synced: false, reason: "recovery_required" } };
      const meta = metaFrom(store);
      if (meta.userUuid === initial.uuid && meta.recoveryChoice === "cloud" &&
          new Set(getIgnoredRemoteBindingIds({ store, descriptors })).size) {
        return { skipped: { synced: false, reason: "recovery_protected" } };
      }
      return { ...initial, descriptors, values: collect(store, descriptors), meta: metaFrom(store), generation: view.version([]) };
    });
  }
  async function saveFailure(claim, operation, error, desiredCrossPlatform) {
    const requestRejected = error?.status === 413;
    const nextRetryAt = await repository.transaction(async view => {
      const store = await view.getAll();
      if (rejection(claim, store, view)) return null;
      const meta = metaFrom(store);
      const owned = meta.userUuid === claim.uuid ? meta : createMeta();
      const retryCount = owned.retryCount + 1;
      const nextRetryAt = clock.now() + retryDelay(retryCount);
      const preservePending = operation === "pull" && ["push", "cross-platform"].includes(owned.pendingOperation);
      await view.set({ [metaStorageKey]: createMeta({
        ...owned, userUuid: claim.uuid, platform,
        pendingOperation: preservePending ? owned.pendingOperation : operation,
        desiredCrossPlatform: preservePending ? owned.desiredCrossPlatform : desiredCrossPlatform ?? null,
        retryCount, nextRetryAt: requestRejected ? 0 : nextRetryAt,
        retryBlocked: requestRejected, lastError: safeErrorCode(error),
      }) });
      return requestRejected ? null : nextRetryAt;
    });
    if (nextRetryAt !== null) {
      try { await scheduleRetry(nextRetryAt); } catch { /* Durable pending work is retried on startup. */ }
    }
  }
  function commitSnapshot(claim, snapshot, direction, operations, crossPlatformEnabled) {
    return repository.transaction(async view => {
      const store = await view.getAll();
      const reason = rejection(claim, store, view);
      if (reason) return { synced: false, reason };
      const meta = metaFrom(store);
      if (ownsBaseline(meta, claim.uuid) && snapshot.revision < meta.revision) {
        return { synced: false, reason: "obsolete_response" };
      }
      const replaceFromCloud = claim.meta.userUuid === claim.uuid && claim.meta.recoveryChoice === "cloud";
      if (direction === "pull" && snapshot.revision === 0 && !Object.keys(snapshot.entries).length && !ownsBaseline(meta, claim.uuid) && !replaceFromCloud) {
        return { bootstrap: true };
      }
      // "Use cloud" is an explicit replacement. Missing compatible values use
      // defaults instead of silently uploading the unowned local values later.
      const appliedSnapshot = replaceFromCloud ? {
        ...snapshot, entries: {
          ...Object.fromEntries(claim.descriptors.filter(d => d.platforms.has(platform))
            .map(d => [d.id, { deleted: true, revision: snapshot.revision }])),
          ...snapshot.entries,
        },
      } : snapshot;
      const current = collect(store, claim.descriptors);
      const ignored = new Set(getIgnoredRemoteBindingIds({ store, descriptors: claim.descriptors }));
      if (replaceFromCloud && ignored.size) return { synced: false, reason: "recovery_protected" };
      for (const descriptor of claim.descriptors) {
        if (view.version(pathFor(descriptor)) > claim.generation ||
          Object.hasOwn(current, descriptor.id) !== Object.hasOwn(claim.values, descriptor.id) ||
          !sameValue(current[descriptor.id], claim.values[descriptor.id])) ignored.add(descriptor.id);
      }
      // The saved baseline survives worker restarts. A pull cannot acknowledge
      // or discard local values that have never reached the server.
      if (direction === "pull" && ownsBaseline(claim.meta, claim.uuid)) {
        for (const operation of diffSettingsSyncValues(claim.values, activeBaseline(claim.meta, claim.uuid, claim.descriptors))) {
          ignored.add(operation.binding_id);
        }
      }
      const applied = applySettingsSyncSnapshot({
        store, snapshot: appliedSnapshot, descriptors: claim.descriptors, platform,
        optionsStorageKey, systemStorageKey, ignoreBindingIds: ignored,
      });
      const activeDescriptors = claim.descriptors.filter(d => d.platforms.has(platform));
      const activeIds = new Set(activeDescriptors.map(d => d.id));
      const baseline = {
        ...Object.fromEntries(Object.entries(ownsBaseline(meta, claim.uuid) ? meta.baseline : {}).filter(([id]) => !activeIds.has(id))),
        ...baselineFromSettingsSyncSnapshot(appliedSnapshot, activeDescriptors),
      };
      for (const descriptor of activeDescriptors) {
        if (descriptor.kind === "option" && appliedSnapshot.entries[descriptor.id]?.deleted === true) {
          const value = defaultValue(descriptor, platform);
          if (value !== undefined) baseline[descriptor.id] = value;
        }
      }
      const nextMeta = createMeta({
        syncSchemaVersion: SETTINGS_SYNC_SCHEMA_VERSION, revision: snapshot.revision,
        platform, userUuid: claim.uuid, crossPlatformEnabled: snapshot.cross_platform_enabled,
        baseline, lastSuccessAt: clock.now(),
      });
      const afterValues = collect({ ...store, ...applied.patch }, claim.descriptors);
      const pendingLocalChanges = diffSettingsSyncValues(afterValues, activeBaseline(nextMeta, claim.uuid, claim.descriptors)).length > 0;
      // A failed cross-platform preference is also local intent. Pulling must
      // not erase it merely because the values themselves are now in sync.
      const pendingPreference = typeof crossPlatformEnabled !== "boolean" && meta.userUuid === claim.uuid && meta.pendingOperation === "cross-platform";
      if (pendingLocalChanges || pendingPreference) {
        nextMeta.pendingOperation = pendingPreference ? "cross-platform" : "push";
        nextMeta.desiredCrossPlatform = pendingPreference ? meta.desiredCrossPlatform : null;
        nextMeta.nextRetryAt = clock.now();
      }
      await view.set({
        ...applied.patch,
        ...prepareRelatedSettings({ store, patch: applied.patch, descriptors: claim.descriptors, platform, now: clock.now() }),
        [localStorageKey]: { ...getContext(store).local, [lastSyncKey]: String(nextMeta.lastSuccessAt) },
        [metaStorageKey]: nextMeta,
      });
      return {
        synced: true, direction, revision: snapshot.revision,
        crossPlatformEnabled: snapshot.cross_platform_enabled, changed: applied.changed,
        operations: operations.length, pendingLocalChanges, retryPending: Boolean(nextMeta.pendingOperation),
      };
    });
  }
  async function perform(direction, expected, { forceFull = false, crossPlatformEnabled } = {}) {
    let claim = expected;
    let result;
    let guard;
    try {
      claim = await capture(expected);
      if (claim.skipped) {
        if (claim.skipped.reason === "recovery_protected") {
          await saveFailure(expected, "pull", new Error("cloud_sync_recovery_protected"));
        }
        return claim.skipped;
      }
      if (claim.meta.userUuid === claim.uuid && claim.meta.recoveryChoice) {
        direction = claim.meta.recoveryChoice === "cloud" ? "pull" : "push";
        forceFull = direction === "push";
      }
      const operations = direction === "push" ? diffSettingsSyncValues(
        claim.values, activeBaseline(claim.meta, claim.uuid, claim.descriptors),
        { forceFull: forceFull || !ownsBaseline(claim.meta, claim.uuid) },
      ) : [];
      guard = requestGuard(claim);
      await guard.assertCurrent();
      const response = direction === "pull" ? await fetchSnapshot({ platform }, guard) : await mergeSnapshot({
        schema_version: SETTINGS_SYNC_SCHEMA_VERSION,
        base_revision: ownsBaseline(claim.meta, claim.uuid) ? claim.meta.revision : 0,
        platform,
        ...(typeof crossPlatformEnabled === "boolean" ? { cross_platform_enabled: crossPlatformEnabled } : {}),
        operations,
      }, guard);
      result = await commitSnapshot(claim, validateSettingsSyncSnapshot(response, platform), direction, operations, crossPlatformEnabled);
    } catch (error) {
      await saveFailure(claim, typeof crossPlatformEnabled === "boolean" ? "cross-platform" : direction, error, crossPlatformEnabled);
      throw error;
    }
    if (result.reason === "recovery_protected") {
      await saveFailure(claim, "pull", new Error("cloud_sync_recovery_protected"));
    }
    if (result.bootstrap) return perform("push", claim, { forceFull: true });
    // These callbacks can reenter storage. Delivery failures do not undo a
    // committed cloud acknowledgement or replace it with a network retry.
    if (result.synced) {
      if (result.retryPending) {
        try { await guard.assertCurrent(); await scheduleRetry(clock.now()); }
        catch { result.retryScheduled = false; }
      }
      if (result.changed) {
        try { await guard.assertCurrent(); await rebuildRuntimeSnapshot(); result.runtimeUpdated = true; }
        catch (error) { result.runtimeUpdated = false; result.runtimeError = safeErrorCode(error); }
      }
    }
    return result;
  }
  function enqueue(operation) {
    // Capture identity when requested, including time spent behind another
    // cloud request. An account A -> B -> A transition invalidates queued work.
    const pending = captureSession();
    pending.catch(() => undefined);
    const task = queue.then(async () => operation(await pending));
    queue = task.catch(() => undefined);
    return task;
  }
  return Object.freeze({
    pull: () => enqueue(claim => perform("pull", claim)),
    push: () => enqueue(claim => perform("push", claim)),
    setCrossPlatformEnabled: enabled => enqueue(claim => {
      if (typeof enabled !== "boolean") throw new Error("cloud_sync_cross_platform_invalid");
      return perform("push", claim, { forceFull: true, crossPlatformEnabled: enabled });
    }),
    async status() {
      return repository.transaction(async view => {
        const store = await view.getAll();
        const meta = metaFrom(store);
        let recovery = null;
        if (requiresRecovery(meta, getContext(store).uuid)) {
          if (!recoveryReview || rejection(recoveryReview.claim, store, view) ||
              recoveryReview.metaVersion !== view.version([metaStorageKey])) {
            recoveryReview = { token: createRecoveryReviewToken(), claim: sessionClaim(store, view),
              metaVersion: view.version([metaStorageKey]) };
          }
          recovery = { required: true, reviewToken: getContext(store).eligible ? recoveryReview.token : null };
        } else recoveryReview = null;
        return {
          schemaVersion: meta.syncSchemaVersion ?? 0, revision: meta.revision ?? 0, platform,
          crossPlatformEnabled: meta.crossPlatformEnabled === true, lastSuccessAt: meta.lastSuccessAt ?? 0,
          pendingOperation: meta.pendingOperation ?? null, lastError: meta.lastError ?? null,
          recovery,
        };
      });
    },
    resolveLegacyRecovery: ({ choice, reviewToken } = {}) => enqueue(async claim => {
      if (!["local", "cloud"].includes(choice)) throw new Error("cloud_sync_recovery_choice_invalid");
      if (!recoveryReview || reviewToken !== recoveryReview.token) return { synced: false, reason: "recovery_changed" };
      const descriptors = choice === "cloud"
        ? createSettingsSyncDescriptors({ catalog: await loadCatalog(), systemBuckets }) : [];
      const reason = await repository.transaction(async view => {
        const store = await view.getAll();
        if (!recoveryReview || reviewToken !== recoveryReview.token ||
            !requiresRecovery(metaFrom(store), claim.uuid) || rejection(claim, store, view) ||
            rejection(recoveryReview.claim, store, view) ||
            view.version([metaStorageKey]) !== recoveryReview.metaVersion) return "recovery_changed";
        if (choice === "cloud" && new Set(getIgnoredRemoteBindingIds({ store, descriptors })).size) {
          return "recovery_protected";
        }
        // Save the decision before network work. Restart/failure must resume the
        // chosen direction, including when an ordinary mutation asks to push.
        await view.set({ [metaStorageKey]: createMeta({
          userUuid: claim.uuid, platform, recoveryChoice: choice,
          pendingOperation: choice === "local" ? "push" : "pull", nextRetryAt: clock.now(),
        }) });
        return null;
      });
      if (reason) return { synced: false, reason };
      recoveryReview = null;
      return perform(choice === "local" ? "push" : "pull", claim);
    }),
    retryPending: () => enqueue(async claim => {
      const state = await repository.transaction(async view => {
        const store = await view.getAll();
        const reason = rejection(claim, store, view);
        return { reason, meta: metaFrom(store) };
      });
      if (state.reason) return { synced: false, reason: state.reason };
      const meta = state.meta;
      if (requiresRecovery(meta, claim.uuid)) return { synced: false, reason: "recovery_required" };
      if (!meta.pendingOperation || meta.userUuid !== claim.uuid) return { synced: false, reason: "no_retry" };
      if (meta.retryBlocked) return { synced: false, reason: "request_rejected" };
      if (meta.nextRetryAt > clock.now()) {
        await scheduleRetry(meta.nextRetryAt);
        return { synced: false, reason: "not_due" };
      }
      if (meta.pendingOperation === "cross-platform") {
        return perform("push", claim, { forceFull: true, crossPlatformEnabled: meta.desiredCrossPlatform === true });
      }
      return perform(meta.pendingOperation === "push" ? "push" : "pull", claim);
    }),
  });
}
