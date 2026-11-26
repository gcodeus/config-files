/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

import { scheduleValidationCodes } from "../../shared/schedule/scheduleValidation.js";
import {
  locales,
  normalizeSupportedLocale,
} from "../constants/locales.js";

export const scheduleValidationCopyKeys = Object.freeze([
  scheduleValidationCodes.invalidGroups,
  scheduleValidationCodes.invalidDays,
  scheduleValidationCodes.invalidIntervals,
  scheduleValidationCodes.zeroDuration,
  scheduleValidationCodes.overlappingIntervals,
  "unknown",
]);

const translatedValues = Object.freeze({
  ar: Object.freeze([
    "أضف مجموعة فواصل زمنية واحدة على الأقل.",
    "حدد يومًا صالحًا واحدًا على الأقل في كل فاصل.",
    "أضف نطاقًا زمنيًا صالحًا واحدًا على الأقل في كل فاصل.",
    "يجب أن يختلف وقت البدء عن وقت الانتهاء.",
    "لا يمكن أن تتداخل النطاقات الزمنية في اليوم نفسه.",
    "تعذر حفظ هذا الجدول. تحقق من الأيام والفواصل المحددة.",
  ]),
  ca: Object.freeze([
    "Afegeix almenys un grup d’intervals.",
    "Selecciona almenys un dia vàlid a cada interval.",
    "Afegeix almenys una franja horària vàlida a cada interval.",
    "L’hora d’inici i de finalització han de ser diferents.",
    "Les franges horàries del mateix dia no es poden solapar.",
    "No s’ha pogut desar la programació. Comprova els dies i els intervals seleccionats.",
  ]),
  "zh-CN": Object.freeze([
    "请至少添加一个时间段组。",
    "请为每个时间段至少选择一个有效日期。",
    "请在每个时间段中至少添加一个有效时间范围。",
    "开始时间和结束时间必须不同。",
    "同一天的时间范围不能重叠。",
    "无法保存此计划。请检查所选日期和时间段。",
  ]),
  "zh-TW": Object.freeze([
    "請至少新增一個時段群組。",
    "請為每個時段至少選擇一個有效日期。",
    "請在每個時段中至少新增一個有效時間範圍。",
    "開始時間和結束時間必須不同。",
    "同一天的時間範圍不能重疊。",
    "無法儲存此排程。請檢查所選日期和時段。",
  ]),
  hr: Object.freeze([
    "Dodajte barem jednu grupu intervala.",
    "Odaberite barem jedan valjani dan u svakom intervalu.",
    "Dodajte barem jedan valjani vremenski raspon u svakom intervalu.",
    "Vrijeme početka i završetka mora se razlikovati.",
    "Vremenski rasponi istog dana ne smiju se preklapati.",
    "Nije moguće spremiti ovaj raspored. Provjerite odabrane dane i intervale.",
  ]),
  cs: Object.freeze([
    "Přidejte alespoň jednu skupinu intervalů.",
    "V každém intervalu vyberte alespoň jeden platný den.",
    "Do každého intervalu přidejte alespoň jeden platný časový rozsah.",
    "Čas začátku a konce se musí lišit.",
    "Časové rozsahy ve stejném dni se nesmí překrývat.",
    "Tento plán nelze uložit. Zkontrolujte vybrané dny a intervaly.",
  ]),
  da: Object.freeze([
    "Tilføj mindst én intervalgruppe.",
    "Vælg mindst én gyldig dag i hvert interval.",
    "Tilføj mindst ét gyldigt tidsrum i hvert interval.",
    "Start- og sluttidspunktet skal være forskellige.",
    "Tidsrum på samme dag må ikke overlappe hinanden.",
    "Tidsplanen kunne ikke gemmes. Kontrollér de valgte dage og intervaller.",
  ]),
  nl: Object.freeze([
    "Voeg ten minste één intervalgroep toe.",
    "Selecteer in elk interval ten minste één geldige dag.",
    "Voeg in elk interval ten minste één geldig tijdsbereik toe.",
    "De begin- en eindtijd moeten verschillend zijn.",
    "Tijdsbereiken op dezelfde dag mogen elkaar niet overlappen.",
    "Dit schema kan niet worden opgeslagen. Controleer de geselecteerde dagen en intervallen.",
  ]),
  en: Object.freeze([
    "Add at least one interval group.",
    "Select at least one valid day in every interval.",
    "Select both a start and end time.",
    "Start and end times must be different.",
    "This time range overlaps another range.",
    "Check this time range.",
  ]),
  fi: Object.freeze([
    "Lisää vähintään yksi aikaväliryhmä.",
    "Valitse jokaisessa aikavälissä vähintään yksi kelvollinen päivä.",
    "Lisää jokaiseen aikaväliin vähintään yksi kelvollinen ajanjakso.",
    "Aloitus- ja lopetusajan on oltava eri.",
    "Saman päivän ajanjaksot eivät saa olla päällekkäisiä.",
    "Aikataulua ei voi tallentaa. Tarkista valitut päivät ja aikavälit.",
  ]),
  fr: Object.freeze([
    "Ajoutez au moins un groupe d’intervalles.",
    "Sélectionnez au moins un jour valide dans chaque intervalle.",
    "Ajoutez au moins une plage horaire valide dans chaque intervalle.",
    "Les heures de début et de fin doivent être différentes.",
    "Les plages horaires d’un même jour ne peuvent pas se chevaucher.",
    "Impossible d’enregistrer cette programmation. Vérifiez les jours et les intervalles sélectionnés.",
  ]),
  de: Object.freeze([
    "Fügen Sie mindestens eine Intervallgruppe hinzu.",
    "Wählen Sie in jedem Intervall mindestens einen gültigen Tag aus.",
    "Fügen Sie in jedem Intervall mindestens einen gültigen Zeitraum hinzu.",
    "Start- und Endzeit müssen unterschiedlich sein.",
    "Zeiträume am selben Tag dürfen sich nicht überschneiden.",
    "Dieser Zeitplan kann nicht gespeichert werden. Prüfen Sie die ausgewählten Tage und Intervalle.",
  ]),
  el: Object.freeze([
    "Προσθέστε τουλάχιστον μία ομάδα διαστημάτων.",
    "Επιλέξτε τουλάχιστον μία έγκυρη ημέρα σε κάθε διάστημα.",
    "Προσθέστε τουλάχιστον ένα έγκυρο χρονικό εύρος σε κάθε διάστημα.",
    "Η ώρα έναρξης και λήξης πρέπει να διαφέρουν.",
    "Τα χρονικά εύρη της ίδιας ημέρας δεν μπορούν να επικαλύπτονται.",
    "Δεν ήταν δυνατή η αποθήκευση αυτού του προγράμματος. Ελέγξτε τις επιλεγμένες ημέρες και τα διαστήματα.",
  ]),
  he: Object.freeze([
    "יש להוסיף לפחות קבוצת מרווחים אחת.",
    "יש לבחור לפחות יום תקין אחד בכל מרווח.",
    "יש להוסיף לפחות טווח זמן תקין אחד בכל מרווח.",
    "זמן ההתחלה והסיום חייבים להיות שונים.",
    "טווחי זמן באותו יום אינם יכולים לחפוף.",
    "לא ניתן לשמור את לוח הזמנים. יש לבדוק את הימים והמרווחים שנבחרו.",
  ]),
  hi: Object.freeze([
    "कम से कम एक अंतराल समूह जोड़ें।",
    "हर अंतराल में कम से कम एक मान्य दिन चुनें।",
    "हर अंतराल में कम से कम एक मान्य समय सीमा जोड़ें।",
    "आरंभ और समाप्ति समय अलग-अलग होना चाहिए।",
    "एक ही दिन की समय सीमाएँ एक-दूसरे पर नहीं चढ़ सकतीं।",
    "यह शेड्यूल सहेजा नहीं जा सका। चुने गए दिन और अंतराल जाँचें।",
  ]),
  hu: Object.freeze([
    "Adj hozzá legalább egy intervallumcsoportot.",
    "Minden intervallumban válassz legalább egy érvényes napot.",
    "Minden intervallumban adj hozzá legalább egy érvényes időtartományt.",
    "A kezdési és befejezési időnek különböznie kell.",
    "Az azonos napi időtartományok nem fedhetik át egymást.",
    "Az ütemezés nem menthető. Ellenőrizd a kiválasztott napokat és intervallumokat.",
  ]),
  id: Object.freeze([
    "Tambahkan setidaknya satu grup interval.",
    "Pilih setidaknya satu hari yang valid di setiap interval.",
    "Tambahkan setidaknya satu rentang waktu yang valid di setiap interval.",
    "Waktu mulai dan selesai harus berbeda.",
    "Rentang waktu pada hari yang sama tidak boleh tumpang tindih.",
    "Jadwal ini tidak dapat disimpan. Periksa hari dan interval yang dipilih.",
  ]),
  it: Object.freeze([
    "Aggiungi almeno un gruppo di intervalli.",
    "Seleziona almeno un giorno valido in ogni intervallo.",
    "Aggiungi almeno un intervallo di tempo valido in ogni intervallo.",
    "L’ora di inizio e quella di fine devono essere diverse.",
    "Gli intervalli di tempo nello stesso giorno non possono sovrapporsi.",
    "Impossibile salvare la programmazione. Controlla i giorni e gli intervalli selezionati.",
  ]),
  ja: Object.freeze([
    "時間帯グループを1つ以上追加してください。",
    "各時間帯で有効な曜日を1つ以上選択してください。",
    "各時間帯に有効な時間範囲を1つ以上追加してください。",
    "開始時刻と終了時刻は異なる必要があります。",
    "同じ曜日の時間範囲を重複させることはできません。",
    "このスケジュールを保存できません。選択した曜日と時間帯を確認してください。",
  ]),
  ko: Object.freeze([
    "시간 구간 그룹을 하나 이상 추가하세요.",
    "각 구간에서 유효한 요일을 하나 이상 선택하세요.",
    "각 구간에 유효한 시간 범위를 하나 이상 추가하세요.",
    "시작 시간과 종료 시간은 달라야 합니다.",
    "같은 날의 시간 범위는 서로 겹칠 수 없습니다.",
    "이 일정을 저장할 수 없습니다. 선택한 요일과 구간을 확인하세요.",
  ]),
  ms: Object.freeze([
    "Tambah sekurang-kurangnya satu kumpulan selang.",
    "Pilih sekurang-kurangnya satu hari yang sah dalam setiap selang.",
    "Tambah sekurang-kurangnya satu julat masa yang sah dalam setiap selang.",
    "Masa mula dan tamat mestilah berbeza.",
    "Julat masa pada hari yang sama tidak boleh bertindih.",
    "Jadual ini tidak dapat disimpan. Semak hari dan selang yang dipilih.",
  ]),
  nb: Object.freeze([
    "Legg til minst én intervallgruppe.",
    "Velg minst én gyldig dag i hvert intervall.",
    "Legg til minst ett gyldig tidsrom i hvert intervall.",
    "Start- og sluttiden må være forskjellige.",
    "Tidsrom på samme dag kan ikke overlappe hverandre.",
    "Tidsplanen kan ikke lagres. Kontroller de valgte dagene og intervallene.",
  ]),
  pl: Object.freeze([
    "Dodaj co najmniej jedną grupę przedziałów.",
    "W każdym przedziale wybierz co najmniej jeden prawidłowy dzień.",
    "Dodaj co najmniej jeden prawidłowy zakres czasu w każdym przedziale.",
    "Czas rozpoczęcia i zakończenia musi być różny.",
    "Zakresy czasu tego samego dnia nie mogą się nakładać.",
    "Nie można zapisać tego harmonogramu. Sprawdź wybrane dni i przedziały.",
  ]),
  pt: Object.freeze([
    "Adicione pelo menos um grupo de intervalos.",
    "Selecione pelo menos um dia válido em cada intervalo.",
    "Adicione pelo menos um período válido em cada intervalo.",
    "As horas de início e de fim têm de ser diferentes.",
    "Os períodos do mesmo dia não podem sobrepor-se.",
    "Não foi possível guardar esta programação. Verifique os dias e os intervalos selecionados.",
  ]),
  ro: Object.freeze([
    "Adaugă cel puțin un grup de intervale.",
    "Selectează cel puțin o zi validă în fiecare interval.",
    "Adaugă cel puțin un interval de timp valid în fiecare grup.",
    "Ora de început și cea de sfârșit trebuie să fie diferite.",
    "Intervalele de timp din aceeași zi nu se pot suprapune.",
    "Nu se poate salva această programare. Verifică zilele și intervalele selectate.",
  ]),
  ru: Object.freeze([
    "Добавьте хотя бы одну группу интервалов.",
    "Выберите хотя бы один день в каждой группе.",
    "Добавьте хотя бы один корректный отрезок времени в каждой группе.",
    "Время начала и окончания должно отличаться.",
    "Временные отрезки одного дня не должны пересекаться.",
    "Не удалось сохранить расписание. Проверьте выбранные дни и интервалы.",
  ]),
  sk: Object.freeze([
    "Pridajte aspoň jednu skupinu intervalov.",
    "V každom intervale vyberte aspoň jeden platný deň.",
    "Do každého intervalu pridajte aspoň jeden platný časový rozsah.",
    "Čas začiatku a konca sa musí líšiť.",
    "Časové rozsahy v rovnaký deň sa nesmú prekrývať.",
    "Tento plán sa nedá uložiť. Skontrolujte vybrané dni a intervaly.",
  ]),
  es: Object.freeze([
    "Añade al menos un grupo de intervalos.",
    "Selecciona al menos un día válido en cada intervalo.",
    "Añade al menos un rango de tiempo válido en cada intervalo.",
    "La hora de inicio y la de finalización deben ser diferentes.",
    "Los rangos de tiempo del mismo día no pueden solaparse.",
    "No se puede guardar esta programación. Comprueba los días y los intervalos seleccionados.",
  ]),
  sv: Object.freeze([
    "Lägg till minst en intervallgrupp.",
    "Välj minst en giltig dag i varje intervall.",
    "Lägg till minst ett giltigt tidsintervall i varje intervall.",
    "Start- och sluttiden måste vara olika.",
    "Tidsintervall på samma dag får inte överlappa varandra.",
    "Det går inte att spara schemat. Kontrollera de valda dagarna och intervallen.",
  ]),
  th: Object.freeze([
    "เพิ่มกลุ่มช่วงเวลาอย่างน้อยหนึ่งกลุ่ม",
    "เลือกวันที่ถูกต้องอย่างน้อยหนึ่งวันในแต่ละช่วง",
    "เพิ่มช่วงเวลาที่ถูกต้องอย่างน้อยหนึ่งช่วงในแต่ละช่วง",
    "เวลาเริ่มต้นและเวลาสิ้นสุดต้องต่างกัน",
    "ช่วงเวลาในวันเดียวกันต้องไม่ทับซ้อนกัน",
    "ไม่สามารถบันทึกกำหนดการนี้ได้ โปรดตรวจสอบวันและช่วงเวลาที่เลือก",
  ]),
  tr: Object.freeze([
    "En az bir aralık grubu ekleyin.",
    "Her aralıkta en az bir geçerli gün seçin.",
    "Her aralıkta en az bir geçerli zaman aralığı ekleyin.",
    "Başlangıç ve bitiş zamanı farklı olmalıdır.",
    "Aynı gündeki zaman aralıkları çakışamaz.",
    "Bu program kaydedilemiyor. Seçilen günleri ve aralıkları kontrol edin.",
  ]),
  uk: Object.freeze([
    "Додайте хоча б одну групу інтервалів.",
    "Виберіть хоча б один день у кожній групі.",
    "Додайте хоча б один коректний часовий відрізок у кожній групі.",
    "Час початку та завершення має відрізнятися.",
    "Часові відрізки одного дня не повинні перетинатися.",
    "Не вдалося зберегти розклад. Перевірте вибрані дні та інтервали.",
  ]),
  vi: Object.freeze([
    "Thêm ít nhất một nhóm khoảng thời gian.",
    "Chọn ít nhất một ngày hợp lệ trong mỗi khoảng.",
    "Thêm ít nhất một khoảng thời gian hợp lệ trong mỗi nhóm.",
    "Thời gian bắt đầu và kết thúc phải khác nhau.",
    "Các khoảng thời gian trong cùng một ngày không được chồng lấp.",
    "Không thể lưu lịch này. Hãy kiểm tra các ngày và khoảng thời gian đã chọn.",
  ]),
});

for (const locale of locales) {
  if (translatedValues[locale]?.length !== scheduleValidationCopyKeys.length) {
    throw new RangeError(`Incomplete schedule validation catalog for ${locale}`);
  }
}

export function getScheduleValidationCopy(locale) {
  const normalized = normalizeSupportedLocale(locale);
  if (!normalized) {
    throw new RangeError(`Unsupported schedule validation locale: ${locale}`);
  }
  return Object.freeze(Object.fromEntries(
    scheduleValidationCopyKeys.map(
      (key, index) => [key, translatedValues[normalized][index]],
    ),
  ));
}
