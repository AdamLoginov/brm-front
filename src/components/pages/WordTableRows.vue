<script setup>
import {onMounted,ref,onBeforeUnmount} from 'vue'
import MultiSelect from '../MultiSelect.vue'
import api from '../../api'
import {employeeValues,fullName} from './wordEmployee.js'
import {readPhoto} from './wordPhotoFields.js'
import {employeeRights} from '../../utils/agreementAccess'

const props=defineProps({table:Object})
const emit=defineEmits(['add'])
const people=ref([]),error=ref('')
const requests=new Map()
const employeeColumns=props.table.columns.filter(c=>c.source)
const needsPhoto=employeeColumns.some(c=>c.photo)
function clearPhoto(row){
    if(row.ownedPhoto && row.photo)URL.revokeObjectURL(row.photo.src)
    row.photo=null
    row.ownedPhoto=false
}
const controller=new AbortController()
onMounted(async()=>{
    if(!employeeColumns.length || !employeeRights.value.view_employees)return
    try{
        const {data}=await api.get('/employee-options',{signal:controller.signal})
        people.value=(data||[]).map(c=>({ID:c.ID,label:fullName(c)+' · № '+c.ID}))
            .sort((a,b)=>a.label.localeCompare(b.label,'ru'))
    }catch{error.value=needsPhoto?'Не удалось загрузить список сотрудников.':'Список сотрудников недоступен. Заполните строку вручную.'}
})
onBeforeUnmount(()=>{
    controller.abort()
    requests.forEach(r=>r.abort())
    for(const row of props.table.rows)clearPhoto(row)
})
function remove(row,index){
    clearPhoto(row)
    requests.get(row)?.abort()
    requests.delete(row)
    props.table.rows.splice(index,1)
}
async function choose(row,ids){
    clearPhoto(row)
    requests.get(row)?.abort()
    const request=new AbortController()
    requests.set(row,request)
    const {signal}=request
    row.selection=ids
    row.error=''
    for(const c of employeeColumns)row.input[c.key]=''
    row.loading=!!ids.length
    if(!ids.length)return
    try{
        const url='/employeescard/'+ids[0]
        const {data}=await api.get(url+'/detail',{signal})
        let rate
        if(employeeRights.value.view_employee_salary && employeeColumns.some(c=>c.source==='employee.salary_rate')){
            rate=(await api.get(url+'/shift-rates',{signal})).data?.[0]?.rate
        }
        if(signal.aborted)return
        const values=employeeValues(data,rate)
        for(const c of employeeColumns){
            if(c.photo)continue
            if(!employeeRights.value.view_employee_salary && ['employee.salary_rate','employee.monthly_salary_kopecks'].includes(c.source))continue
            row.input[c.key]=values[c.source]||''
        }
        if(needsPhoto){
            const photo=data.employee_documents?.filter(doc=>doc.category_document_card?.category_name==='Фото').at(-1)
            if(!photo?.ID){
                row.error='В карточке сотрудника нет документа категории «Фото».'
                return
            }
            const {documentFileUrl,ensureFileAccess}=await import('../../utils/fileAccess')
            await ensureFileAccess()
            const res=await fetch(documentFileUrl(photo.ID),{signal})
            if(!res.ok)throw Error()
            const image=await readPhoto(await res.blob())
            if(signal.aborted){URL.revokeObjectURL(image.src);return}
            row.ownedPhoto=true
            row.photo=image
        }
    }catch{
        if(!signal.aborted)row.error=needsPhoto?'Не удалось загрузить карточку или фото сотрудника.':'Не удалось загрузить данные сотрудника.'
    }finally{
        if(!signal.aborted)row.loading=false
    }
}
</script>
<template>
    <section class="border rounded-3">
        <header class="d-flex align-items-center gap-2 p-2 bg-light border-bottom rounded-top">
            <i class="bi bi-table text-primary"></i><strong>Таблица {{ table.id }}</strong>
            <span class="badge rounded-pill bg-primary-subtle text-primary">{{ table.rows.length }}</span>
        </header>
        <div v-if="error" class="text-danger p-2">{{error}}</div>
        <div v-else-if="needsPhoto && !employeeRights.view_employees" class="text-danger p-2">Для выбора фото нужен доступ к сотрудникам.</div>
        <div class="rows">
            <div v-for="(row,i) in table.rows" :key="row.id" class="p-2 border-bottom">
                <div class="d-flex align-items-center justify-content-between mb-1">
                    <strong>Строка {{i+1}}</strong>
                    <button v-if="table.rows.length>1" type="button" class="btn btn-sm btn-outline-danger" :aria-label="'Удалить строку '+(i+1)" @click="remove(row,i)"><i class="bi bi-trash"></i></button>
                </div>
                <MultiSelect v-if="people.length" :options="people" label-key="label" :multiple="false" portal plain-selection searchable
                    placeholder="Выберите сотрудника" search-placeholder="Поиск по ФИО" :model-value="row.selection"
                    @update:model-value="choose(row,$event)"/>
                <div v-if="row.loading" class="small text-secondary">Загрузка…</div>
                <div v-if="row.photo" class="d-flex align-items-center gap-2 mt-2 small">
                    <img :src="row.photo.src" class="rounded border object-fit-cover" width="36" height="48" alt="Фото сотрудника">
                    Фото сотрудника
                </div>
                <div v-if="row.error" class="text-danger">{{row.error}}</div>
                <div class="row g-2 mt-0">
                    <template v-for="col in table.columns" :key="col.key">
                        <label v-if="!col.auto && !col.photo" :class="col.initial?'col-sm-6':'col-12'">{{col.label}}
                            <input v-model="row.input[col.key]" class="form-control form-control-sm" :type="col.date?'date':'text'"
                                :disabled="row.loading&&!!col.source" maxlength="1000" :required="!col.initial">
                        </label>
                    </template>
                </div>
            </div>
        </div>
        <div class="p-2"><button type="button" class="btn btn-sm btn-outline-primary w-100" @click="emit('add'); $nextTick(()=>{const list=$el.querySelector('.rows');list.scrollTop=list.scrollHeight})">
            <i class="bi bi-plus-lg"></i> Добавить строку
        </button></div>
    </section>
</template>
<style scoped>
.rows{max-height:46vh;overflow:auto;overscroll-behavior:contain}
</style>
