<!-- новый код chat: выбор источника сохранённой ведомости -->
<template>
    <WorkOrderDialog title="Создать ведомость объёмов работ" :busy="busy" @close="$emit('close')">
        <div v-if="error" class="alert alert-danger">{{ error }}</div>
        <label class="form-label d-block">Месячная книга
            <select v-model="bookID" class="form-select form-select-sm" :disabled="busy">
                <option :value="0">Выберите книгу</option>
                <option v-for="b in books" :key="b.ID" :value="b.ID">{{ monthName(b) }}</option>
            </select>
        </label>
        <label class="form-label d-block">Позиция или группа работ
            <select v-model="key" class="form-select form-select-sm" :disabled="busy || loading || !options.length">
                <option value="">{{ loading ? 'Загрузка…' : 'Выберите группу' }}</option>
                <option v-for="g in options" :key="g.key" :value="g.key">{{ g.label }}</option>
            </select>
        </label>
        <p v-if="group" class="small mb-0">Работ: {{ group.works.size }} · Материалов: {{ group.materials.size }}</p>
        <p v-else-if="bookID && !loading && !error && !options.length" class="small mb-0">В книге нет учитываемых работ.</p>
        <template #footer>
            <button class="btn btn-outline-primary btn-sm" :disabled="busy || loading || !options.length" @click="saveAll">Создать для всех</button>
            <button class="btn btn-primary btn-sm" :disabled="busy || !group" @click="save">Создать документ</button>
        </template>
    </WorkOrderDialog>
</template>
<script setup>
import {computed,onMounted,ref,watch} from 'vue';
import api from '../../../api';
import WorkOrderDialog from './WorkOrderDialog.vue';
import {workError,emptyWorkReferences} from './workOrderHelpers';
const props=defineProps({agreementId:String});
const emit=defineEmits(['close','saved']);
const base='/agreements/'+props.agreementId;
const books=ref([]), refs=ref(emptyWorkReferences()), bookID=ref(0), book=ref(null), key=ref('');
const busy=ref(false), loading=ref(false), error=ref('');
const monthName=b=>new Date(b.year,b.month-1,1).toLocaleDateString('ru-RU',{year:'numeric',month:'long'});
onMounted(async()=>{
    try {
        const [list,references]=await Promise.all([api.get(base+'/work-orders'),api.get(base+'/work-references')]);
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
const options=computed(()=>{
    const groups=new Map();
    for(const shift of book.value?.shifts || [])for(const task of shift.tasks || []){
        if(task.accounted)continue;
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
        const work=JSON.stringify([task.name.trim().replace(/\s+/g,' ').toLowerCase(),task.unit_id]);
        g.works.add(work);
        for(const m of task.materials || [])g.materials.add(work+':'+m.material_id);
    }
    return [...groups.values()].sort((a,b)=>a.label.localeCompare(b.label,'ru',{numeric:true}));
});
const group=computed(()=>options.value.find(g=>g.key===key.value));
// новый код chat: выбор отдельной группы для массового создания не требуется
async function saveAll(){
    if(busy.value || loading.value || !options.value.length)return;
    busy.value=true;error.value='';
    try{
        const {data}=await api.post(base+'/work-orders/statement-documents/create-all',{book_id:bookID.value});
        emit('saved',data.document_id,'Создано: '+data.created+' · Уже существовало: '+data.existing);
    }catch(e){error.value=workError(e);}
    finally{busy.value=false;}
}
async function save(){
    if(!group.value || busy.value)return;
    busy.value=true; error.value='';
    try{
        const {data}=await api.post(base+'/work-orders/statement-documents',{book_id:bookID.value,kind:group.value.kind,source_id:group.value.id});
        emit('saved',data.id);
    }catch(e){error.value=workError(e);}
    finally{busy.value=false;}
}
</script>
