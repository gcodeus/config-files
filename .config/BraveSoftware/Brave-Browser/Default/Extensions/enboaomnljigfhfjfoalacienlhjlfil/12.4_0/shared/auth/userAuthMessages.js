/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export const USER_AUTH_MESSAGE_ACTION = "untrapUserAuthV2";

export const USER_AUTH_MESSAGE_COMMANDS = Object.freeze({
  login: "login",
  signup: "signup",
  requestEmailVerification: "requestEmailVerification",
  confirmEmailVerification: "confirmEmailVerification",
  requestPasswordReset: "requestPasswordReset",
  logout: "logout",
  status: "status",
  verifyIdentity: "verifyIdentity",
  updatePassword: "updatePassword",
  deleteAccount: "deleteAccount",
  paddleCheckout: "paddleCheckout",
  summaryLimits: "summaryLimits",
});
