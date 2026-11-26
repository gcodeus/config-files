/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export const sessionDurationSessionVariantsEnum = {
  setup: "setup",
  active: "active",
  break: "break",
};

export const sessionDurationDataEnum = {
  skipCooldownPromt: "skipCooldownPromt",
  defaultSessionDuration: "defaultSessionDuration",
  defaultCooldownDuration: "defaultCooldownDuration",
  sessionDurationType: "sessionDurationType",
  defaultSessionTimeout: "defaultSessionTimeout",
  activeSessionDuration: "activeSessionDuration",
  activeSessionTimeout: "activeSessionTimeout",
  sessionLifecycleActive: "sessionLifecycleActive",
  sessionLifecycleSource: "sessionLifecycleSource",
};

export const entryConfirmationDataEnum = {
  countDownTime: "countDownTime",
  sessionTimeoutTime: "sessionTimeoutTime",
  preferLoader: "preferLoader",
  sessionActive: "sessionActive",
  confirmActionPromt: "confirmActionPromt",
  attentionPromt: "attentionPromt",
  promtActive: "promtActive",
};

export const extensionEntryConfirmationDataEnum = {
  countDownTime: "countDownTime",
  preferLoader: "preferLoader",
  attentionPromt: "attentionPromt",
};
