// новый код chat: BRM-2, фильтрация общего списка до разделения на обычные договоры и офис.
const normalize=value=>String(value??'').toLocaleLowerCase('ru-RU').replaceAll('ё','е');
export function filterAgreements(rows,search,status){
 const query=normalize(search.trim());
 return rows.filter(agreement=>(!status||agreement.status===status)&&(!query||[agreement.name,agreement.short_name,agreement.number,agreement.customer,agreement.address].some(value=>normalize(value).includes(query))));
}
export function groupAgreements(rows){return [rows.filter(row=>!row.is_office),rows.filter(row=>row.is_office)].filter(group=>group.length);}
