/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/** Browser-ready contract shared by popup, content scripts, and background. */
(function installPlusAccessContract(root) {
  root.UnTrapShared ??= {};
  if (root.UnTrapShared.plusAccessContract) return;

  const errors = Object.freeze({
    required: "plus_required",
  });
  const messages = Object.freeze({
    action: "untrapPlusAccess",
    commands: Object.freeze({
      check: "check",
      openPromo: "openPromo",
      consumeNavigation: "consumeNavigation",
    }),
  });
  const features = Object.freeze({
    allFeatures: "all_features",
    searchPage: "search_page",
    presets: "presets",
    scheduledBlock: "scheduled_block",
    presetOptimization: "preset_optimization",
    entryConfirmation: "entry_confirmation",
    focusEntryPause: "focus_entry_pause",
    sessionDurations: "session_durations",
    settingsProtection: "settings_protection",
    tweaks: "tweaks",
    contentFilter: "content_filter",
    videoSummary: "video_summary",
  });
  const intents = Object.freeze({
    createPreset: "create_preset",
    openPresetOptimization: "open_preset_optimization",
    addPresetOptimizationSchedule: "add_preset_optimization_schedule",
    openEntryConfirmation: "open_entry_confirmation",
    openSessionDurations: "open_session_durations",
    openSettingsProtection: "open_settings_protection",
  });
  const freeBundles = Object.freeze({
    hideAllAds: "hide_all_ads",
  });
  const limits = Object.freeze({
    presets: 1,
    contentFilterRules: 10,
  });

  function purchaseRecoveryCopy(locale = "en") {
    const copy = {
      en: ["Check your app purchase", "Open UnTrap and use Restore to verify your previous app purchase. Your saved settings are kept.", "Open UnTrap", "Close"],
      ru: ["Проверьте покупку приложения", "Откройте UnTrap и нажмите Restore, чтобы подтвердить прежнюю покупку. Ваши настройки сохранены.", "Открыть UnTrap", "Закрыть"],
      uk: ["Перевірте покупку застосунку", "Відкрийте UnTrap і натисніть Restore, щоб підтвердити попередню покупку. Ваші налаштування збережено.", "Відкрити UnTrap", "Закрити"],
    };
    const [title, message, cta, close] = copy[String(locale).split("-")[0]] ?? copy.en;
    return Object.freeze({ context: "purchase_recovery", title, message, cta, close });
  }

  root.UnTrapShared.plusAccessContract = Object.freeze({
    errors,
    purchaseRecoveryCopy,
    messages,
    features,
    intents,
    freeBundles,
    limits,
    signupRoute: "proSignUpScreen",
  });
})(globalThis);
