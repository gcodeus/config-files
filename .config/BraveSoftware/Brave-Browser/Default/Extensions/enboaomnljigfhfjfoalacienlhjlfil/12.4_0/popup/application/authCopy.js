/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import "../../shared/uiLocalization.js";
import { locales, normalizeSupportedLocale } from "../constants/locales.js";
import {
  getLocalizedTextForLocale,
  getNamesObjectFromScreenTraslation,
} from "../scripts/screenTranslation.js";

export const authCopyKeys = Object.freeze([
  "invalidEmail", "passwordRequirements", "incorrectCredentials",
  "currentPasswordIncorrect", "accountExists", "actionUnavailable",
  "alreadyVerified", "verificationUnavailable", "returnSignIn",
  "signInUnavailable", "passwordUnchanged", "accountNotFound",
  "invalidCode", "expiredCode", "passwordUpdated", "genericError",
]);

const translatedValues = Object.freeze({
  ar: ["أدخل عنوان بريد إلكتروني صالحًا.", "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.", "البريد الإلكتروني أو كلمة المرور غير صحيحة.", "كلمة المرور الحالية غير صحيحة.", "يوجد حساب بهذا البريد الإلكتروني بالفعل.", "هذا الإجراء غير متاح مؤقتًا. حاول مرة أخرى.", "تم التحقق من هذا البريد الإلكتروني بالفعل.", "التحقق من البريد الإلكتروني غير متاح مؤقتًا. حاول مرة أخرى.", "عُد إلى تسجيل الدخول وحاول مرة أخرى.", "تسجيل الدخول غير متاح مؤقتًا. حاول مرة أخرى.", "يجب أن تختلف كلمة المرور الجديدة عن الحالية.", "لم يتم العثور على حساب المستخدم.", "رمز التحقق غير صالح.", "انتهت صلاحية رمز التحقق.", "تم تحديث كلمة المرور. سجّل الدخول مرة أخرى.", "حدث خطأ ما. حاول مرة أخرى."],
  ca: ["Introdueix una adreça electrònica vàlida.", "La contrasenya ha de tenir almenys 8 caràcters.", "L’adreça electrònica o la contrasenya són incorrectes.", "La contrasenya actual és incorrecta.", "Ja existeix un compte amb aquesta adreça.", "Aquesta acció no està disponible temporalment. Torna-ho a provar.", "Aquesta adreça electrònica ja està verificada.", "La verificació per correu no està disponible temporalment. Torna-ho a provar.", "Torna a iniciar la sessió i prova-ho de nou.", "L’inici de sessió no està disponible temporalment. Torna-ho a provar.", "La contrasenya nova ha de ser diferent de l’actual.", "No s’ha trobat el compte d’usuari.", "El codi de verificació no és vàlid.", "El codi de verificació ha caducat.", "S’ha actualitzat la contrasenya. Torna a iniciar la sessió.", "S’ha produït un error. Torna-ho a provar."],
  "zh-CN": ["请输入有效的电子邮件地址。", "密码必须至少包含 8 个字符。", "电子邮件地址或密码不正确。", "当前密码不正确。", "使用此电子邮件地址的账户已存在。", "此操作暂时不可用，请重试。", "此电子邮件地址已验证。", "电子邮件验证暂时不可用，请重试。", "请返回登录并重试。", "登录暂时不可用，请重试。", "新密码必须与当前密码不同。", "未找到用户账户。", "验证码无效。", "验证码已过期。", "密码已更新，请重新登录。", "出现问题，请重试。"],
  "zh-TW": ["請輸入有效的電子郵件地址。", "密碼必須至少包含 8 個字元。", "電子郵件地址或密碼不正確。", "目前的密碼不正確。", "使用此電子郵件地址的帳戶已存在。", "此操作暫時無法使用，請再試一次。", "此電子郵件地址已驗證。", "電子郵件驗證暫時無法使用，請再試一次。", "請返回登入並再試一次。", "登入暫時無法使用，請再試一次。", "新密碼必須與目前密碼不同。", "找不到使用者帳戶。", "驗證碼無效。", "驗證碼已過期。", "密碼已更新，請重新登入。", "發生問題，請再試一次。"],
  hr: ["Unesite valjanu adresu e-pošte.", "Lozinka mora sadržavati najmanje 8 znakova.", "Adresa e-pošte ili lozinka nisu točni.", "Trenutačna lozinka nije točna.", "Račun s ovom adresom e-pošte već postoji.", "Ova radnja trenutačno nije dostupna. Pokušajte ponovno.", "Ova adresa e-pošte već je potvrđena.", "Potvrda e-pošte trenutačno nije dostupna. Pokušajte ponovno.", "Vratite se na prijavu i pokušajte ponovno.", "Prijava trenutačno nije dostupna. Pokušajte ponovno.", "Nova lozinka mora se razlikovati od trenutačne.", "Korisnički račun nije pronađen.", "Kod za potvrdu nije valjan.", "Kod za potvrdu je istekao.", "Lozinka je ažurirana. Prijavite se ponovno.", "Nešto nije u redu. Pokušajte ponovno."],
  cs: ["Zadejte platnou e-mailovou adresu.", "Heslo musí mít alespoň 8 znaků.", "E-mail nebo heslo nejsou správné.", "Aktuální heslo není správné.", "Účet s tímto e-mailem již existuje.", "Tato akce je dočasně nedostupná. Zkuste to znovu.", "Tento e-mail je již ověřen.", "Ověření e-mailu je dočasně nedostupné. Zkuste to znovu.", "Vraťte se k přihlášení a zkuste to znovu.", "Přihlášení je dočasně nedostupné. Zkuste to znovu.", "Nové heslo se musí lišit od aktuálního.", "Uživatelský účet nebyl nalezen.", "Neplatný ověřovací kód.", "Platnost ověřovacího kódu vypršela.", "Heslo bylo aktualizováno. Přihlaste se znovu.", "Něco se pokazilo. Zkuste to znovu."],
  da: ["Indtast en gyldig mailadresse.", "Adgangskoden skal indeholde mindst 8 tegn.", "Mailadressen eller adgangskoden er forkert.", "Den nuværende adgangskode er forkert.", "Der findes allerede en konto med denne mailadresse.", "Denne handling er midlertidigt utilgængelig. Prøv igen.", "Denne mailadresse er allerede bekræftet.", "Mailbekræftelse er midlertidigt utilgængelig. Prøv igen.", "Gå tilbage til login, og prøv igen.", "Login er midlertidigt utilgængeligt. Prøv igen.", "Den nye adgangskode skal være forskellig fra den nuværende.", "Brugerkontoen blev ikke fundet.", "Ugyldig bekræftelseskode.", "Bekræftelseskoden er udløbet.", "Adgangskoden er opdateret. Log ind igen.", "Noget gik galt. Prøv igen."],
  nl: ["Voer een geldig e-mailadres in.", "Het wachtwoord moet minstens 8 tekens bevatten.", "Het e-mailadres of wachtwoord is onjuist.", "Het huidige wachtwoord is onjuist.", "Er bestaat al een account met dit e-mailadres.", "Deze actie is tijdelijk niet beschikbaar. Probeer het opnieuw.", "Dit e-mailadres is al geverifieerd.", "E-mailverificatie is tijdelijk niet beschikbaar. Probeer het opnieuw.", "Ga terug naar aanmelden en probeer het opnieuw.", "Aanmelden is tijdelijk niet beschikbaar. Probeer het opnieuw.", "Het nieuwe wachtwoord moet verschillen van het huidige.", "Het gebruikersaccount is niet gevonden.", "Ongeldige verificatiecode.", "De verificatiecode is verlopen.", "Het wachtwoord is bijgewerkt. Meld u opnieuw aan.", "Er is iets misgegaan. Probeer het opnieuw."],
  en: ["Enter a valid email address.", "Password must contain at least 8 characters.", "Incorrect email or password.", "Current password is incorrect.", "An account with this email already exists.", "This action is temporarily unavailable. Please try again.", "This email is already verified.", "Email verification is temporarily unavailable. Please try again.", "Return to sign in and try again.", "Sign in is temporarily unavailable. Please try again.", "The new password must be different from the current password.", "User account was not found.", "Invalid verification code.", "Verification code expired.", "Password updated. Please sign in again.", "Something went wrong. Please try again."],
  fi: ["Anna kelvollinen sähköpostiosoite.", "Salasanassa on oltava vähintään 8 merkkiä.", "Sähköpostiosoite tai salasana on virheellinen.", "Nykyinen salasana on virheellinen.", "Tällä sähköpostiosoitteella on jo tili.", "Tämä toiminto ei ole tilapäisesti käytettävissä. Yritä uudelleen.", "Tämä sähköpostiosoite on jo vahvistettu.", "Sähköpostin vahvistus ei ole tilapäisesti käytettävissä. Yritä uudelleen.", "Palaa kirjautumiseen ja yritä uudelleen.", "Kirjautuminen ei ole tilapäisesti käytettävissä. Yritä uudelleen.", "Uuden salasanan on oltava eri kuin nykyinen.", "Käyttäjätiliä ei löytynyt.", "Virheellinen vahvistuskoodi.", "Vahvistuskoodi on vanhentunut.", "Salasana päivitettiin. Kirjaudu uudelleen.", "Jokin meni pieleen. Yritä uudelleen."],
  fr: ["Saisissez une adresse e-mail valide.", "Le mot de passe doit comporter au moins 8 caractères.", "L’adresse e-mail ou le mot de passe est incorrect.", "Le mot de passe actuel est incorrect.", "Un compte existe déjà avec cette adresse e-mail.", "Cette action est temporairement indisponible. Réessayez.", "Cette adresse e-mail est déjà vérifiée.", "La vérification de l’e-mail est temporairement indisponible. Réessayez.", "Revenez à la connexion et réessayez.", "La connexion est temporairement indisponible. Réessayez.", "Le nouveau mot de passe doit être différent de l’actuel.", "Le compte utilisateur est introuvable.", "Code de vérification non valide.", "Le code de vérification a expiré.", "Mot de passe mis à jour. Reconnectez-vous.", "Un problème est survenu. Réessayez."],
  de: ["Gib eine gültige E-Mail-Adresse ein.", "Das Passwort muss mindestens 8 Zeichen enthalten.", "E-Mail-Adresse oder Passwort ist falsch.", "Das aktuelle Passwort ist falsch.", "Für diese E-Mail-Adresse besteht bereits ein Konto.", "Diese Aktion ist vorübergehend nicht verfügbar. Versuche es erneut.", "Diese E-Mail-Adresse ist bereits bestätigt.", "Die E-Mail-Bestätigung ist vorübergehend nicht verfügbar. Versuche es erneut.", "Kehre zur Anmeldung zurück und versuche es erneut.", "Die Anmeldung ist vorübergehend nicht verfügbar. Versuche es erneut.", "Das neue Passwort muss sich vom aktuellen unterscheiden.", "Das Benutzerkonto wurde nicht gefunden.", "Ungültiger Bestätigungscode.", "Der Bestätigungscode ist abgelaufen.", "Passwort aktualisiert. Melde dich erneut an.", "Etwas ist schiefgelaufen. Versuche es erneut."],
  el: ["Εισαγάγετε μια έγκυρη διεύθυνση email.", "Ο κωδικός πρόσβασης πρέπει να έχει τουλάχιστον 8 χαρακτήρες.", "Το email ή ο κωδικός πρόσβασης είναι λάθος.", "Ο τρέχων κωδικός πρόσβασης είναι λάθος.", "Υπάρχει ήδη λογαριασμός με αυτό το email.", "Αυτή η ενέργεια δεν είναι προσωρινά διαθέσιμη. Δοκιμάστε ξανά.", "Αυτό το email έχει ήδη επαληθευτεί.", "Η επαλήθευση email δεν είναι προσωρινά διαθέσιμη. Δοκιμάστε ξανά.", "Επιστρέψτε στη σύνδεση και δοκιμάστε ξανά.", "Η σύνδεση δεν είναι προσωρινά διαθέσιμη. Δοκιμάστε ξανά.", "Ο νέος κωδικός πρέπει να διαφέρει από τον τρέχοντα.", "Ο λογαριασμός χρήστη δεν βρέθηκε.", "Μη έγκυρος κωδικός επαλήθευσης.", "Ο κωδικός επαλήθευσης έληξε.", "Ο κωδικός ενημερώθηκε. Συνδεθείτε ξανά.", "Κάτι πήγε στραβά. Δοκιμάστε ξανά."],
  he: ["הזינו כתובת אימייל תקינה.", "הסיסמה חייבת להכיל לפחות 8 תווים.", "כתובת האימייל או הסיסמה שגויות.", "הסיסמה הנוכחית שגויה.", "כבר קיים חשבון עם כתובת האימייל הזו.", "הפעולה אינה זמינה זמנית. נסו שוב.", "כתובת האימייל הזו כבר אומתה.", "אימות האימייל אינו זמין זמנית. נסו שוב.", "חזרו למסך הכניסה ונסו שוב.", "הכניסה אינה זמינה זמנית. נסו שוב.", "הסיסמה החדשה חייבת להיות שונה מהנוכחית.", "חשבון המשתמש לא נמצא.", "קוד האימות אינו תקין.", "פג תוקפו של קוד האימות.", "הסיסמה עודכנה. היכנסו שוב.", "משהו השתבש. נסו שוב."],
  hi: ["मान्य ईमेल पता दर्ज करें।", "पासवर्ड में कम से कम 8 अक्षर होने चाहिए।", "ईमेल या पासवर्ड गलत है।", "वर्तमान पासवर्ड गलत है।", "इस ईमेल से एक खाता पहले से मौजूद है।", "यह कार्रवाई अभी उपलब्ध नहीं है। फिर से कोशिश करें।", "यह ईमेल पहले ही सत्यापित है।", "ईमेल सत्यापन अभी उपलब्ध नहीं है। फिर से कोशिश करें।", "साइन इन पर वापस जाएँ और फिर कोशिश करें।", "साइन इन अभी उपलब्ध नहीं है। फिर से कोशिश करें।", "नया पासवर्ड वर्तमान पासवर्ड से अलग होना चाहिए।", "उपयोगकर्ता खाता नहीं मिला।", "सत्यापन कोड मान्य नहीं है।", "सत्यापन कोड की समय-सीमा समाप्त हो गई।", "पासवर्ड अपडेट हो गया। फिर से साइन इन करें।", "कुछ गलत हुआ। फिर से कोशिश करें।"],
  hu: ["Adj meg egy érvényes e-mail-címet.", "A jelszónak legalább 8 karakterből kell állnia.", "Helytelen e-mail-cím vagy jelszó.", "A jelenlegi jelszó helytelen.", "Ezzel az e-mail-címmel már létezik fiók.", "Ez a művelet átmenetileg nem érhető el. Próbáld újra.", "Ez az e-mail-cím már ellenőrizve van.", "Az e-mail-ellenőrzés átmenetileg nem érhető el. Próbáld újra.", "Térj vissza a bejelentkezéshez, és próbáld újra.", "A bejelentkezés átmenetileg nem érhető el. Próbáld újra.", "Az új jelszónak különböznie kell a jelenlegitől.", "A felhasználói fiók nem található.", "Érvénytelen ellenőrző kód.", "Az ellenőrző kód lejárt.", "A jelszó frissítve. Jelentkezz be újra.", "Hiba történt. Próbáld újra."],
  id: ["Masukkan alamat email yang valid.", "Kata sandi harus berisi setidaknya 8 karakter.", "Email atau kata sandi salah.", "Kata sandi saat ini salah.", "Akun dengan email ini sudah ada.", "Tindakan ini sementara tidak tersedia. Coba lagi.", "Email ini sudah diverifikasi.", "Verifikasi email sementara tidak tersedia. Coba lagi.", "Kembali untuk masuk dan coba lagi.", "Masuk sementara tidak tersedia. Coba lagi.", "Kata sandi baru harus berbeda dari kata sandi saat ini.", "Akun pengguna tidak ditemukan.", "Kode verifikasi tidak valid.", "Kode verifikasi telah kedaluwarsa.", "Kata sandi diperbarui. Silakan masuk lagi.", "Terjadi kesalahan. Coba lagi."],
  it: ["Inserisci un indirizzo email valido.", "La password deve contenere almeno 8 caratteri.", "Email o password errate.", "La password attuale non è corretta.", "Esiste già un account con questa email.", "Questa azione è temporaneamente non disponibile. Riprova.", "Questa email è già verificata.", "La verifica dell’email è temporaneamente non disponibile. Riprova.", "Torna all’accesso e riprova.", "L’accesso è temporaneamente non disponibile. Riprova.", "La nuova password deve essere diversa da quella attuale.", "Account utente non trovato.", "Codice di verifica non valido.", "Il codice di verifica è scaduto.", "Password aggiornata. Accedi di nuovo.", "Qualcosa è andato storto. Riprova."],
  ja: ["有効なメールアドレスを入力してください。", "パスワードは 8 文字以上にしてください。", "メールアドレスまたはパスワードが正しくありません。", "現在のパスワードが正しくありません。", "このメールアドレスのアカウントは既に存在します。", "この操作は一時的に利用できません。もう一度お試しください。", "このメールアドレスは既に確認済みです。", "メール確認は一時的に利用できません。もう一度お試しください。", "ログインに戻って、もう一度お試しください。", "ログインは一時的に利用できません。もう一度お試しください。", "新しいパスワードは現在のパスワードと異なるものにしてください。", "ユーザーアカウントが見つかりません。", "確認コードが無効です。", "確認コードの有効期限が切れました。", "パスワードを更新しました。もう一度ログインしてください。", "問題が発生しました。もう一度お試しください。"],
  ko: ["올바른 이메일 주소를 입력하세요.", "비밀번호는 8자 이상이어야 합니다.", "이메일 또는 비밀번호가 올바르지 않습니다.", "현재 비밀번호가 올바르지 않습니다.", "이 이메일을 사용하는 계정이 이미 있습니다.", "이 작업은 일시적으로 사용할 수 없습니다. 다시 시도하세요.", "이 이메일은 이미 인증되었습니다.", "이메일 인증을 일시적으로 사용할 수 없습니다. 다시 시도하세요.", "로그인으로 돌아가 다시 시도하세요.", "로그인을 일시적으로 사용할 수 없습니다. 다시 시도하세요.", "새 비밀번호는 현재 비밀번호와 달라야 합니다.", "사용자 계정을 찾을 수 없습니다.", "인증 코드가 올바르지 않습니다.", "인증 코드가 만료되었습니다.", "비밀번호가 업데이트되었습니다. 다시 로그인하세요.", "문제가 발생했습니다. 다시 시도하세요."],
  ms: ["Masukkan alamat e-mel yang sah.", "Kata laluan mesti mengandungi sekurang-kurangnya 8 aksara.", "E-mel atau kata laluan tidak betul.", "Kata laluan semasa tidak betul.", "Akaun dengan e-mel ini sudah wujud.", "Tindakan ini tidak tersedia buat sementara waktu. Cuba lagi.", "E-mel ini sudah disahkan.", "Pengesahan e-mel tidak tersedia buat sementara waktu. Cuba lagi.", "Kembali untuk log masuk dan cuba lagi.", "Log masuk tidak tersedia buat sementara waktu. Cuba lagi.", "Kata laluan baharu mesti berbeza daripada kata laluan semasa.", "Akaun pengguna tidak ditemui.", "Kod pengesahan tidak sah.", "Kod pengesahan telah tamat tempoh.", "Kata laluan dikemas kini. Sila log masuk semula.", "Sesuatu telah berlaku. Cuba lagi."],
  nb: ["Skriv inn en gyldig e-postadresse.", "Passordet må inneholde minst 8 tegn.", "E-postadressen eller passordet er feil.", "Det nåværende passordet er feil.", "Det finnes allerede en konto med denne e-postadressen.", "Denne handlingen er midlertidig utilgjengelig. Prøv igjen.", "Denne e-postadressen er allerede bekreftet.", "E-postbekreftelse er midlertidig utilgjengelig. Prøv igjen.", "Gå tilbake til innlogging og prøv igjen.", "Innlogging er midlertidig utilgjengelig. Prøv igjen.", "Det nye passordet må være forskjellig fra det nåværende.", "Brukerkontoen ble ikke funnet.", "Ugyldig bekreftelseskode.", "Bekreftelseskoden er utløpt.", "Passordet er oppdatert. Logg inn på nytt.", "Noe gikk galt. Prøv igjen."],
  pl: ["Wpisz prawidłowy adres e-mail.", "Hasło musi zawierać co najmniej 8 znaków.", "Adres e-mail lub hasło są nieprawidłowe.", "Bieżące hasło jest nieprawidłowe.", "Konto z tym adresem e-mail już istnieje.", "Ta czynność jest chwilowo niedostępna. Spróbuj ponownie.", "Ten adres e-mail został już zweryfikowany.", "Weryfikacja e-mail jest chwilowo niedostępna. Spróbuj ponownie.", "Wróć do logowania i spróbuj ponownie.", "Logowanie jest chwilowo niedostępne. Spróbuj ponownie.", "Nowe hasło musi różnić się od bieżącego.", "Nie znaleziono konta użytkownika.", "Nieprawidłowy kod weryfikacyjny.", "Kod weryfikacyjny wygasł.", "Hasło zostało zaktualizowane. Zaloguj się ponownie.", "Coś poszło nie tak. Spróbuj ponownie."],
  pt: ["Introduza um endereço de e-mail válido.", "A palavra-passe deve ter pelo menos 8 caracteres.", "O e-mail ou a palavra-passe está incorreto.", "A palavra-passe atual está incorreta.", "Já existe uma conta com este e-mail.", "Esta ação está temporariamente indisponível. Tente novamente.", "Este e-mail já foi verificado.", "A verificação de e-mail está temporariamente indisponível. Tente novamente.", "Volte ao início de sessão e tente novamente.", "O início de sessão está temporariamente indisponível. Tente novamente.", "A nova palavra-passe deve ser diferente da atual.", "A conta de utilizador não foi encontrada.", "Código de verificação inválido.", "O código de verificação expirou.", "Palavra-passe atualizada. Inicie sessão novamente.", "Ocorreu um erro. Tente novamente."],
  ro: ["Introdu o adresă de e-mail validă.", "Parola trebuie să conțină cel puțin 8 caractere.", "Adresa de e-mail sau parola este incorectă.", "Parola actuală este incorectă.", "Există deja un cont cu această adresă de e-mail.", "Această acțiune este temporar indisponibilă. Încearcă din nou.", "Această adresă de e-mail este deja verificată.", "Verificarea e-mailului este temporar indisponibilă. Încearcă din nou.", "Revino la autentificare și încearcă din nou.", "Autentificarea este temporar indisponibilă. Încearcă din nou.", "Parola nouă trebuie să fie diferită de cea actuală.", "Contul de utilizator nu a fost găsit.", "Cod de verificare nevalid.", "Codul de verificare a expirat.", "Parola a fost actualizată. Autentifică-te din nou.", "Ceva nu a funcționat. Încearcă din nou."],
  ru: ["Введите корректный адрес электронной почты.", "Пароль должен содержать не менее 8 символов.", "Неверный адрес электронной почты или пароль.", "Текущий пароль указан неверно.", "Аккаунт с таким адресом уже существует.", "Это действие временно недоступно. Попробуйте ещё раз.", "Этот адрес электронной почты уже подтверждён.", "Подтверждение электронной почты временно недоступно. Попробуйте ещё раз.", "Вернитесь к входу и попробуйте ещё раз.", "Вход временно недоступен. Попробуйте ещё раз.", "Новый пароль должен отличаться от текущего.", "Аккаунт пользователя не найден.", "Неверный код подтверждения.", "Срок действия кода подтверждения истёк.", "Пароль обновлён. Войдите снова.", "Что-то пошло не так. Попробуйте ещё раз."],
  sk: ["Zadajte platnú e-mailovú adresu.", "Heslo musí obsahovať aspoň 8 znakov.", "E-mail alebo heslo nie sú správne.", "Aktuálne heslo nie je správne.", "Účet s týmto e-mailom už existuje.", "Táto akcia je dočasne nedostupná. Skúste to znova.", "Tento e-mail už bol overený.", "Overenie e-mailu je dočasne nedostupné. Skúste to znova.", "Vráťte sa na prihlásenie a skúste to znova.", "Prihlásenie je dočasne nedostupné. Skúste to znova.", "Nové heslo musí byť odlišné od aktuálneho.", "Používateľský účet sa nenašiel.", "Neplatný overovací kód.", "Platnosť overovacieho kódu vypršala.", "Heslo bolo aktualizované. Prihláste sa znova.", "Niečo sa pokazilo. Skúste to znova."],
  es: ["Introduce una dirección de correo válida.", "La contraseña debe tener al menos 8 caracteres.", "El correo o la contraseña son incorrectos.", "La contraseña actual es incorrecta.", "Ya existe una cuenta con este correo.", "Esta acción no está disponible temporalmente. Inténtalo de nuevo.", "Este correo ya está verificado.", "La verificación del correo no está disponible temporalmente. Inténtalo de nuevo.", "Vuelve al inicio de sesión e inténtalo de nuevo.", "El inicio de sesión no está disponible temporalmente. Inténtalo de nuevo.", "La nueva contraseña debe ser diferente de la actual.", "No se encontró la cuenta de usuario.", "Código de verificación no válido.", "El código de verificación ha caducado.", "Contraseña actualizada. Inicia sesión de nuevo.", "Algo salió mal. Inténtalo de nuevo."],
  sv: ["Ange en giltig e-postadress.", "Lösenordet måste innehålla minst 8 tecken.", "E-postadressen eller lösenordet är fel.", "Det nuvarande lösenordet är fel.", "Det finns redan ett konto med den här e-postadressen.", "Den här åtgärden är tillfälligt otillgänglig. Försök igen.", "Den här e-postadressen är redan verifierad.", "E-postverifiering är tillfälligt otillgänglig. Försök igen.", "Gå tillbaka till inloggningen och försök igen.", "Inloggning är tillfälligt otillgänglig. Försök igen.", "Det nya lösenordet måste skilja sig från det nuvarande.", "Användarkontot hittades inte.", "Ogiltig verifieringskod.", "Verifieringskoden har upphört att gälla.", "Lösenordet har uppdaterats. Logga in igen.", "Något gick fel. Försök igen."],
  th: ["ป้อนที่อยู่อีเมลที่ถูกต้อง", "รหัสผ่านต้องมีอย่างน้อย 8 อักขระ", "อีเมลหรือรหัสผ่านไม่ถูกต้อง", "รหัสผ่านปัจจุบันไม่ถูกต้อง", "มีบัญชีที่ใช้อีเมลนี้อยู่แล้ว", "การดำเนินการนี้ไม่พร้อมใช้งานชั่วคราว โปรดลองอีกครั้ง", "อีเมลนี้ได้รับการยืนยันแล้ว", "การยืนยันอีเมลไม่พร้อมใช้งานชั่วคราว โปรดลองอีกครั้ง", "กลับไปลงชื่อเข้าใช้แล้วลองอีกครั้ง", "การลงชื่อเข้าใช้ไม่พร้อมใช้งานชั่วคราว โปรดลองอีกครั้ง", "รหัสผ่านใหม่ต้องแตกต่างจากรหัสผ่านปัจจุบัน", "ไม่พบบัญชีผู้ใช้", "รหัสยืนยันไม่ถูกต้อง", "รหัสยืนยันหมดอายุแล้ว", "อัปเดตรหัสผ่านแล้ว โปรดลงชื่อเข้าใช้อีกครั้ง", "เกิดข้อผิดพลาด โปรดลองอีกครั้ง"],
  tr: ["Geçerli bir e-posta adresi girin.", "Parola en az 8 karakter içermelidir.", "E-posta veya parola yanlış.", "Mevcut parola yanlış.", "Bu e-postayla bir hesap zaten var.", "Bu işlem geçici olarak kullanılamıyor. Tekrar deneyin.", "Bu e-posta zaten doğrulandı.", "E-posta doğrulaması geçici olarak kullanılamıyor. Tekrar deneyin.", "Oturum açma ekranına dönüp tekrar deneyin.", "Oturum açma geçici olarak kullanılamıyor. Tekrar deneyin.", "Yeni parola mevcut paroladan farklı olmalıdır.", "Kullanıcı hesabı bulunamadı.", "Geçersiz doğrulama kodu.", "Doğrulama kodunun süresi doldu.", "Parola güncellendi. Tekrar oturum açın.", "Bir sorun oluştu. Tekrar deneyin."],
  uk: ["Введіть коректну адресу електронної пошти.", "Пароль має містити щонайменше 8 символів.", "Неправильна адреса електронної пошти або пароль.", "Поточний пароль указано неправильно.", "Обліковий запис із такою адресою вже існує.", "Ця дія тимчасово недоступна. Спробуйте ще раз.", "Цю адресу електронної пошти вже підтверджено.", "Підтвердження електронної пошти тимчасово недоступне. Спробуйте ще раз.", "Поверніться до входу та спробуйте ще раз.", "Вхід тимчасово недоступний. Спробуйте ще раз.", "Новий пароль має відрізнятися від поточного.", "Обліковий запис користувача не знайдено.", "Неправильний код підтвердження.", "Термін дії коду підтвердження минув.", "Пароль оновлено. Увійдіть знову.", "Щось пішло не так. Спробуйте ще раз."],
  vi: ["Nhập địa chỉ email hợp lệ.", "Mật khẩu phải có ít nhất 8 ký tự.", "Email hoặc mật khẩu không đúng.", "Mật khẩu hiện tại không đúng.", "Đã có tài khoản dùng email này.", "Hành động này tạm thời không khả dụng. Hãy thử lại.", "Email này đã được xác minh.", "Tính năng xác minh email tạm thời không khả dụng. Hãy thử lại.", "Quay lại đăng nhập và thử lại.", "Tính năng đăng nhập tạm thời không khả dụng. Hãy thử lại.", "Mật khẩu mới phải khác mật khẩu hiện tại.", "Không tìm thấy tài khoản người dùng.", "Mã xác minh không hợp lệ.", "Mã xác minh đã hết hạn.", "Đã cập nhật mật khẩu. Hãy đăng nhập lại.", "Đã xảy ra lỗi. Hãy thử lại."],
});

for (const locale of locales) {
  if (translatedValues[locale]?.length !== authCopyKeys.length) {
    throw new RangeError(`Incomplete account message catalog: ${locale}`);
  }
}

const codeToKey = Object.freeze({
  invalid_email: "invalidEmail",
  invalid_new_password: "passwordRequirements",
  invalid_credentials: "incorrectCredentials",
  invalid_current_password: "currentPasswordIncorrect",
  account_already_exists: "accountExists",
  email_already_verified: "alreadyVerified",
  verification_delivery_unavailable: "verificationUnavailable",
  verification_reauthentication_required: "returnSignIn",
  user_auth_v2_not_configured: "signInUnavailable",
  user_auth_v2_disabled: "signInUnavailable",
  user_auth_http_404: "signInUnavailable",
  user_auth_unavailable: "signInUnavailable",
  user_auth_invalid_response: "signInUnavailable",
  password_unchanged: "passwordUnchanged",
  user_not_found: "accountNotFound",
  verification_code_invalid: "invalidCode",
  verification_code_expired: "expiredCode",
});

const unavailableCodes = new Set([
  "signup_unavailable", "password_reset_unavailable",
  "account_update_unavailable", "account_delete_unavailable",
]);
const rateLimitedCodes = new Set([
  "login_rate_limited", "verification_resend_rate_limited",
  "verification_rate_limited",
]);

function localizedLegacy(selector, locale) {
  const translation = getNamesObjectFromScreenTraslation(selector);
  return getLocalizedTextForLocale(translation?.text, locale);
}

export function getAuthCopy(locale) {
  const normalized = normalizeSupportedLocale(locale);
  if (!normalized) {
    throw new RangeError(`Unsupported account message locale: ${locale}`);
  }
  return Object.freeze({
    ...Object.fromEntries(authCopyKeys.map(
      (key, index) => [key, translatedValues[normalized][index]],
    )),
    passwordMismatch: localizedLegacy(
      ".auth-password-mismatch",
      normalized,
    ),
  });
}

export function getAuthErrorMessage(code, locale) {
  const normalized = normalizeSupportedLocale(locale);
  if (!normalized) {
    throw new RangeError(`Unsupported account message locale: ${locale}`);
  }
  const copy = getAuthCopy(normalized);
  if (rateLimitedCodes.has(code)) {
    return globalThis.UnTrapUiCopy.messages[normalized][
      "summary.error.tooManyRequests"
    ];
  }
  if (code === "user_auth_timeout") {
    return globalThis.UnTrapUiCopy.messages[normalized]["summary.error.timeout"];
  }
  if (code === "verification_unavailable") return copy.verificationUnavailable;
  if (unavailableCodes.has(code)) return copy.actionUnavailable;
  return copy[codeToKey[code]] ?? copy.genericError;
}
