/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import "../../shared/options/optionsDomainV3Runtime.js";
import "../../shared/options/optionsBundleClient.js";
import { assertOptionsUpdateClaim, createOptionsReleaseCommitter } from "./optionsReleaseCommitter.js";

const MIN_INTERVAL_SECONDS = 60 * 60;
const MAX_INTERVAL_SECONDS = 30 * 24 * 60 * 60;
const FALLBACK_INTERVAL_SECONDS = Object.freeze({
  standard: 7 * 24 * 60 * 60,
  pro: 24 * 60 * 60,
});
const RETRY_BASE_MS = 15 * 60 * 1000;
const RETRY_MAX_MS = 24 * 60 * 60 * 1000;
const DELIVERY_PROTOCOL = globalThis.OptionsBundleClient.deltaInternals.protocol;

function safeError(error) {
  return String(error?.message ?? error ?? "options_v3_update_failed").slice(0, 160);
}

function classifiedFailure(error) {
  const code = safeError(error).toLowerCase().replace(/[^a-z0-9._:-]+/g, "_").slice(0, 160);
  const stage = code.includes("signature")
    ? "signature"
    : code.includes("delta")
      ? "delta"
      : code.includes("storage")
        ? "storage"
        : code.includes("protocol") || code.includes("rollout")
          ? "protocol"
          : code.includes("runtime") || code.includes("snapshot")
            ? "runtime"
            : "validation";
  return { stage, code: code || "options_v3_update_failed" };
}

function installationId() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return `i-${[...bytes].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

function normalizeMeta(value) {
  const source = value && typeof value === "object" ? value : {};
  return {
    schemaVersion: 2,
    installationId: typeof source.installationId === "string" ? source.installationId : "",
    lastCheckedAt: Number.isFinite(source.lastCheckedAt) ? source.lastCheckedAt : 0,
    nextCheckAt: Number.isFinite(source.nextCheckAt) ? source.nextCheckAt : 0,
    retryCount: Number.isSafeInteger(source.retryCount) ? source.retryCount : 0,
    nextRetryAt: Number.isFinite(source.nextRetryAt) ? source.nextRetryAt : 0,
    lastError: typeof source.lastError === "string" ? source.lastError : null,
    policySource: typeof source.policySource === "string" ? source.policySource : "unknown",
    policyRevision: Number.isSafeInteger(source.policyRevision) ? source.policyRevision : 0,
    policyIntervalSeconds: Number.isSafeInteger(source.policyIntervalSeconds)
      ? source.policyIntervalSeconds
      : 0,
    rolloutRevision: Number.isSafeInteger(source.rolloutRevision) ? source.rolloutRevision : 0,
    rolloutReason: typeof source.rolloutReason === "string" ? source.rolloutReason : "unknown",
    activeReleaseId: typeof source.activeReleaseId === "string" ? source.activeReleaseId : "",
    bundledReleaseId: typeof source.bundledReleaseId === "string" ? source.bundledReleaseId : "",
    lastAppliedAt: Number.isFinite(source.lastAppliedAt) ? source.lastAppliedAt : 0,
    deliveryMode: typeof source.deliveryMode === "string" ? source.deliveryMode : "bundled",
    lastChangedArtifacts: Number.isSafeInteger(source.lastChangedArtifacts)
      ? source.lastChangedArtifacts
      : 0,
    lastEntityUpserts: Number.isSafeInteger(source.lastEntityUpserts)
      ? source.lastEntityUpserts
      : 0,
    lastEntityRemoves: Number.isSafeInteger(source.lastEntityRemoves)
      ? source.lastEntityRemoves
      : 0,
    lastOperationBytes: Number.isSafeInteger(source.lastOperationBytes)
      ? source.lastOperationBytes
      : 0,
    lastFullArtifacts: Number.isSafeInteger(source.lastFullArtifacts)
      ? source.lastFullArtifacts
      : 0,
    reportedStorageSchema: Number.isSafeInteger(source.reportedStorageSchema)
      ? source.reportedStorageSchema
      : 0,
  };
}

function validInterval(value) {
  return Number.isSafeInteger(value) &&
    value >= MIN_INTERVAL_SECONDS &&
    value <= MAX_INTERVAL_SECONDS;
}

function resolveInterval(policy, isPro, previousMeta, productId) {
  const field = isPro ? "pro_interval_seconds" : "standard_interval_seconds";
  if (
    policy?.schema_version === 1 &&
    policy.product === productId &&
    validInterval(policy[field])
  ) {
    return {
      seconds: policy[field],
      revision: Number.isSafeInteger(policy.revision) ? policy.revision : 0,
      source: policy.revision > 0 ? "server" : "server_fallback",
    };
  }
  if (validInterval(previousMeta.policyIntervalSeconds)) {
    return {
      seconds: previousMeta.policyIntervalSeconds,
      revision: previousMeta.policyRevision,
      source: "last_server_policy",
    };
  }
  return {
    seconds: isPro ? FALLBACK_INTERVAL_SECONDS.pro : FALLBACK_INTERVAL_SECONDS.standard,
    revision: 0,
    source: "bootstrap_fallback",
  };
}

function retryDelay(retryCount) {
  return Math.min(RETRY_BASE_MS * 2 ** Math.max(0, retryCount - 1), RETRY_MAX_MS);
}

function validateRollout(value, productId, capabilityId, bundledReleaseId) {
  const protocol = value?.deliveryProtocol;
  const validMonotonicAction = (
    value?.deliveryAction === "apply_release" &&
    value.releaseRelation === "server_newer" &&
    value.releaseId !== bundledReleaseId
  ) || (
    value?.deliveryAction === "use_bundled" &&
    value.releaseRelation === "same" &&
    value.releaseId === bundledReleaseId
  ) || (
    value?.deliveryAction === "hold_bundled" &&
    ["bundle_newer", "unknown_bundle", "unknown_target"].includes(value.releaseRelation) &&
    value.eligible === false
  );
  if (
    !value ||
    value.schemaVersion !== 1 ||
    value.product !== productId ||
    value.capabilityId !== capabilityId ||
    typeof value.eligible !== "boolean" ||
    typeof value.reason !== "string" ||
    !Number.isSafeInteger(value.rolloutRevision) ||
    !protocol || protocol.schemaVersion !== 1 ||
    protocol.currentProtocol < DELIVERY_PROTOCOL.client ||
    protocol.minimumProtocol > DELIVERY_PROTOCOL.client ||
    !protocol.deltaSchemas?.includes(DELIVERY_PROTOCOL.deltaSchema) ||
    !protocol.storageSchemas?.includes(DELIVERY_PROTOCOL.storageSchema) ||
    protocol.telemetrySchema !== DELIVERY_PROTOCOL.telemetrySchema ||
    protocol.signature?.algorithm !== "RSA-PSS-SHA256" ||
    protocol.signature?.requiredFromProtocol > DELIVERY_PROTOCOL.client ||
    value.bundledReleaseId !== bundledReleaseId ||
    !validMonotonicAction
  ) {
    throw new Error("options_v3_rollout_invalid");
  }
  if (value.eligible && typeof value.releaseId !== "string") {
    throw new Error("options_v3_rollout_release_missing");
  }
  if (value.deliveryToken != null && (
    typeof value.deliveryToken !== "string" || value.deliveryToken.length > 2048
  )) {
    throw new Error("options_v3_rollout_receipt_invalid");
  }
  return value;
}

export function createOptionsV3UpdateService({
  repository,
  browserApi,
  runtime,
  productId,
  gateCapabilityId,
  storageNamespace,
  metaStorageKey,
  alarmName,
  clientVersion,
  isPro = () => false,
  resetOptionsLoader,
  defaultOptionOverrides = {},
  commitRelease: suppliedCommitRelease = null,
  clock = { now: () => Date.now() },
  remoteStore: suppliedRemoteStore = null,
}) {
  const remoteStore = suppliedRemoteStore ?? globalThis.OptionsBundleClient.createRemoteStore({
    browserApi,
    runtime,
    productId,
    gateCapabilityId,
    storageNamespace,
    persistence: repository,
  });
  const commitRelease = suppliedCommitRelease ?? createOptionsReleaseCommitter({
    repository, remoteStore, runtime, productId, gateCapabilityId, storageNamespace,
    clientVersion, resetOptionsLoader, defaultOptionOverrides, clock,
  });
  let checkPromise = null;

  async function sendTelemetry({
    event,
    installationId,
    releaseId,
    deliveryToken,
    baseReleaseId = null,
    delivery = null,
    failure = null,
  }) {
    if (!releaseId || !deliveryToken) return false;
    const metrics = delivery ?? {};
    try {
      await remoteStore.sendDeliveryEvent({
        schemaVersion: DELIVERY_PROTOCOL.telemetrySchema,
        event,
        installationId,
        releaseId,
        ...(baseReleaseId ? { baseReleaseId } : {}),
        clientVersion,
        clientProtocol: DELIVERY_PROTOCOL.client,
        deltaSchema: DELIVERY_PROTOCOL.deltaSchema,
        storageSchema: DELIVERY_PROTOCOL.storageSchema,
        deliveryToken,
        delivery: {
          changedArtifacts: metrics.changedArtifacts ?? 0,
          upserts: metrics.upserts ?? 0,
          removes: metrics.removes ?? 0,
          operationBytes: metrics.operationBytes ?? 0,
          fullArtifacts: metrics.downloadedFullArtifacts ?? 0,
        },
        ...(failure ? { failure } : {}),
      });
      return true;
    } catch {
      return false;
    }
  }

  async function schedule(when) {
    if (browserApi.alarms?.create) {
      await browserApi.alarms.create(alarmName, { when });
    }
  }

  async function run({ force = false } = {}) {
    const now = clock.now();
    const { store, previousMeta, stableInstallationId } = await repository.transaction(async view => {
      const store = await view.getAll();
      const previousMeta = normalizeMeta(store[metaStorageKey]);
      const stableInstallationId = previousMeta.installationId || installationId();
      if ((force || previousMeta.nextCheckAt <= now) && !previousMeta.installationId) {
        await view.set({ [metaStorageKey]: { ...previousMeta, installationId: stableInstallationId } });
      }
      return { store, previousMeta, stableInstallationId };
    });
    let attemptedReleaseId = "";
    let attemptedDeliveryToken = null;
    let attemptedBaseReleaseId = previousMeta.activeReleaseId || previousMeta.bundledReleaseId || "";
    let attemptedDelivery = null;
    if (!force && previousMeta.nextCheckAt > now) {
      await schedule(previousMeta.nextCheckAt);
      return { checked: false, reason: "not_due", meta: previousMeta };
    }

    const claim = await repository.transaction(async view => {
      const current = (await view.get(metaStorageKey))[metaStorageKey];
      if (current?.installationId !== stableInstallationId) throw new Error("options_update_superseded");
      return {
        metaStorageKey, installationId: stableInstallationId,
        installationVersion: view.version([metaStorageKey, "installationId"]),
      };
    });
    let policy = null;
    let policyError = null;
    try {
      policy = await remoteStore.fetchUpdatePolicy();
    } catch (error) {
      policyError = safeError(error);
    }
    const interval = resolveInterval(policy, Boolean(isPro(store)), previousMeta, productId);

    try {
      const bundledManifest = await remoteStore.fetchBundledManifest();
      const rolloutValue = await remoteStore.fetchRollout({
        capabilityId: gateCapabilityId,
        installationId: stableInstallationId,
        clientVersion,
        bundledReleaseId: bundledManifest.releaseId,
      });
      const rollout = validateRollout(
        rolloutValue,
        productId,
        gateCapabilityId,
        bundledManifest.releaseId,
      );
      attemptedReleaseId = rollout.releaseId ?? "";
      attemptedDeliveryToken = rollout.deliveryToken ?? null;
      const previousActive = await remoteStore.getActive();
      await repository.transaction(async view => {
        await assertOptionsUpdateClaim(view, claim);
        claim.remoteStorageKey = remoteStore.storageKey;
        claim.remoteRecord = (await view.get(remoteStore.storageKey))[remoteStore.storageKey];
        claim.remoteVersion = view.version([remoteStore.storageKey]);
      });
      let active = previousActive;
      let staged = null;
      let applied = false;
      let delivery = null;
      attemptedBaseReleaseId = previousActive?.releaseId ?? bundledManifest.releaseId;
      await sendTelemetry({
        event: "checked",
        installationId: stableInstallationId,
        releaseId: attemptedReleaseId,
        deliveryToken: attemptedDeliveryToken,
        baseReleaseId: attemptedBaseReleaseId,
      });
      let reportedStorageSchema = previousMeta.reportedStorageSchema;
      if (
        previousActive?.releaseId === rollout.releaseId &&
        previousActive?.migrationTrail?.some((item) => item?.to === DELIVERY_PROTOCOL.storageSchema) &&
        reportedStorageSchema < DELIVERY_PROTOCOL.storageSchema
      ) {
        const reported = await sendTelemetry({
          event: "migration_succeeded",
          installationId: stableInstallationId,
          releaseId: previousActive.releaseId,
          deliveryToken: attemptedDeliveryToken,
          baseReleaseId: bundledManifest.releaseId,
        });
        if (reported) reportedStorageSchema = DELIVERY_PROTOCOL.storageSchema;
      }

      if (["use_bundled", "hold_bundled"].includes(rollout.deliveryAction)) {
        if (claim.remoteRecord) {
          active = null;
          applied = true;
        }
      } else if (rollout.eligible) {
        if (previousActive?.releaseId !== rollout.releaseId) {
          const manifest = await remoteStore.fetchManifest();
          staged = await remoteStore.stageRelease({
            manifest,
            expectedReleaseId: rollout.releaseId,
          });
          delivery = staged.delivery ?? null;
          attemptedDelivery = delivery;
          await sendTelemetry({
            event: "downloaded",
            installationId: stableInstallationId,
            releaseId: rollout.releaseId,
            deliveryToken: attemptedDeliveryToken,
            baseReleaseId: attemptedBaseReleaseId,
            delivery,
          });
          active = staged;
          applied = true;
        }
      } else if (
        previousActive &&
        rollout.releaseId === previousActive.releaseId
      ) {
        active = null;
        applied = true;
      }

      const nextCheckAt = now + interval.seconds * 1000;
      const nextMeta = normalizeMeta({
        ...previousMeta,
        installationId: stableInstallationId,
        lastCheckedAt: now,
        nextCheckAt,
        retryCount: 0,
        nextRetryAt: 0,
        lastError: policyError,
        policySource: interval.source,
        policyRevision: interval.revision,
        policyIntervalSeconds: interval.seconds,
        rolloutRevision: rollout.rolloutRevision,
        rolloutReason: rollout.reason,
        activeReleaseId: active?.releaseId ?? "",
        bundledReleaseId: bundledManifest.releaseId,
        lastAppliedAt: applied ? now : previousMeta.lastAppliedAt,
        deliveryMode: delivery?.mode ?? (active ? "entity-delta" : "bundled"),
        lastChangedArtifacts: delivery?.changedArtifacts ?? previousMeta.lastChangedArtifacts,
        lastEntityUpserts: delivery?.upserts ?? previousMeta.lastEntityUpserts,
        lastEntityRemoves: delivery?.removes ?? previousMeta.lastEntityRemoves,
        lastOperationBytes: delivery?.operationBytes ?? previousMeta.lastOperationBytes,
        lastFullArtifacts: delivery?.downloadedFullArtifacts ?? previousMeta.lastFullArtifacts,
        reportedStorageSchema,
      });
      if (applied) {
        await commitRelease({ staged, claim, meta: nextMeta });
        if (staged) await sendTelemetry({
          event: "activated", installationId: stableInstallationId,
          releaseId: rollout.releaseId, deliveryToken: attemptedDeliveryToken,
          baseReleaseId: attemptedBaseReleaseId, delivery,
        });
      } else {
        await repository.transaction(async view => {
          await assertOptionsUpdateClaim(view, claim);
          await view.set({ [metaStorageKey]: nextMeta });
        });
      }
      await schedule(nextCheckAt);
      return { checked: true, applied, meta: nextMeta };
    } catch (error) {
      // A reset or an interrupted commit can supersede this request. Recovery
      // runs before this check; never reinstall its old identity/release meta.
      const owned = await repository.transaction(async view => {
        try { await assertOptionsUpdateClaim(view, claim, { includeRelease: false }); return true; }
        catch { return false; }
      });
      if (!owned) {
        return { checked: false, reason: "state_changed" };
      }
      if (error?.message === "options_update_superseded") {
        // A concurrent cache migration/hydration can replace the observed
        // record without resetting this installation. Keep the updater live
        // after its one-shot alarm has fired, without writing stale metadata.
        await schedule(clock.now() + 60 * 1000);
        return { checked: false, reason: "state_changed" };
      }
      await sendTelemetry({
        event: "failed",
        installationId: stableInstallationId,
        releaseId: attemptedReleaseId,
        deliveryToken: attemptedDeliveryToken,
        baseReleaseId: attemptedBaseReleaseId,
        delivery: attemptedDelivery,
        failure: classifiedFailure(error),
      });
      const retryCount = previousMeta.retryCount + 1;
      const nextCheckAt = now + retryDelay(retryCount);
      const failurePatch = {
        lastCheckedAt: now,
        nextCheckAt,
        retryCount,
        nextRetryAt: nextCheckAt,
        lastError: safeError(error),
        policySource: interval.source,
        policyRevision: interval.revision,
        policyIntervalSeconds: interval.seconds,
      };
      await repository.transaction(async view => {
        await assertOptionsUpdateClaim(view, claim, { includeRelease: false });
        const current = normalizeMeta((await view.get(metaStorageKey))[metaStorageKey]);
        await view.set({ [metaStorageKey]: normalizeMeta({ ...current, ...failurePatch }) });
      });
      await schedule(nextCheckAt);
      throw error;
    }
  }

  return Object.freeze({
    alarmName,
    check(options = {}) {
      if (!checkPromise) {
        checkPromise = run(options).finally(() => { checkPromise = null; });
      }
      return checkPromise;
    },
    async restore() {
      const stored = await repository.get(metaStorageKey);
      const meta = normalizeMeta(stored?.[metaStorageKey]);
      if (meta.nextCheckAt > clock.now()) {
        await schedule(meta.nextCheckAt);
        return { checked: false, reason: "schedule_restored", meta };
      }
      return this.check();
    },
    getStatus: async () => normalizeMeta((await repository.get(metaStorageKey))?.[metaStorageKey]),
  });
}

export const optionsV3UpdateInternals = Object.freeze({
  normalizeMeta,
  resolveInterval,
  retryDelay,
  validateRollout,
  classifiedFailure,
});
