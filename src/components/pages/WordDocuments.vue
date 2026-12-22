<template>
    <section class="documents border rounded-3 bg-white p-3">
        <header class="d-flex flex-wrap gap-2 align-items-center justify-content-between mb-3">
            <h1 class="h5 mb-0">Документы <span class="text-secondary">{{ rows.length }}</span></h1>
            <button type="button" class="btn btn-sm btn-outline-primary" @click="open"><i class="bi bi-plus-lg me-1"></i>Новый документ</button>
        </header>
        <div v-if="error" class="alert alert-danger" role="alert">{{ error }}</div>
        <div v-if="loading" role="status">Загрузка документов…</div>
        <div v-else-if="!rows.length && !error" class="text-center text-secondary bg-light rounded p-4">Вы ещё не создали ни одного документа.</div>
        <div v-else class="table-responsive">
            <table class="table table-sm table-hover align-middle mb-0">
                <thead class="table-light"><tr><th>№</th><th>Документ</th><th>Шаблон</th><th>Дата создания</th><th></th></tr></thead>
                <tbody>
                    <tr v-for="(row,i) in rows" :key="row.ID">
                        <td>{{ i+1 }}</td><td class="fw-semibold">{{ row.name }}</td><td>{{ row.template }}</td>
                        <td>{{ new Date(row.CreatedAt).toLocaleString('ru-RU') }}</td>
                        <td class="text-end"><button class="btn btn-sm btn-outline-primary text-nowrap" :disabled="downloading===row.ID" @click="download(row)">
                            <i class="bi bi-download me-1"></i>Скачать Word</button></td>
                    </tr>
                </tbody>
            </table>
        </div>
    </section>
    <WorkOrderDialog v-if="opened" wide title="Новый документ" icon="bi-file-earmark-plus" :busy="saving" @close="close">
        <div class="row g-3">
            <div class="col-lg-4">
                <fieldset class="d-grid gap-3" :disabled="saving">
                    <label>Шаблон
                        <select v-model="selected" class="form-select form-select-sm mt-1" @change="selectTemplate">
                            <option :value="null" disabled>Выберите шаблон</option>
                            <option v-for="t in templates" :key="t.ID" :value="t.ID">{{ t.name }}</option>
                        </select>
                    </label>
                    <template v-if="item">
                        <label>Название документа
                            <input v-model="name" class="form-control form-control-sm mt-1" maxlength="150">
                        </label>
                        <div v-if="needsEmployee">
                            <div class="fw-semibold mb-1">Сотрудник</div>
                            <WordEmployeePreview :key="item.ID" filling @values="employee=$event"/>
                        </div>
                        <div v-if="inputs.length" class="border-top pt-3 d-grid gap-2">
                            <strong>Данные документа</strong>
                            <label v-for="field in inputs" :key="field.key" class="text-break">{{ field.label }}
                                <input v-model="form[field.key]" :type="field.date?'date':'text'" maxlength="1000" required class="form-control form-control-sm mt-1">
                            </label>
                        </div>
                        <div v-if="missing" class="text-danger" role="alert">{{ missing }}</div>
                    </template>
                </fieldset>
            </div>
            <div class="col-lg-8">
                <div v-if="pending" class="p-4 text-secondary" role="status">Загрузка…</div>
                <WordPages v-else-if="source" ref="preview" :source="source" :actions="item.actions" :values="values"
                    :photo-id="employee?.photoId" :marks="item.marks || {}" @ready="fields=$event"
                    @photo-ready="failure=''"/>
                <div v-else class="p-5 rounded-3 bg-light text-center text-secondary">
                    <i class="bi bi-file-earmark-word fs-2 d-block mb-2"></i>
                    {{ templates.length?'Выберите шаблон для предпросмотра':'Сначала добавьте шаблон во вкладке «Шаблоны».' }}
                </div>
            </div>
        </div>
        <template #footer>
            <span v-if="failure" class="me-auto text-danger text-break" role="alert">{{ failure }}</span>
            <button class="btn btn-sm btn-outline-secondary" :disabled="saving" @click="close">Отмена</button>
            <button class="btn btn-sm btn-primary" :disabled="!canCreate || saving" @click="create">
                <span v-if="saving" class="spinner-border spinner-border-sm"></span>
                {{ saving?'Создаём…':'Создать документ' }}
            </button>
        </template>
    </WorkOrderDialog>
</template>

<script setup>
import {computed,onMounted,onBeforeUnmount,ref,shallowRef} from 'vue'
import api from '../../api'
import WordPages from './WordPages.vue'
import WordEmployeePreview from './WordEmployeePreview.vue'
import WorkOrderDialog from './Agreement/WorkOrderDialog.vue'
import {makeDocument} from './makeWordDocument.js'

const root='/word-documents'
const rows=ref([]),templates=ref([]),error=ref(''),failure=ref(''),loading=ref(true)
const opened=ref(false),saving=ref(false),pending=ref(false),downloading=ref(null)
const selected=ref(null),item=ref(null),source=shallowRef(null),preview=ref(null)
const employee=ref(null),name=ref(''),form=ref(Object.create(null)),fields=ref(null)
let request
onBeforeUnmount(()=>request?.abort())
onMounted(async()=>{
    try{rows.value=(await api.get(root)).data}
    catch{error.value='Не удалось загрузить документы.'}
    finally{loading.value=false}
})
function close(){
    if(saving.value)return
    request?.abort()
    opened.value=false
    source.value=item.value=employee.value=selected.value=fields.value=null
    form.value=Object.create(null)
    name.value=failure.value=''
}
async function open(){
    opened.value=true
    pending.value=true
    templates.value=[]
    request=new AbortController()
    const {signal}=request
    try{
        const {data}=await api.get('/word-templates',{signal})
        if(!signal.aborted)templates.value=data.items
    }catch{if(!signal.aborted)failure.value='Не удалось загрузить шаблоны.'}
    finally{if(!signal.aborted)pending.value=false}
}
async function selectTemplate(){
    request?.abort()
    request=new AbortController()
    const {signal}=request
    item.value=source.value=employee.value=fields.value=null
    form.value=Object.create(null)
    failure.value=''
    pending.value=true
    try{
        const path='/word-templates/'+selected.value
        const {data}=await api.get(path,{signal})
        const file=await api.get(path+'/word',{responseType:'blob',signal})
        if(signal.aborted)return
        item.value=data.item
        name.value=data.item.name.slice(0,150)
        source.value=file.data
    }catch{if(!signal.aborted)failure.value='Не удалось открыть шаблон. Проверьте его доступность.'}
    finally{if(!signal.aborted)pending.value=false}
}
function action(key){
    const map=item.value?.actions
    const a=map && Object.hasOwn(map,key)?map[key]:'system.input'
    if(a==='user.input' || a==='user.login')return 'system.input'
    return a.replace(/^user\./,'employee.')
}
const peopleFields=computed(()=>(fields.value || []).filter(key=>action(key).startsWith('employee.')))
const needsEmployee=computed(()=>!!peopleFields.value.length)
const textFields=computed(()=>(fields.value || []).filter(key=>!key.startsWith('photo:')))
const missing=computed(()=>{
    if(!employee.value)return ''
    if(peopleFields.value.some(key=>!key.startsWith('photo:') && !Object.hasOwn(employee.value,action(key))))return 'Нет доступа к части данных сотрудника.'
    return ''
})
const inputs=computed(()=>textFields.value.filter(key=>action(key).startsWith('system.')).map(key=>{
    const names=item.value.field_names
    const date=action(key)==='system.date'
    return {key,date,label:names && Object.hasOwn(names,key)?names[key]:(date?'Дата':'Поле')+' {{'+key+'}}'}
}))
const values=computed(()=>Object.fromEntries(textFields.value.map(key=>{
    const a=action(key)
    let value=form.value[key]
    if(a.startsWith('employee.'))value=employee.value?.[a]
    if(a==='system.date' && value)value=value.split('-').reverse().join('.')
    return [key,value?.trim() || '{{'+key+'}}']
})))
const canCreate=computed(()=>fields.value!==null && name.value.trim() && !missing.value &&
    (!needsEmployee.value || employee.value) && inputs.value.every(f=>form.value[f.key]?.trim()))
async function create(){
    if(saving.value || !canCreate.value)return
    saving.value=true
    failure.value=''
    try{
        const {offsets,photos}=preview.value.documentImages()
        const blob=await makeDocument(source.value,values.value,offsets,photos)
        const payload=new FormData()
        payload.append('name',name.value.trim())
        payload.append('template_id',item.value.ID)
        payload.append('version',item.value.UpdatedAt)
        payload.append('word',blob,'document.docx')
        const {data}=await api.post(root,payload)
        rows.value.unshift(data)
        error.value=''
        saving.value=false
        close()
    }catch(e){
        const message=e.response?.data
        failure.value=typeof message==='string' && message.length<250?message:e.message || 'Не удалось создать документ.'
    }finally{saving.value=false}
}
async function download(row){
    error.value=''
    downloading.value=row.ID
    try{
        const {data}=await api.get(root+'/'+row.ID+'/word',{responseType:'blob'})
        const link=document.createElement('a')
        link.href=URL.createObjectURL(data)
        link.download=row.name+'.docx'
        link.click()
        setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    }catch{error.value='Не удалось скачать документ.'}
    finally{downloading.value=null}
}
</script>

<style scoped>
.documents{font-size:13px}
td,th{padding:.5rem}
td:nth-child(2),td:nth-child(3){min-width:9rem;overflow-wrap:anywhere}
</style>
