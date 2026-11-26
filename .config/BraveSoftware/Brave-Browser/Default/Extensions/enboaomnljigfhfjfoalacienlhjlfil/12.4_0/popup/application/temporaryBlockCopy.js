import { locales, normalizeSupportedLocale } from "../constants/locales.js";

// Product limits remain 5 minutes–24 hours; this is presentation, not a new rule.
const copy = {
  ar: ["المدة", "مدة مخصصة", "أدخل مدة من 5 دقائق إلى 24 ساعة.", "مخصص"],
  ca: ["Durada", "Durada personalitzada", "Introdueix una durada entre 5 minuts i 24 hores.", "Personalitzada"],
  "zh-CN": ["时长", "自定义时长", "请输入 5 分钟至 24 小时之间的时长。", "自定义"],
  "zh-TW": ["時長", "自訂時長", "請輸入 5 分鐘至 24 小時之間的時長。", "自訂"],
  hr: ["Trajanje", "Prilagođeno trajanje", "Unesite trajanje između 5 minuta i 24 sata.", "Prilagođeno"],
  cs: ["Doba trvání", "Vlastní doba trvání", "Zadejte dobu od 5 minut do 24 hodin.", "Vlastní"],
  da: ["Varighed", "Brugerdefineret varighed", "Angiv en varighed mellem 5 minutter og 24 timer.", "Tilpasset"],
  nl: ["Duur", "Aangepaste duur", "Voer een duur tussen 5 minuten en 24 uur in.", "Aangepast"],
  en: ["Duration", "Custom Duration", "Enter a duration between 5 minutes and 24 hours.", "Custom"],
  fi: ["Kesto", "Mukautettu kesto", "Anna kesto väliltä 5 minuuttia–24 tuntia.", "Mukautettu"],
  fr: ["Durée", "Durée personnalisée", "Saisissez une durée entre 5 minutes et 24 heures.", "Personnalisée"],
  de: ["Dauer", "Benutzerdefinierte Dauer", "Gib eine Dauer zwischen 5 Minuten und 24 Stunden ein.", "Eigene"],
  el: ["Διάρκεια", "Προσαρμοσμένη διάρκεια", "Εισαγάγετε διάρκεια από 5 λεπτά έως 24 ώρες.", "Προσαρμογή"],
  he: ["משך", "משך מותאם אישית", "יש להזין משך בין 5 דקות ל־24 שעות.", "מותאם"],
  hi: ["अवधि", "कस्टम अवधि", "5 मिनट से 24 घंटे के बीच की अवधि दर्ज करें।", "कस्टम"],
  hu: ["Időtartam", "Egyéni időtartam", "Adj meg 5 perc és 24 óra közötti időtartamot.", "Egyéni"],
  id: ["Durasi", "Durasi khusus", "Masukkan durasi antara 5 menit dan 24 jam.", "Khusus"],
  it: ["Durata", "Durata personalizzata", "Inserisci una durata tra 5 minuti e 24 ore.", "Personalizzata"],
  ja: ["時間", "カスタム時間", "5分から24時間の間で入力してください。", "カスタム"],
  ko: ["기간", "사용자 지정 기간", "5분에서 24시간 사이의 기간을 입력하세요.", "사용자 지정"],
  ms: ["Tempoh", "Tempoh tersuai", "Masukkan tempoh antara 5 minit hingga 24 jam.", "Tersuai"],
  nb: ["Varighet", "Egendefinert varighet", "Angi en varighet mellom 5 minutter og 24 timer.", "Egendefinert"],
  pl: ["Czas trwania", "Niestandardowy czas trwania", "Wpisz czas od 5 minut do 24 godzin.", "Własny"],
  pt: ["Duração", "Duração personalizada", "Introduza uma duração entre 5 minutos e 24 horas.", "Personalizada"],
  ro: ["Durată", "Durată personalizată", "Introdu o durată între 5 minute și 24 de ore.", "Personalizată"],
  ru: ["Длительность", "Своя длительность", "Укажите длительность от 5 минут до 24 часов.", "Своя"],
  sk: ["Trvanie", "Vlastné trvanie", "Zadajte trvanie od 5 minút do 24 hodín.", "Vlastné"],
  es: ["Duración", "Duración personalizada", "Introduce una duración entre 5 minutos y 24 horas.", "Personalizada"],
  sv: ["Längd", "Anpassad längd", "Ange en längd mellan 5 minuter och 24 timmar.", "Anpassad"],
  th: ["ระยะเวลา", "ระยะเวลาที่กำหนดเอง", "ป้อนระยะเวลาระหว่าง 5 นาทีถึง 24 ชั่วโมง", "กำหนดเอง"],
  tr: ["Süre", "Özel süre", "5 dakika ile 24 saat arasında bir süre girin.", "Özel"],
  uk: ["Тривалість", "Власна тривалість", "Укажіть тривалість від 5 хвилин до 24 годин.", "Власна"],
  vi: ["Thời lượng", "Thời lượng tùy chỉnh", "Nhập thời lượng từ 5 phút đến 24 giờ.", "Tùy chỉnh"],
};
for (const locale of locales) {
  if (copy[locale]?.length !== 4) throw new RangeError(`Incomplete temporary block copy: ${locale}`);
}
export function getTemporaryBlockCopy(locale) {
  const values = copy[normalizeSupportedLocale(locale)];
  if (!values) throw new RangeError(`Unsupported temporary block locale: ${locale}`);
  const [duration, customDuration, rangeError, custom] = values;
  return { duration, customDuration, rangeError, custom };
}
