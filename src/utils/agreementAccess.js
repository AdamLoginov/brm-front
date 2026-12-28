// --------- новый код chat: актуальные права и соответствие существующим маршрутам.
import { ref } from 'vue';
import api from '../api';

export const employeeRights = ref({});
export const grants = ref({});
export const accessRevision = ref(0);
export const routeSections = {
 'agreement-work-list':'work-orders',
 'agreement-work-plan':'work-plan', 'agreement-work-orders':'work-orders', 'agreement-work-order-timesheet':'work-timesheet',
 'agreement-work-order-positions':'work-positions', 'agreement-warehouse':'warehouse',
 'agreement-documents':'documents','agreement-transfer':'documents','agreement-completed-act':'documents','agreement-statement':'documents',
 'agreement-contacts':'contacts','agreement-timesheet-detail':'timesheet','agreement-employee-append':'timesheet',
 'agreement-salary-payments':'accruals',
 'agreement-daily-allowance':'daily-allowance','agreement-salary-accruals':'accruals',
 'agreement-salary-advances':'advances','agreement-employee-advance':'advances','agreement-salary-alimony':'alimony',
 'agreement-salary-bonuses':'bonuses','agreement-salary-penalties':'penalties','agreement-salary-debts':'debts',
 expenses:'expenses',orders:'orders','order-products':'orders',estimates:'estimates','estimate-create':'estimates',
 'agreement-files':'files',
 'agreement-machinery':'tools',
 'agreement-tools':'tools','agreement-ppe':'ppe','agreement-consumables':'consumables','agreement-materials':'consumables','agreement-payment':'payment',
 agreement:'','agreement-update':'',
};
export function canAccess(id,section=''){return !!grants.value[id]?.[''] && (!section || !!grants.value[id]?.[section]);}
export function isCompletedAgreement(agreement) {
 return /^(закончен|законченный|заверш[её]н|заверш[её]нный)$/i.test((agreement.status || "").trim());
}
export function canOpenRoute(route){const rights = employeeRights.value;
 if(route.name==='payment-calendar')return !!rights.calendar_view;
 if (['user-create','user-upload'].includes(route.name)) return !!rights.manage_users;
 if (route.name === 'employee-card-create') return rights.view_employees && rights.edit_employees;
 if (['employee-card-update','employee-card-document-create','agreement-employee-append'].includes(route.name) && !(rights.view_employees && rights.edit_employees)) return false;
 if (/^\/employeecards(?:\/|$)/.test(route.path)) return !!rights.view_employees; return !(route.name in routeSections) || canAccess(route.params.id,routeSections[route.name]);}
export function visibleGroups(groups,id){return groups.map(group=>({...group,items:group.items.filter(item=>canAccess(id,routeSections[item.route]))})).filter(group=>group.items.length);}
let pending;
export async function refreshAccess(){
 if (!localStorage.getItem('user-token')) { grants.value={}; employeeRights.value={}; return; }
 if (pending) return pending;
 pending=api.get('/access/me', { params: { include_employees: 1 } }).then(({data})=>{
  if(JSON.stringify(data.grants)!==JSON.stringify(grants.value) || JSON.stringify(data.employees)!==JSON.stringify(employeeRights.value)){
   grants.value=data.grants; employeeRights.value=data.employees; accessRevision.value++;
  }
 }).finally(()=>{pending=null;});
 return pending;
}
// --------- конец нового кода chat
