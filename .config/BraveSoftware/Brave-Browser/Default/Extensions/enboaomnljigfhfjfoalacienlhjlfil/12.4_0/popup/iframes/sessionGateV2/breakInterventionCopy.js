import { normalizeSupportedLocale } from "../../constants/locales.js";
const labels = {
  en: ["Time for a break", "Skip break", "Break complete"],
  ar: ["حان وقت الاستراحة", "تخطي الاستراحة", "انتهت الاستراحة"],
  ca: ["És hora de fer una pausa", "Omet la pausa", "Pausa finalitzada"],
  "zh-CN": ["该休息一下了", "跳过休息", "休息结束"],
  "zh-TW": ["該休息一下了", "略過休息", "休息結束"],
  hr: ["Vrijeme je za pauzu", "Preskoči pauzu", "Pauza je završena"],
  cs: ["Čas na přestávku", "Přeskočit přestávku", "Přestávka skončila"],
  da: ["Tid til en pause", "Spring pausen over", "Pausen er slut"],
  nl: ["Tijd voor een pauze", "Pauze overslaan", "Pauze voorbij"],
  fi: ["Tauon aika", "Ohita tauko", "Tauko päättyi"],
  fr: ["C’est l’heure de faire une pause", "Passer la pause", "Pause terminée"],
  de: ["Zeit für eine Pause", "Pause überspringen", "Pause beendet"],
  el: ["Ώρα για διάλειμμα", "Παράλειψη διαλείμματος", "Το διάλειμμα τελείωσε"],
  he: ["הגיע הזמן להפסקה", "דילוג על ההפסקה", "ההפסקה הסתיימה"],
  hi: ["ब्रेक लेने का समय है", "ब्रेक छोड़ें", "ब्रेक पूरा हुआ"],
  hu: ["Ideje szünetet tartani", "Szünet kihagyása", "A szünet véget ért"],
  id: ["Waktunya istirahat", "Lewati istirahat", "Istirahat selesai"],
  it: ["È ora di fare una pausa", "Salta la pausa", "Pausa terminata"],
  ja: ["休憩の時間です", "休憩をスキップ", "休憩が終了しました"],
  ko: ["휴식 시간입니다", "휴식 건너뛰기", "휴식이 끝났습니다"],
  ms: ["Masa untuk berehat", "Langkau rehat", "Rehat selesai"],
  nb: ["Tid for en pause", "Hopp over pausen", "Pausen er over"],
  pl: ["Czas na przerwę", "Pomiń przerwę", "Przerwa zakończona"],
  pt: ["Hora de fazer uma pausa", "Pular pausa", "Pausa concluída"],
  ro: ["E timpul pentru o pauză", "Omite pauza", "Pauza s-a încheiat"],
  ru: ["Время для перерыва", "Пропустить перерыв", "Перерыв завершён"],
  sk: ["Čas na prestávku", "Preskočiť prestávku", "Prestávka sa skončila"],
  es: ["Es hora de hacer una pausa", "Omitir pausa", "Pausa terminada"],
  sv: ["Dags för en paus", "Hoppa över pausen", "Pausen är slut"],
  th: ["ถึงเวลาพักแล้ว", "ข้ามการพัก", "พักเสร็จแล้ว"],
  tr: ["Mola zamanı", "Molayı atla", "Mola bitti"],
  uk: ["Час для перерви", "Пропустити перерву", "Перерву завершено"],
  vi: ["Đã đến lúc nghỉ ngơi", "Bỏ qua giờ nghỉ", "Đã hết giờ nghỉ"],
};
export function getBreakInterventionCopy(locale) {
  const [running, skip, complete] =
    labels[normalizeSupportedLocale(locale)] ?? labels.en;
  return { running, skip, complete };
}
