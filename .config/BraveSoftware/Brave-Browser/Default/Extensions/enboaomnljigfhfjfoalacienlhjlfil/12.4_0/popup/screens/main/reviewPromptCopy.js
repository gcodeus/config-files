/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import {
  locales,
  normalizeSupportedLocale,
} from "../../constants/locales.js";

export const reviewPromptCopyKeys = Object.freeze(["title", "message"]);

const translatedValues = Object.freeze({
  ar: Object.freeze([
    "هل جعل UnTrap تجربة YouTube أفضل بالنسبة لك؟",
    "مراجعة سريعة تساعدني على مواصلة تحسينه.",
  ]),
  ca: Object.freeze([
    "UnTrap ha millorat YouTube per a tu?",
    "Una ressenya ràpida m’ajuda a continuar millorant-lo.",
  ]),
  "zh-CN": Object.freeze([
    "UnTrap 是否让你的 YouTube 体验变得更好？",
    "简短的评价能帮助我继续改进它。",
  ]),
  "zh-TW": Object.freeze([
    "UnTrap 是否讓你的 YouTube 體驗變得更好？",
    "簡短的評論能幫助我繼續改進它。",
  ]),
  hr: Object.freeze([
    "Je li vam UnTrap poboljšao YouTube?",
    "Kratka recenzija pomaže mi da ga nastavim poboljšavati.",
  ]),
  cs: Object.freeze([
    "Zlepšil vám UnTrap používání YouTube?",
    "Krátká recenze mi pomůže UnTrap dál vylepšovat.",
  ]),
  da: Object.freeze([
    "Har UnTrap gjort YouTube bedre for dig?",
    "En kort anmeldelse hjælper mig med at forbedre det yderligere.",
  ]),
  nl: Object.freeze([
    "Heeft UnTrap YouTube beter voor je gemaakt?",
    "Een korte beoordeling helpt me om het te blijven verbeteren.",
  ]),
  en: Object.freeze([
    "Has UnTrap made YouTube better for you?",
    "A quick review helps me keep improving it.",
  ]),
  fi: Object.freeze([
    "Onko UnTrap tehnyt YouTubesta paremman sinulle?",
    "Lyhyt arvostelu auttaa minua kehittämään sitä edelleen.",
  ]),
  fr: Object.freeze([
    "UnTrap a-t-il amélioré YouTube pour vous ?",
    "Un avis rapide m’aide à continuer de l’améliorer.",
  ]),
  de: Object.freeze([
    "Hat UnTrap YouTube für Sie verbessert?",
    "Eine kurze Bewertung hilft mir, UnTrap weiter zu verbessern.",
  ]),
  el: Object.freeze([
    "Έκανε το UnTrap το YouTube καλύτερο για εσάς;",
    "Μια σύντομη κριτική με βοηθά να συνεχίσω να το βελτιώνω.",
  ]),
  he: Object.freeze([
    "האם UnTrap שיפר עבורך את YouTube?",
    "ביקורת קצרה עוזרת לי להמשיך לשפר אותו.",
  ]),
  hi: Object.freeze([
    "क्या UnTrap ने आपके लिए YouTube को बेहतर बनाया है?",
    "एक छोटी-सी समीक्षा इसे बेहतर बनाते रहने में मेरी मदद करती है।",
  ]),
  hu: Object.freeze([
    "Jobbá tette számodra a YouTube-ot az UnTrap?",
    "Egy rövid értékelés segít, hogy tovább fejlesszem.",
  ]),
  id: Object.freeze([
    "Apakah UnTrap membuat YouTube lebih baik bagi Anda?",
    "Ulasan singkat membantu saya terus menyempurnakannya.",
  ]),
  it: Object.freeze([
    "UnTrap ha migliorato YouTube per te?",
    "Una breve recensione mi aiuta a continuare a migliorarlo.",
  ]),
  ja: Object.freeze([
    "UnTrap で YouTube がより使いやすくなりましたか？",
    "簡単なレビューが、今後の改善に役立ちます。",
  ]),
  ko: Object.freeze([
    "UnTrap으로 YouTube가 더 좋아졌나요?",
    "짧은 리뷰는 계속 개선하는 데 큰 도움이 됩니다.",
  ]),
  ms: Object.freeze([
    "Adakah UnTrap menjadikan YouTube lebih baik untuk anda?",
    "Ulasan ringkas membantu saya terus menambah baiknya.",
  ]),
  nb: Object.freeze([
    "Har UnTrap gjort YouTube bedre for deg?",
    "En kort anmeldelse hjelper meg med å forbedre det videre.",
  ]),
  pl: Object.freeze([
    "Czy UnTrap poprawił Twoje korzystanie z YouTube?",
    "Krótka opinia pomoże mi dalej go ulepszać.",
  ]),
  pt: Object.freeze([
    "O UnTrap melhorou o YouTube para si?",
    "Uma avaliação rápida ajuda-me a continuar a melhorá-lo.",
  ]),
  ro: Object.freeze([
    "UnTrap a făcut YouTube mai bun pentru tine?",
    "O recenzie scurtă mă ajută să îl îmbunătățesc în continuare.",
  ]),
  ru: Object.freeze([
    "UnTrap сделал YouTube лучше для вас?",
    "Короткий отзыв поможет мне продолжать его улучшать.",
  ]),
  sk: Object.freeze([
    "Zlepšil vám UnTrap používanie YouTube?",
    "Krátka recenzia mi pomôže UnTrap ďalej vylepšovať.",
  ]),
  es: Object.freeze([
    "¿UnTrap ha mejorado YouTube para ti?",
    "Una breve reseña me ayuda a seguir mejorándolo.",
  ]),
  sv: Object.freeze([
    "Har UnTrap gjort YouTube bättre för dig?",
    "En kort recension hjälper mig att fortsätta förbättra det.",
  ]),
  th: Object.freeze([
    "UnTrap ทำให้ YouTube ดีขึ้นสำหรับคุณหรือไม่?",
    "รีวิวสั้น ๆ ช่วยให้ฉันพัฒนาต่อไปได้",
  ]),
  tr: Object.freeze([
    "UnTrap, YouTube'u sizin için daha iyi hale getirdi mi?",
    "Kısa bir değerlendirme, geliştirmeye devam etmeme yardımcı olur.",
  ]),
  uk: Object.freeze([
    "UnTrap зробив YouTube кращим для вас?",
    "Короткий відгук допоможе мені й надалі його покращувати.",
  ]),
  vi: Object.freeze([
    "UnTrap có giúp YouTube trở nên tốt hơn với bạn không?",
    "Một đánh giá ngắn giúp tôi tiếp tục cải thiện ứng dụng.",
  ]),
});

for (const locale of locales) {
  if (translatedValues[locale]?.length !== reviewPromptCopyKeys.length) {
    throw new RangeError(`Incomplete review prompt catalog for ${locale}`);
  }
}

export function getReviewPromptCopy(locale) {
  const normalized = normalizeSupportedLocale(locale);
  if (!normalized) {
    throw new RangeError(`Unsupported review prompt locale: ${locale}`);
  }
  return Object.freeze(Object.fromEntries(
    reviewPromptCopyKeys.map((key, index) => [key, translatedValues[normalized][index]]),
  ));
}
