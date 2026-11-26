/** Localized confirmation shared by feature action areas. */
import { normalizeSupportedLocale } from "../constants/locales.js";
import { getSettingsProtectionConfirmationCopy } from "../services/settingsProtectionConfirmationCopy.js";

const copy = {
  "en": [
    "Deactivate “{feature}”?",
    "This feature will be turned off. Unsaved changes will not be saved."
  ],
  "ru": [
    "Отключить «{feature}»?",
    "Функция будет отключена. Несохранённые изменения не будут сохранены."
  ],
  "uk": [
    "Вимкнути «{feature}»?",
    "Функцію буде вимкнено. Незбережені зміни не буде збережено."
  ],
  "ar": [
    "هل تريد إلغاء تفعيل «{feature}»؟",
    "سيتم إيقاف هذه الميزة. لن تُحفظ التغييرات غير المحفوظة."
  ],
  "ca": [
    "Vols desactivar «{feature}»?",
    "Aquesta funció es desactivarà. Els canvis no desats no es desaran."
  ],
  "zh-CN": [
    "停用“{feature}”？",
    "此功能将被关闭。未保存的更改不会保存。"
  ],
  "zh-TW": [
    "停用「{feature}」？",
    "此功能將被關閉。未儲存的變更不會儲存。"
  ],
  "hr": [
    "Deaktivirati „{feature}”?",
    "Ova će značajka biti isključena. Nespremljene promjene neće se spremiti."
  ],
  "cs": [
    "Deaktivovat „{feature}“?",
    "Tato funkce bude vypnuta. Neuložené změny se neuloží."
  ],
  "da": [
    "Deaktiver “{feature}”?",
    "Denne funktion bliver slået fra. Ikke-gemte ændringer bliver ikke gemt."
  ],
  "nl": [
    "‘{feature}’ deactiveren?",
    "Deze functie wordt uitgeschakeld. Niet-opgeslagen wijzigingen worden niet opgeslagen."
  ],
  "fi": [
    "Poistetaanko ”{feature}” käytöstä?",
    "Tämä toiminto poistetaan käytöstä. Tallentamattomia muutoksia ei tallenneta."
  ],
  "fr": [
    "Désactiver « {feature} » ?",
    "Cette fonctionnalité sera désactivée. Les modifications non enregistrées ne seront pas sauvegardées."
  ],
  "de": [
    "„{feature}“ deaktivieren?",
    "Diese Funktion wird ausgeschaltet. Ungespeicherte Änderungen werden nicht gespeichert."
  ],
  "el": [
    "Απενεργοποίηση του «{feature}»;",
    "Αυτή η λειτουργία θα απενεργοποιηθεί. Οι μη αποθηκευμένες αλλαγές δεν θα αποθηκευτούν."
  ],
  "he": [
    "להשבית את „{feature}“?",
    "תכונה זו תושבת. שינויים שלא נשמרו לא יישמרו."
  ],
  "hi": [
    "“{feature}” निष्क्रिय करें?",
    "यह सुविधा बंद हो जाएगी। सहेजे नहीं गए बदलाव सहेजे नहीं जाएँगे।"
  ],
  "hu": [
    "Kikapcsolod ezt: „{feature}”?",
    "Ez a funkció kikapcsol. A nem mentett módosítások nem lesznek elmentve."
  ],
  "id": [
    "Nonaktifkan “{feature}”?",
    "Fitur ini akan dimatikan. Perubahan yang belum disimpan tidak akan disimpan."
  ],
  "it": [
    "Disattivare “{feature}”?",
    "Questa funzione verrà disattivata. Le modifiche non salvate non verranno memorizzate."
  ],
  "ja": [
    "「{feature}」を無効にしますか？",
    "この機能はオフになります。未保存の変更は保存されません。"
  ],
  "ko": [
    "“{feature}”을(를) 비활성화할까요?",
    "이 기능이 꺼집니다. 저장하지 않은 변경 사항은 저장되지 않습니다."
  ],
  "ms": [
    "Nyahaktifkan “{feature}”?",
    "Ciri ini akan dimatikan. Perubahan yang belum disimpan tidak akan disimpan."
  ],
  "nb": [
    "Deaktivere «{feature}»?",
    "Denne funksjonen blir slått av. Ulagrede endringer blir ikke lagret."
  ],
  "pl": [
    "Dezaktywować „{feature}”?",
    "Ta funkcja zostanie wyłączona. Niezapisane zmiany nie zostaną zachowane."
  ],
  "pt": [
    "Desativar «{feature}»?",
    "Esta funcionalidade será desativada. As alterações não guardadas não serão gravadas."
  ],
  "ro": [
    "Dezactivezi „{feature}”?",
    "Această funcție va fi dezactivată. Modificările nesalvate nu vor fi salvate."
  ],
  "sk": [
    "Deaktivovať „{feature}“?",
    "Táto funkcia sa vypne. Neuložené zmeny sa neuložia."
  ],
  "es": [
    "¿Desactivar «{feature}»?",
    "Esta función se desactivará. Los cambios sin guardar no se guardarán."
  ],
  "sv": [
    "Inaktivera ”{feature}”?",
    "Den här funktionen stängs av. Osparade ändringar sparas inte."
  ],
  "th": [
    "ปิดใช้งาน “{feature}” หรือไม่",
    "ฟีเจอร์นี้จะถูกปิด การเปลี่ยนแปลงที่ยังไม่ได้บันทึกจะไม่ถูกบันทึก"
  ],
  "tr": [
    "“{feature}” devre dışı bırakılsın mı?",
    "Bu özellik kapatılacak. Kaydedilmemiş değişiklikler kaydedilmeyecek."
  ],
  "vi": [
    "Tắt “{feature}”?",
    "Tính năng này sẽ bị tắt. Những thay đổi chưa lưu sẽ không được lưu."
  ]
};

export function getFeatureDeactivationCopy(locale, feature) {
  const normalized = normalizeSupportedLocale(locale);
  if (!copy[normalized]) throw new RangeError(`Unsupported feature deactivation locale: ${locale}`);
  const [title, description] = copy[normalized];
  return {
    title: title.replace("{feature}", () => feature), description,
    cancelLabel: getSettingsProtectionConfirmationCopy(normalized).cancel,
  };
}
