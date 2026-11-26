/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import "../../shared/uiLocalization.js";
import { plusCommunicationTranslations } from "./plusCommunicationTranslations.js";
import {
  locales,
  normalizeSupportedLocale,
} from "../constants/locales.js";
import {
  getLocalizedTextForLocale,
  getNamesObjectFromScreenTraslation,
} from "../scripts/screenTranslation.js";

export const plusLaunchAnnouncementCopyKeys = Object.freeze([
  "title",
  "continuityTitle",
  "continuityMessage",
]);

const translatedValues = Object.freeze({
  ar: Object.freeze([
    "فصل جديد لـ UnTrap",
    "ستظل إعداداتك الحالية نشطة.",
    "إذا أوقفت أحد عناصر تحكم Pro، فسيتطلب تشغيله مرة أخرى اشتراك Pro.",
  ]),
  ca: Object.freeze([
    "Un nou capítol per a UnTrap",
    "La configuració actual continuarà activa.",
    "Si desactives un control Pro, necessitaràs Pro per tornar-lo a activar.",
  ]),
  "zh-CN": Object.freeze([
    "UnTrap 的新篇章",
    "你当前的设置将继续保持启用。",
    "如果关闭某项 Pro 控件，再次启用时将需要 Pro。",
  ]),
  "zh-TW": Object.freeze([
    "UnTrap 的新篇章",
    "你目前的設定將繼續保持啟用。",
    "如果關閉某項 Pro 控制，再次啟用時將需要 Pro。",
  ]),
  hr: Object.freeze([
    "Novo poglavlje za UnTrap",
    "Vaše trenutačne postavke ostat će aktivne.",
    "Ako isključite Pro kontrolu, za ponovno uključivanje bit će potreban Pro.",
  ]),
  cs: Object.freeze([
    "Nová kapitola pro UnTrap",
    "Vaše současné nastavení zůstane aktivní.",
    "Pokud vypnete ovládací prvek Pro, jeho opětovné zapnutí bude vyžadovat Pro.",
  ]),
  da: Object.freeze([
    "Et nyt kapitel for UnTrap",
    "Din nuværende opsætning forbliver aktiv.",
    "Hvis du slår en Pro-indstilling fra, kræver det Pro at slå den til igen.",
  ]),
  nl: Object.freeze([
    "Een nieuw hoofdstuk voor UnTrap",
    "Je huidige instellingen blijven actief.",
    "Als je een Pro-instelling uitschakelt, heb je Pro nodig om deze opnieuw in te schakelen.",
  ]),
  en: Object.freeze([
    "A new chapter for UnTrap",
    "Your current setup stays active.",
    "If you turn off a Pro control, re-enabling it will require Pro.",
  ]),
  fi: Object.freeze([
    "UnTrapin uusi luku",
    "Nykyiset asetuksesi pysyvät käytössä.",
    "Jos poistat Pro-asetuksen käytöstä, sen ottaminen uudelleen käyttöön vaatii Pro-version.",
  ]),
  fr: Object.freeze([
    "Un nouveau chapitre pour UnTrap",
    "Votre configuration actuelle reste active.",
    "Si vous désactivez un réglage Pro, sa réactivation nécessitera Pro.",
  ]),
  de: Object.freeze([
    "Ein neues Kapitel für UnTrap",
    "Ihre aktuellen Einstellungen bleiben aktiv.",
    "Wenn Sie eine Pro-Einstellung deaktivieren, ist zum erneuten Aktivieren Pro erforderlich.",
  ]),
  el: Object.freeze([
    "Ένα νέο κεφάλαιο για το UnTrap",
    "Η τρέχουσα διαμόρφωσή σας παραμένει ενεργή.",
    "Αν απενεργοποιήσετε ένα στοιχείο ελέγχου Pro, θα χρειαστείτε Pro για να το ενεργοποιήσετε ξανά.",
  ]),
  he: Object.freeze([
    "פרק חדש ל-UnTrap",
    "ההגדרות הנוכחיות שלך יישארו פעילות.",
    "אם תשביתו אפשרות Pro, הפעלתה מחדש תדרוש Pro.",
  ]),
  hi: Object.freeze([
    "UnTrap का एक नया अध्याय",
    "आपका मौजूदा सेटअप सक्रिय रहेगा।",
    "अगर आप कोई Pro कंट्रोल बंद करते हैं, तो उसे दोबारा चालू करने के लिए Pro की ज़रूरत होगी।",
  ]),
  hu: Object.freeze([
    "Új fejezet az UnTrap számára",
    "A jelenlegi beállításaid aktívak maradnak.",
    "Ha kikapcsolsz egy Pro-beállítást, az újbóli bekapcsolásához Pro szükséges.",
  ]),
  id: Object.freeze([
    "Babak baru untuk UnTrap",
    "Pengaturan Anda saat ini tetap aktif.",
    "Jika Anda menonaktifkan kontrol Pro, Pro akan diperlukan untuk mengaktifkannya kembali.",
  ]),
  it: Object.freeze([
    "Un nuovo capitolo per UnTrap",
    "La configurazione attuale rimane attiva.",
    "Se disattivi un controllo Pro, per riattivarlo sarà necessario Pro.",
  ]),
  ja: Object.freeze([
    "UnTrap の新たな章",
    "現在の設定は引き続き有効です。",
    "Pro の設定をオフにすると、再びオンにするには Pro が必要になります。",
  ]),
  ko: Object.freeze([
    "UnTrap의 새로운 장",
    "현재 설정은 계속 활성 상태로 유지됩니다.",
    "Pro 설정을 끄면 다시 켤 때 Pro가 필요합니다.",
  ]),
  ms: Object.freeze([
    "Bab baharu untuk UnTrap",
    "Tetapan semasa anda kekal aktif.",
    "Jika anda mematikan kawalan Pro, Pro diperlukan untuk mengaktifkannya semula.",
  ]),
  nb: Object.freeze([
    "Et nytt kapittel for UnTrap",
    "Det nåværende oppsettet forblir aktivt.",
    "Hvis du slår av en Pro-innstilling, kreves Pro for å slå den på igjen.",
  ]),
  pl: Object.freeze([
    "Nowy rozdział dla UnTrap",
    "Twoje bieżące ustawienia pozostaną aktywne.",
    "Jeśli wyłączysz ustawienie Pro, jego ponowne włączenie będzie wymagało Pro.",
  ]),
  pt: Object.freeze([
    "Um novo capítulo para o UnTrap",
    "A sua configuração atual permanece ativa.",
    "Se desativar um controlo Pro, será necessário Pro para o voltar a ativar.",
  ]),
  ro: Object.freeze([
    "Un nou capitol pentru UnTrap",
    "Configurația actuală rămâne activă.",
    "Dacă dezactivezi un control Pro, vei avea nevoie de Pro pentru a-l reactiva.",
  ]),
  ru: Object.freeze([
    "Новая глава UnTrap",
    "Ваши текущие настройки останутся активными.",
    "Если вы отключите настройку Pro, для её повторного включения потребуется Pro.",
  ]),
  sk: Object.freeze([
    "Nová kapitola pre UnTrap",
    "Vaše súčasné nastavenie zostane aktívne.",
    "Ak vypnete ovládací prvok Pro, na jeho opätovné zapnutie bude potrebný Pro.",
  ]),
  es: Object.freeze([
    "Un nuevo capítulo para UnTrap",
    "Tu configuración actual seguirá activa.",
    "Si desactivas un control Pro, necesitarás Pro para volver a activarlo.",
  ]),
  sv: Object.freeze([
    "Ett nytt kapitel för UnTrap",
    "Dina nuvarande inställningar förblir aktiva.",
    "Om du stänger av en Pro-inställning krävs Pro för att aktivera den igen.",
  ]),
  th: Object.freeze([
    "บทใหม่ของ UnTrap",
    "การตั้งค่าปัจจุบันของคุณจะยังคงทำงานอยู่",
    "หากคุณปิดการควบคุม Pro คุณจะต้องมี Pro เพื่อเปิดใช้งานอีกครั้ง",
  ]),
  tr: Object.freeze([
    "UnTrap için yeni bir bölüm",
    "Mevcut ayarlarınız etkin kalır.",
    "Bir Pro kontrolünü kapatırsanız yeniden etkinleştirmek için Pro gerekir.",
  ]),
  uk: Object.freeze([
    "Нова глава UnTrap",
    "Ваші поточні налаштування залишаться активними.",
    "Якщо ви вимкнете налаштування Pro, для повторного ввімкнення знадобиться Pro.",
  ]),
  vi: Object.freeze([
    "Một chương mới cho UnTrap",
    "Thiết lập hiện tại của bạn vẫn được duy trì.",
    "Nếu bạn tắt một tùy chọn Pro, bạn sẽ cần Pro để bật lại tùy chọn đó.",
  ]),
});

for (const locale of locales) {
  if (translatedValues[locale]?.length !== plusLaunchAnnouncementCopyKeys.length) {
    throw new RangeError(`Incomplete Pro launch announcement catalog for ${locale}`);
  }
}

// All supported locales must have current communication copy. Missing entries
// are catalog errors, not a reason to silently show an English announcement.
for (const locale of locales) {
  if (!plusCommunicationTranslations[locale]) {
    throw new RangeError(`Missing Pro communication locale: ${locale}`);
  }
}
function communicationText(locale, key) {
  const normalized = normalizeSupportedLocale(locale);
  if (!normalized) throw new RangeError(`Unsupported Pro communication locale: ${locale}`);
  return plusCommunicationTranslations[normalized][key];
}

function legacyTranslation(selector, locale) {
  const translation = getNamesObjectFromScreenTraslation(selector);
  const messages = translation?.text ?? translation?.attrVal;
  if (!messages) throw new TypeError(`Unknown Pro announcement translation: ${selector}`);
  return getLocalizedTextForLocale(messages, locale);
}

export function getPlusLaunchAnnouncementCopy(locale) {
  const normalized = normalizeSupportedLocale(locale);
  if (!normalized) {
    throw new RangeError(`Unsupported Pro launch announcement locale: ${locale}`);
  }
  const uniqueCopy = Object.fromEntries(
    plusLaunchAnnouncementCopyKeys.map(
      (key, index) => [key, translatedValues[normalized][index]],
    ),
  );
  const close = legacyTranslation(
    ".rate-app-modal-not-now-cancel-button-text",
    normalized,
  );
  return Object.freeze({
    eyebrow: "UNTRAP PRO",
    ...uniqueCopy,
    message: communicationText(normalized, "message"),
    why: communicationText(normalized, "why"),
    cta: globalThis.UnTrapUiCopy.messages[normalized]["plus.sidebarExplore"],
    close: normalized === "en" ? close.replace("Now", "now") : close,
  });
}

export function getPlusExplanationCopy(locale) {
  const common = getPlusLaunchAnnouncementCopy(locale);
  return Object.freeze({
    eyebrow: communicationText(locale, "explanationEyebrow"),
    title: communicationText(locale, "explanationTitle"),
    paragraphs: communicationText(locale, "explanationParagraphs"),
    cta: communicationText(locale, "explanationCta"),
    close: common.close,
  });
}
