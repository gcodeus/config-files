/** UnTrap for YouTube — Copyright © 2026 Yevhen Tretiakov. All rights reserved. */
import { locales, normalizeSupportedLocale } from "../constants/locales.js";

export const runtimeDeliveryCopyKeys = Object.freeze([
  "changed", "choose", "use", "error",
]);
const values = {
  en: ["The page changed or closed. Choose a page again.", "Choose YouTube page", "Use this page", "Could not confirm settings on this page."],
  ru: ["Страница изменилась или закрыта. Выберите страницу снова.", "Выбрать страницу YouTube", "Использовать эту страницу", "Не удалось подтвердить настройки на этой странице."],
  uk: ["Сторінка змінилася або закрита. Виберіть сторінку знову.", "Вибрати сторінку YouTube", "Використати цю сторінку", "Не вдалося підтвердити налаштування на цій сторінці."],
  ar: ["تغيّرت الصفحة أو أُغلقت. اختر صفحة من جديد.", "اختيار صفحة YouTube", "استخدام هذه الصفحة", "تعذر تأكيد الإعدادات على هذه الصفحة."],
  ca: ["La pàgina ha canviat o s’ha tancat. Torna a triar una pàgina.", "Tria una pàgina de YouTube", "Utilitza aquesta pàgina", "No s’ha pogut confirmar la configuració en aquesta pàgina."],
  "zh-CN": ["页面已更改或关闭。请重新选择页面。", "选择 YouTube 页面", "使用此页面", "无法确认此页面上的设置。"],
  "zh-TW": ["頁面已變更或關閉。請重新選擇頁面。", "選擇 YouTube 頁面", "使用此頁面", "無法確認此頁面上的設定。"],
  hr: ["Stranica se promijenila ili zatvorila. Ponovno odaberite stranicu.", "Odaberi stranicu YouTubea", "Upotrijebi ovu stranicu", "Nije moguće potvrditi postavke na ovoj stranici."],
  cs: ["Stránka se změnila nebo zavřela. Vyberte stránku znovu.", "Vybrat stránku YouTube", "Použít tuto stránku", "Nastavení na této stránce se nepodařilo potvrdit."],
  da: ["Siden blev ændret eller lukket. Vælg en side igen.", "Vælg YouTube-side", "Brug denne side", "Kunne ikke bekræfte indstillingerne på denne side."],
  nl: ["De pagina is gewijzigd of gesloten. Kies opnieuw een pagina.", "YouTube-pagina kiezen", "Deze pagina gebruiken", "De instellingen op deze pagina konden niet worden bevestigd."],
  fi: ["Sivu muuttui tai suljettiin. Valitse sivu uudelleen.", "Valitse YouTube-sivu", "Käytä tätä sivua", "Asetuksia ei voitu vahvistaa tällä sivulla."],
  fr: ["La page a changé ou a été fermée. Choisissez à nouveau une page.", "Choisir une page YouTube", "Utiliser cette page", "Impossible de confirmer les paramètres sur cette page."],
  de: ["Die Seite wurde geändert oder geschlossen. Wähle erneut eine Seite.", "YouTube-Seite auswählen", "Diese Seite verwenden", "Die Einstellungen auf dieser Seite konnten nicht bestätigt werden."],
  el: ["Η σελίδα άλλαξε ή έκλεισε. Επιλέξτε ξανά σελίδα.", "Επιλογή σελίδας YouTube", "Χρήση αυτής της σελίδας", "Δεν ήταν δυνατή η επιβεβαίωση των ρυθμίσεων σε αυτήν τη σελίδα."],
  he: ["הדף השתנה או נסגר. בחר דף מחדש.", "בחירת דף YouTube", "שימוש בדף הזה", "לא ניתן לאשר את ההגדרות בדף הזה."],
  hi: ["पेज बदल गया या बंद हो गया। फिर से पेज चुनें।", "YouTube पेज चुनें", "यह पेज इस्तेमाल करें", "इस पेज पर सेटिंग की पुष्टि नहीं हो सकी।"],
  hu: ["Az oldal megváltozott vagy bezárult. Válassz újra oldalt.", "YouTube-oldal kiválasztása", "Ezen oldal használata", "Nem sikerült megerősíteni a beállításokat ezen az oldalon."],
  id: ["Halaman berubah atau ditutup. Pilih halaman lagi.", "Pilih halaman YouTube", "Gunakan halaman ini", "Tidak dapat mengonfirmasi pengaturan di halaman ini."],
  it: ["La pagina è cambiata o è stata chiusa. Scegli di nuovo una pagina.", "Scegli pagina YouTube", "Usa questa pagina", "Impossibile confermare le impostazioni su questa pagina."],
  ja: ["ページが変更されたか閉じられました。ページを選び直してください。", "YouTube ページを選択", "このページを使用", "このページの設定を確認できませんでした。"],
  ko: ["페이지가 변경되거나 닫혔습니다. 페이지를 다시 선택하세요.", "YouTube 페이지 선택", "이 페이지 사용", "이 페이지의 설정을 확인하지 못했습니다."],
  ms: ["Halaman berubah atau ditutup. Pilih halaman semula.", "Pilih halaman YouTube", "Gunakan halaman ini", "Tidak dapat mengesahkan tetapan pada halaman ini."],
  nb: ["Siden ble endret eller lukket. Velg en side på nytt.", "Velg YouTube-side", "Bruk denne siden", "Kunne ikke bekrefte innstillingene på denne siden."],
  pl: ["Strona zmieniła się lub została zamknięta. Wybierz stronę ponownie.", "Wybierz stronę YouTube", "Użyj tej strony", "Nie udało się potwierdzić ustawień na tej stronie."],
  pt: ["A página mudou ou foi fechada. Escolha uma página novamente.", "Escolher página do YouTube", "Usar esta página", "Não foi possível confirmar as definições nesta página."],
  ro: ["Pagina s-a schimbat sau s-a închis. Alege din nou o pagină.", "Alege pagina YouTube", "Folosește această pagină", "Nu s-au putut confirma setările pe această pagină."],
  sk: ["Stránka sa zmenila alebo zavrela. Vyberte stránku znova.", "Vybrať stránku YouTube", "Použiť túto stránku", "Nastavenia na tejto stránke sa nepodarilo potvrdiť."],
  es: ["La página cambió o se cerró. Vuelve a elegir una página.", "Elegir página de YouTube", "Usar esta página", "No se pudieron confirmar los ajustes en esta página."],
  sv: ["Sidan ändrades eller stängdes. Välj en sida igen.", "Välj YouTube-sida", "Använd den här sidan", "Kunde inte bekräfta inställningarna på den här sidan."],
  th: ["หน้ามีการเปลี่ยนแปลงหรือถูกปิด เลือกหน้าอีกครั้ง", "เลือกหน้า YouTube", "ใช้หน้านี้", "ไม่สามารถยืนยันการตั้งค่าบนหน้านี้ได้"],
  tr: ["Sayfa değişti veya kapatıldı. Yeniden bir sayfa seçin.", "YouTube sayfası seç", "Bu sayfayı kullan", "Bu sayfadaki ayarlar doğrulanamadı."],
  vi: ["Trang đã thay đổi hoặc đóng. Hãy chọn lại trang.", "Chọn trang YouTube", "Dùng trang này", "Không thể xác nhận cài đặt trên trang này."],
};
for (const locale of locales) {
  if (values[locale]?.length !== runtimeDeliveryCopyKeys.length || values[locale].some(value => !value)) {
    throw new Error(`Incomplete runtime delivery copy: ${locale}`);
  }
}
export function getRuntimeDeliveryCopy(locale) {
  return Object.fromEntries(runtimeDeliveryCopyKeys.map((key, index) => [key,
    values[normalizeSupportedLocale(locale) ?? "en"][index]]));
}
