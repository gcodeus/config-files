/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { locales, normalizeSupportedLocale } from "../constants/locales.js";

export const accessibilityCopyKeys = Object.freeze([
  "clearShortcut",
  "durationPresets",
  "resetColor",
]);

const translatedValues = Object.freeze({
  ar: ["مسح الاختصار", "المدد المحددة مسبقًا", "إعادة تعيين اللون"],
  ca: ["Esborra la drecera", "Durades predefinides", "Restableix el color"],
  "zh-CN": ["清除快捷键", "时长预设", "重置颜色"],
  "zh-TW": ["清除快捷鍵", "時長預設", "重設顏色"],
  hr: ["Izbriši prečac", "Unaprijed postavljena trajanja", "Vrati boju"],
  cs: ["Vymazat klávesovou zkratku", "Předvolby doby trvání", "Obnovit barvu"],
  da: ["Ryd genvej", "Forudindstillede varigheder", "Nulstil farve"],
  nl: ["Sneltoets wissen", "Vooraf ingestelde duur", "Kleur herstellen"],
  en: ["Clear shortcut", "Duration presets", "Reset color"],
  fi: ["Tyhjennä pikanäppäin", "Keston esiasetukset", "Palauta väri"],
  fr: ["Effacer le raccourci", "Durées prédéfinies", "Réinitialiser la couleur"],
  de: ["Tastenkürzel löschen", "Voreingestellte Dauern", "Farbe zurücksetzen"],
  el: ["Εκκαθάριση συντόμευσης", "Προεπιλογές διάρκειας", "Επαναφορά χρώματος"],
  he: ["ניקוי קיצור הדרך", "משכי זמן מוגדרים מראש", "איפוס הצבע"],
  hi: ["शॉर्टकट साफ़ करें", "पहले से तय अवधियाँ", "रंग रीसेट करें"],
  hu: ["Billentyűparancs törlése", "Időtartam-beállítások", "Szín visszaállítása"],
  id: ["Hapus pintasan", "Preset durasi", "Atur ulang warna"],
  it: ["Cancella scorciatoia", "Durate predefinite", "Reimposta colore"],
  ja: ["ショートカットを消去", "期間のプリセット", "色をリセット"],
  ko: ["단축키 지우기", "기간 프리셋", "색상 재설정"],
  ms: ["Kosongkan pintasan", "Pratetap tempoh", "Tetapkan semula warna"],
  nb: ["Fjern hurtigtast", "Forhåndsinnstilte varigheter", "Tilbakestill farge"],
  pl: ["Wyczyść skrót", "Ustawienia czasu trwania", "Resetuj kolor"],
  pt: ["Limpar atalho", "Durações predefinidas", "Repor cor"],
  ro: ["Șterge comanda rapidă", "Durate prestabilite", "Resetează culoarea"],
  ru: ["Очистить сочетание клавиш", "Предустановки длительности", "Сбросить цвет"],
  sk: ["Vymazať klávesovú skratku", "Predvoľby trvania", "Obnoviť farbu"],
  es: ["Borrar atajo", "Duraciones predefinidas", "Restablecer color"],
  sv: ["Rensa kortkommando", "Förinställda längder", "Återställ färg"],
  th: ["ล้างแป้นพิมพ์ลัด", "ค่าระยะเวลาที่ตั้งไว้", "รีเซ็ตสี"],
  tr: ["Kısayolu temizle", "Süre ön ayarları", "Rengi sıfırla"],
  uk: ["Очистити комбінацію клавіш", "Варіанти тривалості", "Скинути колір"],
  vi: ["Xóa phím tắt", "Thời lượng đặt sẵn", "Đặt lại màu"],
});

for (const locale of locales) {
  if (translatedValues[locale]?.length !== accessibilityCopyKeys.length) {
    throw new RangeError(`Incomplete accessibility copy catalog: ${locale}`);
  }
}

function requireLocale(locale) {
  const normalized = normalizeSupportedLocale(locale);
  if (!normalized) {
    throw new RangeError(`Unsupported accessibility copy locale: ${locale}`);
  }
  return normalized;
}

export function getAccessibilityCopy(locale) {
  const normalized = requireLocale(locale);
  return Object.freeze(Object.fromEntries(accessibilityCopyKeys.map(
    (key, index) => [key, translatedValues[normalized][index]],
  )));
}

export function formatLocalizedDuration(value, unit, locale) {
  const normalized = requireLocale(locale);
  return new Intl.NumberFormat(normalized, {
    style: "unit",
    unit,
    unitDisplay: "short",
  }).format(value);
}

export function getLocalizedUnitName(unit, locale) {
  const normalized = requireLocale(locale);
  const unitPart = new Intl.NumberFormat(normalized, {
    style: "unit",
    unit,
    unitDisplay: "long",
  }).formatToParts(2).find((part) => part.type === "unit")?.value;

  if (typeof unitPart !== "string" || unitPart.trim() === "") {
    throw new TypeError(`Missing localized ${unit} unit for locale ${normalized}`);
  }
  return unitPart;
}

export function getLocalizedUnitSymbol(unit, locale) {
  const normalized = requireLocale(locale);
  const unitPart = new Intl.NumberFormat(normalized, {
    style: "unit",
    unit,
    unitDisplay: "narrow",
  }).formatToParts(2).find((part) => part.type === "unit")?.value;

  if (typeof unitPart !== "string" || unitPart.trim() === "") {
    throw new TypeError(`Missing localized ${unit} symbol for locale ${normalized}`);
  }
  return unitPart;
}
