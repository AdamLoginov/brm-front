<!-- новый код chat: список актов по сохранённым данным договора -->
<template>
    <div class="mt-3">
        <section class="border rounded-3 bg-white p-3">
            <header class="d-flex flex-wrap justify-content-between align-items-center gap-2">
                <h3 class="act-title">Акты выполненных работ <small class="text-secondary">{{ filtered.length }} из {{ items.length }}</small></h3>
                <!-- новый код chat: количество по всему договору, независимо от фильтра -->
                <div class="d-flex gap-2"><button class="btn btn-outline-primary btn-sm" :disabled="busy || !changed" @click="refresh()">Обновить все ({{ changed }})</button>
                <button class="btn btn-primary btn-sm" :disabled="busy" @click="editor={source:null}"><i class="bi bi-plus-lg me-1"></i>Создать акт</button></div>
            </header>
            <div class="row g-2 small fw-semibold mt-2">
                <label class="col-sm-8">Поиск<input v-model.trim="search" class="form-control form-control-sm" type="search" placeholder="Номер акта, стройка или объект"></label>
                <label class="col-sm-4">Месяц<select v-model="period" class="form-select form-select-sm"><option value="">Все месяцы</option><option v-for="p in periods" :key="p" :value="p">{{ month(p) }}</option></select></label>
            </div>
        </section>
        <p v-if="error" class="alert alert-danger mt-2">{{ error }}</p>
        <p v-if="notice" class="alert alert-success py-2 mt-2" role="status">{{ notice }}</p>
        <section class="border rounded-3 mt-3 overflow-hidden">
            <div v-if="!filtered.length" class="p-4 text-secondary">{{ busy ? 'Загрузка…' : items.length ? 'Акты не найдены.' : 'Сохранённых актов пока нет.' }}</div>
            <div v-else class="table-responsive"><table class="table align-middle mb-0">
                <thead><tr><th>№ акта</th><th>Объект</th><th>Дата</th><th>Месяц</th><th class="text-end">Ведомостей</th><th class="text-end">Чел.-ч</th><th class="text-end">Всего по акту, ₽</th><th>Акт передачи</th><th><span class="visually-hidden">Действия</span></th></tr></thead>
                <tbody><tr v-for="item in filtered" :key="item.id">
                    <td><RouterLink class="fw-semibold" :to="{name:'agreement-completed-act',params:{id:agreementId,actId:item.id},query:filters}">{{ item.number }}</RouterLink></td>
                    <td>{{ item.object || '—' }} <span v-if="item.changes?.length" class="badge text-bg-warning ms-1" :title="item.changes.join('; ')">Данные изменились</span></td><td>{{ item.date?.split('-').reverse().join('.') }}</td><td>{{ month(item.period) }}</td>
                    <td class="text-end">{{ item.documents }}</td><td class="text-end">{{ (item.hours/100).toLocaleString('ru-RU') }}</td>
                    <td class="text-end text-nowrap">{{ ((item.labor+(item.contractor_materials || 0))/100).toLocaleString('ru-RU',{minimumFractionDigits:2}) }}</td>
                    <td><RouterLink v-if="item.transfer_id" :to="{name:'agreement-transfer',params:{id:agreementId,transferId:item.transfer_id}}">№ {{ item.transfer_number }} от {{ item.transfer_date.split('-').reverse().join('.') }}</RouterLink><span v-else>—</span></td>
                    <td><div class="dropdown text-end"><button class="btn border-0 p-0" data-bs-toggle="dropdown" data-bs-config='{"popperConfig":{"strategy":"fixed"}}' :aria-label="'Действия с актом № '+item.number" :disabled="busy"><i class="bi bi-three-dots-vertical"></i></button>
                        <ul class="dropdown-menu dropdown-menu-end">
                            <li v-if="item.changes?.length"><button class="dropdown-item" :disabled="busy" @click="refresh(item)">Обновить</button></li>
                            <li><button class="dropdown-item" @click="edit(item)">Изменить</button></li>
                            <li><button class="dropdown-item" @click="download(item)">Скачать Excel</button></li>
                            <li><button class="dropdown-item text-danger" :disabled="!!item.transfer_id" :title="item.transfer_id?'Сначала снимите привязку в акте передачи':undefined" @click="remove(item)">Удалить</button></li>
                        </ul></div></td>
                </tr></tbody>
            </table></div>
        </section>
        <CompletedActEditor v-if="editor" :agreement-id="agreementId" :source="editor.source" @close="editor=null" @saved="saved"/>
    </div>
</template>
<script setup>
import {computed,onMounted,ref,watch} from 'vue';
import {useRoute,useRouter} from 'vue-router';
import api from '../../../api';
import {workError} from './workOrderHelpers';
import {downloadAct} from './downloadAct';
import CompletedActEditor from './CompletedActEditor.vue';
const props=defineProps({agreementId:String});
const base='/agreements/'+props.agreementId+'/work-orders/acts';
const items=ref([]),editor=ref(null),busy=ref(false),error=ref('');
const notice=ref('');
const changed=computed(()=>items.value.filter(item=>item.changes?.length).length);
function refresh(item){
    if(busy.value || (!item && !confirm('Обновить изменившиеся акты по всему договору?')))return;
    run(async()=>{
        notice.value='';
        const {data}=await api.post(item?base+'/'+item.id+'/refresh':base+'/refresh-all');
        notice.value='Обновлено актов: '+data.updated+'.';
        error.value=data.failures.join('; ');
        await load();
    });
}
const route=useRoute(),router=useRouter();
const search=ref(String(route.query.actSearch || '')),period=ref(String(route.query.actPeriod || ''));
const filters=computed(()=>({...route.query,tab:'acts',actSearch:search.value || undefined,actPeriod:period.value || undefined}));
watch([search,period],()=>router.replace({query:filters.value}));
const periods=computed(()=>[...new Set(items.value.map(item=>item.period))].sort().reverse());
const month=p=>new Date(p+'-01T12:00:00').toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
const filtered=computed(()=>items.value.filter(item=>(!period.value || period.value===item.period)
    && [item.number,item.construction,item.object].join(' ').toLowerCase().includes(search.value.toLowerCase())));
async function run(action){
    busy.value=true;error.value='';
    try{await action();}catch(e){error.value=workError(e);}finally{busy.value=false;}
}
async function load(){items.value=(await api.get(base)).data;}
onMounted(()=>run(load));
function saved(){editor.value=null;run(load);}
function edit(item){run(async()=>{editor.value={source:(await api.get(base+'/'+item.id)).data};});}
function download(item){run(()=>downloadAct(base,item));}
function remove(item){
    if(confirm('Удалить акт № '+item.number+'?'))run(async()=>{await api.delete(base+'/'+item.id);await load();});
}
</script>
<style scoped>
.act-title{font-size:20px;margin:0;font-weight:600}.act-title small{font-size:14px}
.table,.dropdown-item{font-size:13px}.table th{background:#f8f9fa;white-space:nowrap}.table td,.table th{padding:12px}
</style>
