/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { locales, normalizeSupportedLocale } from "../constants/locales.js";
import { getNamesObjectFromScreenTraslation } from "../scripts/screenTranslation.js";

export const settingsProtectionConfirmationCopyKeys = Object.freeze([
  "title",
  "phraseHint",
  "passwordHint",
  "confirm",
  "wrong",
  "focusSettings",
  "temporaryBlock",
  "schedule",
  "activeSession",
  "disableUnTrap",
  "resetSettings",
  "cloudSync",
  "settingsProtection",
]);

const translatedValues = Object.freeze({
  ar: [
    "تأكيد التغيير المحمي", "اكتب عبارة التأكيد تمامًا كما هي معروضة.", "أدخل كلمة مرور حماية الإعدادات.", "تأكيد التغيير", "لم تتطابق بيانات التأكيد. حاول مرة أخرى.",
    "أنت تغيّر إعدادات Focus المحمية.", "أنت تغيّر حظرًا مؤقتًا نشطًا أو توقفه.", "أنت تغيّر جدولًا نشطًا أو تعطّله.", "أنت تنهي جلسة Focus نشطة.", "أنت توقف حماية UnTrap.", "أنت تستورد الإعدادات المحمية أو تعيد ضبطها.", "أنت تغيّر مزامنة الإعدادات.", "أنت تغيّر حماية الإعدادات نفسها.",
  ],
  ca: [
    "Confirma el canvi protegit", "Escriu la frase de confirmació exactament com es mostra.", "Introdueix la contrasenya de Protecció de la configuració.", "Confirma el canvi", "La confirmació no coincideix. Torna-ho a provar.",
    "Estàs canviant la configuració protegida de Focus.", "Estàs canviant o aturant un bloqueig temporal actiu.", "Estàs canviant o desactivant una programació activa.", "Estàs finalitzant una sessió de Focus activa.", "Estàs desactivant la protecció d’UnTrap.", "Estàs important o restablint configuracions protegides.", "Estàs canviant la sincronització de la configuració.", "Estàs canviant la mateixa Protecció de la configuració.",
  ],
  "zh-CN": [
    "确认受保护的更改", "请准确输入所显示的确认短语。", "请输入设置保护密码。", "确认更改", "确认内容不匹配，请重试。",
    "你正在更改受保护的 Focus 设置。", "你正在更改或停止正在进行的临时屏蔽。", "你正在更改或停用正在运行的计划。", "你正在结束正在进行的 Focus 会话。", "你正在关闭 UnTrap 保护。", "你正在导入或重置受保护的设置。", "你正在更改设置同步。", "你正在更改设置保护本身。",
  ],
  "zh-TW": [
    "確認受保護的變更", "請準確輸入顯示的確認短語。", "請輸入設定保護密碼。", "確認變更", "確認內容不相符，請再試一次。",
    "你正在變更受保護的 Focus 設定。", "你正在變更或停止進行中的暫時封鎖。", "你正在變更或停用執行中的排程。", "你正在結束進行中的 Focus 工作階段。", "你正在關閉 UnTrap 保護。", "你正在匯入或重設受保護的設定。", "你正在變更設定同步。", "你正在變更設定保護本身。",
  ],
  hr: [
    "Potvrdite zaštićenu promjenu", "Upišite frazu za potvrdu točno kako je prikazana.", "Unesite lozinku za zaštitu postavki.", "Potvrdi promjenu", "Potvrda se ne podudara. Pokušajte ponovno.",
    "Mijenjate zaštićene postavke fokusa.", "Mijenjate ili zaustavljate aktivnu privremenu blokadu.", "Mijenjate ili onemogućujete aktivni raspored.", "Završavate aktivnu sesiju fokusa.", "Isključujete zaštitu UnTrapa.", "Uvozite ili vraćate zaštićene postavke.", "Mijenjate sinkronizaciju postavki.", "Mijenjate samu zaštitu postavki.",
  ],
  cs: [
    "Potvrďte chráněnou změnu", "Zadejte potvrzovací frázi přesně podle zobrazení.", "Zadejte heslo ochrany nastavení.", "Potvrdit změnu", "Potvrzení se neshoduje. Zkuste to znovu.",
    "Měníte chráněná nastavení Focus.", "Měníte nebo zastavujete aktivní dočasné blokování.", "Měníte nebo vypínáte aktivní plán.", "Ukončujete aktivní relaci Focus.", "Vypínáte ochranu UnTrap.", "Importujete nebo obnovujete chráněná nastavení.", "Měníte synchronizaci nastavení.", "Měníte samotnou ochranu nastavení.",
  ],
  da: [
    "Bekræft beskyttet ændring", "Skriv bekræftelsessætningen nøjagtigt som vist.", "Indtast adgangskoden til indstillingsbeskyttelse.", "Bekræft ændring", "Bekræftelsen matchede ikke. Prøv igen.",
    "Du ændrer beskyttede Focus-indstillinger.", "Du ændrer eller stopper en aktiv midlertidig blokering.", "Du ændrer eller deaktiverer en aktiv tidsplan.", "Du afslutter en aktiv Focus-session.", "Du slår UnTrap-beskyttelsen fra.", "Du importerer eller nulstiller beskyttede indstillinger.", "Du ændrer synkronisering af indstillinger.", "Du ændrer selve indstillingsbeskyttelsen.",
  ],
  nl: [
    "Beveiligde wijziging bevestigen", "Typ de bevestigingszin precies zoals weergegeven.", "Voer het wachtwoord voor Instellingenbeveiliging in.", "Wijziging bevestigen", "De bevestiging kwam niet overeen. Probeer het opnieuw.",
    "Je wijzigt beveiligde Focus-instellingen.", "Je wijzigt of stopt een actieve tijdelijke blokkering.", "Je wijzigt of schakelt een actief schema uit.", "Je beëindigt een actieve Focus-sessie.", "Je schakelt de UnTrap-beveiliging uit.", "Je importeert of herstelt beveiligde instellingen.", "Je wijzigt de synchronisatie van instellingen.", "Je wijzigt Instellingenbeveiliging zelf.",
  ],
  en: [
    "Confirm protected change", "Type the confirmation phrase exactly as shown.", "Enter your Settings Protection password.", "Confirm Change", "The confirmation did not match. Try again.",
    "You’re changing protected Focus settings.", "You’re changing or stopping an active temporary block.", "You’re changing or disabling an active schedule.", "You’re ending an active Focus session.", "You’re turning off UnTrap protection.", "You’re importing or resetting protected settings.", "You’re changing settings sync.", "You’re changing Settings Protection itself.",
  ],
  fi: [
    "Vahvista suojattu muutos", "Kirjoita vahvistuslause täsmälleen näytetyssä muodossa.", "Anna asetusten suojauksen salasana.", "Vahvista muutos", "Vahvistus ei täsmännyt. Yritä uudelleen.",
    "Muutat suojattuja Focus-asetuksia.", "Muutat tai pysäytät aktiivisen tilapäisen eston.", "Muutat aktiivista aikataulua tai poistat sen käytöstä.", "Päätät aktiivisen Focus-istunnon.", "Poistat UnTrap-suojauksen käytöstä.", "Tuot tai palautat suojattuja asetuksia.", "Muutat asetusten synkronointia.", "Muutat itse asetusten suojausta.",
  ],
  fr: [
    "Confirmer la modification protégée", "Saisissez la phrase de confirmation exactement comme affichée.", "Saisissez le mot de passe de Protection des réglages.", "Confirmer la modification", "La confirmation ne correspond pas. Réessayez.",
    "Vous modifiez des réglages Focus protégés.", "Vous modifiez ou arrêtez un blocage temporaire actif.", "Vous modifiez ou désactivez un planning actif.", "Vous mettez fin à une session Focus active.", "Vous désactivez la protection UnTrap.", "Vous importez ou réinitialisez des réglages protégés.", "Vous modifiez la synchronisation des réglages.", "Vous modifiez la Protection des réglages elle-même.",
  ],
  de: [
    "Geschützte Änderung bestätigen", "Gib die Bestätigungsphrase genau wie angezeigt ein.", "Gib dein Passwort für den Einstellungsschutz ein.", "Änderung bestätigen", "Die Bestätigung stimmt nicht überein. Versuche es erneut.",
    "Du änderst geschützte Focus-Einstellungen.", "Du änderst oder stoppst eine aktive temporäre Sperre.", "Du änderst oder deaktivierst einen aktiven Zeitplan.", "Du beendest eine aktive Focus-Sitzung.", "Du schaltest den UnTrap-Schutz aus.", "Du importierst oder setzt geschützte Einstellungen zurück.", "Du änderst die Einstellungssynchronisierung.", "Du änderst den Einstellungsschutz selbst.",
  ],
  el: [
    "Επιβεβαίωση προστατευμένης αλλαγής", "Πληκτρολογήστε τη φράση επιβεβαίωσης ακριβώς όπως εμφανίζεται.", "Εισαγάγετε τον κωδικό Προστασίας ρυθμίσεων.", "Επιβεβαίωση αλλαγής", "Η επιβεβαίωση δεν ταιριάζει. Δοκιμάστε ξανά.",
    "Αλλάζετε προστατευμένες ρυθμίσεις Focus.", "Αλλάζετε ή σταματάτε έναν ενεργό προσωρινό αποκλεισμό.", "Αλλάζετε ή απενεργοποιείτε ένα ενεργό πρόγραμμα.", "Τερματίζετε μια ενεργή συνεδρία Focus.", "Απενεργοποιείτε την προστασία UnTrap.", "Εισάγετε ή επαναφέρετε προστατευμένες ρυθμίσεις.", "Αλλάζετε τον συγχρονισμό ρυθμίσεων.", "Αλλάζετε την ίδια την Προστασία ρυθμίσεων.",
  ],
  he: [
    "אישור שינוי מוגן", "יש להקליד את משפט האישור בדיוק כפי שהוא מוצג.", "יש להזין את סיסמת הגנת ההגדרות.", "אישור השינוי", "האישור לא תאם. נסו שוב.",
    "מתבצע שינוי בהגדרות Focus מוגנות.", "מתבצע שינוי או עצירה של חסימה זמנית פעילה.", "מתבצע שינוי או השבתה של תזמון פעיל.", "מתבצע סיום של הפעלת Focus פעילה.", "הגנת UnTrap מושבתת.", "מתבצע ייבוא או איפוס של הגדרות מוגנות.", "מתבצע שינוי בסנכרון ההגדרות.", "מתבצע שינוי בהגנת ההגדרות עצמה.",
  ],
  hi: [
    "सुरक्षित बदलाव की पुष्टि करें", "पुष्टि वाक्यांश को ठीक वैसा ही लिखें जैसा दिखाया गया है।", "सेटिंग सुरक्षा पासवर्ड दर्ज करें।", "बदलाव की पुष्टि करें", "पुष्टि मेल नहीं खाई। फिर से कोशिश करें।",
    "आप सुरक्षित Focus सेटिंग बदल रहे हैं।", "आप सक्रिय अस्थायी ब्लॉक बदल या रोक रहे हैं।", "आप सक्रिय शेड्यूल बदल या बंद कर रहे हैं।", "आप सक्रिय Focus सत्र समाप्त कर रहे हैं।", "आप UnTrap सुरक्षा बंद कर रहे हैं।", "आप सुरक्षित सेटिंग आयात या रीसेट कर रहे हैं।", "आप सेटिंग सिंक बदल रहे हैं।", "आप सेटिंग सुरक्षा को ही बदल रहे हैं।",
  ],
  hu: [
    "Védett módosítás megerősítése", "Írd be a megerősítő kifejezést pontosan a megjelenített formában.", "Add meg a Beállításvédelem jelszavát.", "Módosítás megerősítése", "A megerősítés nem egyezett. Próbáld újra.",
    "Védett Focus-beállításokat módosítasz.", "Egy aktív ideiglenes blokkolást módosítasz vagy állítasz le.", "Egy aktív ütemezést módosítasz vagy kapcsolsz ki.", "Egy aktív Focus-munkamenetet fejezel be.", "Kikapcsolod az UnTrap védelmét.", "Védett beállításokat importálsz vagy állítasz vissza.", "A beállítások szinkronizálását módosítod.", "Magát a Beállításvédelmet módosítod.",
  ],
  id: [
    "Konfirmasi perubahan terlindungi", "Ketik frasa konfirmasi persis seperti yang ditampilkan.", "Masukkan kata sandi Perlindungan Pengaturan.", "Konfirmasi Perubahan", "Konfirmasi tidak cocok. Coba lagi.",
    "Anda mengubah pengaturan Focus yang dilindungi.", "Anda mengubah atau menghentikan pemblokiran sementara yang aktif.", "Anda mengubah atau menonaktifkan jadwal aktif.", "Anda mengakhiri sesi Focus yang aktif.", "Anda menonaktifkan perlindungan UnTrap.", "Anda mengimpor atau mereset pengaturan terlindungi.", "Anda mengubah sinkronisasi pengaturan.", "Anda mengubah Perlindungan Pengaturan itu sendiri.",
  ],
  it: [
    "Conferma modifica protetta", "Digita la frase di conferma esattamente come mostrata.", "Inserisci la password di Protezione impostazioni.", "Conferma modifica", "La conferma non corrisponde. Riprova.",
    "Stai modificando le impostazioni Focus protette.", "Stai modificando o interrompendo un blocco temporaneo attivo.", "Stai modificando o disattivando una pianificazione attiva.", "Stai terminando una sessione Focus attiva.", "Stai disattivando la protezione UnTrap.", "Stai importando o ripristinando impostazioni protette.", "Stai modificando la sincronizzazione delle impostazioni.", "Stai modificando la Protezione impostazioni stessa.",
  ],
  ja: [
    "保護された変更を確認", "表示された確認フレーズを正確に入力してください。", "設定保護のパスワードを入力してください。", "変更を確認", "確認内容が一致しません。もう一度お試しください。",
    "保護された Focus 設定を変更しようとしています。", "有効な一時ブロックを変更または停止しようとしています。", "有効なスケジュールを変更または無効にしようとしています。", "有効な Focus セッションを終了しようとしています。", "UnTrap の保護をオフにしようとしています。", "保護された設定を読み込むかリセットしようとしています。", "設定の同期を変更しようとしています。", "設定保護自体を変更しようとしています。",
  ],
  ko: [
    "보호된 변경 확인", "표시된 확인 문구를 정확히 입력하세요.", "설정 보호 비밀번호를 입력하세요.", "변경 확인", "확인 내용이 일치하지 않습니다. 다시 시도하세요.",
    "보호된 Focus 설정을 변경하고 있습니다.", "활성 임시 차단을 변경하거나 중지하고 있습니다.", "활성 일정을 변경하거나 비활성화하고 있습니다.", "활성 Focus 세션을 종료하고 있습니다.", "UnTrap 보호를 끄고 있습니다.", "보호된 설정을 가져오거나 재설정하고 있습니다.", "설정 동기화를 변경하고 있습니다.", "설정 보호 자체를 변경하고 있습니다.",
  ],
  ms: [
    "Sahkan perubahan dilindungi", "Taip frasa pengesahan tepat seperti yang dipaparkan.", "Masukkan kata laluan Perlindungan Tetapan.", "Sahkan Perubahan", "Pengesahan tidak sepadan. Cuba lagi.",
    "Anda mengubah tetapan Focus yang dilindungi.", "Anda mengubah atau menghentikan sekatan sementara yang aktif.", "Anda mengubah atau menyahdayakan jadual aktif.", "Anda menamatkan sesi Focus yang aktif.", "Anda mematikan perlindungan UnTrap.", "Anda mengimport atau menetapkan semula tetapan dilindungi.", "Anda mengubah penyegerakan tetapan.", "Anda mengubah Perlindungan Tetapan itu sendiri.",
  ],
  nb: [
    "Bekreft beskyttet endring", "Skriv inn bekreftelsesfrasen nøyaktig som vist.", "Skriv inn passordet for innstillingsbeskyttelse.", "Bekreft endring", "Bekreftelsen samsvarte ikke. Prøv igjen.",
    "Du endrer beskyttede Focus-innstillinger.", "Du endrer eller stopper en aktiv midlertidig blokkering.", "Du endrer eller deaktiverer en aktiv tidsplan.", "Du avslutter en aktiv Focus-økt.", "Du slår av UnTrap-beskyttelsen.", "Du importerer eller tilbakestiller beskyttede innstillinger.", "Du endrer synkronisering av innstillinger.", "Du endrer selve innstillingsbeskyttelsen.",
  ],
  pl: [
    "Potwierdź chronioną zmianę", "Wpisz frazę potwierdzającą dokładnie tak, jak ją pokazano.", "Wprowadź hasło Ochrony ustawień.", "Potwierdź zmianę", "Potwierdzenie nie pasuje. Spróbuj ponownie.",
    "Zmieniasz chronione ustawienia Focus.", "Zmieniasz lub zatrzymujesz aktywną blokadę tymczasową.", "Zmieniasz lub wyłączasz aktywny harmonogram.", "Kończysz aktywną sesję Focus.", "Wyłączasz ochronę UnTrap.", "Importujesz lub resetujesz chronione ustawienia.", "Zmieniasz synchronizację ustawień.", "Zmieniasz samą Ochronę ustawień.",
  ],
  pt: [
    "Confirmar alteração protegida", "Introduza a frase de confirmação exatamente como é apresentada.", "Introduza a palavra-passe da Proteção das definições.", "Confirmar alteração", "A confirmação não corresponde. Tente novamente.",
    "Está a alterar definições Focus protegidas.", "Está a alterar ou parar um bloqueio temporário ativo.", "Está a alterar ou desativar um agendamento ativo.", "Está a terminar uma sessão Focus ativa.", "Está a desativar a proteção do UnTrap.", "Está a importar ou repor definições protegidas.", "Está a alterar a sincronização das definições.", "Está a alterar a própria Proteção das definições.",
  ],
  ro: [
    "Confirmă modificarea protejată", "Tastează expresia de confirmare exact așa cum este afișată.", "Introdu parola pentru Protecția setărilor.", "Confirmă modificarea", "Confirmarea nu corespunde. Încearcă din nou.",
    "Modifici setările Focus protejate.", "Modifici sau oprești un blocaj temporar activ.", "Modifici sau dezactivezi un program activ.", "Închei o sesiune Focus activă.", "Dezactivezi protecția UnTrap.", "Imporți sau resetezi setări protejate.", "Modifici sincronizarea setărilor.", "Modifici însăși Protecția setărilor.",
  ],
  ru: [
    "Подтвердите защищённое изменение", "Введите фразу подтверждения точно как показано.", "Введите пароль Settings Protection.", "Подтвердить изменение", "Подтверждение не совпало. Попробуйте ещё раз.",
    "Вы изменяете защищённые Focus-настройки.", "Вы изменяете или останавливаете временную блокировку.", "Вы изменяете или отключаете активное расписание.", "Вы завершаете активную Focus-сессию.", "Вы отключаете защиту UnTrap.", "Вы импортируете или сбрасываете защищённые настройки.", "Вы изменяете синхронизацию настроек.", "Вы изменяете сам Settings Protection.",
  ],
  sk: [
    "Potvrďte chránenú zmenu", "Zadajte potvrdzovaciu frázu presne podľa zobrazenia.", "Zadajte heslo Ochrany nastavení.", "Potvrdiť zmenu", "Potvrdenie sa nezhoduje. Skúste to znova.",
    "Meníte chránené nastavenia Focus.", "Meníte alebo zastavujete aktívne dočasné blokovanie.", "Meníte alebo vypínate aktívny plán.", "Ukončujete aktívnu reláciu Focus.", "Vypínate ochranu UnTrap.", "Importujete alebo obnovujete chránené nastavenia.", "Meníte synchronizáciu nastavení.", "Meníte samotnú Ochranu nastavení.",
  ],
  es: [
    "Confirmar cambio protegido", "Escribe la frase de confirmación exactamente como se muestra.", "Introduce la contraseña de Protección de ajustes.", "Confirmar cambio", "La confirmación no coincide. Inténtalo de nuevo.",
    "Estás cambiando ajustes de Focus protegidos.", "Estás cambiando o deteniendo un bloqueo temporal activo.", "Estás cambiando o desactivando una programación activa.", "Estás finalizando una sesión de Focus activa.", "Estás desactivando la protección de UnTrap.", "Estás importando o restableciendo ajustes protegidos.", "Estás cambiando la sincronización de ajustes.", "Estás cambiando la propia Protección de ajustes.",
  ],
  sv: [
    "Bekräfta skyddad ändring", "Skriv bekräftelsefrasen exakt som den visas.", "Ange lösenordet för inställningsskydd.", "Bekräfta ändring", "Bekräftelsen stämde inte. Försök igen.",
    "Du ändrar skyddade Focus-inställningar.", "Du ändrar eller stoppar en aktiv tillfällig blockering.", "Du ändrar eller inaktiverar ett aktivt schema.", "Du avslutar en aktiv Focus-session.", "Du stänger av UnTrap-skyddet.", "Du importerar eller återställer skyddade inställningar.", "Du ändrar synkronisering av inställningar.", "Du ändrar själva inställningsskyddet.",
  ],
  th: [
    "ยืนยันการเปลี่ยนแปลงที่ป้องกันไว้", "พิมพ์วลียืนยันให้ตรงกับที่แสดงทุกประการ", "ป้อนรหัสผ่านการป้องกันการตั้งค่า", "ยืนยันการเปลี่ยนแปลง", "ข้อมูลยืนยันไม่ตรงกัน โปรดลองอีกครั้ง",
    "คุณกำลังเปลี่ยนการตั้งค่า Focus ที่ป้องกันไว้", "คุณกำลังเปลี่ยนหรือหยุดการบล็อกชั่วคราวที่ทำงานอยู่", "คุณกำลังเปลี่ยนหรือปิดใช้กำหนดการที่ทำงานอยู่", "คุณกำลังสิ้นสุดเซสชัน Focus ที่ทำงานอยู่", "คุณกำลังปิดการป้องกันของ UnTrap", "คุณกำลังนำเข้าหรือรีเซ็ตการตั้งค่าที่ป้องกันไว้", "คุณกำลังเปลี่ยนการซิงค์การตั้งค่า", "คุณกำลังเปลี่ยนการป้องกันการตั้งค่าเอง",
  ],
  tr: [
    "Korumalı değişikliği onayla", "Onay ifadesini gösterildiği biçimde eksiksiz yazın.", "Ayar Koruması parolanızı girin.", "Değişikliği Onayla", "Onay eşleşmedi. Tekrar deneyin.",
    "Korumalı Focus ayarlarını değiştiriyorsunuz.", "Etkin bir geçici engeli değiştiriyor veya durduruyorsunuz.", "Etkin bir programı değiştiriyor veya devre dışı bırakıyorsunuz.", "Etkin bir Focus oturumunu sonlandırıyorsunuz.", "UnTrap korumasını kapatıyorsunuz.", "Korumalı ayarları içe aktarıyor veya sıfırlıyorsunuz.", "Ayar eşitlemesini değiştiriyorsunuz.", "Ayar Korumasının kendisini değiştiriyorsunuz.",
  ],
  uk: [
    "Підтвердьте захищену зміну", "Введіть фразу підтвердження точно як показано.", "Введіть пароль Settings Protection.", "Підтвердити зміну", "Підтвердження не збіглося. Спробуйте ще раз.",
    "Ви змінюєте захищені Focus-налаштування.", "Ви змінюєте або зупиняєте тимчасове блокування.", "Ви змінюєте або вимикаєте активний розклад.", "Ви завершуєте активну Focus-сесію.", "Ви вимикаєте захист UnTrap.", "Ви імпортуєте або скидаєте захищені налаштування.", "Ви змінюєте синхронізацію налаштувань.", "Ви змінюєте сам Settings Protection.",
  ],
  vi: [
    "Xác nhận thay đổi được bảo vệ", "Nhập chính xác cụm từ xác nhận như được hiển thị.", "Nhập mật khẩu Bảo vệ cài đặt.", "Xác nhận thay đổi", "Nội dung xác nhận không khớp. Hãy thử lại.",
    "Bạn đang thay đổi cài đặt Focus được bảo vệ.", "Bạn đang thay đổi hoặc dừng một lệnh chặn tạm thời đang hoạt động.", "Bạn đang thay đổi hoặc tắt một lịch đang hoạt động.", "Bạn đang kết thúc một phiên Focus đang hoạt động.", "Bạn đang tắt tính năng bảo vệ của UnTrap.", "Bạn đang nhập hoặc đặt lại các cài đặt được bảo vệ.", "Bạn đang thay đổi tính năng đồng bộ cài đặt.", "Bạn đang thay đổi chính tính năng Bảo vệ cài đặt.",
  ],
});

const expiredValues = Object.freeze({
  ar: "لم يعد هذا التأكيد متاحًا. ألغِ العملية وحاول إجراء التغيير مرة أخرى.",
  ca: "Aquesta confirmació ja no està disponible. Cancel·la i torna a provar el canvi.",
  "zh-CN": "此确认已失效。请取消并重新尝试更改。",
  "zh-TW": "此確認已失效。請取消並重新嘗試變更。",
  hr: "Ova potvrda više nije dostupna. Otkažite i ponovno pokušajte promjenu.",
  cs: "Toto potvrzení již není dostupné. Zrušte ho a zkuste změnu znovu.",
  da: "Denne bekræftelse er ikke længere tilgængelig. Annuller, og prøv ændringen igen.",
  nl: "Deze bevestiging is niet meer beschikbaar. Annuleer en probeer de wijziging opnieuw.",
  en: "This confirmation is no longer available. Cancel and retry the change.",
  fi: "Tämä vahvistus ei ole enää käytettävissä. Peruuta ja yritä muutosta uudelleen.",
  fr: "Cette confirmation n’est plus disponible. Annulez et réessayez la modification.",
  de: "Diese Bestätigung ist nicht mehr verfügbar. Brich ab und versuche die Änderung erneut.",
  el: "Αυτή η επιβεβαίωση δεν είναι πλέον διαθέσιμη. Ακυρώστε και δοκιμάστε ξανά την αλλαγή.",
  he: "האישור הזה אינו זמין עוד. יש לבטל ולנסות שוב לבצע את השינוי.",
  hi: "यह पुष्टि अब उपलब्ध नहीं है। रद्द करें और बदलाव फिर से आज़माएँ।",
  hu: "Ez a megerősítés már nem érhető el. Mégse, majd próbáld újra a módosítást.",
  id: "Konfirmasi ini tidak lagi tersedia. Batalkan dan coba lagi perubahan tersebut.",
  it: "Questa conferma non è più disponibile. Annulla e riprova la modifica.",
  ja: "この確認は利用できなくなりました。キャンセルして変更をやり直してください。",
  ko: "이 확인은 더 이상 사용할 수 없습니다. 취소하고 변경을 다시 시도하세요.",
  ms: "Pengesahan ini tidak lagi tersedia. Batal dan cuba perubahan itu semula.",
  nb: "Denne bekreftelsen er ikke lenger tilgjengelig. Avbryt og prøv endringen på nytt.",
  pl: "To potwierdzenie nie jest już dostępne. Anuluj i spróbuj ponownie wprowadzić zmianę.",
  pt: "Esta confirmação já não está disponível. Cancele e tente a alteração novamente.",
  ro: "Această confirmare nu mai este disponibilă. Anulează și încearcă din nou modificarea.",
  ru: "Это подтверждение больше недоступно. Отмените действие и повторите изменение.",
  sk: "Toto potvrdenie už nie je dostupné. Zrušte ho a skúste zmenu znova.",
  es: "Esta confirmación ya no está disponible. Cancela y vuelve a intentar el cambio.",
  sv: "Den här bekräftelsen är inte längre tillgänglig. Avbryt och försök ändra igen.",
  th: "การยืนยันนี้ใช้ไม่ได้แล้ว ยกเลิกและลองเปลี่ยนแปลงอีกครั้ง",
  tr: "Bu onay artık kullanılamıyor. İptal edip değişikliği yeniden deneyin.",
  uk: "Це підтвердження більше недоступне. Скасуйте дію та повторіть зміну.",
  vi: "Xác nhận này không còn khả dụng. Hủy và thử thay đổi lại.",
});

function assertCompleteCatalog() {
  for (const locale of locales) {
    const values = translatedValues[locale];
    if (!Array.isArray(values) || values.length !== settingsProtectionConfirmationCopyKeys.length) {
      throw new Error(`Incomplete Settings Protection confirmation copy: ${locale}`);
    }
    values.forEach((value, index) => {
      if (typeof value !== "string" || value.trim() === "") {
        throw new Error(`Empty Settings Protection confirmation copy: ${locale}.${settingsProtectionConfirmationCopyKeys[index]}`);
      }
    });
    if (typeof expiredValues[locale] !== "string" || expiredValues[locale].trim() === "") {
      throw new Error(`Missing Settings Protection expired confirmation copy: ${locale}`);
    }
  }
}

assertCompleteCatalog();

function cancelText(locale) {
  const translation = getNamesObjectFromScreenTraslation(".cancel-button-text");
  const value = translation?.text?.[locale];
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`Missing Settings Protection cancel copy: ${locale}`);
  }
  return value;
}

export function getSettingsProtectionConfirmationCopy(locale) {
  const normalized = normalizeSupportedLocale(locale);
  if (!normalized) {
    throw new RangeError(`Unsupported Settings Protection confirmation locale: ${locale}`);
  }
  const values = translatedValues[normalized];
  const copy = Object.fromEntries(
    settingsProtectionConfirmationCopyKeys.map((key, index) => [key, values[index]]),
  );
  return Object.freeze({
    title: copy.title,
    phraseHint: normalized === "en" ? "Type the phrase below exactly." : copy.phraseHint,
    passwordHint: normalized === "en" ? "Enter your protection password." : copy.passwordHint,
    placeholderPhrase: normalized === "en" ? "Type the phrase above..." : copy.phraseHint,
    placeholderPassword: copy.passwordHint,
    cancel: cancelText(normalized),
    confirm: copy.confirm,
    wrong: copy.wrong,
    expired: expiredValues[normalized],
    actions: Object.freeze({
      focusSettings: copy.focusSettings,
      temporaryBlock: copy.temporaryBlock,
      schedule: copy.schedule,
      activeSession: copy.activeSession,
      disableUnTrap: copy.disableUnTrap,
      resetSettings: copy.resetSettings,
      cloudSync: copy.cloudSync,
      settingsProtection: copy.settingsProtection,
    }),
  });
}
