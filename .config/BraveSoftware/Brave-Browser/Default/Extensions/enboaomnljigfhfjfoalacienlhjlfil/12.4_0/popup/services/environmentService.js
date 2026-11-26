/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst } from "../../shared/constants/storageKeys.js";
import { storageMutations } from "../core/storageContext.js";
import { storageService } from "./storageService.js";
import { runtimeService } from "./runtimeService.js";

async function readState() {
  const result = await storageService.get(getConst.environmentState);
  const state = result[getConst.environmentState];
  if (!state || !Array.isArray(state.environments)) {
    throw new Error("environment_state_unavailable");
  }
  return state;
}

async function refreshRuntime(operation) {
  await runtimeService.reSnapshotRuntimeConfig({
    optionId: `environment:${operation}`,
  });
}

export const environmentService = Object.freeze({
  getState: readState,

  async switchEnvironment(id) {
    await storageMutations.switchEnvironment(id);
    await refreshRuntime("switch");
    return await readState();
  },

  async createEnvironment(input) {
    await storageMutations.createEnvironment(input);
    await refreshRuntime("create");
    return await readState();
  },

  async updateEnvironmentMetadata(input) {
    await storageMutations.updateEnvironmentMetadata(input);
    return await readState();
  },

  async deleteEnvironment(id) {
    const before = await readState();
    const deletedActive = before.activeEnvironmentId === id;
    await storageMutations.deleteEnvironment(id);
    if (deletedActive) await refreshRuntime("delete");
    return await readState();
  },
});
