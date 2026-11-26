/** Effective configuration comparisons; runtime timestamps and hidden inputs are not drafts. */
import { normalizePromt } from "../scripts/domainHelpers.js";

export function sameConfiguration(left, right) {
  if (Object.is(left, right)) return true;
  if (!left || !right || typeof left !== "object" || typeof right !== "object") return false;
  if (Array.isArray(left) !== Array.isArray(right)) return false;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every(key =>
    Object.hasOwn(right, key) && sameConfiguration(left[key], right[key]));
}

export function effectiveOpeningTimerConfig(data = {}, fallback = "") {
  return {
    attentionPromt: normalizePromt(data.attentionPromt || fallback),
    countDownTime: Number(data.countDownTime ?? 3),
    preferLoader: data.preferLoader ?? "hidden",
  };
}

export function effectiveSessionDurationConfig(data = {}, fallback = "") {
  const defaultCooldownDuration = Number(data.defaultCooldownDuration ?? 5);
  return {
    defaultSessionDuration: Number(data.defaultSessionDuration ?? 20),
    defaultCooldownDuration,
    defaultSessionTimeout: Number(data.defaultSessionTimeout ?? 15),
    skipCooldownPromt: normalizePromt(data.skipCooldownPromt || fallback),
  };
}

export function effectiveScheduleGroups(groups) {
  // Day/interval ordering has no effect on blocking. Keep invalid draft values
  // intact so an unfinished edit cannot compare equal to a saved valid range.
  return groups.map(group => ({
    days: [...group.days].sort(),
    intervals: group.intervals.map(({ from, to }) => ({ from, to }))
      .sort((a, b) => `${a.from}-${a.to}`.localeCompare(`${b.from}-${b.to}`)),
  }));
}

export function isSettingsProtectionDirty(payload, stored) {
  const password = payload.method === "password";
  return payload.method !== stored.method ||
    !sameConfiguration(payload.scopes, stored.scopes) ||
    payload.unlockDuration !== stored.unlockDuration ||
    (password ? Number(payload.recoveryDelayMs) !== Number(stored.recoveryDelayMs ?? 0) : false) ||
    // An empty password means keep the verifier; never compare/hash secrets in UI.
    (password ? payload.credential.length > 0 || payload.credentialConfirmation.length > 0
      : payload.credential !== stored.phrase.trim());
}
