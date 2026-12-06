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
        <!-- новый код chat: печатная форма сохранённой ведомости -->
        <div class="paper-wrap" tabindex="0" aria-label="Предпросмотр ведомости"><article class="paper">
            <div class="appendix">{{ rows[0]?.[0] }}</div>
            <div class="approval">
                <strong>{{ rows[2]?.[0] }}</strong>
                <div>{{ rows[3]?.[0] }}</div><div>{{ rows[4]?.[0] }}</div>
                <div class="approval-line">{{ rows[5]?.[0] }}</div><div>{{ rows[6]?.[0] }}</div>
            </div>
            <h3>{{ rows[8]?.[0] }}</h3><div class="object">{{ rows[9]?.[0] }}</div>
            <table>
                <colgroup><col v-for="width in columnWidths" :key="width" :style="{width:width+'%'}"></colgroup>
                <thead>
                    <tr><th v-for="col in 6" :key="col">{{ rows[11]?.[col-1] }}</th></tr>
                    <tr class="column-numbers"><td v-for="col in 6" :key="col">{{ rows[12]?.[col-1] }}</td></tr>
                </thead>
                <tbody><tr v-for="(row,i) in tableRows" :key="i" :style="{height:workHeight(row[1])+'pt'}">
                    <td v-for="col in 6" :key="col">{{ row[col-1] }}</td>
                </tr></tbody>
            </table>
            <div class="signatures"><div v-for="i in signerCount" :key="i" class="signature">
                <span>{{ rows[tableEnd+3+i-1]?.[1] }}</span><span class="signature-line"></span><span>{{ rows[tableEnd+3+i-1]?.[5] }}</span>
            </div></div>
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
// новый код chat: размеры колонок и границы разделов печатного шаблона.
const widths=[6.140625,31,8.42578125,10.7109375,19.7109375,19];
const totalWidth=widths.reduce((sum,width)=>sum+width,0);
const columnWidths=widths.map(width=>100*width/totalWidth);
const tableEnd=computed(()=>{
    let index=13;
    while(rows.value[index]?.some(value=>value!=='' && value!=null)) index++;
    return index;
});
const tableRows=computed(()=>rows.value.slice(13,tableEnd.value));
const signerCount=computed(()=>{
    const start=tableEnd.value+3;
    if(detail.value?.print_last_row) return Math.max(0,detail.value.print_last_row-5-start);
    return Math.max(0,rows.value.length-start) || 4;
});
function workHeight(text){
    const lines=String(text ?? '').split('\n').reduce((n,line)=>n+Math.floor([...line].length/28)+1,0);
    return Math.min(409,lines*16+8);
}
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
/* новый код chat: геометрия листа A:F, поля и подписи. */
.paper-wrap{max-width:100%;min-width:0;overflow-x:auto;background:#f5f6f8;padding:1rem;contain:inline-size}
.paper{box-sizing:border-box;width:210mm;min-height:297mm;margin:auto;padding:18mm 14mm;background:white;border:1px solid #dce0e5;color:#000;font:10pt/1.2 Arial,sans-serif;white-space:pre-line;overflow-wrap:anywhere}
.appendix{min-height:80pt;text-align:right;font:12pt/1.35 "Times New Roman",serif}
.approval>*{display:block;min-height:15pt}
.approval-line{width:39.1%;min-height:18pt;border-bottom:1px solid}
.paper h3,.object{display:grid;align-content:end;text-align:center;margin:0}
.paper h3{min-height:80pt;font: bold 15pt/1.2 Arial,sans-serif}
.object{min-height:45.6pt;font-style:italic;text-decoration:underline;border-bottom:1px solid}
.paper table{margin-top:28.5pt;width:100%;border-collapse:collapse;table-layout:fixed;font-size:9pt}
.paper td,.paper th{border:1px solid #000;padding:1pt 2pt;text-align:center;vertical-align:middle;background:white}
.paper th{height:36pt}
.column-numbers td{height:12pt;font:normal 8pt Arial,sans-serif;padding-block:0}
.paper tbody td:nth-child(2),.paper tbody td:last-child{text-align:left}
.paper tbody td:last-child{font-size:8pt;font-weight:400}
.signatures{margin-top:41.25pt}
.signature{display:grid;grid-template-columns:6.464% 52.762% 20.751% 1fr;align-items:end;min-height:24pt;font:9pt/1.25 Arial,sans-serif}
.signature span:first-child{grid-column:2}
.signature-line{border-bottom:1px solid}
.signature span:last-child{padding-left:2pt}
</style>
