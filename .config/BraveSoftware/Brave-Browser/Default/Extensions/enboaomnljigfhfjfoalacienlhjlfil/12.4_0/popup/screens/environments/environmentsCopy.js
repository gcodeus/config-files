/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { locales, normalizeSupportedLocale } from "../../constants/locales.js";
import { getEnvironmentOptimizationCopy } from "../environmentOptimization/environmentOptimizationCopy.js";
import { getSettingsProtectionConfirmationCopy } from "../../services/settingsProtectionConfirmationCopy.js";
import {
  getLocalizedTextForLocale,
  getNamesObjectFromScreenTraslation,
} from "../../scripts/screenTranslation.js";

export const environmentsCopyKeys = Object.freeze([
  "newPreset", "editPreset", "managePresets", "name", "nameExample",
  "startFrom", "empty", "createPreset", "createError", "saveChanges",
  "deletePreset", "deleteQuestion", "deleteDescription", "updateError",
  "deleteError", "activeOptionOne", "activeOptionsMany", "plusError",
]);

const translatedValues = Object.freeze({
  ar: ["إعداد مسبق جديد", "تعديل الإعداد المسبق", "إدارة الإعدادات المسبقة", "الاسم", "دراسة", "البدء من", "فارغ", "إنشاء إعداد مسبق", "تعذر إنشاء إعداد UnTrap المسبق.", "حفظ التغييرات", "حذف الإعداد المسبق", "حذف الإعداد المسبق؟", "ستتم إزالة «{name}» وإعداداته المحفوظة.", "تعذر تحديث إعداد UnTrap المسبق.", "تعذر حذف إعداد UnTrap المسبق.", "خيار نشط واحد", "{count} خيارات نشطة", "تعذر التحقق من وصول UnTrap Pro إلى الإعدادات المسبقة."],
  ca: ["Preajust nou", "Edita el preajust", "Gestiona els preajustos", "Nom", "Estudi", "Comença des de", "Buit", "Crea un preajust", "No s’ha pogut crear el preajust d’UnTrap.", "Desa els canvis", "Suprimeix el preajust", "Vols suprimir el preajust?", "S’eliminaran «{name}» i la seva configuració desada.", "No s’ha pogut actualitzar el preajust d’UnTrap.", "No s’ha pogut suprimir el preajust d’UnTrap.", "1 opció activa", "{count} opcions actives", "No s’ha pogut comprovar l’accés d’UnTrap Pro als preajustos."],
  "zh-CN": ["新建预设", "编辑预设", "管理预设", "名称", "学习", "起始配置", "空白", "创建预设", "无法创建 UnTrap 预设。", "保存更改", "删除预设", "删除预设？", "“{name}”及其保存的设置将被移除。", "无法更新 UnTrap 预设。", "无法删除 UnTrap 预设。", "1 个启用的选项", "{count} 个启用的选项", "无法检查 UnTrap Pro 预设权限。"],
  "zh-TW": ["新增預設", "編輯預設", "管理預設", "名稱", "學習", "開始來源", "空白", "建立預設", "無法建立 UnTrap 預設。", "儲存變更", "刪除預設", "刪除預設？", "「{name}」及其已儲存的設定將被移除。", "無法更新 UnTrap 預設。", "無法刪除 UnTrap 預設。", "1 個啟用的選項", "{count} 個啟用的選項", "無法檢查 UnTrap Pro 預設權限。"],
  hr: ["Nova postavka", "Uredi postavku", "Upravljanje postavkama", "Naziv", "Učenje", "Započni od", "Prazno", "Izradi postavku", "Nije moguće izraditi UnTrap postavku.", "Spremi promjene", "Izbriši postavku", "Izbrisati postavku?", "„{name}” i spremljene postavke bit će uklonjeni.", "Nije moguće ažurirati UnTrap postavku.", "Nije moguće izbrisati UnTrap postavku.", "1 aktivna opcija", "{count} aktivnih opcija", "Nije moguće provjeriti pristup UnTrap Pro postavkama."],
  cs: ["Nová předvolba", "Upravit předvolbu", "Spravovat předvolby", "Název", "Studium", "Začít od", "Prázdné", "Vytvořit předvolbu", "Předvolbu UnTrap se nepodařilo vytvořit.", "Uložit změny", "Smazat předvolbu", "Smazat předvolbu?", "„{name}“ a její uložené nastavení budou odstraněny.", "Předvolbu UnTrap se nepodařilo aktualizovat.", "Předvolbu UnTrap se nepodařilo smazat.", "1 aktivní možnost", "{count} aktivních možností", "Přístup UnTrap Pro k předvolbám se nepodařilo ověřit."],
  da: ["Ny forudindstilling", "Rediger forudindstilling", "Administrer forudindstillinger", "Navn", "Studie", "Start fra", "Tom", "Opret forudindstilling", "UnTrap-forudindstillingen kunne ikke oprettes.", "Gem ændringer", "Slet forudindstilling", "Slet forudindstilling?", "„{name}“ og dens gemte opsætning fjernes.", "UnTrap-forudindstillingen kunne ikke opdateres.", "UnTrap-forudindstillingen kunne ikke slettes.", "1 aktiv indstilling", "{count} aktive indstillinger", "Adgang til UnTrap Pro-forudindstillinger kunne ikke kontrolleres."],
  nl: ["Nieuwe preset", "Preset bewerken", "Presets beheren", "Naam", "Studeren", "Beginnen vanaf", "Leeg", "Preset maken", "De UnTrap-preset kon niet worden gemaakt.", "Wijzigingen opslaan", "Preset verwijderen", "Preset verwijderen?", "‘{name}’ en de opgeslagen instellingen worden verwijderd.", "De UnTrap-preset kon niet worden bijgewerkt.", "De UnTrap-preset kon niet worden verwijderd.", "1 actieve optie", "{count} actieve opties", "Toegang tot UnTrap Pro-presets kon niet worden gecontroleerd."],
  en: ["New Preset", "Edit Preset", "Manage Presets", "Name", "Study", "Start from", "Empty", "Create Preset", "Unable to create the UnTrap Preset.", "Save Changes", "Delete Preset", "Delete Preset?", "“{name}” and its saved setup will be removed.", "Unable to update the UnTrap Preset.", "Unable to delete the UnTrap Preset.", "1 active option", "{count} active options", "Unable to check UnTrap Pro Preset access."],
  fi: ["Uusi esiasetus", "Muokkaa esiasetusta", "Hallitse esiasetuksia", "Nimi", "Opiskelu", "Aloita kohteesta", "Tyhjä", "Luo esiasetus", "UnTrap-esiasetusta ei voitu luoda.", "Tallenna muutokset", "Poista esiasetus", "Poistetaanko esiasetus?", "“{name}” ja sen tallennetut asetukset poistetaan.", "UnTrap-esiasetusta ei voitu päivittää.", "UnTrap-esiasetusta ei voitu poistaa.", "1 aktiivinen asetus", "{count} aktiivista asetusta", "UnTrap Pro -esiasetusten käyttöoikeutta ei voitu tarkistaa."],
  fr: ["Nouveau préréglage", "Modifier le préréglage", "Gérer les préréglages", "Nom", "Étude", "Commencer depuis", "Vide", "Créer le préréglage", "Impossible de créer le préréglage UnTrap.", "Enregistrer les modifications", "Supprimer le préréglage", "Supprimer le préréglage ?", "« {name} » et sa configuration enregistrée seront supprimés.", "Impossible de modifier le préréglage UnTrap.", "Impossible de supprimer le préréglage UnTrap.", "1 option active", "{count} options actives", "Impossible de vérifier l’accès d’UnTrap Pro aux préréglages."],
  de: ["Neue Voreinstellung", "Voreinstellung bearbeiten", "Voreinstellungen verwalten", "Name", "Lernen", "Beginnen mit", "Leer", "Voreinstellung erstellen", "Die UnTrap-Voreinstellung konnte nicht erstellt werden.", "Änderungen speichern", "Voreinstellung löschen", "Voreinstellung löschen?", "„{name}“ und die gespeicherte Konfiguration werden entfernt.", "Die UnTrap-Voreinstellung konnte nicht aktualisiert werden.", "Die UnTrap-Voreinstellung konnte nicht gelöscht werden.", "1 aktive Option", "{count} aktive Optionen", "Der Zugriff auf UnTrap Pro-Voreinstellungen konnte nicht geprüft werden."],
  el: ["Νέα προεπιλογή", "Επεξεργασία προεπιλογής", "Διαχείριση προεπιλογών", "Όνομα", "Μελέτη", "Έναρξη από", "Κενό", "Δημιουργία προεπιλογής", "Δεν ήταν δυνατή η δημιουργία της προεπιλογής UnTrap.", "Αποθήκευση αλλαγών", "Διαγραφή προεπιλογής", "Διαγραφή προεπιλογής;", "Η προεπιλογή «{name}» και η αποθηκευμένη διαμόρφωσή της θα αφαιρεθούν.", "Δεν ήταν δυνατή η ενημέρωση της προεπιλογής UnTrap.", "Δεν ήταν δυνατή η διαγραφή της προεπιλογής UnTrap.", "1 ενεργή επιλογή", "{count} ενεργές επιλογές", "Δεν ήταν δυνατός ο έλεγχος πρόσβασης στις προεπιλογές UnTrap Pro."],
  he: ["הגדרה חדשה", "עריכת הגדרה", "ניהול הגדרות", "שם", "לימודים", "התחלה מתוך", "ריק", "יצירת הגדרה", "לא ניתן ליצור את הגדרת UnTrap.", "שמירת שינויים", "מחיקת הגדרה", "למחוק את ההגדרה?", "„{name}“ וההגדרות השמורות שלה יוסרו.", "לא ניתן לעדכן את הגדרת UnTrap.", "לא ניתן למחוק את הגדרת UnTrap.", "אפשרות פעילה אחת", "{count} אפשרויות פעילות", "לא ניתן לבדוק גישה להגדרות UnTrap Pro."],
  hi: ["नया प्रीसेट", "प्रीसेट संपादित करें", "प्रीसेट प्रबंधित करें", "नाम", "अध्ययन", "यहाँ से शुरू करें", "खाली", "प्रीसेट बनाएँ", "UnTrap प्रीसेट नहीं बनाया जा सका।", "बदलाव सहेजें", "प्रीसेट हटाएँ", "प्रीसेट हटाएँ?", "“{name}” और उसका सहेजा गया सेटअप हटा दिया जाएगा।", "UnTrap प्रीसेट अपडेट नहीं किया जा सका।", "UnTrap प्रीसेट हटाया नहीं जा सका।", "1 सक्रिय विकल्प", "{count} सक्रिय विकल्प", "UnTrap Pro प्रीसेट की पहुँच जाँची नहीं जा सकी।"],
  hu: ["Új beállítás", "Beállítás szerkesztése", "Beállítások kezelése", "Név", "Tanulás", "Kiindulás", "Üres", "Beállítás létrehozása", "Az UnTrap-beállítás nem hozható létre.", "Módosítások mentése", "Beállítás törlése", "Törli a beállítást?", "A(z) „{name}” és mentett konfigurációja törlődik.", "Az UnTrap-beállítás nem frissíthető.", "Az UnTrap-beállítás nem törölhető.", "1 aktív beállítás", "{count} aktív beállítás", "Az UnTrap Pro-beállítások elérése nem ellenőrizhető."],
  id: ["Preset Baru", "Edit Preset", "Kelola Preset", "Nama", "Belajar", "Mulai dari", "Kosong", "Buat Preset", "Preset UnTrap tidak dapat dibuat.", "Simpan Perubahan", "Hapus Preset", "Hapus Preset?", "“{name}” dan pengaturan tersimpannya akan dihapus.", "Preset UnTrap tidak dapat diperbarui.", "Preset UnTrap tidak dapat dihapus.", "1 opsi aktif", "{count} opsi aktif", "Akses Preset UnTrap Pro tidak dapat diperiksa."],
  it: ["Nuovo preset", "Modifica preset", "Gestisci preset", "Nome", "Studio", "Inizia da", "Vuoto", "Crea preset", "Impossibile creare il preset UnTrap.", "Salva modifiche", "Elimina preset", "Eliminare il preset?", "“{name}” e la configurazione salvata verranno rimossi.", "Impossibile aggiornare il preset UnTrap.", "Impossibile eliminare il preset UnTrap.", "1 opzione attiva", "{count} opzioni attive", "Impossibile verificare l’accesso ai preset UnTrap Pro."],
  ja: ["新しいプリセット", "プリセットを編集", "プリセットを管理", "名前", "学習", "開始元", "空", "プリセットを作成", "UnTrap プリセットを作成できませんでした。", "変更を保存", "プリセットを削除", "プリセットを削除しますか？", "「{name}」と保存済みの設定が削除されます。", "UnTrap プリセットを更新できませんでした。", "UnTrap プリセットを削除できませんでした。", "有効なオプション 1 件", "有効なオプション {count} 件", "UnTrap Pro プリセットへのアクセスを確認できませんでした。"],
  ko: ["새 프리셋", "프리셋 편집", "프리셋 관리", "이름", "학습", "시작 구성", "비어 있음", "프리셋 만들기", "UnTrap 프리셋을 만들 수 없습니다.", "변경 사항 저장", "프리셋 삭제", "프리셋을 삭제할까요?", "‘{name}’ 및 저장된 설정이 삭제됩니다.", "UnTrap 프리셋을 업데이트할 수 없습니다.", "UnTrap 프리셋을 삭제할 수 없습니다.", "활성 옵션 1개", "활성 옵션 {count}개", "UnTrap Pro 프리셋 접근 권한을 확인할 수 없습니다."],
  ms: ["Pratetap Baharu", "Edit Pratetap", "Urus Pratetap", "Nama", "Belajar", "Mula daripada", "Kosong", "Cipta Pratetap", "Pratetap UnTrap tidak dapat dicipta.", "Simpan Perubahan", "Padam Pratetap", "Padam Pratetap?", "“{name}” dan tetapan tersimpannya akan dialih keluar.", "Pratetap UnTrap tidak dapat dikemas kini.", "Pratetap UnTrap tidak dapat dipadam.", "1 pilihan aktif", "{count} pilihan aktif", "Akses Pratetap UnTrap Pro tidak dapat disemak."],
  nb: ["Ny forhåndsinnstilling", "Rediger forhåndsinnstilling", "Administrer forhåndsinnstillinger", "Navn", "Studier", "Start fra", "Tom", "Opprett forhåndsinnstilling", "UnTrap-forhåndsinnstillingen kunne ikke opprettes.", "Lagre endringer", "Slett forhåndsinnstilling", "Slette forhåndsinnstillingen?", "«{name}» og det lagrede oppsettet fjernes.", "UnTrap-forhåndsinnstillingen kunne ikke oppdateres.", "UnTrap-forhåndsinnstillingen kunne ikke slettes.", "1 aktivt alternativ", "{count} aktive alternativer", "Tilgang til UnTrap Pro-forhåndsinnstillinger kunne ikke kontrolleres."],
  pl: ["Nowy preset", "Edytuj preset", "Zarządzaj presetami", "Nazwa", "Nauka", "Rozpocznij od", "Pusty", "Utwórz preset", "Nie udało się utworzyć presetu UnTrap.", "Zapisz zmiany", "Usuń preset", "Usunąć preset?", "„{name}” i jego zapisane ustawienia zostaną usunięte.", "Nie udało się zaktualizować presetu UnTrap.", "Nie udało się usunąć presetu UnTrap.", "1 aktywna opcja", "{count} aktywnych opcji", "Nie udało się sprawdzić dostępu do presetów UnTrap Pro."],
  pt: ["Nova predefinição", "Editar predefinição", "Gerir predefinições", "Nome", "Estudo", "Começar a partir de", "Vazio", "Criar predefinição", "Não foi possível criar a predefinição UnTrap.", "Guardar alterações", "Eliminar predefinição", "Eliminar predefinição?", "«{name}» e a sua configuração guardada serão removidas.", "Não foi possível atualizar a predefinição UnTrap.", "Não foi possível eliminar a predefinição UnTrap.", "1 opção ativa", "{count} opções ativas", "Não foi possível verificar o acesso às predefinições UnTrap Pro."],
  ro: ["Presetare nouă", "Editează presetarea", "Gestionează presetările", "Nume", "Studiu", "Începe de la", "Gol", "Creează presetarea", "Presetarea UnTrap nu a putut fi creată.", "Salvează modificările", "Șterge presetarea", "Ștergi presetarea?", "„{name}” și configurația sa salvată vor fi eliminate.", "Presetarea UnTrap nu a putut fi actualizată.", "Presetarea UnTrap nu a putut fi ștearsă.", "1 opțiune activă", "{count} opțiuni active", "Accesul la presetările UnTrap Pro nu a putut fi verificat."],
  ru: ["Новый пресет", "Изменить пресет", "Управление пресетами", "Название", "Учёба", "Начать с", "Пустой", "Создать пресет", "Не удалось создать пресет UnTrap.", "Сохранить изменения", "Удалить пресет", "Удалить пресет?", "«{name}» и сохранённые в нём настройки будут удалены.", "Не удалось обновить пресет UnTrap.", "Не удалось удалить пресет UnTrap.", "1 активная настройка", "{count} активных настроек", "Не удалось проверить доступ UnTrap Pro к пресетам."],
  sk: ["Nová predvoľba", "Upraviť predvoľbu", "Spravovať predvoľby", "Názov", "Štúdium", "Začať od", "Prázdne", "Vytvoriť predvoľbu", "Predvoľbu UnTrap sa nepodarilo vytvoriť.", "Uložiť zmeny", "Odstrániť predvoľbu", "Odstrániť predvoľbu?", "„{name}“ a jej uložené nastavenie budú odstránené.", "Predvoľbu UnTrap sa nepodarilo aktualizovať.", "Predvoľbu UnTrap sa nepodarilo odstrániť.", "1 aktívna možnosť", "{count} aktívnych možností", "Prístup k predvoľbám UnTrap Pro sa nepodarilo overiť."],
  es: ["Nuevo preajuste", "Editar preajuste", "Gestionar preajustes", "Nombre", "Estudio", "Empezar desde", "Vacío", "Crear preajuste", "No se pudo crear el preajuste de UnTrap.", "Guardar cambios", "Eliminar preajuste", "¿Eliminar preajuste?", "«{name}» y su configuración guardada se eliminarán.", "No se pudo actualizar el preajuste de UnTrap.", "No se pudo eliminar el preajuste de UnTrap.", "1 opción activa", "{count} opciones activas", "No se pudo comprobar el acceso de UnTrap Pro a los preajustes."],
  sv: ["Ny förinställning", "Redigera förinställning", "Hantera förinställningar", "Namn", "Studier", "Börja från", "Tom", "Skapa förinställning", "UnTrap-förinställningen kunde inte skapas.", "Spara ändringar", "Ta bort förinställning", "Ta bort förinställningen?", "”{name}” och dess sparade konfiguration tas bort.", "UnTrap-förinställningen kunde inte uppdateras.", "UnTrap-förinställningen kunde inte tas bort.", "1 aktiv inställning", "{count} aktiva inställningar", "Åtkomst till UnTrap Pro-förinställningar kunde inte kontrolleras."],
  th: ["ค่าที่ตั้งไว้ใหม่", "แก้ไขค่าที่ตั้งไว้", "จัดการค่าที่ตั้งไว้", "ชื่อ", "เรียน", "เริ่มจาก", "ว่าง", "สร้างค่าที่ตั้งไว้", "สร้างค่าที่ตั้งไว้ของ UnTrap ไม่สำเร็จ", "บันทึกการเปลี่ยนแปลง", "ลบค่าที่ตั้งไว้", "ลบค่าที่ตั้งไว้หรือไม่", "“{name}” และการตั้งค่าที่บันทึกไว้จะถูกนำออก", "อัปเดตค่าที่ตั้งไว้ของ UnTrap ไม่สำเร็จ", "ลบค่าที่ตั้งไว้ของ UnTrap ไม่สำเร็จ", "1 ตัวเลือกที่ใช้งาน", "{count} ตัวเลือกที่ใช้งาน", "ตรวจสอบสิทธิ์ค่าที่ตั้งไว้ของ UnTrap Pro ไม่สำเร็จ"],
  tr: ["Yeni Ön Ayar", "Ön Ayarı Düzenle", "Ön Ayarları Yönet", "Ad", "Çalışma", "Şuradan başla", "Boş", "Ön Ayar Oluştur", "UnTrap Ön Ayarı oluşturulamadı.", "Değişiklikleri Kaydet", "Ön Ayarı Sil", "Ön Ayar silinsin mi?", "“{name}” ve kaydedilmiş ayarları kaldırılacak.", "UnTrap Ön Ayarı güncellenemedi.", "UnTrap Ön Ayarı silinemedi.", "1 etkin seçenek", "{count} etkin seçenek", "UnTrap Pro Ön Ayar erişimi kontrol edilemedi."],
  uk: ["Новий пресет", "Змінити пресет", "Керування пресетами", "Назва", "Навчання", "Почати з", "Порожній", "Створити пресет", "Не вдалося створити пресет UnTrap.", "Зберегти зміни", "Видалити пресет", "Видалити пресет?", "«{name}» і збережені в ньому налаштування буде видалено.", "Не вдалося оновити пресет UnTrap.", "Не вдалося видалити пресет UnTrap.", "1 активне налаштування", "{count} активних налаштувань", "Не вдалося перевірити доступ UnTrap Pro до пресетів."],
  vi: ["Cấu hình đặt trước mới", "Chỉnh sửa cấu hình", "Quản lý cấu hình", "Tên", "Học tập", "Bắt đầu từ", "Trống", "Tạo cấu hình", "Không thể tạo cấu hình UnTrap.", "Lưu thay đổi", "Xóa cấu hình", "Xóa cấu hình?", "“{name}” và thiết lập đã lưu của cấu hình sẽ bị xóa.", "Không thể cập nhật cấu hình UnTrap.", "Không thể xóa cấu hình UnTrap.", "1 tùy chọn đang bật", "{count} tùy chọn đang bật", "Không thể kiểm tra quyền truy cập cấu hình UnTrap Pro."],
});

for (const locale of locales) {
  if (translatedValues[locale]?.length !== environmentsCopyKeys.length) {
    throw new RangeError(`Incomplete Preset management catalog: ${locale}`);
  }
}

function activeText(locale) {
  const translation = getNamesObjectFromScreenTraslation(".active-text");
  return getLocalizedTextForLocale(translation?.text, locale);
}

export function getEnvironmentsCopy(locale) {
  const normalized = normalizeSupportedLocale(locale);
  if (!normalized) throw new RangeError(`Unsupported Preset management locale: ${locale}`);
  const unique = Object.fromEntries(environmentsCopyKeys.map(
    (key, index) => [key, translatedValues[normalized][index]],
  ));
  const optimization = getEnvironmentOptimizationCopy(normalized);
  const confirmation = getSettingsProtectionConfirmationCopy(normalized);
  return Object.freeze({
    ...unique,
    preset: optimization.preset,
    back: optimization.back,
    edit: optimization.edit,
    delete: optimization.delete,
    cancel: confirmation.cancel,
    active: activeText(normalized),
  });
}
