/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { inStorageTransaction } from "../storage/storageTransactions.js";
import { getConst, getConstNotSyncing } from "../../shared/constants/storageKeys.js";
import {
  entryConfirmationDataEnum,
  sessionDurationDataEnum,
  sessionDurationSessionVariantsEnum,
} from "../../shared/constants/enums.js";
import {
  SESSION_SCHEMA_VERSION,
  createIdleSessionRuntime,
  deriveSessionConfigFromLegacy,
} from "../../shared/sessions/sessionV2Model.js";
import { createNoGateState } from "../../shared/gates/sessionGateState.js";

const RETIRED_LOCAL_RUNTIME_KEYS = Object.freeze([
  getConstNotSyncing.entryConfiramationSessionLastedTime,
  getConstNotSyncing.entryConfirmationSessionStartedTime,
  getConstNotSyncing.sessionDurationLastedTime,
  getConstNotSyncing.breakSessionLastedTime,
  getConstNotSyncing.activeSessionStartedTime,
  getConstNotSyncing.breakSessionStartedTime,
  getConstNotSyncing.sessionLifecycleDurationDeadline,
  getConstNotSyncing.sessionLifecycleTimeoutDeadline,
  getConstNotSyncing.sessionLifecycleLastActivityAt,
]);

function objectAt(value, key) {
  const candidate = value?.[key];
  return candidate && typeof candidate === "object" && !Array.isArray(candidate)
    ? candidate
    : {};
}

function retireLegacyRuntime(system, local) {
  const page = objectAt(system, getConst.youtubePageState);
  const entry = objectAt(page, getConst.entryConfirmationData);
  const duration = objectAt(page, getConst.sessionDurationData);
  const nextLocal = { ...local };
  for (const key of RETIRED_LOCAL_RUNTIME_KEYS) delete nextLocal[key];
  return {
    system: {
      ...system,
      [getConst.youtubePageState]: {
        ...page,
        [getConst.entryConfirmationData]: {
          ...entry,
          [entryConfirmationDataEnum.sessionActive]: false,
        },
        [getConst.sessionDurationData]: {
          ...duration,
          [sessionDurationDataEnum.sessionDurationType]:
            sessionDurationSessionVariantsEnum.setup,
          [sessionDurationDataEnum.sessionLifecycleActive]: false,
          [sessionDurationDataEnum.sessionLifecycleSource]: null,
          [sessionDurationDataEnum.activeSessionDuration]: null,
          [sessionDurationDataEnum.activeSessionTimeout]: null,
        },
      },
    },
    local: nextLocal,
  };
}

export function createSessionV2Migration({
  repository,
  clock = { now: () => Date.now() },
}) {
  return {
    async run(reason = "startup") {
      return inStorageTransaction(repository, async repository => {
        const store = await repository.get([
          getConst.sessionArchitectureMeta,
          getConst.sessionArchitectureConfig,
          getConst.sessionRuntime,
          getConst.sessionGateState,
          getConst.system,
          getConstNotSyncing.notSyncingState,
        ]);
        if (
          store[getConst.sessionArchitectureMeta]?.schemaVersion ===
          SESSION_SCHEMA_VERSION
        ) {
          return { migrated: false, reason };
        }
        const system = store[getConst.system] ?? {};
        const local = store[getConstNotSyncing.notSyncingState] ?? {};
        const retired = retireLegacyRuntime(system, local);
        const now = clock.now();
        const writes = {
          [getConst.sessionArchitectureConfig]: deriveSessionConfigFromLegacy(
            system,
            store[getConst.sessionArchitectureConfig],
          ),
          [getConst.sessionRuntime]: createIdleSessionRuntime(),
          [getConst.sessionGateState]: createNoGateState(),
          [getConst.sessionArchitectureMeta]: {
            schemaVersion: SESSION_SCHEMA_VERSION,
            migratedAt: now,
            migrationReason: reason,
            legacyRuntimeReset: true,
          },
          [getConst.system]: retired.system,
          [getConstNotSyncing.notSyncingState]: retired.local,
        };
        await repository.set(writes);
        return { migrated: true, reason };
      });
    },
  };
}

export { RETIRED_LOCAL_RUNTIME_KEYS };
