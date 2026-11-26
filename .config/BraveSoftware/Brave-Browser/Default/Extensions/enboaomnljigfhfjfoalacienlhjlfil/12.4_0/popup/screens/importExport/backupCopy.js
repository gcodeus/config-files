/** UnTrap — Copyright © 2026 Yevhen Tretiakov. All rights reserved. */
const en = {
 imported: "Settings imported.",
 importedFree: "Free settings imported. Pro settings were skipped.",
 applyUnconfirmed: "The changes could not be confirmed on the page. Reload YouTube to apply the saved settings.",
 title: "Backup & Reset", exportTitle: "Export", importTitle: "Import",
 exportDescription: "Save a copy of your current UnTrap settings.",
 importDescription: "Restore settings from a previous UnTrap export.",
 resetDescription: "Restore all UnTrap settings to their defaults.",
 exportButton: "Export Settings", importButton: "Import Settings", resetButton: "Reset Settings",
 placeholder: "Paste exported settings here…", copied: "✓ Copied",
 invalid: "This doesn't look like a valid UnTrap export.",
 resetTitle: "Reset all settings?", resetConfirm: "This will restore all UnTrap settings to their defaults. This action can't be undone.",
 cancel: "Cancel", failed: "Couldn't complete this action. Please try again.",
};
const localized = {
 ru: {imported:"Настройки импортированы.",importedFree:"Бесплатные настройки импортированы. Настройки Pro пропущены.",applyUnconfirmed:"Не удалось подтвердить изменения на странице. Перезагрузите YouTube, чтобы применить сохранённые настройки.",title:"Резервная копия и сброс",exportTitle:"Экспорт",importTitle:"Импорт",exportDescription:"Сохраните копию текущих настроек UnTrap.",importDescription:"Восстановите настройки из предыдущего экспорта UnTrap.",resetDescription:"Восстановите настройки UnTrap по умолчанию.",exportButton:"Экспорт настроек",importButton:"Импорт настроек",resetButton:"Сбросить настройки",placeholder:"Вставьте экспортированные настройки…",copied:"✓ Скопировано",invalid:"Это не похоже на корректный экспорт UnTrap.",resetTitle:"Сбросить все настройки?",resetConfirm:"Все настройки UnTrap будут восстановлены по умолчанию. Это действие нельзя отменить.",cancel:"Отмена",failed:"Не удалось выполнить действие. Попробуйте снова."},
 uk: {imported:"Налаштування імпортовано.",importedFree:"Безкоштовні налаштування імпортовано. Налаштування Pro пропущено.",applyUnconfirmed:"Не вдалося підтвердити зміни на сторінці. Перезавантажте YouTube, щоб застосувати збережені налаштування.",title:"Резервна копія та скидання",exportTitle:"Експорт",importTitle:"Імпорт",exportDescription:"Збережіть копію поточних налаштувань UnTrap.",importDescription:"Відновіть налаштування з попереднього експорту UnTrap.",resetDescription:"Відновіть стандартні налаштування UnTrap.",exportButton:"Експорт налаштувань",importButton:"Імпорт налаштувань",resetButton:"Скинути налаштування",placeholder:"Вставте експортовані налаштування…",copied:"✓ Скопійовано",invalid:"Це не схоже на коректний експорт UnTrap.",resetTitle:"Скинути всі налаштування?",resetConfirm:"Усі налаштування UnTrap буде відновлено до стандартних. Цю дію неможливо скасувати.",cancel:"Скасувати",failed:"Не вдалося виконати дію. Спробуйте ще раз."},
};
export const getBackupCopy = locale => localized[String(locale).split('-')[0]] ?? en;
