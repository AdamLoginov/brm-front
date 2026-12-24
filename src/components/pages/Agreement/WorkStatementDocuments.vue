<!-- новый код chat: сохранённые ведомости по цехам и блокам -->
<template>
    <div class="mt-3">
        <p v-if="error" class="alert alert-danger" role="alert">{{ error }}</p>
        <p v-if="notice" class="alert alert-success py-2" role="status">{{ notice }}</p>
        <section class="border rounded-3 bg-white p-3">
        <header class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
            <h3 class="statement-title">Ведомости <span class="text-secondary" role="status">{{ visibleItems.length }} из {{ items.length }}</span></h3>
            <div class="d-flex flex-wrap gap-2">
                <button class="btn btn-primary btn-sm" :disabled="busy" @click="creating=true"><i class="bi bi-plus-lg me-1" aria-hidden="true"></i>Создать</button>
                <button class="btn btn-outline-primary btn-sm" :disabled="busy || checking || !changed" @click="refreshAll">{{ checking ? 'Проверяем изменения…' : 'Обновить все ('+changed+')' }}</button>
                <button class="btn btn-outline-primary btn-sm" :disabled="busy || !items.length" :aria-expanded="exportOpen" @click="exportOpen=!exportOpen">Скачать все</button>
            </div>
        </header>
        <!-- новый код chat: формат массовой выгрузки сохранённых ведомостей -->
        <div v-if="exportOpen" class="border rounded-3 bg-body-tertiary p-2 mb-3 d-flex flex-wrap gap-2">
            <button class="btn btn-outline-primary btn-sm" :disabled="busy" @click="exportAll('excel')">Excel — один файл на цех</button>
            <button class="btn btn-outline-secondary btn-sm" :disabled="busy" @click="exportAll('zip')">ZIP — папка на каждый цех</button>
        </div>
        <!-- новый код chat: фильтры списка сохранённых ведомостей -->
        <div class="row g-2 small fw-semibold">
            <label class="col-12 col-sm-6">Поиск
                <input v-model.trim="search" class="form-control form-control-sm" type="search" placeholder="Название или номер позиции">
            </label>
            <label class="col-6 col-sm-3">Цех
                <select v-model="selectedShop" class="form-select form-select-sm" @change="selectedBlock=null">
                    <option value="">Все цеха</option>
                    <option v-for="name in shopNames" :key="name">{{ name }}</option>
                </select>
            </label>
            <label class="col-6 col-sm-3">Блок
                <select v-model="selectedBlock" class="form-select form-select-sm">
                    <option :value="null">Все блоки</option>
                    <option v-for="name in blockNames" :key="name" :value="name">{{ name || 'Без блока' }}</option>
                </select>
            </label>
        </div>
        </section>
        <!-- новый код chat: таблица ведомостей и меню действий по образцу контактов -->
        <section class="border rounded-3 bg-white mt-3 overflow-hidden">
            <div v-if="!visibleItems.length" class="p-4 text-secondary" role="status">{{ checking ? 'Загрузка ведомостей…' : 'Ведомости не найдены.' }}</div>
            <div v-else class="table-responsive">
                <table class="table statement-table mb-0">
                    <!-- новый код chat: итоги по строкам сохранённой версии -->
                    <thead><tr>
                        <th scope="col" class="number" :aria-sort="byNumber?sortOrder:undefined">
                            <button type="button" class="btn btn-link p-0 text-body text-decoration-none fw-semibold text-nowrap"
                                :title="byNumber && ascending?'Сначала большие номера':'Сначала меньшие номера'" @click="sortBy(true)">
                                № ведомости <i class="bi" :class="byNumber?sortIcon:'bi-arrow-down-up text-secondary'" aria-hidden="true"></i>
                            </button>
                        </th>
                        <th scope="col">Позиция или группа</th>
                        <th scope="col">Блок</th>
                        <th scope="col" :aria-sort="byNumber?undefined:sortOrder">
                            <button type="button" class="btn btn-link p-0 text-body text-decoration-none fw-semibold text-nowrap"
                                :title="byNumber || ascending?'Сначала новые':'Сначала старые'" @click="sortBy(false)">
                                Месяц <i class="bi" :class="byNumber?'bi-arrow-down-up text-secondary':sortIcon" aria-hidden="true"></i>
                            </button>
                        </th>
                        <th scope="col" class="number">Чел.-ч</th><th scope="col" class="number">Работ</th><th scope="col" class="number">Материалов</th><th scope="col">Акт</th><th scope="col"><span class="visually-hidden">Действия</span></th>
                    </tr></thead>
                    <tbody v-for="{key,shop,docs} in groups" :key="key">
                        <tr><th colspan="9" scope="rowgroup" class="shop">{{ shop }}</th></tr>
                            <tr v-for="doc in docs" :key="doc.id">
                                <td class="number">{{ doc.number || '—' }}</td>
                                <td><RouterLink class="fw-semibold" :to="{name:'agreement-statement',params:{id:agreementId,documentId:doc.id},query:filterQuery}">{{ label(doc) }}</RouterLink>
                                    <span v-if="doc.status==='changed'" class="badge text-bg-warning ms-1">Данные изменились</span>
                                    <span v-if="doc.status==='missing'" class="badge text-bg-secondary ms-1">Источник удалён</span>
                                </td>
                                <td class="text-nowrap">{{ blockName(doc) || '—' }}</td>
                                <td class="text-nowrap">{{ month(doc) }}</td>
                                <td class="number">{{ doc.stats?.hours.toLocaleString('ru-RU',{maximumFractionDigits:2}) ?? '—' }}</td>
                                <td class="number">{{ doc.stats?.works ?? '—' }}</td>
                                <td class="number">{{ doc.stats?.materials ?? '—' }}</td>
                                <!-- новый код chat: номер и дата каждого связанного акта -->
                                <td><RouterLink v-for="act in doc.acts" :key="act.id" class="d-block text-nowrap link-primary" :to="{name:'agreement-completed-act',params:{id:agreementId,actId:act.id}}">№ {{ act.number }} от {{ act.date.split('-').reverse().join('.') }}</RouterLink><span v-if="!doc.acts?.length">—</span></td>
                                <td><div class="dropdown d-flex justify-content-end">
                                    <button type="button" class="btn p-0 border-0" data-bs-toggle="dropdown" data-bs-config='{"popperConfig":{"strategy":"fixed"}}' :disabled="busy" aria-expanded="false" :aria-label="'Действия с ведомостью: '+label(doc)"><i class="bi bi-three-dots-vertical" aria-hidden="true"></i></button>
                                    <ul class="dropdown-menu dropdown-menu-end">
                                        <li><button class="dropdown-item" @click="act(()=>downloadStatement(base,doc.id))">Скачать Excel</button></li>
                                        <li v-if="doc.status==='changed'"><button class="dropdown-item" @click="update(doc)">Обновить</button></li>
                                        <li><button class="dropdown-item" @click="numberDocument=doc">Изменить номер</button></li>
                                        <li><button class="dropdown-item text-danger" @click="remove(doc)">Удалить</button></li>
                                    </ul>
                                </div></td>
                            </tr>
                    </tbody>
                </table>
            </div>
        </section>
        <WorkStatementNumberModal v-if="numberDocument" :document="numberDocument" :base="base" @close="numberDocument=null" @saved="numberSaved"/>
        <WorkStatementCreateModal v-if="creating" :agreement-id="agreementId" @close="creating=false" @saved="created" />
    </div>
</template>
<script setup>
import {computed,onMounted,onBeforeUnmount,ref,watch} from 'vue';
import api from '../../../api';
import WorkStatementCreateModal from './WorkStatementCreateModal.vue';
import WorkStatementNumberModal from './WorkStatementNumberModal.vue';
import {useRoute,useRouter} from 'vue-router';
import {workError} from './workOrderHelpers';
import {downloadStatement,downloadStatementExport} from './downloadStatement';
const props=defineProps({agreementId:String});
const base='/agreements/'+props.agreementId+'/work-orders/statement-documents';
const route=useRoute(),router=useRouter();
const items=ref([]),checking=ref(true),busy=ref(false),creating=ref(false),notice=ref(''),error=ref('');
const numberDocument=ref(null); // новый код chat
function numberSaved(){numberDocument.value=null;act(async()=>{await load();notice.value='Номер ведомости изменён.';});}
async function created(id,message){
    creating.value=false;
    await act(async()=>{await load();notice.value=message || 'Ведомость создана.';});
}
const controller=new AbortController();
const removed=new Set();
const changed=computed(()=>items.value.filter(d=>d.status==='changed').length);
const exportOpen=ref(false);
function exportAll(mode){
    act(async()=>{
        if(mode==='zip')await downloadStatementExport(base,mode);
        else for(const shop of shopNames.value)await downloadStatementExport(base,mode,shop);
        exportOpen.value=false;
    });
}
const label=d=>d.kind==='shop'?'Без блока и позиции':d.kind==='block'?'Без позиции':d.position_label?'Поз. '+d.position_label:d.title;
const compare=(a,b)=>a.localeCompare(b,'ru',{numeric:true});
const month=d=>d.period?new Date(d.period+'-01T12:00:00').toLocaleDateString('ru-RU',{year:'numeric',month:'long'}):d.title;
// новый код chat: варианты цехов для выгрузки берём по всему договору.
// новый код chat: фильтры сопровождают переход к документу и обратно.
const search=ref(String(route.query.q || '')),selectedShop=ref(String(route.query.shop || '')),selectedBlock=ref(route.query.block ?? null);
const byNumber=ref(['asc','desc'].includes(route.query.numberSort));
const ascending=ref((byNumber.value?route.query.numberSort:route.query.periodSort)==='asc');
const sortOrder=computed(()=>ascending.value?'ascending':'descending');
const sortIcon=computed(()=>ascending.value?'bi-arrow-up':'bi-arrow-down');
function sortBy(number){
    ascending.value=byNumber.value===number?!ascending.value:number;
    byNumber.value=number;
}
const filterQuery=computed(()=>({...route.query,q:search.value || undefined,shop:selectedShop.value || undefined,block:selectedBlock.value ?? undefined,
    periodSort:!byNumber.value && ascending.value?'asc':undefined,numberSort:byNumber.value?(ascending.value?'asc':'desc'):undefined}));
watch([search,selectedShop,selectedBlock,ascending,byNumber],()=>router.replace({query:filterQuery.value}));
const shopName=d=>d.workshop_name || 'Цех не определён';
const blockName=d=>d.kind==='shop'?'':d.block_name || 'Блок не определён';
const shopNames=computed(()=>[...new Set(items.value.map(shopName))].sort(compare));
const shopItems=computed(()=>items.value.filter(d=>!selectedShop.value || shopName(d)===selectedShop.value));
const blockNames=computed(()=>[...new Set(shopItems.value.map(blockName))].sort(compare));
const visibleItems=computed(()=>{
    const query=search.value.toLocaleLowerCase('ru');
    return shopItems.value.filter(d=>(selectedBlock.value===null || blockName(d)===selectedBlock.value)
        && (!query || [label(d),d.title].join(' ').toLocaleLowerCase('ru').includes(query)));
});
const groups=computed(()=>{
    const shops=[];
    const direction=ascending.value?1:-1;
    const sorted=[...visibleItems.value].sort((a,b)=>
        (byNumber.value && (Number(!!b.number)-Number(!!a.number) || direction*((a.number || 0)-(b.number || 0)))) ||
        Number(!!b.period)-Number(!!a.period) ||
        direction*compare(a.period || '',b.period || '') ||
        compare(shopName(a),shopName(b)) || compare(blockName(a),blockName(b)) || compare(label(a),label(b)));
    for(const doc of sorted){
        const shop=shopName(doc);
        const last=shops.at(-1);
        if(!last || last.shop!==shop || (!byNumber.value && last.period!==doc.period)){
            shops.push({key:doc.id,shop,period:doc.period,docs:[]});
        }
        shops.at(-1).docs.push(doc);
    }
    return shops;
});
async function load(){
    checking.value=true;
    try{
        const {data}=await api.get(base,{params:{status:1},signal:controller.signal});
        items.value=data.items.filter(doc=>!removed.has(doc.id));
    }finally{checking.value=false;}
}
async function act(action){
    if(busy.value)return;
    busy.value=true;error.value='';notice.value='';
    try{await action();}catch(e){error.value=workError(e);}finally{busy.value=false;}
}
function update(doc){act(async()=>{
    await api.post(base+'/'+doc.id+'/refresh');
    await load();notice.value='Ведомость обновлена.';
});}
function remove(doc){
    if(!confirm('Удалить ведомость «'+label(doc)+'», '+month(doc)+'?'))return;
    act(async()=>{await api.delete(base+'/'+doc.id);removed.add(doc.id);items.value=items.value.filter(d=>d.id!==doc.id);});
}
function refreshAll(){
    if(!confirm('Обновить изменившиеся ведомости за все месяцы договора? Количество: '+changed.value))return;
    act(async()=>{
        const {data}=await api.post(base+'/refresh-all');
        items.value=data.items;notice.value='Обновлено ведомостей: '+data.updated+'.';
    });
}
onMounted(()=>(async()=>{
    items.value=(await api.get(base,{params:{stats:1},signal:controller.signal})).data;
    await load();
})().catch(e=>{if(!controller.signal.aborted)error.value=workError(e);}));
onBeforeUnmount(()=>controller.abort());
</script>
<style scoped>
.statement-title {font-size:20px;font-weight:600;margin:0}
.statement-title span {font-size:14px;margin-left:6px}
.btn,.dropdown-item,.statement-table {font-size:13px}
.statement-table {min-width:500px}
.statement-table th,.statement-table td {padding:12px;vertical-align:top}
.statement-table thead th,.statement-table .shop {background:#f8f9fa;font-weight:600}
.statement-table .number {width:1%;text-align:center;white-space:nowrap}
.statement-table a {color:#212529;text-decoration:none;overflow-wrap:anywhere}
.statement-table a:hover {color:var(--bs-primary);text-decoration:underline}
.statement-table tbody:last-child tr:last-child td {border-bottom:0}
</style>
