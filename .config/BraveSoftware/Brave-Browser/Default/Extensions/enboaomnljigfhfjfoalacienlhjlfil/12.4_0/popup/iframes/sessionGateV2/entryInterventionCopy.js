import { locales, normalizeSupportedLocale } from '../../constants/locales.js';

// Units/plurals are formatted by Intl; the sentence remains locale-owned.
const messages = {
  en: ['Continue anyway','Confirm continue','Continue in {time}','Countdown'],
  ar: ['المتابعة على أي حال','تأكيد المتابعة','المتابعة بعد {time}','العد التنازلي'],
  ca: ['Continua igualment','Confirma i continua','Continua en {time}','Compte enrere'],
  'zh-CN': ['仍然继续','确认继续','{time}后继续','倒计时'],
  'zh-TW': ['仍要繼續','確認繼續','{time}後繼續','倒數計時'],
  hr: ['Svejedno nastavi','Potvrdi nastavak','Nastavi za {time}','Odbrojavanje'],
  cs: ['Přesto pokračovat','Potvrdit pokračování','Pokračovat za {time}','Odpočet'],
  da: ['Fortsæt alligevel','Bekræft fortsættelse','Fortsæt om {time}','Nedtælling'],
  nl: ['Toch doorgaan','Doorgaan bevestigen','Doorgaan over {time}','Aftellen'],
  fi: ['Jatka silti','Vahvista jatkaminen','Jatka {time} kuluttua','Lähtölaskenta'],
  fr: ['Continuer quand même','Confirmer et continuer','Continuer dans {time}','Compte à rebours'],
  de: ['Trotzdem fortfahren','Fortfahren bestätigen','Fortfahren in {time}','Countdown'],
  el: ['Συνέχεια ούτως ή άλλως','Επιβεβαίωση συνέχειας','Συνέχεια σε {time}','Αντίστροφη μέτρηση'],
  he: ['להמשיך בכל זאת','אישור המשך','המשך בעוד {time}','ספירה לאחור'],
  hi: ['फिर भी जारी रखें','जारी रखने की पुष्टि करें','{time} में जारी रखें','उलटी गिनती'],
  hu: ['Folytatás mindenképpen','Folytatás megerősítése','Folytatás {time} múlva','Visszaszámlálás'],
  id: ['Tetap lanjutkan','Konfirmasi lanjutkan','Lanjutkan dalam {time}','Hitung mundur'],
  it: ['Continua comunque','Conferma e continua','Continua tra {time}','Conto alla rovescia'],
  ja: ['それでも続行','続行を確認','{time}後に続行','カウントダウン'],
  ko: ['계속 진행','계속 진행 확인','{time} 후 계속','카운트다운'],
  ms: ['Teruskan juga','Sahkan untuk teruskan','Teruskan dalam {time}','Kira detik'],
  nb: ['Fortsett likevel','Bekreft fortsettelse','Fortsett om {time}','Nedtelling'],
  pl: ['Mimo to kontynuuj','Potwierdź kontynuację','Kontynuuj za {time}','Odliczanie'],
  pt: ['Continuar mesmo assim','Confirmar e continuar','Continuar em {time}','Contagem regressiva'],
  ro: ['Continuă oricum','Confirmă continuarea','Continuă în {time}','Numărătoare inversă'],
  ru: ['Всё равно продолжить','Подтвердить продолжение','Продолжить через {time}','Обратный отсчёт'],
  sk: ['Napriek tomu pokračovať','Potvrdiť pokračovanie','Pokračovať o {time}','Odpočítavanie'],
  es: ['Continuar de todos modos','Confirmar y continuar','Continuar en {time}','Cuenta atrás'],
  sv: ['Fortsätt ändå','Bekräfta fortsättning','Fortsätt om {time}','Nedräkning'],
  th: ['ดำเนินการต่ออยู่ดี','ยืนยันการดำเนินการต่อ','ดำเนินการต่อใน {time}','นับถอยหลัง'],
  tr: ['Yine de devam et','Devam etmeyi onayla','{time} sonra devam et','Geri sayım'],
  uk: ['Усе одно продовжити','Підтвердити продовження','Продовжити через {time}','Зворотний відлік'],
  vi: ['Vẫn tiếp tục','Xác nhận tiếp tục','Tiếp tục sau {time}','Đếm ngược'],
};
for (const locale of locales) if (messages[locale]?.length !== 4) throw new Error(`Missing entry copy: ${locale}`);
export function getEntryInterventionCopy(locale) {
  const normalized = normalizeSupportedLocale(locale) ?? 'en';
  const [proceed, confirm, pattern, countdown] = messages[normalized];
  const seconds = new Intl.NumberFormat(normalized, {style:'unit',unit:'second',unitDisplay:'long'});
  const plural = new Intl.PluralRules(normalized);
  const caseUnits = { ru: { one: 'секунду', few: 'секунды', other: 'секунд' }, uk: { one: 'секунду', few: 'секунди', other: 'секунд' } };
  const number = new Intl.NumberFormat(normalized);
  const formatTime = value => caseUnits[normalized]
    ? `${number.format(value)} ${caseUnits[normalized][plural.select(value)] ?? caseUnits[normalized].other}`
    : seconds.format(value);
  return { continue: proceed, confirm, countdown, remaining: value => pattern.replace('{time}', formatTime(value)) };
}
