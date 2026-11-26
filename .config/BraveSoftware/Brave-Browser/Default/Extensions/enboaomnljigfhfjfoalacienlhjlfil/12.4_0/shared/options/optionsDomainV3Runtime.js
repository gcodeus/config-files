/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function installOptionsDomainV3Runtime(root) {
  root.UnTrapShared ??= {};
  if (root.UnTrapShared.optionsDomainV3Runtime) return;

  const RELEASE_ID_PATTERN = /^[a-z0-9]+-\d+\.\d+\.\d+-[a-f0-9]{12}$/;
  const SHA256_PATTERN = /^[a-f0-9]{64}$/;
  const PLATFORMS = ["all", "desktop", "mobile"];
  const EFFECT_KINDS = [
    "legacy_styles",
    "css_hide",
    "css_rule",
    "behavior_adapter",
  ];
  const RELATION_KINDS = [
    "effect_depends_on",
    "effective_when",
    "enabled_when",
    "visible_when",
  ];
  const FORBIDDEN_CSS = [/@import\b/i, /javascript\s*:/i, /expression\s*\(/i, /<\/\s*style/i];
  const BEHAVIOR_BINDINGS = {
    untrap: { dynamic_channel_tab_visibility: ["untrap_channel_hide_channel_menu_button_shorts"] },
    socialfocus: {},
    shortsblocker: {
      behavior_flag: ["shortsBlocker_redirectShortsToTheDefaultPlayer"],
      styles_and_behavior_flag: ["shortsBlocker_disableInfiniteShortsScrolling", "shortsBlocker_hideShorts"],
    },
  };
  const CONTROL_TYPES_BY_PRODUCT = {
    untrap: ["boolean", "color", "enum", "scalar"],
    socialfocus: ["boolean", "enum"],
    shortsblocker: ["boolean"],
  };

  function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function isJsonScalar(value) {
    return value === null || typeof value === "string" || typeof value === "boolean" || Number.isFinite(value);
  }

  function effectStrings(value) {
    if (typeof value === "string") return [value];
    if (Array.isArray(value)) return value.flatMap(effectStrings);
    if (isObject(value)) return Object.values(value).flatMap(effectStrings);
    return [];
  }

  function effectPayloadIsSupported(effect) {
    if (effect.kind === "behavior_adapter") return false;
    const strings = effectStrings(effect.payload);
    if (strings.some((value) => value.length > 2 * 1024 * 1024 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value) || FORBIDDEN_CSS.some((pattern) => pattern.test(value)))) return false;
    if (["css_hide", "css_rule"].includes(effect.kind)) {
      if (!effect.payload.length || effect.payload.some((value) => typeof value !== "string" || !value.trim())) return false;
      if (effect.kind === "css_hide" && effect.payload.some((value) => value.includes("{") || value.includes("}"))) return false;
      if (effect.kind === "css_rule" && effect.payload.some((value) => !value.includes("{") || !value.includes("}") || !/!important/i.test(value))) return false;
    }
    return true;
  }

  async function verifyArtifact(content, metadata, errorCode) {
    if (typeof content !== "string" || !isObject(metadata)) {
      throw new Error(errorCode);
    }
    if (typeof root.crypto?.subtle?.digest !== "function") {
      throw new Error("options_domain_v3_crypto_unavailable");
    }
    const bytes = new TextEncoder().encode(content);
    const digest = await root.crypto.subtle.digest("SHA-256", bytes);
    const sha256 = [...new Uint8Array(digest)]
      .map((value) => value.toString(16).padStart(2, "0"))
      .join("");
    if (bytes.byteLength !== metadata.bytes || sha256 !== metadata.sha256) {
      throw new Error(errorCode);
    }
    try {
      return JSON.parse(content);
    } catch {
      throw new Error(`${errorCode}_json`);
    }
  }

  function validateValue(control, value) {
    if (control?.type === "boolean") return typeof value === "boolean";
    if (control?.type === "enum") {
      return value === "default" || (control.choices ?? []).some((choice) => choice.id === String(value));
    }
    if (control?.type === "color") return typeof value === "string";
    if (control?.type === "scalar") {
      return typeof value === "string" || Number.isFinite(value);
    }
    return false;
  }

  function normalizeLocale(value) {
    return typeof value === "string"
      ? value.trim().replaceAll("_", "-").toLowerCase()
      : "";
  }

  function platformMatches(candidate, platform) {
    return candidate === "all" || candidate === platform;
  }

  function localizedMessage(messages, fallbackMessages, key) {
    const localized = messages?.[key];
    if (typeof localized === "string" && localized.trim()) return localized;
    const fallback = fallbackMessages?.[key];
    return typeof fallback === "string" && fallback.trim() ? fallback : key;
  }

  function validateLocaleDocument(value, bundle, locale) {
    if (
      !isObject(value) ||
      value.schemaVersion !== 1 ||
      value.productId !== bundle.core.product.id ||
      value.catalogVersion !== bundle.core.product.catalogVersion ||
      value.locale !== locale ||
      value.fallbackLocale !== bundle.core.localeFallback ||
      !isObject(value.messages) ||
      Object.values(value.messages).some((message) => typeof message !== "string")
    ) {
      throw new Error("options_domain_v3_locale_invalid");
    }
    return value;
  }

  function projectCatalog(bundle, localeDocument, fallbackDocument, {
    platform,
    knownLocalOptionIds = [],
  }) {
    if (!["desktop", "mobile"].includes(platform)) {
      throw new Error("options_domain_v3_catalog_platform_invalid");
    }
    const known = new Set(
      Array.isArray(knownLocalOptionIds)
        ? knownLocalOptionIds.filter((id) => typeof id === "string")
        : [],
    );
    const message = (key) => localizedMessage(
      localeDocument.messages,
      fallbackDocument.messages,
      key,
    );
    const controlsByGroup = new Map();
    const visibleBindingIds = new Set();

    for (const binding of bundle.bindings.values()) {
      if (
        binding.exposed !== true ||
        !bundle.gateCapabilityIds.has(binding.capabilityId) ||
        known.has(binding.localOptionId)
      ) continue;
      const capability = bundle.capabilities.get(binding.capabilityId);
      for (const placement of binding.placements ?? []) {
        if (!platformMatches(placement.platform, platform)) continue;
        const groupKey = `${placement.categoryId}\0${placement.groupId}`;
        const controls = controlsByGroup.get(groupKey) ?? [];
        controls.push({
          id: `${binding.id}:${placement.platform}:${placement.categoryId}:${placement.groupId}:${placement.order}:${placement.depth}`,
          bindingId: binding.id,
          capabilityId: binding.capabilityId,
          capabilityKind: capability.kind,
          localOptionId: binding.localOptionId,
          label: message(placement.labelKey || capability.labelKey),
          control: {
            type: capability.control.type,
            choices: (capability.control.choices ?? []).map((choice) => ({
              id: choice.id,
              label: message(
                placement.choiceLabelKeys?.[choice.id] || choice.labelKey,
              ),
            })),
          },
          defaultValue:
            binding.defaultsByPlatform?.[platform] ??
            binding.defaultsByPlatform?.all ??
            false,
          scope: structuredClone(binding.scope),
          storage: structuredClone(binding.storage),
          order: placement.order,
          depth: placement.depth,
        });
        controlsByGroup.set(groupKey, controls);
        visibleBindingIds.add(binding.id);
      }
    }

    const categories = [];
    for (const category of bundle.core.layout.categories ?? []) {
      const groups = [];
      for (const group of category.groups ?? []) {
        const controls = controlsByGroup.get(`${category.id}\0${group.id}`) ?? [];
        if (!controls.length) continue;
        controls.sort((left, right) =>
          left.order - right.order ||
          left.depth - right.depth ||
          left.id.localeCompare(right.id),
        );
        groups.push({
          id: group.id,
          label: message(group.labelKeys?.[platform] || group.labelKeys?.all),
          order: group.order,
          controls,
        });
      }
      if (!groups.length) continue;
      groups.sort((left, right) => left.order - right.order || left.id.localeCompare(right.id));
      categories.push({
        id: category.id,
        label: message(category.labelKeys?.[platform] || category.labelKeys?.all),
        order: category.order,
        groups,
      });
    }
    categories.sort((left, right) => left.order - right.order || left.id.localeCompare(right.id));

    return {
      schemaVersion: 1,
      productId: bundle.core.product.id,
      releaseId: bundle.releaseId,
      catalogVersion: bundle.core.product.catalogVersion,
      locale: localeDocument.locale,
      fallbackLocale: fallbackDocument.locale,
      platform,
      categories,
      bindings: [...bundle.bindings.values()]
        .filter((binding) => bundle.gateCapabilityIds.has(binding.capabilityId))
        .map((binding) => ({
          id: binding.id,
          capabilityId: binding.capabilityId,
          localOptionId: binding.localOptionId,
          scope: structuredClone(binding.scope),
          storage: structuredClone(binding.storage),
          previousStoragePaths: structuredClone(binding.previousStoragePaths ?? []),
          defaultsByPlatform: structuredClone(binding.defaultsByPlatform ?? {}),
        })),
      catalogEntries: [...bundle.bindings.values()]
        .filter((binding) => bundle.gateCapabilityIds.has(binding.capabilityId))
        .map((binding) => catalogEntry(binding, bundle)),
      relations: (bundle.core.relations ?? [])
        .filter((relation) =>
          platformMatches(relation.platform, platform) &&
          (
            visibleBindingIds.has(relation.sourceBindingId) ||
            visibleBindingIds.has(relation.targetBindingId)
          ),
        )
        .map((relation) => structuredClone(relation)),
    };
  }

  function validateManifest(value, productId) {
    if (
      !isObject(value) ||
      value.schemaVersion !== 1 ||
      value.product?.id !== productId ||
      !RELEASE_ID_PATTERN.test(value.releaseId ?? "") ||
      !Array.isArray(value.artifacts)
    ) {
      throw new Error("options_domain_v3_manifest_invalid");
    }
    const artifacts = new Map();
    for (const artifact of value.artifacts) {
      if (
        !isObject(artifact) ||
        typeof artifact.path !== "string" ||
        !Number.isSafeInteger(artifact.bytes) ||
        artifact.bytes < 0 ||
        !SHA256_PATTERN.test(artifact.sha256 ?? "") ||
        artifacts.has(artifact.path)
      ) {
        throw new Error("options_domain_v3_manifest_invalid");
      }
      artifacts.set(artifact.path, artifact);
    }
    for (const path of [
      "core.json",
      "effects/all.json",
      "effects/desktop.json",
      "effects/mobile.json",
    ]) {
      if (!artifacts.has(path)) {
        throw new Error("options_domain_v3_runtime_artifact_missing");
      }
    }
    return { manifest: value, artifacts };
  }

  function validateBundle(core, effectDocuments, config) {
    if (
      !isObject(core) ||
      core.schemaVersion !== 1 ||
      core.modelSchemaVersion !== 3 ||
      core.product?.id !== config.productId ||
      !Array.isArray(core.capabilities) ||
      !Array.isArray(core.bindings) ||
      !Array.isArray(core.capabilityResolutions) ||
      !Array.isArray(core.relations) ||
      !isObject(core.layout) ||
      !Array.isArray(core.layout.categories) ||
      typeof core.localeFallback !== "string"
    ) {
      throw new Error("options_domain_v3_core_invalid");
    }
    const clientContract = core.clientContract ?? {
      schemaVersion: 1,
      runtimeApi: "options-domain-v3",
      dynamicRendererVersion: 0,
      controlTypes: ["boolean", "color", "enum", "scalar"],
      relationKinds: [],
    };
    if (
      !isObject(clientContract) ||
      clientContract.schemaVersion !== 1 ||
      clientContract.runtimeApi !== "options-domain-v3" ||
      !Number.isSafeInteger(clientContract.dynamicRendererVersion) ||
      clientContract.dynamicRendererVersion < 0 ||
      clientContract.dynamicRendererVersion > 1 ||
      !Array.isArray(clientContract.controlTypes) ||
      clientContract.controlTypes.some((type) => !["boolean", "color", "enum", "scalar"].includes(type)) ||
      !Array.isArray(clientContract.relationKinds) ||
      clientContract.relationKinds.some((kind) => !["effect_depends_on", "effective_when", "enabled_when", "visible_when"].includes(kind))
    ) {
      throw new Error("options_domain_v3_client_contract_unsupported");
    }
    const capabilities = new Map();
    for (const capability of core.capabilities) {
      if (
        !isObject(capability) ||
        typeof capability.id !== "string" ||
        capabilities.has(capability.id) ||
        !isObject(capability.control)
      ) {
        throw new Error("options_domain_v3_capability_invalid");
      }
      capabilities.set(capability.id, capability);
    }
    const bindings = new Map();
    const bindingsByLocalId = new Map();
    const validStoragePath = (binding, path) => (
      Array.isArray(path) &&
      path.length > 0 &&
      path.every((part) => typeof part === "string" && part) &&
      (
        (
          ["untrap", "shortsblocker"].includes(config.productId) &&
          path.length === 1 &&
          path[0] === binding.localOptionId
        ) ||
        (
          config.productId === "socialfocus" &&
          (
            (
              binding.scope?.kind === "global" &&
              path.length === 1 &&
              path[0] === binding.localOptionId
            ) ||
            (
              binding.scope?.kind === "site" &&
              path.length === 2 &&
              path[0] === binding.scope.id &&
              path[1] === binding.localOptionId
            )
          )
        )
      )
    );
    const validPreviousStoragePath = (path) => (
      Array.isArray(path) &&
      path.length > 0 &&
      path.every((part) => typeof part === "string" && part) &&
      (
        (["untrap", "shortsblocker"].includes(config.productId) && path.length === 1) ||
        (config.productId === "socialfocus" && [1, 2].includes(path.length))
      )
    );
    for (const binding of core.bindings) {
      const previousStoragePaths = binding?.previousStoragePaths ?? [];
      const encodedPreviousPaths = Array.isArray(previousStoragePaths)
        ? previousStoragePaths.map((path) => JSON.stringify(path))
        : [];
      if (
        !isObject(binding) ||
        typeof binding.id !== "string" ||
        bindings.has(binding.id) ||
        binding.product !== config.productId ||
        typeof binding.localOptionId !== "string" ||
        !isObject(binding.scope) ||
        !["global", "site"].includes(binding.scope.kind) ||
        typeof binding.scope.id !== "string" ||
        !binding.scope.id ||
        !isObject(binding.storage) ||
        binding.storage.namespace !== config.storageNamespace ||
        !validStoragePath(binding, binding.storage.path) ||
        !Array.isArray(previousStoragePaths) ||
        previousStoragePaths.length > 20 ||
        previousStoragePaths.some((path) => !validPreviousStoragePath(path)) ||
        new Set(encodedPreviousPaths).size !== encodedPreviousPaths.length ||
        encodedPreviousPaths.includes(JSON.stringify(binding.storage.path)) ||
        !Array.isArray(binding.effectRefs) ||
        binding.effectRefs.some(
          (reference) =>
            !isObject(reference) ||
            typeof reference.effectSetId !== "string" ||
            !PLATFORMS.includes(reference.platform),
        ) ||
        !Array.isArray(binding.behaviorKinds) ||
        binding.behaviorKinds.some(
          (kind) => !BEHAVIOR_BINDINGS[config.productId]?.[kind]?.includes(binding.localOptionId),
        ) ||
        !capabilities.has(binding.capabilityId) ||
        !CONTROL_TYPES_BY_PRODUCT[config.productId].includes(
          capabilities.get(binding.capabilityId).control.type,
        )
      ) {
        throw new Error("options_domain_v3_binding_invalid");
      }
      bindings.set(binding.id, binding);
      const local = bindingsByLocalId.get(binding.localOptionId) ?? [];
      local.push(binding);
      bindingsByLocalId.set(binding.localOptionId, local);
    }
    const resolutions = new Map();
    const relationIds = new Set();
    for (const relation of core.relations) {
      const source = bindings.get(relation?.sourceBindingId);
      const target = bindings.get(relation?.targetBindingId);
      if (
        !isObject(relation) ||
        typeof relation.id !== "string" ||
        relationIds.has(relation.id) ||
        !RELATION_KINDS.includes(relation.kind) ||
        !PLATFORMS.includes(relation.platform) ||
        !source ||
        !target ||
        source.id === target.id ||
        source.scope.kind !== target.scope.kind ||
        source.scope.id !== target.scope.id ||
        !isObject(relation.predicate) ||
        !["equals", "truthy"].includes(relation.predicate.operator) ||
        !isJsonScalar(relation.predicate.value) ||
        (relation.predicate.operator === "truthy" && relation.predicate.value !== true)
      ) throw new Error("options_domain_v3_relation_invalid");
      relationIds.add(relation.id);
    }
    for (const resolution of core.capabilityResolutions) {
      if (
        !isObject(resolution) ||
        typeof resolution.capabilityId !== "string" ||
        resolutions.has(resolution.capabilityId) ||
        !Array.isArray(resolution.capabilityIds) ||
        resolution.capabilityIds.some((id) => !capabilities.has(id)) ||
        !Array.isArray(resolution.bindingIds) ||
        resolution.bindingIds.some((id) => !bindings.has(id))
      ) {
        throw new Error("options_domain_v3_resolution_invalid");
      }
      resolutions.set(resolution.capabilityId, resolution);
    }
    const gate = resolutions.get(config.gateCapabilityId);
    if (!gate || !gate.capabilityIds.includes(config.gateCapabilityId)) {
      throw new Error("options_domain_v3_gate_missing");
    }

    const effectSets = new Map();
    for (const platform of PLATFORMS) {
      const document = effectDocuments[platform];
      if (
        !isObject(document) ||
        document.schemaVersion !== 1 ||
        document.productId !== config.productId ||
        document.platform !== platform ||
        !Array.isArray(document.effectSets)
      ) {
        throw new Error("options_domain_v3_effect_pack_invalid");
      }
      for (const effect of document.effectSets) {
        if (
          !isObject(effect) ||
          typeof effect.id !== "string" ||
          effectSets.has(effect.id) ||
          !PLATFORMS.includes(effect.platform) ||
          !EFFECT_KINDS.includes(effect.kind) ||
          !Array.isArray(effect.payload) ||
          !effectPayloadIsSupported(effect)
        ) {
          throw new Error("options_domain_v3_effect_invalid");
        }
        effectSets.set(effect.id, effect);
      }
    }
    for (const binding of bindings.values()) {
      if (binding.effectRefs.some((reference) => {
        const effect = effectSets.get(reference.effectSetId);
        const capability = capabilities.get(binding.capabilityId);
        return !effect || reference.platform !== effect.platform ||
          (["css_hide", "css_rule"].includes(effect.kind) && capability.control.type !== "boolean");
      })) {
        throw new Error("options_domain_v3_effect_reference_invalid");
      }
    }
    return {
      core,
      clientContract,
      capabilities,
      bindings,
      bindingsByLocalId,
      resolutions,
      gateCapabilityIds: new Set(gate.capabilityIds),
      effectSets,
    };
  }

  function catalogEntry(binding, bundle) {
    const capability = bundle.capabilities.get(binding.capabilityId);
    const stylesByPlatform = { desktop: [], mobile: [] };
    const behaviorKinds = new Set(binding.behaviorKinds);
    for (const reference of binding.effectRefs) {
      const effect = bundle.effectSets.get(reference.effectSetId);
      if (effect.kind === "behavior_adapter") {
        for (const adapter of effect.payload) {
          if (typeof adapter === "string" && adapter) behaviorKinds.add(adapter);
        }
        continue;
      }
      if (!["legacy_styles", "css_hide", "css_rule"].includes(effect.kind)) continue;
      for (const platform of ["desktop", "mobile"]) {
        if (effect.platform === "all" || effect.platform === platform) {
          stylesByPlatform[platform].push(...structuredClone(effect.payload));
        }
      }
    }
    const effectRelations = [];
    for (const relation of bundle.core.relations ?? []) {
      if (
        relation.targetBindingId !== binding.id ||
        !["effect_depends_on", "effective_when"].includes(relation.kind)
      ) continue;
      const source = bundle.bindings.get(relation.sourceBindingId);
      if (!source) throw new Error("options_domain_v3_relation_source_missing");
      effectRelations.push({
        id: relation.id,
        kind: relation.kind,
        platform: relation.platform,
        sourceBindingId: source.id,
        sourceLocalOptionId: source.localOptionId,
        sourceScope: structuredClone(source.scope),
        sourcePath: [...source.storage.path],
        predicate: structuredClone(relation.predicate),
      });
    }
    return {
      bindingId: binding.id,
      capabilityId: binding.capabilityId,
      controlType: capability.control.type,
      localOptionId: binding.localOptionId,
      scope: structuredClone(binding.scope),
      defaultsByPlatform: structuredClone(binding.defaultsByPlatform ?? {}),
      previousStoragePaths: structuredClone(binding.previousStoragePaths ?? []),
      behaviorKinds: [...behaviorKinds],
      stylesByPlatform,
      effectRelations,
    };
  }

  function planForBindings(bundle, selectedBindings, value, capabilityId) {
    const operations = [];
    const catalogBindings = new Map();
    for (const binding of selectedBindings) {
      const capability = bundle.capabilities.get(binding.capabilityId);
      if (!bundle.gateCapabilityIds.has(binding.capabilityId)) {
        throw new Error("options_domain_v3_capability_outside_gate");
      }
      if (!validateValue(capability.control, value)) {
        throw new Error("options_domain_v3_value_invalid");
      }
      operations.push({
        bindingId: binding.id,
        capabilityId: binding.capabilityId,
        namespace: binding.storage.namespace,
        path: [...binding.storage.path],
        value,
      });
      catalogBindings.set(binding.id, binding);
      for (const relation of bundle.core.relations ?? []) {
        if (
          relation.sourceBindingId === binding.id &&
          ["effect_depends_on", "effective_when"].includes(relation.kind)
        ) {
          const target = bundle.bindings.get(relation.targetBindingId);
          if (!target) throw new Error("options_domain_v3_relation_target_missing");
          catalogBindings.set(target.id, target);
        }
      }
    }
    if (operations.length === 0) throw new Error("options_domain_v3_plan_empty");
    const catalogEntries = [...catalogBindings.values()]
      .map((binding) => catalogEntry(binding, bundle));
    return {
      schemaVersion: 1,
      product: bundle.core.product.id,
      releaseId: bundle.releaseId,
      gateCapabilityId: bundle.gateCapabilityId,
      capabilityId,
      operations,
      catalogEntries,
    };
  }

  function createRuntime(config) {
    if (
      !isObject(config) ||
      typeof config.productId !== "string" ||
      typeof config.gateCapabilityId !== "string" ||
      typeof config.storageNamespace !== "string" ||
      typeof config.resolveEligibility !== "function" ||
      typeof config.fetchManifest !== "function" ||
      typeof config.fetchArtifact !== "function"
    ) {
      throw new TypeError("options_domain_v3_runtime_config_invalid");
    }
    const onError = typeof config.onError === "function" ? config.onError : () => {};
    let bundlePromise = null;
    let bundleReleaseId = null;

    function availableLocale(bundle, requestedLocale) {
      const locales = new Map();
      for (const path of bundle.artifacts.keys()) {
        const match = /^locales\/(.+)\.json$/.exec(path);
        if (match) locales.set(normalizeLocale(match[1]), match[1]);
      }
      const requested = normalizeLocale(requestedLocale);
      const fallback = normalizeLocale(bundle.core.localeFallback);
      return (
        locales.get(requested) ||
        locales.get(requested.split("-")[0]) ||
        locales.get(fallback) ||
        null
      );
    }

    async function loadLocale(bundle, locale) {
      if (!locale) throw new Error("options_domain_v3_locale_missing");
      if (!bundle.localePromises.has(locale)) {
        bundle.localePromises.set(locale, (async () => {
          const artifactPath = `locales/${locale}.json`;
          const metadata = bundle.artifacts.get(artifactPath);
          if (!metadata) throw new Error("options_domain_v3_locale_missing");
          const value = await verifyArtifact(
            await config.fetchArtifact({
              releaseId: bundle.releaseId,
              artifactPath,
            }),
            metadata,
            `options_domain_v3_integrity_${artifactPath.replaceAll("/", "_")}`,
          );
          return validateLocaleDocument(value, bundle, locale);
        })().catch((error) => {
          bundle.localePromises.delete(locale);
          throw error;
        }));
      }
      return bundle.localePromises.get(locale);
    }

    async function loadBundle(expectedReleaseId) {
      if (bundlePromise && expectedReleaseId && bundleReleaseId !== expectedReleaseId) {
        bundlePromise = null;
        bundleReleaseId = null;
      }
      if (!bundlePromise) {
        bundlePromise = (async () => {
          const manifestValue = await config.fetchManifest();
          const { manifest, artifacts } = validateManifest(
            manifestValue,
            config.productId,
          );
          if (expectedReleaseId && manifest.releaseId !== expectedReleaseId) {
            throw new Error("options_domain_v3_rollout_release_mismatch");
          }
          bundleReleaseId = manifest.releaseId;
          const paths = [
            "core.json",
            "effects/all.json",
            "effects/desktop.json",
            "effects/mobile.json",
          ];
          const documents = await Promise.all(
            paths.map(async (path) => verifyArtifact(
              await config.fetchArtifact({
                releaseId: manifest.releaseId,
                artifactPath: path,
              }),
              artifacts.get(path),
              `options_domain_v3_integrity_${path.replaceAll("/", "_")}`,
            )),
          );
          const validated = validateBundle(
            documents[0],
            { all: documents[1], desktop: documents[2], mobile: documents[3] },
            config,
          );
          return {
            ...validated,
            releaseId: manifest.releaseId,
            gateCapabilityId: config.gateCapabilityId,
            artifacts,
            localePromises: new Map(),
          };
        })().catch((error) => {
          bundlePromise = null;
          bundleReleaseId = null;
          throw error;
        });
      }
      return bundlePromise;
    }

    async function eligibleBundle() {
      const eligibility = await config.resolveEligibility(config.gateCapabilityId);
      if (eligibility?.eligible !== true) return null;
      if (
        eligibility.forced !== true &&
        (
          eligibility.capabilityId !== config.gateCapabilityId ||
          !RELEASE_ID_PATTERN.test(eligibility.releaseId ?? "")
        )
      ) {
        throw new Error("options_domain_v3_rollout_invalid");
      }
      return loadBundle(
        typeof eligibility.releaseId === "string" ? eligibility.releaseId : null,
      );
    }

    return Object.freeze({
      async resolveCapability(capabilityId, value) {
        try {
          const bundle = await eligibleBundle();
          if (!bundle) return null;
          if (!bundle.gateCapabilityIds.has(capabilityId)) {
            throw new Error("options_domain_v3_capability_outside_gate");
          }
          const resolution = bundle.resolutions.get(capabilityId);
          if (!resolution) throw new Error("options_domain_v3_resolution_missing");
          return planForBindings(
            bundle,
            resolution.bindingIds.map((id) => bundle.bindings.get(id)),
            value,
            capabilityId,
          );
        } catch (error) {
          onError(error);
          return null;
        }
      },

      async resolveLocalOption({ localOptionId, scope = null, value }) {
        try {
          const bundle = await eligibleBundle();
          if (!bundle) return null;
          let bindings = bundle.bindingsByLocalId.get(localOptionId) ?? [];
          if (scope) {
            bindings = bindings.filter(
              (binding) =>
                binding.scope.kind === scope.kind && binding.scope.id === scope.id,
            );
          }
          if (bindings.length !== 1) {
            throw new Error("options_domain_v3_local_binding_ambiguous");
          }
          return planForBindings(
            bundle,
            bindings,
            value,
            bindings[0].capabilityId,
          );
        } catch (error) {
          onError(error);
          return null;
        }
      },

      async resolveBinding(bindingId, value) {
        try {
          const bundle = await eligibleBundle();
          if (!bundle) return null;
          const binding = bundle.bindings.get(bindingId);
          if (!binding) throw new Error("options_domain_v3_binding_missing");
          return planForBindings(bundle, [binding], value, binding.capabilityId);
        } catch (error) {
          onError(error);
          return null;
        }
      },

      async loadCatalog({
        locale,
        platform,
        knownLocalOptionIds = [],
      } = {}) {
        try {
          const bundle = await eligibleBundle();
          if (!bundle) return null;
          const fallbackLocale = availableLocale(bundle, bundle.core.localeFallback);
          const selectedLocale = availableLocale(bundle, locale) || fallbackLocale;
          const fallbackDocument = await loadLocale(bundle, fallbackLocale);
          let localeDocument = fallbackDocument;
          if (selectedLocale && selectedLocale !== fallbackLocale) {
            try {
              localeDocument = await loadLocale(bundle, selectedLocale);
            } catch (error) {
              onError(error);
            }
          }
          return projectCatalog(bundle, localeDocument, fallbackDocument, {
            platform,
            knownLocalOptionIds,
          });
        } catch (error) {
          onError(error);
          return null;
        }
      },

      resetCache() {
        bundlePromise = null;
        bundleReleaseId = null;
      },
    });
  }

  root.UnTrapShared.optionsDomainV3Runtime = Object.freeze({ createRuntime });
})(globalThis);
