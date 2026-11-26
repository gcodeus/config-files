/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { normalizeSupportedLocale } from "../../constants/locales.js";

const templates = Object.freeze({
  ar: "عرض جميع الخيارات البالغ عددها {count}",
  ca: "Mostra les {count} opcions",
  "zh-CN": "查看全部 {count} 个选项",
  "zh-TW": "查看全部 {count} 個選項",
  hr: "Prikaži svih {count} opcija",
  cs: "Zobrazit všech {count} možností",
  da: "Se alle {count} indstillinger",
  nl: "Bekijk alle {count} opties",
  en: "See all {count} options",
  fi: "Näytä kaikki {count} asetusta",
  fr: "Voir les {count} options",
  de: "Alle {count} Optionen anzeigen",
  el: "Προβολή και των {count} επιλογών",
  he: "הצגת כל {count} האפשרויות",
  hi: "सभी {count} विकल्प देखें",
  hu: "Mind a(z) {count} beállítás megtekintése",
  id: "Lihat semua {count} opsi",
  it: "Vedi tutte le {count} opzioni",
  ja: "全 {count} 個のオプションを表示",
  ko: "옵션 {count}개 모두 보기",
  ms: "Lihat semua {count} pilihan",
  nb: "Se alle {count} alternativer",
  pl: "Zobacz wszystkie opcje ({count})",
  pt: "Ver todas as {count} opções",
  ro: "Vezi toate cele {count} opțiuni",
  ru: "Посмотреть все настройки ({count})",
  sk: "Zobraziť všetkých {count} možností",
  es: "Ver las {count} opciones",
  sv: "Se alla {count} alternativ",
  th: "ดูตัวเลือกทั้งหมด {count} รายการ",
  tr: "{count} seçeneğin tümünü gör",
  uk: "Переглянути всі налаштування ({count})",
  vi: "Xem tất cả {count} tùy chọn",
});

export function getRecommendedSectionLinkCopy(
  locale,
  { count },
) {
  const supportedLocale = normalizeSupportedLocale(locale);
  const template = templates[supportedLocale];
  if (!template) {
    throw new RangeError(`Unsupported Recommended section locale: ${locale}`);
  }
  return template
    .replace("{count}", new Intl.NumberFormat(supportedLocale).format(count));
}

export const recommendedSectionLinkTemplates = templates;
