<!-- новый код chat: сохранённые ведомости по цехам и блокам -->
<template>
    <WorkOrderDialog title="Ведомости" :busy="busy" @close="$emit('close',modified)">
        <p v-if="error" class="alert alert-danger" role="alert">{{ error }}</p>
        <p v-if="notice" class="alert alert-success py-2" role="status">{{ notice }}</p>
        <div class="d-flex justify-content-between align-items-center mb-3">
            <span class="text-secondary">{{ busy ? 'Загрузка…' : 'Ведомостей: '+items.length }}</span>
            <div class="d-flex gap-2">
                <button class="btn btn-outline-primary btn-sm" :disabled="busy || checking || !changed" @click="refreshAll">{{ checking ? 'Проверяем изменения…' : 'Обновить все ('+changed+')' }}</button>
                <button class="btn btn-primary btn-sm" :disabled="busy || !items.length" :aria-expanded="exportOpen" @click="exportOpen=!exportOpen">Скачать все</button>
            </div>
        </div>
        <!-- новый код chat: формат массовой выгрузки сохранённых ведомостей -->
        <div v-if="exportOpen" class="border rounded-3 bg-body-tertiary p-2 mb-3 d-flex flex-wrap gap-2">
            <button class="btn btn-outline-primary btn-sm" :disabled="busy" @click="exportAll('excel')">Excel — один файл на цех</button>
            <button class="btn btn-outline-secondary btn-sm" :disabled="busy" @click="exportAll('zip')">ZIP — папка на каждый цех</button>
        </div>
        <section v-for="[shop,blocks] in groups" :key="shop" class="border rounded-3 mb-2 overflow-hidden">
            <h3 class="fs-6 bg-body-tertiary border-bottom px-3 py-2 mb-0">{{ shop }}</h3>
            <section v-for="[block,docs] in blocks" :key="block" class="px-3 py-2">
                <h4 v-if="block" class="small fw-bold mb-1">{{ block }}</h4>
                <!-- новый код chat: название переносится, действия остаются в своих колонках -->
                <div v-for="doc in docs" :key="doc.id" class="statement-row align-items-center border-top py-2">
                    <div class="statement-info">
                        <button class="btn btn-link btn-sm p-0 text-start" :disabled="busy" :aria-current="doc.id===selectedId?'true':undefined" @click="$emit('open',doc.id)">{{ label(doc) }}</button>
                        <div class="small text-secondary">{{ month(doc) }}
                            <span v-if="doc.status==='changed'" class="badge text-bg-warning">Данные изменились</span>
                            <span v-if="doc.status==='missing'" class="badge text-bg-secondary">Источник удалён</span>
                        </div>
                    </div>
                    <button class="btn btn-outline-primary statement-action" title="Скачать Excel" :aria-label="'Скачать Excel: '+label(doc)" :disabled="busy" @click="act(()=>downloadStatement(base,doc.id))"><i class="bi bi-download" aria-hidden="true"></i></button>
                    <button v-if="doc.status==='changed'" class="btn btn-outline-secondary statement-action" title="Обновить ведомость" :aria-label="'Обновить: '+label(doc)" :disabled="busy" @click="update(doc)"><i class="bi bi-arrow-clockwise" aria-hidden="true"></i></button>
                    <button class="btn btn-outline-danger statement-action statement-delete" title="Удалить ведомость" :aria-label="'Удалить: '+label(doc)" :disabled="busy" @click="remove(doc)"><i class="bi bi-trash" aria-hidden="true"></i></button>
                </div>
            </section>
        </section>
    </WorkOrderDialog>
</template>
<script setup>
import {computed,onMounted,onBeforeUnmount,ref} from 'vue';
import api from '../../../api';
import WorkOrderDialog from './WorkOrderDialog.vue';
import {workError} from './workOrderHelpers';
import {downloadStatement,downloadStatementExport} from './downloadStatement';
const props=defineProps({base:String,selectedId:Number,initialItems:Array});
defineEmits(['close','open']);
// новый код chat: сначала показываем уже полученный список, статусы подгружаем отдельно
const items=ref([...props.initialItems]),checking=ref(true),busy=ref(false),modified=ref(false),notice=ref(''),error=ref('');
const controller=new AbortController();
const removed=new Set();
const changed=computed(()=>items.value.filter(d=>d.status==='changed').length);
const exportOpen=ref(false);
function exportAll(mode){
    act(async()=>{
        if(mode==='zip')await downloadStatementExport(props.base,mode);
        else for(const shop of groups.value.keys())await downloadStatementExport(props.base,mode,shop);
        exportOpen.value=false;
    });
}
const label=d=>d.kind==='shop'?'Без блока и позиции':d.kind==='block'?'Без позиции':d.position_label?'Поз. '+d.position_label:d.title;
const compare=(a,b)=>a.localeCompare(b,'ru',{numeric:true});
const month=d=>d.period?new Date(d.period+'-01T12:00:00').toLocaleDateString('ru-RU',{year:'numeric',month:'long'}):d.title;
const groups=computed(()=>{
    const shops=new Map();
    const sorted=[...items.value].sort((a,b)=>compare(a.workshop_name,b.workshop_name)||compare(a.block_name,b.block_name)||compare(label(a),label(b))||compare(b.period,a.period));
    for(const doc of sorted){
        const shop=doc.workshop_name || 'Цех не определён';
        const block=doc.kind==='shop'?'':doc.block_name || 'Блок не определён';
        if(!shops.has(shop))shops.set(shop,new Map());
        const blocks=shops.get(shop);
        if(!blocks.has(block))blocks.set(block,[]);
        blocks.get(block).push(doc);
    }
    return shops;
});
async function load(){
    checking.value=true;
    try{
        const {data}=await api.get(props.base,{params:{status:1},signal:controller.signal});
        items.value=data.items.filter(doc=>!removed.has(doc.id));
    }finally{checking.value=false;}
}
async function act(action){
    if(busy.value)return;
    busy.value=true;error.value='';notice.value='';
    try{await action();}catch(e){error.value=workError(e);}finally{busy.value=false;}
}
function update(doc){act(async()=>{
    await api.post(props.base+'/'+doc.id+'/refresh');modified.value=true;
    await load();notice.value='Ведомость обновлена.';
});}
function remove(doc){
    if(!confirm('Удалить ведомость «'+label(doc)+'», '+month(doc)+'?'))return;
    act(async()=>{await api.delete(props.base+'/'+doc.id);modified.value=true;removed.add(doc.id);items.value=items.value.filter(d=>d.id!==doc.id);});
}
function refreshAll(){
    if(!confirm('Обновить изменившиеся ведомости за все месяцы договора? Количество: '+changed.value))return;
    act(async()=>{
        const {data}=await api.post(props.base+'/refresh-all');
        items.value=data.items;modified.value=true;notice.value='Обновлено ведомостей: '+data.updated+'.';
    });
}
onMounted(()=>load().catch(e=>{if(!controller.signal.aborted)error.value=workError(e);}));
onBeforeUnmount(()=>controller.abort());
</script>
<style scoped>
.statement-row { display: grid; grid-template-columns: minmax(0, 1fr) repeat(3, 26px); column-gap: 2px; }
.statement-info .btn { max-width: 100%; white-space: normal; overflow-wrap: anywhere; }
.statement-action { display: inline-grid; place-items: center; height: 26px; padding: 0; font-size: 13px; }
.statement-delete { grid-column: 4; }
</style>
