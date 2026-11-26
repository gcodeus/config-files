/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createSettingsProtectionGate } from "../settingsProtection/settingsProtectionGate.js";
import { createPlusAccessGate } from "../plus/plusAccessGate.js";
import { createBackgroundStateCoordinator } from "./backgroundStateCoordinator.js";
import { createStorageMutationPolicy } from "./storageMutationPolicy.js";
import { createStorageSemanticMutationExecutor } from "./storageSemanticMutationExecutor.js";

// Every semantic command and its access checks use the same buffered view.
export function createBackgroundStateServices({ repository, contract, isSafari }) {
  const settingsProtectionGate = createSettingsProtectionGate({
    repository,
    contract,
  });
  const plusAccessGate = createPlusAccessGate({
    repository,
    contract,
    isSafari,
  });
  const backgroundStateCoordinator = createBackgroundStateCoordinator({
    repository,
    contract,
    policy: createStorageMutationPolicy({
      contract,
    }),
    mutationGuard: {
      async beforeMutation(command, context, view) {
        await plusAccessGate.beforeMutation(command, context, view);
        await settingsProtectionGate.beforeMutation(command, context, view);
      },
    },
    semanticExecutor: createStorageSemanticMutationExecutor({
      contract,
    }),
  });
  return { settingsProtectionGate, plusAccessGate, backgroundStateCoordinator };
}
