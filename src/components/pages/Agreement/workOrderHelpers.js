// --------- новый код chat: отображение точных величин и ответы API
export const workError = error => typeof error.response?.data === 'string' ? error.response.data.trim() : 'Не удалось сохранить или загрузить данные';
export const emptyWorkReferences = () => ({ units: [], workshops: [], blocks: [], positions: [], employees: [] });
// Объединяем месяцы только внутри одной позиции, блока или цеха.
export const workLabelRows=labels=>labels.flatMap(label=>{
    if(!label.Places?.length)return [{...label,rowKey:String(label.ID)}];
    const groups=new Map();
    for(const place of label.Places){
        const key=[label.ID,place.ShopID,place.BlockID,place.PositionID].join(':');
        if(!groups.has(key))groups.set(key,{...label,rowKey:key,Places:[]});
        groups.get(key).Places.push(place);
    }
    return [...groups.values()];
});

export const workQuantity = task => task.quantity_thousandths ?? (task.quantity_hundredths || 0) * 10; // новый код chat: точные объёмы и старые записи
// --------- новый код chat: распределённые часы работ в сотых долях часа
export function allocatedWorkHours(tasks, hoursOf = task => task.hours_not_specified ? 0 : task.hours_hundredths) {
    return tasks.reduce((total, task) => task.accounted ? total : total + (hoursOf(task) ?? 0), 0);
}
// --------- конец нового кода chat
// --------- новый код chat: месячные итоги в сотых долях часа по цехам и номерам смен
export function summarizeWorkOrderHours(shiftsWithHours, workshops) {
    // В справочнике могут быть цеха без записей в выбранном месяце.
    const createRow = (id, label) => ({id, label, worked: 0, distributed: 0, byShift: new Map()});
    const month = createRow(null, 'Всего за месяц');
    const shops = new Map(workshops.map(shop => [shop.ID, createRow(shop.ID, shop.name)]));
    for (const {shift, worked, distributed} of shiftsWithHours) {
        const id = shift.workshop_id;
        if (!shops.has(id)) shops.set(id, createRow(id, `Цех № ${id}`));
        for (const row of [month, shops.get(id)]) {
            row.worked += worked;
            row.distributed += distributed;
            if (!row.byShift.has(shift.number)) row.byShift.set(shift.number, {worked: 0, distributed: 0});
            const shiftTotal = row.byShift.get(shift.number);
            shiftTotal.worked += worked;
            shiftTotal.distributed += distributed;
        }
    }
    const sortedShops = [...shops.values()].sort((a, b) => a.label.localeCompare(b.label, 'ru', {numeric: true}) || a.id - b.id);
    return {rows: [month, ...sortedShops].map(row => ({ ...row, shiftNumbers: [...row.byShift.keys()].sort((a, b) => a - b) }))};
}
// --------- конец нового кода chat
export const quantityText = (value, digits = 3) => {
    const number = Number(value || 0);
    return (number / (10 ** digits)).toFixed(digits).replace(/\.?0+$/, '') || '0';
};
export const quantityDisplay = (value, digits = 3) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: digits }).format(Number(value || 0) / (10 ** digits));
export const scaledQuantity = (text, digits = 2) => {
    const parts = String(text ?? '').trim().replace(',', '.').split('.');
    if (parts.length > 2 || !/^\d{1,9}$/.test(parts[0]) || (parts.length === 2 && !new RegExp(`^\\d{1,${digits}}$`).test(parts[1]))) return null;
    return Number(parts[0]) * 10 ** digits + Number((parts[1] || '').padEnd(digits, '0'));
};
export const localDate = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
export const employeeName = e => [e.surname, e.name, e.middle_name].filter(Boolean).join(' ');
// новый код chat: единое отображение сохранённого ФИО в книге и её табеле
export const compactEmployeeName = name => {
    const [surname, ...names] = (name || '').trim().split(/\s+/);
    return [surname, ...names.map(part => part[0] + '.')].join(' ');
};
// новый код chat: складываем сотые доли часа по сотруднику и дню из смен этой книги
export function buildWorkOrderTimesheet(book) {
    const employees = new Map();
    const dailyTotals = new Map();
    const groups = new Map();
    let total = 0;
    for (const shift of book.shifts || []) {
        for (const entry of shift.employees || []) {
            const id = entry.employee_card_id || 'external:' + entry.employee_name;
            if (!employees.has(id)) {
                employees.set(id, { id, name: entry.employee_name, days: new Map(), total: 0 });
            }
            const row = employees.get(id);
            const hours = entry.hours_hundredths;
            // новый код chat: отдельная отметка для каждого цеха и номера смены
            const key = shift.workshop_id + ':' + shift.number;
            if (!groups.has(key)) groups.set(key, { key, workshopID: shift.workshop_id, number: shift.number });
            if (!row.days.has(shift.day_id)) row.days.set(shift.day_id, { total: 0, shifts: [] });
            const cell = row.days.get(shift.day_id);
            cell.total += hours;
            cell.shifts.push({ key, hours });
            row.total += hours;
            dailyTotals.set(shift.day_id, (dailyTotals.get(shift.day_id) || 0) + hours);
            total += hours;
        }
    }
    const rows = [...employees.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru') || a.id - b.id);
    return { rows, dailyTotals, total, groups: [...groups.values()].sort((a,b) => a.workshopID-b.workshopID || a.number-b.number) };
}
// --------- конец нового кода chat
