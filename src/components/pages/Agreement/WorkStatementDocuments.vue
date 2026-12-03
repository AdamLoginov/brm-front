<!-- новый код chat: просмотр сохранённого листа и явное обновление из книги -->
<template>
    <div class="d-flex flex-wrap gap-2 my-3">
        <button class="btn btn-outline-primary btn-sm" :disabled="busy" @click="choosing=true">Ведомости</button>
        <button class="btn btn-primary btn-sm" :disabled="busy" @click="creating=true">Создать</button>
        <template v-if="detail">
            <button class="btn btn-outline-primary btn-sm" :disabled="busy" @click="download">Скачать Excel</button>
            <button class="btn btn-outline-danger btn-sm" :disabled="busy" @click="remove">Удалить</button>
        </template>
    </div>
    <div v-if="batchNotice" class="alert alert-success py-2" role="status">{{ batchNotice }}</div>
    <div v-if="error" class="alert alert-danger">{{ error }}</div>
    <p v-if="!busy && !list.length && !error" class="text-secondary">Сохранённых ведомостей пока нет.</p>
    <template v-if="detail">
        <div v-if="detail.status==='changed'" class="alert alert-warning d-flex align-items-center gap-3">
            Данные ведомости изменились.
            <button class="btn btn-warning btn-sm" :disabled="busy" @click="refresh">Обновить данные</button>
        </div>
        <div v-if="detail.status==='missing'" class="alert alert-secondary">Источник ведомости удалён. Сохранённый документ доступен для скачивания.</div>
        <div class="paper-wrap"><article class="paper">
            <p class="text-end">{{ rows[0]?.[0] }}</p>
            <strong>{{ rows[2]?.[0] }}</strong><div>{{ rows[3]?.[0] }}</div><div>{{ rows[4]?.[0] }}</div><p>{{ rows[6]?.[0] }}</p>
            <h3>{{ rows[8]?.[0] }}</h3><p class="text-center fst-italic text-decoration-underline">{{ rows[9]?.[0] }}</p>
            <table><thead><tr><th v-for="(label,i) in rows[11]" :key="i">{{ label }}</th></tr></thead>
                <tbody><tr v-for="(row,i) in tableRows" :key="i"><td v-for="col in 6" :key="col">{{ row[col-1] }}</td></tr></tbody>
            </table>
            <div v-for="i in signerCount" :key="i" class="signature"><span>{{ rows[tableEnd+3+i-1]?.[1] }}</span><span>{{ rows[tableEnd+3+i-1]?.[5] }}</span></div>
        </article></div>
    </template>
    <WorkStatementCreateModal v-if="creating" :agreement-id="agreementId" @close="creating=false" @saved="created" />
    <WorkStatementListModal v-if="choosing" :base="base" :initial-items="list" :selected-id="id" @close="closeList" @open="openStatement" />
</template>
<script setup>
import {ref,computed,onMounted,onBeforeUnmount,watch} from 'vue';
import api from '../../../api';
import {workError} from './workOrderHelpers';
import WorkStatementCreateModal from './WorkStatementCreateModal.vue';
import WorkStatementListModal from './WorkStatementListModal.vue'; // новый код chat
import {downloadStatement} from './downloadStatement';
const props=defineProps({agreementId:String});
const base='/agreements/'+props.agreementId+'/work-orders/statement-documents';
const list=ref([]),id=ref(0),detail=ref(null),creating=ref(false),busy=ref(true),error=ref('');
let version=0;
const choosing=ref(false);
function closeList(changed){choosing.value=false;if(changed)reload(id.value);}
function openStatement(docID){choosing.value=false;reload(docID);}
const rows=computed(()=>detail.value?.rows || []);
const tableEnd=computed(()=>{let i=13;while(rows.value[i]?.[0]?.match(/^\d+(\.\d+)?$/))i++;return i;});
const tableRows=computed(()=>rows.value.slice(12,tableEnd.value));
const signerCount=computed(()=>rows.value.slice(tableEnd.value+3).filter(r=>r?.[1] || r?.[5]).length || 4);
async function read(){
    const seq=++version;
    detail.value=null;error.value='';busy.value=!!id.value;
    if(!id.value)return;
    try{const {data}=await api.get(base+'/'+id.value);if(seq===version)detail.value=data;}
    catch(e){if(seq===version)error.value=workError(e);}
    finally{if(seq===version)busy.value=false;}
}
async function reload(preferred){
    busy.value=true;error.value='';
    try{
        list.value=(await api.get(base)).data;
        const next=list.value.find(d=>d.id===preferred)?.id || list.value[0]?.id || 0;
        if(next===id.value)await read();else id.value=next;
    }catch(e){error.value=workError(e);busy.value=false;}
}
watch(id,read);
function checkOnReturn(){if(!busy.value && !choosing.value && !creating.value && id.value)read();}
onMounted(()=>{reload(0);window.addEventListener('focus',checkOnReturn);});
onBeforeUnmount(()=>{version++;window.removeEventListener('focus',checkOnReturn);});
const batchNotice=ref(''); // новый код chat: итог создания ведомостей выбранной книги
async function created(docID,message=''){creating.value=false;batchNotice.value=message;await reload(docID || id.value);}
async function refresh(){
    busy.value=true;error.value='';
    try{await api.post(base+'/'+id.value+'/refresh');await reload(id.value);}
    catch(e){error.value=workError(e);busy.value=false;}
}
async function remove(){
    if(!confirm('Удалить сохранённую ведомость?'))return;
    busy.value=true;error.value='';
    try{await api.delete(base+'/'+id.value); detail.value=null;await reload(0);}
    catch(e){error.value=workError(e);busy.value=false;}
}
async function download(){
    busy.value=true;error.value='';
    try{
        await downloadStatement(base,id.value);
    }catch(e){error.value=workError(e);}
    finally{busy.value=false;}
}
</script>
<style scoped>
.document-select{width:min(100%,42rem)}
.paper-wrap{background:#f5f6f8;padding:1rem;overflow:auto}
.paper{background:white;border:1px solid #dce0e5;margin:auto;padding:clamp(1rem,4vw,3rem);max-width:900px;min-width:540px;color:#161616;white-space:pre-line}
.paper h3{text-align:center;font-size:1.15rem;font-weight:700;margin:2rem 0 1rem}
.paper table{width:100%;margin-bottom:2rem;border-collapse:collapse;font-size:.85rem}
.paper td,.paper th{border:1px solid #454545;padding:.35rem;text-align:center}
.paper td:nth-child(2){text-align:left;width:42%}
/* новый код chat: компактная строка номеров граф 1–6 */
.paper tbody tr:first-child td{font-size:11px;padding-block:2px;text-align:center;vertical-align:middle}
.signature{display:flex;justify-content:space-between;align-items:end;gap:2rem;min-height:2rem}
.signature span{border-bottom:1px solid #555;min-width:25%}
</style>
