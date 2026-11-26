/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

const encoder = new TextEncoder();
const PASSWORD_KDF_ITERATIONS = 120_000;

function bytesToHex(bytes) {
  return [...bytes]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function constantTimeEqual(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

export function createSettingsProtectionSalt(cryptoApi = globalThis.crypto) {
  if (!cryptoApi?.getRandomValues) {
    throw new Error("settings_protection_crypto_unavailable");
  }
  return bytesToHex(cryptoApi.getRandomValues(new Uint8Array(16)));
}

export async function hashSettingsProtectionCredential(
  credential,
  salt,
  cryptoApi = globalThis.crypto,
  iterations = PASSWORD_KDF_ITERATIONS,
) {
  if (typeof credential !== "string" || typeof salt !== "string") {
    throw new Error("settings_protection_invalid_credential");
  }
  if (!cryptoApi?.subtle?.importKey || !cryptoApi?.subtle?.deriveBits) {
    throw new Error("settings_protection_crypto_unavailable");
  }
  const key = await cryptoApi.subtle.importKey(
    "raw",
    encoder.encode(credential),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const digest = await cryptoApi.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: encoder.encode(salt),
      iterations,
    },
    key,
    256,
  );
  return bytesToHex(new Uint8Array(digest));
}

export async function createSettingsProtectionVerifier(
  credential,
  cryptoApi = globalThis.crypto,
) {
  const salt = createSettingsProtectionSalt(cryptoApi);
  return {
    salt,
    algorithm: "PBKDF2-SHA-256",
    iterations: PASSWORD_KDF_ITERATIONS,
    digest: await hashSettingsProtectionCredential(
      credential,
      salt,
      cryptoApi,
      PASSWORD_KDF_ITERATIONS,
    ),
  };
}

export async function verifySettingsProtectionCredential(
  credential,
  verifier,
  cryptoApi = globalThis.crypto,
) {
  if (
    !verifier ||
    typeof verifier.salt !== "string" ||
    typeof verifier.digest !== "string" ||
    verifier.algorithm !== "PBKDF2-SHA-256" ||
    !Number.isInteger(verifier.iterations) ||
    verifier.iterations < 100_000 ||
    verifier.iterations > 1_000_000
  ) {
    return false;
  }
  const digest = await hashSettingsProtectionCredential(
    credential,
    verifier.salt,
    cryptoApi,
    verifier.iterations,
  );
  return constantTimeEqual(digest, verifier.digest);
}
