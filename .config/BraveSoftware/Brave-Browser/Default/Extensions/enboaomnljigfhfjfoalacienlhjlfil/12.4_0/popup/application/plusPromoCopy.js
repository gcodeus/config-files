/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import "../../shared/uiLocalization.js";
import "../../shared/plus/plusAccessContract.js";
import {
  normalizeSupportedLocale,
} from "../constants/locales.js";
import {
  getPlusLaunchAnnouncementCopy,
} from "../services/plusLaunchAnnouncementCopy.js";

const DEFAULT_CONTEXT = "general";

const COPY = Object.freeze({
  en: Object.freeze({
    close: "Not now",
    cta: "Explore Pro",
    featureCta: "Unlock with Pro",
    contexts: Object.freeze({
      general: Object.freeze({
        title: "Unlock more with UnTrap Pro",
        message:
          "Get 200+ YouTube controls, unlimited Presets, filters, Sync, and summaries.",
      }),
      search_page: Object.freeze({
        title: "Unlock this YouTube control with Pro",
        message: "Pro unlocks this and 200+ additional YouTube controls.",
      }),
      tweaks: Object.freeze({
        title: "Unlock Tweaks with Pro",
        message:
          "Get advanced controls for playback, ads, video quality and more.",
        cta: "Explore Pro",
      }),
      search_hide_watched_videos: Object.freeze({
        title: "Hide watched videos with Pro",
        message: "Pro unlocks this and 200+ additional YouTube controls.",
      }),
      specific_control: Object.freeze({
        title: "{option} with Pro",
        message:
          "Unlock this control plus 200+ customization options, Presets, unlimited filters and more.",
        featureSpecific: true,
      }),
      presets: Object.freeze({
        title: "Create more setups with Pro",
        message: "Create unlimited Presets for every way you use YouTube.",
      }),
      scheduled_block: Object.freeze({
        title: "Block YouTube on a schedule with Pro",
        message: "Use Scheduled Block with unlimited schedules and time ranges.",
      }),
      preset_optimization: Object.freeze({
        title: "Automate your Presets with Pro",
        message: "Switch Presets when YouTube opens or on your schedule.",
      }),
      focus_entry_pause: Object.freeze({
        title: "Pause before opening Focus controls",
        message: "Upgrade to Pro to use Focus Entry Pause.",
      }),
      entry_confirmation: Object.freeze({
        title: "Pause before YouTube opens",
        message:
          "Use Entry Confirmation with Pro to make every visit intentional.",
      }),
      session_durations: Object.freeze({
        title: "Make every session intentional",
        message:
          "Set Session Durations with Pro and stay within the time you planned.",
      }),
      settings_protection: Object.freeze({
        title: "Protect your setup with Pro",
        message:
          "Require confirmation before protected settings can be changed or UnTrap can be disabled.",
      }),
      content_filter: Object.freeze({
        title: "Keep filtering without limits",
        message: "Upgrade to Pro for unlimited Content Filters.",
      }),
      content_filter_limit: Object.freeze({
        title: "Keep filtering without limits",
        message: "Upgrade to Pro for unlimited Content Filters.",
      }),
      sync: Object.freeze({
        title: "Keep your setup everywhere",
        message: "Sync your UnTrap setup across browsers with Pro.",
      }),
      video_summary: Object.freeze({
        title: "Keep summarizing without limits",
        message: "Upgrade to Pro for unlimited video summaries.",
      }),
    }),
  }),
  ru: Object.freeze({
    close: "Не сейчас",
    cta: "Узнать о Pro",
    featureCta: "Открыть с Pro",
    contexts: Object.freeze({
      general: Object.freeze({
        title: "Откройте больше возможностей с UnTrap Pro",
        message:
          "Получите более 200 настроек YouTube, неограниченные пресеты, фильтры, синхронизацию и саммари.",
      }),
      search_page: Object.freeze({
        title: "Откройте эту настройку YouTube с Pro",
        message: "Pro открывает эту и ещё более 200 настроек YouTube.",
      }),
      tweaks: Object.freeze({
        title: "Откройте Tweaks с Pro",
        message:
          "Получите расширенные настройки воспроизведения, рекламы, качества видео и многое другое.",
        cta: "Узнать о Pro",
      }),
      search_hide_watched_videos: Object.freeze({
        title: "Скрывайте просмотренные видео с Pro",
        message: "Pro открывает эту и ещё более 200 настроек YouTube.",
      }),
      specific_control: Object.freeze({
        title: "{option} с Pro",
        message:
          "Откройте эту настройку, а также более 200 параметров, пресеты, неограниченные фильтры и многое другое.",
        featureSpecific: true,
      }),
      presets: Object.freeze({
        title: "Создавайте больше наборов настроек с Pro",
        message:
          "Создавайте неограниченные пресеты для разных сценариев использования YouTube.",
      }),
      scheduled_block: Object.freeze({
        title: "Блокируйте YouTube по расписанию с Pro",
        message: "Используйте Scheduled Block без ограничений на расписания и временные интервалы.",
      }),
      preset_optimization: Object.freeze({
        title: "Автоматизируйте пресеты с Pro",
        message: "Переключайте пресеты при открытии YouTube или по расписанию.",
      }),
      focus_entry_pause: Object.freeze({
        title: "Пауза перед открытием настроек Focus",
        message: "Перейдите на Pro, чтобы использовать Focus Entry Pause.",
      }),
      entry_confirmation: Object.freeze({
        title: "Сделайте паузу перед открытием YouTube",
        message:
          "Используйте Entry Confirmation с Pro, чтобы открывать YouTube осознанно.",
      }),
      session_durations: Object.freeze({
        title: "Контролируйте каждую сессию",
        message:
          "Задавайте длительность сессий с Pro и придерживайтесь запланированного времени.",
      }),
      settings_protection: Object.freeze({
        title: "Защитите свои настройки с Pro",
        message:
          "Требуйте подтверждение перед изменением защищённых настроек или отключением UnTrap.",
      }),
      content_filter: Object.freeze({
        title: "Фильтруйте без ограничений",
        message: "Перейдите на Pro для неограниченных Content Filters.",
      }),
      content_filter_limit: Object.freeze({
        title: "Фильтруйте без ограничений",
        message: "Перейдите на Pro для неограниченных Content Filters.",
      }),
      sync: Object.freeze({
        title: "Ваши настройки всегда с вами",
        message: "Синхронизируйте настройки UnTrap между браузерами с Pro.",
      }),
      video_summary: Object.freeze({
        title: "Создавайте саммари без ограничений",
        message: "Перейдите на Pro для неограниченных саммари видео.",
      }),
    }),
  }),
  uk: Object.freeze({
    close: "Не зараз",
    cta: "Дізнатися про Pro",
    featureCta: "Відкрити з Pro",
    contexts: Object.freeze({
      general: Object.freeze({
        title: "Відкрийте більше можливостей з UnTrap Pro",
        message:
          "Отримайте понад 200 налаштувань YouTube, необмежені пресети, фільтри, синхронізацію та самарі.",
      }),
      search_page: Object.freeze({
        title: "Відкрийте це налаштування YouTube з Pro",
        message: "Pro відкриває це та ще понад 200 налаштувань YouTube.",
      }),
      tweaks: Object.freeze({
        title: "Відкрийте Tweaks із Pro",
        message:
          "Отримайте розширені налаштування відтворення, реклами, якості відео та багато іншого.",
        cta: "Дізнатися про Pro",
      }),
      search_hide_watched_videos: Object.freeze({
        title: "Приховуйте переглянуті відео з Pro",
        message: "Pro відкриває це та ще понад 200 налаштувань YouTube.",
      }),
      specific_control: Object.freeze({
        title: "{option} із Pro",
        message:
          "Відкрийте це налаштування, а також понад 200 параметрів, пресети, необмежені фільтри та багато іншого.",
        featureSpecific: true,
      }),
      presets: Object.freeze({
        title: "Створюйте більше наборів налаштувань з Pro",
        message:
          "Створюйте необмежені пресети для різних способів використання YouTube.",
      }),
      scheduled_block: Object.freeze({
        title: "Блокуйте YouTube за розкладом із Pro",
        message: "Використовуйте Scheduled Block без обмежень на розклади й часові інтервали.",
      }),
      preset_optimization: Object.freeze({
        title: "Автоматизуйте пресети з Pro",
        message: "Перемикайте пресети під час відкриття YouTube або за розкладом.",
      }),
      focus_entry_pause: Object.freeze({
        title: "Пауза перед відкриттям налаштувань Focus",
        message: "Перейдіть на Pro, щоб використовувати Focus Entry Pause.",
      }),
      entry_confirmation: Object.freeze({
        title: "Зробіть паузу перед відкриттям YouTube",
        message:
          "Використовуйте Entry Confirmation з Pro, щоб відкривати YouTube усвідомлено.",
      }),
      session_durations: Object.freeze({
        title: "Контролюйте кожну сесію",
        message:
          "Задавайте тривалість сесій з Pro і дотримуйтеся запланованого часу.",
      }),
      settings_protection: Object.freeze({
        title: "Захистіть свої налаштування з Pro",
        message:
          "Вимагайте підтвердження перед зміною захищених налаштувань або вимкненням UnTrap.",
      }),
      content_filter: Object.freeze({
        title: "Фільтруйте без обмежень",
        message: "Перейдіть на Pro для необмежених Content Filters.",
      }),
      content_filter_limit: Object.freeze({
        title: "Фільтруйте без обмежень",
        message: "Перейдіть на Pro для необмежених Content Filters.",
      }),
      sync: Object.freeze({
        title: "Ваші налаштування завжди з вами",
        message: "Синхронізуйте налаштування UnTrap між браузерами з Pro.",
      }),
      video_summary: Object.freeze({
        title: "Створюйте самарі без обмежень",
        message: "Перейдіть на Pro для необмежених самарі відео.",
      }),
    }),
  }),
});

export function resolvePlusPromoContext(details = {}) {
  if (details.promoSource === "sync") return "sync";
  if (details.promoSource === "content_filter_limit") {
    return "content_filter_limit";
  }
  if (
    details.plusReason === "activation" &&
    (typeof details.requestedFeature === "string" ||
      typeof details.optionTitle === "string") &&
    String(details.requestedFeature ?? details.optionTitle).trim()
  ) {
    return "specific_control";
  }
  if (details.optionId === "untrap_search_hide_watched_videos") {
    return "search_hide_watched_videos";
  }
  if (details.plusFeature === "scheduled_block") return "scheduled_block";
  if (details.plusFeature === "presets") return "presets";
  if (details.plusFeature === "preset_optimization") {
    return "preset_optimization";
  }
  if (details.plusFeature === "focus_entry_pause") return "focus_entry_pause";
  if (details.plusFeature === "entry_confirmation") {
    return "entry_confirmation";
  }
  if (details.plusFeature === "session_durations") {
    return "session_durations";
  }
  if (details.plusFeature === "settings_protection") {
    return "settings_protection";
  }
  if (details.plusFeature === "content_filter") return "content_filter";
  if (details.plusFeature === "video_summary") return "video_summary";
  if (details.plusFeature === "tweaks") return "tweaks";
  if (details.plusFeature === "search_page") return "search_page";
  return DEFAULT_CONTEXT;
}

export function resolvePlusPromoCopy(details = {}, locale) {
  const requestedLocale = locale ?? globalThis.UnTrapUiCopy.getLocale();
  const language = normalizeSupportedLocale(requestedLocale);
  if (!language) {
    throw new RangeError(`Unsupported Pro promo locale: ${requestedLocale}`);
  }
  if (details.error === "native_entitlement_unavailable") {
    return globalThis.UnTrapShared.plusAccessContract.purchaseRecoveryCopy(language);
  }
  const context = resolvePlusPromoContext(details);
  const optionTitle = String(
    details.requestedFeature ?? details.optionTitle ?? "",
  ).trim();
  const localized = COPY[language];

  if (!localized) {
    const common = getPlusLaunchAnnouncementCopy(language);
    return Object.freeze({
      context,
      title:
        context === "specific_control" && optionTitle
          ? `${optionTitle} · UnTrap Pro`
          : "UnTrap Pro",
      message:
        globalThis.UnTrapUiCopy.messages[language]["plus.sidebarDescription"],
      close: common.close,
      cta: common.cta,
    });
  }

  const content =
    localized.contexts[context] ?? localized.contexts[DEFAULT_CONTEXT];
  const isFeaturePaywall =
    details.paywallType === "feature_paywall" ||
    (
      details.paywallType !== "group_paywall" &&
      Boolean(details.featureId)
    );
  return Object.freeze({
    context,
    title: content.title.replace("{option}", optionTitle),
    message: content.message,
    close: localized.close,
    cta:
      content.cta ??
      (content.featureSpecific || isFeaturePaywall
        ? localized.featureCta
        : localized.cta),
  });
}
