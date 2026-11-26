/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export const SETTINGS_PROTECTION_MESSAGES = Object.freeze({
  verify: "untrapVerifySettingsProtection",
});

export const SETTINGS_PROTECTION_METHODS = Object.freeze({
  phrase: "phrase",
  password: "password",
});

export const SETTINGS_PROTECTION_DURATIONS = Object.freeze({
  single: "single",
  fiveMinutes: "5m",
});

export const SETTINGS_PROTECTION_SCOPES = Object.freeze({
  focus: "focus",
  blocks: "blocks",
  disable: "disable",
  importReset: "importReset",
  sync: "sync",
});

export const DEFAULT_SETTINGS_PROTECTION_SCOPES = Object.freeze({
  [SETTINGS_PROTECTION_SCOPES.focus]: true,
  [SETTINGS_PROTECTION_SCOPES.blocks]: true,
  [SETTINGS_PROTECTION_SCOPES.disable]: true,
  [SETTINGS_PROTECTION_SCOPES.importReset]: true,
  [SETTINGS_PROTECTION_SCOPES.sync]: true,
});

export const SETTINGS_PROTECTION_MIN_CREDENTIAL_LENGTH = 8;

export function legacyRecoveryDelayMs(period) {
  const minutes = [1, 10, 30, 60, 120, 180, 1440, 2880, 4320, 10080,
    20160, 30240, 43800, 87600, 131400, 525960];
  const id = typeof period === "string" && /^[1-9]\d?$/.test(period) ? Number(period) : period;
  return Number.isInteger(id) && id >= 1 && id <= minutes.length ? minutes[id - 1] * 60000 : 0;
}

export function normalizeSettingsProtectionConfig(value = {}) {
  const method = Object.values(SETTINGS_PROTECTION_METHODS).includes(
    value.method,
  )
    ? value.method
    : SETTINGS_PROTECTION_METHODS.phrase;
  const unlockDuration = Object.values(
    SETTINGS_PROTECTION_DURATIONS,
  ).includes(value.unlockDuration)
    ? value.unlockDuration
    : SETTINGS_PROTECTION_DURATIONS.single;
  const storedScopes = value.scopes && typeof value.scopes === "object"
    ? value.scopes
    : {};
  const legacyDisableScope = storedScopes[SETTINGS_PROTECTION_SCOPES.disable];
  const scopes = Object.fromEntries(
    Object.values(SETTINGS_PROTECTION_SCOPES).map((scope) => {
      const storedValue = storedScopes[scope];
      if (typeof storedValue === "boolean") return [scope, storedValue];

      const wasPartOfLegacyDisableScope = [
        SETTINGS_PROTECTION_SCOPES.importReset,
        SETTINGS_PROTECTION_SCOPES.sync,
      ].includes(scope) && Number(value.version ?? 1) < 2;
      if (wasPartOfLegacyDisableScope && typeof legacyDisableScope === "boolean") {
        return [scope, legacyDisableScope];
      }

      return [scope, DEFAULT_SETTINGS_PROTECTION_SCOPES[scope]];
    }),
  );

  return {
    version: 2,
    active: value.active === true,
    method,
    phrase: method === SETTINGS_PROTECTION_METHODS.phrase
      ? String(value.phrase ?? "")
      : "",
    verifier: method === SETTINGS_PROTECTION_METHODS.password
      ? value.verifier ?? null
      : null,
    scopes,
    unlockDuration,
    ...(Number.isSafeInteger(value.recoveryDelayMs) && value.recoveryDelayMs >= 60000 &&
      value.recoveryDelayMs <= 525960 * 60000 && typeof value.generation === "string" && value.generation
      ? { recoveryDelayMs: value.recoveryDelayMs, generation: value.generation,
          recovery: value.recovery && typeof value.recovery === "object" && !Array.isArray(value.recovery)
            ? { ...value.recovery } : null } : {}),
  };
}
