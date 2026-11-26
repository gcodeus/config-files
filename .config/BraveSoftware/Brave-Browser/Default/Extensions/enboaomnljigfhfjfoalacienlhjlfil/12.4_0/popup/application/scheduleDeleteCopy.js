/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { locales, normalizeSupportedLocale } from "../constants/locales.js";
import { getEnvironmentOptimizationCopy } from "../screens/environmentOptimization/environmentOptimizationCopy.js";
import { getSettingsProtectionConfirmationCopy } from "../services/settingsProtectionConfirmationCopy.js";
import { getExtensionActionCopy } from "./extensionActionCopy.js";

const translations = {
  "en": [
    "Delete this time range?",
    "This action cannot be undone."
  ],
  "ru": [
    "Удалить этот временной диапазон?",
    "Это действие нельзя отменить."
  ],
  "uk": [
    "Видалити цей часовий діапазон?",
    "Цю дію неможливо скасувати."
  ],
  "ar": [
    "هل تريد حذف هذه الفترة الزمنية؟",
    "لا يمكن التراجع عن هذا الإجراء."
  ],
  "ca": [
    "Vols suprimir aquesta franja horària?",
    "Aquesta acció no es pot desfer."
  ],
  "zh-CN": [
    "删除此时间段？",
    "此操作无法撤销。"
  ],
  "zh-TW": [
    "刪除此時段？",
    "此操作無法復原。"
  ],
  "hr": [
    "Izbrisati ovaj vremenski raspon?",
    "Ova se radnja ne može poništiti."
  ],
  "cs": [
    "Smazat tento časový interval?",
    "Tuto akci nelze vrátit zpět."
  ],
  "da": [
    "Slet dette tidsinterval?",
    "Denne handling kan ikke fortrydes."
  ],
  "nl": [
    "Dit tijdsbereik verwijderen?",
    "Deze actie kan niet ongedaan worden gemaakt."
  ],
  "fi": [
    "Poistetaanko tämä aikaväli?",
    "Tätä toimintoa ei voi kumota."
  ],
  "fr": [
    "Supprimer cette plage horaire ?",
    "Cette action est irréversible."
  ],
  "de": [
    "Diesen Zeitraum löschen?",
    "Diese Aktion kann nicht rückgängig gemacht werden."
  ],
  "el": [
    "Διαγραφή αυτού του χρονικού διαστήματος;",
    "Αυτή η ενέργεια δεν μπορεί να αναιρεθεί."
  ],
  "he": [
    "למחוק את טווח הזמן הזה?",
    "לא ניתן לבטל פעולה זו."
  ],
  "hi": [
    "यह समयावधि मिटाएँ?",
    "इस कार्रवाई को पूर्ववत नहीं किया जा सकता।"
  ],
  "hu": [
    "Törli ezt az időszakot?",
    "Ez a művelet nem vonható vissza."
  ],
  "id": [
    "Hapus rentang waktu ini?",
    "Tindakan ini tidak dapat dibatalkan."
  ],
  "it": [
    "Eliminare questo intervallo di tempo?",
    "Questa azione non può essere annullata."
  ],
  "ja": [
    "この時間帯を削除しますか？",
    "この操作は取り消せません。"
  ],
  "ko": [
    "이 시간대를 삭제할까요?",
    "이 작업은 되돌릴 수 없습니다."
  ],
  "ms": [
    "Padam julat masa ini?",
    "Tindakan ini tidak boleh dibuat asal."
  ],
  "nb": [
    "Slette dette tidsintervallet?",
    "Denne handlingen kan ikke angres."
  ],
  "pl": [
    "Usunąć ten przedział czasu?",
    "Tej czynności nie można cofnąć."
  ],
  "pt": [
    "Eliminar este intervalo de tempo?",
    "Esta ação não pode ser desfeita."
  ],
  "ro": [
    "Ștergi acest interval de timp?",
    "Această acțiune nu poate fi anulată."
  ],
  "sk": [
    "Odstrániť tento časový interval?",
    "Túto akciu nemožno vrátiť späť."
  ],
  "es": [
    "¿Eliminar este intervalo de tiempo?",
    "Esta acción no se puede deshacer."
  ],
  "sv": [
    "Ta bort det här tidsintervallet?",
    "Den här åtgärden kan inte ångras."
  ],
  "th": [
    "ลบช่วงเวลานี้หรือไม่",
    "การดำเนินการนี้ไม่สามารถเลิกทำได้"
  ],
  "tr": [
    "Bu zaman aralığı silinsin mi?",
    "Bu işlem geri alınamaz."
  ],
  "vi": [
    "Xóa khoảng thời gian này?",
    "Không thể hoàn tác hành động này."
  ]
};

const scheduleTranslations = {
  "en": [
    "Delete this schedule?",
    "This schedule and its configured time ranges will be removed."
  ],
  "ru": [
    "Удалить это расписание?",
    "Расписание и настроенные в нём временные диапазоны будут удалены."
  ],
  "uk": [
    "Видалити цей розклад?",
    "Розклад і налаштовані в ньому часові діапазони буде видалено."
  ],
  "ar": [
    "هل تريد حذف هذا الجدول؟",
    "سيتم حذف هذا الجدول والفترات الزمنية المحددة فيه."
  ],
  "ca": [
    "Vols suprimir aquesta programació?",
    "Se suprimiran aquesta programació i les franges horàries configurades."
  ],
  "zh-CN": [
    "删除此计划？",
    "此计划及其配置的时间段将被删除。"
  ],
  "zh-TW": [
    "刪除此排程？",
    "此排程及其設定的時段將被刪除。"
  ],
  "hr": [
    "Izbrisati ovaj raspored?",
    "Ovaj raspored i njegovi postavljeni vremenski rasponi bit će izbrisani."
  ],
  "cs": [
    "Smazat tento plán?",
    "Tento plán a jeho nastavené časové intervaly budou odstraněny."
  ],
  "da": [
    "Slet denne tidsplan?",
    "Denne tidsplan og dens indstillede tidsintervaller bliver slettet."
  ],
  "nl": [
    "Dit schema verwijderen?",
    "Dit schema en de ingestelde tijdsbereiken worden verwijderd."
  ],
  "fi": [
    "Poistetaanko tämä aikataulu?",
    "Tämä aikataulu ja siihen määritetyt aikavälit poistetaan."
  ],
  "fr": [
    "Supprimer cette programmation ?",
    "Cette programmation et ses plages horaires configurées seront supprimées."
  ],
  "de": [
    "Diesen Zeitplan löschen?",
    "Dieser Zeitplan und seine konfigurierten Zeiträume werden entfernt."
  ],
  "el": [
    "Διαγραφή αυτού του προγράμματος;",
    "Αυτό το πρόγραμμα και τα καθορισμένα χρονικά διαστήματά του θα διαγραφούν."
  ],
  "he": [
    "למחוק את לוח הזמנים הזה?",
    "לוח הזמנים וטווחי הזמן שהוגדרו בו יימחקו."
  ],
  "hi": [
    "यह शेड्यूल मिटाएँ?",
    "यह शेड्यूल और इसकी निर्धारित समयावधियाँ हटा दी जाएँगी।"
  ],
  "hu": [
    "Törli ezt az ütemezést?",
    "Ez az ütemezés és a beállított időszakai törlődnek."
  ],
  "id": [
    "Hapus jadwal ini?",
    "Jadwal ini dan rentang waktu yang dikonfigurasi akan dihapus."
  ],
  "it": [
    "Eliminare questa pianificazione?",
    "Questa pianificazione e i relativi intervalli di tempo configurati verranno rimossi."
  ],
  "ja": [
    "このスケジュールを削除しますか？",
    "このスケジュールと設定された時間帯が削除されます。"
  ],
  "ko": [
    "이 일정을 삭제할까요?",
    "이 일정과 설정된 시간대가 삭제됩니다."
  ],
  "ms": [
    "Padam jadual ini?",
    "Jadual ini dan julat masa yang dikonfigurasi akan dipadam."
  ],
  "nb": [
    "Slette denne tidsplanen?",
    "Denne tidsplanen og de konfigurerte tidsintervallene blir fjernet."
  ],
  "pl": [
    "Usunąć ten harmonogram?",
    "Ten harmonogram i jego skonfigurowane przedziały czasu zostaną usunięte."
  ],
  "pt": [
    "Eliminar este agendamento?",
    "Este agendamento e os intervalos de tempo configurados serão removidos."
  ],
  "ro": [
    "Ștergi acest program?",
    "Acest program și intervalele de timp configurate vor fi șterse."
  ],
  "sk": [
    "Odstrániť tento plán?",
    "Tento plán a jeho nastavené časové intervaly budú odstránené."
  ],
  "es": [
    "¿Eliminar esta programación?",
    "Se eliminarán esta programación y sus intervalos de tiempo configurados."
  ],
  "sv": [
    "Ta bort det här schemat?",
    "Det här schemat och dess inställda tidsintervall tas bort."
  ],
  "th": [
    "ลบกำหนดการนี้หรือไม่",
    "กำหนดการนี้และช่วงเวลาที่ตั้งค่าไว้จะถูกลบ"
  ],
  "tr": [
    "Bu program silinsin mi?",
    "Bu program ve yapılandırılmış zaman aralıkları kaldırılacak."
  ],
  "vi": [
    "Xóa lịch này?",
    "Lịch này và các khoảng thời gian đã cấu hình sẽ bị xóa."
  ]
};

export function getScheduleDeleteCopy(locale, action = "remove-range") {
  const language = normalizeSupportedLocale(locale);
  if (!language || !translations[language]) throw new RangeError(`Unsupported schedule locale: ${locale}`);
  const [title, description] = action === "remove-group" ? scheduleTranslations[language] : translations[language];
  return {
    title,
    label: language === "en" ? "Delete Schedule" : getExtensionActionCopy(language).removeSchedule,
    description,
    cancel: getSettingsProtectionConfirmationCopy(language).cancel,
    delete: getEnvironmentOptimizationCopy(language).delete,
  };
}

for (const locale of locales) {
  if (translations[locale]?.length !== 2 || scheduleTranslations[locale]?.length !== 2) throw new Error(`Missing schedule deletion copy: ${locale}`);
}
