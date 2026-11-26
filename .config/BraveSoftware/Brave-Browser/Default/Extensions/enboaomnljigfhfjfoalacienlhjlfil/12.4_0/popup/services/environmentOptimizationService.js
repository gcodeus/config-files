/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst } from "../../shared/constants/storageKeys.js";
import {
  createDefaultEnvironmentAutomationRuntime,
  createDefaultEnvironmentOptimizationSettings,
} from "../../shared/environments/environmentOptimizationModel.js";
import { storageMutations } from "../core/storageContext.js";
import { storageService } from "./storageService.js";

async function readState() {
  const result = await storageService.get([
    getConst.environmentState,
    getConst.environmentOptimizationSettings,
    getConst.environmentAutomationRuntime,
  ]);
  const environmentState = result[getConst.environmentState];
  if (!environmentState || !Array.isArray(environmentState.environments)) {
    throw new Error("environment_state_unavailable");
  }
  return {
    environmentState,
    settings:
      result[getConst.environmentOptimizationSettings] ??
      createDefaultEnvironmentOptimizationSettings(),
    runtime:
      result[getConst.environmentAutomationRuntime] ??
      createDefaultEnvironmentAutomationRuntime(),
  };
}

export const environmentOptimizationService = Object.freeze({
  getState: readState,

  async setOpenBehavior(input) {
    await storageMutations.setEnvironmentOpenBehavior(input);
    return await readState();
  },

  async createSchedule(rule) {
    await storageMutations.createEnvironmentSchedule(rule);
    return await readState();
  },

  async updateSchedule(rule) {
    await storageMutations.updateEnvironmentSchedule(rule);
    return await readState();
  },

  async deleteSchedule(id) {
    await storageMutations.deleteEnvironmentSchedule(id);
    return await readState();
  },
});
