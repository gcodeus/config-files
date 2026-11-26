/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { USER_AUTH_MESSAGE_COMMANDS } from "../../shared/auth/userAuthMessages.js";
import { requestSummaryLimits } from "./summaryApi.js";

export function createUserAuthMessageHandler({
  trustedExtensionSender,
  tokenSessionCoordinator,
  withSummaryAccess,
  verifyIdentity = () => tokenSessionCoordinator.verifyIdentity(),
  publishTokenIdentity,
  clearPublishedAuthSession,
}) {
  return async function handleUserAuthMessage(message, sender) {
    if (!trustedExtensionSender(sender)) {
      return { ok: false, error: { code: "untrusted_user_auth_sender" } };
    }
    try {
      if (message.command === USER_AUTH_MESSAGE_COMMANDS.login) {
        const result = await tokenSessionCoordinator.login({
          email: message.email,
          password: message.password,
        });
        await publishTokenIdentity(result);
        return { ok: true, ...result };
      }
      if (message.command === USER_AUTH_MESSAGE_COMMANDS.signup) {
        const result = await tokenSessionCoordinator.signup({
          email: message.email,
          password: message.password,
        });
        return { ok: true, ...result };
      }
      if (
        message.command === USER_AUTH_MESSAGE_COMMANDS.requestEmailVerification
      ) {
        const result = await tokenSessionCoordinator.requestEmailVerification({
          email: message.email,
          password: message.password,
        });
        return { ok: true, ...result };
      }
      if (
        message.command === USER_AUTH_MESSAGE_COMMANDS.confirmEmailVerification
      ) {
        const result = await tokenSessionCoordinator.confirmEmailVerification({
          challengeId: message.challengeId,
          code: message.code,
        });
        await publishTokenIdentity(result);
        return { ok: true, ...result };
      }
      if (message.command === USER_AUTH_MESSAGE_COMMANDS.requestPasswordReset) {
        const result = await tokenSessionCoordinator.requestPasswordReset({
          email: message.email,
        });
        return { ok: true, ...result };
      }
      if (message.command === USER_AUTH_MESSAGE_COMMANDS.status) {
        const result = await tokenSessionCoordinator.status();
        await publishTokenIdentity(result);
        return { ok: true, ...result };
      }
      if (message.command === USER_AUTH_MESSAGE_COMMANDS.verifyIdentity) {
        const result = await verifyIdentity();
        return { ok: true, ...result };
      }
      if (message.command === USER_AUTH_MESSAGE_COMMANDS.logout) {
        const result = await tokenSessionCoordinator.logout();
        await clearPublishedAuthSession();
        return { ok: true, ...result };
      }
      if (message.command === USER_AUTH_MESSAGE_COMMANDS.updatePassword) {
        const result = await tokenSessionCoordinator.updatePassword({
          currentPassword: message.currentPassword,
          newPassword: message.newPassword,
        });
        return { ok: true, ...result };
      }
      if (message.command === USER_AUTH_MESSAGE_COMMANDS.deleteAccount) {
        const result = await tokenSessionCoordinator.deleteAccount();
        return { ok: true, ...result };
      }
      if (message.command === USER_AUTH_MESSAGE_COMMANDS.paddleCheckout) {
        const result = await tokenSessionCoordinator.paddleCheckoutOffer();
        return { ok: true, ...result };
      }
      if (message.command === USER_AUTH_MESSAGE_COMMANDS.summaryLimits) {
        const result = await withSummaryAccess((accessToken) =>
          requestSummaryLimits({ accessToken }),
        );
        return { ok: true, ...result };
      }
      return { ok: false, error: { code: "unknown_user_auth_command" } };
    } catch (error) {
      return {
        ok: false,
        error: {
          code:
            typeof error?.code === "string"
              ? error.code
              : "user_auth_unavailable",
          ...(Number.isInteger(error?.status) && error.status > 0
            ? { status: error.status }
            : {}),
        },
      };
    }
  };
}
