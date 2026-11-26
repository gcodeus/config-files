/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

// Generated shared runtime (diagnostics/copy.js); edit shared sources and run scripts/sync_shared_extension_runtime.py --write.

(function installCopy(root) {
const messages = {
  "en": {
    "recoveryIntro": "Try these steps to get it working again.",
    "recoveryReopenTitle": "Reopen the extension",
    "recoveryReopenDescription": "This fixes most temporary startup issues.",
    "recoveryCopyDescription": "If the problem continues, copy the diagnostic data so I can investigate.",
    "recoveryCopyFailed": "Couldn’t copy diagnostic data. Try again or open the support form.",
    "recoverySupportTitle": "Send diagnostic data",
    "recoverySupportDescription": "Open the support form and paste the diagnostic data into your message.",
    "recoverySupportLink": "Open support form",
    "recoveryErrorCode": "Error code:",

    "close": "Close",
    "dismissNotification": "Dismiss notification",
    "reloadPage": "Reload page",
    "reopen": "Reopen extension",
    "retryStartup": "Try again",
    "retryingStartup": "Starting…",
    "startupRetryMessage": "Try again to open your settings. If the problem continues, copy the diagnostic report for support.",
    "copy": "Copy diagnostic data",
    "copying": "Copying…",
    "copied": "Copied",
    "copyFailed": "Copy failed — try again",
    "details": "Technical details",
    "startupTitle": "{product} couldn't start",
    "startupMessage": "Try reopening the extension. If the problem continues, copy the diagnostic report for support.",
    "settingSaved": "Setting saved",
    "notSavedTitle": "Setting not saved",
    "unknownTitle": "Setting status unconfirmed",
    "saved": "Your setting was saved.",
    "notSaved": "This change was not saved.",
    "unknown": "We could not confirm whether this change was saved.",
    "noResponseTitle": "Page update not confirmed",
    "noResponse": "This page did not confirm the update. Reload it to reconnect {product}.",
    "outdatedTitle": "Page update needed",
    "outdated": "This page confirmed an older settings version. Reload it to apply the latest settings.",
    "accessTitle": "Website access needed",
    "access": "Check {product}’s access to this website in your browser settings, then reload the page.",
    "failed": "This page could not confirm that the setting was applied. Reload it and try again.",
    "writeFailed": "Try changing the setting again. If it fails again, copy the diagnostic report for support.",
    "profileTitle": "Safari profile unavailable",
    "profile": "Safari did not identify this profile. Close and reopen {product}. Do not reset data or change accounts.",
    "navigation": "This rule will apply on the next matching navigation."
  },
  "ru": {
    "recoveryIntro": "Попробуйте эти шаги, чтобы восстановить работу.",
    "recoveryReopenTitle": "Откройте расширение заново",
    "recoveryReopenDescription": "Это устраняет большинство временных проблем с запуском.",
    "recoveryCopyDescription": "Если проблема остаётся, скопируйте диагностические данные, чтобы я мог разобраться.",
    "recoveryCopyFailed": "Не удалось скопировать диагностические данные. Повторите попытку или откройте форму поддержки.",
    "recoverySupportTitle": "Отправьте диагностические данные",
    "recoverySupportDescription": "Откройте форму поддержки и вставьте диагностические данные в сообщение.",
    "recoverySupportLink": "Открыть форму поддержки",
    "recoveryErrorCode": "Код ошибки:",

    "close": "Закрыть",
    "dismissNotification": "Закрыть уведомление",
    "reloadPage": "Перезагрузить страницу",
    "reopen": "Открыть расширение заново",
    "retryStartup": "Повторить попытку",
    "retryingStartup": "Запуск…",
    "startupRetryMessage": "Повторите попытку, чтобы открыть настройки. Если проблема повторится, скопируйте диагностический отчёт для поддержки.",
    "copy": "Скопировать диагностику",
    "copying": "Копирование…",
    "copied": "Скопировано",
    "copyFailed": "Не удалось скопировать — повторите",
    "details": "Технические сведения",
    "startupTitle": "Не удалось запустить {product}",
    "startupMessage": "Откройте расширение заново. Если проблема повторится, скопируйте диагностический отчёт для поддержки.",
    "settingSaved": "Настройка сохранена",
    "notSavedTitle": "Настройка не сохранена",
    "unknownTitle": "Сохранение не подтверждено",
    "saved": "Настройка сохранена.",
    "notSaved": "Изменение не сохранено.",
    "unknown": "Не удалось подтвердить сохранение изменения.",
    "noResponseTitle": "Обновление страницы не подтверждено",
    "noResponse": "Страница не подтвердила обновление. Перезагрузите её для восстановления связи с {product}.",
    "outdatedTitle": "Требуется обновление страницы",
    "outdated": "Страница подтвердила более старую версию настроек. Перезагрузите её для применения новых настроек.",
    "accessTitle": "Требуется доступ к сайту",
    "access": "Проверьте доступ {product} к этому сайту в настройках браузера, затем перезагрузите страницу.",
    "failed": "Страница не подтвердила применение настройки. Перезагрузите её и повторите попытку.",
    "writeFailed": "Попробуйте изменить настройку ещё раз. При повторной ошибке скопируйте диагностический отчёт для поддержки.",
    "profileTitle": "Профиль Safari недоступен",
    "profile": "Safari не определил этот профиль. Закройте и снова откройте {product}. Не сбрасывайте данные и не меняйте аккаунт.",
    "navigation": "Правило сработает при следующем подходящем переходе."
  },
  "uk": {
    "recoveryIntro": "Спробуйте ці кроки, щоб відновити роботу.",
    "recoveryReopenTitle": "Відкрийте розширення знову",
    "recoveryReopenDescription": "Це усуває більшість тимчасових проблем із запуском.",
    "recoveryCopyDescription": "Якщо проблема залишається, скопіюйте діагностичні дані, щоб я міг розібратися.",
    "recoveryCopyFailed": "Не вдалося скопіювати діагностичні дані. Спробуйте ще раз або відкрийте форму підтримки.",
    "recoverySupportTitle": "Надішліть діагностичні дані",
    "recoverySupportDescription": "Відкрийте форму підтримки та вставте діагностичні дані в повідомлення.",
    "recoverySupportLink": "Відкрити форму підтримки",
    "recoveryErrorCode": "Код помилки:",

    "close": "Закрити",
    "dismissNotification": "Закрити сповіщення",
    "reloadPage": "Перезавантажити сторінку",
    "reopen": "Відкрити розширення знову",
    "retryStartup": "Спробувати ще раз",
    "retryingStartup": "Запуск…",
    "startupRetryMessage": "Спробуйте ще раз, щоб відкрити налаштування. Якщо проблема повториться, скопіюйте діагностичний звіт для підтримки.",
    "copy": "Скопіювати діагностику",
    "copying": "Копіювання…",
    "copied": "Скопійовано",
    "copyFailed": "Не вдалося скопіювати — повторіть",
    "details": "Технічні відомості",
    "startupTitle": "Не вдалося запустити {product}",
    "startupMessage": "Відкрийте розширення знову. Якщо проблема повториться, скопіюйте діагностичний звіт для підтримки.",
    "settingSaved": "Налаштування збережено",
    "notSavedTitle": "Налаштування не збережено",
    "unknownTitle": "Збереження не підтверджено",
    "saved": "Налаштування збережено.",
    "notSaved": "Зміну не збережено.",
    "unknown": "Не вдалося підтвердити збереження зміни.",
    "noResponseTitle": "Оновлення сторінки не підтверджено",
    "noResponse": "Сторінка не підтвердила оновлення. Перезавантажте її для відновлення зв’язку з {product}.",
    "outdatedTitle": "Потрібне оновлення сторінки",
    "outdated": "Сторінка підтвердила старішу версію налаштувань. Перезавантажте її для застосування нових налаштувань.",
    "accessTitle": "Потрібен доступ до сайту",
    "access": "Перевірте доступ {product} до цього сайту в налаштуваннях браузера, потім перезавантажте сторінку.",
    "failed": "Сторінка не підтвердила застосування налаштування. Перезавантажте її та повторіть спробу.",
    "writeFailed": "Спробуйте змінити налаштування знову. Якщо помилка повториться, скопіюйте діагностичний звіт для підтримки.",
    "profileTitle": "Профіль Safari недоступний",
    "profile": "Safari не визначив цей профіль. Закрийте та знову відкрийте {product}. Не скидайте дані й не змінюйте обліковий запис.",
    "navigation": "Правило спрацює під час наступного відповідного переходу."
  }
};
root.ExtensionDiagnosticCopy = {
  forProduct(product, language = () => root.app_language ?? root.document?.documentElement?.lang ?? root.navigator?.language ?? "en") {
    return (key) => {
      const locale = String(language() || "en").toLowerCase().split(/[-_]/)[0];
      return (messages[locale]?.[key] ?? messages.en[key] ?? key).replaceAll("{product}", product);
    };
  },
};
})(globalThis);
