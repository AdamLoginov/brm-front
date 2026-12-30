<!-- --------- новый код chat: список СИЗ в общем МТР и внутри договора -->
<template>
    <div class="ppe-page">
        <div class="d-flex justify-content-end gap-2 flex-wrap mb-2">
            <button type="button" class="btn btn-outline-success btn-sm" :disabled="loading || deleting || !referencesReady" @click="openAssignment"><i class="bi bi-person-check me-1"></i>Распределить СИЗ</button>
            <button type="button" class="btn btn-outline-primary btn-sm" :disabled="loading || deleting || !referencesReady" @click="editor.open()"><i class="bi bi-plus-lg me-1"></i>Добавить СИЗ</button>
        </div>
        <WorkOrderDialog v-if="assigning" title="Распределить СИЗ" icon="bi-person-check" compact :busy="savingAssignment" @close="assigning=false">
            <p v-if="!available.length" class="text-secondary mb-0">Нет свободных СИЗ для распределения.</p>
            <p v-else-if="!activeEmployees.length" class="text-secondary mb-0">Нет доступных сотрудников.</p>
            <template v-else>
                <div class="form-label">СИЗ</div>
                <MultiSelect v-model="itemIds" compact-scroll :options="available" label-key="label" :multiple="false" searchable plain-selection portal :disabled="savingAssignment" placeholder="Выберите СИЗ" search-placeholder="Поиск по наименованию" />
                <div v-if="selectedGroup" class="small text-secondary mt-1 text-break">{{ selectedGroup.label }}</div>
                <template v-if="selectedGroup && selectedGroup.variants.length>1">
                    <div class="form-label mt-3">Вариант выдачи</div>
                    <MultiSelect v-model="variantIds" :options="selectedGroup.variants" label-key="label" :multiple="false" searchable plain-selection portal :disabled="savingAssignment" placeholder="Выберите договор и партию" search-placeholder="Поиск по договору" />
                </template>
                <div v-if="chosen" class="small text-success mt-1">К выдаче: {{ chosen.quantity }} шт.{{ chosen.row.used ? ' · Б/У' : '' }}</div>
                <div class="form-label mt-3">Ответственный сотрудник</div>
                <MultiSelect v-model="personIds" :options="activeEmployees" :label-key="fullName" :multiple="false" searchable plain-selection portal :disabled="savingAssignment" placeholder="Выберите сотрудника" search-placeholder="Поиск по ФИО" />
                <label for="issue-date" class="form-label mt-3">Дата выдачи</label>
                <input id="issue-date" type="date" class="form-control form-control-sm" v-model="issueDate" required :disabled="savingAssignment">
            </template>
            <div v-if="assignmentError" role="alert" class="alert alert-danger mt-2 mb-0">{{ assignmentError }}</div>
            <template #footer>
                <button class="btn btn-sm btn-outline-secondary" :disabled="savingAssignment" @click="assigning=false">Отмена</button>
                <button class="btn btn-sm btn-success" :disabled="savingAssignment || !chosen || !personIds.length || !issueDate" @click="assign">Закрепить</button>
            </template>
        </WorkOrderDialog>
        <div class="row g-2 align-items-center mb-3">
            <div class="col-12 col-xl"><input v-model="search" type="search" class="form-control form-control-sm" placeholder="Поиск по наименованию" aria-label="Поиск СИЗ"></div>
            <div class="col-6 col-md-3 col-xl-2"><select v-model="sizeFilter" class="form-select form-select-sm" aria-label="Размер"><option value="">Все размеры</option><option value="none">Не указан</option><option v-for="size in sizes" :key="size" :value="'size:'+size">{{ size }}</option></select></div>
            <div class="col-6 col-md-3 col-xl-2"><select v-model="categoryFilter" class="form-select form-select-sm" aria-label="Сезон"><option value="">Все сезоны</option><option v-for="(label,key) in categoryLabels" :key="key" :value="key">{{ label }}</option></select></div>
            <div class="col-12 col-md-6 col-xl-2"><MultiSelect v-model="employeeFilter" :options="employeeOptions" :multiple="true" :plain-selection="true" label-key="label" search-key="search" placeholder="Все сотрудники" search-placeholder="Поиск по ФИО" /></div>
            <div v-if="isGlobal" class="col-12 col-md-6 col-xl-2"><select v-model="agreementFilter" class="form-select form-select-sm" aria-label="Договор"><option value="">Все договоры</option><option v-for="agreement in agreements" :key="agreement.ID" :value="String(agreement.ID)">{{ agreementLabel(agreement.ID) }}</option></select></div>
        </div>
        <div v-if="error" class="alert alert-danger" role="alert">{{ error }} <button class="btn btn-sm btn-outline-danger ms-2" :disabled="loading" @click="load">Повторить</button></div>
        <div v-if="loading" class="py-2" role="status">Загружаем СИЗ…</div>
        <!-- новый код chat: оформление таблицы по аналогии с инструментами -->
        <div class="col-12 table-responsive ppe-table-wrap">
            <table class="table table-sm align-middle mb-0 ppe-table">
                <thead><tr><th class="text-center">№</th><th class="name-column">Наименование</th><th>Размер</th><th>Сезон</th><th v-if="isGlobal">Договор</th><th>Ответственный</th><th class="text-end">Свободно</th><th class="text-end">Закреплено</th><th class="text-end">Всего</th><th class="text-end">Цена, ₽</th><th></th></tr></thead>
                <tbody>
                    <template v-for="(group,index) in groups" :key="group.key">
                    <tr v-if="group.items.length>1" class="group-row">
                        <td class="text-center">{{ index+1 }}</td>
                        <td class="name-column">
                            <button type="button" class="btn btn-link text-start p-0 text-break" aria-haspopup="dialog" @click="groupKey=group.key">
                                {{ group.first.name }}
                            </button>
                            <span v-if="group.usedCount" class="badge rounded-pill bg-secondary-subtle text-secondary-emphasis ms-1">Б/У · {{ group.usedCount }} шт.</span>
                        </td>
                        <td>{{ group.first.size || '—' }}</td>
                        <td><span class="category-tag">{{ categoryLabels[group.first.category] || '—' }}</span></td>
                        <td v-if="isGlobal">{{ group.sameAgreement ? agreementLabel(group.first.agreement_id) : 'Несколько договоров' }}</td>
                        <td>{{ group.sameEmployee ? (group.first.employee_card ? shortName(group.first.employee_card) : '—') : 'См. распределение' }}</td>
                        <td class="text-end text-success fw-semibold">{{ group.free }}</td>
                        <td class="text-end text-primary fw-semibold">{{ group.assigned }}</td>
                        <td class="text-end fw-semibold">{{ group.free+group.assigned }}</td>
                        <td class="text-end">{{ group.samePrice ? money(group.first.price_kopecks) : 'Разные цены' }}</td>
                        <td></td>
                    </tr>
                    <template v-if="group.items.length===1">
                    <tr v-for="row in group.items" :key="row.ID">
                        <td class="text-center">{{ index+1 }}</td><td class="name-column"><button type="button" class="btn btn-link text-start p-0 text-break" aria-haspopup="dialog" @click="groupKey=group.key">{{ row.name }}</button> <span v-if="row.used" class="badge rounded-pill bg-secondary-subtle text-secondary-emphasis">Б/У</span></td><td>{{ row.size || '—' }}</td><td><span class="category-tag">{{ categoryLabels[row.category] || '—' }}</span></td>
                        <td v-if="isGlobal"><router-link :to="{name:'agreement',params:{id:row.agreement_id}}">{{ agreementLabel(row.agreement_id) }}</router-link></td>
                        <td><router-link v-if="row.employee_card && employeeRights.view_employees" :to="{name:'employee-card-detail',params:{id:row.employee_card_id}}">{{ shortName(row.employee_card) }}</router-link><span v-else-if="row.employee_card">{{ shortName(row.employee_card) }}</span><span v-else>—</span></td>
                        <td class="text-end text-success">{{ row.employee_card_id ? 0 : (row.quantity ?? 1) }}</td><td class="text-end text-primary">{{ row.employee_card_id ? (row.quantity ?? 1) : 0 }}</td><td class="text-end">{{ row.quantity ?? 1 }}</td><td class="text-end">{{ money(row.price_kopecks) }}</td>
                        <td><div class="dropdown">
                            <button type="button" class="btn btn-sm border-0" data-bs-toggle="dropdown" aria-label="Действия с СИЗ" :disabled="loading || deleting" @focus="prepareMenu" @click="prepareMenu"><i class="bi bi-three-dots-vertical" aria-hidden="true"></i></button>
                            <ul class="dropdown-menu dropdown-menu-end"><li><button class="dropdown-item" :disabled="!referencesReady" @click="editor.open(row)">Изменить</button></li><li><button class="dropdown-item text-danger" @click="remove(row)">Удалить</button></li></ul>
                        </div></td>
                    </tr>
                    </template>
                    </template>
                    <tr v-if="!loading && !filtered.length"><td :colspan="isGlobal?11:10" class="text-center py-4">СИЗ не найдены</td></tr>
                </tbody>
            </table>
        </div>
        <WorkOrderDialog v-if="currentGroup" :title="currentGroup.first.name" icon="bi-box-seam" :busy="deleting || savingUsed" @close="groupKey=null">
            <div class="group-info">
                <div class="d-flex flex-wrap gap-3 mb-3 text-break">
                    <span>Размер <strong>{{ currentGroup.first.size || '—' }}</strong></span>
                    <span>Сезон <strong>{{ categoryLabels[currentGroup.first.category] || '—' }}</strong></span>
                    <span>Договор <strong>{{ currentGroup.sameAgreement ? agreementLabel(currentGroup.first.agreement_id) : 'Несколько договоров' }}</strong></span>
                    <span>Цена <strong>{{ currentGroup.samePrice ? money(currentGroup.first.price_kopecks)+' ₽' : 'Разные цены' }}</strong></span>
                </div>
                <div class="row g-0 bg-light rounded-3 border text-center py-2 mb-3">
                    <div class="col">Свободно<strong class="d-block fs-5 text-success">{{ currentGroup.free }}</strong></div>
                    <div class="col border-start border-end">Закреплено<strong class="d-block fs-5 text-primary">{{ currentGroup.assigned }}</strong></div>
                    <div class="col border-end">Из них Б/У<strong class="d-block fs-5">{{ currentGroup.usedCount }}</strong></div>
                    <div class="col">Всего<strong class="d-block fs-5">{{ currentGroup.free+currentGroup.assigned }}</strong></div>
                </div>
                <form v-if="choosingUsed" id="ppe-used" class="mb-3" @submit.prevent="markUsed">
                    <h3 class="fs-6">Перевести в Б/У</h3>
                    <p class="text-secondary mb-2">Укажите количество новых СИЗ для перевода. Выдачи сотрудникам сохранятся.</p>
                    <div class="list-group">
                        <label v-for="batch in usedBatches" :key="batch.id" class="list-group-item d-flex gap-2 align-items-center">
                            <span class="flex-grow-1 text-break">{{ batch.label }}<small class="d-block text-secondary">{{ batch.detail }}</small></span>
                            <input v-model.number="usedAmounts[batch.id]" type="number" min="0" :max="batch.total" step="1" placeholder="0" class="form-control form-control-sm" style="width: 5rem" :disabled="savingUsed">
                            <span class="text-nowrap">из {{ batch.total }}</span>
                        </label>
                    </div>
                    <div v-if="usedError" role="alert" class="mt-2 text-danger">{{ usedError }}</div>
                </form>
                <template v-else>
                <h3 class="fs-6"><i class="bi bi-people text-primary me-2"></i>Кому выдано <span class="badge rounded-pill bg-primary-subtle text-primary">{{ recipients.length }}</span></h3>
                <ul v-if="recipients.length" class="list-group mb-3">
                    <li v-for="person in recipients" :key="person.id" class="list-group-item d-flex justify-content-between gap-2">
                        <div><router-link v-if="employeeRights.view_employees" :to="{name:'employee-card-detail',params:{id:person.id}}">{{ person.name }}</router-link>
                        <span v-else>{{ person.name }}</span>
                        <div v-for="[date,count] in person.dates" :key="date" class="text-secondary small">
                            {{ date ? 'Дата выдачи — '+dateText(date) : 'Дата не указана' }} · {{ count }} шт.
                        </div></div>
                        <strong class="text-nowrap">{{ person.quantity }} шт.<small v-if="person.used" class="d-block text-secondary">Б/У · {{ person.used }} шт.</small></strong>
                    </li>
                </ul>
                <p v-else class="text-secondary">СИЗ пока никому не выданы.</p>
                </template>
            </div>
            <template #footer>
                <template v-if="choosingUsed">
                    <button class="btn btn-outline-secondary btn-sm" :disabled="savingUsed" @click="choosingUsed=false">Отмена</button>
                    <button class="btn btn-primary btn-sm" form="ppe-used" type="submit" :disabled="savingUsed || !usedTotal">Перевести в Б/У · {{ usedTotal }} шт.</button>
                </template>
                <template v-else>
                <button v-if="usedBatches.length" class="btn btn-outline-secondary btn-sm" @click="usedAmounts={};usedError='';choosingUsed=true">Перевести в Б/У</button>
                <button class="btn btn-outline-primary btn-sm" :disabled="deleting || !referencesReady" @click="editGroup"><i class="bi bi-pencil me-1"></i>Редактировать</button>
                <button class="btn btn-primary btn-sm" @click="groupKey=null">Закрыть</button>
                </template>
            </template>
        </WorkOrderDialog>
        <PpeModal :key="route.fullPath" ref="editor" :agreement-id="isGlobal?null:route.params.id" :agreements="agreements" :employees="employees" @saved="load" />
    </div>
</template>
<script setup>
import {dateKey,dateText} from '../orderSummary';
import { employeeRights } from '../../../utils/agreementAccess';

// --------- новый код chat: фильтры по данным списка и общий выбор сотрудников
import { computed, nextTick, ref, watch, onBeforeUnmount } from 'vue';
import { useRoute } from 'vue-router';
import { Dropdown } from 'bootstrap/dist/js/bootstrap.bundle.min.js';
import api from '../../../api';
import MultiSelect from '../../MultiSelect.vue';
import WorkOrderDialog from '../Agreement/WorkOrderDialog.vue';
import PpeModal from './PpeModal.vue';
const route=useRoute();
const isGlobal=computed(()=>route.meta.mtrGlobal===true);
const rows=ref([]),agreements=ref([]),employees=ref([]);
const search=ref(''),sizeFilter=ref(''),categoryFilter=ref(''),agreementFilter=ref(''),employeeFilter=ref([]);
const loading=ref(false),deleting=ref(false),referencesReady=ref(false),error=ref(''),editor=ref(null);
const categoryLabels={summer:'Летний',winter:'Зимний',demiseason:'Демисезонный'};
let version=0;
const menus=new Set();
const clearMenus=()=>{menus.forEach(menu=>menu.dispose());menus.clear();};
const prepareMenu=event=>menus.add(Dropdown.getOrCreateInstance(event.currentTarget,{boundary:'viewport',popperConfig:config=>({...config,strategy:'fixed'})}));
const fullName=employee=>[employee.surname,employee.name,employee.middle_name].filter(Boolean).join(' ');
const shortName=employee=>[employee.surname,employee.name?.[0]?employee.name[0]+'.':'',employee.middle_name?.[0]?employee.middle_name[0]+'.':''].filter(Boolean).join(' ')||'—';
const agreementLabel=id=>{const item=agreements.value.find(row=>Number(row.ID)===Number(id));return item?.short_name||item?.name||`Договор № ${id}`;};
const money=value=>{const cents=BigInt(value||0);return `${(cents/100n).toLocaleString('ru-RU')},${String(cents%100n).padStart(2,'0')}`;};
const assigning=ref(false),savingAssignment=ref(false),assignmentError=ref('');
const issueDate=ref('');
const itemIds=ref([]),personIds=ref([]);
const ppeKey=row=>JSON.stringify([row.name.trim().toLocaleLowerCase('ru-RU'),row.category_id??null,row.size_id??row.size,row.category]);
const variantIds=ref([]);
const available=computed(()=>{
    const byKey=new Map();
    for(const row of rows.value){
        const quantity=Number(row.quantity??1);
        if(row.employee_card_id || quantity<=0)continue;
        const key=ppeKey(row);
        if(!byKey.has(key))byKey.set(key,{ID:key,first:row,free:0,variants:new Map()});
        const group=byKey.get(key);
        group.free+=quantity;
        const variant=JSON.stringify([row.agreement_id,!!row.used,quantity,row.price_kopecks]);
        if(!group.variants.has(variant))group.variants.set(variant,{ID:row.ID,quantity,free:0,row});
        group.variants.get(variant).free+=quantity;
    }
    return [...byKey.values()].map(({ID,first,free,variants})=>({
        ID,free,label:[first.name,first.ppe_category?.name,first.size,categoryLabels[first.category],variants.size===1 && agreementLabel(first.agreement_id),'Свободно: '+free+' шт.'].filter(Boolean).join(' · '),
        variants:[...variants.values()].map(v=>({...v,label:[agreementLabel(v.row.agreement_id),v.row.used?'Б/У':'Новое',money(v.row.price_kopecks)+' ₽','К выдаче: '+v.quantity+' шт.','Свободно: '+v.free+' шт.'].join(' · ')}))
    }));
});
const selectedGroup=computed(()=>available.value.find(item=>item.ID===itemIds.value[0]));
watch(itemIds,()=>{variantIds.value=[];});
const chosen=computed(()=>{
    const options=selectedGroup.value?.variants || [];
    return options.length===1 ? options[0] : options.find(option=>option.ID===variantIds.value[0]);
});
const activeEmployees=computed(()=>employees.value.filter(e=>!e.status).sort((a,b)=>fullName(a).localeCompare(fullName(b),'ru')));
function openAssignment(){
    issueDate.value=dateKey(new Date());
    itemIds.value=[];personIds.value=[];assignmentError.value='';assigning.value=true;
}
watch(()=>route.fullPath,()=>{assigning.value=false;});
async function assign(){
    if(!chosen.value || !issueDate.value || !personIds.value.length || savingAssignment.value)return;
    savingAssignment.value=true;assignmentError.value='';
    try{
        await api.patch('/ppe/'+chosen.value.ID+'/assign',{employee_card_id:personIds.value[0],issue_date:issueDate.value});
        assigning.value=false;
        await load();
    }catch(err){
        assignmentError.value=errorText(err);
        if(err.response?.status===409){itemIds.value=[];await load();}
    }finally{savingAssignment.value=false;}
}
const sizes=computed(()=>[...new Set(rows.value.map(row=>row.size).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru',{numeric:true})));
const employeeOptions=computed(()=>{
    const selected=new Map();
    for(const row of rows.value)if(row.employee_card)selected.set(String(row.employee_card_id),{ID:String(row.employee_card_id),label:shortName(row.employee_card),search:fullName(row.employee_card)});
    return [{ID:'none',label:'Не закреплён',search:''},...[...selected.values()].sort((a,b)=>a.label.localeCompare(b.label,'ru'))];
});
const filtered=computed(()=>{
    const query=search.value.trim().toLocaleLowerCase('ru-RU');
    return rows.value.filter(row=>(!query||row.name.toLocaleLowerCase('ru-RU').includes(query))
        &&(!sizeFilter.value||(sizeFilter.value==='none'?!row.size:'size:'+row.size===sizeFilter.value))
        &&(!categoryFilter.value||row.category===categoryFilter.value)
        &&(!isGlobal.value||!agreementFilter.value||String(row.agreement_id)===agreementFilter.value)
        &&(!employeeFilter.value.length||employeeFilter.value.includes(row.employee_card?String(row.employee_card_id):'none')));
});
const groupKey=ref(null);
const currentGroup=computed(()=>groups.value.find(group=>group.key===groupKey.value));
const choosingUsed=ref(false),savingUsed=ref(false),usedAmounts=ref({}),usedError=ref('');
watch(groupKey,()=>{choosingUsed.value=false;});
const usedBatches=computed(()=>{
    const batches=new Map();
    for(const row of currentGroup.value?.items || []){
        if(row.used)continue;
        const key=JSON.stringify([row.employee_card_id,row.issue_date,row.agreement_id,row.price_kopecks]);
        if(!batches.has(key))batches.set(key,{
            id:row.ID,items:[],total:0,
            label:row.employee_card_id?(fullName(row.employee_card || {}) || 'Сотрудник № '+row.employee_card_id):'Свободные СИЗ',
            detail:[agreementLabel(row.agreement_id),money(row.price_kopecks)+' ₽',row.issue_date && dateText(row.issue_date)].filter(Boolean).join(' · ')
        });
        const batch=batches.get(key);
        batch.items.push(row);
        batch.total+=Number(row.quantity);
    }
    return [...batches.values()];
});
const usedTotal=computed(()=>usedBatches.value.reduce((sum,b)=>sum+Number(usedAmounts.value[b.id]||0),0));
async function markUsed(){
    if(savingUsed.value || !usedTotal.value)return;
    const changes=[],current=version;
    for(const batch of usedBatches.value){
        let left=Number(usedAmounts.value[batch.id]||0);
        if(!Number.isSafeInteger(left) || left<0 || left>batch.total)return;
        for(const row of batch.items){
            if(!left)break;
            const quantity=Math.min(left,row.quantity);
            changes.push({id:row.ID,quantity,updated_at:row.UpdatedAt});
            left-=quantity;
        }
    }
    savingUsed.value=true;
    try{
        await api.patch('/ppe/used',changes);
        if(current!==version)return;
        choosingUsed.value=false;
        await load();
    }catch(err){usedError.value=errorText(err);}
    finally{savingUsed.value=false;}
}
async function editGroup(){
    const items=rows.value.filter(row=>ppeKey(row)===groupKey.value &&
        (!isGlobal.value || !agreementFilter.value || String(row.agreement_id)===agreementFilter.value));
    groupKey.value=null;
    await nextTick();
    editor.value?.open(items[0],items);
}
const recipients=computed(()=>{
    const people=new Map();
    for(const row of currentGroup.value?.items || []){
        const id=row.employee_card_id;
        if(!id)continue;
        if(!people.has(id))people.set(id,{id,name:fullName(row.employee_card || {}) || 'Сотрудник № '+id,quantity:0,dates:new Map()});
        const person=people.get(id),date=row.issue_date||'',quantity=Number(row.quantity??1);
        person.quantity+=quantity;
        person.used=(person.used||0)+(row.used?quantity:0);
        person.dates.set(date,(person.dates.get(date)||0)+quantity);
    }
    return [...people.values()].sort((a,b)=>a.name.localeCompare(b.name,'ru'));
});
const groups=computed(()=>{
    const byKey=new Map();
    for(const row of filtered.value){
        const key=ppeKey(row);
        if(!byKey.has(key))byKey.set(key,{key,first:row,items:[],free:0,assigned:0,samePrice:true,sameEmployee:true,sameAgreement:true,usedCount:0});
        const group=byKey.get(key);
        group.items.push(row);
        group[row.employee_card_id?'assigned':'free']+=Number(row.quantity??1);
        group.samePrice &&= row.price_kopecks===group.first.price_kopecks;
        group.sameEmployee &&= row.employee_card_id===group.first.employee_card_id;
        group.sameAgreement &&= row.agreement_id===group.first.agreement_id;
        if(row.used)group.usedCount+=Number(row.quantity);
    }
    return [...byKey.values()];
});
watch(currentGroup,group=>{if(!group)groupKey.value=null;});
const errorText=err=>typeof err.response?.data==='string'?err.response.data.trim():'Не удалось выполнить запрос.';
const load=async()=>{
    const current=++version;loading.value=true;referencesReady.value=false;error.value='';
    const results=await Promise.allSettled([api.get(isGlobal.value?'/ppe':`/agreements/${route.params.id}/ppe`),api.get('/agreements'),api.get('/employee-options')]);
    if(current!==version)return;
    clearMenus();
    rows.value=results[0].status==='fulfilled'?(results[0].value.data||[]).sort((a,b)=>a.name.localeCompare(b.name,'ru',{numeric:true,sensitivity:'base'})||a.ID-b.ID):[];
    agreements.value=results[1].status==='fulfilled'?results[1].value.data||[]:[];
    employees.value=results[2].status==='fulfilled'?results[2].value.data||[]:[];
    agreements.value.sort((a,b)=>(a.short_name||a.name||'').localeCompare(b.short_name||b.name||'','ru'));
    const failures=results.filter(result=>result.status==='rejected');
    if(failures.length)error.value=failures.map(result=>errorText(result.reason)).join(' ');
    referencesReady.value=results[1].status==='fulfilled'&&results[2].status==='fulfilled';loading.value=false;
};
const remove=async row=>{
    if(deleting.value||!window.confirm(`Удалить СИЗ «${row.name}»?`))return;
    const current=version;deleting.value=true;error.value='';
    try{await api.delete(`/ppe/${row.ID}`);if(current!==version)return;clearMenus();rows.value=rows.value.filter(item=>item.ID!==row.ID);}
    catch(err){if(current===version)error.value=errorText(err);}
    finally{deleting.value=false;}
};
watch(()=>route.fullPath,()=>{groupKey.value=null;rows.value=[];search.value='';sizeFilter.value='';categoryFilter.value='';agreementFilter.value='';employeeFilter.value=[];load();},{immediate:true});
onBeforeUnmount(()=>{version++;clearMenus();});
// --------- конец нового кода chat
</script>
<style scoped>
/* новый код chat: таблица СИЗ в стиле инструментов */
.group-info { font-size:13px; }
.ppe-page { font-size:14px; color:#000; }
.form-control,.form-select,.btn { font-size:13px; }
.ppe-table-wrap { border:1px solid var(--bs-border-color); border-radius:8px; }
/* --------- новый код chat: пропорции колонок и компактные теги как в инструментах */
.ppe-table { width:100%; }
.ppe-table th { font-size:12px; font-weight:600; white-space:nowrap; background:#f8f9fa; }
.ppe-table td,.ppe-table th { padding:8px; white-space:nowrap; width:1%; }
.ppe-table .name-column { width:33.333333%; min-width:240px; white-space:normal; overflow-wrap:anywhere; }
.category-tag { display:inline-block; border:1px solid var(--bs-border-color); border-radius:50rem; background:#f1f4f8; padding:3px 6px; font-size:10px; line-height:1.3; white-space:nowrap; }
/* --------- конец нового кода chat */
.dropdown-menu { font-size:14px; }
</style>
<!-- --------- конец нового кода chat -->
