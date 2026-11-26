/** UnTrap — Copyright © 2026 Yevhen Tretiakov. All rights reserved. */
const en={title:"Keyboard Shortcuts",description:"Enable or disable UnTrap without opening the extension.",label:"Enable / disable UnTrap",set:"Set Shortcut",capture:"Press the keys for your shortcut. Release to save.",cancel:"Cancel",remove:"Remove Shortcut",failed:"Couldn't update the shortcut. Please try again.",loadFailed:"Couldn't load the shortcut. Please try again."};
const copies={
 ru:{title:"Сочетания клавиш",description:"Включайте и отключайте UnTrap, не открывая расширение.",label:"Включить / отключить UnTrap",set:"Задать сочетание",capture:"Нажмите клавиши сочетания. Отпустите, чтобы сохранить.",cancel:"Отмена",remove:"Удалить сочетание",failed:"Не удалось сохранить сочетание. Попробуйте снова.",loadFailed:"Не удалось загрузить сочетание. Попробуйте снова."},
 uk:{title:"Сполучення клавіш",description:"Вмикайте та вимикайте UnTrap, не відкриваючи розширення.",label:"Увімкнути / вимкнути UnTrap",set:"Задати сполучення",capture:"Натисніть клавіші сполучення. Відпустіть, щоб зберегти.",cancel:"Скасувати",remove:"Видалити сполучення",failed:"Не вдалося зберегти сполучення. Спробуйте ще раз.",loadFailed:"Не вдалося завантажити сполучення. Спробуйте ще раз."},
};
export const getShortcutCopy=locale=>copies[String(locale).split('-')[0]]??en;
export function formatShortcut(keys, platform='') {
 if(!Array.isArray(keys)||!keys.length||keys.some(key=>typeof key!=='string'||!key))return [];
 const mac=/Mac|iPhone|iPad/i.test(platform);
 const modifiers={meta:mac?'⌘':'Meta',command:mac?'⌘':'Meta',control:mac?'⌃':'Ctrl',ctrl:mac?'⌃':'Ctrl',alt:mac?'⌥':'Alt',option:mac?'⌥':'Alt',shift:mac?'⇧':'Shift'};
 return keys.map(key=>modifiers[key.toLowerCase()]??(key===' '?'Space':key.length===1?key.toUpperCase():key));
}
