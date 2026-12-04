<!-- новый код chat: просмотр сохранённого листа и явное обновление из книги -->
<template>
    <div class="d-flex flex-wrap gap-2 my-3">
        <RouterLink class="btn btn-outline-secondary btn-sm" :to="listRoute">К списку ведомостей</RouterLink>
        <template v-if="detail">
            <button class="btn btn-outline-primary btn-sm" :disabled="busy" @click="download">Скачать Excel</button>
            <button class="btn btn-outline-primary btn-sm" :disabled="busy" @click="editingNumber=true">Изменить номер</button>
            <button class="btn btn-outline-danger btn-sm" :disabled="busy" @click="remove">Удалить</button>
        </template>
    </div>

    <div v-if="error" class="alert alert-danger">{{ error }}</div>

    <template v-if="detail">
        <WorkStatementNumberModal v-if="editingNumber" :document="detail.document" :base="base" @close="editingNumber=false" @saved="numberSaved"/>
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

</template>
<script setup>
import {ref,computed,onMounted,onBeforeUnmount,watch} from 'vue';
import api from '../../../api';
import {workError} from './workOrderHelpers';

import {downloadStatement} from './downloadStatement';
import WorkStatementNumberModal from './WorkStatementNumberModal.vue';
import {useRoute,useRouter} from 'vue-router';
const route=useRoute(),router=useRouter();
const base=computed(()=>'/agreements/'+route.params.id+'/work-orders/statement-documents');
const id=computed(()=>route.params.documentId);
const listRoute=computed(()=>({name:'agreement-documents',params:{id:route.params.id},query:route.query}));
const detail=ref(null),busy=ref(true),error=ref('');
const editingNumber=ref(false); // новый код chat
function numberSaved(){editingNumber.value=false;read();}
let version=0;
const rows=computed(()=>detail.value?.rows || []);
const tableEnd=computed(()=>{let i=13;while(rows.value[i]?.[0]?.match(/^\d+(\.\d+)?$/))i++;return i;});
const tableRows=computed(()=>rows.value.slice(12,tableEnd.value));
const signerCount=computed(()=>rows.value.slice(tableEnd.value+3).filter(r=>r?.[1] || r?.[5]).length || 4);
async function read(){
    const seq=++version;
    detail.value=null;error.value='';busy.value=!!id.value;
    if(!id.value)return;
    try{const {data}=await api.get(base.value+'/'+id.value);if(seq===version)detail.value=data;}
    catch(e){if(seq===version)error.value=workError(e);}
    finally{if(seq===version)busy.value=false;}
}
watch([base,id],read,{immediate:true});
function checkOnReturn(){if(!busy.value && !editingNumber.value)read();}
onMounted(()=>window.addEventListener('focus',checkOnReturn));
onBeforeUnmount(()=>{version++;window.removeEventListener('focus',checkOnReturn);});
async function refresh(){
    busy.value=true;error.value='';
    try{await api.post(base.value+'/'+id.value+'/refresh');await read();}
    catch(e){error.value=workError(e);busy.value=false;}
}
async function remove(){
    if(!confirm('Удалить сохранённую ведомость?'))return;
    busy.value=true;error.value='';
    try{await api.delete(base.value+'/'+id.value); detail.value=null;await router.replace(listRoute.value);}
    catch(e){error.value=workError(e);busy.value=false;}
}
async function download(){
    busy.value=true;error.value='';
    try{
        await downloadStatement(base.value,id.value);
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
