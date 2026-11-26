import { normalizeSupportedLocale } from "../../constants/locales.js";
const copy = {
  en: [
    "Type to continue",
    "Type the phrase below exactly.",
    "Type the phrase above...",
    "Continue to YouTube",
  ],
  ar: [
    "اكتب للمتابعة",
    "اكتب العبارة أدناه كما هي تمامًا.",
    "اكتب العبارة أعلاه...",
    "المتابعة إلى YouTube",
  ],
  ca: [
    "Escriu per continuar",
    "Escriu exactament la frase següent.",
    "Escriu la frase anterior...",
    "Continua a YouTube",
  ],
  "zh-CN": [
    "输入以继续",
    "请准确输入下面的短语。",
    "输入上面的短语...",
    "继续前往 YouTube",
  ],
  "zh-TW": [
    "輸入以繼續",
    "請準確輸入下方的短語。",
    "輸入上方的短語...",
    "繼續前往 YouTube",
  ],
  hr: [
    "Upišite za nastavak",
    "Upišite točno frazu u nastavku.",
    "Upišite gornju frazu...",
    "Nastavi na YouTube",
  ],
  cs: [
    "Pro pokračování napište frázi",
    "Napište přesně níže uvedenou frázi.",
    "Napište frázi výše...",
    "Pokračovat na YouTube",
  ],
  da: [
    "Skriv for at fortsætte",
    "Skriv sætningen nedenfor nøjagtigt.",
    "Skriv sætningen ovenfor...",
    "Fortsæt til YouTube",
  ],
  nl: [
    "Typ om door te gaan",
    "Typ de onderstaande zin exact.",
    "Typ de zin hierboven...",
    "Doorgaan naar YouTube",
  ],
  fi: [
    "Kirjoita jatkaaksesi",
    "Kirjoita alla oleva lause täsmälleen.",
    "Kirjoita yllä oleva lause...",
    "Jatka YouTubeen",
  ],
  fr: [
    "Saisissez pour continuer",
    "Saisissez exactement la phrase ci-dessous.",
    "Saisissez la phrase ci-dessus...",
    "Continuer vers YouTube",
  ],
  de: [
    "Zum Fortfahren eingeben",
    "Gib den folgenden Satz genau ein.",
    "Gib den Satz oben ein...",
    "Weiter zu YouTube",
  ],
  el: [
    "Πληκτρολογήστε για συνέχεια",
    "Πληκτρολογήστε ακριβώς την παρακάτω φράση.",
    "Πληκτρολογήστε την παραπάνω φράση...",
    "Συνέχεια στο YouTube",
  ],
  he: [
    "הקלידו כדי להמשיך",
    "הקלידו בדיוק את המשפט שלמטה.",
    "הקלידו את המשפט שלמעלה...",
    "המשך אל YouTube",
  ],
  hi: [
    "जारी रखने के लिए टाइप करें",
    "नीचे दिया गया वाक्यांश ठीक वैसे ही टाइप करें।",
    "ऊपर दिया गया वाक्यांश टाइप करें...",
    "YouTube पर जारी रखें",
  ],
  hu: [
    "Írj a folytatáshoz",
    "Írd be pontosan az alábbi mondatot.",
    "Írd be a fenti mondatot...",
    "Tovább a YouTube-ra",
  ],
  id: [
    "Ketik untuk melanjutkan",
    "Ketik frasa di bawah ini persis.",
    "Ketik frasa di atas...",
    "Lanjutkan ke YouTube",
  ],
  it: [
    "Digita per continuare",
    "Digita esattamente la frase qui sotto.",
    "Digita la frase sopra...",
    "Continua su YouTube",
  ],
  ja: [
    "入力して続行",
    "下のフレーズを正確に入力してください。",
    "上のフレーズを入力...",
    "YouTube に進む",
  ],
  ko: [
    "입력하여 계속하기",
    "아래 문구를 정확히 입력하세요.",
    "위 문구를 입력하세요...",
    "YouTube로 계속하기",
  ],
  ms: [
    "Taip untuk meneruskan",
    "Taip frasa di bawah dengan tepat.",
    "Taip frasa di atas...",
    "Teruskan ke YouTube",
  ],
  nb: [
    "Skriv for å fortsette",
    "Skriv setningen nedenfor nøyaktig.",
    "Skriv setningen ovenfor...",
    "Fortsett til YouTube",
  ],
  pl: [
    "Wpisz, aby kontynuować",
    "Wpisz dokładnie poniższą frazę.",
    "Wpisz frazę powyżej...",
    "Przejdź do YouTube",
  ],
  pt: [
    "Digite para continuar",
    "Digite exatamente a frase abaixo.",
    "Digite a frase acima...",
    "Continuar para o YouTube",
  ],
  ro: [
    "Tastează pentru a continua",
    "Tastează exact fraza de mai jos.",
    "Tastează fraza de mai sus...",
    "Continuă pe YouTube",
  ],
  ru: [
    "Введите фразу, чтобы продолжить",
    "Введите фразу ниже в точности.",
    "Введите фразу выше...",
    "Перейти на YouTube",
  ],
  sk: [
    "Pokračujte zadaním frázy",
    "Napíšte presne frázu nižšie.",
    "Napíšte frázu vyššie...",
    "Pokračovať na YouTube",
  ],
  es: [
    "Escribe para continuar",
    "Escribe exactamente la frase de abajo.",
    "Escribe la frase de arriba...",
    "Continuar a YouTube",
  ],
  sv: [
    "Skriv för att fortsätta",
    "Skriv meningen nedan exakt.",
    "Skriv meningen ovan...",
    "Fortsätt till YouTube",
  ],
  th: [
    "พิมพ์เพื่อดำเนินการต่อ",
    "พิมพ์วลีด้านล่างให้ตรงทุกตัวอักษร",
    "พิมพ์วลีด้านบน...",
    "ดำเนินการต่อไปยัง YouTube",
  ],
  tr: [
    "Devam etmek için yazın",
    "Aşağıdaki ifadeyi aynen yazın.",
    "Yukarıdaki ifadeyi yazın...",
    "YouTube'a devam et",
  ],
  uk: [
    "Введіть фразу, щоб продовжити",
    "Введіть фразу нижче точно.",
    "Введіть фразу вище...",
    "Перейти до YouTube",
  ],
  vi: [
    "Nhập để tiếp tục",
    "Nhập chính xác cụm từ bên dưới.",
    "Nhập cụm từ bên trên...",
    "Tiếp tục đến YouTube",
  ],
};
export function getPhraseInterventionCopy(locale) {
  const [title, label, placeholder, proceed] =
    copy[normalizeSupportedLocale(locale)] ?? copy.en;
  return { title, label, placeholder, proceed };
}
