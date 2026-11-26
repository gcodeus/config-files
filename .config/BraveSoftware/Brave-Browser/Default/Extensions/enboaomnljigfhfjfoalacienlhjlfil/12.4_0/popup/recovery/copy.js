/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function (root) {
  const messages = {
  "en": {
    "title": "UnTrap recovery",
    "intro": "Use this lightweight page if the main settings cannot open. Your saved settings stay in place.",
    "state": "Extension",
    "enabled": "Enabled",
    "disabled": "Disabled",
    "unknown": "Unknown",
    "runtime": "Initialization",
    "idle": "Not started",
    "running": "Starting",
    "ready": "Ready",
    "failed": "Failed",
    "refresh": "Refresh status",
    "disable": "Disable UnTrap",
    "open": "Open full settings",
    "busy": "Working…",
    "confirmed": "UnTrap is disabled. Reload YouTube if the page still shows the previous behavior.",
    "unconfirmed": "The change is not confirmed. Refresh status before trying again.",
    "protection": "Confirm protected change",
    "password": "Enter your settings password",
    "phrase": "Type the displayed phrase",
    "confirm": "Confirm",
    "cancel": "Cancel",
    "wrong": "Confirmation failed. Try again or cancel.",
    "expired": "The confirmation expired. Cancel and try disabling again.",
    "profile": "Safari could not identify this profile. Close and reopen the extension. Your settings were not reset.",
    "unavailable": "The request could not be completed. Refresh status or reopen the extension.",
    "entry": "Settings could not finish opening.",
    "recover": "Open recovery",
    "dismiss": "Dismiss",
    "pending": "Reading status…"
  },
  "ru": {
    "title": "Восстановление UnTrap",
    "intro": "Откройте эту облегчённую страницу, если основные настройки недоступны. Сохранённые настройки сохранятся.",
    "state": "Расширение",
    "enabled": "Включено",
    "disabled": "Выключено",
    "unknown": "Неизвестно",
    "runtime": "Инициализация",
    "idle": "Не начата",
    "running": "Запуск",
    "ready": "Готово",
    "failed": "Ошибка",
    "refresh": "Обновить статус",
    "disable": "Выключить UnTrap",
    "open": "Открыть все настройки",
    "busy": "Выполняется…",
    "confirmed": "UnTrap выключен. Перезагрузите YouTube, если страница ещё работает по прежним настройкам.",
    "unconfirmed": "Изменение не подтверждено. Обновите статус перед повторной попыткой.",
    "protection": "Подтвердите защищённое изменение",
    "password": "Введите пароль защиты настроек",
    "phrase": "Введите указанную фразу",
    "confirm": "Подтвердить",
    "cancel": "Отмена",
    "wrong": "Подтверждение не прошло. Повторите попытку или отмените.",
    "expired": "Срок подтверждения истёк. Отмените и повторите отключение.",
    "profile": "Safari не определил профиль. Закройте и снова откройте расширение. Настройки не сброшены.",
    "unavailable": "Не удалось выполнить запрос. Обновите статус или откройте расширение заново.",
    "entry": "Не удалось завершить запуск настроек.",
    "recover": "Открыть восстановление",
    "dismiss": "Скрыть",
    "pending": "Чтение статуса…"
  },
  "uk": {
    "title": "Відновлення UnTrap",
    "intro": "Відкрийте цю полегшену сторінку, якщо основні налаштування недоступні. Збережені налаштування залишаться.",
    "state": "Розширення",
    "enabled": "Увімкнено",
    "disabled": "Вимкнено",
    "unknown": "Невідомо",
    "runtime": "Ініціалізація",
    "idle": "Не почата",
    "running": "Запуск",
    "ready": "Готово",
    "failed": "Помилка",
    "refresh": "Оновити статус",
    "disable": "Вимкнути UnTrap",
    "open": "Відкрити всі налаштування",
    "busy": "Виконується…",
    "confirmed": "UnTrap вимкнено. Перезавантажте YouTube, якщо сторінка ще працює за попередніми налаштуваннями.",
    "unconfirmed": "Зміну не підтверджено. Оновіть статус перед повторною спробою.",
    "protection": "Підтвердьте захищену зміну",
    "password": "Введіть пароль захисту налаштувань",
    "phrase": "Введіть зазначену фразу",
    "confirm": "Підтвердити",
    "cancel": "Скасувати",
    "wrong": "Підтвердження не пройшло. Спробуйте ще раз або скасуйте.",
    "expired": "Термін підтвердження минув. Скасуйте та повторіть вимкнення.",
    "profile": "Safari не визначив профіль. Закрийте та знову відкрийте розширення. Налаштування не скинуто.",
    "unavailable": "Не вдалося виконати запит. Оновіть статус або відкрийте розширення знову.",
    "entry": "Не вдалося завершити запуск налаштувань.",
    "recover": "Відкрити відновлення",
    "dismiss": "Приховати",
    "pending": "Читання статусу…"
  }
};
  root.UnTrapRecoveryCopy = (key, locale) => {
    const language = String(locale ?? root.app_language ?? root.navigator?.language ?? "en").toLowerCase().split(/[-_]/)[0];
    return messages[language]?.[key] ?? messages.en[key] ?? key;
  };
})(globalThis);
