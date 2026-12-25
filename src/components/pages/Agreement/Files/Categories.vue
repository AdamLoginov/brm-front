<template>
<Dialog title="Категории документов" icon="bi-folder2-open" :busy="busy" @close="$emit('close')">
    <p class="small text-secondary">Изменения затронут общий справочник всех договоров.</p>
    <div v-if="error" class="alert alert-danger">{{ error }}</div>
    <div v-if="removing">
        <p>Удалить «{{ removing.Name }}»? Документов — {{ impact.Count }}, договоров — {{ impact.Contracts }}.</p>
        <div v-if="impact.Count">Перенести документы в<FolderSelect v-model="destination" :choices="choices.filter(c=>c.ID!==removing.ID)"/></div>
        <div class="mt-3 d-flex gap-2">
            <button class="btn btn-danger btn-sm" :disabled="busy" @click="submit">Удалить категорию</button>
            <button class="btn btn-outline-secondary btn-sm" :disabled="busy" @click="reset()">Отмена</button>
        </div>
    </div>
    <template v-else>
        <form class="row g-2 align-items-end" @submit.prevent="submit">
            <label class="col-12">Наименование<input v-model.trim="form.Name" required maxlength="120" class="form-control form-control-sm"></label>
            <label class="col-8">Родительская категория
                <select v-model="form.ParentID" :disabled="hasChildren(id)" class="form-select form-select-sm">
                    <option :value="0">Верхний уровень</option>
                    <option v-for="p in choices.filter(c=>c.ID && !c.ParentID && c.ID!==id)" :key="p.ID" :value="p.ID">{{ p.Name }}</option>
                </select>
            </label>
            <label class="col-4">Порядок<input v-model.number="form.Priority" type="number" min="1" required class="form-control form-control-sm"></label>
            <div class="col-12 d-flex gap-2">
                <button class="btn btn-sm btn-primary" :disabled="busy || !form.Name">{{ id?'Сохранить':'Создать' }}</button>
                <button v-if="id" type="button" class="btn btn-sm btn-outline-secondary" @click="reset()">Отмена</button>
            </div>
        </form>
        <div v-for="c in choices.slice(1)" :key="c.ID" class="d-flex align-items-center border-bottom py-2 gap-2" :class="{'ps-4':c.ParentID}">
            <span class="text-secondary">{{ c.Priority }}</span><span class="me-auto text-break">{{ c.Name }}</span>
            <button class="btn btn-sm text-primary" aria-label="Изменить" :disabled="busy" @click="reset(c)"><i class="bi bi-pencil"></i></button>
            <button class="btn btn-sm text-danger" aria-label="Удалить" :disabled="busy" @click="remove(c)"><i class="bi bi-trash"></i></button>
        </div>
    </template>
    <template #footer><button class="btn btn-sm btn-outline-secondary" :disabled="busy" @click="$emit('close')">Закрыть</button></template>
</Dialog>
</template>
<script setup>
import {computed,ref} from 'vue'
import Dialog from '../WorkOrderDialog.vue'
import api from '../../../../api'
import {message} from './archive'
import FolderSelect from './FolderSelect.vue'
const props=defineProps({state:Object,choices:Array,base:String})
const emit=defineEmits(['close','refresh'])
const id=ref(0),form=ref({}),error=ref(''),busy=ref(false),destination=ref(0),removing=ref(null)
const hasChildren=n=>n>0&&props.choices.some(c=>c.ParentID===n)
const impact=computed(()=>props.state.counts.find(c=>c.CategoryID===removing.value?.ID)||{Count:0,Contracts:0})
function reset(c){
    removing.value=null
    destination.value=id.value=0
    error.value=''
    id.value=c?.ID||0
    form.value={Name:c?.Name||'',ParentID:c?.ParentID||0,Priority:c?.Priority||1}
}
reset()
function remove(c){
    reset()
    if(hasChildren(c.ID)){error.value='Сначала переместите подкатегории.';return}
    removing.value=c
}
async function submit(){
    if(busy.value)return
    busy.value=true
    const url=props.base+'/categories'
    try{
        if(removing.value) await api.delete(url+'/'+removing.value.ID,{data:{CategoryID:destination.value,Count:impact.value.Count,Contracts:impact.value.Contracts}})
        else if(id.value) await api.put(url+'/'+id.value,form.value)
        else await api.post(url,form.value)
        reset()
        emit('refresh')
    }catch(e){error.value=message(e)}
    finally{busy.value=false}
}
</script>
