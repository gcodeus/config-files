import { normalizeSupportedLocale } from '../constants/locales.js';
import { getNamesObjectFromScreenTraslation } from '../scripts/screenTranslation.js';

// Context belongs to the requested consequence, never to the challenge shell.
const disableTitles = Object.freeze({
 ar:'تأكيد تعطيل UnTrap',ca:'Confirma la desactivació d’UnTrap','zh-CN':'确认停用 UnTrap','zh-TW':'確認停用 UnTrap',hr:'Potvrdite isključivanje UnTrapa',cs:'Potvrďte vypnutí UnTrap',da:'Bekræft deaktivering af UnTrap',nl:'Uitschakelen van UnTrap bevestigen',en:'Confirm disabling UnTrap',fi:'Vahvista UnTrapin poistaminen käytöstä',fr:'Confirmer la désactivation d’UnTrap',de:'Deaktivierung von UnTrap bestätigen',el:'Επιβεβαίωση απενεργοποίησης του UnTrap',he:'אישור השבתת UnTrap',hi:'UnTrap बंद करने की पुष्टि करें',hu:'UnTrap kikapcsolásának megerősítése',id:'Konfirmasi penonaktifan UnTrap',it:'Conferma la disattivazione di UnTrap',ja:'UnTrap の無効化を確認',ko:'UnTrap 비활성화 확인',ms:'Sahkan penyahaktifan UnTrap',nb:'Bekreft deaktivering av UnTrap',pl:'Potwierdź wyłączenie UnTrap',pt:'Confirmar a desativação do UnTrap',ro:'Confirmă dezactivarea UnTrap',ru:'Подтвердите отключение UnTrap',sk:'Potvrďte vypnutie UnTrap',es:'Confirmar la desactivación de UnTrap',sv:'Bekräfta inaktivering av UnTrap',th:'ยืนยันการปิดใช้งาน UnTrap',tr:'UnTrap devre dışı bırakmayı onayla',uk:'Підтвердьте вимкнення UnTrap',vi:'Xác nhận tắt UnTrap',
});

export function getProtectedChangeContext(locale, action) {
 if (action !== 'disableUnTrap') return null;
 const normalized = normalizeSupportedLocale(locale);
 return {title:disableTitles[normalized],actionLabel:getNamesObjectFromScreenTraslation('.disable-untrap-action').text[normalized]};
}
