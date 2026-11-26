/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function installOptionsBundleClient(root) {
  if (root.OptionsBundleClient) return;

  const TYPE_BY_CONTROL = Object.freeze({
    boolean: "checkbox",
    enum: "select",
    color: "color",
    scalar: "scalar",
  });

  const API_ROOT = "https://untrap.app/api/v3/options";
  const CLIENT_PROTOCOL = 3;
  const DELTA_SCHEMA = 1;
  const REMOTE_STORAGE_SCHEMA = 3;
  const TELEMETRY_SCHEMA = 1;
  const SIGNATURE_ALGORITHM = "RSA-PSS-SHA256";
  const SIGNATURE_KEY_ID = "options-v3-rsa-2026-08-528d0d4c";
  const RELEASE_SIGNATURE_KEYS = Object.freeze({
    [SIGNATURE_KEY_ID]: "MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAtguufe+L4s9iPpBG1rO5CWBPBxih66td4miQg44FJ/Hntzx02zAuIRZBEEav+qtcueKUj8DyMpTt5o/SM/zf322QmP/3YRPMVNzy+/wlZHE8tA5qyzbIif0PLu+8WV0S0VnZkXM5CVDwczgDmimz92lWRM/55Rx/FGD/3f9EW5WhJY2T9Amqo70YNCZ/5dYQL2MNm4gm4xUUaxlPyIDnlDHGvpA5R2QV/gtGg0kja2tK6A2egq2WKdop098mc5gazT58KBk+pu2nulUN2199WJFC0e4DFxp0wJ3vtdTelBqCL3lO2sPoF9pM/guyL8o9qOs52VAeRqbVfj1fK7u1zuKGfcEM/u9t1mAakcmi2SrEm0HSIYjfWZLMtCj55MkOiwV9M/7V6VfGMkaF51XDcMOqyw3nllHmsOUj8V6rxvKDNQwRY26jWEI+z9AaIOkIEwneUtczI4ySRsn/ZAlUAGE8/PGgnedFFNyuXDLwRHCyvWaMnKiz0LEBEp91CV2pAgMBAAE=",
  });
  const REMOTE_RELEASE_KEYS = Object.freeze({
    untrap: "untrap_options_v3_remote_release",
    socialfocus: "socialFocus_options_v3_remote_release",
    shortsblocker: "shortsBlocker_options_v3_remote_release",
  });
  const RELEASE_ID_PATTERN = /^[a-z0-9]+-\d+\.\d+\.\d+-[a-f0-9]{12}$/;
  const SHA256_PATTERN = /^[a-f0-9]{64}$/;
  const REQUIRED_ARTIFACTS = Object.freeze([
    "core.json",
    "effects/all.json",
    "effects/desktop.json",
    "effects/mobile.json",
  ]);

  function browserApi(value) {
    const api = value ?? root.browser ?? root.chrome;
    if (!api?.runtime?.getURL) throw new Error("options_bundle_browser_api_missing");
    return api;
  }

  async function fetchText(api, relativePath) {
    const response = await fetch(api.runtime.getURL(`shared/options/bundle/${relativePath}`), {
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`options_bundle_${relativePath}_${response.status}`);
    return response.text();
  }

  async function fetchRemote(url, { method = "GET", body = null } = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    try {
      const response = await fetch(url, {
        cache: "no-store",
        method,
        headers: body == null ? undefined : { "Content-Type": "application/json" },
        body: body == null ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`options_remote_http_${response.status}`);
      return response;
    } catch (error) {
      if (error?.name === "AbortError") throw new Error("options_remote_timeout");
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  async function sha256(text) {
    if (typeof root.crypto?.subtle?.digest !== "function") {
      throw new Error("options_remote_crypto_unavailable");
    }
    const bytes = new TextEncoder().encode(text);
    const digest = await root.crypto.subtle.digest("SHA-256", bytes);
    return {
      bytes: bytes.byteLength,
      sha256: [...new Uint8Array(digest)]
        .map((value) => value.toString(16).padStart(2, "0"))
        .join(""),
    };
  }

  function validateRemoteManifest(value, productId) {
    if (
      !value ||
      value.schemaVersion !== 1 ||
      value.product?.id !== productId ||
      !RELEASE_ID_PATTERN.test(value.releaseId ?? "") ||
      !SHA256_PATTERN.test(value.contentHash ?? "") ||
      !Array.isArray(value.artifacts)
    ) {
      throw new Error("options_remote_manifest_invalid");
    }
    const artifacts = new Map();
    for (const artifact of value.artifacts) {
      if (
        !artifact ||
        typeof artifact.path !== "string" ||
        !Number.isSafeInteger(artifact.bytes) ||
        artifact.bytes < 0 ||
        !SHA256_PATTERN.test(artifact.sha256 ?? "") ||
        artifacts.has(artifact.path)
      ) {
        throw new Error("options_remote_manifest_invalid");
      }
      artifacts.set(artifact.path, artifact);
    }
    if (REQUIRED_ARTIFACTS.some((path) => !artifacts.has(path))) {
      throw new Error("options_remote_required_artifact_missing");
    }
    return { manifest: value, artifacts };
  }

  async function verifyRemoteArtifact(text, metadata, artifactPath) {
    if (typeof text !== "string" || !metadata) {
      throw new Error(`options_remote_artifact_missing_${artifactPath}`);
    }
    const digest = await sha256(text);
    if (digest.bytes !== metadata.bytes || digest.sha256 !== metadata.sha256) {
      throw new Error(`options_remote_integrity_${artifactPath.replaceAll("/", "_")}`);
    }
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(`options_remote_json_${artifactPath.replaceAll("/", "_")}`);
    }
  }

  function isObject(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }

  function isArrayIndexKey(key) {
    if (!/^(0|[1-9][0-9]*)$/.test(key)) return false;
    const value = Number(key);
    return Number.isSafeInteger(value) && value <= 4_294_967_294;
  }

  function canonicalClone(value) {
    if (Array.isArray(value)) return value.map(canonicalClone);
    if (!isObject(value)) return value;
    const keys = Object.keys(value).sort((left, right) => {
      const leftIndex = isArrayIndexKey(left);
      const rightIndex = isArrayIndexKey(right);
      if (leftIndex && rightIndex) return Number(left) - Number(right);
      if (leftIndex) return -1;
      if (rightIndex) return 1;
      return left < right ? -1 : left > right ? 1 : 0;
    });
    return Object.fromEntries(keys.map((key) => [key, canonicalClone(value[key])]));
  }

  function canonicalJsonText(value) {
    return `${JSON.stringify(canonicalClone(value), null, 2)}\n`;
  }

  function decodeBase64(value) {
    const normalized = String(value).replaceAll("-", "+").replaceAll("_", "/");
    const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
    const binary = root.atob(padded);
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  }

  function signatureMessage(manifest, manifestSha256, signedAt) {
    return canonicalJsonText({
      domain: "untrap.options.v3.release",
      product: manifest.product.id,
      releaseId: manifest.releaseId,
      manifestSha256,
      contentHash: manifest.contentHash,
      signedAt,
    });
  }

  async function verifyReleaseSignature(
    manifest,
    envelope,
    signatureKeyring = RELEASE_SIGNATURE_KEYS,
  ) {
    const expectedFields = [
      "algorithm",
      "contentHash",
      "keyId",
      "manifestSha256",
      "product",
      "releaseId",
      "schemaVersion",
      "signature",
      "signedAt",
    ];
    const manifestSha256 = (await sha256(canonicalJsonText(manifest))).sha256;
    if (
      !isObject(envelope) ||
      canonicalJsonText(Object.keys(envelope).sort()) !== canonicalJsonText(expectedFields) ||
      envelope.schemaVersion !== 1 || envelope.algorithm !== SIGNATURE_ALGORITHM ||
      envelope.releaseId !== manifest.releaseId || envelope.product !== manifest.product.id ||
      envelope.contentHash !== manifest.contentHash ||
      envelope.manifestSha256 !== manifestSha256 ||
      typeof envelope.signedAt !== "string" || typeof envelope.signature !== "string" ||
      typeof signatureKeyring[envelope.keyId] !== "string"
    ) {
      throw new Error("options_remote_signature_contract_invalid");
    }
    let signature;
    let publicKey;
    try {
      signature = decodeBase64(envelope.signature);
      publicKey = await root.crypto.subtle.importKey(
        "spki",
        decodeBase64(signatureKeyring[envelope.keyId]),
        { name: "RSA-PSS", hash: "SHA-256" },
        false,
        ["verify"],
      );
    } catch {
      throw new Error("options_remote_signature_key_invalid");
    }
    const valid = await root.crypto.subtle.verify(
      { name: "RSA-PSS", saltLength: 32 },
      publicKey,
      signature,
      new TextEncoder().encode(signatureMessage(manifest, manifestSha256, envelope.signedAt)),
    );
    if (!valid) throw new Error("options_remote_signature_invalid");
    return structuredClone(envelope);
  }

  function sameValue(left, right) {
    return canonicalJsonText(left) === canonicalJsonText(right);
  }

  function artifactKind(path) {
    if (path === "core.json") return "core";
    if (["effects/all.json", "effects/desktop.json", "effects/mobile.json"].includes(path)) {
      return "effects";
    }
    if (/^locales\/[A-Za-z0-9-]+\.json$/.test(path)) return "locale";
    throw new Error(`options_delta_path_unsupported_${String(path).replaceAll("/", "_")}`);
  }

  function entityCollection(values, idField, path, name) {
    if (!Array.isArray(values)) throw new Error(`options_delta_collection_${path}_${name}`);
    const entities = {};
    const order = [];
    for (const value of values) {
      const id = isObject(value) ? value[idField] : null;
      if (typeof id !== "string" || !id || Object.hasOwn(entities, id)) {
        throw new Error(`options_delta_collection_${path}_${name}`);
      }
      entities[id] = structuredClone(value);
      order.push(id);
    }
    return { entities, order };
  }

  function emptyArtifactShape(path) {
    const kind = artifactKind(path);
    if (kind === "core") {
      return {
        kind,
        meta: { layout: {} },
        collections: Object.fromEntries([
          "capabilities",
          "bindings",
          "relations",
          "capabilityResolutions",
          "layoutCategories",
        ].map((name) => [name, { entities: {}, order: [] }])),
      };
    }
    if (kind === "effects") {
      return { kind, meta: {}, collections: { effectSets: { entities: {}, order: [] } } };
    }
    return { kind, meta: {}, collections: { messages: { entities: {}, order: null } } };
  }

  function decomposeArtifact(path, document) {
    if (document == null) return emptyArtifactShape(path);
    if (!isObject(document)) throw new Error(`options_delta_document_${path}`);
    const kind = artifactKind(path);
    if (kind === "core") {
      if (!isObject(document.layout)) throw new Error("options_delta_core_layout");
      const meta = Object.fromEntries(Object.entries(document).filter(([key]) => ![
        "capabilities",
        "bindings",
        "relations",
        "capabilityResolutions",
        "layout",
      ].includes(key)));
      meta.layout = Object.fromEntries(
        Object.entries(document.layout).filter(([key]) => key !== "categories"),
      );
      return {
        kind,
        meta,
        collections: {
          capabilities: entityCollection(document.capabilities, "id", path, "capabilities"),
          bindings: entityCollection(document.bindings, "id", path, "bindings"),
          relations: entityCollection(document.relations, "id", path, "relations"),
          capabilityResolutions: entityCollection(
            document.capabilityResolutions,
            "capabilityId",
            path,
            "capabilityResolutions",
          ),
          layoutCategories: entityCollection(
            document.layout.categories,
            "id",
            path,
            "layoutCategories",
          ),
        },
      };
    }
    if (kind === "effects") {
      return {
        kind,
        meta: Object.fromEntries(
          Object.entries(document).filter(([key]) => key !== "effectSets"),
        ),
        collections: {
          effectSets: entityCollection(document.effectSets, "id", path, "effectSets"),
        },
      };
    }
    if (!isObject(document.messages) || Object.values(document.messages).some(
      (value) => typeof value !== "string",
    )) {
      throw new Error(`options_delta_locale_messages_${path}`);
    }
    return {
      kind,
      meta: Object.fromEntries(Object.entries(document).filter(([key]) => key !== "messages")),
      collections: {
        messages: { entities: structuredClone(document.messages), order: null },
      },
    };
  }

  function orderedEntities(collection, path, name) {
    const order = collection?.order;
    const entities = collection?.entities ?? {};
    if (!Array.isArray(order) || order.length !== Object.keys(entities).length ||
        order.some((id) => !Object.hasOwn(entities, id)) || new Set(order).size !== order.length) {
      throw new Error(`options_delta_order_${path}_${name}`);
    }
    return order.map((id) => structuredClone(entities[id]));
  }

  function composeArtifact(path, shape) {
    if (shape.kind === "core") {
      const layout = isObject(shape.meta.layout) ? shape.meta.layout : {};
      return {
        ...structuredClone(Object.fromEntries(
          Object.entries(shape.meta).filter(([key]) => key !== "layout"),
        )),
        capabilities: orderedEntities(shape.collections.capabilities, path, "capabilities"),
        bindings: orderedEntities(shape.collections.bindings, path, "bindings"),
        relations: orderedEntities(shape.collections.relations, path, "relations"),
        layout: {
          ...structuredClone(layout),
          categories: orderedEntities(
            shape.collections.layoutCategories,
            path,
            "layoutCategories",
          ),
        },
        capabilityResolutions: orderedEntities(
          shape.collections.capabilityResolutions,
          path,
          "capabilityResolutions",
        ),
      };
    }
    if (shape.kind === "effects") {
      return {
        ...structuredClone(shape.meta),
        effectSets: orderedEntities(shape.collections.effectSets, path, "effectSets"),
      };
    }
    return {
      ...structuredClone(shape.meta),
      messages: structuredClone(shape.collections.messages?.entities ?? {}),
    };
  }

  function validateCollectionChange(change, path, name) {
    if (!isObject(change)) throw new Error(`options_delta_change_${path}_${name}`);
    const removes = change.removes ?? [];
    const upserts = change.upserts ?? [];
    if (!Array.isArray(removes) || removes.some((id) => typeof id !== "string") ||
        new Set(removes).size !== removes.length || !Array.isArray(upserts) ||
        upserts.some((item) => !isObject(item) || typeof item.id !== "string" || !("value" in item)) ||
        new Set(upserts.map((item) => item.id)).size !== upserts.length ||
        ("order" in change && (!Array.isArray(change.order) ||
          change.order.some((id) => typeof id !== "string") ||
          new Set(change.order).size !== change.order.length))) {
      throw new Error(`options_delta_change_${path}_${name}`);
    }
  }

  function applyArtifactDelta(baseDocument, delta) {
    if (!isObject(delta) || typeof delta.path !== "string") {
      throw new Error("options_delta_artifact_invalid");
    }
    if (delta.targetArtifact == null) return null;
    const shape = decomposeArtifact(delta.path, baseDocument);
    if (delta.kind !== shape.kind || typeof delta.metaChanged !== "boolean") {
      throw new Error(`options_delta_kind_${delta.path}`);
    }
    if (delta.metaChanged) {
      if (!isObject(delta.meta)) throw new Error(`options_delta_meta_${delta.path}`);
      shape.meta = structuredClone(delta.meta);
    }
    for (const [name, change] of Object.entries(delta.collections ?? {})) {
      validateCollectionChange(change, delta.path, name);
      const collection = shape.collections[name];
      if (!collection) throw new Error(`options_delta_collection_unknown_${delta.path}_${name}`);
      const removed = new Set(change.removes ?? []);
      for (const id of removed) delete collection.entities[id];
      if (Array.isArray(collection.order)) {
        collection.order = collection.order.filter((id) => !removed.has(id));
      }
      for (const item of change.upserts ?? []) {
        collection.entities[item.id] = structuredClone(item.value);
        if (Array.isArray(collection.order) && !collection.order.includes(item.id)) {
          collection.order.push(item.id);
        }
      }
      if ("order" in change) collection.order = [...change.order];
    }
    return composeArtifact(delta.path, shape);
  }

  function collectionDelta(base, target) {
    const removes = Object.keys(base.entities).filter((id) => !Object.hasOwn(target.entities, id));
    const upserts = Object.keys(target.entities)
      .filter((id) => !Object.hasOwn(base.entities, id) ||
        !sameValue(base.entities[id], target.entities[id]))
      .map((id) => ({ id, value: structuredClone(target.entities[id]) }));
    const value = {};
    if (removes.length) value.removes = removes.sort();
    if (upserts.length) value.upserts = upserts;
    if (target.order !== null && !sameValue(base.order, target.order)) {
      value.order = [...target.order];
    }
    return Object.keys(value).length ? value : null;
  }

  function buildArtifactOverlay(path, baseDocument, targetDocument, baseMetadata, targetMetadata) {
    const base = decomposeArtifact(path, baseDocument);
    const target = decomposeArtifact(path, targetDocument);
    const collections = {};
    for (const name of new Set([...Object.keys(base.collections), ...Object.keys(target.collections)])) {
      const value = collectionDelta(
        base.collections[name] ?? { entities: {}, order: null },
        target.collections[name] ?? { entities: {}, order: null },
      );
      if (value) collections[name] = value;
    }
    const metaChanged = !sameValue(base.meta, target.meta);
    return {
      path,
      kind: target.kind,
      baseArtifact: baseMetadata ?? null,
      targetArtifact: targetMetadata ?? null,
      changed: metaChanged || Object.keys(collections).length > 0 ||
        !sameValue(baseMetadata ?? null, targetMetadata ?? null),
      metaChanged,
      ...(metaChanged ? { meta: structuredClone(target.meta) } : {}),
      ...(Object.keys(collections).length ? { collections } : {}),
    };
  }

  function metadataEqual(left, right) {
    return sameValue(left ?? null, right ?? null);
  }

  function createRemoteStore({
    browserApi: requestedApi,
    runtime,
    productId,
    gateCapabilityId,
    storageNamespace,
    signatureKeyring = RELEASE_SIGNATURE_KEYS,
    apiRoot = API_ROOT,
    storageKey = REMOTE_RELEASE_KEYS[productId],
    persistence = null,
  }) {
    const api = browserApi(requestedApi);
    if (!storageKey || typeof runtime?.createRuntime !== "function") {
      throw new Error("options_remote_store_config_invalid");
    }
    const productRoot = `${apiRoot}/${productId}`;
    const reader = persistence?.get
      ? persistence
      : api.storage?.local?.get
        ? api.storage.local
        : null;
    const writer = persistence?.get && persistence?.transaction
      ? persistence
      : null;
    let bundledManifestPromise = null;
    const bundledArtifacts = new Map();
    const verifiedRemoteSignatures = new Map();

    async function fetchAndVerifySignature(manifest) {
      const cached = verifiedRemoteSignatures.get(manifest.releaseId);
      if (cached) return structuredClone(cached);
      const url = `${productRoot}/releases/${encodeURIComponent(manifest.releaseId)}/signature`;
      const value = await (await fetchRemote(url)).json();
      const verified = await verifyReleaseSignature(manifest, value, signatureKeyring);
      verifiedRemoteSignatures.set(manifest.releaseId, verified);
      return structuredClone(verified);
    }

    async function fetchManifest() {
      const value = await (await fetchRemote(`${productRoot}/release`)).json();
      const manifest = validateRemoteManifest(value, productId).manifest;
      await fetchAndVerifySignature(manifest);
      return manifest;
    }

    async function fetchFullArtifact(releaseId, artifactPath, metadata) {
      const url = `${productRoot}/releases/${encodeURIComponent(releaseId)}` +
        `/artifacts/${artifactPath.split("/").map(encodeURIComponent).join("/")}`;
      const text = await (await fetchRemote(url)).text();
      await verifyRemoteArtifact(text, metadata, artifactPath);
      return text;
    }

    async function bundledContext() {
      bundledManifestPromise ??= (async () => {
        const text = await fetchText(api, "release.json");
        const manifest = validateRemoteManifest(JSON.parse(text), productId).manifest;
        return {
          manifest,
          artifacts: validateRemoteManifest(manifest, productId).artifacts,
          text,
        };
      })().catch((error) => {
        bundledManifestPromise = null;
        throw error;
      });
      return bundledManifestPromise;
    }

    async function bundledArtifact(path) {
      if (!bundledArtifacts.has(path)) {
        bundledArtifacts.set(path, (async () => {
          const context = await bundledContext();
          const metadata = context.artifacts.get(path) ?? null;
          if (!metadata) return { metadata: null, text: null, document: null };
          const text = await fetchText(api, path);
          const document = await verifyRemoteArtifact(text, metadata, path);
          return { metadata, text, document };
        })().catch((error) => {
          bundledArtifacts.delete(path);
          throw error;
        }));
      }
      return bundledArtifacts.get(path);
    }

    async function manifestDigest(manifest) {
      return (await sha256(canonicalJsonText(manifest))).sha256;
    }

    async function validateReleaseDelta(value, { baseManifest, targetManifest, paths }) {
      const base = validateRemoteManifest(baseManifest, productId);
      const target = validateRemoteManifest(targetManifest, productId);
      if (!isObject(value) || value.schemaVersion !== 1 || value.product !== productId ||
          !isObject(value.baseRelease) || !isObject(value.targetRelease) ||
          value.baseRelease.releaseId !== base.manifest.releaseId ||
          value.targetRelease.releaseId !== target.manifest.releaseId ||
          value.baseRelease.contentHash !== base.manifest.contentHash ||
          value.targetRelease.contentHash !== target.manifest.contentHash ||
          value.baseRelease.manifestSha256 !== await manifestDigest(base.manifest) ||
          value.targetRelease.manifestSha256 !== await manifestDigest(target.manifest) ||
          !SHA256_PATTERN.test(value.deltaHash ?? "") || !Array.isArray(value.artifacts)) {
        throw new Error("options_delta_contract_invalid");
      }
      const requested = new Set(paths);
      const entries = new Map();
      for (const delta of value.artifacts) {
        if (!isObject(delta) || typeof delta.path !== "string" ||
            !requested.has(delta.path) || entries.has(delta.path) ||
            delta.kind !== artifactKind(delta.path) ||
            !metadataEqual(delta.baseArtifact, base.artifacts.get(delta.path) ?? null) ||
            !metadataEqual(delta.targetArtifact, target.artifacts.get(delta.path) ?? null) ||
            typeof delta.changed !== "boolean" || typeof delta.metaChanged !== "boolean") {
          throw new Error("options_delta_artifact_contract_invalid");
        }
        entries.set(delta.path, delta);
      }
      if (entries.size !== requested.size) throw new Error("options_delta_scope_incomplete");
      return { value, entries };
    }

    async function fetchDelta({ baseManifest, targetManifest, paths }) {
      const query = new URLSearchParams({
        from_release_id: baseManifest.releaseId,
        to_release_id: targetManifest.releaseId,
        delta_schema: String(DELTA_SCHEMA),
      });
      for (const path of paths) query.append("path", path);
      const value = await (await fetchRemote(`${productRoot}/delta?${query}`)).json();
      return validateReleaseDelta(value, { baseManifest, targetManifest, paths });
    }

    function isLegacyActive(value) {
      return isObject(value) && value.schemaVersion === 1 && value.productId === productId &&
        RELEASE_ID_PATTERN.test(value.releaseId ?? "") && isObject(value.artifacts);
    }

    function validateOverlayActive(value, { allowUnsignedV2 = false } = {}) {
      const validSchema = value?.schemaVersion === REMOTE_STORAGE_SCHEMA ||
        (allowUnsignedV2 && value?.schemaVersion === 2);
      if (!isObject(value) || !validSchema || value.productId !== productId ||
          !RELEASE_ID_PATTERN.test(value.releaseId ?? "") ||
          !RELEASE_ID_PATTERN.test(value.baseBundleReleaseId ?? "") ||
          value.manifest?.releaseId !== value.releaseId ||
          value.contentHash !== value.manifest?.contentHash || !isObject(value.overlays) ||
          !Array.isArray(value.hydratedPaths) ||
          value.hydratedPaths.some((path) => typeof path !== "string") ||
          new Set(value.hydratedPaths).size !== value.hydratedPaths.length) {
        throw new Error("options_remote_overlay_invalid");
      }
      validateRemoteManifest(value.manifest, productId);
      if (value.schemaVersion === REMOTE_STORAGE_SCHEMA && !isObject(value.releaseSignature)) {
        throw new Error("options_remote_signature_missing");
      }
      for (const [path, overlay] of Object.entries(value.overlays)) {
        if (!value.hydratedPaths.includes(path) || overlay.path !== path || !overlay.changed) {
          throw new Error("options_remote_overlay_invalid");
        }
        artifactKind(path);
      }
      return value;
    }

    async function migrateLegacyActive(value) {
      const target = validateRemoteManifest(value.manifest, productId);
      const bundle = await bundledContext();
      const overlays = {};
      const hydratedPaths = [];
      for (const [path, text] of Object.entries(value.artifacts)) {
        if (typeof text !== "string") continue;
        try {
          artifactKind(path);
        } catch {
          continue;
        }
        const targetMetadata = target.artifacts.get(path);
        if (!targetMetadata) continue;
        const targetDocument = await verifyRemoteArtifact(text, targetMetadata, path);
        const bundled = await bundledArtifact(path);
        const overlay = buildArtifactOverlay(
          path,
          bundled.document,
          targetDocument,
          bundled.metadata,
          targetMetadata,
        );
        if (overlay.changed) overlays[path] = overlay;
        hydratedPaths.push(path);
      }
      if (REQUIRED_ARTIFACTS.some((path) => !hydratedPaths.includes(path))) {
        throw new Error("options_remote_legacy_required_artifact_missing");
      }
      const fallback = JSON.parse(value.artifacts["core.json"]).localeFallback;
      if (!hydratedPaths.includes(`locales/${fallback}.json`)) {
        throw new Error("options_remote_legacy_locale_missing");
      }
      const migrated = {
        schemaVersion: 2,
        productId,
        baseBundleReleaseId: bundle.manifest.releaseId,
        releaseId: value.releaseId,
        contentHash: value.contentHash,
        manifest: structuredClone(value.manifest),
        overlays,
        hydratedPaths: [...new Set(hydratedPaths)].sort(),
        activatedAt: Number.isFinite(value.activatedAt) ? value.activatedAt : Date.now(),
        migrationTrail: [{ from: 1, to: 2, migratedAt: Date.now() }],
        delivery: { mode: "entity-delta", downloadedFullArtifacts: 0 },
      };
      validateOverlayActive(migrated, { allowUnsignedV2: true });
      return migrated;
    }

    async function migrateOverlayV2(value) {
      validateOverlayActive(value, { allowUnsignedV2: true });
      const releaseSignature = await fetchAndVerifySignature(value.manifest);
      const trail = Array.isArray(value.migrationTrail)
        ? structuredClone(value.migrationTrail)
        : value.migration?.fromSchemaVersion === 1
          ? [{ from: 1, to: 2, migratedAt: value.migration.migratedAt ?? Date.now() }]
          : [];
      return {
        ...structuredClone(value),
        schemaVersion: REMOTE_STORAGE_SCHEMA,
        releaseSignature,
        migrationTrail: [...trail, { from: 2, to: 3, migratedAt: Date.now() }],
      };
    }

    async function migrateActive(value) {
      let migrated = value;
      const migrations = new Map([
        [1, migrateLegacyActive],
        [2, migrateOverlayV2],
      ]);
      while (migrated?.schemaVersion !== REMOTE_STORAGE_SCHEMA) {
        const migration = migrations.get(migrated?.schemaVersion);
        if (!migration) throw new Error("options_remote_migration_path_missing");
        migrated = await migration(migrated);
      }
      validateOverlayActive(migrated);
      await verifyReleaseSignature(
        migrated.manifest,
        migrated.releaseSignature,
        signatureKeyring,
      );
      return migrated;
    }

    async function getActive() {
      if (!reader) return null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const observed = writer ? await writer.transaction(async view => ({
          value: (await view.get(storageKey))[storageKey],
          version: view.version([storageKey]),
        })) : { value: (await reader.get(storageKey))?.[storageKey] };
        if (!observed.value) return null;
        let active = null;
        try {
          active = await migrateActive(observed.value);
          if (active.baseBundleReleaseId !== (await bundledContext()).manifest.releaseId) {
            active = null;
          }
        } catch {
          active = null;
          // Verification can require network work for an older cache. Fail
          // closed for this read, retaining the record for retry or coordinated
          // deactivation with its settings and runtime snapshot.
        }
        const unchanged = writer ? await writer.transaction(async view => {
          const current = (await view.get(storageKey))[storageKey];
          if (view.version([storageKey]) !== observed.version ||
              !sameValue(current, observed.value)) return false;
          if (active && !sameValue(active, observed.value)) {
            await view.set({ [storageKey]: active });
          }
          return true;
        }) : sameValue((await reader.get(storageKey))?.[storageKey], observed.value);
        if (unchanged) return active;
      }
      return null;
    }

    async function materializeOverlay(active, artifactPath) {
      const target = validateRemoteManifest(active.manifest, productId);
      const targetMetadata = target.artifacts.get(artifactPath);
      if (!targetMetadata || !active.hydratedPaths.includes(artifactPath)) {
        throw new Error(`options_remote_overlay_not_hydrated_${artifactPath}`);
      }
      const bundled = await bundledArtifact(artifactPath);
      const overlay = active.overlays[artifactPath] ?? null;
      if (!overlay && !metadataEqual(bundled.metadata, targetMetadata)) {
        throw new Error(`options_remote_overlay_missing_${artifactPath}`);
      }
      const document = overlay
        ? applyArtifactDelta(bundled.document, overlay)
        : bundled.document;
      const text = overlay ? canonicalJsonText(document) : bundled.text;
      await verifyRemoteArtifact(text, targetMetadata, artifactPath);
      return { document, text };
    }

    async function hydratePath(active, artifactPath) {
      const bundle = await bundledContext();
      const target = validateRemoteManifest(active.manifest, productId);
      const targetMetadata = target.artifacts.get(artifactPath);
      if (!targetMetadata) throw new Error("options_remote_artifact_not_declared");
      const bundled = await bundledArtifact(artifactPath);
      const delta = await fetchDelta({
        baseManifest: bundle.manifest,
        targetManifest: target.manifest,
        paths: [artifactPath],
      });
      const targetDocument = applyArtifactDelta(
        bundled.document,
        delta.entries.get(artifactPath),
      );
      const targetText = canonicalJsonText(targetDocument);
      await verifyRemoteArtifact(targetText, targetMetadata, artifactPath);
      const overlay = buildArtifactOverlay(
        artifactPath,
        bundled.document,
        targetDocument,
        bundled.metadata,
        targetMetadata,
      );
      const updated = structuredClone(active);
      if (overlay.changed) updated.overlays[artifactPath] = overlay;
      else delete updated.overlays[artifactPath];
      updated.hydratedPaths = [...new Set([...updated.hydratedPaths, artifactPath])].sort();
      if (writer) {
        await writer.transaction(async view => {
          const current = (await view.get(storageKey))[storageKey];
          if (current?.schemaVersion !== REMOTE_STORAGE_SCHEMA ||
              current.releaseId !== active.releaseId ||
              current.contentHash !== active.contentHash ||
              current.baseBundleReleaseId !== active.baseBundleReleaseId ||
              !sameValue(current.manifest, active.manifest)) return;
          const merged = structuredClone(current);
          if (overlay.changed) merged.overlays[artifactPath] = overlay;
          else delete merged.overlays[artifactPath];
          merged.hydratedPaths = [...new Set([...merged.hydratedPaths, artifactPath])].sort();
          await view.set({ [storageKey]: merged });
        });
      }
      return updated;
    }

    function sourceFor(activeValue, { allowHydration = true } = {}) {
      if (activeValue == null) {
        return {
          fetchManifest: fetchBundledManifest,
          fetchArtifact: async ({ releaseId, artifactPath }) => {
            if (releaseId !== (await bundledContext()).manifest.releaseId) {
              throw new Error("options_remote_release_mismatch");
            }
            return (await bundledArtifact(artifactPath)).text;
          },
        };
      }
      if (isLegacyActive(activeValue)) {
        const { artifacts } = validateRemoteManifest(activeValue.manifest, productId);
        return {
          fetchManifest: async () => structuredClone(activeValue.manifest),
          fetchArtifact: async ({ releaseId, artifactPath }) => {
            if (releaseId !== activeValue.releaseId) throw new Error("options_remote_release_mismatch");
            const cached = activeValue.artifacts[artifactPath];
            if (typeof cached === "string") return cached;
            const metadata = artifacts.get(artifactPath);
            if (!metadata) throw new Error("options_remote_artifact_not_declared");
            return fetchFullArtifact(releaseId, artifactPath, metadata);
          },
        };
      }
      validateOverlayActive(activeValue);
      let active = structuredClone(activeValue);
      const hydration = new Map();
      return {
        fetchManifest: async () => structuredClone(active.manifest),
        fetchArtifact: async ({ releaseId, artifactPath }) => {
          if (releaseId !== active.releaseId) throw new Error("options_remote_release_mismatch");
          if (!active.hydratedPaths.includes(artifactPath)) {
            const targetMetadata = validateRemoteManifest(
              active.manifest,
              productId,
            ).artifacts.get(artifactPath);
            const bundled = await bundledArtifact(artifactPath);
            if (targetMetadata && metadataEqual(targetMetadata, bundled.metadata)) {
              return bundled.text;
            }
            if (!allowHydration) throw new Error(`options_remote_stage_not_hydrated_${artifactPath}`);
            if (!hydration.has(artifactPath)) {
              hydration.set(artifactPath, hydratePath(active, artifactPath).then((updated) => {
                active = updated;
                return updated;
              }).finally(() => hydration.delete(artifactPath)));
            }
            await hydration.get(artifactPath);
          }
          return (await materializeOverlay(active, artifactPath)).text;
        },
      };
    }

    async function stageRelease({ manifest = null, expectedReleaseId = null } = {}) {
      const target = validateRemoteManifest(manifest ?? await fetchManifest(), productId);
      const releaseSignature = await fetchAndVerifySignature(target.manifest);
      if (expectedReleaseId && target.manifest.releaseId !== expectedReleaseId) {
        throw new Error("options_remote_rollout_release_mismatch");
      }
      const bundle = await bundledContext();
      const previous = await getActive();
      const baseManifest = previous?.manifest ?? bundle.manifest;
      const base = validateRemoteManifest(baseManifest, productId);
      const baseSource = previous ? sourceFor(previous, { allowHydration: false }) : null;
      const changedRequiredPaths = REQUIRED_ARTIFACTS.filter((path) =>
        !metadataEqual(base.artifacts.get(path), target.artifacts.get(path)),
      );
      const requiredDelta = changedRequiredPaths.length
        ? await fetchDelta({
            baseManifest,
            targetManifest: target.manifest,
            paths: changedRequiredPaths,
          })
        : null;
      const targetDocuments = {};
      for (const artifactPath of REQUIRED_ARTIFACTS) {
        const baseText = previous
          ? await baseSource.fetchArtifact({ releaseId: previous.releaseId, artifactPath })
          : (await bundledArtifact(artifactPath)).text;
        const baseDocument = baseText == null ? null : JSON.parse(baseText);
        const targetDocument = changedRequiredPaths.includes(artifactPath)
          ? applyArtifactDelta(baseDocument, requiredDelta.entries.get(artifactPath))
          : baseDocument;
        const targetText = canonicalJsonText(targetDocument);
        await verifyRemoteArtifact(
          targetText,
          target.artifacts.get(artifactPath),
          artifactPath,
        );
        targetDocuments[artifactPath] = targetDocument;
      }
      const fallbackLocale = targetDocuments["core.json"]?.localeFallback;
      const localePath = `locales/${fallbackLocale}.json`;
      if (typeof fallbackLocale !== "string" || !target.artifacts.has(localePath)) {
        throw new Error("options_remote_fallback_locale_missing");
      }
      const usePreviousLocale = previous?.hydratedPaths?.includes(localePath) &&
        validateRemoteManifest(previous.manifest, productId).artifacts.has(localePath);
      const localeBaseManifest = usePreviousLocale ? previous.manifest : bundle.manifest;
      const localeBase = validateRemoteManifest(localeBaseManifest, productId);
      const localeBaseText = usePreviousLocale
        ? await sourceFor(previous, { allowHydration: false }).fetchArtifact({
            releaseId: previous.releaseId,
            artifactPath: localePath,
          })
        : (await bundledArtifact(localePath)).text;
      const localeChanged = !metadataEqual(
        localeBase.artifacts.get(localePath),
        target.artifacts.get(localePath),
      );
      const localeDelta = localeChanged
        ? await fetchDelta({
            baseManifest: localeBaseManifest,
            targetManifest: target.manifest,
            paths: [localePath],
          })
        : null;
      const localeBaseDocument = localeBaseText == null ? null : JSON.parse(localeBaseText);
      const localeDocument = localeChanged
        ? applyArtifactDelta(localeBaseDocument, localeDelta.entries.get(localePath))
        : localeBaseDocument;
      await verifyRemoteArtifact(
        canonicalJsonText(localeDocument),
        target.artifacts.get(localePath),
        localePath,
      );
      targetDocuments[localePath] = localeDocument;

      const overlays = {};
      for (const [artifactPath, targetDocument] of Object.entries(targetDocuments)) {
        const bundled = await bundledArtifact(artifactPath);
        const overlay = buildArtifactOverlay(
          artifactPath,
          bundled.document,
          targetDocument,
          bundled.metadata,
          target.artifacts.get(artifactPath),
        );
        if (overlay.changed) overlays[artifactPath] = overlay;
      }
      const staged = {
        schemaVersion: REMOTE_STORAGE_SCHEMA,
        productId,
        baseBundleReleaseId: bundle.manifest.releaseId,
        releaseId: target.manifest.releaseId,
        contentHash: target.manifest.contentHash,
        manifest: structuredClone(target.manifest),
        releaseSignature,
        overlays,
        hydratedPaths: [...REQUIRED_ARTIFACTS, localePath].sort(),
        activatedAt: 0,
        delivery: {
          mode: "entity-delta",
          clientProtocol: CLIENT_PROTOCOL,
          deltaSchema: DELTA_SCHEMA,
          storageSchema: REMOTE_STORAGE_SCHEMA,
          downloadedFullArtifacts: 0,
          changedArtifacts: (requiredDelta?.value.stats.changedArtifacts ?? 0) +
            (localeDelta?.value.stats.changedArtifacts ?? 0),
          upserts: (requiredDelta?.value.stats.upserts ?? 0) +
            (localeDelta?.value.stats.upserts ?? 0),
          removes: (requiredDelta?.value.stats.removes ?? 0) +
            (localeDelta?.value.stats.removes ?? 0),
          operationBytes: (requiredDelta?.value.stats.operationBytes ?? 0) +
            (localeDelta?.value.stats.operationBytes ?? 0),
        },
      };
      validateOverlayActive(staged);
      let validationError = null;
      const stagedSource = sourceFor(staged, { allowHydration: false });
      const stagedRuntime = runtime.createRuntime({
        productId,
        gateCapabilityId,
        storageNamespace,
        resolveEligibility: async () => ({ eligible: true, forced: true }),
        fetchManifest: stagedSource.fetchManifest,
        fetchArtifact: stagedSource.fetchArtifact,
        onError(error) { validationError = error; },
      });
      const catalog = await stagedRuntime.loadCatalog({
        locale: fallbackLocale,
        platform: "desktop",
      });
      if (!catalog) throw validationError ?? new Error("options_remote_stage_invalid");
      return staged;
    }

    async function prepareActivation(staged) {
      const active = structuredClone(staged);
      validateOverlayActive(active);
      await verifyReleaseSignature(active.manifest, active.releaseSignature, signatureKeyring);
      return { ...active, activatedAt: Date.now() };
    }

    async function fetchUpdatePolicy() {
      return (await fetchRemote(`${productRoot}/update-policy`)).json();
    }

    async function fetchRollout({
      capabilityId,
      installationId,
      clientVersion,
      bundledReleaseId,
    }) {
      const query = new URLSearchParams({
        installation_id: installationId,
        client_version: clientVersion,
        client_protocol: String(CLIENT_PROTOCOL),
        delta_schema: String(DELTA_SCHEMA),
        storage_schema: String(REMOTE_STORAGE_SCHEMA),
        bundled_release_id: bundledReleaseId,
      });
      return (await fetchRemote(
        `${productRoot}/rollout/${encodeURIComponent(capabilityId)}?${query}`,
      )).json();
    }

    async function sendDeliveryEvent(value) {
      return (await fetchRemote(`${productRoot}/delivery-events`, {
        method: "POST",
        body: value,
      })).json();
    }

    async function fetchBundledManifest() {
      return structuredClone((await bundledContext()).manifest);
    }

    return Object.freeze({
      storageKey,
      fetchManifest,
      fetchDelta,
      fetchUpdatePolicy,
      fetchRollout,
      sendDeliveryEvent,
      fetchBundledManifest,
      getActive,
      stageRelease,
      prepareActivation,
      sourceFor,
    });
  }

  function createLoader({
    browserApi: requestedApi,
    runtime,
    productId,
    gateCapabilityId,
    storageNamespace,
    signatureKeyring = RELEASE_SIGNATURE_KEYS,
  }) {
    const api = browserApi(requestedApi);
    if (typeof runtime?.createRuntime !== "function") {
      throw new Error("options_bundle_runtime_missing");
    }
    const bundledClient = runtime.createRuntime({
      productId,
      gateCapabilityId,
      storageNamespace,
      resolveEligibility: async () => ({ eligible: true, forced: true }),
      fetchManifest: async () => JSON.parse(await fetchText(api, "release.json")),
      fetchArtifact: ({ artifactPath }) => fetchText(api, artifactPath),
      onError(error) {
        console.error("Bundled options-domain v3 load failed", error);
      },
    });
    const remoteStore = createRemoteStore({
      browserApi: api,
      runtime,
      productId,
      gateCapabilityId,
      storageNamespace,
      signatureKeyring,
    });
    let remoteClient = null;
    let remoteReleaseId = null;

    async function effectiveClient() {
      const active = await remoteStore.getActive();
      if (!active) return { client: bundledClient, remote: false };
      if (!remoteClient || remoteReleaseId !== active.releaseId) {
        const source = remoteStore.sourceFor(active);
        remoteReleaseId = active.releaseId;
        remoteClient = runtime.createRuntime({
          productId,
          gateCapabilityId,
          storageNamespace,
          resolveEligibility: async () => ({ eligible: true, forced: true }),
          fetchManifest: source.fetchManifest,
          fetchArtifact: source.fetchArtifact,
          onError(error) {
            console.error("Active options-domain v3 release failed", error);
          },
        });
      }
      return { client: remoteClient, remote: true };
    }
    return Object.freeze({
      async loadCatalog({
        locale = "en",
        platform = "desktop",
        knownLocalOptionIds = [],
      } = {}) {
        const effective = await effectiveClient();
        let catalog = await effective.client.loadCatalog({
          locale,
          platform,
          knownLocalOptionIds,
        });
        if (!catalog && effective.remote) {
          catalog = await bundledClient.loadCatalog({
            locale,
            platform,
            knownLocalOptionIds,
          });
        }
        if (!catalog) throw new Error("options_bundle_catalog_unavailable");
        return catalog;
      },
      async resolveCapability(capabilityId, value) {
        return (await effectiveClient()).client.resolveCapability(capabilityId, value);
      },
      async resolveBinding(bindingId, value) {
        return (await effectiveClient()).client.resolveBinding(bindingId, value);
      },
      async resolveLocalOption(options) {
        return (await effectiveClient()).client.resolveLocalOption(options);
      },
      resetCache() {
        bundledClient.resetCache();
        remoteClient?.resetCache();
        remoteClient = null;
        remoteReleaseId = null;
      },
      remoteStore,
    });
  }

  function relationProjection(relations, platform) {
    return (relations ?? [])
      .filter((relation) => relation.platform === "all" || relation.platform === platform)
      .map((relation) => ({
        id: relation.id,
        kind: relation.kind,
        platform: relation.platform,
        sourceBindingId: relation.sourceBindingId,
        sourceLocalOptionId: relation.sourceLocalOptionId,
        sourceScope: structuredClone(relation.sourceScope),
        sourcePath: [...(relation.sourcePath ?? [])],
        predicate: structuredClone(relation.predicate),
      }));
  }

  function optionFromControl(control, entry, platform) {
    const styles = structuredClone(entry?.stylesByPlatform?.[platform] ?? []);
    const dependency = (entry?.effectRelations ?? []).find(
      (relation) => relation.kind === "effect_depends_on" || relation.kind === "effective_when",
    );
    const option = {
      id: control.localOptionId,
      settings_id: control.localOptionId,
      name: control.label,
      type: TYPE_BY_CONTROL[control.control.type] ?? control.control.type,
      defaultValue: structuredClone(control.defaultValue),
      styles,
    };
    if (control.control.type === "enum") {
      option.selects = control.control.choices.map((choice) => ({
        id: choice.id,
        name: choice.label,
      }));
    }
    if (dependency?.sourceLocalOptionId) {
      option.dependsWithOption = dependency.sourceLocalOptionId;
    }
    return option;
  }

  function projectPopupCategories(catalog) {
    const entries = new Map(
      catalog.catalogEntries.map((entry) => [entry.bindingId, entry]),
    );
    const visibleRelations = (catalog.relations ?? []).filter(
      (relation) => relation.kind === "visible_when",
    );
    const relationByTarget = new Map(
      visibleRelations.map((relation) => [relation.targetBindingId, relation]),
    );
    const categories = [];

    for (const category of catalog.categories) {
      const groups = [];
      for (const group of category.groups) {
        const optionByBinding = new Map();
        for (const control of group.controls) {
          optionByBinding.set(
            control.bindingId,
            optionFromControl(control, entries.get(control.bindingId), catalog.platform),
          );
        }
        const roots = [];
        for (const control of group.controls) {
          const option = optionByBinding.get(control.bindingId);
          const relation = relationByTarget.get(control.bindingId);
          const parent = relation && optionByBinding.get(relation.sourceBindingId);
          if (!parent) {
            roots.push(option);
            continue;
          }
          const offBranch = relation.predicate?.operator === "equals" &&
            relation.predicate.value === false;
          const key = offBranch ? "childOffOptions" : "childOnOptions";
          parent[key] ??= [];
          parent[key].push(option);
        }
        if (roots.length) {
          groups.push({
            groupId: group.id,
            groupName: group.label,
            parentCategoryId: category.id,
            options: roots,
          });
        }
      }
      if (groups.length) {
        categories.push({
          categoryId: category.id,
          categoryName: category.label,
          categoryGroups: groups,
        });
      }
    }
    return categories;
  }

  function entryType(entry) {
    return TYPE_BY_CONTROL[entry.controlType] ?? entry.controlType;
  }

  function projectRuntimeData(catalog) {
    const result = { desktop: [], mobile: [] };
    for (const entry of catalog.catalogEntries) {
      for (const platform of ["desktop", "mobile"]) {
        const styles = structuredClone(entry.stylesByPlatform?.[platform] ?? []);
        if (!styles.length) continue;
        result[platform].push({
          category_id: entry.scope?.kind === "site" ? entry.scope.id : "global",
          styles,
          type: entryType(entry),
          settings_id: entry.localOptionId,
          is_mobile: platform === "mobile" ? 1 : 0,
          managed_relations: relationProjection(entry.effectRelations, platform),
        });
      }
    }
    return result;
  }

  function createDefinitions(catalog, { wrapped = false } = {}) {
    const controls = new Map();
    for (const category of catalog.categories) {
      for (const group of category.groups) {
        for (const control of group.controls) controls.set(control.bindingId, control);
      }
    }
    const definitions = new Map();
    for (const entry of catalog.catalogEntries) {
      const control = controls.get(entry.bindingId) ?? {
        localOptionId: entry.localOptionId,
        label: entry.localOptionId,
        control: { type: entry.controlType, choices: [] },
        defaultValue: entry.defaultsByPlatform?.[catalog.platform] ??
          entry.defaultsByPlatform?.all ?? false,
      };
      const option = optionFromControl(control, entry, catalog.platform);
      if (wrapped) {
        definitions.set(entry.localOptionId, {
          id: entry.localOptionId,
          option,
          categoryId: entry.scope?.kind === "site" ? entry.scope.id : "global",
          groupIds: new Set(),
          platforms: new Set(["desktop", "mobile"]),
          parentOptionIds: new Set(),
        });
      } else {
        definitions.set(entry.localOptionId, option);
      }
    }
    return definitions;
  }

  function projectShortsCatalog(catalog) {
    const bindingOrder = new Map();
    let nextOrder = 0;
    for (const category of catalog.categories) {
      for (const group of category.groups) {
        for (const control of group.controls) {
          if (!bindingOrder.has(control.bindingId)) {
            bindingOrder.set(control.bindingId, nextOrder++);
          }
        }
      }
    }
    const entries = [...catalog.catalogEntries].sort((left, right) =>
      (bindingOrder.get(left.bindingId) ?? Number.MAX_SAFE_INTEGER) -
      (bindingOrder.get(right.bindingId) ?? Number.MAX_SAFE_INTEGER),
    );
    return {
      schemaVersion: 1,
      optionsVersion: catalog.catalogVersion,
      releaseId: catalog.releaseId,
      delivery: {
        type: "options-domain-v3",
        scheduling: "server-policy",
        updates: "entity-delta",
        baseline: "bundled-release",
        authenticity: "rsa-pss-sha256",
        protocolVersion: CLIENT_PROTOCOL,
        storageSchemaVersion: REMOTE_STORAGE_SCHEMA,
        releaseEndpoint: "https://untrap.app/api/v3/options/shortsblocker/release",
      },
      options: entries.map((entry) => ({
        id: entry.localOptionId,
        name: entry.localOptionId,
        kind: entry.behaviorKinds.includes("styles_and_behavior_flag")
          ? "styles_and_behavior_flag"
          : "behavior_flag",
        defaultValue: entry.defaultsByPlatform?.desktop ??
          entry.defaultsByPlatform?.all ?? false,
        payloads: {
          desktop: structuredClone(entry.stylesByPlatform?.desktop ?? []),
          mobile: structuredClone(entry.stylesByPlatform?.mobile ?? []),
        },
        managedRelations: relationProjection(entry.effectRelations, "all"),
      })),
    };
  }

  root.OptionsBundleClient = Object.freeze({
    createLoader,
    createRemoteStore,
    createDefinitions,
    projectPopupCategories,
    projectRuntimeData,
    projectShortsCatalog,
    deltaInternals: Object.freeze({
      canonicalJsonText,
      applyArtifactDelta,
      buildArtifactOverlay,
      signatureMessage,
      verifyReleaseSignature,
      protocol: Object.freeze({
        client: CLIENT_PROTOCOL,
        deltaSchema: DELTA_SCHEMA,
        storageSchema: REMOTE_STORAGE_SCHEMA,
        telemetrySchema: TELEMETRY_SCHEMA,
      }),
    }),
  });
})(globalThis);
