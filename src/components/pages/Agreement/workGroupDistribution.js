// --------- новый код chat: точное распределение целых тысячных объёма и сотых часа.
import {scaledQuantity, workQuantity} from './workOrderHelpers.js';

function distribute(rows, key, total, replace, mode) {
    const byHours = mode === 'hours';
    const targets = rows.filter(row => replace || row[key] == null);
    const label = key === 'hours' ? 'Часы' : key === 'material' ? 'Материал' : 'Объём';
    const digits = key === 'hours' ? 100 : 1000;
    const fixed = replace ? 0 : rows.reduce((sum,row) => sum + (row[key] ?? 0), 0);
    const left = total - fixed;
    // новый код chat: часы делим целыми получасовыми интервалами.
    const step = key === 'hours' ? 50 : 1;
    if (total % step) throw Error('Введите часы с шагом 0,5.');
    if (left % step) throw Error('После сохранения заполненных часов остаток не кратен 0,5. Выберите пересчёт всех строк.');
    if (left < 0) throw Error(label + ': уже внесено ' + (fixed/digits).toLocaleString('ru-RU') + ', что больше заданного итога. Увеличьте итог или выберите пересчёт всех строк.');
    if (!targets.length && left > 0) throw Error(label + ': все строки заполнены, их сумма ' + (fixed/digits).toLocaleString('ru-RU') + '. Для изменения этой суммы выберите пересчёт всех строк.');
    if (!targets.length) return;
    const missing = byHours && left > 0 && targets.find(row => row.hours == null);
    if (missing) throw Error('Не указаны часы за ' + missing.date + ', смена ' + missing.shift + '. Заполните часы или выберите «Поровну».');
    let weights = targets.map(row => BigInt(byHours ? row.oldHours ?? 0 : mode==='volume' ? row.quantity ?? 0 : 1));
    if (weights.every(w => w === 0n)) {
        if (byHours && left > 0) throw Error('Для распределения по часам нужны положительные часы. Можно выбрать «Поровну».');
        if (mode==='volume' && left > 0) throw Error(label + ': у строк для распределения нет объёма. Сначала укажите объём работ.');
        weights = weights.map(() => 1n);
    }
    const sum = weights.reduce((a,b) => a+b, 0n);
    const units = left / step;
    let remaining = units;
    const fractions = targets.map((row,i) => {
        const numerator = BigInt(units)*weights[i];
        const share = Number(numerator/sum);
        row[key] = share * step;
        remaining -= share;
        return {row, remainder:numerator%sum};
    });
    fractions.sort((a,b) => a.remainder===b.remainder ? 0 : a.remainder>b.remainder ? -1 : 1);
    for (let i=0;i<remaining;i++) fractions[i].row[key] += step;
}

export function distributionPreview(source, quantity, hours, replace, mode) {
    const rows = source.map(({task,shift,date}) => {
        // Ручной итог ведомости не заполняет пропуски в исходных записях.
        const differentUnit = !!task.unit_id && task.unit_id !== task.report_unit && !!task.label_id;
        const useReport = differentUnit || !quantity.trim();
        const oldQuantity = (useReport ? task.report_volume ?? workQuantity(task) : workQuantity(task)) || null;
        const oldHours = task.hours_not_specified ? null : task.hours_hundredths ?? null;
        return {id:task.ID,date,shift:shift.number,oldQuantity,oldHours,quantity:oldQuantity,hours:oldHours,differentUnit};
    });
    for (const [key,text,digits] of [['quantity',quantity,3],['hours',hours,2]]) {
        if (!text.trim()) continue;
        const total = scaledQuantity(text,digits);
        if (total == null) throw Error('Введите неотрицательное число: ' + (key==='hours'?'до двух знаков для часов.':'до трёх знаков для объёма.'));
        distribute(rows,key,total,replace,key==='quantity' ? mode : 'volume');
        if(key==='quantity')rows.forEach((row,i)=>{
            const previous=source[i].task.report_volume;
            row.writeQuantity=(row.quantity||null)!==row.oldQuantity ||
                (!row.differentUnit && previous!=null && previous!==(row.quantity||0));
            if(row.writeQuantity)row.quantity??=0;
        });
    }
    return rows;
}

// новый код chat: целевой расход одного материала по всей группе.
export function materialPreview(source,id,text){
    const total=scaledQuantity(text,3);
    if(total==null)throw Error('Введите общий расход материала с точностью до тысячных.');
    const rows=source.map(({task,shift,date})=>({id:task.ID,date,shift:shift.number,quantity:workQuantity(task),
        oldMaterial:(task.materials||[]).filter(m=>m.material_id===id).reduce((s,m)=>s+m.quantity_thousandths,0)}));
    distribute(rows,'material',total,true,'volume');
    return rows;
}
