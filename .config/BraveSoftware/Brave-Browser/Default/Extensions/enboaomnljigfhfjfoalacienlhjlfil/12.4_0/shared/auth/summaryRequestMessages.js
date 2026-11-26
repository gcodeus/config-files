/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function installSummaryRequestMessages(root) {
  root.UnTrapShared ??= {};
  if (root.UnTrapShared.summaryRequestMessages) return;

  root.UnTrapShared.summaryRequestMessages = Object.freeze({
    action: "untrapSummaryRequestV2",
    command: "request",
    execution: Object.freeze({ version: 1, open: "openExecution", step: "stepExecution" }),
    operations: Object.freeze({
      insight: "insight",
      timestamp: "timestamp",
      comments: "comments",
      translate: "translate",
      limits: "limits",
    }),
  });
})(globalThis);
