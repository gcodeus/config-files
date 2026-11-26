const copy = {
  en: ['Show password', 'Hide password'], ar: ['إظهار كلمة المرور', 'إخفاء كلمة المرور'],
  ca: ['Mostra la contrasenya', 'Amaga la contrasenya'], 'zh-CN': ['显示密码', '隐藏密码'], 'zh-TW': ['顯示密碼', '隱藏密碼'],
  hr: ['Prikaži lozinku', 'Sakrij lozinku'], cs: ['Zobrazit heslo', 'Skrýt heslo'], da: ['Vis adgangskode', 'Skjul adgangskode'],
  nl: ['Wachtwoord tonen', 'Wachtwoord verbergen'], fi: ['Näytä salasana', 'Piilota salasana'], fr: ['Afficher le mot de passe', 'Masquer le mot de passe'],
  de: ['Passwort anzeigen', 'Passwort verbergen'], el: ['Εμφάνιση κωδικού', 'Απόκρυψη κωδικού'], he: ['הצגת סיסמה', 'הסתרת סיסמה'],
  hi: ['पासवर्ड दिखाएँ', 'पासवर्ड छिपाएँ'], hu: ['Jelszó megjelenítése', 'Jelszó elrejtése'], id: ['Tampilkan kata sandi', 'Sembunyikan kata sandi'],
  it: ['Mostra password', 'Nascondi password'], ja: ['パスワードを表示', 'パスワードを非表示'], ko: ['비밀번호 표시', '비밀번호 숨기기'],
  ms: ['Tunjukkan kata laluan', 'Sembunyikan kata laluan'], nb: ['Vis passord', 'Skjul passord'], pl: ['Pokaż hasło', 'Ukryj hasło'],
  pt: ['Mostrar senha', 'Ocultar senha'], ro: ['Afișează parola', 'Ascunde parola'], ru: ['Показать пароль', 'Скрыть пароль'],
  sk: ['Zobraziť heslo', 'Skryť heslo'], es: ['Mostrar contraseña', 'Ocultar contraseña'], sv: ['Visa lösenord', 'Dölj lösenord'],
  th: ['แสดงรหัสผ่าน', 'ซ่อนรหัสผ่าน'], tr: ['Parolayı göster', 'Parolayı gizle'], uk: ['Показати пароль', 'Приховати пароль'], vi: ['Hiện mật khẩu', 'Ẩn mật khẩu'],
};
export function passwordVisibilityCopy(locale = 'en') {
  const normalized = locale.replace('_', '-');
  return copy[normalized] || copy[normalized.split('-')[0]] || copy.en;
}
