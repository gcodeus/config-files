/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createRuntimeUpdateDiagnostics as createSharedDiagnostics } from "../../shared/foundation/diagnostics/background.js";
export const RUNTIME_UPDATE_DIAGNOSTICS_KEY = "untrap_runtime_update_diagnostics";
export function createRuntimeUpdateDiagnostics(options) {
  return createSharedDiagnostics({ ...options, diagnosticsKey: RUNTIME_UPDATE_DIAGNOSTICS_KEY });
}
