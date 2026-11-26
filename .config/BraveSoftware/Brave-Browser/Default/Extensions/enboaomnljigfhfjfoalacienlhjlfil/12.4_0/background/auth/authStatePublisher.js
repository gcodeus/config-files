/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export function createAuthStatePublisher({ stateCoordinator, contract }) {
  function clearPublishedAuthSession() {
    return stateCoordinator.enqueue(
      contract.createSemanticCommand(contract.semanticCommands.authClearSession),
      { source: "background" },
    );
  }

  async function publishTokenIdentity(result) {
    if (
      result?.active !== true ||
      typeof result?.isPro !== "boolean" ||
      !result?.user
    ) {
      return;
    }
    await stateCoordinator.enqueue(
      contract.createSemanticCommand(
        contract.semanticCommands.authSetTokenIdentity,
        {
          email: result.user.email,
          uuid: result.user.uuid,
          isUserPro: result.isPro,
        },
      ),
      { source: "background" },
    );
  }

  return Object.freeze({ clearPublishedAuthSession, publishTokenIdentity });
}
