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
} from "../constants/locales.js";

export const extensionActionCopyKeys = Object.freeze([
  "navigationRuleSaved",
  "addSchedule",
  "removeSchedule",
  "plusUnavailable",
]);

const translatedValues = Object.freeze({
  ar: [
    "يُطبَّق في المرة التالية التي تُفتح فيها هذه الصفحة.",
    "إضافة جدول",
    "إزالة الجدول",
    "تعذر فتح UnTrap Pro. تحقق من اتصالك وحاول مرة أخرى.",
  ],
  ca: [
    "S’aplica la pròxima vegada que s’obri aquesta pàgina.",
    "Afegeix una programació",
    "Elimina la programació",
    "No s’ha pogut obrir UnTrap Pro. Comprova la connexió i torna-ho a provar.",
  ],
  "zh-CN": [
    "下次打开此页面时生效。",
    "添加计划",
    "移除计划",
    "无法打开 UnTrap Pro。请检查网络连接后重试。",
  ],
  "zh-TW": [
    "下次開啟此頁面時生效。",
    "新增排程",
    "移除排程",
    "無法開啟 UnTrap Pro。請檢查網路連線後再試一次。",
  ],
  hr: [
    "Primjenjuje se sljedeći put kada se ova stranica otvori.",
    "Dodaj raspored",
    "Ukloni raspored",
    "Nije moguće otvoriti UnTrap Pro. Provjerite vezu i pokušajte ponovno.",
  ],
  cs: [
    "Použije se při příštím otevření této stránky.",
    "Přidat plán",
    "Odebrat plán",
    "UnTrap Pro nelze otevřít. Zkontrolujte připojení a zkuste to znovu.",
  ],
  da: [
    "Gælder næste gang denne side åbnes.",
    "Tilføj tidsplan",
    "Fjern tidsplan",
    "UnTrap Pro kunne ikke åbnes. Kontrollér forbindelsen, og prøv igen.",
  ],
  nl: [
    "Wordt toegepast wanneer deze pagina opnieuw wordt geopend.",
    "Schema toevoegen",
    "Schema verwijderen",
    "UnTrap Pro kan niet worden geopend. Controleer je verbinding en probeer het opnieuw.",
  ],
  en: [
    "Applies the next time this page opens.",
    "Add schedule",
    "Remove schedule",
    "Unable to open UnTrap Pro. Check your connection and try again.",
  ],
  fi: [
    "Tulee voimaan, kun tämä sivu avataan seuraavan kerran.",
    "Lisää aikataulu",
    "Poista aikataulu",
    "UnTrap Prota ei voitu avata. Tarkista yhteys ja yritä uudelleen.",
  ],
  fr: [
    "S’applique à la prochaine ouverture de cette page.",
    "Ajouter une programmation",
    "Supprimer la programmation",
    "Impossible d’ouvrir UnTrap Pro. Vérifiez votre connexion et réessayez.",
  ],
  de: [
    "Gilt beim nächsten Öffnen dieser Seite.",
    "Zeitplan hinzufügen",
    "Zeitplan entfernen",
    "UnTrap Pro konnte nicht geöffnet werden. Prüfen Sie Ihre Verbindung und versuchen Sie es erneut.",
  ],
  el: [
    "Εφαρμόζεται την επόμενη φορά που ανοίγει αυτή η σελίδα.",
    "Προσθήκη προγράμματος",
    "Κατάργηση προγράμματος",
    "Δεν ήταν δυνατό το άνοιγμα του UnTrap Pro. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.",
  ],
  he: [
    "יחול בפעם הבאה שדף זה ייפתח.",
    "הוספת לוח זמנים",
    "הסרת לוח הזמנים",
    "לא ניתן לפתוח את UnTrap Pro. בדקו את החיבור ונסו שוב.",
  ],
  hi: [
    "अगली बार यह पेज खुलने पर लागू होगा।",
    "शेड्यूल जोड़ें",
    "शेड्यूल हटाएँ",
    "UnTrap Pro नहीं खुल सका। अपना कनेक्शन जाँचें और फिर कोशिश करें।",
  ],
  hu: [
    "Az oldal következő megnyitásakor lép életbe.",
    "Ütemezés hozzáadása",
    "Ütemezés eltávolítása",
    "Az UnTrap Pro nem nyitható meg. Ellenőrizd a kapcsolatot, majd próbáld újra.",
  ],
  id: [
    "Berlaku saat halaman ini dibuka berikutnya.",
    "Tambahkan jadwal",
    "Hapus jadwal",
    "UnTrap Pro tidak dapat dibuka. Periksa koneksi Anda lalu coba lagi.",
  ],
  it: [
    "Si applica alla prossima apertura di questa pagina.",
    "Aggiungi programmazione",
    "Rimuovi programmazione",
    "Impossibile aprire UnTrap Pro. Controlla la connessione e riprova.",
  ],
  ja: [
    "次にこのページを開いたときに適用されます。",
    "スケジュールを追加",
    "スケジュールを削除",
    "UnTrap Pro を開けませんでした。接続を確認して、もう一度お試しください。",
  ],
  ko: [
    "다음에 이 페이지를 열 때 적용됩니다.",
    "일정 추가",
    "일정 삭제",
    "UnTrap Pro를 열 수 없습니다. 연결을 확인하고 다시 시도하세요.",
  ],
  ms: [
    "Berkuat kuasa apabila halaman ini dibuka seterusnya.",
    "Tambah jadual",
    "Alih keluar jadual",
    "UnTrap Pro tidak dapat dibuka. Semak sambungan anda dan cuba lagi.",
  ],
  nb: [
    "Gjelder neste gang denne siden åpnes.",
    "Legg til tidsplan",
    "Fjern tidsplan",
    "UnTrap Pro kunne ikke åpnes. Kontroller tilkoblingen og prøv igjen.",
  ],
  pl: [
    "Zadziała przy następnym otwarciu tej strony.",
    "Dodaj harmonogram",
    "Usuń harmonogram",
    "Nie można otworzyć UnTrap Pro. Sprawdź połączenie i spróbuj ponownie.",
  ],
  pt: [
    "Aplica-se na próxima vez que esta página abrir.",
    "Adicionar programação",
    "Remover programação",
    "Não foi possível abrir o UnTrap Pro. Verifique a ligação e tente novamente.",
  ],
  ro: [
    "Se aplică la următoarea deschidere a acestei pagini.",
    "Adaugă programare",
    "Elimină programarea",
    "UnTrap Pro nu poate fi deschis. Verifică conexiunea și încearcă din nou.",
  ],
  ru: [
    "Применится при следующем открытии этой страницы.",
    "Добавить расписание",
    "Удалить расписание",
    "Не удалось открыть UnTrap Pro. Проверьте подключение и попробуйте ещё раз.",
  ],
  sk: [
    "Použije sa pri ďalšom otvorení tejto stránky.",
    "Pridať plán",
    "Odstrániť plán",
    "UnTrap Pro sa nedá otvoriť. Skontrolujte pripojenie a skúste to znova.",
  ],
  es: [
    "Se aplica la próxima vez que se abra esta página.",
    "Añadir programación",
    "Eliminar programación",
    "No se pudo abrir UnTrap Pro. Comprueba la conexión e inténtalo de nuevo.",
  ],
  sv: [
    "Gäller nästa gång den här sidan öppnas.",
    "Lägg till schema",
    "Ta bort schema",
    "Det gick inte att öppna UnTrap Pro. Kontrollera anslutningen och försök igen.",
  ],
  th: [
    "มีผลเมื่อเปิดหน้านี้ครั้งถัดไป",
    "เพิ่มกำหนดการ",
    "นำกำหนดการออก",
    "ไม่สามารถเปิด UnTrap Pro ได้ โปรดตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง",
  ],
  tr: [
    "Bu sayfa bir sonraki açılışında uygulanır.",
    "Program ekle",
    "Programı kaldır",
    "UnTrap Pro açılamadı. Bağlantınızı kontrol edip tekrar deneyin.",
  ],
  uk: [
    "Застосується під час наступного відкриття цієї сторінки.",
    "Додати розклад",
    "Видалити розклад",
    "Не вдалося відкрити UnTrap Pro. Перевірте підключення та спробуйте ще раз.",
  ],
  vi: [
    "Áp dụng vào lần mở trang này tiếp theo.",
    "Thêm lịch",
    "Xóa lịch",
    "Không thể mở UnTrap Pro. Hãy kiểm tra kết nối rồi thử lại.",
  ],
});

for (const locale of locales) {
  if (translatedValues[locale]?.length !== extensionActionCopyKeys.length) {
    throw new RangeError(`Incomplete extension action copy catalog: ${locale}`);
  }
}

export function getExtensionActionCopy(locale) {
  const normalized = normalizeSupportedLocale(locale);
  if (!normalized) {
    throw new RangeError(`Unsupported extension action locale: ${locale}`);
  }

  return Object.freeze(Object.fromEntries(extensionActionCopyKeys.map(
    (key, index) => [key, translatedValues[normalized][index]],
  )));
}
