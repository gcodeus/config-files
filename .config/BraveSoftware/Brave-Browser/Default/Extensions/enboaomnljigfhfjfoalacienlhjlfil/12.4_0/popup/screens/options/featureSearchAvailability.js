/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { createManagedFeatureGroups } from "./featureNavigator.js";
import { normalizeSupportedLocale } from "../../constants/locales.js";

const availability = {
  ar: ["متاح على YouTube لسطح المكتب", "متاح على YouTube للجوال"],
  ca: ["Disponible a YouTube per a ordinadors", "Disponible a YouTube per a mòbils"],
  "zh-CN": ["适用于桌面版 YouTube", "适用于移动版 YouTube"],
  "zh-TW": ["適用於電腦版 YouTube", "適用於行動版 YouTube"],
  hr: ["Dostupno na YouTubeu za računala", "Dostupno na YouTubeu za mobilne uređaje"],
  cs: ["Dostupné na YouTube pro počítače", "Dostupné na YouTube pro mobily"],
  da: ["Tilgængelig på YouTube til computer", "Tilgængelig på YouTube til mobil"],
  nl: ["Beschikbaar op YouTube voor computers", "Beschikbaar op YouTube voor mobiel"],
  en: ["Available on desktop YouTube", "Available on mobile YouTube"],
  fi: ["Saatavilla YouTuben tietokoneversiossa", "Saatavilla YouTuben mobiiliversiossa"],
  fr: ["Disponible sur YouTube pour ordinateur", "Disponible sur YouTube pour mobile"],
  de: ["Auf YouTube für Computer verfügbar", "Auf YouTube für Mobilgeräte verfügbar"],
  el: ["Διαθέσιμο στο YouTube για υπολογιστές", "Διαθέσιμο στο YouTube για κινητά"],
  he: ["זמין ב-YouTube למחשב", "זמין ב-YouTube לנייד"],
  hi: ["डेस्कटॉप YouTube पर उपलब्ध", "मोबाइल YouTube पर उपलब्ध"],
  hu: ["Az asztali YouTube-on érhető el", "A mobil YouTube-on érhető el"],
  id: ["Tersedia di YouTube desktop", "Tersedia di YouTube seluler"],
  it: ["Disponibile su YouTube per computer", "Disponibile su YouTube per dispositivi mobili"],
  ja: ["パソコン版 YouTube で利用できます", "モバイル版 YouTube で利用できます"],
  ko: ["데스크톱 YouTube에서 사용 가능", "모바일 YouTube에서 사용 가능"],
  ms: ["Tersedia pada YouTube desktop", "Tersedia pada YouTube mudah alih"],
  nb: ["Tilgjengelig på YouTube for datamaskiner", "Tilgjengelig på YouTube for mobil"],
  pl: ["Dostępne w YouTube na komputerze", "Dostępne w mobilnym YouTube"],
  pt: ["Disponível no YouTube para computador", "Disponível no YouTube para dispositivos móveis"],
  ro: ["Disponibil pe YouTube pentru computer", "Disponibil pe YouTube pentru mobil"],
  ru: ["Доступно в компьютерной версии YouTube", "Доступно в мобильной версии YouTube"],
  sk: ["Dostupné na YouTube pre počítače", "Dostupné na YouTube pre mobily"],
  es: ["Disponible en YouTube para ordenadores", "Disponible en YouTube para móviles"],
  sv: ["Tillgängligt på YouTube för datorer", "Tillgängligt på YouTube för mobiler"],
  th: ["ใช้งานได้บน YouTube สำหรับเดสก์ท็อป", "ใช้งานได้บน YouTube สำหรับมือถือ"],
  tr: ["Masaüstü YouTube'da kullanılabilir", "Mobil YouTube'da kullanılabilir"],
  uk: ["Доступно в комп’ютерній версії YouTube", "Доступно в мобільній версії YouTube"],
  vi: ["Có trên YouTube dành cho máy tính", "Có trên YouTube dành cho thiết bị di động"],
};

export function getFeatureAvailabilityText(locale, platform) {
  if (!["desktop", "mobile"].includes(platform)) throw Error("Unknown search surface");
  const values = availability[normalizeSupportedLocale(locale)];
  if (!values) throw Error("Unsupported search availability locale");
  return values[platform === "desktop" ? 0 : 1];
}

function identity(id) {
  // The current catalog retains this historic casing difference across surfaces.
  // This is display equivalence only; persisted preference keys stay untouched.
  return id === "untrap_video_page_Grayscale_creator_avatar"
    ? "untrap_video_page_grayscale_creator_avatar" : id;
}

export function createUnavailableSearchFeatures(current, other, { visibleOptionIds = [] } = {}) {
  if (!current?.releaseId || current.releaseId !== other?.releaseId ||
      current.productId !== other.productId || current.locale !== other.locale ||
      !["desktop", "mobile"].includes(current.platform) ||
      !["desktop", "mobile"].includes(other.platform) || current.platform === other.platform) {
    throw Error("Search availability catalogs must share product, locale and immutable release");
  }
  const present = new Set(current.categories.flatMap((category) =>
    category.groups.flatMap((group) => group.controls.map((control) => identity(control.localOptionId)))));
  for (const id of visibleOptionIds) present.add(identity(id));
  const text = getFeatureAvailabilityText(current.locale, other.platform);
  return createManagedFeatureGroups(other).flatMap((category) =>
    category.groups.flatMap((group) => group.features.flatMap((feature) => {
      const id = identity(feature.localOptionId);
      if (present.has(id)) return [];
      present.add(id);
      return [{ ...feature, id: `unavailable.${other.platform}.${feature.localOptionId}`,
        storagePath: ["unavailable", other.platform, feature.localOptionId],
        type: "notice", availabilityText: text,
        // Identity changed, so rebuild the search key rather than retaining a
        // real preference's deduplication key from the managed descriptor.
        searchId: undefined, searchIndex: undefined }];
    })));
}
