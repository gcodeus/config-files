import { getConst } from '../../shared/constants/storageKeys.js';
import { readPendingPlusContext, samePendingPlusContext } from './pendingPlusMutationContext.js';

export function createPendingPlusMutationHandler({ stateCoordinator, rebuild = async () => {} }) {
  return async function applyPendingMutation(pending) {
    await stateCoordinator.enqueue(pending.mutation, {
      source: 'extension',
      reason: 'plus_purchase_completion',
      async assertPrecondition(view) {
        if (!samePendingPlusContext(pending.context, await readPendingPlusContext(view))) {
          throw new Error('pending_mutation_context_changed');
        }
        const stored = await view.get([
          getConst.optionsState,
          getConst.system,
        ]);
        let currentValue;
        if (pending.stateKind === "option") {
          const options = stored[getConst.optionsState] ?? {};
          currentValue = Object.hasOwn(options, pending.featureId)
            ? options[pending.featureId]
            : pending.expectedValue;
        } else if (pending.stateKind === "scheduled_block") {
          const system = stored[getConst.system] ?? {};
          currentValue = system[getConst.youtubePageState]?.[getConst.youtubeBlockingScheduleIsActiveData] === true ||
            system[getConst.extensionUiState]?.[getConst.scheduleBlockToggleFeature] === true;
        } else {
          const ui = stored[getConst.system]?.[getConst.extensionUiState] ?? {};
          const toggleKey = pending.stateKind === "entry_confirmation"
            ? getConst.entryConfirmationToggleFeature
            : pending.stateKind === "focus_entry_pause"
              ? getConst.extensionEntryConfirmationToggleFeature
            : pending.stateKind === "session_durations"
              ? getConst.sessionDurationToggleFeature
              : null;
          if (!toggleKey) throw new Error("pending_mutation_invalid_state_kind");
          currentValue = ui[toggleKey] === true;
        }
        if (JSON.stringify(currentValue) !== JSON.stringify(pending.expectedValue)) {
          throw new Error("pending_mutation_state_changed");
        }

      },
    });
    await rebuild();
    return { applied: true };
  };
}
