<!-- новый код chat: выбор источника сохранённой ведомости -->
<template>
    <WorkOrderDialog title="Создать ведомость объёмов работ" :busy="busy" @close="$emit('close')">
        <!-- новый код chat: иконка ведомости в стиле категорий документов -->
        <template #icon>
            <span class="statement-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z M14 3v5h5 M8.5 12h7 M8.5 16h7"/>
                </svg>
            </span>
        </template>
        <div v-if="error" class="alert alert-danger" role="alert">{{ error }}</div>
        <!-- новый код chat: реквизиты документа и выбор работ -->
        <div class="row g-3">
        <fieldset :disabled="busy" class="picker col-12 col-sm-8"><legend class="field-title">Месячная книга</legend>
            <MultiSelect :model-value="bookID ? [bookID] : []" @update:model-value="bookID=$event[0] || 0"
                :options="books" value-key="ID" :label-key="monthName" :multiple="false" plain-selection placeholder="Выберите книгу" search-placeholder="Поиск по месяцу или году"/>
        </fieldset>
        <div class="col-12 col-sm-4">
            <label for="statement-number" class="field-title">№ ведомости</label>
            <input id="statement-number" v-model.number="number" type="number" min="1" step="1" class="form-control form-control-sm" :disabled="busy" aria-describedby="statement-number-hint" required>
            <small id="statement-number-hint" class="d-block text-secondary mt-1">При создании для всех — начальный номер.</small>
        </div>
        </div>
        <div class="border-top mt-3 pt-3">
        <fieldset :disabled="busy || loading || !options.length" class="picker"><legend class="field-title">Позиция или группа работ</legend>
            <MultiSelect :model-value="key ? [key] : []" @update:model-value="key=$event[0] || ''"
                :options="options" value-key="key" label-key="label" :multiple="false" plain-selection :placeholder="loading ? 'Загрузка…' : 'Выберите группу'" search-placeholder="Поиск по цеху, блоку или позиции"/>
        </fieldset>
        <div v-if="group" class="d-flex gap-3 bg-body-tertiary rounded-2 px-2 py-1 mt-2 small" role="status">
            <span>Работ: <strong>{{ group.works.size }}</strong></span>
            <span>Материалов: <strong>{{ group.materials.size }}</strong></span>
        </div>
        <p v-else-if="bookID && !loading && !error && !options.length" class="small text-secondary mt-2 mb-0" role="status">{{ groups.length ? 'Все ведомости по этой книге уже созданы.' : 'В книге нет учитываемых работ.' }}</p>
        </div>
        <template #footer>
            <button class="btn btn-outline-primary btn-sm" :disabled="busy || loading || !options.length || !validNumber" @click="saveAll">Создать для всех ({{ options.length }})</button>
            <button class="btn btn-primary btn-sm" :disabled="busy || !group || !validNumber" @click="save">Создать ведомость</button>
        </template>
    </WorkOrderDialog>
</template>
<script setup>
import {computed,onMounted,ref,watch} from 'vue';
import api from '../../../api';
import WorkOrderDialog from './WorkOrderDialog.vue';
import MultiSelect from '../../MultiSelect.vue'; // новый код chat
import {workError,emptyWorkReferences} from './workOrderHelpers';
const props=defineProps({agreementId:String});
const emit=defineEmits(['close','saved']);
const base='/agreements/'+props.agreementId;
const books=ref([]), refs=ref(emptyWorkReferences()), bookID=ref(0), book=ref(null), key=ref('');
const busy=ref(false), loading=ref(false), error=ref('');
const number=ref('');
const validNumber=computed(()=>Number.isInteger(number.value) && number.value>0 && number.value<=4294967295);
const documents=ref([]); // новый код chat: сохранённые источники внутри книги
const monthName=b=>new Date(b.year,b.month-1,1).toLocaleDateString('ru-RU',{year:'numeric',month:'long'});
onMounted(async()=>{
    try {
        const [list,references,saved]=await Promise.all([api.get(base+'/work-orders'),api.get(base+'/work-references'),api.get(base+'/work-orders/statement-documents')]);
        documents.value=saved.data;
        books.value=list.data; refs.value=references.data;
        bookID.value=books.value[0]?.ID || 0;
    } catch(e){error.value=workError(e);}
});
watch(bookID,async(id,_,onCleanup)=>{
    let active=true;
    onCleanup(()=>{active=false;});
    key.value=''; book.value=null; error.value=''; loading.value=!!id;
    if(!id)return;
    try {const response=await api.get(base+'/work-orders/books/'+id); if(active)book.value=response.data;}
    catch(e){if(active)error.value=workError(e);}
    finally{if(active)loading.value=false;}
});
const groups=computed(()=>{
    const groups=new Map();
    for(const shift of book.value?.shifts || [])for(const task of shift.tasks || []){
        if(task.accounted || !task.label_id)continue;
        const kind=task.position_id?'position':task.block_id?'block':'shop';
        const id=task.position_id || task.block_id || shift.workshop_id;
        const key=kind+'-'+id;
        if(!groups.has(key)){
            const pos=refs.value.positions.find(p=>p.ID===task.position_id);
            const block=refs.value.blocks.find(b=>b.ID===(pos?.block_id || task.block_id));
            const shop=refs.value.workshops.find(s=>s.ID===(block?.workshop_id || shift.workshop_id));
            const label=[shop?.name,block?.name,pos?'Поз. '+pos.number+' · '+pos.name:block?'Без позиции':'Без блока и позиции'].filter(Boolean).join(' · ');
            groups.set(key,{key,kind,id,label,works:new Set(),materials:new Set()});
        }
        const g=groups.get(key);
        const work=JSON.stringify([task.report_name.trim().replace(/\s+/g,' ').toLowerCase(),task.report_unit]);
        g.works.add(work);
        for(const m of task.materials || [])g.materials.add(work+':'+m.material_id);
    }
    return [...groups.values()].sort((a,b)=>a.label.localeCompare(b.label,'ru',{numeric:true}));
});
const options=computed(()=>{
    const saved=new Set(documents.value.filter(d=>d.book_id===bookID.value).map(d=>d.kind+'-'+d.source_id));
    return groups.value.filter(g=>!saved.has(g.key));
});
const group=computed(()=>options.value.find(g=>g.key===key.value));
// новый код chat: выбор отдельной группы для массового создания не требуется
async function saveAll(){
    if(busy.value || loading.value || !options.value.length)return;
    busy.value=true;error.value='';
    try{
        const {data}=await api.post(base+'/work-orders/statement-documents/create-all',{book_id:bookID.value,number:number.value});
        emit('saved',data.document_id,'Создано: '+data.created+' · Уже существовало: '+data.existing);
    }catch(e){error.value=workError(e);}
    finally{busy.value=false;}
}
async function save(){
    if(!group.value || busy.value)return;
    busy.value=true; error.value='';
    try{
        const {data}=await api.post(base+'/work-orders/statement-documents',{book_id:bookID.value,kind:group.value.kind,source_id:group.value.id,number:number.value});
        emit('saved',data.id);
    }catch(e){error.value=workError(e);}
    finally{busy.value=false;}
}
</script>
<style scoped>
.statement-icon {display:grid;place-items:center;flex-shrink:0;width:34px;height:34px;border-radius:8px;background:var(--bs-primary-bg-subtle);color:var(--bs-primary)}
.field-title {display:block;float:none;margin:0 0 .375rem;font-size:13px;font-weight:600}
.picker:disabled {pointer-events:none;opacity:.65}
.picker :deep(.multi-select-dropdown){position:relative;top:auto;margin-top:4px;max-height:min(250px,42vh)}
</style>
