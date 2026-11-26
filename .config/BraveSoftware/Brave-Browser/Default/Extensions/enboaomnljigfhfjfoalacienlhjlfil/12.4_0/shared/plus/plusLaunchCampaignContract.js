/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export const PLUS_LAUNCH_CAMPAIGN = Object.freeze({
  id: "plus-existing-users-11-7",
  storageKey: "untrap_plus_launch_campaign",
});

export const PLUS_LAUNCH_CAMPAIGN_MESSAGES = Object.freeze({
  action: "untrapPlusLaunchCampaign",
  commands: Object.freeze({
    claim: "claim",
    present: "present",
    defer: "defer",
    complete: "complete",
  }),
});

export const PLUS_LAUNCH_CAMPAIGN_OUTCOMES = Object.freeze({
  explorePlus: "explore_plus",
  notNow: "not_now",
  readExplanation: "read_explanation",
});

export const PLUS_COMMUNICATION = Object.freeze({
  kinds: Object.freeze({ launch: "launch", explanation: "explanation" }),
  launchVersion: 2,
  explanationVersion: 1,
  articleUrl: "https://untrap.app/why-plus/?source=extension",
});
