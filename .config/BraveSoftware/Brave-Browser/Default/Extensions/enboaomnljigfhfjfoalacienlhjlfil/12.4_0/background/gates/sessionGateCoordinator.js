/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { getConst } from "../../shared/constants/storageKeys.js";
import { resolveSessionGateState } from "../../shared/gates/sessionGateState.js";
import { inStorageTransaction } from "../storage/storageTransactions.js";

export async function resolveSessionGateInRepository(repository, reason, clock = { now: () => Date.now() }) {
  function comparableGate(gate) {
    if (!gate || typeof gate !== "object") return gate;
    const { reason: _reason, resolvedAt: _resolvedAt, revision: _revision, ...value } =
      gate;
    return value;
  }

  return inStorageTransaction(repository, async repository => {
    const store = await repository.get([
      getConst.accessPolicyRuntime,
      getConst.sessionRuntime,
      getConst.sessionGateState,
    ]);
    const next = {
      ...resolveSessionGateState({
        accessRuntime: store[getConst.accessPolicyRuntime],
        sessionRuntime: store[getConst.sessionRuntime],
        now: clock.now(),
      }),
      reason,
    };
    const current = store[getConst.sessionGateState];
    if (
      JSON.stringify(comparableGate(current)) !==
      JSON.stringify(comparableGate(next))
    ) {
      await repository.set({ [getConst.sessionGateState]: next });
      return next;
    }
    return current;
  });
}

export function createSessionGateCoordinator({ repository, clock = { now: () => Date.now() } }) {
  let queue = Promise.resolve();
  return {
    resolve(reason = "state-change") {
      const operation = () => resolveSessionGateInRepository(repository, reason, clock);
      const next = queue.then(operation, operation);
      queue = next.catch(() => undefined);
      return next;
    },
    dispose() { queue = Promise.resolve(); },
  };
}
