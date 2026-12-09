// --------- новый код chat: актуальные права и соответствие существующим маршрутам.
import { ref } from 'vue';
import api from '../api';

export const grants = ref({});
export const accessRevision = ref(0);
export const routeSections = {
 'agreement-work-orders':'work-orders', 'agreement-work-order-timesheet':'work-timesheet',
 'agreement-work-order-positions':'work-positions', 'agreement-warehouse':'warehouse',
 'agreement-documents':'documents','agreement-transfer':'documents','agreement-completed-act':'documents','agreement-statement':'documents',
 'agreement-contacts':'contacts','agreement-timesheet-detail':'timesheet','agreement-employee-append':'timesheet',
 'agreement-daily-allowance':'daily-allowance','agreement-salary-accruals':'accruals',
 'agreement-salary-advances':'advances','agreement-employee-advance':'advances','agreement-salary-alimony':'alimony',
 'agreement-salary-bonuses':'bonuses','agreement-salary-penalties':'penalties','agreement-salary-debts':'debts',
 expenses:'expenses',orders:'orders','order-create':'orders',estimates:'estimates','estimate-create':'estimates',
 'agreement-tools':'tools','agreement-ppe':'ppe','agreement-consumables':'consumables','agreement-payment':'payment',
 agreement:'','agreement-update':'',
};
export function canAccess(id,section=''){return !!grants.value[id]?.[''] && (!section || !!grants.value[id]?.[section]);}
export function canOpenRoute(route){return !(route.name in routeSections) || canAccess(route.params.id,routeSections[route.name]);}
export function visibleGroups(groups,id){return groups.map(group=>({...group,items:group.items.filter(item=>canAccess(id,routeSections[item.route]))})).filter(group=>group.items.length);}
let pending;
export async function refreshAccess(){
 if (!localStorage.getItem('user-token')) { grants.value={}; return; }
 if (pending) return pending;
 pending=api.get('/access/me').then(({data})=>{
  if(JSON.stringify(data)!==JSON.stringify(grants.value)){grants.value=data;accessRevision.value++;}
 }).finally(()=>{pending=null;});
 return pending;
}
// --------- конец нового кода chat
