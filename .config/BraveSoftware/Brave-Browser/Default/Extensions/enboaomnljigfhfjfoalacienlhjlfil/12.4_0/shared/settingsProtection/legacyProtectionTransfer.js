import {getConst} from '../constants/storageKeys.js';

// Legacy protection remains local until migration converts it to a verifier.
const localKeys = Object.freeze([
  getConst.passwordLockingIsActiveData, getConst.passwordLockingPasswordData,
  getConst.passwordLockingPromptData, getConst.passwordLockingResetIsActiveData,
  getConst.passwordLockingResetPeriodData, getConst.passwordLockingResetFinalDateData,
  getConst.passwordLockToogleFeature, getConst.lockDisableExtensionToogleFeature,
  getConst.lockedDisableExtensionPromt,
]);
export function isolateLegacyProtection(system, recipient = {}) {
  const result = {...system};
  const incoming = system?.[getConst.extensionUiState];
  const local = recipient?.[getConst.extensionUiState] ?? {};
  const ui = {...incoming};
  for (const key of localKeys) {
    delete ui[key];
    if (Object.hasOwn(local, key)) ui[key] = local[key];
  }
  if (incoming !== undefined || Object.keys(ui).length) result[getConst.extensionUiState] = ui;
  return result;
}
