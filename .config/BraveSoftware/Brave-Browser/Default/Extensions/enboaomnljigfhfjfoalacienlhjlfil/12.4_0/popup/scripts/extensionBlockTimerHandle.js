/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { storageService } from "../services/storageService.js";
import { uiStateService } from "../services/uiStateService.js";
import { messagingService } from "../services/messagingService.js";

export async function extensionBlockTimerHandler({ blockTime = 0, isDisable }) {
  if (isDisable) {
    await storageService.executeSemantic(
      storageService.semanticCommands.extensionSetEnabled,
      { enabled: false, blockTime },
    );

    uiStateService.setDisableState("true");

    if (blockTime !== 0) {
      await messagingService.startBlockTimerSignal();
    }
  } else {
    await storageService.executeSemantic(
      storageService.semanticCommands.extensionSetEnabled,
      { enabled: true },
    );

    uiStateService.setDisableState("false");

    await messagingService.stopBlockTimerSignal();
  }
}
