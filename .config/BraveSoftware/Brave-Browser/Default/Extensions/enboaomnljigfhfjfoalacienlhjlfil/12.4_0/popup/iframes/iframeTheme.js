/** UnTrapGroup — Copyright © 2026 Yevhen Tretiakov. All rights reserved. */
import { getConstNotSyncing } from "../../shared/constants/storageKeys.js";
import { themeService } from "../services/themeService.js";

// Every iframe observes the committed popup preference directly. Updating the
// root attributes preserves the active form, gate identity and countdown.
const api = globalThis.browser ?? globalThis.chrome;
const stateKey = getConstNotSyncing.notSyncingState;
const themeKey = getConstNotSyncing.extensionThemeData;
let revision = 0;
const apply = state => themeService.setThemeMode(state?.[themeKey] ?? "auto");
apply(null);
if (api?.storage?.local && api.storage.onChanged) {
  api.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !Object.hasOwn(changes, stateKey)) return;
    revision++;
    apply(changes[stateKey].newValue);
  });
  const initialRevision = revision;
  api.storage.local.get(stateKey).then(values => {
    if (revision === initialRevision) apply(values[stateKey]);
  }).catch(() => {
    // Keep the system theme if storage is unavailable during startup.
  });
}
