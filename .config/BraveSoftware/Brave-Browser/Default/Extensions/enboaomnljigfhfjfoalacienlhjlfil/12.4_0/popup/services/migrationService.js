/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst } from "../../shared/constants/storageKeys.js";
import { createLegacyMigrationPlan } from "../../shared/migrations/migrateLegacyState.js";
import { findOptionById } from "../application/optionsCatalog.js";

import { storageService } from "./storageService.js";

const CURRENT_SCHEMA_VERSION = 1;

export const migrationService = {
  shouldUpdate: false,
  
  setShouldUpdate: function (isUpdate) {
    this.shouldUpdate = isUpdate;
  },

  getShouldUpdate: function () {
    return this.shouldUpdate;
  },

  1: async function () {
    await migrateFromLegacyStructure();
  },
};

export async function runMigrations() {
  const { [getConst.system]: systemState = {} } = await storageService.get(
    getConst.system,
  );
  const metaState = systemState[getConst.meta] ?? {};
  const currentVersion = metaState[getConst.schema_version] ?? 0;

  if (currentVersion >= CURRENT_SCHEMA_VERSION) {
    return;
  }

  for (
    let version = currentVersion + 1;
    version <= CURRENT_SCHEMA_VERSION;
    version++
  ) {
    const migration = migrationService[version];

    if (migration) {
      await migration();
    }
  }
  await storageService.executeSemantic(
    storageService.semanticCommands.metaSetSchemaVersion,
    { version: CURRENT_SCHEMA_VERSION },
  );
}

async function migrateFromLegacyStructure() {
  const storeObject = await storageService.getAll();
  const plan = createLegacyMigrationPlan({
    storeObject,
    isKnownOption: (id) => Boolean(findOptionById(id)),
  });

  if (!plan.shouldRebuildSnapshot) return;

  migrationService.setShouldUpdate(true);

  await storageService.executeSemantic(
    storageService.semanticCommands.migrationApplyPlan,
    {
      writes: plan.writes,
      removeKeys: plan.removeKeys,
    },
  );
}
