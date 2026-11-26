/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { locales, normalizeSupportedLocale } from "../../constants/locales.js";

const remainingTime = {
  "ar": "الوقت المتبقي",
  "ca": "Temps restant",
  "zh-CN": "剩余时间",
  "zh-TW": "剩餘時間",
  "hr": "Preostalo vrijeme",
  "cs": "Zbývající čas",
  "da": "Resterende tid",
  "nl": "Resterende tijd",
  "en": "Remaining time",
  "fi": "Aikaa jäljellä",
  "fr": "Temps restant",
  "de": "Verbleibende Zeit",
  "el": "Χρόνος που απομένει",
  "he": "הזמן שנותר",
  "hi": "शेष समय",
  "hu": "Hátralévő idő",
  "id": "Waktu tersisa",
  "it": "Tempo rimanente",
  "ja": "残り時間",
  "ko": "남은 시간",
  "ms": "Masa berbaki",
  "nb": "Gjenstående tid",
  "pl": "Pozostały czas",
  "pt": "Tempo restante",
  "ro": "Timp rămas",
  "ru": "Оставшееся время",
  "sk": "Zostávajúci čas",
  "es": "Tiempo restante",
  "sv": "Återstående tid",
  "th": "เวลาที่เหลือ",
  "tr": "Kalan süre",
  "uk": "Час, що залишився",
  "vi": "Thời gian còn lại"
};

for (const locale of locales) {
  if (!remainingTime[locale]) throw new Error(`Missing block copy: ${locale}`);
}

export function getBlockInterventionCopy(locale) {
  return { remainingTime: remainingTime[normalizeSupportedLocale(locale) ?? "en"] };
}
