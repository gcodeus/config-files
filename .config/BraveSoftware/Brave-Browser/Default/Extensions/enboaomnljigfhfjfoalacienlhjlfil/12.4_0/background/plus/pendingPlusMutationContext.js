import { getConst } from '../../shared/constants/storageKeys.js';
import '../../shared/auth/sessionIdentityChanges.js';

// Store only identity and a public catalog digest, never session credentials.
export async function readPendingPlusContext(repository) {
  if (!repository) return null;
  const sessionKey = globalThis.UnTrapShared.sessionIdentityChanges.storageKey;
  const catalogKey = 'untrap_options_v3_remote_release';
  const state = await repository.get([sessionKey, catalogKey, getConst.environmentState]);
  const session = state[sessionKey];
  const bytes = new TextEncoder().encode(JSON.stringify(state[catalogKey] ?? null));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return {
    account: session?.user?.uuid ?? null,
    session: session?.sessionId ?? null,
    preset: state[getConst.environmentState]?.activeEnvironmentId ?? null,
    catalog: Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join(''),
  };
}
export function samePendingPlusContext(left, right) {
  return left != null && right != null &&
    ['account', 'session', 'preset', 'catalog'].every(key => left[key] === right[key]);
}
