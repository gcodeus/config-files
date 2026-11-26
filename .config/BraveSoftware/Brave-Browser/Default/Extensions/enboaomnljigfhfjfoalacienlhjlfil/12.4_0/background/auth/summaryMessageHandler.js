/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { normalizeSummaryCreditDetails } from "./summaryApi.js";

export function createSummaryMessageHandler({
  contract,
  trustedSummarySender,
  withSummaryAccess,
  requestSummary,
  requestSummaryLimits,
  executionCoordinator,
}) {
  return async function handleSummaryRequestMessage(message, sender) {
    if (!trustedSummarySender(sender)) {
      return { ok: false, error: { code: "untrusted_summary_sender" } };
    }
    const executionCommand = contract.execution &&
      [contract.execution.open, contract.execution.step].includes(message?.command);
    if (!executionCommand && (
      message?.command !== contract.command ||
      !Object.values(contract.operations).includes(message?.operation)
    )) {
      return {
        ok: false,
        error: { code: "summary_invalid_request", status: 400 },
      };
    }

    try {
      if (executionCommand) {
        if (!executionCoordinator) throw new Error("summary_execution_unavailable");
        const result = message.command === contract.execution.open
          ? await executionCoordinator.open(message)
          : await executionCoordinator.step(message);
        return { ok: true, ...result };
      }
      if (message.operation === contract.operations.limits) {
        const payload = await withSummaryAccess((accessToken) =>
          requestSummaryLimits({ accessToken, timeoutMs: message.timeoutMs }),
        );
        return { ok: true, payload };
      }
      const executeRequest = (accessToken) =>
        requestSummary({
          accessToken,
          operation: message.operation,
          body: message.body,
          timeoutMs: message.timeoutMs,
        });
      const result = await withSummaryAccess(executeRequest);
      return { ok: true, ...result };
    } catch (error) {
      const creditDetails =
        error?.code === "summary_credit_unavailable"
          ? normalizeSummaryCreditDetails(error?.details)
          : null;
      return {
        ok: false,
        error: {
          code:
            typeof error?.code === "string"
              ? error.code
              : "summary_unavailable",
          ...(Number.isInteger(error?.status) && error.status > 0
            ? { status: error.status }
            : {}),
          ...(creditDetails ? { details: creditDetails } : {}),
        },
      };
    }
  };
}
