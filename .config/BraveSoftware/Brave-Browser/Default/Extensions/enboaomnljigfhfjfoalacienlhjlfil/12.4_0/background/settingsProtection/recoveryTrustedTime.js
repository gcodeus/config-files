/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

const ENDPOINT = "https://untrap.app/api/v1/untrap/recovery-time";
const MAX_REQUEST_MS = 10000;

// Never accepts a popup-supplied timestamp or falls back to Date.now().
export function createRecoveryTrustedTime({
  fetchImpl = globalThis.fetch,
  cryptoApi = globalThis.crypto,
  monotonicNow = () => performance.now(),
  setTimer = globalThis.setTimeout,
  clearTimer = globalThis.clearTimeout,
} = {}) {
  return async function readTrustedTime() {
    const nonce = [...cryptoApi.getRandomValues(new Uint8Array(32))]
      .map(value => value.toString(16).padStart(2, "0")).join("");
    const controller = new AbortController();
    const started = monotonicNow();
    let timer;
    try {
      const expired = new Promise((_, reject) => {
        timer = setTimer(() => {
          controller.abort();
          reject(new Error("recovery_time_unavailable"));
        }, MAX_REQUEST_MS);
      });
      const request = (async () => {
        const response = await fetchImpl(`${ENDPOINT}?nonce=${nonce}`, {
          method: "GET", cache: "no-store", credentials: "omit",
          redirect: "error", referrerPolicy: "no-referrer", signal: controller.signal,
        });
        if (!response.ok || response.redirected ||
            new URL(response.url).origin !== new URL(ENDPOINT).origin) {
          throw new Error("recovery_time_unavailable");
        }
        const body = await response.json();
        const elapsed = monotonicNow() - started;
        if (body?.schema !== "untrap-recovery-time.v1" || body.nonce !== nonce ||
            !Number.isSafeInteger(body.unix_ms) || body.unix_ms <= 0 ||
            !Number.isFinite(elapsed) || elapsed < 0 || elapsed > MAX_REQUEST_MS) {
          throw new Error("recovery_time_unavailable");
        }
        // The request bound pads the start deadline conservatively. Completion
        // uses only server time, never adds elapsed client time to eligibility.
        return { unixMs: body.unix_ms, uncertaintyMs: MAX_REQUEST_MS };
      })();
      return await Promise.race([request, expired]);
    } catch (_error) {
      throw new Error("recovery_time_unavailable");
    } finally {
      clearTimer(timer);
    }
  };
}
