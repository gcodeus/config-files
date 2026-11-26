/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConstNotSyncing } from "../../shared/constants/storageKeys.js";
import { SETTINGS_PROTECTION_MESSAGES } from "../../shared/settingsProtection/settingsProtectionContract.js";
import { withStartupDeadline } from "../application/startupRequest.js";

const codes = new Set([
  "settings_protection_required", "settings_protection_wrong_credential",
  "settings_protection_challenge_expired", "settings_protection_inactive",
  "settings_profile_identity_unavailable", "runtime_not_ready",
  "recovery_request_timeout", "recovery_background_unavailable",
]);
export function recoveryErrorCode(error) {
  const code = error?.code ?? error?.error ?? error?.message;
  return codes.has(code) ? code : "recovery_request_failed";
}

export function createRecoveryClient({
  api = globalThis.browser ?? globalThis.chrome,
  contract = globalThis.UnTrapShared?.storageMutationContract,
  timeoutMs = 3000,
  mutationTimeoutMs = 10000,
} = {}) {
  const bounded = (operation, timeout = timeoutMs) => withStartupDeadline(operation, {
    timeoutMs: timeout, errorCode: "recovery_request_timeout",
  });
  function send(message, timeout) {
    return bounded(() => {
      if (!api?.runtime?.sendMessage) throw new Error("recovery_background_unavailable");
      return api.runtime.sendMessage(message);
    }, timeout);
  }
  function readEnabled() {
    return bounded(() => new Promise((resolve, reject) => {
      const finish = result => {
        // Do not retain or return other fields in this local-only bucket.
        const local = result?.[getConstNotSyncing.notSyncingState];
        if (!result || typeof result !== "object") { reject(new Error("recovery_request_failed")); return; }
        if (local !== undefined && (!local || typeof local !== "object" || Array.isArray(local))) { resolve(null); return; }
        const enabled = local?.[getConstNotSyncing.extensionIsEnabledData];
        resolve(enabled === undefined ? true : typeof enabled === "boolean" ? enabled : null);
      };
      const callback = result => {
        if (api.runtime?.lastError) reject(new Error("recovery_request_failed"));
        else finish(result);
      };
      try {
        const pending = api.storage.local.get(getConstNotSyncing.notSyncingState, callback);
        if (pending?.then) pending.then(finish, reject);
      } catch (_error) {
        // Firefox may reject callback overloads; this fallback only repeats a read.
        try { Promise.resolve(api.storage.local.get(getConstNotSyncing.notSyncingState)).then(finish, reject); }
        catch (error) { reject(error); }
      }
    }));
  }
  async function status() {
    const [state, diagnostics] = await Promise.allSettled([
      readEnabled(), send({ action: "getRuntimeUpdateDiagnostics" }),
    ]);
    const readiness = diagnostics.status === "fulfilled" ? diagnostics.value?.readiness?.state : null;
    return {
      enabled: state.status === "fulfilled" ? state.value : null,
      readiness: ["idle", "running", "ready", "failed"].includes(readiness) ? readiness : "unknown",
    };
  }
  async function disable(protectionGrant) {
    if (!contract) return { ok: false, error: "recovery_request_failed" };
    const command = contract.createSemanticCommand(contract.semanticCommands.extensionSetEnabled, {
      enabled: false, blockTime: 0,
    });
    const response = await send(protectionGrant ? { ...command, protectionGrant } : command, mutationTimeoutMs);
    if (response?.ok === true) return { ok: true };
    if (response?.error === "settings_protection_required" &&
        typeof response.challengeId === "string" && ["password", "phrase"].includes(response.method)) {
      return { ok: false, error: "settings_protection_required", challenge: {
        challengeId: response.challengeId, method: response.method,
        phrase: response.method === "phrase" && typeof response.phrase === "string" ? response.phrase : "",
      } };
    }
    return { ok: false, error: recoveryErrorCode(response) };
  }
  async function verify(challenge, credential) {
    const response = await send({ action: SETTINGS_PROTECTION_MESSAGES.verify,
      challengeId: challenge.challengeId, credential });
    return response?.ok === true && typeof response.grant === "string" && response.grant
      ? { ok: true, grant: response.grant }
      : { ok: false, error: recoveryErrorCode(response) };
  }
  return { status, disable, verify };
}
