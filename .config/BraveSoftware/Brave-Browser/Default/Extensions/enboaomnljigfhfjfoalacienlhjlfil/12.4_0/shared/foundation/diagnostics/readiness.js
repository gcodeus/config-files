/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// Generated shared runtime (diagnostics/readiness.js); edit shared sources and run scripts/sync_shared_extension_runtime.py --write.

// Instrumentation is best-effort: never await diagnostics on the mutation path.
export function createReadinessObserver({ getDiagnostics = () => null, now = () => Date.now(), extensionVersion }) {
  let sequence = 0;
  return async function observe(operation, { forceSnapshot = false } = {}) {
    const startedAt = now();
    const attemptId = `runtime-${startedAt.toString(36)}-${++sequence}`;
    let stage = "runtime_prepare";
    const emit = event => {
      try { Promise.resolve(getDiagnostics()?.recordReadinessEvent?.({ attemptId, ...event })).catch(() => {}); }
      catch { /* Diagnostic failures cannot reject a product operation. */ }
    };
    const recordStage = value => {
      stage = value;
      emit({ type: "readiness_stage", stage, at: now() });
    };
    emit({ type: "readiness_started", stage, startedAt, at: startedAt, forceSnapshot });
    try {
      const result = await operation(recordStage);
      const snapshot = result?.snapshot ?? {};
      emit({ type: "readiness_finished", stage: "ready", at: now(), startedAt,
        durationMs: Math.max(0, now() - startedAt), outcome: "ready", rebuiltSnapshot: result?.rebuiltSnapshot === true,
        release: { extensionVersion, runtimeContractVersion: snapshot.contractVersion,
          optionsVersion: snapshot.optionsVersion, optionsReleaseId: snapshot.optionsReleaseId,
          snapshotRevision: snapshot.revision, storageSchemaVersion: result?.lifecycleMeta?.storageSchemaVersion } });
      return result;
    } catch (error) {
      const code = String(error?.code ?? error?.message ?? "");
      emit({ type: "readiness_failed", stage, at: now(), startedAt,
        durationMs: Math.max(0, now() - startedAt), outcome: "failed",
        errorCode: /^[A-Za-z0-9_.:-]{1,120}$/.test(code) ? code : "runtime_readiness_failed" });
      throw error;
    }
  };
}
